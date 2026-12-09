import { div, image } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { MONO, PROSE } from "./look.js";
import { previewRow } from "./preview-row.js";
import { runCard } from "./run-card.js";
import { commandOf } from "./bang.js";
import { mermaidCode, splitBlocks } from "./blocks.js";
import { plainNote } from "./note-text.js";
import { imagePaths, linkPaths } from "./links.js";

export { MONO };

const label = (text, color) => div().font_family(MONO).text_size(12).text_color(color).child(text);

function userBlock(row, ui) {
  const { t } = ui;
  const paths = row.paths ?? [];
  return v_flex().w_full().gap(6)
    .child(label("You", t.ansi3))
    .child(v_flex().w_full().gap(6).px(16).py(10).rounded(10).bg(t.raised)
      .font_family(PROSE.font).text_size(PROSE.size).line_height(PROSE.line).text_color(t.muted)
      .when(Boolean(row.text), (el) => el.child(div().child(row.text)))
      .when(paths.length > 0, (el) => el.child(previewRow(paths, ui)))
      .when(row.images > 0 && !paths.length, (el) => el.child(div().font_family(MONO).text_size(12.5).text_color(t.dim).child(`🖼 ${row.images} image${row.images === 1 ? "" : "s"}`))));
}

function block(id, text, ui) {
  return TextView.markdown(id, linkPaths(text, ui.paths)).selectable(true).raw_html(false)
    .on_link_click((url, cx) => ui.openLink(url, cx))
    .on_selection_change((selection, cx) => { if (selection) ui.copy(selection.text, cx); });
}

// Null until the helper's picture is saved, and for good if it cannot draw it; callers then show the text.
function diagramPicture(text, ui) {
  const code = mermaidCode(text);
  const picture = code ? ui.diagram(code) : null;
  if (!picture) return null;
  return div().id(`diagram-${picture.path}`).cursor_pointer().on_click(() => ui.openDiagram(picture)).child(image(picture.path).w(picture.w).h(picture.h));
}

function markdown(row, ui) {
  const blocks = splitBlocks(row.text);
  const images = imagePaths(blocks, ui.paths);
  return v_flex().id(`row-${row.id}`).w_full().gap(PROSE.gap).font_family(PROSE.font).text_size(PROSE.size).line_height(PROSE.line)
    .children(blocks.map((text, i) => {
      const command = commandOf(text);
      return command ? runCard({ key: `${row.id}:${i}`, command }, ui) : diagramPicture(text, ui) ?? block(`md-${row.id}-${i}`, text, ui);
    }))
    .when(images.length > 0, (el) => el.child(previewRow(images, ui)));
}

// Plain text, since Markdown ignores the colour set around it.
function note(row, ui) {
  const blocks = splitBlocks(row.text);
  if (!blocks.some(mermaidCode)) return div().id(`note-${row.id}`).child(plainNote(row.text));
  return v_flex().id(`note-${row.id}`).gap(6).children(blocks.map((text) => diagramPicture(text, ui) ?? div().child(plainNote(text))));
}

function notesBox(rows, ui) {
  const { t } = ui;
  return v_flex().w_full().gap(6).px(14).py(10).rounded(8).bg(t.surface).border_l_2().border_color(t.ansi3)
    .font_family(PROSE.font).text_size(14).line_height(1.5).text_color(t.dim)
    .children(rows.map((row) => note(row, ui)));
}

/** Claude's notes between tool calls in a dim box, then its final answer. */
function answers(rows, ui) {
  const { t } = ui;
  const notes = rows.slice(0, -1);
  return v_flex().w_full().gap(8).child(label("Claude", t.dim))
    .when(notes.length > 0, (el) => el.child(notesBox(notes, ui)))
    .child(markdown(rows.at(-1), ui));
}

/** One turn: your message, then Claude's answer. */
export function turnView(turn, ui) {
  return v_flex().id(`turn-${turn.id}`).w_full().gap(16)
    .when(Boolean(turn.user), (el) => el.child(userBlock(turn.user, ui)))
    .when(turn.answers.length > 0, (el) => el.child(answers(turn.answers, ui)));
}

/** The line above the chat: project, branch and folder. */
export function topBar({ folder, branch }, t) {
  const project = folder?.split("/").filter(Boolean).at(-1) ?? "Claude";
  return h_flex().w_full().gap(14).px(28).py(14).items_center().border_b_1().border_color(t.border).font_family(MONO).text_size(12.5).text_color(t.dim)
    .child(div().font_family(PROSE.font).text_size(15).font_semibold().text_color(t.muted).child(project))
    .when(Boolean(branch), (el) => el.child(div().text_color(t.ansi3).child(branch)))
    .child(div().flex_1().min_w(0).truncate().text_right().child(folder ?? ""));
}
