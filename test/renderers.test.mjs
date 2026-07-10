import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { renderHtml } from "../src/render-html.mjs";
import { renderJson } from "../src/render-json.mjs";
import { renderTerminal } from "../src/render-terminal.mjs";

const report = {
  schemaVersion: "0.1.0",
  generatedAt: "2026-07-11T06:00:00.000Z",
  platform: "darwin",
  privacy: {
    readMessageBodies: false,
    readConfigValues: false,
    processArgumentsCaptured: false,
    networkCalls: false,
    mutations: []
  },
  summary: {
    runtimesKnown: 1,
    runtimesFound: 1,
    totalBytes: 6_442_450_944,
    totalEntries: 42,
    infos: 0,
    warnings: 1,
    criticals: 0
  },
  runtimes: [{
    id: "fixture",
    name: "<script>alert(1)</script>",
    detected: true,
    claims: [
      { claim: "config_marker", state: "pass", reason: "fixture", evidence: ["~/.fixture/config"] },
      { claim: "state_present", state: "pass", reason: "fixture", evidence: ["~/.fixture/state"] },
      { claim: "running", state: "unknown", reason: "process_probe_skipped", evidence: [] },
      { claim: "delivered", state: "unknown", reason: "not_scanned", evidence: [] },
      { claim: "verified", state: "unknown", reason: "no_canary", evidence: [] }
    ],
    roots: [],
    totals: { files: 4, directories: 2, symlinks: 0, bytes: 6_442_450_944, entriesScanned: 42, truncated: false, unreadableRoots: 0 },
    activity: { state: "pass", latestAt: "2026-07-11T05:00:00.000Z", reason: "recent" }
  }],
  findings: [{
    ruleId: "AC101",
    severity: "warning",
    runtimeId: "fixture",
    message: "Storage needs review <img src=x onerror=alert(1)>",
    evidence: ["~/.fixture/state"],
    remediation: "Inspect it; do not delete automatically."
  }]
};

test("terminal makes proof boundaries and privacy visible", () => {
  const output = renderTerminal(report);
  assert.match(output, /read-only/);
  assert.match(output, /no message bodies read/);
  assert.match(output, /config_marker ✓/);
  assert.match(output, /evidence: ~\/\.fixture\/config/);
  assert.match(output, /running \?/);
  assert.match(output, /AC101/);
  assert.match(output, /6\.0 GB/);
});

test("JSON renderer preserves the normalized schema", () => {
  assert.deepEqual(JSON.parse(renderJson(report)), report);
  const schema = JSON.parse(readFileSync(resolve(import.meta.dirname, "../schema/agentcheckup-report.schema.json"), "utf8"));
  assert.equal(schema.properties.schemaVersion.const, report.schemaVersion);
});

test("HTML is self-contained, escaped, and contains a privacy receipt", () => {
  const html = renderHtml(report);
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /Privacy receipt/);
  assert.match(html, /~\/\.fixture\/config/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<img src=x/i);
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.doesNotMatch(html, /\/Users\//);
});
