// 日本草圖共用：畫布做的日文招牌（系統字型）、一排排的東西、櫻花樹、電線桿、富士山。單位英尺，世界座標（y = 0 是路面）。
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector3, type Material } from 'three';
import { createRng } from '/@repo/src/core/rng.ts';
import { createLeafCluster, createLeafMaterial, FINE_LEAVES, finishLeaves, type LeafStyle } from '/@repo/src/props/foliage.ts';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '/@repo/src/render/ambientOcclusionFlag.ts';

export const U = 0.3048;
export const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const seeded = (n: number): number => (((Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1;
export type Ctx = CanvasRenderingContext2D;
export const GOTHIC = '"Yu Gothic","Meiryo","MS PGothic",sans-serif';
void AMBIENT_OCCLUSION_MATERIAL;
/** 一個場景：g 裡面的單位是英尺。 */
export const stage = (name: string, draw: (g: Group, high: boolean, lampsLit: boolean) => void) => ({
  baseFt: 0,
  create: (o: { detail: string; lampsLit: boolean }): Group => { const g = new Group(), outer = new Group(); draw(g, o.detail === 'high', o.lampsLit); g.scale.setScalar(U); outer.add(g); outer.name = name; return outer; },
});
const skins = new Map<string, MeshStandardMaterial>();
export const skin = (color: number, rough = 0.85, metal = 0): MeshStandardMaterial => { const k = `${color}/${rough}/${metal}`; let m = skins.get(k); if (!m) { m = new MeshStandardMaterial({ color, roughness: rough, metalness: metal }); skins.set(k, m); } return m; };
/** 自己發光的顏色（power = 亮度倍率）。 */
export const lamp = (color: number, power: number): MeshBasicMaterial => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) });
export function add(g: Group, geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0, turnDeg = 0, shadow = true): Mesh {
  const m = new Mesh(geometry, material); m.position.set(x, y, z); m.rotation.y = (-turnDeg * Math.PI) / 180; m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m;
}
/** 盒子，用兩端的座標給。 */
export const slab = (g: Group, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: Material | Material[], shadow = true): Mesh => add(g, new BoxGeometry(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, shadow);
export const pole = (g: Group, x: number, y: number, z: number, r0: number, r1: number, h: number, material: Material, sides = 12): Mesh => add(g, new CylinderGeometry(r1, r0, h, sides), material, x, y + h / 2, z);
export const canvas = (w: number, h: number, draw: (c: Ctx, w: number, h: number) => void): CanvasTexture => {
  const e = document.createElement('canvas'); e.width = Math.round(w); e.height = Math.round(h); draw(e.getContext('2d')!, e.width, e.height); const t = new CanvasTexture(e); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
};
/** 一塊畫出來的面板，中心在 (x, y, z)，正面朝 turnDeg（0 = 南、90 = 西、180 = 北、270 = 東）。glow > 0 = 自己發光。 */
export function board(g: Group, w: number, h: number, x: number, y: number, z: number, turnDeg: number, draw: (c: Ctx, w: number, h: number) => void, { glow = 0, px = 48, thick = 0.12, clear = false, both = false, edge = 0x555555 } = {}): Mesh {
  const map = canvas(Math.min(2048, w * px), Math.min(2048, h * px), draw), face = glow > 0 ? new MeshBasicMaterial({ map, color: new Color(glow, glow, glow), transparent: clear, side: both ? DoubleSide : undefined }) : new MeshStandardMaterial({ map, roughness: 0.7, transparent: clear, alphaTest: clear ? 0.4 : 0, side: both ? DoubleSide : undefined });
  if (clear) { const m = add(g, new PlaneGeometry(w, h), face, x, y, z, turnDeg, glow === 0); m.userData[SKIP_AMBIENT_OCCLUSION] = true; return m; }
  const s = skin(edge); return add(g, new BoxGeometry(w, h, thick), [s, s, s, s, face, both ? face : s], x, y, z, turnDeg);
}
/** 字：填滿一個框（自動縮放）；直排 = 一個字一格往下。 */
export function text(c: Ctx, s: string, x: number, y: number, w: number, h: number, { color = '#fff', weight = 900, vertical = false, stroke = '', line = 0, font = GOTHIC, squeeze = 1 } = {}): void {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.lineJoin = 'round';
  const put = (t: string, cx: number, cy: number, size: number, fit: number): void => { c.font = `${weight} ${size}px ${font}`; const m = c.measureText(t).width, k = Math.min(1 * squeeze, fit / m); c.save(); c.translate(cx, cy + size * 0.04); c.scale(k, 1); if (stroke) { c.strokeStyle = stroke; c.lineWidth = line || size * 0.16; c.strokeText(t, 0, 0); } c.fillText(t, 0, 0); c.restore(); };
  if (vertical) { const n = [...s].length, step = h / n, size = Math.min(step * 0.98, w * 0.98); [...s].forEach((t, i) => { if (t === 'ー') { c.save(); c.translate(x + w / 2, y + step * (i + 0.5)); c.rotate(Math.PI / 2); put(t, 0, 0, size, size); c.restore(); } else put(t, x + w / 2, y + step * (i + 0.5), size, w); }); } else put(s, x + w / 2, y + h / 2, h * 0.9, w);
  c.restore();
}
export const fill = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = color; c.fillRect(x, y, w, h); };
/** 同一個形狀重複很多次。 */
export function many(g: Group, geometry: BufferGeometry, material: Material, at: readonly { x: number; y: number; z: number; turn?: number; s?: readonly [number, number, number]; color?: number }[], shadow = true): InstancedMesh {
  const m = new InstancedMesh(geometry, material, at.length), up = V(0, 1, 0); at.forEach((p, i) => { m.setMatrixAt(i, new Matrix4().compose(V(p.x, p.y, p.z), new Quaternion().setFromAxisAngle(up, (-(p.turn ?? 0) * Math.PI) / 180), V(...(p.s ?? [1, 1, 1])))); if (p.color !== undefined) m.setColorAt(i, new Color(p.color)); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m;
}
/** 電線：兩點之間往下垂。 */
export const wire = (g: Group, a: Vector3, b: Vector3, sag: number, r = 0.05, material: Material = skin(0x1b1d1f)): void => { const m = a.clone().lerp(b, 0.5); m.y -= sag; const o = new Mesh(new TubeGeometry(new CatmullRomCurve3([a, a.clone().lerp(m, 0.55).setY((a.y + m.y) / 2 - sag * 0.24), m, b.clone().lerp(m, 0.55).setY((b.y + m.y) / 2 - sag * 0.24), b]), 14, r, 4), material); o.userData[SKIP_AMBIENT_OCCLUSION] = true; g.add(o); };
/** 水泥電線桿：高 h，兩層橫擔、一個變壓器、街燈。turn = 橫擔跨的方向（0 = 東西向的線）。 */
export function utility(g: Group, x: number, z: number, h: number, alongZ: boolean, { tank = true, light = 0 } = {}): Vector3[] {
  const c = skin(0xa9a79f, 0.95), s = skin(0x7f8486, 0.6, 0.3); pole(g, x, 0, z, 0.62, 0.36, h, c, 14); slab(g, x - 0.7, x + 0.7, 0.8, 4.4, z - 0.68, z + 0.68, skin(0xd9b51f, 0.8)); slab(g, x - 0.72, x + 0.72, 1.6, 2.3, z - 0.7, z + 0.7, skin(0x222222)); slab(g, x - 0.72, x + 0.72, 3, 3.7, z - 0.7, z + 0.7, skin(0x222222));
  const pts: Vector3[] = []; for (const [y, w] of [[h - 1.2, 3], [h - 4.4, 2.6]] as const) { if (alongZ) slab(g, x - w, x + w, y - 0.14, y + 0.14, z - 0.14, z + 0.14, s); else slab(g, x - 0.14, x + 0.14, y - 0.14, y + 0.14, z - w, z + w, s); for (const k of [-0.92, -0.2, 0.92]) { const p = alongZ ? V(x + k * w, y + 0.5, z) : V(x, y + 0.5, z + k * w); pole(g, p.x, y + 0.14, p.z, 0.13, 0.1, 0.4, skin(0xe4e2da, 0.4), 8); pts.push(p); } }
  if (tank) { pole(g, x + (alongZ ? 0 : 0.2), h - 10.4, z + (alongZ ? 1.15 : 1.25), 0.95, 0.95, 3, skin(0x9aa0a2, 0.6), 16); slab(g, x - 0.35, x + 0.35, h - 13.6, h - 12, z - 1, z - 0.4, skin(0x8c9294, 0.6)); }
  for (const y of [h - 14.5, h - 16]) pts.push(V(x + (alongZ ? 0.5 : 0), y, z + (alongZ ? 0 : 0.5)));
  if (light) { const d = light; slab(g, x, x + (alongZ ? d * 3.4 : 0.12), h - 17, h - 16.84, z, z + (alongZ ? 0.12 : d * 3.4), s); slab(g, x + (alongZ ? d * 2.2 : -0.4), x + (alongZ ? d * 4.2 : 0.4), h - 17.3, h - 17, z + (alongZ ? -0.4 : d * 2.2), z + (alongZ ? 0.4 : d * 4.2), skin(0xd8dad8, 0.5)); }
  return pts;
}
export const wires = (g: Group, rows: Vector3[][], sag = 1.6): void => { rows.slice(1).forEach((b, i) => { const a = rows[i]!; b.forEach((q, k) => { const p = a[k]; if (p) wire(g, p, q, sag * (0.8 + 0.4 * seeded(i * 7 + k)), k >= 6 ? 0.11 : 0.045); }); }); };

/** 花瓣很小、很密：一枝一枝的花。 */
const BLOOM: LeafStyle = { count: 170, halfLengths: [0.03, 0.044], reach: 0.46, sheen: 0.2 };
const PINKS = [0xffe3ea, 0xffd6e2, 0xfff0f2, 0xffccdb, 0xfbdde4];
export interface Tree { x: number; z: number; w: number; h: number; lean?: readonly [number, number]; y?: number }
/** 染井吉野：黑褐色的樹幹分成幾支往外伸，花團是橫的。lean = 樹冠往哪邊伸。 */
export function sakuraTrees(g: Group, trees: readonly Tree[], high: boolean): void {
  const rng = createRng(77), geo = createLeafCluster(rng, high ? { cards: 760, cardSize: 0.3, clumps: 13 } : { cards: 200, cardSize: 0.5, clumps: 9 }), at: { x: number; y: number; z: number; turn: number; s: readonly [number, number, number]; color: number }[] = [], bark = skin(0x5d4a42, 0.95);
  trees.forEach((t, i) => {
    const [lx, lz] = t.lean ?? [0, 0], base = t.y ?? 0, fork = t.h * 0.27, limb = (a: Vector3, b: Vector3, r0: number, r1: number): void => { const d = b.clone().sub(a), m = new Mesh(new CylinderGeometry(r1, r0, d.length(), 8), bark); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    const a = V(t.x, base, t.z), f = V(t.x + lx * 0.12 + (seeded(i) - 0.5), base + fork, t.z + lz * 0.12); limb(a, f, 0.8, 0.6); const n = 6;
    for (let k = 0; k < n; k += 1) { const u = (k / n) * Math.PI * 2 + seeded(i * 5 + k) * 0.8, e = V(f.x + Math.cos(u) * t.w * 0.3 + lx * 0.5, base + t.h * (0.6 + 0.14 * seeded(i * 9 + k)), f.z + Math.sin(u) * t.w * 0.3 + lz * 0.5), mid = f.clone().lerp(e, 0.5).add(V(0, t.h * 0.05, 0)); limb(f, mid, 0.4, 0.26); limb(mid, e, 0.26, 0.08);
      at.push({ x: e.x, y: e.y + t.h * 0.06, z: e.z, turn: seeded(i * 3 + k) * 360, s: [t.w * 0.27, t.h * 0.17, t.w * 0.27], color: PINKS[(i + k) % PINKS.length]! }); if (k % 2) at.push({ x: f.x + Math.cos(u + 0.5) * t.w * 0.16 + lx * 0.6, y: base + t.h * (0.8 + 0.06 * seeded(i * 11 + k)), z: f.z + Math.sin(u + 0.5) * t.w * 0.16 + lz * 0.6, turn: k * 77, s: [t.w * 0.24, t.h * 0.15, t.w * 0.24], color: PINKS[(i * 2 + k) % PINKS.length]! }); }
    at.push({ x: f.x + lx * 0.45, y: base + t.h * 0.82, z: f.z + lz * 0.45, turn: seeded(i) * 360, s: [t.w * 0.33, t.h * 0.2, t.w * 0.33], color: PINKS[i % PINKS.length]! });
  });
  const petal = createLeafMaterial(BLOOM); petal.color.setRGB(1.75, 1.62, 1.68); petal.emissive.setRGB(0.2, 0.125, 0.15); const mesh = many(g, geo, petal, at) as InstancedMesh<BufferGeometry, MeshStandardMaterial>; finishLeaves(mesh); mesh.receiveShadow = false;
}
/** 一片片花瓣：地上、水面、空中。 */
export function petals(g: Group, n: number, seed: number, place: (r: () => number) => readonly [number, number, number], flat = true, size = 0.13): void {
  const rng = createRng(seed), geo = new PlaneGeometry(1, 0.8), m = new InstancedMesh(geo, new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: DoubleSide }), n);
  for (let i = 0; i < n; i += 1) { const [x, y, z] = place(rng), s = size * (0.7 + 0.7 * rng()); m.setMatrixAt(i, new Matrix4().compose(V(x, y, z), flat ? new Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2).premultiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), rng() * 6.28)) : new Quaternion(rng() - 0.5, rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), V(s, s, s))); m.setColorAt(i, new Color(PINKS[Math.floor(rng() * PINKS.length)]!)); }
  m.userData[SKIP_AMBIENT_OCCLUSION] = true; m.frustumCulled = false; m.receiveShadow = true; g.add(m);
}

