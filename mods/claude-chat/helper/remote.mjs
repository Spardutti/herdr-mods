import { readFileSync } from "node:fs";

/** The stdin record that turns on Remote Control, so the chat shows in the Claude app on your phone. */
export function remoteControlRecord() {
  return { type: "control_request", request_id: "remote_control", request: { subtype: "remote_control", enabled: true } };
}

/** Whether Claude's user settings turn Remote Control on at startup, as they do for terminal sessions. */
export function remoteControlWanted(settingsPath) {
  try {
    return JSON.parse(readFileSync(settingsPath, "utf8")).remoteControlAtStartup === true;
  } catch {
    return false;
  }
}
