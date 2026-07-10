#!/usr/bin/env node
import { runCli } from "../src/cli.mjs";

try {
  process.exitCode = await runCli(process.argv.slice(2), {
    stdout: process.stdout,
    stderr: process.stderr
  });
} catch (error) {
  const outputCodes = new Set(["EACCES", "EISDIR", "ENOENT", "ENOSPC", "EROFS"]);
  const code = outputCodes.has(error?.code) ? "OUTPUT_WRITE_FAILED" : "INTERNAL_ERROR";
  process.stderr.write(`AgentCheckup failed: ${code}\n`);
  process.exitCode = 1;
}
