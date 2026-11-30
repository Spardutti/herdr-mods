import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { closeOverlay, notify, props, theme } from "herdr";
import { edit, lastPick, projects, publish, running, start, tasks } from "./ct.js";
import { parseRunning } from "./timer.js";

/** The right-click pop-up: pick a project, then a task, to start or change the timer. */
export class Picker {
  constructor() {
    this.projects = null;
    this.tasks = null;
    this.project = null;
    this.task = null;
    this.busy = false;
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const [list, now] = await Promise.all([projects(), running()]);
        const pick = now ? { project: now.project, task: now.task } : await lastPick();
        this.projects = list;
        this.task = pick?.task ?? null;
        this.choose(pick?.project ?? list[0]?.id, cx);
      } catch (e) {
        this.error = e.message;
        cx.notify();
      }
    });
  }

  choose(projectId, cx) {
    this.project = projectId;
    this.tasks = null;
    cx.notify();
    if (!projectId) return;
    cx.spawn(async (cx) => {
      const list = await tasks(projectId).catch(() => []);
      if (this.project !== projectId) return;
      this.tasks = list;
      cx.notify();
    });
  }

  apply(taskId, cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    const pick = { project: this.project, task: taskId };
    cx.spawn(async (cx) => {
      const at = Date.now();
      try {
        const out = (await running()) ? await edit(pick) : await start(pick);
        publish(parseRunning(out), at);
        closeOverlay(props().overlay);
      } catch (e) {
        notify({ title: "CrowdTime", body: e.message, level: "error" });
        this.busy = false;
        cx.notify();
      }
    });
  }

  column({ id, items, selected, onPick }) {
    const t = theme();
    const rows = items === null ? [div().px(10).py(8).text_color(t.dim).child("Loading…")]
      : items.map((x) => div().id(`${id}-${x.id}`).px(10).py(8).rounded(6).cursor_pointer().truncate()
        .text_color(t.foreground).when(x.id === selected, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => onPick(x, cx)).child(x.name));
    return v_flex().id(id).flex_1().min_h(0).gap(2).overflow_y_scrollbar().children(rows);
  }

  title(t) {
    if (this.error) return div().text_color(t.blocked).child(this.error);
    const text = this.busy ? "SAVING…" : "CROWDTIME · PICK A PROJECT, THEN A TASK";
    return div().text_size(11).font_bold().text_color(t.dim).child(text);
  }

  render(t) {
    return v_flex().id("crowdtime-pick").size_full().min_h(0).p(14).gap(10).bg(t.popover).text_size(13)
      .child(this.title(t))
      .child(h_flex().h(360).flex_none().gap(10)
        .child(this.column({ id: "ct-projects", items: this.projects, selected: this.project, onPick: (p, cx) => this.choose(p.id, cx) }))
        .child(this.column({ id: "ct-tasks", items: this.tasks, selected: this.task, onPick: (x, cx) => this.apply(x.id, cx) })));
  }
}
