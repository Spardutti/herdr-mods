import { expect, test } from 'claude-code/testing'

import { tailOf } from './runner'

test('tailOf keeps the last 8 non-empty lines, stdout before stderr', () => {
  const stdout = Array.from({ length: 9 }, (_, i) => `out ${i + 1}`).join('\n')
  expect(tailOf(stdout, '\nwarn 1\n')).toBe(['out 3', 'out 4', 'out 5', 'out 6', 'out 7', 'out 8', 'out 9', 'warn 1'].join('\n'))
})

test('tailOf strips terminal color codes', () => {
  expect(tailOf('\x1b[32mSuccessfully logged in\x1b[0m', '')).toBe('Successfully logged in')
})

test('tailOf keeps all 8 lines when the output is exactly 8 lines', () => {
  const stdout = Array.from({ length: 8 }, (_, i) => `out ${i + 1}`).join('\n')
  expect(tailOf(stdout, '')).toBe(stdout)
})
