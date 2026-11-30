import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "../../../../test-support/expect.js";
import { mergeDevelop } from "./merge-develop.mjs";

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();

function commit(cwd, file, text = file) {
  writeFileSync(join(cwd, file), text);
  git(cwd, "add", file);
  git(cwd, "commit", "-q", "-m", file);
}

/** A repo whose main checkout is on `mainOn`, with a worktree on branch feat cut from develop. */
function repo(mainOn = "develop") {
  const dir = mkdtempSync(join(tmpdir(), "merge-develop-"));
  const main = join(dir, "main"), tree = join(dir, "feat");
  execFileSync("git", ["init", "-q", "-b", "develop", main]);
  git(main, "config", "user.email", "t@example.com");
  git(main, "config", "user.name", "T");
  commit(main, "base.txt");
  git(main, "branch", "main");
  git(main, "worktree", "add", "-q", "-b", "feat", tree, "develop");
  if (mainOn !== "develop") git(main, "switch", "-q", mainOn);
  return { main, tree };
}

function failure(cwd) {
  try { mergeDevelop(cwd); } catch (e) { return e.message; }
  return null;
}

test("mergeDevelop moves develop to the worktree's commits", () => {
  const { main, tree } = repo();
  commit(tree, "a.txt");
  mergeDevelop(tree);
  expect(git(main, "rev-parse", "develop")).toBe(git(tree, "rev-parse", "HEAD"));
});

test("mergeDevelop updates the files in the main checkout on develop", () => {
  const { main, tree } = repo();
  commit(tree, "a.txt");
  mergeDevelop(tree);
  expect(existsSync(join(main, "a.txt"))).toBe(true);
});

test("mergeDevelop brings develop's newer commits into the worktree", () => {
  const { main, tree } = repo();
  commit(main, "b.txt");
  commit(tree, "a.txt");
  mergeDevelop(tree);
  expect(existsSync(join(tree, "b.txt"))).toBe(true);
});

test("mergeDevelop reports how many commits landed", () => {
  const { tree } = repo();
  commit(tree, "a.txt");
  commit(tree, "c.txt");
  expect(mergeDevelop(tree)).toBe("2 commit(s) from feat are now on develop. This worktree is level with develop.");
});

test("mergeDevelop moves develop when no checkout has it", () => {
  const { main, tree } = repo("main");
  commit(tree, "a.txt");
  mergeDevelop(tree);
  expect(git(main, "rev-parse", "develop")).toBe(git(tree, "rev-parse", "HEAD"));
});

test("mergeDevelop refuses to run in the main checkout", () => {
  const { main } = repo();
  expect(failure(main)).toBe("This is the main checkout, not a worktree.");
});

test("mergeDevelop refuses a worktree on no branch", () => {
  const { tree } = repo();
  git(tree, "switch", "-q", "--detach");
  expect(failure(tree)).toBe("This worktree is on no branch (detached HEAD).");
});

test("mergeDevelop refuses uncommitted changes and leaves develop alone", () => {
  const { main, tree } = repo();
  const before = git(main, "rev-parse", "develop");
  commit(tree, "a.txt");
  writeFileSync(join(tree, "a.txt"), "edited");
  expect([failure(tree), git(main, "rev-parse", "develop")]).toEqual(["Uncommitted changes: commit or stash them first.", before]);
});

test("mergeDevelop stops on a rebase conflict and leaves develop alone", () => {
  const { main, tree } = repo();
  commit(main, "same.txt", "develop side");
  const before = git(main, "rev-parse", "develop");
  commit(tree, "same.txt", "feat side");
  const message = failure(tree);
  expect([message.startsWith("Rebasing feat onto develop stopped:"), git(main, "rev-parse", "develop")]).toEqual([true, before]);
});

test("mergeDevelop refuses a worktree on a base branch", () => {
  const { main, tree } = repo();
  git(tree, "switch", "-q", "--detach");
  git(main, "branch", "-q", "-D", "main");
  git(tree, "switch", "-q", "-c", "main");
  expect(failure(tree)).toBe("This worktree is on main, a base branch: run it from a feature branch.");
});

test("mergeDevelop passes git's reason through when the rebase never started", () => {
  const { main, tree } = repo();
  commit(main, "local.json", "develop");
  commit(tree, "a.txt");
  writeFileSync(join(tree, "local.json"), "mine");
  const message = failure(tree);
  expect([message.includes("would be overwritten"), message.includes("git rebase --continue")]).toEqual([true, false]);
});

test("mergeDevelop says a rebase is unfinished when run again before it ends", () => {
  const { main, tree } = repo();
  commit(main, "same.txt", "develop side");
  commit(tree, "same.txt", "feat side");
  failure(tree);
  expect(failure(tree)).toBe("A rebase is still in progress here: finish it with git rebase --continue, then run this again.");
});

test("mergeDevelop says the branch was rebased when develop cannot move", () => {
  const { main, tree } = repo();
  commit(tree, "a.txt");
  writeFileSync(join(main, "a.txt"), "dirty");
  expect(failure(tree).startsWith(`feat was rebased onto develop, but develop could not move in ${main}:`)).toBe(true);
});
