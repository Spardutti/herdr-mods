import { expect, test } from 'claude-code/testing'

const BLOCK = {
  plugin: 'copy-box',
  surface: 'terminal',
  component: 'CodeBlock',
  requestId: 'block-1',
} as const

test('pressing Copy puts the block source on the clipboard', async ($, on) => {
  const copied: string[] = []
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })
  const ui = await $.ui.mount({ ...BLOCK, props: { language: '', source: 'In repo X, do Y.', isClosed: true } })

  await ui.press({ key: 'copy' })

  expect(copied).toEqual(['In repo X, do Y.'])
  expect((await ui.find({ type: 'Button' }))?.text).toBe('✓ Copied')
  await ui.unmount()
})

test('a copy the terminal refuses shows Copy failed on the button', async ($, on) => {
  on('ui.copy', () => ({ value: { isCopied: false, reason: 'no-clipboard' } }))
  const ui = await $.ui.mount({ ...BLOCK, props: { language: '', source: 'echo hi', isClosed: true } })

  await ui.press({ key: 'copy' })

  expect((await ui.find({ type: 'Button' }))?.text).toBe('✗ Copy failed')
  await ui.unmount()
})

test('a block not copied yet shows Copy', async $ => {
  const ui = await $.ui.mount({ ...BLOCK, props: { language: '', source: 'echo hi', isClosed: true } })

  expect((await ui.find({ type: 'Button' }))?.text).toBe('⧉ Copy')
  await ui.unmount()
})

test('a block still streaming gets no Copy button', async $ => {
  const ui = await $.ui.mount({ ...BLOCK, props: { language: 'ts', source: 'const a = 1', isClosed: false } })

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('a closed but empty block gets no Copy button', async $ => {
  const ui = await $.ui.mount({ ...BLOCK, props: { language: '', source: '  \n', isClosed: true } })

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('a copy that throws shows Copy failed on the button', async ($, on) => {
  on('ui.copy', () => {
    throw new Error('clipboard gone')
  })
  const ui = await $.ui.mount({ ...BLOCK, props: { language: '', source: 'echo hi', isClosed: true } })

  await ui.press({ key: 'copy' })

  expect((await ui.find({ type: 'Button' }))?.text).toBe('✗ Copy failed')
  await ui.unmount()
})
