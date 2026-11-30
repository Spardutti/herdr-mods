import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { worktreeInfo } from "./worktree.js";

test("worktreeInfo names the repo and branch of a linked worktree", () => {
  const out = "/home/me/projects/shop/.git/worktrees/feat-cart\n/home/me/projects/shop/.git\nfeat/cart\n";
  expect(worktreeInfo(out)).toEqual({ repo: "shop", branch: "feat/cart" });
});

test("worktreeInfo is null in the main checkout", () => {
  const out = "/home/me/projects/shop/.git\n/home/me/projects/shop/.git\ndevelop\n";
  expect(worktreeInfo(out)).toBe(null);
});

test("worktreeInfo names a bare-layout repo after its project folder", () => {
  const out = "/home/me/shop/.bare/worktrees/fix\n/home/me/shop/.bare\nfix\n";
  expect(worktreeInfo(out)).toEqual({ repo: "shop", branch: "fix" });
});

test("worktreeInfo shows a detached worktree as detached", () => {
  const out = "/r/.git/worktrees/x\n/r/.git\nHEAD\n";
  expect(worktreeInfo(out)).toEqual({ repo: "r", branch: "detached" });
});

test("worktreeInfo is null when git printed nothing", () => {
  expect(worktreeInfo("")).toBe(null);
});

test("worktreeInfo drops the .git suffix of a bare repo", () => {
  const out = "/srv/shop.git/worktrees/fix\n/srv/shop.git\nfix\n";
  expect(worktreeInfo(out)).toEqual({ repo: "shop", branch: "fix" });
});
