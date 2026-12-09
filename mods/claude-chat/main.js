import { View } from "gpui-kit";
import { TextareaState, ScrollHandle } from "gpui-base";
import { checking, exec, focused, nextCommand, notify, playSound, props, settings, setShared, theme } from "herdr";
import { EMPTY, applyEvent } from "./timeline.js";
import { SHARED_PREFIX, chatStatus, sharedEntry } from "./status.js";
import { READ_LAYOUT, ownPane, parseLayout } from "./place.js";
import { CHAT_ID } from "./entry.js";
import { connectChat, reconnect } from "./connection.js";
import { linkDead } from "./link-dead.js";
import { COPIED_MS, chatView } from "./view.js";
import { COMPOSER_KEYS } from "./composer.js";
import { Recall, sentTexts } from "./recall.js";
import { SLASH_KEYS, SlashMenu } from "./slash.js";
import { asksResume } from "./resume.js";
import { openPicker } from "./menu-keys.js";
import { afterEvent } from "./alert.js";
import { warmTheme } from "./look.js";
import { pasteImage } from "./attach.js";
import { copyWanted } from "./previews.js";
import { toWslPath } from "./images.js";

const PANE_TRIES = 20;
const INPUT_ROWS = [1, 8];
const FOLLOW_SLACK_PX = 48;
const CLOCK_MS = 15_000;
// Markdown lays out a frame or two after it changes, so a scroll right away can land short.
const FOLLOW_AGAIN_MS = [60, 200];

