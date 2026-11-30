// Every script takes the project as $1; its files live in this folder.
const CACHE = '"$HOME/.cache/dev-apps/$1"';

export const READ_REGISTRY = ["sh", "-c", 'cat "${DEV_PORTS_REGISTRY:-$HOME/.config/dev-ports/registry.tsv}"'];

export const LISTENING = ["ss", "-ltnH"];

export const COMPOSE_SERVICES = ["docker", "compose", "config", "--services"];

export const COMPOSE_PS = ["docker", "compose", "ps", "-a", "--format", "json"];

export const COMPOSE_CONFIG = ["docker", "compose", "config", "--format", "json"];

/** A compose command aimed at the main checkout's stack, so a worktree runs the same containers. */
export const named = (argv, name) => (name ? [argv[0], argv[1], "-p", name, ...argv.slice(2)] : argv);

// Ignored by git, so a new worktree lacks them; copies only the missing ones.
export const copyEnvFiles = (mainRoot) => ["sh", "-c", 'for f in "$1"/.env*; do [ -f "$f" ] && [ ! -e "${f##*/}" ] && cp -p "$f" .; done; true', "sh", mainRoot];

// Herdr's exec kills every process it started when it returns, setsid ones too, so a user service runs the app.
const detached = (script, ...args) => ["systemd-run", "--user", "--quiet", "--collect", "--same-dir", "-E", "PATH", "sh", "-c", `mkdir -p ${CACHE} && ${script}`, "sh", ...args];

const COMMON_DIR = "git rev-parse --path-format=absolute --git-common-dir 2>/dev/null";

// Every watch of this stack or started in any checkout of this repo: a pid file loses track once a second watch dies on the lock,
// and a deleted worktree's watch is known only by its stack name.
const KILL_WATCHES = `c=$(${COMMON_DIR}); for p in $(pgrep -f "^docker compose watch"); do d=$(readlink /proc/$p/cwd) && [ -n "$d" ] || continue; { [ -n "$2" ] && tr '\\0' '\\n' < /proc/$p/environ 2>/dev/null | grep -qxF "COMPOSE_PROJECT_NAME=$2"; } || [ "$d" = "$(pwd -P)" ] || { [ -n "$c" ] && [ "$(cd "$d" 2>/dev/null && ${COMMON_DIR})" = "$c" ]; } || continue; kill -TERM "-$p" 2>/dev/null || kill -TERM "$p"; timeout 10 tail --pid="$p" -f /dev/null; done`;

const NAMED = '[ -z "$2" ] || export COMPOSE_PROJECT_NAME="$2"; ';

const composeUp = `${NAMED}exec > ${CACHE}/docker.log 2>&1 < /dev/null && exec docker compose up -d --build`;

// The old watch goes before the log is emptied, or its shutdown lines land in the new log.
const composeWatch = `${NAMED}exec > /dev/null 2>&1 < /dev/null && ${KILL_WATCHES}; exec > ${CACHE}/docker.log 2>&1 && exec docker compose watch`;

const composeDown = `${NAMED}exec >> ${CACHE}/docker.log 2>&1 < /dev/null || exit; ${KILL_WATCHES}; exec docker compose down`;

const npmRun = `exec > ${CACHE}/"$2".log 2>&1 < /dev/null && echo $$ > ${CACHE}/"$2".pid && exec "$3" run "$2"`;

const KILL_STARTED = `for f in ${CACHE}/*.pid; do [ -f "$f" ] && kill -TERM "-$(cat "$f")" 2>/dev/null; rm -f "$f"; done`;

export function startCommands(project, launcher, composeName = "") {
  if (launcher.kind === "docker") return [detached(launcher.watch ? composeWatch : composeUp, project, composeName)];
  return launcher.scripts.map((script) => detached(npmRun, project, script, launcher.manager));
}

export function stopCommand(project, launcher, composeName = "") {
  if (launcher.kind === "docker") return detached(composeDown, project, composeName);
  return ["sh", "-c", KILL_STARTED, "sh", project];
}

// -a: compose's progress output makes grep call the log binary; sed drops color codes.
const ERROR_LINE = `grep -aiE "error|failed|unhealthy|cannot|ENOTFOUND" | tail -n 1 | sed 's/\\x1b\\[[0-9;]*m//g'`;

export function lastError(project, launcher) {
  const logs = launcher.kind === "docker" ? ["docker"] : launcher.scripts;
  return ["sh", "-c", `cd ${CACHE} && shift && cat -- "$@" 2>/dev/null | ${ERROR_LINE}`, "sh", project, ...logs.map((log) => `${log}.log`)];
}
