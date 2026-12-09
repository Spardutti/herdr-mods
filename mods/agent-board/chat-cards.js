import { isWorktree, repoOf } from "./cards.js";

function toChatCard(pane, spaceList, readShared) {
  const space = spaceList.find((s) => s.tabs.some((t) => t.id === pane.tab));
  const info = readShared(`claude-chat.${pane.pane}`) ?? {};
  const cwd = info.folder ?? space?.folder ?? null;
  return {
    address: pane.pane,
    pane: pane.pane,
    chat: true,
    space: space?.id ?? null,
    machine: info.machine ?? space?.machine ?? null,
    project: repoOf(cwd) ?? space?.name ?? "Claude",
    repo: repoOf(cwd) ?? cwd?.split("/").at(-1) ?? space?.name ?? "Claude",
    status: info.status ?? "idle",
    agent: "Claude chat",
    title: info.title || "Claude chat",
    cwd,
    branch: null,
    worktree: isWorktree(cwd),
  };
}

/** Board cards for claude-chat panes, read from what each chat shares; same shape as cards.js toCard. */
export function chatCards(paneList, spaceList, readShared) {
  return paneList.filter((p) => p.mod === "claude-chat").map((p) => toChatCard(p, spaceList, readShared));
}
