import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { RunState, Runs } from '../types'

const runs = atom({ plugin: 'run-box', key: 'runs' } as const, {} as Runs)

const TAIL_LINES = 8
const TEN_MINUTES = 600_000
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g
const active = new Set<string>()

/** The last few non-empty lines of a command's output, colors stripped. */
export function tailOf(stdout: string, stderr: string): string {
  const lines = `${stdout}\n${stderr}`.replace(ANSI, '').split('\n').filter(l => l.trim() !== '')

  return lines.slice(-TAIL_LINES).join('\n')
}

/** Every run started, keyed by message and line. */
export function readRuns($: EngineInterface) {
  return read($, runs)
}

function setRun($: EngineInterface, id: string, state: RunState) {
  return update($, runs, all => ({ ...all, [id]: state }))
}

/** Runs `command` in a login shell and keeps its state under `id` for the box to draw. */
export async function runCommand($: EngineInterface, id: string, command: string) {
  if (active.has(id)) return
  active.add(id)
  try {
    await setRun($, id, { isRunning: true })
    const done = await $.process.run(['bash', '-lc', command], { timeoutMs: TEN_MINUTES })
    await setRun($, id, { isRunning: false, exitCode: done.exitCode, tail: tailOf(done.stdout, done.stderr) })
  } catch (error) {
    await setRun($, id, { isRunning: false, exitCode: -1, tail: String(error) })
  } finally {
    active.delete(id)
  }
}
