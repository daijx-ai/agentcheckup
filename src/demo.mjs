function claim(name, state, reason, evidence = []) {
  return { claim: name, state, reason, evidence };
}

function runtime({ id, name, bytes, entries, configured = true, enabled = true, running = "pass", latestAt, roots, truncated = false }) {
  const claims = [
    claim("config_marker", configured ? "pass" : "absent", configured ? "demo_config_marker" : "demo_config_missing", configured ? [roots[0]] : []),
    claim("configured", "unknown", "config_values_not_read"),
    claim("copied", "not_applicable", "base_runtime_claim"),
    claim("state_present", enabled ? "pass" : "absent", enabled ? "demo_state_root" : "demo_state_missing", enabled ? roots.slice(1) : []),
    claim("enabled", "unknown", "provider_enablement_not_probed"),
    claim("running", running, running === "pass" ? "demo_process_observed" : "demo_process_not_observed", running === "pass" ? [`process:${id}`] : []),
    claim("delivered", "unknown", "delivery_receipt_not_scanned"),
    claim("verified", "unknown", "no_canary_was_run")
  ];
  return {
    id,
    name,
    detected: claims.some((item) => item.state === "pass"),
    claims,
    roots: roots.map((path, index) => ({
      role: index === 0 ? "config_marker" : "state",
      path,
      exists: index === 0 ? configured : enabled,
      readable: index === 0 ? configured : enabled,
      truncated: index > 0 && truncated
    })),
    totals: {
      files: Math.max(1, Math.floor(entries * 0.72)),
      directories: Math.max(0, Math.floor(entries * 0.28)),
      symlinks: 0,
      bytes,
      entriesScanned: entries,
      truncated,
      truncatedReasons: truncated ? ["entry_budget"] : [],
      unreadableRoots: 0
    },
    activity: { state: latestAt ? "pass" : "unknown", latestAt, reason: latestAt ? "demo_recent_activity" : "no_activity_artifact" }
  };
}

export function demoScan(now = new Date("2026-07-11T06:00:00.000Z")) {
  const runtimes = [
    runtime({ id: "claude-code", name: "Claude Code", bytes: 1.2 * 1024 ** 3, entries: 2_163, latestAt: "2026-07-11T05:42:00.000Z", roots: ["~/.claude/settings.json", "~/.claude/projects"] }),
    runtime({ id: "codex", name: "Codex", bytes: 5.5 * 1024 ** 3, entries: 789, latestAt: "2026-07-11T05:51:00.000Z", roots: ["~/.codex/config.toml", "~/.codex/sessions"] }),
    runtime({ id: "cursor", name: "Cursor", bytes: 17.4 * 1024 ** 3, entries: 3_812, running: "unknown", latestAt: "2026-07-11T04:58:00.000Z", roots: ["~/Library/Application Support/Cursor/User/settings.json", "~/Library/Application Support/Cursor/User/workspaceStorage"] }),
    runtime({ id: "openclaw", name: "OpenClaw", bytes: 384 * 1024 ** 2, entries: 461, latestAt: "2026-07-11T05:20:00.000Z", roots: ["~/.openclaw/openclaw.json", "~/.openclaw/agents"] }),
    runtime({ id: "hermes", name: "Hermes", bytes: 128 * 1024 ** 2, entries: 411, enabled: false, latestAt: null, roots: ["~/.hermes/config.yaml", "~/.hermes/sessions"] })
  ];
  return {
    schemaVersion: "0.1.0",
    generatedAt: now.toISOString(),
    platform: "demo",
    demo: { synthetic: true, label: "Demo fixture" },
    privacy: {
      readMessageBodies: false,
      readConfigValues: false,
      processArgumentsCaptured: false,
      networkCalls: false,
      mutations: []
    },
    summary: {
      runtimesKnown: 5,
      runtimesFound: 5,
      totalBytes: runtimes.reduce((sum, item) => sum + item.totals.bytes, 0),
      totalEntries: runtimes.reduce((sum, item) => sum + item.totals.entriesScanned, 0)
    },
    runtimes,
    findings: []
  };
}
