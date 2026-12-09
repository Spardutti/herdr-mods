import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, exec, notify, openOverlay, props, theme } from "herdr";
import { lastPick, publish, running, shownEntry, start, stop } from "./ct.js";
import { buttonAction, clock, secondsSince } from "./timer.js";
import { Picker } from "./picker.js";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const WEB = ["-NoProfile", "-Command", `Start-Process '${CHROME}' -ArgumentList '--profile-directory="Profile 1"','https://app.crowdtime.lat'`];

const openPicker = () => openOverlay({ mod: "crowdtime", props: { part: "pick" }, kind: "popup", width: 560, height: 420 });
const openWeb = () => exec("powershell.exe", WEB).catch(() => null);

async function act(want, shown) {
  const action = buttonAction(want, shown, await running());
  if (action === "stop") return stop();
  if (action === "show") return null;
  const pick = await lastPick();
  return pick ? start(pick) : openPicker();
}

async function refresh() {
  const at = Date.now();
  const entry = await running();
  publish(entry, at);
}

/** The CrowdTime timer box: Start, Stop and Web buttons; right-click picks the project and task. */
export default class CrowdTime extends View {
  init(_props, cx) {
    if (props()?.part === "pick") this.picker = new Picker();
    if (checking()) return;
    if (this.picker) return this.picker.load(cx);
    cx.spawn(() => refresh().catch(() => null));
    cx.timer.every(1000, (cx) => cx.notify());
  }

  press(want, cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await act(want, shownEntry());
        await refresh();
      } catch (e) {
        notify({ title: "CrowdTime", body: e.message, level: "error" });
      }
      this.busy = false;
      cx.notify();
    });
  }

  button(id, label, onClick) {
    const t = theme();
    return div().id(id).px(10).py(3).rounded(6).border_1().border_color(t.border).text_size(11).text_color(t.foreground)
      .cursor_pointer().hover((s) => s.opacity(0.85)).on_click(onClick).child(label);
  }

  render() {
    const t = theme();
    if (this.picker) return this.picker.render(t);
    const entry = shownEntry();
    const ran = entry ? secondsSince(entry.start_time ?? entry.created_at, Date.now()) : 0;
    const name = this.busy ? "…" : entry ? entry.project_name : "No timer";
    return v_flex().id("crowdtime").size_full().bg(t.chrome).px(16).py(14).gap(14)
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openPicker(); })
      .child(div().text_size(11).font_bold().text_color(t.dim).child("CROWDTIME"))
      .child(h_flex().gap(8).items_center()
        .child(div().size(8).rounded(4).bg(entry ? t.working : t.idle))
        .child(div().flex_1().text_size(12).font_semibold().text_color(t.foreground).child(name))
        .child(div().text_size(12).font_semibold().text_color(t.foreground).child(clock(ran))))
      .child(h_flex().gap(6)
        .child(this.button("ct-start", "Start", (_e, cx) => this.press("start", cx)))
        .child(this.button("ct-stop", "Stop", (_e, cx) => this.press("stop", cx)))
        .child(this.button("ct-web", "Web", openWeb)));
  }
}
