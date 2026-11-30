import { exec, layout, notify, openOverlay, run, setShared } from "herdr";
import { INIT_SCRIPT, hasViewStack, spaceFor } from "./projects.js";

// The agent-board layout's stack and the shared key its bar reads.
function showWork() {
  if (!hasViewStack(layout())) return;
  run("layout.select", { stack: "view", child: "work" });
  setShared("agent-board.view", "work");
}

function openIn(project, spaceList, extra) {
  const space = spaceFor(project, spaceList);
  if (space) run("tab.new", { space: space.id, folder: project.path, ...extra });
  else run("space.new", { folder: project.path, machine: "wsl", ...extra });
  showWork();
}

export function openTerminal(project, spaceList) {
  openIn(project, spaceList, {});
}

export function openAgent(project, spaceList, argv) {
  openIn(project, spaceList, { argv });
}

export function openWorktree(project, argv) {
  openOverlay({ mod: "worktree-dev", kind: "dialog", width: 460, height: 280, props: { folder: project.path, machine: "wsl", action: "new", argv } });
}


export async function createProject(name, claudeArgv) {
  const r = await exec("sh", ["-c", INIT_SCRIPT, "sh", name], { on: "wsl" }).catch(() => null);
  if (r?.code !== 0) return notify({ title: `Could not create ${name}`, body: r?.stderr.trim(), level: "error" });
  const project = { name, path: r.stdout.trim() };
  if (claudeArgv) openAgent(project, [], claudeArgv);
  else openTerminal(project, []);
}
