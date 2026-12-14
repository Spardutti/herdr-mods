import { expect, test } from 'claude-code/testing'

const REPLY = {
  plugin: 'run-box',
  component: 'AssistantMessage',
  requestId: 'reply-1',
  props: { text: 'Log in first:\n\n! echo hi', isFirstOfReply: true },
} as const

test('a reply drawn outside the terminal gets no Run button', async $ => {
  const ui = await $.ui.mount({ ...REPLY, surface: 'desktop' })

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('pressing Run twice at once runs the command once', async ($, on) => {
  const ran: string[] = []
  on('process.run', async (_, e) => {
    ran.push(e.argv.join(' '))
    await new Promise(resolve => setTimeout(resolve, 20))

    return { value: { exitCode: 0, stdout: 'hi', stderr: '' } }
  })
  const ui = await $.ui.mount({ ...REPLY, surface: 'terminal' })

  await Promise.all([ui.press({ key: 'reply-1:0' }), ui.press({ key: 'reply-1:0' })])

  expect(ran).toEqual(['bash -lc echo hi'])
  await ui.unmount()
})

test('pressing Copy puts the command on the clipboard', async ($, on) => {
  const copied: string[] = []
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })
  const ui = await $.ui.mount({ ...REPLY, surface: 'terminal' })

  await ui.press({ key: 'reply-1:0:copy' })

  expect(copied).toEqual(['echo hi'])
  expect((await ui.find({ key: 'reply-1:0:copy' }))?.text).toBe('✓ Copied')
  await ui.unmount()
})
