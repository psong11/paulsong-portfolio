// Bakes the Open Duck Mini v2's published CAD into one small file.
// CAD: github.com/apirrone/Open_Duck_Mini (Apache-2.0), robots/open_duck_mini_v2.
// Usage: node scripts/world/duck.mjs <dir with robot.xml and STLs>
import fs from 'node:fs'
import zlib from 'node:zlib'
import { MeshoptSimplifier as Simp } from 'meshoptimizer'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
await Simp.ready
const dir = process.argv[2]
// Parts nobody can see once the shell is on.
const HIDDEN = /cell|holder$|^bms|usb_c|bno055|board|raspberry|sg90|roll_bearing|power_switch|battery_pack|leg_spacer|head_roll_mount|palonier/
const KEEP = /antenna_holder/
const cache = new Map()
function mesh(name) {
  if (cache.has(name)) return cache.get(name)
  const b = fs.readFileSync(`${dir}/${name}.stl`)
  let g = new STLLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
  g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5)
  const idx = Uint32Array.from(g.index.array), pos = g.attributes.position.array
  // The head is what people look at; a servo case only has to read as a box.
  if (name.startsWith('wj')) {
    g.computeBoundingBox()
    const size = g.boundingBox.getSize(new THREE.Vector3()), mid = g.boundingBox.getCenter(new THREE.Vector3())
    const box = new THREE.BoxGeometry(size.x, size.y, size.z).translate(mid.x, mid.y, mid.z).toNonIndexed()
    box.deleteAttribute('uv')
    cache.set(name, box)
    return box
  }
  const [target, error] = name === 'head' ? [9000, 0.004] : [1500, 0.03]
  let [slim] = Simp.simplify(idx, pos, 3, Math.min(idx.length, target), error, ['Prune'])
  if (slim.length > target * 2) [slim] = Simp.simplify(idx, pos, 3, target, 0.15, ['Prune'])
  g.setIndex([...slim])
  const out = toCreasedNormals(g.toNonIndexed(), 0.6)
  console.log(name, idx.length / 3, '->', slim.length / 3)
  cache.set(name, out)
  return out
}
const nums = (s, d) => (s ? s.trim().split(/\s+/).map(Number) : d)
const quat = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0])
const bodies = [], stack = []
const xml = fs.readFileSync(`${dir}/robot.xml`, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
for (const m of xml.slice(xml.indexOf('<worldbody>')).matchAll(/<(\/?)(body|geom|joint)\b([^>]*?)(\/?)>/g)) {
  const [, close, tag, raw, self] = m
  const at = (k) => raw.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1]
  if (tag === 'body') {
    if (close) { stack.pop(); continue }
    bodies.push({ name: at('name'), parent: stack.length ? stack.at(-1) : -1, pos: nums(at('pos'), [0, 0, 0]), quat: nums(at('quat'), [1, 0, 0, 0]), joint: null, tris: { shell: [], accent: [], dark: [] } })
    if (!self) stack.push(bodies.length - 1)
  } else if (tag === 'joint' && stack.length) bodies[stack.at(-1)].joint = { name: at('name'), axis: nums(at('axis'), [0, 0, 1]), range: nums(at('range'), [0, 0]) }
  else if (tag === 'geom' && at('mesh') && (KEEP.test(at('mesh')) || !HIDDEN.test(at('mesh')))) {
    const [r, g, b] = nums(at('rgba'), [1, 1, 1, 1]), name = at('mesh')
    const kind = r > 0.8 && g < 0.8 ? 'accent' : r > 0.8 ? 'shell' : 'dark'
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...nums(at('pos'), [0, 0, 0])), quat(nums(at('quat'), [1, 0, 0, 0])), new THREE.Vector3(1, 1, 1))
    bodies[stack.at(-1)].tris[kind].push(mesh(name).clone().applyMatrix4(M))
  }
}
// int16 positions (0.02 mm steps) and int8 normals, one block after another.
const pos = [], nor = [], meta = []
for (const b of bodies) {
  const parts = []
  for (const [kind, list] of Object.entries(b.tris)) {
    if (!list.length) continue
    const start = pos.length / 3
    for (const g of list) { for (const v of g.attributes.position.array) pos.push(Math.round(v * 50000)); for (const v of g.attributes.normal.array) nor.push(Math.round(v * 127)) }
    parts.push([kind, start, pos.length / 3 - start])
  }
  meta.push({ name: b.name, parent: b.parent, pos: b.pos, quat: b.quat, joint: b.joint, parts })
}
console.log('triangles', pos.length / 9, 'max', pos.reduce((a, v) => Math.max(a, Math.abs(v)), 0))
fs.writeFileSync('public/world/duck.json', JSON.stringify(meta))
fs.writeFileSync('public/world/duck.bin.gz', zlib.gzipSync(Buffer.concat([Buffer.from(Int16Array.from(pos).buffer), Buffer.from(Int8Array.from(nor).buffer)]), { level: 9 }))
