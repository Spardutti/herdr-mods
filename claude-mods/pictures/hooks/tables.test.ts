import { expect, test } from 'claude-code/testing'

import { splitTables } from './tables'

test('splitTables cuts a table out from the text around it', async () => {
  const text = 'Intro\n\n| A | B |\n|---|--:|\n| **x** | `1` |\n| y | 2 |\n\nAfter'
  expect(splitTables(text)).toEqual([
    { kind: 'md', text: 'Intro\n' },
    { kind: 'table', header: ['A', 'B'], align: ['left', 'right'], rows: [['x', '1'], ['y', '2']] },
    { kind: 'md', text: '\nAfter' },
  ])
})

test('splitTables pads a short row with empty cells', async () => {
  const [table] = splitTables('| A | B | C |\n|:-:|---|---|\n| a |')
  expect(table).toEqual({ kind: 'table', header: ['A', 'B', 'C'], align: ['center', 'left', 'left'], rows: [['a', '', '']] })
})

test('splitTables keeps an escaped pipe inside its cell', async () => {
  const [table] = splitTables('| A | B |\n|---|---|\n| a \\| b | c |')
  expect(table).toEqual({ kind: 'table', header: ['A', 'B'], align: ['left', 'left'], rows: [['a | b', 'c']] })
})

test('splitTables leaves a table inside a code fence as plain text', async () => {
  const text = '```\n| A | B |\n|---|---|\n```'
  expect(splitTables(text)).toEqual([{ kind: 'md', text }])
})

test('splitTables gives text with no table back as one plain run', async () => {
  expect(splitTables('just | a pipe')).toEqual([{ kind: 'md', text: 'just | a pipe' }])
})

test('splitTables leaves a line with a pipe above a horizontal rule as plain text', async () => {
  const text = 'Run `a | b` first\n---\nThen'
  expect(splitTables(text)).toEqual([{ kind: 'md', text }])
})
