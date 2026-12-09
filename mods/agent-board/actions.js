import { exec, openOverlay, run, setShared, spaces } from "herdr";
import { mainCheckout } from "./cards.js";

export const VIEW = "agent-board.view";

function select(child) {
  run("layout.select", { stack: "view", child });
  setShared(VIEW, child);
}

export function openChat(card) {
  run("pane.focus", { pane: card.pane });
  select("work");
  if (card.chat) run("claude-chat.focus");
}

export function showBoard() {
  select("board");
  run("agent-board.grab");
}

async function mainCheckoutOf(card) {
  const r = await exec("git", ["-C", card.cwd, "rev-parse", "--path-format=absolute", "--git-common-dir"], { on: card.machine }).catch(() => null);
  return r?.code === 0 ? mainCheckout(r.stdout.trim()) : null;
}

const chatId = () => Array.from({ length: 16 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

function chatTab(folder, machine) {
  return { name: "Claude", mod: "claude-chat", props: { chat: chatId(), folder, machine } };
}

/** A Claude chat in a new tab of the card's repo: a worktree card's chat goes to the main checkout's space. */
export async function newAgent(card) {
  const main = card.worktree && card.cwd ? await mainCheckoutOf(card) : null;
  const space = main ? spaces().find((s) => s.machine === card.machine && s.folder === main) : spaces().find((s) => s.id === card.space);
  if (space) return run("tab.new", { ...chatTab(main ?? space.folder, card.machine), space: space.id, focus: false });
  run("space.new", { folder: main, machine: card.machine ?? "" });
  run("tab.new", chatTab(main, card.machine));
}

/** Asks before closing the agent's pane; in a worktree the question offers removing it too. */
export function closeCard(card) {
  if (card.worktree) {
    return openOverlay({ mod: "worktree-dev", kind: "dialog", width: 460, height: 280, props: { space: card.space, folder: card.cwd, action: "remove", keep: card.pane } });
  }
  const { pane, space, project } = card;
  openOverlay({ mod: "agent-board", kind: "dialog", width: 420, height: 150, props: { part: "close", card: { pane, space, project } } });
}

export function newWorktreeAgent(spaceId, folder) {
  openOverlay({ mod: "worktree-dev", kind: "dialog", width: 460, height: 280, props: { space: spaceId, folder, action: "new", chat: true } });
}
