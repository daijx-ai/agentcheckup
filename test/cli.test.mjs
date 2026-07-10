import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import test from "node:test";
import { join, resolve } from "node:path";

const bin = resolve(import.meta.dirname, "../bin/agentcheckup.mjs");

function run(...args) {
  return spawnSync(process.execPath, [bin, ...args], { encoding: "utf8" });
}

test("--help prints the command surface", () => {
  const result = run("--help");
  assert.equal(result.status, 0);
  assert.match(result.stdout, /AgentCheckup/);
  assert.match(result.stdout, /scan/);
  assert.match(result.stdout, /doctor/);
  assert.match(result.stdout, /report/);
  assert.equal(result.stderr, "");
});

test("no arguments runs the useful read-only doctor", () => {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-default-"));
  try {
    const result = spawnSync(process.execPath, [bin], {
      encoding: "utf8",
      env: { ...process.env, AGENTCHECKUP_HOME: home }
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Proof boundary/);
    assert.match(result.stdout, /5 runtimes · 0 found/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("--version prints the package version", () => {
  const result = run("--version");
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), "0.1.0");
});

test("invalid commands fail without a stack trace", () => {
  const result = run("repair");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown command: repair/);
  assert.doesNotMatch(result.stderr, /\n\s+at /);
});

test("scan returns stable JSON for an alternate empty home", () => {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-cli-"));
  try {
    const result = run("scan", "--json", "--home", home, "--no-processes", "--now", "2026-07-11T06:00:00.000Z");
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.generatedAt, "2026-07-11T06:00:00.000Z");
    assert.equal(report.summary.runtimesFound, 0);
    assert.equal(report.runtimes[0].claims.find((item) => item.claim === "running").state, "unknown");
    assert.doesNotMatch(result.stdout, new RegExp(home));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("doctor --strict exits 2 for evidence mismatches", () => {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-cli-"));
  try {
    mkdirSync(join(home, ".codex"), { recursive: true });
    writeFileSync(join(home, ".codex", "config.toml"), "synthetic = true\n");
    const result = run("doctor", "--json", "--strict", "--home", home, "--no-processes", "--now", "2026-07-11T06:00:00.000Z");
    assert.equal(result.status, 2, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.ok(report.findings.some((item) => item.ruleId === "AC104" && item.runtimeId === "codex"));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("report writes only the requested self-contained HTML file", () => {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-cli-"));
  const output = join(home, "report.html");
  try {
    const result = run("report", "--home", home, "--no-processes", "--now", "2026-07-11T06:00:00.000Z", "--html", output);
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(output, "utf8"), /Privacy receipt/);
    assert.match(result.stdout, /Wrote AgentCheckup report/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("report requires an explicit output path", () => {
  const result = run("report");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /--html <path> is required/);
});

test("--demo produces an unmistakable synthetic report without scanning the real home", () => {
  const directory = mkdtempSync(join(tmpdir(), "agentcheckup-demo-"));
  const output = join(directory, "index.html");
  try {
    const result = run("report", "--demo", "--now", "2026-07-11T06:00:00.000Z", "--html", output);
    assert.equal(result.status, 0, result.stderr);
    const html = readFileSync(output, "utf8");
    assert.match(html, /Synthetic demo data/);
    assert.match(html, /Demo fixture/);
    assert.doesNotMatch(html, new RegExp(process.env.HOME));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("global --demo defaults to doctor", () => {
  const result = run("--demo");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Synthetic demo data/);
  assert.match(result.stdout, /config_marker/);
});

test("unexpected write failures use a stable code without leaking the target path", () => {
  const directory = mkdtempSync(join(tmpdir(), "agentcheckup-error-"));
  const output = join(directory, "missing", "private-report.html");
  try {
    const result = run("report", "--demo", "--html", output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /AgentCheckup failed: OUTPUT_WRITE_FAILED/);
    assert.doesNotMatch(result.stderr, new RegExp(directory));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
