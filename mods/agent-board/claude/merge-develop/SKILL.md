---
name: merge-develop
description: Merge the current git worktree's branch into develop locally, then keep working in the same worktree with develop's latest. Use when the user, inside a worktree, says "merge to develop", "merge into develop", "land this", or "update develop".
---

# Merge into develop

Run from the worktree's folder:

```
node ~/.claude/skills/merge-develop/merge-develop.mjs
```

It does, in order:

1. Refuses outside a linked worktree, on a detached HEAD, or with uncommitted changes to tracked files.
2. Picks the first local branch of `develop`, `dev`, `main`, `master`.
3. Rebases the worktree's branch onto it. This brings in what landed on develop meanwhile.
4. Fast-forwards develop to the branch. Where develop is checked out, its files update too.

After it, the worktree's branch and develop are the same commit. Keep working on the same branch.

## Before running

- Commit the work first. Ask the user before committing anything they did not ask for.
- Nothing is pushed. Never push develop unless the user asks.

## When it stops

- **Uncommitted changes:** say so and ask whether to commit them.
- **Rebase stopped:** a rebase is in progress in the worktree. Load the `git-merge-conflicts` skill, resolve, `git rebase --continue`, then run the script again.
- **`Not possible to fast-forward` or `would be overwritten`:** the checkout on develop has its own changes or commits. Tell the user; do not touch that checkout.

Report the script's last line to the user as is.
