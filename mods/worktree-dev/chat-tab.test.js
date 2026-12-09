import { test } from "node:test";
import assert from "node:assert/strict";
import { chatTab } from "./chat-tab.js";

test("chatTab opens a Claude chat tab in the worktree folder on its machine", () => {
  const tab = chatTab("/home/me/worktrees/app/fix-login", "wsl");
  assert.deepEqual({ ...tab, props: { ...tab.props, chat: "id" } }, {
    name: "Claude", mod: "claude-chat", props: { chat: "id", folder: "/home/me/worktrees/app/fix-login", machine: "wsl" },
  });
});

test("chatTab gives each chat a new 16-character hex id", () => {
  const [a, b] = [chatTab("/w", "wsl").props.chat, chatTab("/w", "wsl").props.chat];
  assert.deepEqual([/^[0-9a-f]{16}$/.test(a), a === b], [true, false]);
});
