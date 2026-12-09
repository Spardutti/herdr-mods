import { exec, run } from "herdr";
import { tellTerminalText, tellText, terminalNamed } from "./bang.js";

const TIMEOUT_MS = 600_000;
// Lines `bash -i` prints about job control, not the command's output.
const SHELL_NOISE = /job control|process group|^\[\d+\]/;

function outputOf(r) {
  const stderr = String(r.stderr ?? "").split("\n").filter((l) => !SHELL_NOISE.test(l)).join("\n").trim();
  return [String(r.stdout ?? "").trimEnd(), stderr].filter(Boolean).join("\n");
}

/** Runs a `! command` from a reply as you, in the chat's folder on its machine, keeps its result under `key`, and sends it to Claude. */
export function runCommand(chat, { key, command }, cx) {
  if (chat.runs.get(key)?.status === "running") return;
  chat.runs.set(key, { status: "running", command });
  cx.notify();
  cx.spawn(async (cx) => {
    const where = { on: chat.where.machine, cwd: chat.where.folder, timeout: TIMEOUT_MS };
    const r = await exec("bash", ["-ic", command], where).catch((e) => ({ code: -1, stdout: "", stderr: String(e) }));
    chat.runs.set(key, { status: r.code === 0 ? "done" : "failed", command, code: r.code, output: outputOf(r) });
    tellClaude(chat, key, cx);
  });
}

const SCREEN_LINES = "200";
// hc lives on the machine's PATH set up by the login profile, which `bash -i` loads.
const HC = 'hc "$@"';

function hcOn(chat, args) {
  return exec("bash", ["-ic", HC, "bash", ...args], { on: chat.where.machine }).catch(() => null);
}

/** Opens a terminal tab in the chat's folder running the command, for one that asks you something. */
export function runInTerminal(chat, { key, command }) {
  const name = `chat-run-${Math.random().toString(16).slice(2, 8)}`;
  run("terminal.open", { argv: ["bash", "-ic", command], folder: chat.where.folder, name });
  chat.runs.set(key, { status: "terminal", command, name });
}

/** Sends Claude the end of the command's terminal tab, then closes the tab. */
export function finishTerminal(chat, key, cx) {
  const entry = chat.runs.get(key);
  if (entry?.status !== "terminal") return;
  chat.runs.set(key, { ...entry, status: "reading" });
  cx.notify();
  cx.spawn(async (cx) => {
    const address = terminalNamed((await hcOn(chat, ["ls", "--json"]))?.stdout ?? "", entry.name);
    const screen = address ? (await hcOn(chat, ["read", address, "--lines", SCREEN_LINES]))?.stdout ?? "" : "";
    if (address) await hcOn(chat, ["kill", address]);
    chat.runs.set(key, { ...entry, status: "sent" });
    chat.deliver({ text: tellTerminalText({ command: entry.command, screen }), images: [] }, cx);
  });
}

/** Marks a command you ran elsewhere, so its card drops its buttons; kept until the chat reloads. */
export function skipRun(chat, key, command) {
  if (!chat.runs.has(key)) chat.runs.set(key, { status: "skipped", command });
}

function tellClaude(chat, key, cx) {
  chat.deliver({ text: tellText(chat.runs.get(key)), images: [] }, cx);
}
