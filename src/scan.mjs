import { basename } from "node:path";
import { inventoryPath } from "./fs-inventory.mjs";
import { runtimeRegistry } from "./runtime-registry.mjs";

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function normalizedProcessNames(processNames) {
  if (processNames == null) return null;
  return new Set(processNames.map((name) => basename(String(name)).toLowerCase()));
}

function claim(name, state, reason, evidence = []) {
  return { claim: name, state, reason, evidence };
}

function existenceClaim(name, records, passReason, absentReason) {
  const readable = records.filter((record) => record.exists && record.readable);
  if (readable.length) return claim(name, "pass", passReason, readable.map((record) => record.path));
  const unreadable = records.filter((record) => record.kind === "unreadable" || (record.exists && !record.readable));
  if (unreadable.length) return claim(name, "unknown", "artifact_unreadable", unreadable.map((record) => record.path));
  return claim(name, "absent", absentReason);
}

function runningClaim(runtime, observed) {
  if (observed == null) return claim("running", "unknown", "process_probe_skipped");
  const alias = runtime.processAliases.find((candidate) => observed.has(candidate.toLowerCase()));
  if (alias) return claim("running", "pass", "process_name_observed", [`process:${alias.replace(/\.exe$/i, "")}`]);
  return claim("running", "unknown", "known_process_name_not_observed");
}

function sum(records, key) {
  return records.reduce((total, record) => total + (record[key] || 0), 0);
}

function latest(records) {
  return records.map((record) => record.newestMtime).filter(Boolean).sort().at(-1) || null;
}

function activity(newestMtime, now) {
  if (!newestMtime) return { state: "unknown", latestAt: null, reason: "no_activity_artifact" };
  const ageMs = now.getTime() - new Date(newestMtime).getTime();
  if (ageMs < 0) return { state: "unknown", latestAt: newestMtime, reason: "future_mtime" };
  return {
    state: ageMs <= RECENT_WINDOW_MS ? "pass" : "absent",
    latestAt: newestMtime,
    reason: ageMs <= RECENT_WINDOW_MS ? "activity_within_7_days" : "activity_older_than_7_days"
  };
}

function scanRuntime(runtime, context) {
  const inventoryOptions = {
    home: context.home,
    maxEntries: context.maxEntries,
    maxDepth: context.maxDepth
  };
  const configRecords = runtime.configs.map((path) => context.inventoryPathImpl(path, inventoryOptions));
  const stateRecords = runtime.stateRoots.map((path) => context.inventoryPathImpl(path, inventoryOptions));
  const configMarker = existenceClaim("config_marker", configRecords, "config_marker_present", "config_marker_not_found");
  const statePresent = existenceClaim("state_present", stateRecords, "state_root_observed", "state_root_not_found");
  const running = runningClaim(runtime, context.observedProcesses);
  const claims = [
    configMarker,
    claim("configured", "unknown", "config_values_not_read"),
    claim("copied", "not_applicable", "base_runtime_claim"),
    statePresent,
    claim("enabled", "unknown", "provider_enablement_not_probed"),
    running,
    claim("delivered", "unknown", "delivery_receipt_not_scanned"),
    claim("verified", "unknown", "no_canary_was_run")
  ];
  const newestMtime = latest(stateRecords);
  return {
    id: runtime.id,
    name: runtime.name,
    detected: claims.some((item) => item.state === "pass"),
    claims,
    roots: [
      ...configRecords.map((record) => ({ role: "config_marker", ...record })),
      ...stateRecords.map((record) => ({ role: "state", ...record }))
    ],
    totals: {
      files: sum(stateRecords, "files"),
      directories: sum(stateRecords, "directories"),
      symlinks: sum(stateRecords, "symlinks"),
      bytes: sum(stateRecords, "bytes"),
      entriesScanned: sum(stateRecords, "entriesScanned"),
      truncated: stateRecords.some((record) => record.truncated),
      truncatedReasons: [...new Set(stateRecords.flatMap((record) => record.truncatedReasons))],
      unreadableRoots: stateRecords.filter((record) => record.kind === "unreadable" || (record.exists && !record.readable)).length
    },
    activity: activity(newestMtime, context.now)
  };
}

export function scanRuntimes(options) {
  const {
    home,
    platform = process.platform,
    processNames = null,
    now = new Date(),
    maxEntries = 50_000,
    maxDepth = 12,
    inventoryPathImpl = inventoryPath
  } = options;
  const observedProcesses = normalizedProcessNames(processNames);
  const runtimes = runtimeRegistry({ home, platform }).map((runtime) => scanRuntime(runtime, {
    home,
    observedProcesses,
    now,
    maxEntries,
    maxDepth,
    inventoryPathImpl
  }));
  return {
    schemaVersion: "0.1.0",
    generatedAt: now.toISOString(),
    platform,
    privacy: {
      readMessageBodies: false,
      readConfigValues: false,
      processArgumentsCaptured: false,
      networkCalls: false,
      mutations: []
    },
    summary: {
      runtimesKnown: runtimes.length,
      runtimesFound: runtimes.filter((runtime) => runtime.detected).length,
      totalBytes: runtimes.reduce((total, runtime) => total + runtime.totals.bytes, 0),
      totalEntries: runtimes.reduce((total, runtime) => total + runtime.totals.entriesScanned, 0)
    },
    runtimes,
    findings: []
  };
}
