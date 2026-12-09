import { exec } from "herdr";
import { linkTarget } from "./links.js";

const WINDOWS_PATH = /^[A-Za-z]:\\/;

async function windowsPath(path, machine) {
  if (WINDOWS_PATH.test(path) || !machine) return path;
  const r = await exec("wslpath", ["-w", path], { on: machine }).catch(() => null);
  return r?.code === 0 ? r.stdout.trim() : null;
}

/** Opens a clicked link: a web page in the browser, a file in its Windows app, a folder in Explorer. */
export function openLink(url, where, cx) {
  const target = linkTarget(url);
  if (target.kind === "web") return cx.open_url(target.url);
  if (target.kind !== "path") return;
  cx.spawn(async () => {
    const path = await windowsPath(target.path, where.machine);
    if (path) await exec("explorer.exe", [path]).catch(() => null);
  });
}