export default class ClaudeChat extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.where = { chat: p.chat, folder: p.folder, machine: p.machine ?? null };
    this.state = EMPTY;
    this.phase = "starting";
    this.scroll = ScrollHandle.new();
    this.follow = true;
    this.branch = null;
    this.unseen = false;
    this.input = TextareaState.new({ placeholder: "Message Claude · Enter sends, Shift+Enter adds a line" });
    this.input.set_auto_grow(...INPUT_ROWS);
    this.slash = new SlashMenu();
    this.menu = [];
    this.picker = new SlashMenu();
    this.picking = false;
    this.input.on("change", (_e, cx) => { this.slash.at = 0; cx.notify(); });
    this.recall = new Recall();
    this.images = [];
    this.previews = new Map();
    this.runs = new Map();
    this.wantPreview = new Set();
    this.input.on("paste_other", (_e, cx) => { cx.spawn(async (cx) => pasteImage(this, cx)); });
    this.busySince = Date.now();
    cx.bind_keys([...COMPOSER_KEYS, ...SLASH_KEYS]);
    if (checking()) return;
    if (!CHAT_ID.test(p.chat ?? "") || !p.folder) return void (this.phase = "bad");
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    cx.spawn(async (cx) => connectChat(this, cx));
    cx.spawn(async (cx) => this.listen(cx));
    cx.timer.every(CLOCK_MS, (cx) => { if (this.state.busy || this.state.agents.some((a) => a.status === "running")) cx.notify(); });
    cx.spawn(async (cx) => this.findPane(cx));
    cx.spawn(async (cx) => this.readBranch(cx));
  }

  async readBranch(cx) {
    const r = await exec("git", ["-C", this.where.folder, "rev-parse", "--abbrev-ref", "HEAD"], { on: this.where.machine }).catch(() => null);
    this.branch = r?.code === 0 ? r.stdout.trim() : null;
    cx.notify();
  }

  async findPane(cx) {
    for (let i = 0; i < PANE_TRIES && !this.pane; i++) {
      const r = await exec(READ_LAYOUT[0], READ_LAYOUT.slice(1), { on: this.where.machine }).catch(() => null);
      this.pane = r?.code === 0 ? ownPane(parseLayout(r.stdout), this.where.chat, this.where.machine) : null;
      if (!this.pane) await cx.sleep(500);
    }
    this.share();
  }

  apply(event, cx) {
    const was = chatStatus(this.state, this.unseen);
    if (event.t === "busy" && event.busy && !this.state.busy) this.busySince = Date.now();
    this.state = applyEvent(this.state, event);
    const after = afterEvent({ was, state: this.state, unseen: this.unseen, looking: this.looking() });
    this.unseen = after.unseen;
    this.share();
    if (after.alert) this.tell(after.alert);
    if (event.t === "busy" && !event.busy) cx.spawn(async (cx) => this.readBranch(cx));
    if (this.follow) this.toBottom(cx);
    cx.notify();
  }

  toBottom(cx) {
    const end = () => { if (this.follow) this.scroll.scroll_to_item(this.endIndex ?? 0); };
    end();
    FOLLOW_AGAIN_MS.forEach((ms) => cx.timer.after(ms, end));
  }

  // Scrolling up stops following; scrolling back to the bottom starts it again.
  onWheel(cx) {
    cx.timer.after(60, () => { this.follow = this.atEnd(); });
  }

  atEnd() {
    const { y } = this.scroll.offset();
    return y + this.scroll.viewport_size().height >= this.scroll.content_size().height - FOLLOW_SLACK_PX;
  }

  share() {
    if (this.pane) setShared(SHARED_PREFIX + this.pane, sharedEntry(this.state, this.where, this.unseen));
  }

  looking() {
    return Boolean(this.pane) && focused()?.pane === this.pane && globalThis.window.is_window_active();
  }

  tell({ title, level, sound }) {
    const action = this.pane ? { name: "pane.focus", args: { pane: this.pane } } : undefined;
    notify({ title, body: sharedEntry(this.state, this.where).title, level, action });
    if (settings().sounds?.enabled !== false) playSound(sound);
  }

  send(cx) {
    const text = this.input.value().trim();
    const dead = linkDead(this, Date.now());
    if ((!text && !this.images.length) || (this.phase !== "ready" && !dead)) return;
    if (asksResume(text)) return openPicker(this, cx);
    const message = { text, images: this.images.map((p) => (this.where.machine ? toWslPath(p) : p)) };
    this.input.set_value("");
    this.images = [];
    this.recall.reset();
    this.deliver(message, cx);
  }

  /** Sends a message to Claude, reconnecting first when the link is dead. */
  deliver(message, cx) {
    if (linkDead(this, Date.now())) {
      this.pending = message;
      reconnect(this, cx);
    } else this.link.send({ t: "send", ...message });
    this.follow = true;
    this.toBottom(cx);
    cx.notify();
  }

  stop() {
    if (this.state.busy) this.link?.send({ t: "interrupt" });
  }

  recallKey(key, cx) {
    const sent = sentTexts(this.state.rows);
    const text = key === "up" ? this.recall.up(sent) : this.recall.down(sent);
    if (text === null) return;
    this.input.set_value(text);
    this.input.set_selected_range({ start: text.length, end: text.length });
    cx.notify();
  }

  copy(text, cx) {
    cx.write_to_clipboard(text);
    this.copiedAt = Date.now();
    cx.notify();
    cx.timer.after(COPIED_MS, (cx) => cx.notify());
  }

  answer(id, choice) {
    this.link?.send({ t: "answer", id, choice });
  }

  async close() {
    this.link?.close();
    if (this.pane) setShared(SHARED_PREFIX + this.pane, null);
  }

  // Herdr hands the keyboard to a pane a moment after it gets focus: take it into the input then.
  grabSoon(cx) {
    [150, 500].forEach((ms) => cx.timer.after(ms, () => { if (focused()?.pane === this.pane) this.input.focus(); }));
  }

  grabWhenFocused(cx) {
    const mine = this.looking();
    if (mine && !this.hadFocus) { this.grabSoon(cx); if (this.follow) this.toBottom(cx); }
    if (mine && !this.hadFocus && linkDead(this, Date.now())) reconnect(this, cx);
    if (mine && this.unseen) { this.unseen = false; this.share(); }
    this.hadFocus = mine;
  }

  // "focus" comes from pane.go and from the board switching to a chat; only the focused chat acts on it.
  async listen(cx) {
    for (;;) if ((await nextCommand()) === "focus") this.grabSoon(cx);
  }

  render(cx) {
    if (!checking()) this.grabWhenFocused(cx);
    const view = chatView(this, warmTheme(theme()));
    if (!checking()) copyWanted(this, cx);
    return view;
  }
}
