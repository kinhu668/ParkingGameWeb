// 第二批草圖共用（單位：公尺，世界座標，y = 0 是路面）。畫布招牌、圓角雪、主角車當展示車、一層一層的木造旅館。
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, TubeGeometry, CatmullRomCurve3, LatheGeometry, Vector2, Vector3, Color, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCarMesh } from '/@repo/src/vehicle/carMesh.ts';
import { add, canvas, fill, GOTHIC, lamp, many, pole, seeded, skin, slab, text, V, wire, SKIP_AMBIENT_OCCLUSION, type Ctx } from './jpkit.ts';
export { add, canvas, fill, GOTHIC, lamp, many, pole, seeded, skin, slab, text, V, wire, SKIP_AMBIENT_OCCLUSION, type Ctx, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, TubeGeometry, CatmullRomCurve3, LatheGeometry, Vector2, Vector3, Color, RoundedBoxGeometry, type Material };
export const FT = 0.3048, K = 1 / FT;
export const MINCHO = '"Yu Mincho","MS PMincho","HGS明朝E",serif', BRUSH = '"HGP行書体","HG行書体","UD Digi Kyokasho N-B","Yu Mincho",serif';
export interface Light { at: readonly [number, number, number]; facing?: 'down' | 'up' | 'all' | number; size?: readonly [number, number]; color: number; strength: number; focus?: number }
export interface Solid { x0: number; x1: number; z0: number; z1: number; base?: number; top: number }
/** 一個場景（公尺）；lights、solids 也寫公尺，交給遊戲算燈光時換成英尺。 */
export const stageM = (name: string, draw: (g: Group, high: boolean, lit: boolean) => void, lights: readonly Light[] = [], solids: readonly Solid[] = []) => ({
  baseFt: 0,
  create: (o: { detail: string; lampsLit: boolean }): Group => { const g = new Group(), outer = new Group(); draw(g, o.detail === 'high', o.lampsLit); outer.add(g); outer.name = name; return outer; },
  ...(lights.length ? { light: { lights: lights.map(({ at, facing = 'all', size = [0.3, 0.3], ...rest }) => ({ ...rest, facing, at: at.map((v) => v * K), size: size.map((v) => v * K) })), solids: solids.map(({ x0, x1, z0, z1, base = 0, top }) => ({ x0: x0 * K, x1: x1 * K, back: z0 * K, front: z1 * K, base: base * K, top: top * K })) } } : {}),
});
/** 畫出來的面板（公尺）；turnDeg：0 = 朝南、90 = 朝西、180 = 朝北、270 = 朝東。 */
export function sign(g: Group, w: number, h: number, x: number, y: number, z: number, turnDeg: number, draw: (c: Ctx, w: number, h: number) => void, { glow = 0, px = 160, thick = 0.05, clear = false, both = false, edge = 0x555555 } = {}): Mesh {
  const map = canvas(Math.min(2048, w * px), Math.min(2048, h * px), draw);
  const face = glow > 0 ? new MeshBasicMaterial({ map, color: new Color(glow, glow, glow), transparent: clear, side: both ? DoubleSide : undefined }) : new MeshStandardMaterial({ map, roughness: 0.7, transparent: clear, alphaTest: clear ? 0.35 : 0, side: both ? DoubleSide : undefined });
  if (clear) { const m = add(g, new PlaneGeometry(w, h), face, x, y, z, turnDeg, false); m.userData[SKIP_AMBIENT_OCCLUSION] = true; return m; }
  const s = skin(edge); return add(g, new BoxGeometry(w, h, thick), [s, s, s, s, face, both ? face : s], x, y, z, turnDeg);
}
export const box = (g: Group, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, rough = 0.85, metal = 0): Mesh => slab(g, x0, x1, y0, y1, z0, z1, skin(color, rough, metal));
/** 雪：粗糙、微微偏藍的白。 */
export const SNOW = new MeshStandardMaterial({ color: 0xe9eef6, roughness: 0.96 });
/** 一塊圓角的積雪。 */
export const snowCap = (g: Group, x0: number, x1: number, y: number, z0: number, z1: number, h = 0.22, r = 0.1): Mesh => { const [w, d] = [Math.abs(x1 - x0), Math.abs(z1 - z0)]; return add(g, new RoundedBoxGeometry(w, h * 2, d, 4, Math.min(r, h * 0.95, w / 2.1, d / 2.1)), SNOW, (x0 + x1) / 2, y, (z0 + z1) / 2); };
/** 剷起來的雪堤：上緣高低不平、兩側塌下來。沿著 z 從 z0 到 z1，或沿著 x（alongX）。 */
export function snowBank(g: Group, a: number, b: number, from: number, to: number, height: number, seed: number, alongX = false, lift = 0): Mesh {
  const n = Math.max(6, Math.round(Math.abs(to - from) / 0.28)), m = 10, p: number[] = [], idx: number[] = [], len = to - from, bump = (u: number, s: number): number => { const i = Math.floor(u), t = u - i, e = t * t * (3 - 2 * t); return seeded(i * 3.7 + s) * (1 - e) + seeded((i + 1) * 3.7 + s) * e; };
  for (let i = 0; i <= n; i += 1) { const u = i / n, s = from + len * u, end = Math.min(1, Math.min(u, 1 - u) * Math.abs(len) / 0.7) ** 0.5; for (let k = 0; k <= m; k += 1) { const v = k / m, w = Math.sin(Math.PI * v) ** 0.62, wob = (bump(s * 0.9 + k * 0.7, seed) - 0.5) * 0.12, y = lift + height * w * end * (0.72 + 0.42 * bump(s * 1.3, seed + 5) + 0.16 * bump(s * 4.1 + k, seed + 9)), c = a + (b - a) * v + wob * w; if (alongX) p.push(s, y, c); else p.push(c, y, s); if (i < n && k < m) { const q = i * (m + 1) + k, r = q + m + 1; if (alongX === (len > 0) === (b > a)) idx.push(q, r, q + 1, r, r + 1, q + 1); else idx.push(q, q + 1, r, r, q + 1, r + 1); } } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); geo.setIndex(idx); geo.computeVertexNormals(); const nrm = geo.getAttribute('normal'); let up = 0; for (let i = 0; i < nrm.count; i += 1) up += nrm.getY(i); if (up < 0) { geo.setIndex([...idx].reverse()); geo.computeVertexNormals(); }
  const o = new Mesh(geo, SNOW); o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
/** 一堆雪（橢圓底、不規則）。 */
export function snowPile(g: Group, x: number, z: number, rx: number, rz: number, h: number, seed: number): Mesh { const geo = new SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), pos = geo.getAttribute('position'), n3 = (a: number, b: number, c: number): number => (Math.sin(a * 1.7 + seed) + Math.sin(b * 2.3 + seed * 1.7 + a) + Math.sin(c * 1.9 + seed * 2.9 + b)) / 3; for (let i = 0; i < pos.count; i += 1) { const [a, b, c] = [pos.getX(i), pos.getY(i), pos.getZ(i)], k = 1 + 0.2 * n3(a * 2, b * 2, c * 2) + 0.09 * n3(a * 6, b * 6, c * 6) + 0.045 * n3(a * 15, b * 15, c * 15); pos.setXYZ(i, a * rx * k, Math.max(0, b) ** 1.25 * h * k, c * rz * k); } geo.computeVertexNormals(); return add(g, geo, SNOW, x, 0, z); }
/** 主角車當展示車：漆色是它原本就有的。heading = 車頭方向（0 = 北，順時針）。 */
export function hero(g: Group, id: string, paint: string, x: number, z: number, heading: number, japan: string, lampsOn = false, detail = 'high'): void {
  const car = createCarMesh(id as never, detail as never, { paint, lampsOn, japan }); car.root.position.set(x, 0, z); car.root.rotation.y = (-heading * Math.PI) / 180; g.add(car.root);
}
/** 沿著一條彎的線拉出來的橋面：斷面 [左右, 高] 的折線。 */
export function deck(g: Group, line: readonly Vector3[], profile: readonly (readonly [number, number])[], material: Material, steps = 90): Mesh {
  const curve = new CatmullRomCurve3([...line]), p: number[] = [], idx: number[] = [], m = profile.length;
  for (let i = 0; i <= steps; i += 1) { const u = i / steps, c = curve.getPointAt(u), t = curve.getTangentAt(u), r = V(-t.z, 0, t.x).normalize(); for (const [a, y] of profile) p.push(c.x + r.x * a, c.y + y, c.z + r.z * a); if (i < steps) for (let k = 0; k + 1 < m; k += 1) { const q = i * m + k; idx.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); } }
  const flat = new BufferGeometry(); flat.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); flat.setIndex(idx); const geo = flat.toNonIndexed(); geo.computeVertexNormals(); const o = new Mesh(geo, material); o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
