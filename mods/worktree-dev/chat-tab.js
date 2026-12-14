/** tab.new args for Claude in a terminal in the new worktree, which `chat: true` asks for. */
export function claudeTab(folder) {
  return { name: "Claude", folder, argv: ["claude"] };
}
