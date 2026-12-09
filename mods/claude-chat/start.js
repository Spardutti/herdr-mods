import { exec } from "herdr";
import { parseEntry } from "./entry.js";

const STATE = '"$HOME/.local/state/claude-chat"';
// hc keeps the helper alive after exec returns (exec's own children die with it); bash -i loads nvm's node.
// A dead helper's entry would answer the wait below at once, so it goes first.
const START = `rm -f ${STATE}/"$1.json"; ` + 'hc run --bg --rm --no-notify --cwd "$2" --name "claude-chat-$1" -- bash -ic "exec node \\"\\$HOME/.claude/claude-chat/helper/main.mjs\\" $1"';
const READ = `cat ${STATE}/"$1.json"`;
const WAIT_MS = 10_000;
const POLL_MS = 250;

const lastLine = (text) => String(text ?? "").trim().split("\n").filter((l) => !/job control|process group|^\[\d+\]/.test(l)).at(-1) ?? "";

/** The helper's {port, token} if one already runs for this chat (a mod reload leaves it running), else null. */
export async function runningHelper({ chat, machine }) {
  const r = await exec("sh", ["-c", READ, "sh", chat], { on: machine }).catch(() => null);
  return r?.code === 0 ? parseEntry(r.stdout) : null;
}

/** Starts a helper for the chat in its folder on its machine: {entry: {port, token}} or {error}. */
export async function startHelper({ chat, folder, machine }, sleep) {
  const started = await exec("bash", ["-ic", START, "bash", chat, folder], { on: machine }).catch((e) => ({ code: -1, stderr: String(e) }));
  if (started.code !== 0) return { error: `Could not start the helper: ${lastLine(started.stderr) || `exit ${started.code}`}` };
  for (let waited = 0; waited < WAIT_MS; waited += POLL_MS) {
    const entry = await runningHelper({ chat, machine });
    if (entry) return { entry };
    await sleep(POLL_MS);
  }
  return { error: "The helper did not answer within 10 seconds." };
}
