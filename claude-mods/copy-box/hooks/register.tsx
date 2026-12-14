import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import type { CopyResult, Copies } from '../types'

const copies = atom({ plugin: 'copy-box', key: 'copies' } as const, {} as Copies)

const LABELS: Record<CopyResult | 'idle', string> = { idle: '⧉ Copy', copied: '✓ Copied', failed: '✗ Copy failed' }

async function copy($: EngineInterface, id: string, text: string) {
  const done = await $.ui.copy({ text, surface: 'terminal' }).catch(() => ({ isCopied: false }))
  await update($, copies, all => ({ ...all, [id]: done.isCopied ? 'copied' : 'failed' }))
}

async function boxed($: EngineInterface, e: RenderInput<'CodeBlock'>, drawn: RenderElement) {
  const { Box, Button } = $.ui.resolve(e)
  const result = (await read($, copies))[e.requestId]

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="border-accent" paddingX={1}>
      {drawn}
      <Box alignSelf="flex-start">
        <Button key="copy" label={LABELS[result ?? 'idle']} onPress={() => copy($, e.requestId, e.props.source)} />
      </Box>
    </Box>
  )
}

export const register: Register = on => {
  on('ui.render', { component: 'CodeBlock' }, async ($, e, next) => {
    const drawn = (await next(e)) as RenderElement
    if (!e.props.isClosed || e.props.source.trim() === '') return drawn

    return boxed($, e, drawn)
  })
}
