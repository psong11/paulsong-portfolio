// Trims Odorless's Bentonville to what one view of the city needs.
// Usage: node scripts/world/city.mjs <odorless repo>
import fs from 'node:fs'
import zlib from 'node:zlib'
const src = `${process.argv[2]}/public/city`
const meta = JSON.parse(fs.readFileSync(`${src}/city.json`)), net = JSON.parse(fs.readFileSync(`${src}/network.json`)), cuts = JSON.parse(fs.readFileSync(`${src}/cuts.json`)).lost
const i16 = (f) => { const b = fs.readFileSync(`${src}/${f}`); return new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2) }
const B = i16('buildings.bin'), S = i16('streets.bin'), { bias } = meta
const near = (x, z) => Math.hypot(x - meta.places.square.at[0], z - meta.places.square.at[1]) < 5600
const buildings = []
let kept = 0
for (let i = 0; i < B.length;) {
  const n = B[i++], h = B[i++]
  const ring = []; let area = 0
  for (let k = 0; k < n; k++) ring.push([Math.round(B[i++] / 4 + bias.x), Math.round(B[i++] / 4 + bias.z)])
  for (let k = 0; k < n; k++) { const a = ring[k], b = ring[(k + 1) % n]; area += a[0] * b[1] - b[0] * a[1] }
  if (Math.abs(area) / 2 < 90 || !near(...ring[0])) continue // sheds, and anything past the frame
  // Drop near-collinear corners; nobody can see a 1 m jog from here.
  const r = ring.filter((p, k) => { const a = ring[(k + n - 1) % n], b = ring[(k + 1) % n]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > 1.6 })
  if (r.length < 3) continue
  kept++
  buildings.push(r.length, h, ...r.flat())
}
const out = { places: meta.places, gates: net.gates.map((g) => ({ name: g.name, at: [Math.round(net.nodes[g.node].x), Math.round(net.nodes[g.node].z)] })), water: meta.areas.filter((a) => a.k === 'water').map((a) => a.r[0]), wood: meta.areas.filter((a) => a.k !== 'water').map((a) => a.r[0]), creeks: meta.creeks, pipes: net.pipes.map((p, e) => ({ s: p.street, in: p.nominal, lost: cuts[e], p: p.path.map(Math.round) })) }
fs.writeFileSync('public/world/city.json', JSON.stringify(out, (k, v) => (['water', 'wood', 'creeks'].includes(k) ? v.filter((r) => near(r[0], r[1])) : v)))
const streets = []
for (let i = 0; i < S.length;) {
  const n = S[i++], half = S[i++], p = []
  for (let k = 0; k < n; k++) p.push(Math.round(S[i++] / 4 + bias.x), Math.round(S[i++] / 4 + bias.z))
  if (near(p[0], p[1])) streets.push(n, half, ...p)
}
const save = (f, a) => fs.writeFileSync(`public/world/${f}.bin.gz`, zlib.gzipSync(Buffer.from(Int16Array.from(a).buffer), { level: 9 }))
save('buildings', buildings)
save('streets', streets)
console.log('buildings', kept, 'streets', streets.length)
