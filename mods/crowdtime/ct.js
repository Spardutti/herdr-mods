import { exec, setShared, shared } from "herdr";
import { daysBefore, doneSeconds, lastWork, parseRunning } from "./timer.js";

const CT = '"$HOME/.local/bin/crowdtime" "$@"';
const KEY = "crowdtime.running";

export const shownEntry = () => shared(KEY)?.entry ?? null;
export const shownDone = () => shared(KEY)?.done ?? 0;

/** `at` is when the read began, so a slow read never overwrites a newer start or stop. */
export function publish(entry, at, done = shownDone()) {
  if (at >= (shared(KEY)?.at ?? 0)) setShared(KEY, { entry, at, done });
}

async function ct(args) {
  const r = await exec("sh", ["-c", CT, "sh", ...args], { on: "wsl" }).catch(() => null);
  if (r?.code !== 0) throw new Error(r?.stderr.trim() || r?.stdout.trim() || "crowdtime did not run on wsl");
  return r.stdout;
}

const json = async (args) => JSON.parse(await ct([...args, "--json"]));

export const running = async () => parseRunning(await ct(["timer", "status", "--json"]));
export const stop = () => ct(["timer", "stop", "--json"]);
export const start = (pick) => ct(["timer", "start", "-p", pick.project, "-t", pick.task, "--json"]);
export const edit = (pick) => ct(["timer", "edit", "-p", pick.project, "-t", pick.task, "--json"]);
export const todayDone = async () => doneSeconds(await json(["log", "list", "--today", "--mine"]));
export const projects = () => json(["projects", "list"]);
export const tasks = (projectId) => json(["tasks", "list", "-p", projectId]);

export async function lastPick() {
  return lastWork(await json(["log", "list", "--from", daysBefore(Date.now(), 30), "--mine"]));
}
