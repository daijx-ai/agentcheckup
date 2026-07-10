# AgentCheckup v0.1 design

## Product sentence

**Read-only health checks for every coding agent on your machine.**

AgentCheckup discovers Claude Code, Codex, Cursor, OpenClaw, and Hermes, then
shows what can actually be proven from local metadata. It calls artifacts
`config_marker` and `state_present`; it does not upgrade either into configured
or enabled without provider-native evidence.

## Problem

People running several coding agents repeatedly face the same ambiguity:

- a config file exists, but the runtime may not load it;
- a state directory exists, but the process may not be running;
- a cron is configured, but delivery may never have happened;
- a sidebar entry disappears, but the underlying session may still exist;
- session and snapshot directories can grow for months without a visible warning.

Most dashboards optimize for reading conversations. AgentCheckup optimizes for
operational truth: **what exists, what is active, what is unhealthy, and what is
still unknown.**

## First-minute path

```bash
git clone https://github.com/daijx66-crypto/agentcheckup.git
cd agentcheckup
node bin/agentcheckup.mjs doctor
node bin/agentcheckup.mjs report --html agentcheckup-report.html
```

Expected first screen:

```text
AgentCheckup · read-only · no message bodies read
5 runtimes · 3 found · 1 finding

Claude Code  config_marker ✓  state_present ✓  running ✓  verified ?
Codex        config_marker ✓  state_present ✓  running ✓  verified ?
Cursor       config_marker —  state_present ✓  running ?  verified ?
OpenClaw     config_marker —  state_present —  running ?  verified ?
Hermes       config_marker —  state_present —  running ?  verified ?

WARN AC101 Cursor state storage is 17.4 GB
     evidence: ~/Library/Application Support/Cursor/User/workspaceStorage
```

`?` means unknown, not failed. `—` means not found or not applicable, depending
on the accompanying reason.

## Commands

### `agentcheckup scan`

Inventories known roots using only directory entries and file metadata.

Options:

- `--json`: write the stable JSON schema to stdout.
- `--home <path>`: scan an alternate home directory; intended for fixtures,
  support bundles, and mounted user profiles.
- `--no-processes`: skip the read-only process-name probe.
- `--now <ISO>`: deterministic clock override for tests and support reproduction.

### `agentcheckup doctor`

Runs the same scan plus deterministic health rules. Findings do not mutate the
machine and every finding includes a rule id, severity, explanation, and
sanitized evidence path.

Options:

- all `scan` options;
- `--strict`: exit `2` when warning or critical findings exist;
- `--json`: return the report schema instead of terminal output.

### `agentcheckup report`

Projects the same facts into a self-contained static HTML file. No CDN, script,
font, analytics, or network request is included.

Options:

- `--html <path>`: required output path;
- all discovery options.

The command writes only the explicitly requested report file. Scanning itself is
read-only.

## Evidence semantics

AgentCheckup does not use one vague progress bar. Each word has a separate rule.

| Claim | Pass evidence | Unknown / not applicable |
| --- | --- | --- |
| `config_marker` | a provider-specific marker exists | marker absent |
| `copied` | not evaluated for base runtime health in v0.1 | always `not_applicable` |
| `state_present` | the provider's runtime state/session root is observed | root absent or unreadable |
| `configured` | no provider-native configuration proof is read | always `unknown` in v0.1 |
| `enabled` | no provider-native enablement proof is read | always `unknown` in v0.1 |
| `running` | a provider binary basename is present in a process-name-only probe | process probe skipped/unsupported or no known basename observed |
| `delivered` | no v0.1 provider has a safe delivery receipt adapter | always `unknown` |
| `verified` | no canary is sent in a read-only scan | always `unknown` |

Recent session metadata is reported as `active_recently`; it is never substituted
for `running`, `delivered`, or `verified`.

Every claim is represented as:

```json
{
  "claim": "running",
  "state": "pass",
  "reason": "process_name_observed",
  "evidence": ["process:codex"]
}
```

Allowed states are `pass`, `absent`, `unknown`, and `not_applicable`.

## Adapter boundary

Adapters declare paths and process aliases. They do not parse message bodies.

| Runtime | Config markers | State roots | Process aliases | v0.1 depth |
| --- | --- | --- | --- | --- |
| Claude Code | `~/.claude.json`, `~/.claude/settings.json` | `~/.claude/projects` | `claude`, `Claude` | metadata inventory |
| Codex | `~/.codex/config.toml` | `~/.codex/sessions`, `~/.codex/archived_sessions` | `codex`, `Codex` | metadata inventory |
| Cursor | platform-specific Cursor `User` root | `workspaceStorage`, `globalStorage/state.vscdb` metadata only | `Cursor`, `cursor` | storage inventory |
| OpenClaw | `~/.openclaw/openclaw.json` | `~/.openclaw/agents`, `~/.openclaw/cron` | `openclaw` | metadata inventory |
| Hermes | `~/.hermes` markers | `~/.hermes/sessions`, `~/.hermes/archive/sessions` | `hermes` | metadata inventory |

Platform-specific roots are declared explicitly for macOS, Linux, and Windows.
An adapter may return several roots; duplicate roots are de-duplicated by real
path when safe, without following directory symlinks during traversal.

