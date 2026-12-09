export const CHAT_ID = /^[a-f0-9]{16}$/;

/** The helper's {port, token} from its state file's text, or null until it is whole. */
export function parseEntry(text) {
  try {
    const { port, token } = JSON.parse(text);
    return Number.isInteger(port) && port > 0 && typeof token === "string" && token ? { port, token } : null;
  } catch {
    return null;
  }
}
