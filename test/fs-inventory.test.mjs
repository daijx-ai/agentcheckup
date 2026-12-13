import assert from "node:assert/strict";
import { lstatSync, lutimesSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import test from "node:test";
import { inventoryPath, sanitizePath } from "../src/fs-inventory.mjs";

function fixture() {
  const home = mkdtempSync(join(tmpdir(), "agentcheckup-home-"));
  const outside = mkdtempSync(join(tmpdir(), "agentcheckup-outside-"));
  const root = join(home, ".codex", "sessions");
  mkdirSync(join(root, "nested"), { recursive: true });
  writeFileSync(join(root, "one.jsonl"), "one");
  writeFileSync(join(root, "nested", "two.jsonl"), "twotwo");
  writeFileSync(join(outside, "private.txt"), "must-not-be-counted");
  symlinkSync(outside, join(root, "outside-link"));
  const older = new Date("2026-07-11T01:02:02.000Z");
  const newest = new Date("2026-07-11T01:02:03.000Z");
  const outsideTime = new Date("2026-07-11T01:02:04.000Z");
  utimesSync(join(root, "one.jsonl"), older, older);
  lutimesSync(join(root, "outside-link"), older, older);
  utimesSync(join(outside, "private.txt"), outsideTime, outsideTime);
  utimesSync(join(root, "nested", "two.jsonl"), newest, newest);
  return { home, outside, root, newest };
}

test("inventoryPath counts metadata without following symlinks", () => {
  const data = fixture();
  try {
    const result = inventoryPath(data.root, { home: data.home });
    assert.equal(result.path, "~/.codex/sessions");
    assert.equal(result.exists, true);
    assert.equal(result.readable, true);
    assert.equal(result.files, 2);
    assert.equal(result.directories, 1);
    assert.equal(result.symlinks, 1);
    assert.equal(result.bytes, 9);
    assert.equal(result.newestMtime, data.newest.toISOString());
    assert.equal(result.truncated, false);
    assert.doesNotMatch(JSON.stringify(result), new RegExp(data.home));
    assert.doesNotMatch(JSON.stringify(result), /private\.txt/);
  } finally {
    rmSync(data.home, { recursive: true, force: true });
    rmSync(data.outside, { recursive: true, force: true });
  }
});

test("inventoryPath makes budget truncation explicit", () => {
  const data = fixture();
  try {
    const result = inventoryPath(data.root, { home: data.home, maxEntries: 2 });
    assert.equal(result.truncated, true);
    assert.ok(result.truncatedReasons.includes("entry_budget"));
    assert.equal(result.entriesScanned, 2);
  } finally {
    rmSync(data.home, { recursive: true, force: true });
    rmSync(data.outside, { recursive: true, force: true });
  }
});

test("sanitizePath never leaks an absolute home or outside path", () => {
  const data = fixture();
  try {
    assert.equal(sanitizePath(data.root, data.home), "~/.codex/sessions");
    assert.equal(sanitizePath(data.outside, data.home), `[outside-home]/${basename(data.outside)}`);
  } finally {
    rmSync(data.home, { recursive: true, force: true });
    rmSync(data.outside, { recursive: true, force: true });
  }
});

test("a nested metadata error marks totals as a lower bound", () => {
  const data = fixture();
  try {
    const result = inventoryPath(data.root, {
      home: data.home,
      lstatSyncImpl(path) {
        if (path.endsWith("two.jsonl")) {
          const error = new Error("synthetic private detail");
          error.code = "EACCES";
          throw error;
        }
        return lstatSync(path);
      }
    });
    assert.equal(result.truncated, true);
    assert.ok(result.truncatedReasons.includes("entry_unreadable"));
    assert.deepEqual(result.errors, [{ code: "EACCES" }]);
    assert.doesNotMatch(JSON.stringify(result), /synthetic private detail/);
  } finally {
    rmSync(data.home, { recursive: true, force: true });
    rmSync(data.outside, { recursive: true, force: true });
  }
});
