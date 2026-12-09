import { execFile } from "node:child_process";

const REQUESTS = [
  { jsonrpc: "2.0", id: 1, method: "hello", params: { generation: 1 } },
  { jsonrpc: "2.0", id: 2, method: "doc.get", params: { name: "herdr-app" } },
].map((r) => JSON.stringify(r)).join("\n") + "\n";

/** Whether the saved layout still holds a claude-chat pane for this chat. */
export function holdsChat(layout, chatId) {
  const holds = (node) => (node?.content?.mod === "claude-chat" && node.content.props?.chat === chatId) || (node?.children ?? []).some(holds);
  return (layout?.spaces ?? []).some((s) => (s.tabs ?? []).some((t) => holds(t.root)));
}

/** The layout from `hc connect` output, or null. */
export function parseLayout(stdout) {
  const lines = stdout.split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } });
  return lines.find((r) => r?.id === 2)?.result?.value ?? null;
}

/** This machine's saved Herdr layout, read through `hc connect`; null when hc can't answer. */
export function readLayout() {
  return new Promise((resolve) => {
    const child = execFile("hc", ["connect"], { timeout: 10_000 }, (err, stdout) => resolve(err ? null : parseLayout(stdout)));
    child.stdin.end(REQUESTS);
  });
}
