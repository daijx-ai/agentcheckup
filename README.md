# AgentCheckup

[![CI](https://github.com/daijx66-crypto/agentcheckup/actions/workflows/ci.yml/badge.svg)](https://github.com/daijx66-crypto/agentcheckup/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/daijx66-crypto/agentcheckup)](https://github.com/daijx66-crypto/agentcheckup/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-111111.svg)](LICENSE)

One read-only checkup for every coding agent on your machine.

**A config marker isn't proof of configuration. Stored state isn't proof of
enablement. A process isn't proof of delivery.**

AgentCheckup maps the local state of Claude Code, Codex, Cursor, OpenClaw, and
Hermes. Every status includes its evidence and proof boundary. Missing evidence
stays `unknown`; it is never promoted to success or failure.

![AgentCheckup synthetic terminal demo](docs/terminal.svg)

> The image and [live synthetic report](https://daijx66-crypto.github.io/agentcheckup/demo.html)
> use synthetic data and say so visibly. They do not describe the author's machine.

## Try it

```bash
npx --yes github:daijx66-crypto/agentcheckup
```

Or clone it (Node.js 22+, no install step):

```bash
git clone https://github.com/daijx66-crypto/agentcheckup.git
cd agentcheckup
node bin/agentcheckup.mjs
```

Want to see the full five-agent report without scanning your machine?

```bash
npx --yes github:daijx66-crypto/agentcheckup --demo
```

The top-level `schemaVersion` is `0.1.0`; see
[`schema/agentcheckup-report.schema.json`](schema/agentcheckup-report.schema.json).

## What it tells you

```text
AgentCheckup 0.1.0 · read-only · no message bodies read
5 runtimes · 5 found · 4 findings

Claude Code
  config_marker ✓  evidence: ~/.claude/settings.json
  state_present ✓  evidence: ~/.claude/projects
  running ✓  evidence: process:claude
  delivered ?  boundary: delivery_receipt_not_scanned
  verified ?  boundary: no_canary_was_run
  1.2 GB · 2163 entries · latest 2026-07-11T05:42:00.000Z

WARNING AC101 Codex state storage exceeds the warning threshold.
     evidence: ~/.codex/sessions
```

The state words are deliberately independent:

| Claim | What counts as evidence in v0.1 |
| --- | --- |
| `config_marker` | a known config marker exists; values are not read |
| `state_present` | a known runtime state root exists and can be listed |
| `running` | a known process basename appears in a bounded process probe |
| `delivered` | `unknown` — quick scan has no delivery receipt |
| `verified` | `unknown` — quick scan sends no canary |

`configured` and `enabled` remain explicit `unknown` fields in JSON because v0.1
does not read provider-native enablement/config values. Recent state metadata is
shown separately; it never substitutes for a running process, successful
delivery, or verified outcome.

## Commands

```bash
# Useful default: inventory + deterministic health findings
node bin/agentcheckup.mjs
node bin/agentcheckup.mjs doctor

# Versioned JSON for scripts and support bundles
node bin/agentcheckup.mjs scan --json
node bin/agentcheckup.mjs doctor --json

# Exit 2 when warnings/criticals exist
node bin/agentcheckup.mjs doctor --strict

# Self-contained offline report; this is the only requested write
node bin/agentcheckup.mjs report --html agentcheckup-report.html

# Inspect a mounted or fixture profile; real process probing stays off
node bin/agentcheckup.mjs scan --home /path/to/home --json

# Full synthetic result, never a scan of the real machine
node bin/agentcheckup.mjs doctor --demo
```

Exit codes: `0` completed, `1` usage/execution error, `2` strict doctor found a
warning or critical issue. A missing runtime is a normal result, not an error.

## Supported runtimes

| Runtime | Metadata roots | Current support |
| --- | --- | --- |
| Claude Code | `~/.claude/projects` | state-tree entries/bytes, latest mtime, foreground process evidence |
| Codex | `~/.codex/sessions`, `archived_sessions` | rollout-tree entries/bytes, latest mtime, foreground process evidence |
| Cursor | platform `Cursor/User/workspaceStorage`, `state.vscdb` metadata | state-tree entries/bytes, latest mtime, foreground process evidence |
| OpenClaw | `~/.openclaw/agents`, `cron` | aggregate tree metadata and foreground process evidence |
| Hermes | `~/.hermes/sessions`, `archive/sessions` | aggregate tree metadata; supervised gateway may remain `running ?` in v0.1 |

macOS paths are live-verified. Default Linux and Windows path declarations are
covered by synthetic tests, but custom `XDG_CONFIG_HOME` / `APPDATA` locations
and full live platforms are not yet certified.

## Privacy receipt

The default scan:

- does **not** open transcript/session files;
- does **not** read config values;
- does **not** capture process arguments;
- does **not** follow directory symlinks;
- does **not** make network calls or send telemetry;
- does **not** modify, repair, archive, or delete agent state;
- renders the selected home as `~` rather than an absolute path.

It uses file metadata (`lstat`, directory entries, size, mtime) and process
basenames only. Scans are bounded; a budget hit is reported as a lower bound, not
silently treated as complete. See [the privacy model](docs/privacy.md).

## Not another score or session browser

AgentCheckup does not calculate a 0–100 “health” score. Scores erase the exact
boundary this project exists to preserve. It also does not read conversations,
calculate token costs, run configured MCP commands, call provider APIs, or apply
fixes. See [alternatives and scope](docs/alternatives.md).

## Add a runtime or check

The three intended contribution paths are small:

1. add a declarative runtime path/process adapter;
2. add a deterministic metadata-only `ACxxx` rule;
3. add a fully synthetic fixture or regression.

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) first.

## 中文速览

AgentCheckup 是一个本地、只读的多 Agent 体检 CLI。它检查 Claude Code、
Codex、Cursor、OpenClaw、Hermes 的路径元数据和进程名，但不读取对话正文、
配置值或密钥，也不自动修复和删除。

```bash
node bin/agentcheckup.mjs              # 直接体检
node bin/agentcheckup.mjs doctor --demo # 只看合成 Demo
node bin/agentcheckup.mjs report --html agentcheckup-report.html
```

最重要的约定：配置文件存在只写 `config_marker`，历史目录存在只写
`state_present`，都不会冒充 `configured` / `enabled`。没有对应证据就显示
`?`，不会写成“已完成”。

## License

[MIT](LICENSE)
