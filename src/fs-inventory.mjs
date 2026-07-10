import { lstatSync, opendirSync } from "node:fs";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";

const DEFAULT_MAX_ENTRIES = 50_000;
const DEFAULT_MAX_DEPTH = 12;

export function sanitizePath(target, home) {
  const resolvedHome = resolve(home);
  const resolvedTarget = resolve(target);
  const rel = relative(resolvedHome, resolvedTarget);
  if (!rel) return "~";
  if (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)) {
    return `~/${rel.split(sep).join("/")}`;
  }
  return `[outside-home]/${basename(resolvedTarget)}`;
}

function baseResult(path, home) {
  return {
    path: sanitizePath(path, home),
    exists: false,
    readable: false,
    kind: "missing",
    files: 0,
    directories: 0,
    symlinks: 0,
    bytes: 0,
    entriesScanned: 0,
    newestMtime: null,
    truncated: false,
    truncatedReasons: [],
    errors: []
  };
}

function pushReason(result, reason) {
  if (!result.truncatedReasons.includes(reason)) result.truncatedReasons.push(reason);
  result.truncated = true;
}

function recordError(result, error) {
  result.errors.push({ code: error?.code || "UNKNOWN" });
}

function recordArtifact(result, stats) {
  const value = stats.mtime.toISOString();
  if (!result.newestMtime || value > result.newestMtime) result.newestMtime = value;
}

export function inventoryPath(path, options) {
  const {
    home,
    maxEntries = DEFAULT_MAX_ENTRIES,
    maxDepth = DEFAULT_MAX_DEPTH,
    lstatSyncImpl = lstatSync,
    opendirSyncImpl = opendirSync
  } = options;
  const result = baseResult(path, home);

  let rootStats;
  try {
    rootStats = lstatSyncImpl(path);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      result.kind = "unreadable";
      recordError(result, error);
    }
    return result;
  }

  result.exists = true;
  result.readable = true;
  if (rootStats.isSymbolicLink()) {
    result.kind = "symlink";
    result.symlinks = 1;
    result.entriesScanned = 1;
    recordArtifact(result, rootStats);
    return result;
  }
  if (rootStats.isFile()) {
    result.kind = "file";
    result.files = 1;
    result.bytes = rootStats.size;
    result.entriesScanned = 1;
    recordArtifact(result, rootStats);
    return result;
  }
  if (!rootStats.isDirectory()) {
    result.kind = "other";
    return result;
  }

  result.kind = "directory";
  let rootDirectory;
  try {
    rootDirectory = opendirSyncImpl(path);
  } catch (error) {
    result.readable = false;
    result.kind = "unreadable";
    recordError(result, error);
    return result;
  }

  const stack = [{ path, depth: 0, directory: rootDirectory }];
  try {
    while (stack.length) {
      if (result.entriesScanned >= maxEntries) {
        pushReason(result, "entry_budget");
        break;
      }
      const frame = stack.at(-1);
      let dirent;
      try {
        dirent = frame.directory.readSync();
      } catch (error) {
        recordError(result, error);
        pushReason(result, "subtree_unreadable");
        try { frame.directory.closeSync(); } catch { /* already closed */ }
        stack.pop();
        continue;
      }
      if (!dirent) {
        try { frame.directory.closeSync(); } catch { /* already closed */ }
        stack.pop();
        continue;
      }

      const entry = { path: resolve(frame.path, dirent.name), depth: frame.depth + 1 };
      let stats;
      try {
        stats = lstatSyncImpl(entry.path);
      } catch (error) {
        result.entriesScanned += 1;
        recordError(result, error);
        pushReason(result, "entry_unreadable");
        continue;
      }
      result.entriesScanned += 1;

      if (stats.isSymbolicLink()) {
        result.symlinks += 1;
        recordArtifact(result, stats);
        continue;
      }
      if (stats.isFile()) {
        result.files += 1;
        result.bytes += stats.size;
        recordArtifact(result, stats);
        continue;
      }
      if (!stats.isDirectory()) continue;

      result.directories += 1;
      if (entry.depth >= maxDepth) {
        pushReason(result, "depth_budget");
        continue;
      }
      try {
        stack.push({ path: entry.path, depth: entry.depth, directory: opendirSyncImpl(entry.path) });
      } catch (error) {
        recordError(result, error);
        pushReason(result, "subtree_unreadable");
      }
    }
  } finally {
    for (const frame of stack) {
      try { frame.directory.closeSync(); } catch { /* already closed */ }
    }
  }

  return result;
}
