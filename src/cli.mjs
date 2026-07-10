import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { applyDoctor } from "./doctor.mjs";
import { demoScan } from "./demo.mjs";
import { probeProcessNames } from "./process-probe.mjs";
import { renderHtml } from "./render-html.mjs";
import { renderJson } from "./render-json.mjs";
import { renderTerminal } from "./render-terminal.mjs";
import { scanRuntimes } from "./scan.mjs";

export const VERSION = "0.1.0";

const HELP = `AgentCheckup ${VERSION}
Read-only health checks for every coding agent on your machine.

Usage:
  agentcheckup scan [--json] [--home <path>] [--no-processes]
  agentcheckup doctor [--json] [--strict] [--home <path>] [--no-processes]
  agentcheckup report --html <path> [--home <path>] [--no-processes]

Commands:
  scan      Inventory known runtimes and evidence paths
  doctor    Run deterministic, read-only health checks
  report    Write a self-contained local HTML report

Global options:
  --home <path>     Scan an alternate home (process probe stays off)
  --no-processes    Skip the process-name-only probe
  --now <ISO>       Override the report clock for reproducible support
  --demo            Use synthetic data; never scan the real machine
  --help            Show this help
  --version         Print the version
`;

function usageError(message) {
  const error = new Error(message);
  error.code = "USAGE";
  return error;
}

function parseOptions(args) {
  const options = {
    json: false,
    strict: false,
    noProcesses: false,
    demo: false,
    home: null,
    now: null,
    html: null
  };
  for (let index = 1; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--strict") options.strict = true;
    else if (arg === "--no-processes") options.noProcesses = true;
    else if (arg === "--demo") options.demo = true;
    else if (["--home", "--now", "--html"].includes(arg)) {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) throw usageError(`${arg} requires a value`);
      options[arg.slice(2)] = value;
      index += 1;
    } else {
      throw usageError(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function parseNow(value) {
  if (!value) return new Date();
  const now = new Date(value);
  if (Number.isNaN(now.getTime())) throw usageError(`Invalid --now value: ${value}`);
  return now;
}

function buildScan(options) {
  const now = parseNow(options.now);
  if (options.demo) return demoScan(now);
  const defaultHome = resolve(homedir());
  const home = resolve(options.home || process.env.AGENTCHECKUP_HOME || defaultHome);
  const useRealProcesses = !options.noProcesses && home === defaultHome;
  return scanRuntimes({
    home,
    platform: process.platform,
    processNames: useRealProcesses ? probeProcessNames() : null,
    now
  });
}

export async function runCli(args, io) {
  if (!args.length) args = ["doctor"];
  if (args.includes("--help") || args.includes("-h")) {
    io.stdout.write(HELP);
    return 0;
  }
  if (args.includes("--version") || args.includes("-v")) {
    io.stdout.write(`${VERSION}\n`);
    return 0;
  }
  if (args[0]?.startsWith("--")) args = ["doctor", ...args];

  const command = args[0];
  if (!["scan", "doctor", "report"].includes(command)) {
    io.stderr.write(`Unknown command: ${command}\nRun agentcheckup --help for usage.\n`);
    return 1;
  }
  let options;
  try {
    options = parseOptions(args);
    if (options.strict && command !== "doctor") throw usageError("--strict is only valid with doctor");
    if (command === "report" && !options.html) throw usageError("--html <path> is required for report");
  } catch (error) {
    io.stderr.write(`${error.message}\nRun agentcheckup --help for usage.\n`);
    return 1;
  }

  let report;
  try {
    const scan = buildScan(options);
    report = command === "scan" ? scan : applyDoctor(scan, { now: new Date(scan.generatedAt) });
  } catch (error) {
    if (error?.code === "USAGE") {
      io.stderr.write(`${error.message}\nRun agentcheckup --help for usage.\n`);
      return 1;
    }
    throw error;
  }

  if (command === "report") {
    const output = resolve(options.html);
    writeFileSync(output, renderHtml(report));
    io.stdout.write(`Wrote AgentCheckup report: ${output}\n`);
    return 0;
  }

  io.stdout.write(options.json ? renderJson(report) : renderTerminal(report));
  if (command === "doctor" && options.strict && ((report.summary.warnings || 0) + (report.summary.criticals || 0) > 0)) {
    return 2;
  }
  return 0;
}
