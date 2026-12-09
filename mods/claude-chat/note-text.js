/** A note as plain text: Markdown bold, italics and code marks dropped, lines joined by blank-line paragraphs. */
export function plainNote(markdown) {
  return markdown.replace(/\*\*|__|`/g, "").replace(/\n{3,}/g, "\n\n").trim();
}