## Metadata scan contract

The bounded walker collects only:

- path relative to the selected home, rendered with `~`;
- object kind: file, directory, symlink, or unreadable;
- byte size from filesystem metadata;
- modification time;
- file count and directory count;
- newest modification time;
- whether the configured scan budget was reached.

It never opens session files. It never reads config values. It never follows
symlinks. Default budgets are 50,000 entries and depth 12 per declared root. A truncated
scan is explicit evidence, not a silent success.

The process probe reads command basenames only (`ps ... comm` on POSIX,
image names from `tasklist` on Windows). Raw arguments are never retained or
rendered because they may contain prompts, paths, or secrets.

## Unified report schema

```text
Report
├── schemaVersion
├── generatedAt
├── platform
├── privacy
│   ├── readMessageBodies: false
│   ├── readConfigValues: false
│   ├── networkCalls: false
│   └── mutations: []
├── summary
│   ├── runtimesKnown
│   ├── runtimesFound
│   ├── warnings
│   └── criticals
├── runtimes[]
│   ├── id / name
│   ├── detected
│   ├── claims[]
│   ├── roots[]
│   ├── totals
│   └── activity
└── findings[]
    ├── ruleId / severity
    ├── runtimeId
    ├── message
    ├── evidence[]
    └── remediation
```

Terminal, JSON, and HTML are projections of this single schema.

## Doctor rules

v0.1 rules are deterministic and metadata-only:

- `AC101 storage_warning`: runtime state exceeds 5 GiB.
- `AC102 storage_high_volume`: runtime state exceeds 20 GiB; warning, not a health failure.
- `AC103 entry_count_warning`: scan sees more than 10,000 entries.
- `AC104 marker_without_state`: config marker exists but no state root is observed.
- `AC105 stale_activity`: a state-present runtime's newest mtime is older
  than 30 days; informational by default.
- `AC106 scan_partial`: a budget, permission, or metadata race made totals lower bounds.
- `AC107 unreadable_root`: a discovered root could not be inspected.
- `AC108 running_without_state`: process is observed but no state root is
  found.
- `AC109 duplicate_roots`: the same real path was declared more than once.

Thresholds are injectable in unit tests. Findings never imply safe deletion;
remediation says what to inspect and does not emit destructive commands.

## Privacy invariants

1. Session and config files are never opened.
2. Absolute home paths are replaced with `~` in every renderer.
3. Process arguments are never captured.
4. HTML escapes all runtime-derived strings and has no external requests.
5. Fixtures are synthetic; no real local session, prompt, config, token, cookie,
   or project name enters git.
6. JSON includes a machine-readable privacy receipt on every run.
7. Network calls and telemetry are absent from runtime code.
8. `unknown` is never coerced to pass or failure.

## Architecture

```text
CLI args
  └── runtime registry
        ├── safe filesystem metadata walker
        └── process basename probe
              └── normalized inventory
                    ├── evidence claims
                    ├── doctor rules
                    └── terminal / JSON / static HTML renderers
```

Modules:

- `src/cli.mjs`: parsing, command routing, exit codes.
- `src/runtime-registry.mjs`: provider declarations only.
- `src/fs-inventory.mjs`: bounded, symlink-safe metadata scan.
- `src/process-probe.mjs`: basename-only process discovery.
- `src/scan.mjs`: normalized runtime facts and claims.
- `src/doctor.mjs`: pure deterministic rules.
- `src/render-terminal.mjs`, `render-json.mjs`, `render-html.mjs`: projections.
- `bin/agentcheckup.mjs`: executable entry point.

Runtime code has zero third-party dependencies.

## Exit codes

- `0`: command completed; findings may exist unless `--strict` was requested.
- `1`: invalid CLI usage or an internal execution failure.
- `2`: `doctor --strict` completed and found warning/critical issues.

Missing runtimes are normal scan results, not execution errors.

## Test matrix

- CLI help, version, invalid options, and exit codes.
- Fixture home with all five runtimes and synthetic metadata.
- Empty home returns five explicit not-found records.
- Config marker, state presence, and running process remain independent.
- Alternate home does not accidentally inspect the real process list by default.
- Symlinks are counted but never followed.
- Entry/depth budgets set `truncated` and trigger `AC106`.
- Size, stale-time, unreadable, and threshold rules.
- Home path is absent from terminal, JSON, and HTML.
- HTML escaping blocks script injection from a synthetic filename.
- JSON schema snapshot and deterministic clock.
- Static demo report is reproducible from synthetic fixtures.

## Explicit non-goals for v0.1

- no message viewer, search, summaries, or model calls;
- no config parsing, credential checks, or auth probes;
- no cron body parsing or real delivery canary;
- no repair, cleanup, delete, archive, or `--fix`;
- no background daemon, desktop app, telemetry, or cloud service;
- no npm registry publish in this release.

## Release gate

- all tests green on macOS locally and Ubuntu in GitHub Actions;
- `npm pack --dry-run` contains no fixtures with private data;
- secret-pattern scan passes;
- demo HTML contains no external URLs or scripts;
- README claims match implemented adapters and state semantics;
- independent code review has no unresolved P1/P2 findings;
- public repository, release tag, and Pages demo all resolve to the reviewed commit.
