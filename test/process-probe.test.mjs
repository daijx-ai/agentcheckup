import assert from "node:assert/strict";
import test from "node:test";
import { probeProcessNames } from "../src/process-probe.mjs";

test("POSIX probe retains basenames and never uses a shell", () => {
  let invocation;
  const names = probeProcessNames({
    platform: "darwin",
    execFileSyncImpl(command, args, options) {
      invocation = { command, args, options };
      return "/usr/local/bin/codex\n/Applications/Cursor.app/Contents/MacOS/Cursor\n";
    }
  });
  assert.deepEqual(names, ["codex", "Cursor"]);
  assert.equal(invocation.command, "ps");
  assert.deepEqual(invocation.args, ["-axo", "comm="]);
  assert.equal(invocation.options.shell, false);
  assert.ok(invocation.options.timeout <= 2_000);
});

test("Windows probe keeps image names only", () => {
  const names = probeProcessNames({
    platform: "win32",
    execFileSyncImpl() {
      return '"Cursor.exe","123","Console","1","1,024 K"\r\n"codex.exe","456","Console","1","2,048 K"\r\n';
    }
  });
  assert.deepEqual(names, ["Cursor.exe", "codex.exe"]);
});

test("probe failure becomes unknown instead of an execution error", () => {
  const names = probeProcessNames({
    platform: "linux",
    execFileSyncImpl() {
      throw new Error("not available");
    }
  });
  assert.equal(names, null);
});
