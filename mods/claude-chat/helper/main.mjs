import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { startClaude } from "./claude.mjs";
import { toEvents } from "./events.mjs";
import { serveOne } from "./ws.mjs";
import { holdsChat, readLayout } from "./layout.mjs";
import { loadHistory } from "./history.mjs";
import { listSessions } from "./sessions.mjs";
import { imageFiles } from "./images.mjs";
import { remoteControlWanted } from "./remote.mjs";
import { answerDiagram } from "./diagram.mjs";

export const STATE_DIR = ".local/state/claude-chat";
export const PANE_CHECK_MS = 30_000;
export const PING_MS = 10_000;
const MISSES_TO_EXIT = 2;
const CHAT_ID = /^[a-f0-9]{16}$/;

/** What the chat does with one message from the mod; unknown messages are ignored. */
export function handleMessage(msg, chat) {
  if (msg?.t === "send" && typeof msg.text === "string") return send(msg, chat);
  if (msg?.t === "answer" && chat.asks.has(msg.id)) {
    chat.claude().answer(msg.id, msg.choice ?? (msg.allow === true ? "allow" : "deny"), chat.asks.get(msg.id));
    chat.asks.delete(msg.id);
    chat.emit({ t: "ask_done", id: msg.id });
  }
  if (msg?.t === "interrupt") interrupt(chat);
  if (msg?.t === "sessions") chat.tell({ t: "sessions", list: chat.sessions() });
  if (msg?.t === "resume" && typeof msg.id === "string") chat.resume(msg.id);
  if (msg?.t === "diagram") answerDiagram(msg, chat.tell);
}

function send(msg, chat) {
  const files = imageFiles(msg.images);
  if (!msg.text.trim() && !files.length) return;
  chat.emit({ t: "user", id: `u${chat.nextUserId()}`, text: msg.text, images: files.length, paths: files.map((f) => f.path) });
  chat.emit({ t: "busy", busy: true });
  chat.claude().say(msg.text, files.map((f) => f.block));
}

/** Stops Claude's task and closes its open permission questions, which the stop cancels. */
function interrupt(chat) {
  chat.interrupt();
  for (const id of chat.asks.keys()) chat.emit({ t: "ask_done", id });
  chat.asks.clear();
}

/** Sends a reconnecting chat its history, then `replayed`, so the chat knows what follows is new. */
export function replayTo(send, history) {
  history.forEach(send);
  send({ t: "replayed" });
}

/** Remembers each permission request, so an Allow sends its input back unchanged. */
export function rememberAsk(record, asks) {
  if (record?.type === "control_request" && record.request?.subtype === "can_use_tool") asks.set(record.request_id, record.request);
}

/** Keeps what a reconnecting chat needs to redraw: every event, with a growing reply kept once. */
export function remember(history, event) {
  const at = event.t === "assistant" ? history.findIndex((e) => e.t === "assistant" && e.id === event.id) : -1;
  if (at < 0) history.push(event);
  else history[at] = event;
}

/** Ends the chat once its pane is missing from the layout twice in a row; an unreadable layout counts as neither. */
function endWhenPaneCloses(chatId, end) {
  let misses = 0;
  setInterval(async () => {
    const layout = await readLayout();
    if (!layout) return;
    misses = holdsChat(layout, chatId) ? 0 : misses + 1;
    if (misses >= MISSES_TO_EXIT) end();
  }, PANE_CHECK_MS);
}

function stateFiles(chatId) {
  const dir = join(homedir(), STATE_DIR);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return { entry: join(dir, `${chatId}.json`), session: join(dir, `${chatId}.session`) };
}

const SESSION_ID = /^[0-9a-f-]{36}$/;

/** The session id to keep from a record: init's new id, or after a /clear the first id that is not the cleared one. */
export function sessionToSave(record, session, cleared) {
  const id = record?.session_id;
  if (!SESSION_ID.test(id ?? "") || id === session) return null;
  if (record.type === "system" && record.subtype === "init") return id;
  return cleared && id !== cleared ? id : null;
}

/** The Claude session this chat had before, if its id is on disk and well formed. */
function savedSession(path) {
  const id = existsSync(path) ? readFileSync(path, "utf8").trim() : "";
  return SESSION_ID.test(id) ? id : null;
}

function newChat(server, files) {
  const asks = new Map();
  const texts = new Map();
  let users = 0;
  let proc = null;
  const history = [];
  let session = savedSession(files.session);
  let cleared = null;
  if (session) loadHistory(process.cwd(), session).forEach((e) => remember(history, e));
  const chat = {
    asks,
    history,
    emit: (event) => { remember(history, event); server.send(event); },
    nextUserId: () => (users += 1),
    tell: (event) => server.send(event),
    claude: () => (proc ??= launch()),
    interrupt: () => proc?.interrupt(),
    sessions: () => listSessions(process.cwd(), session),
    resume,
    stop: () => { proc?.stop(); rmSync(files.entry, { force: true }); server.close(); process.exit(0); },
    end: () => { rmSync(files.session, { force: true }); chat.stop(); },
  };
  // An old Claude stopped by resume still sends its last records and its exit: only the current one counts.
  function launch() {
    const remoteControl = remoteControlWanted(join(homedir(), ".claude", "settings.json"));
    const mine = startClaude({ cwd: process.cwd(), onRecord: (r) => proc === mine && onRecord(r), onExit: (e) => proc === mine && onExit(e), resume: session, remoteControl });
    return mine;
  }
  function resume(id) {
    if (!chat.sessions().some((s) => s.id === id)) return;
    const old = proc;
    proc = null;
    old?.stop();
    session = id;
    writeFileSync(files.session, id, { mode: 0o600 });
    asks.clear();
    texts.clear();
    history.length = 0;
    loadHistory(process.cwd(), id).forEach((e) => remember(history, e));
    server.send({ t: "reset" });
    replayTo(server.send, history);
    chat.claude();
  }
  function clear(oldId) {
    cleared = oldId;
    session = null;
    rmSync(files.session, { force: true });
    asks.clear();
    texts.clear();
    history.length = 0;
    server.send({ t: "reset" });
    replayTo(server.send, history);
  }
  function onRecord(record) {
    if (record?.type === "conversation_reset") return clear(record.session_id);
    const id = sessionToSave(record, session, cleared);
    if (id) {
      session = id;
      cleared = null;
      writeFileSync(files.session, session, { mode: 0o600 });
    }
    rememberAsk(record, asks);
    toEvents(record, texts).forEach(chat.emit);
  }
  function onExit({ code, stderr }) {
    proc = null;
    chat.emit({ t: "busy", busy: false });
    chat.emit({ t: "error", text: `Claude stopped (exit ${code}). ${stderr.trim().split("\n").at(-1) ?? ""}`.trim() });
  }
  return chat;
}

async function main(chatId) {
  if (!CHAT_ID.test(chatId ?? "")) throw new Error("usage: main.mjs <16 hex chars>");
  const token = randomBytes(32).toString("hex");
  const files = stateFiles(chatId);
  let chat = null;
  const server = await serveOne({
    token,
    onMessage: (msg) => handleMessage(msg, chat),
    onReady: () => replayTo(server.send, chat.history),
    onClose: () => {},
  });
  chat = newChat(server, files);
  writeFileSync(files.entry, JSON.stringify({ port: server.port, token }), { mode: 0o600 });
  chat.claude();
  endWhenPaneCloses(chatId, () => chat.end());
  setInterval(() => server.send({ t: "ping" }), PING_MS);
  process.on("SIGTERM", () => chat.stop());
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2]);
