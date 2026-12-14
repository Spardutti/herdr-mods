export type CopyResult = 'copied' | 'failed'
export type Copies = Record<string, CopyResult>

declare module 'claude-code' {
  interface PluginState {
    'copy-box': { copies: Copies }
  }
}
