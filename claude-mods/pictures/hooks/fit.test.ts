import { expect, test } from 'claude-code/testing'

import { fit } from './fit'

test('fit gives a wide 800x400 picture the full 40 columns and 10 rows', async () => {
  expect(fit({ width: 800, height: 400 }, { columns: 40, rows: 14 })).toEqual({ columns: 40, rows: 10 })
})

test('fit caps a tall 400x1600 picture at 14 rows and narrows it to 7 columns', async () => {
  expect(fit({ width: 400, height: 1600 }, { columns: 40, rows: 14 })).toEqual({ columns: 7, rows: 14 })
})

test('fit keeps a 4000x100 banner in shape when it caps the columns at 255', async () => {
  expect(fit({ width: 4000, height: 100 }, { columns: 900, rows: 300 })).toEqual({ columns: 255, rows: 3 })
})
