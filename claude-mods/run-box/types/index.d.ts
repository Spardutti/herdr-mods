export type RunState = { isRunning: boolean; exitCode?: number; tail?: string }
export type Runs = Record<string, RunState>

declare module 'claude-code' {
  interface PluginState {
    'run-box': { runs: Runs }
  }
}
