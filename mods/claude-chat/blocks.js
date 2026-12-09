const FENCE = /^\s{0,3}(```|~~~)/;

/** A Markdown answer cut into its blocks at blank lines, keeping each fenced code block whole, so the chat sets the gap between them. */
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
    if (mark && !fence) fence = mark;
    else if (mark === fence) fence = null;
    if (!fence && !mark && !line.trim()) flush();
    else lines.push(line);
  }
  flush();
  return blocks;
}

const MERMAID = /^\s{0,3}```mermaid[^\n]*\n([\s\S]*?)\n\s{0,3}```\s*$/;

/** The code inside a block that is one ```mermaid fence, else null. */
export function mermaidCode(block) {
  return MERMAID.exec(block)?.[1] ?? null;
}
