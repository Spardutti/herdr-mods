import type { EngineInterface } from 'claude-code'

type Engine = EngineInterface

export type Pic = { png: string; width: number; height: number; bytes: number }

// $1 the picture, $2 its longest side in pixels; shrinks again until under the 2 MiB an Image takes.
const SHRINK = String.raw`p=$1; case $p in '~/'*) p=$HOME/$(printf %s "$p" | cut -c3-);; /*) ;; *) p=./$p;; esac
[ -f "$p" ] || exit 3
out=$(mktemp --suffix=.png) || exit 1
for s in "$2" $(($2*3/4)) $(($2/2)) $(($2/4)); do
  convert "$p[0]" -auto-orient -resize "$s"x"$s>" "png:$out" || { rm -f "$out"; exit 1; }
  [ "$(stat -c%s "$out")" -lt 1800000 ] && break
done
identify -format '%w %h\n' "$out"; base64 -w0 "$out"; rm -f "$out"`

const SAVE = String.raw`d=$HOME/.cache/claude-pictures; mkdir -p "$d" && base64 -d > "$d/$1" && printf %s "$d/$1"`

const cache = new Map<string, Promise<Pic | null>>()

async function shrink($: Engine, path: string, side: number): Promise<Pic | null> {
  const r = await $.process.run(['sh', '-c', SHRINK, 'sh', path, String(side)], { timeoutMs: 20_000 })
  if (r.exitCode !== 0) return null
  const cut = r.stdout.indexOf('\n')
  const [width = 0, height = 0] = r.stdout.slice(0, cut).split(' ').map(Number)
  if (!width || !height) return null
  const png = r.stdout.slice(cut + 1).trim()

  return { png, width, height, bytes: Math.floor((png.length * 3) / 4) }
}

/** The picture at `path` as a PNG at most `side` pixels a side, or null when it is not a readable picture. */
export async function load($: Engine, path: string, side: number): Promise<Pic | null> {
  if (path.startsWith('~')) return shrink($, path, side).catch(() => null)
  const stat = await $.fs.stat(path).catch(() => undefined)
  if (stat?.kind !== 'file') return null
  const key = `${path}|${side}|${stat.mtimeMs}|${stat.size}`
  const pending = cache.get(key) ?? shrink($, path, side).catch(() => null)
  cache.set(key, pending)
  const pic = await pending
  if (!pic) cache.delete(key)

  return pic
}

/** Saves a pasted image's base64 bytes and answers its path, or null. */
export async function savePasted($: Engine, base64: string, mediaType: string): Promise<string | null> {
  const name = `${crypto.randomUUID()}.${mediaType.split('/')[1] ?? 'png'}`
  const r = await $.process.run(['sh', '-c', SAVE, 'sh', name], { stdin: base64, timeoutMs: 20_000 })

  return r.exitCode === 0 ? r.stdout : null
}
