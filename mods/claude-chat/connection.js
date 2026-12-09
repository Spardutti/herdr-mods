import { runningHelper, startHelper } from "./start.js";
import { openLink } from "./link.js";
import { EMPTY, applyEvent } from "./timeline.js";
import { saveDiagram } from "./previews.js";

async function openHelper(where, cx) {
  const running = await runningHelper(where);
  const link = running ? await openLink(running).catch(() => null) : null;
  if (link) return { link, error: null };
  const started = await startHelper(where, (ms) => cx.sleep(ms));
  const fresh = started.entry ? await openLink(started.entry).catch(() => null) : null;
  return { link: fresh, error: started.error ?? (fresh ? null : "Could not connect to the helper.") };
}

// The helper replays the chat on connect and after a resume or /clear: it is built off screen in `replay`, so the old text stays until it is done.
function takeLink(chat, { link, error }) {
  chat.link?.close();
  Object.assign(chat, { link, heard: Date.now(), failure: error, phase: link ? "ready" : "failed", replay: EMPTY, reconnecting: false });
  if (link && chat.pending) link.send({ t: "send", ...chat.pending });
  chat.pending = null;
}

// Helpers started before the `replayed` marker existed never send it.
const REPLAY_WAIT_MS = 2000;

function showReplay(chat, cx) {
  if (!chat.replay) return;
  if (chat.replay.busy && !chat.state.busy) chat.busySince = Date.now();
  chat.state = { ...chat.replay, live: true };
  chat.replay = null;
  chat.share();
  if (chat.follow) chat.toBottom(cx);
  cx.notify();
}

function buildReplay(chat, event, cx) {
  chat.replay = applyEvent(chat.replay, event);
  if (event.t === "replayed") showReplay(chat, cx);
}

/** Connects the chat to its helper, starting one if none runs, and applies its events until the link ends or is replaced. */
export async function connectChat(chat, cx) {
  const opened = await openHelper(chat.where, cx);
  takeLink(chat, opened);
  cx.notify();
  const { link } = opened;
  cx.timer.after(REPLAY_WAIT_MS, (cx) => { if (link && chat.link === link) showReplay(chat, cx); });
  for (let event = await link?.next(); event && chat.link === link; event = await link.next()) {
    chat.heard = Date.now();
    if (event.t === "ping") continue;
    if (event.t === "diagram") { saveDiagram(chat, event, cx); continue; }
    if (event.t === "reset" && !chat.replay) chat.replay = chat.state;
    if (chat.replay) buildReplay(chat, event, cx);
    else chat.apply(event, cx);
  }
  if (link && chat.link === link) chat.phase = "gone";
  cx.notify();
}

/** Starts a new connection unless one is already on its way; `chat.pending` is sent once it opens. */
export function reconnect(chat, cx) {
  if (chat.reconnecting) return;
  chat.reconnecting = true;
  cx.spawn(async (cx) => connectChat(chat, cx));
}
