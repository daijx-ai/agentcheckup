import { join } from "node:path";

function cursorUserRoot(home, platform) {
  if (platform === "darwin") return join(home, "Library", "Application Support", "Cursor", "User");
  if (platform === "win32") return join(home, "AppData", "Roaming", "Cursor", "User");
  return join(home, ".config", "Cursor", "User");
}

export function runtimeRegistry({ home, platform }) {
  const cursor = cursorUserRoot(home, platform);
  return [
    {
      id: "claude-code",
      name: "Claude Code",
      configs: [join(home, ".claude.json"), join(home, ".claude", "settings.json")],
      stateRoots: [join(home, ".claude", "projects")],
      processAliases: ["claude", "claude.exe"]
    },
    {
      id: "codex",
      name: "Codex",
      configs: [join(home, ".codex", "config.toml")],
      stateRoots: [join(home, ".codex", "sessions"), join(home, ".codex", "archived_sessions")],
      processAliases: ["codex", "codex.exe", "Codex"]
    },
    {
      id: "cursor",
      name: "Cursor",
      configs: [join(cursor, "settings.json")],
      stateRoots: [join(cursor, "workspaceStorage"), join(cursor, "globalStorage", "state.vscdb")],
      processAliases: ["cursor", "cursor.exe", "Cursor"]
    },
    {
      id: "openclaw",
      name: "OpenClaw",
      configs: [join(home, ".openclaw", "openclaw.json")],
      stateRoots: [join(home, ".openclaw", "agents"), join(home, ".openclaw", "cron")],
      processAliases: ["openclaw", "openclaw.exe"]
    },
    {
      id: "hermes",
      name: "Hermes",
      configs: [
        join(home, ".hermes", "config.yaml"),
        join(home, ".hermes", "config.toml")
      ],
      stateRoots: [
        join(home, ".hermes", "sessions"),
        join(home, ".hermes", "archive", "sessions")
      ],
      processAliases: ["hermes", "hermes.exe"]
    }
  ];
}
