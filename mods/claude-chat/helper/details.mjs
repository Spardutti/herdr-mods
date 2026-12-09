const MAX_TEXT = 4000;
const EDIT_TOOLS = new Set(["Edit", "MultiEdit", "Write", "NotebookEdit"]);

const cut = (text) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n… (${text.length - MAX_TEXT} more characters)` : text);

/** Only what the chat shows of a tool's input: the before and after of an edit, nothing for other tools. */
export function editOf(name, input) {
  if (!EDIT_TOOLS.has(name)) return null;
  if (name === "Write") return { before: "", after: cut(String(input?.content ?? "")) };
  if (name === "MultiEdit") {
    const edits = Array.isArray(input?.edits) ? input.edits : [];
    return { before: cut(edits.map((e) => e.old_string ?? "").join("\n")), after: cut(edits.map((e) => e.new_string ?? "").join("\n")) };
  }
  return { before: cut(String(input?.old_string ?? "")), after: cut(String(input?.new_string ?? input?.new_source ?? "")) };
}

function resultText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((c) => (c.type === "text" ? c.text : c.type === "image" ? "[image]" : "")).filter(Boolean).join("\n");
}

/** A tool_result event for each result block in a user record Claude prints after running tools. */
export function toolResults(message) {
  if (!Array.isArray(message?.content)) return [];
  return message.content.filter((b) => b.type === "tool_result")
    .map((b) => ({ t: "tool_result", id: b.tool_use_id, text: cut(resultText(b.content)), error: b.is_error === true }));
}
