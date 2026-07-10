const DEFAULTS = {
  storageWarningBytes: 5 * 1024 ** 3,
  storageCriticalBytes: 20 * 1024 ** 3,
  entryWarningCount: 10_000,
  staleAfterMs: 30 * 24 * 60 * 60 * 1000
};

function namedClaim(runtime, name) {
  return runtime.claims.find((item) => item.claim === name);
}

function stateRoots(runtime) {
  return runtime.roots.filter((root) => root.role === "state");
}

function finding(ruleId, severity, runtime, message, evidence, remediation) {
  return {
    ruleId,
    severity,
    runtimeId: runtime.id,
    message,
    evidence: [...new Set(evidence.filter(Boolean))],
    remediation
  };
}

export function diagnose(runtime, options = {}) {
  const config = { ...DEFAULTS, now: new Date(), ...options };
  const findings = [];
  const evidenceRoots = stateRoots(runtime).map((root) => root.path);

  if (runtime.totals.bytes >= config.storageCriticalBytes) {
    findings.push(finding(
      "AC102", "warning", runtime,
      `${runtime.name} state storage exceeds the high-volume threshold.`,
      evidenceRoots,
      "Inspect the reported roots and the runtime's own retention documentation; AgentCheckup will not delete anything."
    ));
  } else if (runtime.totals.bytes >= config.storageWarningBytes) {
    findings.push(finding(
      "AC101", "warning", runtime,
      `${runtime.name} state storage exceeds the warning threshold.`,
      evidenceRoots,
      "Review the reported roots and the runtime's retention documentation before changing any files."
    ));
  }

  if (runtime.totals.entriesScanned > config.entryWarningCount) {
    findings.push(finding(
      "AC103", "warning", runtime,
      `${runtime.name} has a high state-entry count.`,
      evidenceRoots,
      "Inspect retention and archive behavior using the runtime's documented tools."
    ));
  }

  const configMarker = namedClaim(runtime, "config_marker");
  const statePresent = namedClaim(runtime, "state_present");
  const running = namedClaim(runtime, "running");
  if (configMarker?.state === "pass" && statePresent?.state !== "pass") {
    findings.push(finding(
      "AC104", "warning", runtime,
      `${runtime.name} has a config marker but no state root was observed.`,
      [...(configMarker.evidence || []), ...evidenceRoots],
      "Confirm the runtime's configured home and whether it has been started at least once."
    ));
  }

  if (runtime.activity.latestAt) {
    const ageMs = config.now.getTime() - new Date(runtime.activity.latestAt).getTime();
    if (ageMs >= config.staleAfterMs) {
      findings.push(finding(
        "AC105", "info", runtime,
        `${runtime.name} has no recent state-file activity.`,
        evidenceRoots,
        "Treat this as an age fact, not a failure; confirm whether the runtime is intentionally unused."
      ));
    }
  }

  if (runtime.totals.truncated) {
    findings.push(finding(
      "AC106", "warning", runtime,
      `${runtime.name} scan was partial; totals are lower bounds.`,
      stateRoots(runtime).filter((root) => root.truncated).map((root) => root.path),
      "Inspect the evidence root; increase the budget only when the reason is a declared scan limit."
    ));
  }

  if (runtime.totals.unreadableRoots > 0) {
    findings.push(finding(
      "AC107", "critical", runtime,
      `${runtime.name} has a state root that could not be inspected.`,
      stateRoots(runtime).filter((root) => root.kind === "unreadable" || (root.exists && !root.readable)).map((root) => root.path),
      "Check filesystem permissions manually; AgentCheckup will not change them."
    ));
  }

  if (running?.state === "pass" && statePresent?.state !== "pass") {
    findings.push(finding(
      "AC108", "warning", runtime,
      `${runtime.name} process was observed but no state root was found.`,
      [...(running.evidence || []), ...evidenceRoots],
      "Confirm whether the process uses a non-default home or profile."
    ));
  }

  const seen = new Set();
  const duplicatePaths = [];
  for (const root of runtime.roots) {
    if (seen.has(root.path)) duplicatePaths.push(root.path);
    seen.add(root.path);
  }
  if (duplicatePaths.length) {
    findings.push(finding(
      "AC109", "warning", runtime,
      `${runtime.name} resolves more than one declared root to the same evidence path.`,
      duplicatePaths,
      "Inspect the configured home/profile roots; no files need to be moved automatically."
    ));
  }

  return findings.sort((a, b) => a.ruleId.localeCompare(b.ruleId));
}

export function applyDoctor(scan, options = {}) {
  const findings = scan.runtimes.flatMap((runtime) => diagnose(runtime, options));
  return {
    ...scan,
    summary: {
      ...scan.summary,
      infos: findings.filter((item) => item.severity === "info").length,
      warnings: findings.filter((item) => item.severity === "warning").length,
      criticals: findings.filter((item) => item.severity === "critical").length
    },
    findings
  };
}
