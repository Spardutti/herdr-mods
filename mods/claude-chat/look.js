/** The chat's warm reading colours, by Herdr theme name, laid over the app's theme. */
export const WARM = Object.freeze({
  background: "#231d18",
  surface: "#1c1713",
  raised: "#30271f",
  hover: "#3a3027",
  border: "#3a3027",
  foreground: "#e2d6c2",
  muted: "#c9bca6",
  dim: "#9a8d7a",
  accent: "#e0a862",
  accent_foreground: "#1c1713",
  working: "#e0a862",
  blocked: "#e8a0a0",
  ansi3: "#b98a52",
});

export const MONO = "JetBrains Mono";
export const PROSE = Object.freeze({ font: "Inter", size: 18, line: 1.5, gap: 6 });

/** The app's theme with the chat's warm colours on top, so names the chat does not set still follow the app. */
export function warmTheme(theme) {
  return { ...theme, ...WARM };
}
