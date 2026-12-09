export const EMPTY = Object.freeze({ rows: [], asks: [], busy: false, error: null, meta: {}, commands: [], live: false, sessions: null, agents: [] });

function upsert(rows, row) {
  const at = rows.findIndex((r) => r.id === row.id);
  if (at < 0) return [...rows, row];
  return rows.map((r, i) => (i === at ? row : r));
}

const updateAgent = (agents, id, change) => agents.map((a) => (a.id === id ? { ...a, ...change } : a));

const APPLY = {
  user: (s, e) => ({ ...s, rows: upsert(s.rows, { kind: "user", id: e.id, text: e.text, images: Number(e.images) || 0, paths: Array.isArray(e.paths) ? e.paths : [] }), error: null, agents: s.agents.filter((a) => a.status === "running") }),
  agent: (s, { t: _t, ...agent }) => ({ ...s, agents: upsert(s.agents, agent) }),
  agent_step: (s, e) => ({ ...s, agents: updateAgent(s.agents, e.id, { step: String(e.step ?? "") }) }),
  agent_done: (s, e) => ({ ...s, agents: updateAgent(s.agents, e.id, { status: String(e.status) }) }),
  assistant: (s, e) => ({ ...s, rows: upsert(s.rows, { kind: "assistant", id: e.id, text: e.text }) }),
  tool: (s, e) => ({ ...s, rows: upsert(s.rows, { kind: "tool", id: e.id, name: e.name, summary: e.summary, edit: e.edit ?? null, result: null }) }),
  tool_result: (s, e) => ({ ...s, rows: s.rows.map((r) => (r.kind === "tool" && r.id === e.id ? { ...r, result: { text: String(e.text ?? ""), error: e.error === true } } : r)) }),
  meta: (s, { t: _t, ...facts }) => ({ ...s, meta: { ...s.meta, ...facts } }),
  ask: (s, e) => ({ ...s, asks: [...s.asks.filter((a) => a.id !== e.id), { id: e.id, tool: e.tool, summary: e.summary, canAlways: e.canAlways === true, questions: Array.isArray(e.questions) ? e.questions : null }] }),
  ask_done: (s, e) => ({ ...s, asks: s.asks.filter((a) => a.id !== e.id) }),
  busy: (s, e) => ({ ...s, busy: e.busy === true, agents: e.busy || s.agents.some((a) => a.status === "running") ? s.agents : [] }),
  error: (s, e) => ({ ...s, error: String(e.text) }),
  replayed: (s) => ({ ...s, live: true }),
  commands: (s, e) => ({ ...s, commands: Array.isArray(e.list) ? e.list : [] }),
  sessions: (s, e) => ({ ...s, sessions: Array.isArray(e.list) ? e.list : [] }),
  reset: (s) => ({ ...EMPTY, commands: s.commands }),
};

/** The chat's state after one helper event: rows in order, open asks, and whether Claude works. */
export function applyEvent(state, event) {
  const apply = APPLY[event?.t];
  return apply ? apply(state, event) : state;
}
