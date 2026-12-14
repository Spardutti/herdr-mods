export type PastedPictures = Record<string, string[]>

declare module 'claude-code' {
  interface PluginState {
    pictures: { viewing: string | null; pasted: PastedPictures }
  }
}
