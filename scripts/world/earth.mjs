// Bakes the globe: coast distance and relief as greyscale images, Relievo's habitat
// colors into another, and the American state lines and rivers into a small binary.
// Usage: node scripts/world/earth.mjs <source dir> <relievo repo>
import fs from 'node:fs'
import zlib from 'node:zlib'
import sharp from 'sharp'
import { feature } from 'topojson-client'
import { geoEquirectangular, geoPath } from 'd3-geo'

const [src, relievo] = process.argv.slice(2)
const W = 4096, H = 2048
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json'))
const land = feature(topo, topo.objects.land)
const lakes = JSON.parse(fs.readFileSync(`${src}/ne_50m_lakes.json`))
lakes.features = lakes.features.filter((f) => f.properties.scalerank <= 0) // the great ones only
const path = geoPath(geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1))
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/><path d="${path(land)}" fill="#fff"/><path d="${path(lakes)}" fill="#000"/></svg>`
const mask = await sharp(Buffer.from(svg), { limitInputPixels: false }).greyscale().raw().toBuffer()

// Exact squared distance transform (Felzenszwalb), wrapped east-west.
function edt(inside) {
  const INF = 1e12, f = new Float64Array(W * H)
  for (let i = 0; i < f.length; i++) f[i] = inside(mask[i]) ? 0 : INF
  const pass = (n, get, set) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1)
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF
    for (let q = 1; q < n; q++) {
      let s
      do { const r = v[k]; s = (get(q) + q * q - get(r) - r * r) / (2 * q - 2 * r) } while (s <= z[k] && --k > -1)
      k++; v[k] = q; z[k] = s; z[k + 1] = INF
    }
    const out = new Float64Array(n)
    for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; out[q] = (q - v[j]) ** 2 + get(v[j]) }
    for (let q = 0; q < n; q++) set(q, out[q])
  }
  for (let x = 0; x < W; x++) pass(H, (y) => f[y * W + x], (y, d) => { f[y * W + x] = d })
  const pad = 128, N = W + 2 * pad
  for (let y = 0; y < H; y++) {
    const row = Float64Array.from({ length: N }, (_, i) => f[y * W + ((i - pad + W) % W)])
    pass(N, (i) => row[i], (i, d) => { if (i >= pad && i < W + pad) f[y * W + i - pad] = d })
  }
  return f
}
const toLand = edt((m) => m > 127), toSea = edt((m) => m <= 127)

const relief = await sharp(`${src}/relief/GRAY_50M_SR.tif`, { limitInputPixels: false }).greyscale().resize(W, H, { kernel: 'lanczos3' }).raw().toBuffer()
// Two greyscale images, side by side in spirit but not in one file: color compression would smear the coast.
const coast = Buffer.alloc(W * H)
for (let i = 0; i < W * H; i++) coast[i] = Math.max(0, Math.min(255, 128 + (Math.sqrt(toLand[i]) - Math.sqrt(toSea[i])) * 2.5)) // + at sea, - on land, in texels
const grey = (buf) => sharp(buf, { raw: { width: W, height: H, channels: 1 } })
await grey(coast).webp({ quality: 88 }).toFile('public/world/coast.webp')
await grey(relief).resize(2048).blur(0.7).webp({ quality: 74 }).toFile('public/world/relief.webp')

// Relievo's natural habitats (RESOLVE Ecoregions 2017, CC BY 4.0), its own palette.
const COLORS = ['#d5dbe0', '#14603f', '#8f9a3c', '#4f8f78', '#5fa052', '#2f7f86', '#54749a', '#e0a83c', '#dcd07c', '#62b9c4', '#b08cc0', '#a9bccb', '#cf5f4a', '#efcfa6', '#b83f7c'].map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)))
const biome = zlib.gunzipSync(fs.readFileSync(`${relievo}/public/data/biome.bin.gz`))
const bw = 4320, bh = 1728, tint = Buffer.alloc(bw * 2160 * 3, 255)
for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) {
  const col = COLORS[biome[r * bw + c]]
  if (col) for (let k = 0; k < 3; k++) tint[3 * ((r + 72) * bw + c) + k] = col[k]
}
await sharp(tint, { raw: { width: bw, height: 2160, channels: 3 } }).resize(2048, 1024, { kernel: 'cubic' }).blur(0.9).webp({ quality: 80 }).toFile('public/world/habitat.webp')

// Lines the camera falls through on the way down.
const out = [], keep = ([x, y]) => x > -128 && x < -64 && y > 23 && y < 52
const take = (file, kind, min, ok = () => true) => {
  for (const f of JSON.parse(fs.readFileSync(`${src}/${file}.json`)).features) {
    if (!f.geometry || !ok(f.properties)) continue
    for (const line of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) {
      const pts = []
      for (const p of line) if (keep(p) && (!pts.length || Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) > min)) pts.push(p)
      if (pts.length > 2) out.push([kind, pts])
    }
  }
}
take('ne_50m_admin_1_states_provinces_lines', 0, 0.12)
take('ne_50m_rivers_lake_centerlines', 1, 0.1)
const n = out.reduce((a, [, p]) => a + 2 + 2 * p.length, 0), bin = new Int16Array(n)
let i = 0
for (const [kind, pts] of out) { bin[i++] = kind; bin[i++] = pts.length; for (const [x, y] of pts) { bin[i++] = Math.round(x * 200); bin[i++] = Math.round(y * 200) } }
fs.writeFileSync('public/world/lines.bin', Buffer.from(bin.buffer))
