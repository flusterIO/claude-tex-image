// The tex-to-image CLI as this plugin's renderer. Asked for 1000 units per em and
// no padding, its SVG has the units raster.ts works in, and it goes to stdout, so
// equations can be rendered side by side (`convert` writes one shared file).
import type { SvgNode } from './raster'

export const SVG_ARGS = ['svg', '--font-size', '1000', '--padding', '0'] as const

// TeX's default rule thickness in units. The CLI strokes \cancel and \sout with a
// fixed 1.5 units whatever the font size, which would be invisible here.
const RULE = 40

/** Rewrites what the CLI's parser rejects or would number itself. */
export function prepare(tex: string): string {
  return tex
    .replace(/\\label\s*\{[^{}]*\}/g, '')
    .replace(/\\(begin|end)\{(equation|align|gather)\}/g, '\\$1{$2*}') // the plugin numbers equations, not the CLI
    .replace(/\\(begin|end)\{multline\*?\}/g, '\\$1{gather*}') // no multline in RaTeX: its lines, centred
}

const attributesOf = (s: string) => Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]] as const))

/** The CLI's SVG, a flat list of <path>, <rect> and <line>, as raster.ts reads it. Throws on anything else. */
export function parseSvg(text: string): SvgNode {
  const [root, ...rest] = [...text.matchAll(/<(\w+)([^>]*)>/g)]
  if (root?.[1] !== 'svg') throw new Error('not an SVG')
  const children = rest.flatMap(([, kind, raw]): SvgNode[] => {
    const a = attributesOf(raw)
    if (kind === 'line') return lines([[+a.x1, +a.y1], [+a.x2, +a.y2]], a)
    if (kind === 'path' && a.fill === 'none') return lines(polyline(a.d ?? ''), a)
    if (kind === 'path' || kind === 'rect') return [{ kind, attributes: a }]
    throw new Error(`unexpected <${kind}>`)
  })
  return { kind: 'svg', attributes: attributesOf(root[2]), children }
}

type Pt = [number, number]

function polyline(d: string): Pt[] {
  if (/[^ML\d\s,.eE+-]/.test(d) || d.lastIndexOf('M') > 0) throw new Error('unexpected stroke')
  const n = (d.match(/-?[\d.]+(?:e[-+]?\d+)?/gi) ?? []).map(Number)
  return Array.from({ length: n.length >> 1 }, (_, i) => [n[2 * i], n[2 * i + 1]])
}

// A stroke as straight <line>s, cut into its dashes where it has any.
function lines(pts: Pt[], a: Record<string, string>): SvgNode[] {
  const width = String(Math.max(RULE, +(a['stroke-width'] ?? 0)))
  const [on, off] = (a['stroke-dasharray'] ?? '').split(/[\s,]+/).map(Number)
  return pts.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = pts[i]
    const length = Math.hypot(x2 - x1, y2 - y1)
    const at = (s: number): Pt => [x1 + ((x2 - x1) * s) / length, y1 + ((y2 - y1) * s) / length]
    const step = on > 0 && off > 0 ? on + off : length
    const out: SvgNode[] = []
    for (let s = 0; s < length; s += step) {
      const [p, q] = [at(s), at(Math.min(length, s + (step === length ? length : on)))]
      out.push({ kind: 'line', attributes: { x1: `${p[0]}`, y1: `${p[1]}`, x2: `${q[0]}`, y2: `${q[1]}`, 'stroke-width': width } })
    }
    return out
  })
}

/** Prints `rows columns xpixels ypixels` of the terminal the process `argv[0]` runs in, which a plugin's own child has no tty to ask. */
export const CELL_SCRIPT = `
  my $pid = int($ARGV[0]);
  my $tty = qx(ps -o tty= -p $pid);
  $tty =~ s/\\s//g;
  open(my $t, '<', "/dev/$tty") or exit 1;
  my $size = "\\0" x 8;
  ioctl($t, $^O eq 'darwin' ? 0x40087468 : 0x5413, $size) or exit 1; # TIOCGWINSZ
  print join(' ', unpack('S4', $size));
`

/** Cell height ÷ width from CELL_SCRIPT's output; undefined where the terminal reports no pixel size. */
export function aspectOf(out: string): number | undefined {
  const [rows, columns, x, y] = out.trim().split(/\s+/).map(Number)
  const aspect = y / rows / (x / columns)
  return aspect > 1 && aspect < 4 ? aspect : undefined
}
