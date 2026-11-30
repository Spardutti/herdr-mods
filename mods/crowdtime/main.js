import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, exec, notify, openOverlay, props, theme } from "herdr";
import { lastPick, publish, running, shownDone, shownEntry, start, stop, todayDone } from "./ct.js";
import { clickAction, clock, secondsSince } from "./timer.js";
import { Picker } from "./picker.js";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const WEB = ["-NoProfile", "-Command", `Start-Process '${CHROME}' -ArgumentList '--profile-directory="Profile 1"','https://app.crowdtime.lat'`];

const openPicker = () => openOverlay({ mod: "crowdtime", props: { part: "pick" }, kind: "popup", width: 560, height: 420 });
const openWeb = () => exec("powershell.exe", WEB).catch(() => null);

async function flip(shown) {
  const action = clickAction(shown, await running());
  if (action === "stop") return stop();
  if (action === "show") return null;
  const pick = await lastPick();
  return pick ? start(pick) : openPicker();
}

async function refresh() {
  const at = Date.now();
  const entry = await running();
  publish(entry, at, await todayDone().catch(() => undefined));
}

/** A floating CrowdTime timer: click starts or stops it, right-click picks the project and task. */
export default class CrowdTime extends View {
  init(_props, cx) {
    if (props()?.part === "pick") this.picker = new Picker();
    if (checking()) return;
    if (this.picker) return this.picker.load(cx);
    cx.spawn(() => refresh().catch(() => null));
    cx.timer.every(1000, (cx) => cx.notify());
  }

  toggle(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await flip(shownEntry());
        await refresh();
      } catch (e) {
        notify({ title: "CrowdTime", body: e.message, level: "error" });
      }
      this.busy = false;
      cx.notify();
    });
  }

  timer(entry, ran, t) {
    const text = this.busy ? "…" : entry ? entry.project_name : "Start timer";
    return h_flex().id("ct-timer").gap(6).items_center().cursor_pointer()
      .on_click((_e, cx) => this.toggle(cx))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openPicker(); })
      .child(div().size(8).rounded(4).bg(entry ? t.working : t.idle))
      .child(div().text_size(12).font_semibold().text_color(t.foreground).child(text))
      .when(Boolean(entry), (el) => el.child(div().w(64).text_size(12).font_semibold().text_color(t.foreground).child(clock(ran))))
      .when(Boolean(entry), (el) => el.child(div().text_size(11).text_color(t.dim).child("Stop")));
  }

  render() {
    const t = theme();
    if (this.picker) return this.picker.render(t);
    const entry = shownEntry();
    const ran = entry ? secondsSince(entry.start_time ?? entry.created_at, Date.now()) : 0;
    return h_flex().id("crowdtime").h(24).px(14).gap(10).items_center()
      .child(this.timer(entry, ran, t))
      .child(div().w(92).text_size(11).text_color(t.dim).child(`today ${clock(shownDone() + ran)}`))
      .child(div().id("ct-web").text_size(11).text_color(t.accent).cursor_pointer().on_click(openWeb).child("Web"));
  }
}