/** 富士山的剖面：離山頂幾公里 → 比這裡（海拔 620 公尺）高幾公尺。 */
const PROFILE: readonly (readonly [number, number])[] = [[0, 3040], [0.25, 3156], [0.45, 3090], [1, 2740], [2, 2210], [3, 1770], [4, 1400], [5, 1100], [6, 860], [8, 520], [10, 290], [12, 130], [14, 30], [15.2, -25]];
const heightAt = (r: number): number => { const i = Math.max(1, PROFILE.findIndex(([k]) => k >= r)), [r0, h0] = PROFILE[i - 1]!, [r1, h1] = PROFILE[i]!; const u = (r - r0) / (r1 - r0); return h0 + (h1 - h0) * u; };
/** 真的比例（公里 → 英尺），只畫朝著我們的這一半；顏色先算好：雪、火山灰的褐色、樹海，越低越淡（空氣）。 */
export function fuji(g: Group, { x = 0, z = -1250, perKm = 80.6, sun = V(0.6, 0.45, 0.65), haze = 0xb7c9dc, bright = 1, snowM = 1750 } = {}): Mesh {
  const na = 260, nr = 90, pos: number[] = [], h: number[] = [], idx: number[] = [], noise = (a: number, f: number, s: number): number => { const u = a * f, i = Math.floor(u), t = u - i, k = t * t * (3 - 2 * t); return seeded(i * 1.7 + s) * (1 - k) + seeded((i + 1) * 1.7 + s) * k; };
  const at = (a: number, r: number): number => { const steep = Math.min(1, r / 1.2) * Math.max(0, 1 - r / 9), gully = (noise(a, 26, 1) - 0.5) * 190 + (noise(a + r * 0.02, 61, 2) - 0.5) * 120 + (noise(a - r * 0.03, 130, 3) - 0.5) * 55, d = Math.hypot((a - 0.62) * 2.9, (r - 2.5) / 1.0), hoei = 210 * Math.exp(-((d - 0.9) ** 2) * 7) - 230 * Math.exp(-(d ** 2) * 2.6); return heightAt(r) + gully * steep + hoei + (r < 0.5 ? (noise(a, 9, 5) - 0.5) * 90 : 0); };
  const rs = Array.from({ length: nr + 1 }, (_, i) => 8.7 * (i / nr) ** 1.6);
  for (let i = 0; i <= nr; i += 1) for (let k = 0; k <= na; k += 1) { const a = -Math.PI * 0.56 + (k / na) * Math.PI * 1.12, r = rs[i]!, y = at(a, r); pos.push(x + Math.sin(a) * r * perKm, (y / 1000) * perKm, z + Math.cos(a) * r * perKm); h.push(y); if (i < nr && k < na) { const p = i * (na + 1) + k, q = p + na + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals(); const nrm = geo.getAttribute('normal'), col = new Float32Array(pos.length), s = sun.clone().normalize(), air = new Color(haze), c = new Color();
  for (let i = 0; i < h.length; i += 1) { const n = V(nrm.getX(i), nrm.getY(i), nrm.getZ(i)), light = n.lengthSq() < 0.5 ? 0.7 : Math.max(0, n.dot(s)), y = h[i]!, a = Math.atan2(pos[i * 3]! - x, pos[i * 3 + 2]! - z), edge = snowM + (noise(a, 34, 8) - 0.5) * 900 + (noise(a, 90, 9) - 0.5) * 420 - (1 - light) * 120, snow = Math.min(1, Math.max(0, (y - edge) / 130));
    const forest = Math.min(1, Math.max(0, (1250 - y + (noise(a, 40, 4) - 0.5) * 300) / 260)); c.setHex(0x6d5a50).lerp(new Color(0x38503f), forest).lerp(new Color(0xffffff), snow); const l = snow > 0.5 ? 0.5 + 0.75 * light : 0.36 + 0.95 * light; c.multiplyScalar(l); if (snow > 0.4) c.lerp(new Color(0x9fb4d6), 0.35 * (1 - Math.min(1, light * 1.7)) * snow); const far = 0.2 + 0.5 * Math.min(1, Math.max(0, 1 - y / 1500)); c.lerp(air, far); col.set([c.r * bright, c.g * bright, c.b * bright], i * 3); }
  geo.setAttribute('color', new BufferAttribute(col, 3)); const rock = new MeshBasicMaterial({ vertexColors: true, fog: false }); rock.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp( vColor.rgb, vec3( 0.12 ), vec3( 1.0 ) );'); }; const m = new Mesh(geo, rock); m.name = 'fuji'; m.userData[SKIP_AMBIENT_OCCLUSION] = true; m.frustumCulled = false; m.renderOrder = -5; g.add(m); return m;
}
/** 遠方的山稜：一圈藍灰色的剪影，越遠越淡。from/to = 方位（度，0 = 北），deg = 平均仰角。 */
export function ridge(g: Group, from: number, to: number, deg: number, color: number, radius = 1180, seed = 1): void {
  const n = 160, p: number[] = [], idx: number[] = [], col: number[] = [], top = new Color(color), low = new Color(0xb4c6d8);
  for (let i = 0; i <= n; i += 1) { const u = i / n, a = ((from + (to - from) * u) * Math.PI) / 180, bump = (q: number, s: number): number => { const v = u * q, k = Math.floor(v), t = v - k, e = t * t * (3 - 2 * t); return seeded(k + s) * (1 - e) + seeded(k + 1 + s) * e; }, h = Math.tan((deg * Math.PI) / 180) * radius * Math.sin(Math.PI * Math.min(1, u * 1.0)) ** 0.45 * (0.45 + 0.6 * bump(5, seed) + 0.25 * bump(17, seed * 3) + 0.08 * bump(60, seed * 5)); for (const [y, c] of [[-20, low], [h, top]] as const) { p.push(Math.sin(a) * radius, y, -Math.cos(a) * radius); col.push(c.r, c.g, c.b); } if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); geo.setIndex(idx); const m = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide })); m.renderOrder = -6; m.frustumCulled = false; m.userData[SKIP_AMBIENT_OCCLUSION] = true; g.add(m);
}
/** 一片樹林：葉團，不是圓錐。 */
export function woods(g: Group, trees: readonly { x: number; y: number; z: number; w: number; h: number; color: number }[], high: boolean): void {
  const geo = createLeafCluster(createRng(31), high ? { cards: 210, cardSize: 0.4, clumps: 11 } : { cards: 70, cardSize: 0.6, clumps: 7 }), mesh = many(g, geo, createLeafMaterial(FINE_LEAVES), trees.map((t, i) => ({ x: t.x, y: t.y + t.h * 0.5, z: t.z, turn: i * 137, s: [t.w / 2, t.h * 0.56, t.w / 2] as const, color: t.color })), false) as InstancedMesh<BufferGeometry, MeshStandardMaterial>; finishLeaves(mesh); mesh.castShadow = false;
}
/** 瓦屋頂、鐵皮屋頂的小房子（遠景與街屋的二樓都用）。ridgeX = 屋脊沿東西向。 */
export function gable(g: Group, x0: number, x1: number, z0: number, z1: number, eave: number, rise: number, color: number, { over = 1.6, ridgeX = true, thick = 0.5 } = {}): void {
  const m = skin(color, 0.72), run = (ridgeX ? z1 - z0 : x1 - x0) / 2 + over, len = (ridgeX ? x1 - x0 : z1 - z0) + over * 2, tilt = Math.atan2(rise, run), slope = Math.hypot(run, rise), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const k of [-1, 1]) { const o = add(g, ridgeX ? new BoxGeometry(len, thick, slope) : new BoxGeometry(slope, thick, len), m, cx + (ridgeX ? 0 : (k * run) / 2), eave + rise / 2, cz + (ridgeX ? (k * run) / 2 : 0)); if (ridgeX) o.rotation.x = k * tilt; else o.rotation.z = -k * tilt; }
  if (ridgeX) slab(g, x0 - over, x1 + over, eave + rise - 0.1, eave + rise + 0.75, cz - 0.55, cz + 0.55, m); else slab(g, cx - 0.55, cx + 0.55, eave + rise - 0.1, eave + rise + 0.75, z0 - over, z1 + over, m);
}
/** 兩端的三角牆。 */
export const gableEnds = (g: Group, x0: number, x1: number, z0: number, z1: number, eave: number, rise: number, material: Material, ridgeX = true): void => { const geo = new BufferGeometry(), p: number[] = []; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tri = (a: Vector3, b: Vector3, c: Vector3): void => { p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z); }; if (ridgeX) for (const x of [x0, x1]) tri(V(x, eave, z0), V(x, eave, z1), V(x, eave + rise, cz)); else for (const z of [z0, z1]) tri(V(x0, eave, z), V(x1, eave, z), V(cx, eave + rise, z)); geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); geo.computeVertexNormals(); add(g, geo, material); };
export { BufferAttribute, BufferGeometry, BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Color, SKIP_AMBIENT_OCCLUSION };
