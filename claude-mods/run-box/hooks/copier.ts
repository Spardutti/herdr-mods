import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CopyResult, Copies } from '../types'

const copies = atom({ plugin: 'run-box', key: 'copies' } as const, {} as Copies)

const LABELS: Record<CopyResult | 'idle', string> = { idle: '⧉ Copy', copied: '✓ Copied', failed: '✗ Copy failed' }

/** The Copy button's label for the command under `id`. */
export async function copyLabel($: EngineInterface, id: string) {
  return LABELS[(await read($, copies))[id] ?? 'idle']
}

/** Puts `command` on the clipboard and keeps the result under `id`. */
export async function copyCommand($: EngineInterface, id: string, command: string) {
  const done = await $.ui.copy({ text: command, surface: 'terminal' }).catch(() => ({ isCopied: false }))
  await update($, copies, all => ({ ...all, [id]: done.isCopied ? 'copied' : 'failed' }))
}