export const along = (line: readonly Vector3[], every: number, from = 0): { at: Vector3; side: Vector3; dir: Vector3 }[] => { const c = new CatmullRomCurve3([...line]), n = Math.floor((c.getLength() - from) / every); return Array.from({ length: n + 1 }, (_, i) => { const u = Math.min(1, (from + i * every) / c.getLength()), t = c.getTangentAt(u); return { at: c.getPointAt(u), dir: t, side: V(-t.z, 0, t.x).normalize() }; }); };
/** 一個簡單的站著的人：腿、上身、頭，朝 heading。 */
export function person(g: Group, x: number, z: number, heading: number, top: number, trousers: number, hair = 0x1d1714, tall = 1.7, pose: 'stand' | 'phone' | 'cross' = 'stand'): void {
  const b = new Group(), k = tall / 1.7; b.position.set(x, 0, z); b.rotation.y = (-heading * Math.PI) / 180; b.scale.setScalar(k); g.add(b); const t = skin(top, 0.9), q = skin(trousers, 0.95), s = skin(0xe2b48c, 0.7), h = skin(hair, 0.8);
  const limb = (a: Vector3, c: Vector3, r0: number, r1: number, m: Material): void => { const d = c.clone().sub(a), o = new Mesh(new CylinderGeometry(r1, r0, d.length(), 10), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.castShadow = true; b.add(o); };
  for (const e of [-1, 1]) { limb(V(0.09 * e, 0.84, 0), V(0.11 * e, 0.06, 0.01), 0.085, 0.055, q); add(b, new RoundedBoxGeometry(0.1, 0.08, 0.26, 2, 0.03), skin(0x26221f), 0.11 * e, 0.04, -0.04); const el = V(0.25 * e, 1.1, pose === 'stand' ? 0.03 : -0.06), hand = pose === 'stand' ? V(0.25 * e, 0.84, -0.04) : pose === 'phone' ? V(0.07 * e, 1.36, -0.34) : V(-0.1 * e, 1.14, -0.2); limb(V(0.19 * e, 1.38, 0), el, 0.058, 0.048, t); limb(el, hand, 0.046, 0.034, t); add(b, new SphereGeometry(0.042, 10, 8), s, hand.x, hand.y, hand.z); }
  const body = new Mesh(new LatheGeometry([[0.001, 0.8], [0.155, 0.8], [0.15, 1], [0.175, 1.2], [0.185, 1.34], [0.12, 1.43], [0.05, 1.46]].map(([r, y]) => new Vector2(r, y)), 20), t); body.scale.set(1.1, 1, 0.68); body.castShadow = true; b.add(body); limb(V(0, 1.42, 0), V(0, 1.52, -0.01), 0.048, 0.046, s); const head = add(b, new SphereGeometry(0.1, 18, 14), s, 0, 1.6, -0.015); head.scale.set(0.92, 1.14, 1); const wig = add(b, new SphereGeometry(0.108, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), h, 0, 1.612, 0.012); wig.rotation.x = 0.42; if (pose === 'phone') add(b, new BoxGeometry(0.15, 0.08, 0.01), lamp(0xbcd6ff, 1.6), 0, 1.42, -0.38);
}
