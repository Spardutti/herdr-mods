import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { MONO } from "./rows.js";
import { elapsed } from "./activity.js";

const MAX_ROWS = 6;

function mark(agent, t) {
  if (agent.status === "running") return div().flex_none().size(8).rounded(4).bg(t.working).loop("opacity", { from: 0.3, to: 1, period: 2400 });
  const ok = agent.status === "completed";
  return div().flex_none().w(8).text_size(12).text_color(ok ? t.dim : t.blocked).child(ok ? "✓" : "✕");
}

function row(agent, { now, t }) {
  const running = agent.status === "running";
  return h_flex().id(`agent-${agent.id}`).w_full().gap(10).items_center().font_family(MONO).text_size(13)
    .child(mark(agent, t))
    .child(div().flex_none().max_w(260).truncate().text_color(running ? t.foreground : t.dim).child(agent.name))
    .when(Boolean(agent.kind), (el) => el.child(div().flex_none().text_size(12).text_color(t.dim).child(agent.kind)))
    .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(running ? agent.step : agent.status))
    .when(Boolean(agent.at) && running, (el) => el.child(div().flex_none().text_size(12).text_color(t.dim).child(elapsed(agent.at, now))));
}

/** The subagents Claude started: running ones with what they do now, finished ones until your next message. */
export function agentsBox({ agents, now }, t) {
  const running = agents.filter((a) => a.status === "running").length;
  return v_flex().id("agents").w_full().gap(6).px(14).py(10).rounded(10).border_1().border_color(t.border).bg(t.surface)
    .child(div().font_family(MONO).text_size(12).text_color(t.dim).child(running ? `Agents · ${running} running` : "Agents · done"))
    .children(agents.slice(0, MAX_ROWS).map((agent) => row(agent, { now, t })))
    .when(agents.length > MAX_ROWS, (el) => el.child(div().font_family(MONO).text_size(12).text_color(t.dim).child(`+${agents.length - MAX_ROWS} more`)));
}
