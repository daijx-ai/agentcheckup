# Contributing

Thanks for helping make local coding-agent operations more legible.

## Before opening a change

```bash
npm install
npm test
npm run check
npm run demo
git diff --exit-code -- docs/demo.html docs/terminal.svg
```

## Good first contributions

- Add a platform path candidate to an existing runtime declaration.
- Add a synthetic regression for a path/schema drift.
- Add a deterministic, metadata-only finding with a stable `ACxxx` id.
- Improve wording that overstates what a piece of evidence proves.

## Hard boundaries

- Do not submit real session files, prompts, config, IDs, workspace names, or
  credentials, even if redacted.
- Do not add transcript/config content readers to quick scan.
- Do not execute commands found inside user configuration.
- Do not add automatic repair, deletion, cleanup, or migration.
- Do not map `unknown` to pass or failure.

Behavior changes need a failing test first. A finding needs severity, evidence,
proof boundary, and non-destructive next step.
