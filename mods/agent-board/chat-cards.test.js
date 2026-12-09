import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { chatCards } from "./chat-cards.js";

const spaces = [
  { id: "wsl/s1", name: "shop", folder: "/home/u/shop", machine: "wsl", tabs: [{ id: "wsl/t1" }] },
  { id: "wsl/s2", name: "fix-x", folder: "/home/u/worktrees/shop/fix-x", machine: "wsl", tabs: [{ id: "wsl/t2" }] },
];
const chatPane = (pane, tab) => ({ pane, tab, mod: "claude-chat", terminal: null });
const sharedFrom = (values) => (key) => values[key];

test("a chat pane p1 in tab t1 sharing status working becomes one card in space s1", () => {
  const read = sharedFrom({ "claude-chat.wsl/p1": { status: "working", title: "fix the login bug", folder: "/home/u/shop", machine: "wsl" } });
  expect(chatCards([chatPane("wsl/p1", "wsl/t1")], spaces, read)).toEqual([{
    address: "wsl/p1", pane: "wsl/p1", chat: true, space: "wsl/s1", machine: "wsl", project: "shop", repo: "shop",
    status: "working", agent: "Claude chat", title: "fix the login bug", cwd: "/home/u/shop", branch: null, worktree: false,
  }]);
});

test("a terminal pane and a todos mod pane give no cards", () => {
  const others = [{ pane: "wsl/p2", tab: "wsl/t1", terminal: "t5" }, { pane: "wsl/p3", tab: "wsl/t1", mod: "todos", terminal: null }];
  expect(chatCards(others, spaces, sharedFrom({}))).toEqual([]);
});

test("a chat that shares nothing yet is an idle card titled 'Claude chat' in its space's folder", () => {
  const [card] = chatCards([chatPane("wsl/p1", "wsl/t1")], spaces, sharedFrom({}));
  expect([card.status, card.title, card.cwd, card.machine]).toEqual(["idle", "Claude chat", "/home/u/shop", "wsl"]);
});

test("a chat in /home/u/worktrees/shop/fix-x/ has project 'shop' and worktree true", () => {
  const read = sharedFrom({ "claude-chat.wsl/p4": { status: "idle", title: "", folder: "/home/u/worktrees/shop/fix-x/", machine: "wsl" } });
  const [card] = chatCards([chatPane("wsl/p4", "wsl/t2")], spaces, read);
  expect([card.project, card.worktree]).toEqual(["shop", true]);
});

test("a chat whose tab is in no space is named Claude", () => {
  const [card] = chatCards([chatPane("wsl/p9", "wsl/t9")], spaces, sharedFrom({}));
  expect([card.space, card.project, card.repo]).toEqual([null, "Claude", "Claude"]);
});
