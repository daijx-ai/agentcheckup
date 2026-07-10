import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";

const src = resolve(import.meta.dirname, "../src");
const runtimeSource = readdirSync(src)
  .filter((name) => name.endsWith(".mjs"))
  .map((name) => ({ name, text: readFileSync(join(src, name), "utf8") }));

test("runtime source has no transcript/config content readers or network clients", () => {
  const forbidden = [
    /\breadFile(?:Sync)?\b/,
    /\bcreateReadStream\b/,
    /import\s*\{[^}]*\bopenSync\b/,
    /import\s*\{[^}]*\breadSync\b/,
    /from ["']node:https?["']/,
    /\bfetch\s*\(/,
    /\bshell\s*:\s*true/
  ];
  for (const file of runtimeSource) {
    for (const pattern of forbidden) {
      assert.doesNotMatch(file.text, pattern, `${file.name} violates ${pattern}`);
    }
  }
});

test("process probe is bounded and explicitly shell-free", () => {
  const source = runtimeSource.find((file) => file.name === "process-probe.mjs").text;
  assert.match(source, /execFileSync/);
  assert.match(source, /timeout:\s*1_500/);
  assert.match(source, /maxBuffer:/);
  assert.match(source, /shell:\s*false/);
});

test("filesystem inventory streams directory entries instead of expanding fan-out", () => {
  const source = runtimeSource.find((file) => file.name === "fs-inventory.mjs").text;
  assert.match(source, /opendirSync/);
  assert.doesNotMatch(source, /readdirSync/);
});

test("sensitive provider sources are never declared as scan roots", () => {
  const registry = runtimeSource.find((file) => file.name === "runtime-registry.mjs").text;
  for (const forbidden of ["auth.json", "history.jsonl", "session-env", "ItemTable", "cursorDiskKV", "secrets"]) {
    assert.doesNotMatch(registry, new RegExp(forbidden, "i"));
  }
});
