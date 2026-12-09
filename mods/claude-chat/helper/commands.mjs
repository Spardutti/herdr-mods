export const COMMANDS_REQUEST = "commands";

/** The stdin record that asks Claude for its slash commands; it answers before any message is sent. */
export function commandsRecord() {
  return { type: "control_request", request_id: COMMANDS_REQUEST, request: { subtype: "initialize" } };
}

function withoutEnding(description, ending) {
  return ending && description.endsWith(ending) ? description.slice(0, -ending.length) : description;
}

/** The `commands` event for Claude's answer to commandsRecord, or null for any other record. */
export function commandsEvent(record) {
  if (record?.type !== "control_response" || record.response?.request_id !== COMMANDS_REQUEST) return null;
  const commands = record.response.response?.commands;
  const list = (Array.isArray(commands) ? commands : []).filter((c) => typeof c?.name === "string").map((c) => ({
    name: c.name,
    description: withoutEnding(String(c.description ?? ""), c.descriptionEnding),
    hint: String(c.argumentHint ?? ""),
  }));
  return { t: "commands", list };
}
