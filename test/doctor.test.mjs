import assert from "node:assert/strict";
import test from "node:test";
import { applyDoctor, diagnose } from "../src/doctor.mjs";

function runtime(overrides = {}) {
  return {
    id: "fixture",
    name: "Fixture",
    detected: true,
    claims: [
      { claim: "config_marker", state: "pass", reason: "fixture", evidence: ["~/.fixture/config"] },
      { claim: "state_present", state: "pass", reason: "fixture", evidence: ["~/.fixture/state"] },
      { claim: "configured", state: "unknown", reason: "not_probed", evidence: [] },
      { claim: "enabled", state: "unknown", reason: "not_probed", evidence: [] },
      { claim: "running", state: "absent", reason: "fixture", evidence: [] },
      { claim: "delivered", state: "unknown", reason: "fixture", evidence: [] },
      { claim: "verified", state: "unknown", reason: "fixture", evidence: [] }
    ],
    roots: [{ role: "state", path: "~/.fixture/state", exists: true, readable: true, truncated: false }],
    totals: {
      bytes: 0,
      entriesScanned: 0,
      truncated: false,
      unreadableRoots: 0
    },
    activity: { state: "pass", latestAt: "2026-07-11T00:00:00.000Z", reason: "fixture" },
    ...overrides
  };
}

function ids(item, options = {}) {
  return diagnose(item, {
    storageWarningBytes: 5,
    storageCriticalBytes: 20,
    entryWarningCount: 10,
    now: new Date("2026-07-11T06:00:00.000Z"),
    ...options
  }).map((finding) => finding.ruleId);
}

test("storage and entry thresholds are deterministic", () => {
  assert.deepEqual(ids(runtime({ totals: { bytes: 6, entriesScanned: 0, truncated: false, unreadableRoots: 0 } })), ["AC101"]);
  assert.deepEqual(ids(runtime({ totals: { bytes: 21, entriesScanned: 0, truncated: false, unreadableRoots: 0 } })), ["AC102"]);
  assert.deepEqual(ids(runtime({ totals: { bytes: 0, entriesScanned: 11, truncated: false, unreadableRoots: 0 } })), ["AC103"]);
});

test("evidence mismatches and scan limits receive stable rule ids", () => {
  const configuredNotEnabled = runtime();
  configuredNotEnabled.claims.find((item) => item.claim === "state_present").state = "absent";
  assert.ok(ids(configuredNotEnabled).includes("AC104"));

  assert.ok(ids(runtime({ activity: { state: "absent", latestAt: "2026-01-01T00:00:00.000Z" } })).includes("AC105"));
  assert.ok(ids(runtime({ totals: { bytes: 0, entriesScanned: 1, truncated: true, unreadableRoots: 0 } })).includes("AC106"));
  assert.ok(ids(runtime({
    totals: { bytes: 0, entriesScanned: 1, truncated: false, unreadableRoots: 1 },
    roots: [{ role: "state", path: "~/.fixture/state", exists: true, readable: false, truncated: false }]
  })).includes("AC107"));

  const runningWithoutState = runtime();
  runningWithoutState.claims.find((item) => item.claim === "running").state = "pass";
  runningWithoutState.claims.find((item) => item.claim === "state_present").state = "absent";
  assert.ok(ids(runningWithoutState).includes("AC108"));

  assert.ok(ids(runtime({
    roots: [
      { role: "state", path: "~/.fixture/state", exists: true, readable: true, truncated: false },
      { role: "state", path: "~/.fixture/state", exists: true, readable: true, truncated: false }
    ]
  })).includes("AC109"));
});

test("unknown delivery and verification are honest facts, not health failures", () => {
  assert.deepEqual(ids(runtime()), []);
});

test("applyDoctor adds findings and severity totals without mutating the scan", () => {
  const scan = {
    summary: { runtimesKnown: 1, runtimesFound: 1 },
    runtimes: [runtime({ totals: { bytes: 21, entriesScanned: 0, truncated: false, unreadableRoots: 0 } })],
    findings: []
  };
  const report = applyDoctor(scan, { storageWarningBytes: 5, storageCriticalBytes: 20 });
  assert.equal(report.findings[0].ruleId, "AC102");
  assert.equal(report.summary.criticals, 0);
  assert.equal(report.summary.warnings, 1);
  assert.deepEqual(scan.findings, []);
});
