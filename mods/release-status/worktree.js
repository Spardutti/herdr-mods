export const REV_PARSE = ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir", "--abbrev-ref", "HEAD"];

/** `git rev-parse` output of REV_PARSE → { repo, branch } for a linked worktree, else null. */
export function worktreeInfo(stdout) {
  const [gitDir, common, branch] = stdout.trim().split("\n");
  if (!branch || gitDir === common) return null;
  const repo = common.replace(/\/(\.git|\.bare)$/, "").split("/").at(-1).replace(/\.git$/, "");
  return { repo, branch: branch === "HEAD" ? "detached" : branch };
}
