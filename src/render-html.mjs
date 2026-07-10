import { escapeHtml, formatBytes, stateSymbol } from "./render-utils.mjs";

const DISPLAY_CLAIMS = ["config_marker", "state_present", "running", "delivered", "verified"];

function claimCards(runtime) {
  return DISPLAY_CLAIMS.map((name) => {
    const item = runtime.claims.find((entry) => entry.claim === name) || { state: "unknown", reason: "not_reported" };
    const proof = item.evidence?.length ? item.evidence.join(", ") : item.reason;
    return `<div class="claim ${escapeHtml(item.state)}"><span>${escapeHtml(name)}</span><strong>${stateSymbol(item.state)}</strong><small>${escapeHtml(item.reason)}</small><em>${escapeHtml(proof)}</em></div>`;
  }).join("");
}

function runtimeCard(runtime) {
  return `<article class="runtime">
    <header><div><p class="eyebrow">${escapeHtml(runtime.id)}</p><h2>${escapeHtml(runtime.name)}</h2></div><span class="detected ${runtime.detected ? "yes" : "no"}">${runtime.detected ? "found" : "not found"}</span></header>
    <div class="claims">${claimCards(runtime)}</div>
    <footer><span>${formatBytes(runtime.totals.bytes)}</span><span>${runtime.totals.entriesScanned} entries</span><span>latest ${escapeHtml(runtime.activity.latestAt || "unknown")}</span></footer>
  </article>`;
}

function findingCard(item) {
  return `<article class="finding ${escapeHtml(item.severity)}">
    <div><span>${escapeHtml(item.severity)}</span><strong>${escapeHtml(item.ruleId)}</strong></div>
    <h3>${escapeHtml(item.message)}</h3>
    ${item.evidence.length ? `<p><b>Evidence</b> ${item.evidence.map(escapeHtml).join(", ")}</p>` : ""}
    <p><b>Next</b> ${escapeHtml(item.remediation)}</p>
  </article>`;
}

export function renderHtml(report) {
  const issueCount = (report.summary.warnings || 0) + (report.summary.criticals || 0);
  const demoNotice = report.demo?.synthetic
    ? `<p class="promise"><strong>Synthetic demo data · ${escapeHtml(report.demo.label)}</strong> This page does not describe a real machine.</p>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>AgentCheckup report</title>
<style>
:root{--bg:#f5f4ef;--panel:#fff;--ink:#171714;--muted:#6c6a62;--line:#d9d6cb;--green:#17633d;--amber:#8b5b08;--red:#9d2d2d}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.wrap{width:min(1080px,calc(100% - 32px));margin:0 auto;padding:48px 0 72px}.top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;padding-bottom:26px;border-bottom:1px solid var(--line)}.brand{display:flex;gap:14px;align-items:center}.mark{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--ink);color:var(--panel);font-weight:800}.eyebrow{margin:0;color:var(--muted);font:700 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:.08em}h1,h2,h3,p{margin-top:0}h1{margin-bottom:4px;font-size:28px;letter-spacing:-.04em}.summary{display:flex;gap:20px}.metric strong{display:block;font-size:24px}.metric span{color:var(--muted);font-size:12px}.promise{margin:26px 0;padding:18px 20px;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--panel) 72%,transparent)}.promise strong{color:var(--green)}.grid{display:grid;gap:14px}.runtime{padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}.runtime header{display:flex;justify-content:space-between;gap:16px;align-items:center}.runtime h2{margin:3px 0 0;font-size:20px}.detected{padding:4px 9px;border-radius:999px;font-size:11px;font-weight:750}.detected.yes{color:var(--green);background:#e6f3ea}.detected.no{color:var(--muted);background:#eeece5}.claims{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:18px 0}.claim{min-width:0;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg)}.claim span,.claim small,.claim em{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.claim span{font-size:11px;text-transform:uppercase;color:var(--muted)}.claim strong{font-size:20px}.claim small{font:10px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted)}.claim em{margin-top:5px;color:var(--muted);font:normal 9px ui-monospace,SFMono-Regular,Menlo,monospace}.claim.pass strong{color:var(--green)}.claim.unknown strong{color:var(--amber)}.runtime footer{display:flex;gap:18px;color:var(--muted);font-size:12px}.section-title{margin:34px 0 12px}.findings{display:grid;gap:10px}.finding{padding:16px 18px;border-left:4px solid var(--amber);background:var(--panel);border-radius:8px}.finding>div{display:flex;gap:8px;align-items:center}.finding.critical{border-left-color:var(--red)}.finding.info{border-left-color:var(--muted)}.finding h3{margin:8px 0}.finding p{margin:5px 0;color:var(--muted)}.privacy{margin-top:34px;padding:22px;border:1px solid var(--line);border-radius:16px}.privacy ul{columns:2;margin-bottom:0;padding-left:20px}.fine{margin-top:18px;color:var(--muted);font-size:12px}@media(max-width:720px){.top{display:block}.summary{margin-top:22px}.claims{grid-template-columns:repeat(2,1fr)}.runtime footer{display:grid;gap:3px}.privacy ul{columns:1}}
</style>
</head>
<body><main class="wrap">
  <section class="top"><div class="brand"><div class="mark">AC</div><div><p class="eyebrow">Local coding-agent state doctor</p><h1>AgentCheckup</h1><p>A marker is not configuration. Stored state is not a running process. Every word needs evidence.</p></div></div><div class="summary"><div class="metric"><strong>${report.summary.runtimesFound}/${report.summary.runtimesKnown}</strong><span>runtimes found</span></div><div class="metric"><strong>${issueCount}</strong><span>findings</span></div><div class="metric"><strong>${formatBytes(report.summary.totalBytes)}</strong><span>state storage</span></div></div></section>
  ${demoNotice}
  <p class="promise"><strong>Read-only quick scan.</strong> No message bodies, config values, process arguments, network calls, or agent-state mutations.</p>
  <section class="grid">${report.runtimes.map(runtimeCard).join("")}</section>
  <h2 class="section-title">Findings</h2>
  <section class="findings">${report.findings.length ? report.findings.map(findingCard).join("") : "<p>No metadata-only health findings.</p>"}</section>
  <section class="privacy"><p class="eyebrow">Privacy receipt</p><h2>What this scan did not do</h2><ul><li>Read message bodies: no</li><li>Read config values: no</li><li>Capture process arguments: no</li><li>Make network calls: no</li><li>Mutate agent state: no</li><li>Run a delivery canary: no</li></ul><p class="fine">Generated ${escapeHtml(report.generatedAt)} · ${escapeHtml(report.platform)} · schema ${escapeHtml(report.schemaVersion)}</p></section>
</main></body></html>\n`;
}
