import { execFileSync } from "node:child_process";
import { basename } from "node:path";

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function parseWindows(output) {
  return unique(String(output)
    .split(/\r?\n/)
    .map((line) => line.match(/^"((?:[^"]|"")*)"/)?.[1]?.replace(/""/g, '"')));
}

function parsePosix(output) {
  return unique(String(output)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((command) => basename(command)));
}

export function probeProcessNames({
  platform = process.platform,
  execFileSyncImpl = execFileSync
} = {}) {
  const windows = platform === "win32";
  const command = windows ? "tasklist" : "ps";
  const args = windows ? ["/FO", "CSV", "/NH"] : ["-axo", "comm="];
  try {
    const output = execFileSyncImpl(command, args, {
      encoding: "utf8",
      timeout: 1_500,
      maxBuffer: 1024 * 1024,
      shell: false,
      windowsHide: true
    });
    return windows ? parseWindows(output) : parsePosix(output);
  } catch {
    return null;
  }
}
