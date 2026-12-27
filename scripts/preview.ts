// Renders LaTeX with the real CLI and this plugin's drawing code, which the mod tests can't reach:
//   node scripts/preview.ts out.png '\frac{a}{b}' [px per em]
// Without a formula, checks a list of them and prints what fails.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { parseSvg, prepare, SVG_ARGS } from '../hooks/cli.ts'
import { encodePng } from '../hooks/png.ts'
import { rasterize, viewBox } from '../hooks/raster.ts'

function render(tex: string, px: number) {
  const ran = spawnSync('tex-to-image', SVG_ARGS, { input: JSON.stringify({ latex: prepare(tex) }), encoding: 'utf8' })
  if (ran.status !== 0) throw new Error(ran.stderr?.trim() || String(ran.error))
  const svg = parseSvg(ran.stdout), [, , w, h] = viewBox(svg)
  const width = Math.ceil((w / 1000) * px), height = Math.ceil((h / 1000) * px)
  const mask = rasterize(svg, { width, height, pxPerEm: px, dx: 0, dy: 0 })
  if (!mask.some(v => v > 128)) throw new Error('drew nothing')
  return encodePng(mask, width, height, [224, 224, 224])
}

const SAMPLES = [
  String.raw`v = \tfrac{3}{2}\,c\,\frac{\beta_{\rm Earth}}{\sqrt{\beta_{\rm Sun}}}`,
  String.raw`\mathbf{v}_{\rm Sun} = \frac{H_0 f}{4\pi}\int \delta(\mathbf{r})\,\frac{\hat{\mathbf{r}}}{r^2}\,d^3r`,
  String.raw`\begin{align} a &= b \label{x} \\ c &= d \end{align}`,
  String.raw`\begin{equation} E = mc^2 \end{equation}`,
  String.raw`\begin{multline} a \\ b \end{multline}`,
  String.raw`\begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix} \boxed{x} \cancel{y} \underbrace{a+b}_{c}`,
  String.raw`\begin{array}{c|c} a & b \\ \hdashline c & d \end{array}`,
  String.raw`\left\{\begin{matrix} a \\ b \\ c \end{matrix}\right. \xrightarrow{abc} \widehat{xyz} \ce{H2O}`,
]

const [out, tex, px] = process.argv.slice(2)
if (tex) writeFileSync(out, render(tex, Number(px ?? 60)))
else {
  let failed = 0
  for (const sample of SAMPLES) {
    try { console.log('ok  ', render(sample, 43).length, 'bytes', sample) }
    catch (error) { failed++; console.log('FAIL', sample, String(error)) }
  }
  process.exitCode = failed ? 1 : 0
}
