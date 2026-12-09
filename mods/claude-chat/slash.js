export const MENU_ROWS = 8;
export const SLASH_CONTEXT = "ClaudeChatSlash";
export const SLASH_ACTIONS = { up: "claude_chat_slash_up", down: "claude_chat_slash_down", pick: "claude_chat_slash_pick", close: "claude_chat_slash_close" };

const IN_MENU = `${SLASH_CONTEXT} > Input`;

/** Key bindings for the open menu: ↑ ↓ move, Enter and Tab pick, Escape closes. */
export const SLASH_KEYS = [
  { keystroke: "up", action: SLASH_ACTIONS.up, context: IN_MENU },
  { keystroke: "down", action: SLASH_ACTIONS.down, context: IN_MENU },
  { keystroke: "enter", action: SLASH_ACTIONS.pick, context: IN_MENU },
  { keystroke: "tab", action: SLASH_ACTIONS.pick, context: IN_MENU },
  { keystroke: "escape", action: SLASH_ACTIONS.close, context: IN_MENU },
];

const TYPING_COMMAND = /^\/(\S*)$/;

/** Commands for a `/word` with no space yet: names starting with word first, then names holding it, at most MENU_ROWS. */
export function slashMatches(text, commands) {
  const word = TYPING_COMMAND.exec(text)?.[1]?.toLowerCase();
  if (word === undefined) return [];
  const starts = commands.filter((c) => c.name.toLowerCase().startsWith(word));
  const holds = commands.filter((c) => !c.name.toLowerCase().startsWith(word) && c.name.toLowerCase().includes(word));
  return [...starts, ...holds].slice(0, MENU_ROWS);
}

/** What the input holds after picking a command: `/name ` ready for arguments. */
export function pickedText(name) {
  return `/${name} `;
}

/** The open menu's highlight and Escape state for one chat. */
export class SlashMenu {
  at = 0;
  closedFor = null;

  /** Matches to show for this input, or [] after Escape until the text changes. */
  shown(text, commands) {
    const matches = text === this.closedFor ? [] : slashMatches(text, commands);
    this.at = Math.min(this.at, Math.max(matches.length - 1, 0));
    return matches;
  }

  move(by, count) {
    this.at = Math.max(0, Math.min(this.at + by, count - 1));
  }

  close(text) {
    this.closedFor = text;
    this.at = 0;
  }
}
