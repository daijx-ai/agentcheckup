# Privacy model

## Quick scan I/O

Allowed:

- `lstat` on known config markers and state roots;
- directory entry enumeration under known state roots;
- file size and modification time aggregation;
- process-name-only enumeration with a 1.5 second timeout;
- writing the exact HTML path requested by `report --html`.

Not allowed:

- opening transcript/session files;
- reading config values, auth stores, shell snapshots, history, memories, logs, or
  Cursor's `ItemTable` / `cursorDiskKV`;
- capturing process arguments;
- following directory symlinks;
- network requests, telemetry, repair, delete, archive, migration, or canaries.

## Report boundary

The report replaces the selected home prefix with `~`. It emits no session IDs,
workspace names, prompt text, config values, or individual filenames discovered
under state roots. Error output is reduced to stable codes rather than raw
provider content.

The report can still reveal which runtimes exist, approximate storage volume,
activity time, and standard root names. Treat it as local operational metadata;
review before sharing.

## Why `unknown` is a feature

A quick read-only scan cannot prove that a message was delivered or an outcome
was verified. Those fields intentionally remain `unknown`. Absence of proof is
not proof of failure, and recent state files do not prove a process is running.
