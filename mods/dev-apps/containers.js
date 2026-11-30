// 130, 137 and 143 are what Ctrl-C, a kill and `docker compose stop` leave behind.
const STOP_CODES = [0, 130, 137, 143];

const UP = ["running", "starting", "unhealthy", "restarting"];

// A service with no container may be one that is never meant to run, so only a crash counts as down.
const DOWN = ["crashed"];

// Compose v2.21+ prints one object per line; older versions print one array on one line.
function rowsOf(line) {
  try {
    const parsed = JSON.parse(line);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

const HEALTH = { unhealthy: "unhealthy", starting: "starting" };

const exitedState = (code = 0) => (STOP_CODES.includes(code) ? "exited" : "crashed");

function stateOf(row) {
  if (row?.State === "running") return HEALTH[row.Health ?? ""] ?? "running";
  if (row?.State === "restarting") return "restarting";
  if (row?.State === "exited" || row?.State === "dead") return exitedState(row.ExitCode);
  return "stopped";
}

export function servicesOf(ps, names) {
  const rows = ps.split("\n").filter((line) => line.trim()).flatMap(rowsOf).filter((row) => !row.Labels?.includes("com.docker.compose.oneoff=True"));
  const all = names.length ? names : [...new Set(rows.map((row) => row.Service))];
  return all.map((name) => {
    const replicas = rows.filter((r) => r.Service === name);
    const row = replicas.find((r) => stateOf(r) === "crashed") ?? replicas[0];
    const state = stateOf(row);
    return state === "crashed" ? { name, state, exitCode: row?.ExitCode } : { name, state };
  });
}

export const isAnyUp = (services = []) => services.some((service) => UP.includes(service.state));

export const isAnyDown = (services = []) => services.some((service) => DOWN.includes(service.state));

export const serviceNames = (config = "") => config.split("\n").map((line) => line.trim()).filter(Boolean);

const WORKING_DIR = /com\.docker\.compose\.project\.working_dir=([^,]*)/;

// The newest container wins: a swap only recreates what changed, so the database keeps its old folder.
export function runningFrom(ps) {
  const rows = ps.split("\n").filter((line) => line.trim()).flatMap(rowsOf).filter((row) => row.State === "running" && !row.Labels?.includes("com.docker.compose.oneoff=True"));
  const newest = rows.sort((a, b) => String(b.CreatedAt ?? "").localeCompare(String(a.CreatedAt ?? "")));
  return newest.map((row) => WORKING_DIR.exec(row.Labels ?? "")?.[1]).find(Boolean);
}

// Compose itself only allows these characters in a project name.
const COMPOSE_NAME = /^[a-z0-9][a-z0-9_-]*$/;

// How compose names a project after its folder when nothing else names it.
export const folderComposeName = (folder = "") => folder.split("/").pop().toLowerCase().replace(/[^a-z0-9_-]/g, "").replace(/^[_-]+/, "") || undefined;

export function composeNameOf(config) {
  try {
    const name = JSON.parse(config ?? "").name;
    return COMPOSE_NAME.test(name ?? "") ? name : undefined;
  } catch {
    return undefined;
  }
}
