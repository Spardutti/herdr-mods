// The Agent SDK's limits: 1-4 questions, 2-4 options each.
const MAX_QUESTIONS = 4;
const MAX_OPTIONS = 4;
const MAX_ANSWER = 2000;

const option = (o) => ({ label: String(o?.label ?? ""), description: String(o?.description ?? "") });

function question(q) {
  const options = (Array.isArray(q?.options) ? q.options : []).slice(0, MAX_OPTIONS).map(option);
  return { question: String(q?.question ?? ""), header: String(q?.header ?? ""), multiSelect: q?.multiSelect === true, options };
}

/** The questions of an AskUserQuestion call, as the chat shows them; null when it holds none. */
export function questionsOf(input) {
  const list = (Array.isArray(input?.questions) ? input.questions : []).slice(0, MAX_QUESTIONS).map(question);
  return list.length && list.every((q) => q.question && q.options.length) ? list : null;
}

/** The request with your answers added, keeping only answers to questions it asked. */
export function withAnswers(request, answers) {
  const asked = new Set((request?.input?.questions ?? []).map((q) => q?.question));
  const kept = Object.entries(answers ?? {}).filter(([q, a]) => asked.has(q) && typeof a === "string" && a.length <= MAX_ANSWER);
  return { ...request, input: { ...request?.input, answers: Object.fromEntries(kept) } };
}

/** Answers a permission card, or a question card when the message carries answers, then closes it. */
export function answerAsk(msg, chat) {
  const request = chat.asks.get(msg.id);
  const answered = msg.answers ? withAnswers(request, msg.answers) : request;
  chat.claude().answer(msg.id, msg.choice ?? (msg.allow === true ? "allow" : "deny"), answered);
  chat.asks.delete(msg.id);
  chat.emit({ t: "ask_done", id: msg.id });
}
