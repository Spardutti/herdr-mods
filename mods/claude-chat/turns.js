/** Rows grouped into turns: your message, the steps Claude took, then its answers. Rows before any message form a turn with no user. */
export function groupTurns(rows) {
  const turns = [];
  for (const row of rows) {
    if (row.kind === "user" || !turns.length) turns.push({ id: row.kind === "user" ? row.id : "start", user: null, steps: [], answers: [] });
    const turn = turns.at(-1);
    if (row.kind === "user") turn.user = row;
    else if (row.kind === "tool") turn.steps.push(row);
    else turn.answers.push(row);
  }
  return turns;
}

export const TURNS_SHOWN = 20;

/** The newest `shown` turns, and how many older ones stay hidden behind "Show earlier". */
export function newestTurns(turns, shown) {
  const hidden = Math.max(0, turns.length - shown);
  return { hidden, turns: turns.slice(hidden) };
}
