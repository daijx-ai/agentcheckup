# AgentCheckup contributor rules

## Product boundary

AgentCheckup is a local, read-only coding-agent health CLI. It inventories
filesystem metadata and process basenames. It is not a conversation viewer,
repair utility, cleaner, telemetry agent, or orchestration framework.

## Privacy invariants

- Never open session files or read config values in the default scan.
- Never retain process arguments; basenames only.
- Never follow directory symlinks.
- Render paths relative to the selected home as `~`.
- Fixtures must be synthetic and contain no real prompts, project names, config,
  credentials, cookies, or tokens.
- `unknown` must remain distinct from `absent`, `pass`, and `not_applicable`.

## Development

Use Node.js 22 or newer. Runtime code must stay dependency-free.

```bash
npm test
npm run check
npm run demo
```

Add a failing test before changing behavior. Every health finding needs a stable
rule id, evidence, and non-destructive remediation.
