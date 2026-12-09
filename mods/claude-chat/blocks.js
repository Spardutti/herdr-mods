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

/** The blocks of a turn's replies, each split on its own so an unclosed fence stays inside it; one line sets off the last. */
export function turnBlocks(texts) {
  const last = texts.length - 1;
  return texts.flatMap((text, i) => (i && i === last ? [MESSAGE_BREAK, ...splitBlocks(text)] : splitBlocks(text)));
}

/** Blocks with each run of plain ones joined, so a selection crosses paragraphs; `at` is a group's first block index. */
export function joinPlain(blocks, isSpecial) {
  const out = [];
  blocks.forEach((text, at) => {
    const last = out.at(-1);
    if (isSpecial(text) || !last || last.special) out.push({ text, at, special: isSpecial(text) });
    else last.text += `\n\n${text}`;
  });
  return out.map(({ text, at }) => ({ text, at }));
}
