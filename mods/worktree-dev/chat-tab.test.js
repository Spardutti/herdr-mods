import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeTab } from "./chat-tab.js";

test("claudeTab opens Claude in a terminal tab in the worktree folder", () => {
  assert.deepEqual(claudeTab("/home/me/worktrees/app/fix-login"), {
    name: "Claude", folder: "/home/me/worktrees/app/fix-login", argv: ["claude"],
  });
});
