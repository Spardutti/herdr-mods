const HELLO = '{"jsonrpc":"2.0","id":1,"method":"hello","params":{"generation":1}}';
const DOC_GET = '{"jsonrpc":"2.0","id":2,"method":"doc.get","params":{"name":"herdr-app"}}';

/** Reads the machine's saved layout through `hc connect`; read-only. exec's PATH may lack ~/.local/bin. */
export const READ_LAYOUT = ["sh", "-c", `HC=$(command -v hc || echo "$HOME/.local/bin/hc"); printf '%s\\n' '${HELLO}' '${DOC_GET}' | "$HC" connect`];

/** The saved layout from `hc connect` output, or null. */
export function parseLayout(stdout) {
  const answer = stdout.split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((r) => r?.id === 2);
  return answer?.result?.value ?? null;
}

function findIn(node, chatId) {
  if (node?.content?.mod === "claude-chat" && node.content.props?.chat === chatId) return node.id;
  for (const child of node?.children ?? []) {
    const found = findIn(child, chatId);
    if (found) return found;
  }
  return null;
}

/** This chat's pane id as the app names it (`wsl/p…`), or null when the layout has not saved it yet. */
export function ownPane(layout, chatId, machine) {
  for (const tab of (layout?.spaces ?? []).flatMap((s) => s.tabs ?? [])) {
    const id = findIn(tab.root, chatId);
    if (id) return machine ? `${machine}/${id}` : id;
  }
  return null;
}
