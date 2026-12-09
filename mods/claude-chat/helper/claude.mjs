import { spawn } from "node:child_process";
import { alwaysRules } from "./events.mjs";
import { commandsRecord } from "./commands.mjs";
import { remoteControlRecord } from "./remote.mjs";

export const CLAUDE_ARGS = [
  "-p", "--output-format", "stream-json", "--input-format", "stream-json", "--verbose",
  "--include-partial-messages", "--permission-prompt-tool", "stdio", "--permission-mode", "auto",
];

const STDERR_TAIL = 2000;

/** The stdin record that sends the user's message: its text, if any, then its image blocks. */
export function userRecord(text, images = []) {
  const content = [...(text ? [{ type: "text", text }] : []), ...images];
  return { type: "user", message: { role: "user", content }, parent_tool_use_id: null };
}

export const INTERRUPT_REQUEST = "interrupt";

/** The stdin record that stops Claude mid-task, as Esc does in a terminal. */
export function interruptRecord() {
  return { type: "control_request", request_id: INTERRUPT_REQUEST, request: { subtype: "interrupt" } };
}

const RESPONSES = {
  allow: (request) => ({ behavior: "allow", updatedInput: request.input ?? {} }),
  always: (request) => ({ behavior: "allow", updatedInput: request.input ?? {}, updatedPermissions: alwaysRules(request) }),
  deny: () => ({ behavior: "deny", message: "The user denied this." }),
};

/** The control_response record for a permission request: allow, always (allow and keep the CLI's suggested rules) or deny. */
export function answerRecord(requestId, choice, request) {
  const response = (RESPONSES[choice] ?? RESPONSES.deny)(request);
  return { type: "control_response", response: { subtype: "success", request_id: requestId, response } };
}

/** Calls onLine for each whole line in the chunks fed to it. */
export function lineSplitter(onLine) {
  let partial = "";
  return (chunk) => {
    const lines = (partial + chunk).split("\n");
    partial = lines.pop();
    lines.filter((l) => l.trim()).forEach(onLine);
  };
}

function parseLine(line) {
  try { return JSON.parse(line); } catch { return null; }
}

// Without it, the blocked-run hook files this chat's `! command` lines under the helper's terminal, where Run can't reach.
function claudeEnv() {
  const { HC_TERMINAL_ID: _terminal, ...env } = process.env;
  return env;
}

/** Starts `claude` with CLAUDE_ARGS in cwd, continuing session `resume` if given; calls onRecord for each JSON line. */
export function startClaude({ cwd, onRecord, onExit, command = "claude", resume = null, remoteControl = false }) {
  const child = spawn(command, [...CLAUDE_ARGS, ...(resume ? ["--resume", resume] : [])], { cwd, env: claudeEnv(), stdio: ["pipe", "pipe", "pipe"], detached: true });
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", lineSplitter((line) => { const r = parseLine(line); if (r) onRecord(r); }));
  child.stderr.on("data", (d) => { stderr = (stderr + d).slice(-STDERR_TAIL); });
  child.on("error", (e) => onExit({ code: null, stderr: e.message }));
  child.on("exit", (code) => onExit({ code, stderr }));
  child.stdin.on("error", () => {});
  const write = (record) => child.stdin.write(JSON.stringify(record) + "\n");
  write(commandsRecord());
  if (remoteControl) write(remoteControlRecord());
  return {
    say: (text, images) => write(userRecord(text, images)),
    answer: (requestId, choice, request) => write(answerRecord(requestId, choice, request)),
    interrupt: () => write(interruptRecord()),
    stop: () => { try { process.kill(-child.pid, "SIGTERM"); } catch {} },
  };
}
