import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { checking, closeOverlay, exec, knownAgents, props, spaces, theme } from "herdr";
import { MAX_ROWS, listHeight, matchProjects, parseRepos, withCreateRow } from "./projects.js";
import { createProject, openAgent, openTerminal, openWorktree } from "./open.js";

const FIND = ["-c", "find ~/projects -maxdepth 4 -name .git -type d -prune 2>/dev/null"];

/** Type to find a repo; Enter starts Claude there, Ctrl+Enter opens a terminal, Shift+Enter a new worktree with Claude. */
export default class ProjectSearch extends View {
  init(_props, cx) {
    this.repos = null;
    this.at = 0;
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Type a project name…" });
    this.input.on("change", (_e, cx) => { this.at = 0; cx.notify(); });
    this.input.on("submit", (e) => (e?.shift ? this.worktree(this.matches()[this.at]) : this.go(this.matches()[this.at], !e?.secondary)));
    this.input.focus();
    if (checking()) return;
    cx.spawn(async (cx) => {
      const r = await exec("sh", FIND, { on: "wsl" }).catch(() => null);
      this.repos = r ? parseRepos(r.stdout) : [];
      this.failed = !r;
      cx.notify();
    });
    cx.spawn(async () => {
      const list = await knownAgents({ on: "wsl" }).catch(() => []);
      this.claude = list.find((a) => a.key === "claude" && a.installed)?.run;
    });
  }

  matches() {
    const query = this.input.value();
    const found = matchProjects(this.repos ?? [], query).slice(0, MAX_ROWS);
    return this.repos && !this.failed ? withCreateRow(found, this.repos, query) : found;
  }

  go(project, agent) {
    if (!project) return;
    const claude = agent ? this.claude ?? ["claude"] : null;
    closeOverlay(props().overlay);
    if (project.create) createProject(project.name, claude);
    else if (agent) openAgent(project, spaces(), claude);
    else openTerminal(project, spaces());
  }

  worktree(project) {
    if (!project || project.create) return;
    closeOverlay(props().overlay);
    openWorktree(project, this.claude ?? ["claude"]);
  }

  row(p, i, t) {
    const on = i === this.at;
    if (p.create) return this.createRow(p, on, t);
    return h_flex().id(`repo-${p.path}`).h(44).px(10).gap(10).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover)).on_click(() => this.go(p, true))
      .child(div().flex_1().min_w(0).child(div().text_color(t.foreground).truncate().child(p.name))
        .child(div().text_size(11).text_color(t.dim).truncate().child(p.path)))
      .when(on, (el) => el.child(div().text_size(11).text_color(t.dim).child("Enter Claude · Ctrl+Enter terminal · Shift+Enter worktree")));
  }

  createRow(p, on, t) {
    return h_flex().id("create-project").h(44).px(10).gap(10).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover)).on_click(() => this.go(p, true))
      .child(div().flex_1().min_w(0).child(div().text_color(t.accent).truncate().child(`Create ${p.name}`))
        .child(div().text_size(11).text_color(t.dim).truncate().child(`~/projects/${p.name} · git init, branch main`)))
      .when(on, (el) => el.child(div().text_size(11).text_color(t.dim).child("Enter Claude · Ctrl+Enter terminal")));
  }

  status(t, list) {
    if (this.repos === null) return div().px(10).py(8).text_color(t.dim).child("Finding projects in ~/projects…");
    if (this.failed) return div().px(10).py(8).text_color(t.blocked).child("Could not read ~/projects on wsl.");
    if (!list.length) return div().px(10).py(8).text_color(t.dim).child("No project matches.");
    return null;
  }

  render() {
    const t = theme(), list = this.matches();
    this.at = Math.min(this.at, Math.max(list.length - 1, 0));
    return v_flex().id("project-search").track_focus(this.handle).w_full().min_h(0).p(14).gap(10).bg(t.popover).text_size(13)
      .on_key_down((e, cx) => {
        if (e.key === "escape") return closeOverlay(props().overlay);
        if (e.key === "down") this.at = Math.max(0, Math.min(this.at + 1, list.length - 1));
        else if (e.key === "up") this.at = Math.max(this.at - 1, 0);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_color(t.foreground)))
      .child(v_flex().id("repo-list").h(listHeight(list.length)).flex_none().gap(2).overflow_y_scrollbar().children([this.status(t, list)].filter(Boolean)).children(list.map((p, i) => this.row(p, i, t))));
  }
}
