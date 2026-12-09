const AGENT = "local_agent";

function started(r) {
  if (r.task_type !== AGENT || typeof r.task_id !== "string") return [];
  return [{ t: "agent", id: r.task_id, name: String(r.description ?? "Agent"), kind: String(r.subagent_type ?? ""), status: "running", step: "", at: Date.parse(r.written_at ?? "") || null }];
}

function finished(id, status) {
  return typeof id === "string" && typeof status === "string" && status !== "running" ? [{ t: "agent_done", id, status }] : [];
}

const BY_SUBTYPE = {
  task_started: started,
  task_progress: (r) => (typeof r.task_id === "string" ? [{ t: "agent_step", id: r.task_id, step: String(r.description ?? "") }] : []),
  task_updated: (r) => finished(r.task_id, r.patch?.status),
  task_notification: (r) => finished(r.task_id, r.status),
  status: (r) => (r.status === "requesting" ? [{ t: "busy", busy: true }] : []),
};

/** Chat events for a `system` record: subagents starting, stepping and finishing, and Claude starting a turn on its own. */
export function systemEvents(record) {
  return BY_SUBTYPE[record?.subtype]?.(record) ?? [];
}
