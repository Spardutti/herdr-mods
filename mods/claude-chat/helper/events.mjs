import { editOf, toolResults } from "./details.mjs";
import { metaOf } from "./meta.mjs";
import { commandsEvent } from "./commands.mjs";
import { systemEvents } from "./tasks.mjs";
import { questionsOf } from "./questions.mjs";

const TELLING_FIELD = ["command", "file_path", "notebook_path", "pattern", "url", "query", "description", "skill"];

/** One line that says what a tool call does, e.g. `Bash: npm test`. */
export function toolSummary(name, input) {
  const field = TELLING_FIELD.find((f) => typeof input?.[f] === "string" && input[f]);
  if (!field) return name;
  return `${name}: ${input[field].split("\n")[0].slice(0, 160)}`;
}

// Streamed text blocks of a message, by their stream index, in order; the finished record numbers its blocks differently.
const streamed = (texts, msg) => texts.get(`order:${msg}`) ?? [];

function fromDelta(record, texts) {
  const e = record.event;
  if (e?.type !== "content_block_delta" || e.delta?.type !== "text_delta") return [];
  const msg = record.api_message_id;
  const id = `${msg}:${e.index}`;
  if (!texts.has(id)) texts.set(`order:${msg}`, [...streamed(texts, msg), e.index]);
  texts.set(id, (texts.get(id) ?? "") + e.delta.text);
  return [{ t: "assistant", id, text: texts.get(id) }];
}

function textId(msg, texts) {
  const used = texts.get(`used:${msg}`) ?? 0;
  texts.set(`used:${msg}`, used + 1);
  const index = streamed(texts, msg)[used];
  return index === undefined ? `${msg}:t${used}` : `${msg}:${index}`;
}

function fromAssistant(message, texts) {
  return (message?.content ?? []).flatMap((block) => {
    if (block.type === "text") {
      const id = textId(message.id, texts);
      texts.set(id, block.text);
      return [{ t: "assistant", id, text: block.text }];
    }
    if (block.type === "tool_use") return [{ t: "tool", id: block.id, name: block.name, summary: toolSummary(block.name, block.input), edit: editOf(block.name, block.input) }];
    return [];
  });
}

function fromResult(record) {
  const done = { t: "busy", busy: false };
  if (!record.is_error || record.subtype === "error_during_execution") return [done];
  return [done, { t: "error", text: String(record.result ?? "Claude stopped with an error.") }];
}

function fromControl(record) {
  const r = record.request;
  if (r?.subtype !== "can_use_tool") return [];
  const questions = r.tool_name === "AskUserQuestion" ? questionsOf(r.input) : null;
  return [{ t: "ask", id: record.request_id, tool: r.tool_name, summary: toolSummary(r.tool_name, r.input), canAlways: alwaysRules(r).length > 0, questions }];
}

/** The permission rules "Always allow" adds: the CLI's own suggestions, never a mode switch. */
export function alwaysRules(request) {
  const suggestions = Array.isArray(request?.permission_suggestions) ? request.permission_suggestions : [];
  return suggestions.filter((s) => s?.type === "addRules" || s?.type === "addDirectories");
}

function byType(record, texts) {
  switch (record?.type) {
    case "stream_event": return fromDelta(record, texts);
    case "assistant": return fromAssistant(record.message, texts);
    case "user": return toolResults(record.message);
    case "result": return fromResult(record);
    case "control_request": return fromControl(record);
    case "control_response": return [commandsEvent(record)].filter(Boolean);
    case "system": return systemEvents(record);
    default: return [];
  }
}

/** Chat events for one stream-json record from `claude -p`; text deltas grow the assistant row by id. */
export function toEvents(record, texts) {
  if (record?.parent_tool_use_id) return [];
  const meta = metaOf(record);
  return [...byType(record, texts), ...(meta ? [{ t: "meta", ...meta }] : [])];
}
