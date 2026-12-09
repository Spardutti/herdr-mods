const chatId = () => Array.from({ length: 16 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

/** tab.new args for a Claude chat in the new worktree, which `chat: true` asks for instead of a terminal agent. */
export function chatTab(folder, machine) {
  return { name: "Claude", mod: "claude-chat", props: { chat: chatId(), folder, machine } };
}
