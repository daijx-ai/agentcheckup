# AgentCheckup v0.1 implementation plan

> Execute in order. Each behavior task starts with a failing test and ends with a
> focused commit only after the full suite passes.

## 1. Repository and CLI contract

- Add package metadata, MIT license, executable bin, `.gitignore`, and `AGENTS.md`.
- Write failing tests for help, version, invalid command, and exit codes.
- Implement the minimal argument parser and command router.

Acceptance: `node bin/agentcheckup.mjs --help` and `--version` return 0; invalid
usage returns 1 without a stack trace.

## 2. Safe metadata inventory

- Write failing tests for counts, bytes, newest mtime, symlink non-traversal,
  unreadable/truncated evidence, and home-path sanitization.
- Implement the bounded metadata walker with no file-content reads.

Acceptance: a symlink pointing outside the fixture is not followed; renderable
paths start with `~`; budget exhaustion is explicit.

## 3. Five runtime adapters and scan

- Build a synthetic home fixture for Claude Code, Codex, Cursor, OpenClaw, and
  Hermes using empty files/directories only.
- Write failing scan tests for config/state discovery and empty-home behavior.
- Implement the declarative runtime registry and normalized scan schema.

Acceptance: all five adapters are represented on every run; claims use only
`pass`, `absent`, `unknown`, or `not_applicable`.

## 4. Process evidence

- Write failing tests against injected process basenames.
- Implement POSIX and Windows probes that retain only basenames.
- Disable the real process probe for alternate homes unless explicitly enabled.

Acceptance: `running` never derives from recent file activity; no arguments are
present in the report.

## 5. Doctor rules

- Write one failing test per AC101–AC109 rule and for strict exit code 2.
- Implement pure rules with injectable thresholds and clock.

Acceptance: every finding contains rule id, severity, runtime, evidence, and a
non-destructive remediation; unknown state does not become a finding by itself.

## 6. Terminal, JSON, and HTML projections

- Write failing renderer tests for deterministic JSON, escaped HTML, no external
  assets, privacy receipt, and no absolute home leakage.
- Implement readable terminal output and self-contained HTML.

Acceptance: all formats project the same normalized report; HTML opens offline.

## 7. Public surface

- Add English-first README plus concise Chinese quick start.
- Add CONTRIBUTING, SECURITY, issue templates, changelog, and topics list.
- Generate a Pages landing at `docs/index.html`, a visibly synthetic
  `docs/demo.html` report, and a terminal SVG.
- Add GitHub Actions for Node 22 on Ubuntu and macOS.

Acceptance: a new user can get a useful result in one command after cloning;
contribution paths are adapter, rule, or synthetic fixture.

## 8. Release gates

- Run tests, syntax checks, `npm pack --dry-run`, secret scan, and demo checks.
- Dogfood against the real machine but publish only aggregate verification,
  never raw results.
- Request independent spec and code review; resolve all P1/P2 findings.
- Commit, create public GitHub repository, push main, wait for CI, enable Pages,
  tag `v0.1.0`, and create a GitHub Release.

Acceptance: repository, CI, Pages, and Release resolve to one reviewed commit;
working tree is clean and no real local data is tracked.
