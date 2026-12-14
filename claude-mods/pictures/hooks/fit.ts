const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

type Size = { width: number; height: number }
type Room = { columns: number; rows: number }

/** Cells for a picture of `size` pixels inside `room`, a cell twice as tall as wide. */
export function fit({ width, height }: Size, room: Room) {
  const maxRows = Math.min(room.rows, 255)
  let columns = Math.min(room.columns, 255)
  let rows = Math.round((columns * height) / width / 2)
  if (rows > maxRows) {
    rows = maxRows
    columns = Math.round((rows * 2 * width) / height)
  }

  return { columns: clamp(columns, 1, 255), rows: clamp(rows, 1, 255) }
}
