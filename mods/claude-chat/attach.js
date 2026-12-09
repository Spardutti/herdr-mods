import { exec } from "herdr";
import { withImages } from "./images.js";

// Windows PowerShell runs single-threaded (STA) by default, which the clipboard needs. Exit 3: no image.
const SAVE_CLIPBOARD = [
  "$d = Join-Path $env:TEMP 'claude-chat'; New-Item -ItemType Directory -Force $d | Out-Null",
  "Add-Type -AssemblyName System.Windows.Forms, System.Drawing",
  "$i = [Windows.Forms.Clipboard]::GetImage(); if (-not $i) { exit 3 }",
  "$p = Join-Path $d ('paste-' + [DateTime]::Now.ToString('yyyyMMdd-HHmmss-fff') + '.png')",
  "$i.Save($p, [Drawing.Imaging.ImageFormat]::Png); Write-Output $p",
].join("; ");

/** Adds image files to the message being written. */
export function addImages(chat, paths, cx) {
  chat.images = withImages(chat.images, paths);
  cx.notify();
}

export function removeImage(chat, path, cx) {
  chat.images = chat.images.filter((p) => p !== path);
  cx.notify();
}

/** Saves the clipboard's image to a Windows temp file and attaches it. */
export async function pasteImage(chat, cx) {
  const r = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", SAVE_CLIPBOARD]).catch(() => null);
  const path = r?.code === 0 ? r.stdout.trim() : "";
  if (path) addImages(chat, [path], cx);
}
