const FENCE = /^\s{0,3}(```|~~~)/;

/** A Markdown answer cut into its blocks at blank lines and around each fenced code block, kept whole, so the chat sets the gap between them. */
export function splitBlocks(markdown) {
  const blocks = [];
  let lines = [];
  let fence = null;
  const flush = () => {
    if (lines.some((l) => l.trim())) blocks.push(lines.join("\n"));
    lines = [];
  };
  for (const line of markdown.split("\n")) {
    const mark = FENCE.exec(line)?.[1];
    if (mark && !fence) flush();
    if (!fence && !mark && !line.trim()) flush();
    else lines.push(line);
    if (mark && !fence) fence = mark;
    else if (mark && mark === fence) { fence = null; flush(); }
  }
  flush();
  return blocks;
}

const MERMAID = /^\s{0,3}```mermaid[^\n]*\n([\s\S]*?)\n\s{0,3}```\s*$/;

/** The code inside a block that is one ```mermaid fence, else null. */
export function mermaidCode(block) {
  return MERMAID.exec(block)?.[1] ?? null;
}

// A Markdown rule: a thin line before Claude's final answer that stays inside one selectable text.
export const MESSAGE_BREAK = "---";

/** A block whose code fence Claude never closed, closed with the same mark. */
function closeFence(block) {
  const marks = block.split("\n").map((line) => FENCE.exec(line)?.[1]).filter(Boolean);
  return marks.length % 2 ? `${block}\n${marks[0]}` : block;
}

/** The blocks of a turn's replies, each split and fence-closed on its own; one line sets off the last non-blank reply. */
export function turnBlocks(texts) {
  const replies = texts.map((text) => splitBlocks(text).map(closeFence)).filter((blocks) => blocks.length);
  const last = replies.length - 1;
  return replies.flatMap((blocks, i) => (i && i === last ? [MESSAGE_BREAK, ...blocks] : blocks));
}

/** Blocks with each run of plain ones joined, so a selection crosses paragraphs; `at` counts blocks but not the line, so it stays put. */
export function joinPlain(blocks, isSpecial) {
  const out = [];
  let at = 0;
  for (const text of blocks) {
    const last = out.at(-1);
    if (isSpecial(text) || !last || last.special) out.push({ text, at, special: isSpecial(text) });
    else last.text += `\n\n${text}`;
    if (text !== MESSAGE_BREAK) at += 1;
  }
  return out.map(({ text, at }) => ({ text, at }));
}
