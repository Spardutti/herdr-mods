import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { topBar, turnView } from "./rows.js";
import { askCard, composerBox } from "./composer.js";
import { questionCard } from "./question-card.js";
import { activityLine } from "./activity-line.js";
import { agentsBox } from "./agents-box.js";
import { TURNS_SHOWN, groupTurns, newestTurns } from "./turns.js";
import { statusItems } from "./statusline.js";
import { slashMenu } from "./slash-menu.js";
import { resumeMenu } from "./resume-menu.js";
import { withResume } from "./resume.js";
import { withCopy } from "./copy.js";
import { menuKey, pickCommand, pickSession } from "./menu-keys.js";
import { addImages, removeImage } from "./attach.js";
import { openLink } from "./open-link.js";
import { PATH_SCHEME } from "./links.js";
import { openDiagram, previewPath } from "./previews.js";
import { diagramFor } from "./diagram.js";
import { finishTerminal, runCommand, runInTerminal, skipRun } from "./run-command.js";

export const COPIED_MS = 1500;

const SPINNER = "mods/workspace-chrome/spinner.svg";
const NOTE = { gone: "Lost the helper. Click the chat or send a message to reconnect.", bad: "This chat is missing its folder. Open a new one from Ctrl+K." };

function starting(t) {
  return v_flex().id("starting").w_full().flex_1().min_h(0).items_center().justify_center().gap(12)
    .child(svg(SPINNER).size(28).text_color(t.accent).spin(900))
    .child(div().text_size(13).text_color(t.dim).child("Starting Claude…"));
}

function footer(chat, t) {
  const note = (text, color) => div().text_size(13).text_color(color).child(text);
  const { state, phase } = chat;
  chat.menu = chat.picking ? [] : chat.slash.shown(chat.input.value(), withResume(withCopy(state.commands)));
  const picker = { sessions: state.sessions, at: chat.picker.at, now: Date.now(), onPick: (id, cx) => pickSession(chat, id, cx) };
  const copied = Date.now() - (chat.copiedAt ?? 0) < COPIED_MS;
  return v_flex().w_full().gap(10).pb(22).pt(8)
    .when(copied, (el) => el.child(div().px(10).py(3).rounded(6).bg(t.raised).text_size(12.5).text_color(t.accent).child("✓ Copied")))
    .when(state.agents.length > 0, (el) => el.child(agentsBox({ agents: state.agents, now: Date.now() }, t)))
    .children(state.asks.map((a) => (a.questions ? questionCard(a, { chat, t }) : askCard(a, t, (id, choice) => chat.answer(id, choice)))))
    .when(Boolean(state.error), (el) => el.child(note(state.error, t.blocked)))
    .when(phase !== "ready" && phase !== "starting", (el) => el.child(note(chat.failure ?? NOTE[phase], t.dim)))
    .when(chat.menu.length > 0, (el) => el.child(slashMenu({ matches: chat.menu, at: chat.slash.at, onPick: (name, cx) => pickCommand(chat, name, cx) }, t)))
    .when(chat.picking, (el) => el.child(resumeMenu(picker, t)))
    .child(composerBox({
      input: chat.input, send: (cx) => chat.send(cx), stop: () => chat.stop(),
      images: { paths: chat.images, remove: (path, cx) => removeImage(chat, path, cx), preview: (path) => previewPath(chat, path) },
      slash: { open: chat.picking || chat.menu.length > 0, key: (key, cx) => menuKey(chat, key, cx) },
      recall: { ready: chat.recall.ready(chat.input.value()), key: (key, cx) => chat.recallKey(key, cx) },
    }, statusItems(state.meta, chat.branch), t));
}

// A long chat is measured from scratch each time it is shown again, so it draws only the newest turns.
function showEarlier(chat, hidden, t) {
  const more = () => { chat.shownTurns = (chat.shownTurns ?? TURNS_SHOWN) + TURNS_SHOWN; chat.follow = false; };
  return div().id("show-earlier").px(12).py(4).rounded(6).border_1().border_color(t.border).text_size(13).text_color(t.dim)
    .cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => { more(); cx.notify(); }).child(`Show earlier · ${hidden} more`);
}

function conversation(chat, ui) {
  const { hidden, turns } = newestTurns(groupTurns(chat.state.rows), chat.shownTurns ?? TURNS_SHOWN);
  chat.endIndex = 1;
  return v_flex().id("rows").w_full().flex_1().min_h(0).overflow_y_scrollbar().track_scroll(chat.scroll)
    .on_scroll_wheel((_e, cx) => chat.onWheel(cx)).px(28).pt(20).pb(12)
    .child(v_flex().w_full().items_center().gap(28)
      .when(hidden > 0, (el) => el.child(showEarlier(chat, hidden, ui.t)))
      .children(turns.map((turn) => turnView(turn, ui)))
      .when(chat.state.busy, (el) => el.child(activityLine({ rows: chat.state.rows, since: chat.busySince, now: Date.now(), onStop: () => chat.stop() }, ui.t))))
    .child(div().id("end").h(1));
}

/** The whole pane: the top bar, the conversation (or the start spinner), and the footer. */
export function chatView(chat, t) {
  const folder = chat.where.folder ?? "";
  const paths = { folder, home: folder.match(/^\/home\/[^/]+/)?.[0] ?? "" };
  const open = (url, cx) => openLink(url, chat.where, cx);
  const ui = {
    t, paths, openLink: open, copy: (text, cx) => chat.copy(text, cx),
    preview: (path) => previewPath(chat, path), openPath: (path, cx) => open(PATH_SCHEME + encodeURI(path), cx),
    runs: chat.runs, runCommand: (key, command, cx) => runCommand(chat, { key, command }, cx), runInTerminal: (key, command, cx) => { runInTerminal(chat, { key, command }); cx.notify(); },
    finishTerminal: (key, cx) => finishTerminal(chat, key, cx), diagram: (code) => diagramFor(chat, code), openDiagram,
    skipRun: (key, command, cx) => { skipRun(chat, key, command); cx.notify(); },
  };
  return v_flex().id("claude-chat").size_full().min_h(0).bg(t.background).text_color(t.foreground)
    .on_mouse_down("left", () => chat.input.focus())
    .on_drop((event, cx) => addImages(chat, event.paths, cx))
    .child(topBar({ folder: chat.where.folder, branch: chat.branch }, t))
    .child(h_flex().w_full().flex_1().min_h(0)
      .child(v_flex().flex_1().min_w(0).h_full().min_h(0)
        .child(chat.phase === "starting" ? starting(t) : conversation(chat, ui))
        .child(h_flex().w_full().px(28).justify_center().child(footer(chat, t)))));
}
