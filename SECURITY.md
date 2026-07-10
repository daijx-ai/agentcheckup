# Security policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting for this repository. Do not
open a public issue containing real paths, prompts, session identifiers, config,
tokens, cookies, or credentials.

## Security boundary

AgentCheckup v0.1 is read-only with respect to supported agent state. Quick scan
uses filesystem metadata and process basenames only. The HTML report is static,
self-contained, and escapes runtime-derived strings.

No tool can promise that every future provider path is harmless. Review changes
to `src/runtime-registry.mjs`, `src/fs-inventory.mjs`, and process execution with
special care. Runtime code must not execute user-configured commands.
