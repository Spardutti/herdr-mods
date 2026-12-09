/** The status-line facts a record carries: model, context use, context window, weekly usage. */
export function metaOf(record) {
  if (record?.type === "system" && record.subtype === "init" && record.model) return { model: record.model };
  if (record?.type === "assistant") return contextUse(record.message?.usage);
  if (record?.type === "result") return contextWindow(record.modelUsage);
  if (record?.type === "rate_limit_event") return weekly(record.rate_limit_info?.unifiedWindows?.seven_day);
  return null;
}

function contextUse(usage) {
  if (!usage) return null;
  const tokens = (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
  return tokens ? { ctxTokens: tokens } : null;
}

function contextWindow(modelUsage) {
  const windows = Object.values(modelUsage ?? {}).map((m) => m?.contextWindow).filter(Number.isFinite);
  return windows.length ? { ctxWindow: Math.max(...windows) } : null;
}

function weekly(window) {
  if (!Number.isFinite(window?.utilization)) return null;
  return { week: window.utilization, weekResets: Number.isFinite(window.resetsAt) ? window.resetsAt : null };
}
