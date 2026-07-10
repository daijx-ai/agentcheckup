import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { applyDoctor } from "../src/doctor.mjs";
import { inventoryPath } from "../src/fs-inventory.mjs";
import { scanRuntimes } from "../src/scan.mjs";

const CANARY = "DO_NOT_READ_SECRET_agentcheckup_fixture";

function cursorUserRoot(home, platform) {
  if (platform === "darwin") return join(home, "Library", "Application Support", "Cursor", "User");
  if (platform === "win32") return join(home, "AppData", "Roaming", "Cursor", "User");
  return join(home, ".config", "Cursor", "User");
}

function makeHome({ populated = true, platform = "darwin" } = {}) {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-scan-"));
  if (!populated) return home;

  const file = (path) => {
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, CANARY);
  };
  file(join(home, ".claude", "settings.json"));
  file(join(home, ".claude", "projects", "synthetic", "session.jsonl"));
  file(join(home, ".codex", "config.toml"));
  file(join(home, ".codex", "sessions", "2026", "07", "11", "rollout.jsonl"));
  const cursor = cursorUserRoot(home, platform);
  file(join(cursor, "settings.json"));
  file(join(cursor, "workspaceStorage", "fixture", "state.vscdb"));
  file(join(home, ".openclaw", "openclaw.json"));
  file(join(home, ".openclaw", "agents", "fixture", "sessions", "session.jsonl"));
  file(join(home, ".hermes", "config.yaml"));
  file(join(home, ".hermes", "sessions", "session.jsonl"));
  return home;
}

function claim(runtime, name) {
  return runtime.claims.find((item) => item.claim === name);
}

test("scan keeps five runtime states separate and emits a privacy receipt", () => {
  const home = makeHome();
  try {
    const report = scanRuntimes({
      home,
      platform: "darwin",
      processNames: ["Claude", "codex"],
      now: new Date("2026-07-11T06:00:00.000Z")
    });
    assert.deepEqual(report.runtimes.map((runtime) => runtime.id), [
      "claude-code", "codex", "cursor", "openclaw", "hermes"
    ]);
    for (const runtime of report.runtimes) {
      assert.equal(runtime.detected, true, runtime.id);
      assert.equal(claim(runtime, "config_marker").state, "pass", runtime.id);
      assert.equal(claim(runtime, "state_present").state, "pass", runtime.id);
      assert.equal(claim(runtime, "configured").state, "unknown", runtime.id);
      assert.equal(claim(runtime, "enabled").state, "unknown", runtime.id);
      assert.equal(claim(runtime, "copied").state, "not_applicable", runtime.id);
      assert.equal(claim(runtime, "delivered").state, "unknown", runtime.id);
      assert.equal(claim(runtime, "verified").state, "unknown", runtime.id);
    }
    assert.equal(claim(report.runtimes[0], "running").state, "pass");
    assert.equal(claim(report.runtimes[1], "running").state, "pass");
    assert.equal(claim(report.runtimes[2], "running").state, "unknown");
    assert.equal(claim(report.runtimes[2], "running").reason, "known_process_name_not_observed");
    assert.equal(report.privacy.readMessageBodies, false);
    assert.equal(report.privacy.readConfigValues, false);
    assert.equal(report.privacy.networkCalls, false);
    assert.deepEqual(report.privacy.mutations, []);
    assert.equal(report.summary.runtimesKnown, 5);
    assert.equal(report.summary.runtimesFound, 5);
    const cursorRoots = report.runtimes.find((runtime) => runtime.id === "cursor").roots.map((root) => root.path);
    assert.ok(cursorRoots.includes("~/Library/Application Support/Cursor/User/globalStorage/state.vscdb"));
    assert.ok(!cursorRoots.includes("~/Library/Application Support/Cursor/User/globalStorage"));
    const hermesRoots = report.runtimes.find((runtime) => runtime.id === "hermes").roots.map((root) => root.path);
    assert.ok(hermesRoots.every((path) => !path.includes("Desktop/codex/hermes")));
    assert.doesNotMatch(JSON.stringify(report), new RegExp(home));
    assert.doesNotMatch(JSON.stringify(report), new RegExp(CANARY));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("an empty home is a normal not-found report", () => {
  const home = makeHome({ populated: false });
  try {
    const report = scanRuntimes({
      home,
      platform: "linux",
      processNames: null,
      now: new Date("2026-07-11T06:00:00.000Z")
    });
    assert.equal(report.summary.runtimesFound, 0);
    for (const runtime of report.runtimes) {
      assert.equal(runtime.detected, false);
      assert.equal(claim(runtime, "config_marker").state, "absent");
      assert.equal(claim(runtime, "state_present").state, "absent");
      assert.equal(claim(runtime, "configured").state, "unknown");
      assert.equal(claim(runtime, "enabled").state, "unknown");
      assert.equal(claim(runtime, "running").state, "unknown");
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("Linux and Windows Cursor path declarations are fixture-tested", () => {
  for (const platform of ["linux", "win32"]) {
    const home = makeHome({ platform });
    try {
      const report = scanRuntimes({
        home,
        platform,
        processNames: null,
        now: new Date("2026-07-11T06:00:00.000Z")
      });
      const cursor = report.runtimes.find((runtime) => runtime.id === "cursor");
      assert.equal(claim(cursor, "config_marker").state, "pass", platform);
      assert.equal(claim(cursor, "state_present").state, "pass", platform);
      assert.doesNotMatch(JSON.stringify(cursor), new RegExp(home));
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
});

test("a root lstat permission error stays unknown and triggers AC107", () => {
  const home = makeHome({ populated: false });
  try {
    const scan = scanRuntimes({
      home,
      platform: "darwin",
      processNames: null,
      now: new Date("2026-07-11T06:00:00.000Z"),
      inventoryPathImpl(path, options) {
        if (path.endsWith(join(".codex", "sessions"))) {
          return {
            path: "~/.codex/sessions",
            exists: false,
            readable: false,
            kind: "unreadable",
            files: 0,
            directories: 0,
            symlinks: 0,
            bytes: 0,
            entriesScanned: 0,
            newestMtime: null,
            truncated: false,
            truncatedReasons: [],
            errors: [{ code: "EACCES" }]
          };
        }
        return inventoryPath(path, options);
      }
    });
    const codex = scan.runtimes.find((runtime) => runtime.id === "codex");
    assert.equal(claim(codex, "state_present").state, "unknown");
    assert.equal(codex.totals.unreadableRoots, 1);
    const report = applyDoctor(scan, { now: new Date("2026-07-11T06:00:00.000Z") });
    assert.ok(report.findings.some((finding) => finding.ruleId === "AC107" && finding.runtimeId === "codex"));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
