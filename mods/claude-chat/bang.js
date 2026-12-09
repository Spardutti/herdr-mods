const BANG = /^! (\S.*)$/;
export const TAIL_LINES = 12;
const TELL_LINES = 40;

/** The command in a block that is only a `! command` line, else null. */
export function commandOf(block) {
  return BANG.exec(block.trim())?.[1]?.trim() ?? null;
}

/** The last `n` lines of a command's output, without trailing blank lines. */
export function outputTail(text, n = TAIL_LINES) {
  return text.replace(/\s+$/, "").split("\n").slice(-n).join("\n");
}

/** The message that tells Claude what the command printed. */
export function tellText({ command, code, output }) {
  const shown = outputTail(output, TELL_LINES);
  return `I ran \`${command}\` (exit ${code}).${shown ? `\n\n\`\`\`\n${shown}\n\`\`\`` : " It printed nothing."}`;
}

/** The address of the terminal in the tab named `name`, from `hc ls --json` output; null when it is gone. */
export function terminalNamed(lsJson, name) {
  let list = [];
  try { list = JSON.parse(lsJson).terminals ?? []; } catch {}
  return list.find((t) => typeof t.where === "string" && t.where.endsWith(` / ${name}`))?.address ?? null;
}

/** The message that tells Claude what a command run in a terminal tab left on its screen. */
export function tellTerminalText({ command, screen }) {
  const shown = outputTail(screen, TELL_LINES);
  return `I ran \`${command}\` in a terminal tab.${shown ? ` Its screen ended with:\n\n\`\`\`\n${shown}\n\`\`\`` : " Its screen was empty."}`;
}
