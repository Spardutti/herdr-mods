export type RunState = { isRunning: boolean; exitCode?: number; tail?: string }
export type Runs = Record<string, RunState>
export type CopyResult = 'copied' | 'failed'
export type Copies = Record<string, CopyResult>

declare module 'claude-code' {
  interface PluginState {
    'run-box': { runs: Runs; copies: Copies }
  }
}
