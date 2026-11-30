#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

const BASES = ["develop", "dev", "main", "master"];

function git(cwd, ...args) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    throw new Error((e.stderr || e.message).trim());
  }
}

function tryGit(cwd, ...args) {
  try { return git(cwd, ...args); } catch { return null; }
}

function rebasing(cwd) {
  return ["rebase-merge", "rebase-apply"].some((name) => existsSync(git(cwd, "rev-parse", "--path-format=absolute", "--git-path", name)));
}

function worktreeBranch(cwd) {
  const [gitDir, common] = git(cwd, "rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir").split("\n");
  if (gitDir === common) throw new Error("This is the main checkout, not a worktree.");
  if (rebasing(cwd)) throw new Error("A rebase is still in progress here: finish it with git rebase --continue, then run this again.");
  const branch = tryGit(cwd, "symbolic-ref", "--short", "HEAD");
  if (!branch) throw new Error("This worktree is on no branch (detached HEAD).");
  if (BASES.includes(branch)) throw new Error(`This worktree is on ${branch}, a base branch: run it from a feature branch.`);
  return branch;
}

function baseBranch(cwd) {
  const base = BASES.find((b) => tryGit(cwd, "rev-parse", "--verify", "--quiet", `refs/heads/${b}`) !== null);
  if (!base) throw new Error(`No local ${BASES.join(", ")} branch to merge into.`);
  return base;
}

function checkoutOf(cwd, branch) {
  const block = git(cwd, "worktree", "list", "--porcelain").split(/\n\n+/)
    .find((b) => b.split("\n").includes(`branch refs/heads/${branch}`));
  return block ? block.split("\n")[0].slice("worktree ".length) : null;
}

function rebase(cwd, branch, base) {
  try {
    git(cwd, "rebase", base);
  } catch (e) {
    if (!rebasing(cwd)) throw e;
    throw new Error(`Rebasing ${branch} onto ${base} stopped:\n${e.message}\nResolve it, run git rebase --continue, then run this again.`);
  }
}

function moveBase(cwd, branch, base) {
  const holder = checkoutOf(cwd, base);
  try {
    if (holder) git(holder, "merge", "--ff-only", branch);
    else git(cwd, "fetch", ".", `refs/heads/${branch}:refs/heads/${base}`);
  } catch (e) {
    throw new Error(`${branch} was rebased onto ${base}, but ${base} could not move in ${holder ?? "its branch"}:\n${e.message}`);
  }
}

/** Rebases the worktree's branch onto develop, then fast-forwards develop to it. */
export function mergeDevelop(cwd) {
  const branch = worktreeBranch(cwd);
  if (git(cwd, "status", "--porcelain", "--untracked-files=no")) throw new Error("Uncommitted changes: commit or stash them first.");
  const base = baseBranch(cwd);
  rebase(cwd, branch, base);
  const count = Number(git(cwd, "rev-list", "--count", `${base}..${branch}`));
  moveBase(cwd, branch, base);
  return `${count} commit(s) from ${branch} are now on ${base}. This worktree is level with ${base}.`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(mergeDevelop(process.cwd()));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
