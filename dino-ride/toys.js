// Toy parts use a common material. Bake rigid pieces together, retaining joints for animation.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
const ballGeo = new T.SphereGeometry(1, 24, 16)
const beadGeo = new T.SphereGeometry(1, 10, 7)
const midGeo = new T.SphereGeometry(1, 16, 12)
const ringGeo = new Map()
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const { sin, cos, PI } = Math
export const TAU = PI * 2
export const clamp = (x) => Math.min(1, Math.max(0, x))
export function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function part(p, geo, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, paint)
  m.userData.tint = c
  m.position.set(x, y, z)
  p.add(m)
  return m
}
export function oval(p, c, x, y, z, w, h = w, d = w) {
  const m = part(
    p,
    Math.max(w, h, d) < 0.118 ? beadGeo : Math.max(w, h, d) < 0.386 ? midGeo : ballGeo,
    c,
    x,
    y,
    z,
  )
  m.scale.set(w, h, d)
  return m
}
export function ring(p, c, x, y, z, r, t) {
  const key = r + ':' + t
  if (!ringGeo.has(key)) ringGeo.set(key, new T.TorusGeometry(r, t, 10, 48))
  return part(p, ringGeo.get(key), c, x, y, z)
}
export function rod(p, c, a, b, r, s = r, n = 12) {
  const start = V(...a),
    end = V(...b)
  const m = part(p, new T.CylinderGeometry(s, r, start.distanceTo(end), n), c)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), end.clone().sub(start).normalize())
  m.position.lerpVectors(start, end, 0.5)
  return m
}
export function arc(p, c, pts, r) {
  const line = new T.CatmullRomCurve3(pts.map((a) => V(...a)))
  const m = part(p, new T.TubeGeometry(line, Math.max(10, pts.length * 4), r, 8, false), c)
  oval(p, c, ...pts[0], r)
  oval(p, c, ...pts.at(-1), r)
  return m
}
// A curved, tapered shape with a rounded tip, for tails, spikes, horns and fruit
export function taper(p, c, pts, rs, ratio = 1) {
  const curve = new T.CatmullRomCurve3(pts.map((a) => V(...a)))
  const n = 24
  const geo = new T.TubeGeometry(curve, n, 1, 14, false)
  const pos = geo.attributes.position
  for (let i = 0; i <= n; i++) {
    const origin = curve.getPointAt(i / n)
    const f = (i / n) * (rs.length - 1),
      k = Math.min(rs.length - 2, Math.floor(f))
    const rad = T.MathUtils.lerp(rs[k], rs[k + 1], f - k)
    for (let j = 0; j <= 14; j++) {
      let id = i * 15 + j,
        v = V().fromBufferAttribute(pos, id).sub(origin).multiplyScalar(rad)
      v.z *= ratio
      pos.setXYZ(id, ...v.add(origin).toArray())
    }
  }
  geo.computeVertexNormals()
  return part(p, geo, c)
}
export function bake(g) {
  const bits = []
  for (const m of [...g.children]) {
    if (m.userData.tint === undefined) continue
    m.updateMatrix()
    const geo = m.geometry.clone().applyMatrix4(m.matrix)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    const color = new T.Color(m.userData.tint)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    if (m.userData.stubble) {
      const position = geo.attributes.position
      const shadow = new T.Color(0x684a46)
      const shade = new T.Color()
      for (let i = 0; i < position.count; i++) {
        const x = Math.abs(position.getX(i)),
          y = position.getY(i)
        const jaw = smooth((-0.332 + x * x * 0.466 - y) / 0.222)
        const upperLip = smooth((0.109 - Math.abs(y + 0.252)) / 0.087) * smooth((0.309 - x) / 0.127)
        const strength = 0.62 * jaw + 0.262 * upperLip
        shade
          .copy(color)
          .lerp(shadow, strength)
          .toArray(colors, 3 * i)
      }
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    geo.deleteAttribute('uv')
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    bits.push(geo)
    m.removeFromParent()
  }
  if (bits.length) g.add(new T.Mesh(mergeGeometries(bits), paint))
  return g
}
export const milk = 0xfff7dd,
  ink = 0x202039,
  gold = 0xffbb14,
  rose = 0xff5444
export function star(p, x, y, z, r, c = milk) {
  const s = new T.Shape()
  for (let i = 0; i <= 10; i++) {
    const a = (i * PI) / 5,
      l = i % 2 ? r * 0.56 : r
    s[i ? 'lineTo' : 'moveTo'](sin(a) * l, cos(a) * l)
  }
  return part(
    p,
    new T.ExtrudeGeometry(s, {
      depth: r * 0.07,
      bevelSegments: 2,
      bevelSize: r * 0.08,
      bevelThickness: r * 0.07,
    }),
    c,
    x,
    y,
    z,
  )
}
export function eye(p, x, y, z, r, side = 1) {
  const g = group(p, x, y, z)
  g.rotation.y = side * 0.18
  oval(g, 0x361e29, 0, 0, 0, r, r * 1.24, r * 0.49)
  oval(g, 0x100e20, 0, r * 0.1, r * 0.13, r * 0.89, r * 1.06, r * 0.42)
  oval(g, 0xffffff, -r * 0.28, r * 0.45, r * 0.5, r * 0.29)
  oval(g, 0xffe8c0, r * 0.38, -r * 0.47, r * 0.44, r * 0.12)
  return bake(g)
}
let shade
export function shadow(p, x, z, w, d) {
  if (!shade) {
    let canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    let ctx = canvas.getContext('2d'),
      grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#431827c9')
    grad.addColorStop(0.56, '#5522218f')
    grad.addColorStop(1, '#55222100')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    shade = new T.CanvasTexture(canvas)
  }
  const s = new T.Mesh(
    new T.PlaneGeometry(w * 2, d * 2),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  )
  s.position.set(x, 0.004, z)
  s.rotation.x = -PI / 2
  p.add(s)
  return s
}
