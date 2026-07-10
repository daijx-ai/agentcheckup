import { formatBytes, stateSymbol } from "./render-utils.mjs";

const DISPLAY_CLAIMS = ["config_marker", "state_present", "running", "delivered", "verified"];

function claimText(runtime, name) {
  const item = runtime.claims.find((entry) => entry.claim === name);
  const boundary = item?.evidence?.length
    ? `evidence: ${item.evidence.join(", ")}`
    : `boundary: ${item?.reason || "not_reported"}`;
  return `${name} ${stateSymbol(item?.state || "unknown")}  ${boundary}`;
}

export function renderTerminal(report) {
  const summary = report.summary;
  const issueCount = (summary.warnings || 0) + (summary.criticals || 0);
  const lines = [
    "AgentCheckup 0.1.0 · read-only · no message bodies read",
    ...(report.demo?.synthetic ? [`Synthetic demo data · ${report.demo.label} · not a real machine`] : []),
    `${summary.runtimesKnown} runtimes · ${summary.runtimesFound} found · ${issueCount} finding${issueCount === 1 ? "" : "s"}`,
    ""
  ];

  for (const runtime of report.runtimes) {
    lines.push(runtime.name);
    for (const name of DISPLAY_CLAIMS) lines.push(`  ${claimText(runtime, name)}`);
    lines.push(`  ${formatBytes(runtime.totals.bytes)} · ${runtime.totals.entriesScanned} entries · latest ${runtime.activity.latestAt || "unknown"}`);
  }

  if (report.findings.length) {
    lines.push("", `${report.findings.length} finding${report.findings.length === 1 ? "" : "s"}`);
    for (const item of report.findings) {
      lines.push(`${item.severity.toUpperCase()} ${item.ruleId} ${item.message}`);
      if (item.evidence.length) lines.push(`     evidence: ${item.evidence.join(", ")}`);
      lines.push(`     next: ${item.remediation}`);
    }
  } else {
    lines.push("", "No metadata-only health findings.");
  }

  lines.push("", "Proof boundary: delivered and verified stay unknown because no canary was run.");
  return `${lines.join("\n")}\n`;
}
