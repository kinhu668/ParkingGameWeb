// 第 4 世界七個基地的草模房子。只求認得出是什麼地方；真的蓋的時候整棟重做。
import { type BufferGeometry } from 'three';
import { airConditioner, awning, cafeTable, disc, flatCanopy, glassDoor, pottedShrub, roofVent, shell, tube } from '/@repo/src/props/storefrontKit.ts';
import { bar, cylinder, prism, rod } from '/@repo/src/props/partShapes.ts';
import { shrub, SHRUB_FLOWERS } from '/@repo/src/props/foliage.ts';
import { lightRoom } from '/@repo/src/props/interiorKit.ts';
import { createClubFront } from '/@repo/src/props/clubFront.ts';
import { both, block, COOL, facade, glazing, glowing, house, letters, lit, only, panel, plain, polygons, room, shade, solid, sweepX, V, wall, WARM, type BuildingBlock, type BuildingOptions, type Parts, type Rgb } from './kit.ts';

const LEAF = [0x4f7a3c, 0x5f8a45, 0x6d8a3a, 0x3f6a34, SHRUB_FLOWERS, 0x7a8f3e, 0xb9a23c, 0x8c4f86];
const seeded = (n: number): number => (((Math.sin(n * 12.9898) * 43758.5453) % 1) + 1) % 1;

// ── 4-1 OTTERBY'S：六〇年代的弧形屋頂超市 ───────────────────────────
const HALF = 61, arch = (x: number): number => 12.5 + 17.5 * (1 - (x / HALF) ** 2);
const otterby = house('otterby', (p, o) => {
  const xs = Array.from({ length: 33 }, (_, i) => -HALF + (i * 2 * HALF) / 32), GLASS = -5, OUT = 5.5, BACK = -106, WHITE = 0xe9e4d6, WOOD = 0x9c6236;
  xs.slice(1).forEach((x, i) => {
    const a = xs[i]!, [ya, yb] = [arch(a), arch(x)];
    p.gravel.push(polygons([[V(a, ya, OUT), V(x, yb, OUT), V(x, yb, BACK), V(a, ya, BACK)]], 0xcfcabd));
    p.trim.push(polygons([[V(a, ya - 1.9, OUT), V(x, yb - 1.9, OUT), V(x, yb, OUT), V(a, ya, OUT)]], WHITE));
    p.matte.push(polygons([[V(x, yb - 1.9, OUT), V(a, ya - 1.9, OUT), V(a, ya - 1.9, GLASS), V(x, yb - 1.9, GLASS)]], shade(WOOD, i % 2 ? 0.94 : 1)));
    p.inside.push(...lightRoom([plain(polygons([[V(x, yb - 2, GLASS), V(a, ya - 2, GLASS), V(a, ya - 2, -52), V(x, yb - 2, -52)]], 0xb07c4a))], [1.5, 1.2, 0.8], -52));
    if (Math.abs((a + x) / 2) < 54) p.glass.push(polygons([[V(a, 11, GLASS), V(x, 11, GLASS), V(x, yb - 1.9, GLASS), V(a, ya - 1.9, GLASS)]], 0xffffff));
  });
  // 兩端的磚墩、背後的牆、玻璃的直框。
  for (const s of [-1, 1]) { const [x0, x1] = s < 0 ? [-HALF, -54] : [54, HALF]; p.brick.push(only(block(x0, x1, 0, 13, BACK, GLASS + 0.6, 0xb7a58a), 'front', 'left', 'right')); p.brick.push(polygons([[V(x0, 13, GLASS + 0.6), V(x1, 13, GLASS + 0.6), V(s * 54, arch(54) - 1.9, GLASS + 0.6)]], 0xb7a58a)); }
  p.brick.push(only(block(-HALF, HALF, 0, 12.4, BACK, BACK + 1, 0xb7a58a), 'back'));
  const mull = Array.from({ length: 16 }, (_, i) => -54 + i * 7.2);
  for (const x of mull) p.trim.push(only(block(x - 0.2, x + 0.2, 0, arch(x) - 1.9, GLASS - 0.3, GLASS + 0.3, WHITE), 'front', 'left', 'right'));
  glazing(p, GLASS, mull.filter((x) => x <= 40), [0.9, 9.2], WHITE); p.stone.push(only(block(-54, 39.6, 0, 0.9, GLASS - 0.2, GLASS + 0.35, 0xb8ab94), 'front', 'up'));
  glassDoor(p, 43.2, 47.4, 8.8, GLASS, WHITE, 47); glassDoor(p, 47.6, 51.8, 8.8, GLASS, WHITE, 48);
  for (const x of [-46.8, -18, 10.8, 39.6]) p.matte.push(bar([x, arch(x) - 2.6, GLASS + 0.3], [x, arch(x) - 2.6, OUT - 0.1], 1.1, shade(WOOD, 0.8)));
  // 玻璃前面的平雨遮與站在上面的字。
  flatCanopy(p, [-HALF, HALF], [9.3, 11], [GLASS, 4], WHITE, 0xf2ecdc, o.lampsLit, o.detail);
  letters(p, o, "OTTERBY'S MARKET", 0, 11.2, 3.2, 4.4, 0xb8402a, 0.5, 0.2);
  // 賣場做到 13 ft 高；再上去看到的是木頭拱頂與後面的牆。
  room(p, -53, 53, GLASS - 0.4, -52, 13, COOL, { ceil: 0xe9e2d2 });
  p.inside.push(...lightRoom([plain(polygons([[V(-53, 13, -51.9), ...xs.filter((x) => Math.abs(x) < 53).reverse().map((x) => V(x, arch(x) - 2.05, -51.9))].reverse(), [V(-53, 13.05, GLASS), V(53, 13.05, GLASS), V(53, 13.05, -52), V(-53, 13.05, -52)]], [0xd9c4a0, 0xbfae92]))], [1.3, 1.1, 0.8], -52));
  for (const [i, x] of [-50, -47, -44, -41, -30, -27, -24].entries()) pottedShrub(p, x, -2.4, 0.95 + 0.15 * seeded(i), i % 2 ? 0x8e5234 : 0x3b4a44, LEAF[i % LEAF.length]!, o.detail, 90 + i);
  for (const [x, w, c] of [[-12, 5, 0xc77a2c], [-5, 5, 0x2f6d94], [3, 6, 0x7d9a3a]] as const) p.matte.push(solid(x - w / 2, x + w / 2, 0, 1.4, -4.2, -1.6, 0x8c6a42), solid(x - w / 2 + 0.2, x + w / 2 - 0.2, 1.4, 2.5, -4, -1.9, c));
  for (const [x, z] of [[-24, -40], [20, -60], [4, -84]] as const) airConditioner(p, x, arch(x) - 0.4, z, 9, o.detail);
  return [{ x0: -HALF, x1: HALF, front: GLASS, back: BACK, top: 14 }];
});

// ── 4-2 DAPPLEFERN NURSERY：花架、遮光棚、溫室、木造門市 ───────────────────
const dapplefern = house('dapplefern', (p, o) => {
  let seed = 200;
  const bench = (x0: number, x1: number, z: number, tall = 1): void => {
    p.matte.push(solid(x0, x1, 2, 2.2, z - 2, z + 2, 0x9a8a6e)); for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) for (const dz of [-1.7, 1.7]) p.trim.push(solid(x - 0.1, x + 0.1, 0, 2, z + dz - 0.1, z + dz + 0.1, 0x6f7470));
    for (let x = x0 + 0.9; x < x1 - 0.5; x += 1.75) for (const dz of [-0.95, 0.95]) { const r = (0.72 + 0.35 * seeded((seed += 1))) * tall; p.matte.push(tube(0.42, 0.32, 0.7, x, 2.2, z + dz, 0x4a3a30, 8)); p.leaves.push(shrub(r, x, 2.9 + r * 0.6, z + dz, LEAF[Math.floor(seeded(seed * 3 + Math.round(x / 6)) * LEAF.length)]!, 'low', seed)); }
  };
  for (const [x0, x1] of [[-31, -17], [-13, 1], [5, 19], [22, 35]] as const) { bench(x0, x1, -4); bench(x0, x1, -12, 1.15); }
  for (let i = 0; i < 11; i += 1) { const x = -30 + i * 6.2, r = 2.1 + 0.7 * seeded(i + 7); if (x > 36 && x < 47) continue; p.matte.push(tube(1.1, 0.85, 1.5, x, 0, -19.6, 0x2f3230, 12), rod([x, 1.4, -19.6], [x, 5, -19.6], 0.14, 0.1, 0x6b5138, 6)); p.leaves.push(shrub(r, x, 5 + r * 0.7, -19.6, LEAF[i % 4]!, o.detail, 700 + i)); }
  // 遮光棚。
  for (const x of [-34, -23, -12, -1]) for (const z of [-24, -36, -48]) p.trim.push(solid(x - 0.2, x + 0.2, 0, 10.5, z - 0.2, z + 0.2, 0x8f9692));
  p.matte.push(both([[V(-35, 10.6, -23), V(0, 10.6, -23), V(0, 10.6, -49), V(-35, 10.6, -49)]], 0x39443c), solid(-35, 0, 10.2, 10.7, -23.2, -22.9, 0x7d8480)); bench(-32, -4, -30, 1.2); bench(-32, -4, -40, 1.2);
  // 兩棟溫室：白框、乳白的板。
  for (const x0 of [4, 33]) { const x1 = x0 + 27, m = (x0 + x1) / 2, [F, B, E, R] = [-27, -112, 9, 16.5], P = 0xd6e1dc, W = 0xf1f3ee;
    p.enamel.push(polygons([[V(x0, 0, F), V(x1, 0, F), V(x1, E, F), V(m, R, F), V(x0, E, F)], [V(x0, 0, B), V(x0, 0, F), V(x0, E, F), V(x0, E, B)], [V(x1, 0, F), V(x1, 0, B), V(x1, E, B), V(x1, E, F)], [V(x0, E, F), V(m, R, F), V(m, R, B), V(x0, E, B)], [V(m, R, F), V(x1, E, F), V(x1, E, B), V(m, R, B)]], P));
    for (let z = F; z >= B; z -= 8.5) p.trim.push(bar([x0, E, z], [m, R, z], 0.28, W), bar([m, R, z], [x1, E, z], 0.28, W), solid(x0 - 0.12, x0 + 0.12, 0, E, z - 0.14, z + 0.14, W), solid(x1 - 0.12, x1 + 0.12, 0, E, z - 0.14, z + 0.14, W));
    for (const x of [x0 + 5.4, x0 + 10.8, x0 + 16.2, x0 + 21.6]) p.trim.push(solid(x - 0.12, x + 0.12, 0, E + (R - E) * (1 - Math.abs(x - m) / 13.5), F, F + 0.16, W)); p.trim.push(solid(x0, x1, E - 0.12, E + 0.12, F, F + 0.18, W), bar([m, R, F], [m, R, B], 0.35, W));
    p.matte.push(solid(m - 3, m + 3, 0, 7.6, F, F + 0.2, 0x46584d)); p.metal.push(cylinder(1.5, 1.5, 0.2, m, 11, F + 0.1, 0x7b827e, 16).rotateX(0)); }
  // 木造門市：山牆朝南。
  { const [x0, x1, F, B, E, R] = [-36, -4, -54, -98, 14, 25], m = (x0 + x1) / 2, G = 0x3f5a48, W = 0xe8e3d3;
    p.matte.push(polygons([[V(x0, 0, F), V(x1, 0, F), V(x1, E, F), V(m, R, F), V(x0, E, F)], [V(x0, 0, B), V(x0, 0, F), V(x0, E, F), V(x0, E, B)], [V(x1, 0, F), V(x1, 0, B), V(x1, E, B), V(x1, E, F)]], G)); for (let x = x0 + 1; x < x1; x += 2) p.matte.push(solid(x - 0.1, x + 0.1, 0, E + (R - E) * (1 - Math.abs(x - m) / 16) - 0.1, F, F + 0.12, shade(G, 1.12)));
    p.metal.push(both([[V(x0 - 1.5, E - 0.9, F + 2), V(m, R + 0.4, F + 2), V(m, R + 0.4, B), V(x0 - 1.5, E - 0.9, B)], [V(m, R + 0.4, F + 2), V(x1 + 1.5, E - 0.9, F + 2), V(x1 + 1.5, E - 0.9, B), V(m, R + 0.4, B)]], 0x6f7a78)); p.trim.push(bar([x0 - 1.5, E - 1, F + 2], [m, R + 0.2, F + 2], 0.6, W), bar([m, R + 0.2, F + 2], [x1 + 1.5, E - 1, F + 2], 0.6, W));
    p.trim.push(solid(m - 13, m + 13, 13.2, 18.6, F + 0.1, F + 0.5, W)); letters(p, o, 'DAPPLEFERN', m, 15.6, F + 0.5, 2.3, 0x2c5a3a); letters(p, o, 'NURSERY', m, 13.8, F + 0.5, 1.2, 0x8a4a2a); }
  // 大門：兩根木柱、一根橫樑、掛著的牌子（門在 x = 58、開口 z −20…−4 → 本地 z 11…27）。
  for (const z of [9, 29]) p.matte.push(solid(57, 59, -0.5, 16, z - 1, z + 1, 0x6b4a30)); p.matte.push(solid(57.3, 58.7, 14, 15.6, 6, 32, 0x7a5638));
  for (const s of [-1, 1]) { const q = createSignX('DAPPLEFERN', 1.5, o); p.letters.push(q.rotateY((s * Math.PI) / 2).translate(58 + s * 0.32, 12.1, 19)); } p.matte.push(solid(57.7, 58.3, 11.6, 14, 11.6, 26.4, 0xe8e3d3));
  return [{ x0: 4, x1: 60, front: -27, back: -112, top: 12 }, { x0: -36, x1: -4, front: -54, back: -98, top: 20 }];
});
import { lettering } from '/@repo/src/props/signLetters.ts';
function createSignX(text: string, height: number, o: BuildingOptions): BufferGeometry { return lettering(text, { x: 0, y: 0, z: 0, height, depth: 0.12, color: 0x2c5a3a }, o.detail); }

// ── 棕櫚 ────────────────────────────────────────────────
function palm(p: Parts, x: number, y: number, z: number, h: number, seed: number): void {
  const lean = [(seeded(seed) - 0.5) * 5, (seeded(seed + 1) - 0.5) * 3] as const, n = 6, pt = (t: number): [number, number, number] => [x + lean[0] * t * t, y + h * t, z + lean[1] * t * t];
  for (let i = 0; i < n; i += 1) p.matte.push(rod(pt(i / n), pt((i + 1) / n), 0.72 - 0.05 * i, 0.68 - 0.05 * i, i % 2 ? 0x84715a : 0x7a6851, 9)); const [cx, cy, cz] = pt(1);
  for (let k = 0; k < 30; k += 1) { const a = (k * 2.39996) % (Math.PI * 2), up = 1 - (k / 30) * 1.75, L = 8.6 + 1.6 * seeded(seed + k), faces: ReturnType<typeof V>[][] = [], side = [-Math.sin(a), Math.cos(a)] as const; let last = V(cx, cy, cz);
    for (let i = 1; i <= 5; i += 1) { const t = i / 5, r = L * t * (0.92 - 0.12 * Math.abs(up)), next = V(cx + Math.cos(a) * r, cy + L * (up * t * 0.8 - 0.62 * t * t), cz + Math.sin(a) * r), w0 = 1.05 * Math.sin(Math.PI * Math.min(1, (i - 1) / 5 + 0.12)), w1 = i === 5 ? 0.05 : 1.05 * Math.sin(Math.PI * (t * 0.86 + 0.12)); for (const s of [-1, 1]) faces.push([last, next, V(next.x + s * side[0] * w1, next.y - w1 * 0.55, next.z + s * side[1] * w1), V(last.x + s * side[0] * w0, last.y - w0 * 0.55, last.z + s * side[1] * w0)]); last = next; }
    p.matte.push(both(faces, k > 24 ? 0x8f7c4c : shade(0x4c6b36, 0.8 + 0.45 * seeded(seed * 3 + k)))); }
}
// ── 4-3 山壁與上面的房子 ───────────────────────────────────────
const bluff = house('bluff', (p, o) => {
  const line = [[0, 0], [-5, 2.6], [-13, 9], [-22, 18], [-29, 23.5], [-36, 25], [-190, 27]] as const, tone = [0x7f7a4c, 0x6b7544, 0x8a8055, 0x737c48, 0x8d8659, 0x7e8650];
  for (const [x0, x1] of [[-68, 420], [-420, -113]] as const) for (let x = x0; x < x1; x += 26) { const w = Math.min(x + 26, x1); p.matte.push(...sweepX(x, w, line, (i) => shade(tone[i]!, 0.93 + 0.14 * seeded(x * 3 + i)))); }
  p.matte.push(both(line.slice(1).map(([z, y], i) => { const [z0, y0] = line[i]!; return y0 === 0 ? [V(-68, 0, z0), V(-68, 0, z), V(-68, y, z)] : [V(-68, 0, z0), V(-68, 0, z), V(-68, y, z), V(-68, y0, z0)]; }), 0x8d8055));
  for (let i = 0; i < 130; i += 1) { const x = -66 + 172 * seeded(i * 7 + 1), t = seeded(i * 5 + 2), z = -2 - 32 * t, y = z > -5 ? -z * 0.5 : z > -13 ? 2.6 + (-z - 5) * 0.8 : z > -22 ? 9 + (-z - 13) : 18 + (-z - 22) * 0.62, r = 1.3 + 1.7 * seeded(i * 11); p.leaves.push(shrub(r, x, Math.min(y, 25) + r * 0.25, z, [0x5f7a3a, 0x7f8a45, 0x4d6a34, 0x9a8f4c, SHRUB_FLOWERS, 0x6d8a3a][i % 6]!, 'low', 900 + i)); }
  for (const [i, [x, w, h, c, roof]] of ([[-50, 30, 19, 0xe4ddcd, 0x6b5b4d], [-14, 28, 14, 0x9db4bd, 0x4b5257], [20, 34, 21, 0xd9c7a3, 0x8a4f38], [60, 30, 15, 0xf0ece2, 0x565c60], [98, 36, 20, 0xc9a58a, 0x5d4a3f]] as const).entries()) {
    const [x0, x1, y, F] = [x - w / 2, x + w / 2, 25, -52], floors = h > 17 ? [y + 1.4, y + 11] : [y + 1.4], win = floors.flatMap((f) => [0.12, 0.4, 0.7].map((t) => [x0 + w * t, x0 + w * (t + 0.2), f, f + 6.6] as const));
    facade(p, 'stucco', [x0, x1, y, y + h], F, c, win, 0xf4f1e8, 5); win.forEach((q, k) => lit(p, q, F, o.lampsLit && (k + i) % 2 === 0)); p.stucco.push(only(block(x0, x1, y, y + h, F - 34, F - 0.02, c), 'left', 'right', 'back')); p.trim.push(solid(x0 - 1.6, x1 + 1.6, y + h, y + h + 1, F - 35, F + 3, roof), solid(x0, x1, y + 9.4, y + 9.9, F, F + 5.5, 0xb9aa8d)); p.steel.push(solid(x0, x1, y + 12.8, y + 13, F + 5.3, F + 5.5, 0xb9bfc0)); p.glass.push(panel(x0, x1, y + 9.9, y + 12.8, F + 5.5, 0xffffff)); }
  for (const [i, [x, z, y, h]] of ([[-60, 10, 0, 40], [-44, 9, 0, 46], [-25, 10, 0, 42], [38, 9, 0, 47], [54, 10, 0, 40], [73, 12, 0, 44], [-32, -44, 25, 34], [3, -46, 25, 30], [42, -44, 25, 36], [80, -45, 25, 32]] as const).entries()) palm(p, x, y, z, h, 40 + i * 9);
  return [{ x0: -68, x1: 420, front: -18, back: -190, top: 24 }];
});
/** 海灘：欄杆、沙、海、救生員瞭望台、陽傘、廁所。原點在木棧道的南緣。 */
const shore = house('shore', (p, o) => {
  const WOOD = 0x8a6a48, sand = 0.14;
  for (let x = -126; x < -68; x += 1) p.matte.push(solid(x + 0.02, x + 0.98, 0, 0.07, -13.75, 0, shade(0xa88b66, 0.92 + 0.14 * seeded(x)))); // 街的盡頭：木棧道蓋過兩邊的人行道
  for (let x = -66; x <= 116; x += 6) if (!(x > -14 && x < -4) && !(x > 50 && x < 60)) p.matte.push(solid(x - 0.22, x + 0.22, 0, 3.4, -0.75, -0.3, WOOD)); for (const [x0, x1] of [[-66, -16], [-0, 48], [60, 116]] as const) for (const y of [1.5, 3.1]) p.matte.push(solid(x0, x1, y, y + 0.4, -0.65, -0.4, shade(WOOD, 1.12)));
  const strips: [number, number, number][] = [[-0.2, 26, 0xdcc79c], [26, 44, 0xd6c091], [44, 54, 0xb39c72], [54, 62, 0x8f7d5c]]; for (const [z0, z1, c] of strips) p.stucco.push(polygons([[V(-420, sand, z1), V(420, sand, z1), V(420, sand, z0), V(-420, sand, z0)]], c));
  for (const [z0, z1, c] of [[62, 67, 0xe8eeec], [67, 84, 0x6ea9ad], [84, 88, 0xdfe9e8], [88, 116, 0x4a909f], [116, 122, 0xe3eceb], [122, 200, 0x36798d], [200, 480, 0x2c6a83], [480, 1500, 0x25597a]] as const) p.enamel.push(polygons([[V(-1500, sand - 0.02, z1), V(1500, sand - 0.02, z1), V(1500, sand - 0.02, z0), V(-1500, sand - 0.02, z0)]], c));
  { const [x, z] = [27, 34], B = 0x7fb2c4, W = 0xf2f0e8; for (const dx of [-4, 4]) for (const dz of [-4, 4]) p.matte.push(bar([x + dx * 1.25, 0, z + dz * 1.25], [x + dx, 8, z + dz], 0.5, 0x9a8a6e)); p.matte.push(solid(x - 6.5, x + 6.5, 8, 8.5, z - 6.5, z + 6.5, 0xa8977a), only(block(x - 4.5, x + 4.5, 8.5, 16, z - 4.5, z + 4.5, B), 'front', 'back', 'left', 'right'), solid(x - 5.6, x + 5.6, 16, 16.7, z - 5.6, z + 5.6, W)); p.glass.push(panel(x - 3.6, x + 3.6, 11.4, 14.8, z + 4.55, 0xffffff)); p.inside.push(panelBack(x - 3.6, x + 3.6, 11.4, 14.8, z - 4.55, 0x26343a)); p.matte.push(bar([x + 6, 8.2, z - 6], [x + 17, 0, z - 6], 2.4, 0xa8977a)); for (const s of [-1, 1]) p.matte.push(bar([x + s * 6.4, 8.5, z - 6.4], [x + s * 6.4, 11.6, z - 6.4], 0.25, W), bar([x + s * 6.4, 11.5, z - 6.4], [x + s * 6.4, 11.5, z + 6.4], 0.25, W)); p.letters.push(lettering('LIFEGUARD', { x: 0, y: 0, z: 0, height: 1.1, depth: 0.06, color: 0xb8402a }, o.detail).rotateY(Math.PI).translate(x, 9.4, z - 4.52)); }
  for (const [i, [x, z]] of ([[-50, 18], [-34, 32], [-20, 20], [-3, 36], [48, 22], [64, 35], [82, 20], [-72, 34]] as const).entries()) { const c = [0xd8573c, 0x2f7fa6, 0xe0b23c, 0x3f8f6a][i % 4]!, a = Array.from({ length: 9 }, (_, k) => (k * Math.PI) / 4), q = (k: number): ReturnType<typeof V> => V(x + 4 * Math.cos(a[k]!), 6.2, z + 4 * Math.sin(a[k]!)); p.trim.push(solid(x - 0.08, x + 0.08, 0, 7.6, z - 0.08, z + 0.08, 0xe8e6de)); for (let k = 0; k < 8; k += 1) p.matte.push(both([[V(x, 7.6, z), q(k), q(k + 1)]], k % 2 ? 0xf2ede0 : c)); p.matte.push(solid(x + 1, x + 3.6, 0.15, 0.22, z - 3, z + 3, shade(c, 1.15))); }
  { const [x0, x1, F, B] = [82, 110, -28, -46], C = 0xe2d6bd; facade(p, 'stucco', [x0, x1, 0, 11], F, C, [[84, 90, 7.4, 9.6], [102, 108, 7.4, 9.6]], 0x6b5b4d, 3, [[92, 95.4, 0, 7.4], [97, 100.4, 0, 7.4]]); for (const x of [92, 97]) p.matte.push(panel(x, x + 3.4, 0, 7.4, F - 0.8, 0x3f6f80)); p.stucco.push(only(block(x0, x1, 0, 11, B, F - 0.02, C), 'left', 'right', 'back')); const m = (F + B) / 2; p.matte.push(...sweepX(x0 - 2, x1 + 2, [[F + 2.4, 10.6], [m, 15.8], [B - 2.4, 10.6]], 0xa4553a), both([[V(x0, 11, F), V(x0, 15.2, m), V(x0, 11, B)], [V(x1, 11, F), V(x1, 15.2, m), V(x1, 11, B)]], C)); letters(p, o, 'RESTROOMS', 96, 9, F, 1, 0x2b4a5a, 0.12); }
  return [{ x0: 82, x1: 110, front: -28, back: -46, top: 14 }];
});
const panelBack = (x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry => plain(polygons([[V(x1, y0, z), V(x0, y0, z), V(x0, y1, z), V(x1, y1, z)]], color));

// ── 4-4 BULKWORTH 的側牆（本地 +X = 關卡的北、正面朝東）、裝卸區、大門、變壓器 ─────────
const bulkWall = house('bulkWall', (p, o) => {
  const [L, R] = [-92, 176], TEAL = 0x12706c, ORANGE = 0xe8822a, SIDING = 0x98948a, CON = 0xcdc0a6;
  const doors = [[-62, 3.4, 7.2], [-6, 10, 10.4], [26, 3.4, 7.2]] as const;
  p.stone.push(wall([L, R, 0, 4.3], 0.25, 0x74685a, doors.map(([x, w]) => [x - w / 2, x + w / 2, 0, 4.3]), 1)); p.stone.push(only(block(L, R, 4.3, 4.6, 0, 0.42, 0xaea38f), 'front', 'up', 'down'));
  for (let x = L; x < R; x += 22) { const e = Math.min(R, x + 22), t = shade(CON, 0.94 + 0.1 * seeded(x)), hole = doors.filter(([c, w]) => c + w / 2 > x && c - w / 2 < e).map(([c, w, h]) => [Math.max(x, c - w / 2), Math.min(e, c + w / 2), 4.6, h] as const); p.stucco.push(wall([x + 0.08, e - 0.08, 4.6, 8.7], 0.12, t, hole, 1), wall([x + 0.08, e - 0.08, 8.85, 13], 0.12, shade(t, 0.98), hole.filter(([, , , h]) => h > 8.85).map(([a, b, , h]) => [a, b, 8.85, h] as const), 1)); }
  for (let x = L; x < R; x += 1.2) p.metal.push(polygons([[V(x, 13, 0), V(x + 0.72, 13, 0), V(x + 0.72, 30, 0), V(x, 30, 0)], [V(x + 0.72, 13, 0), V(x + 0.82, 13, 0.16), V(x + 0.82, 30, 0.16), V(x + 0.72, 30, 0)], [V(x + 0.82, 13, 0.16), V(x + 1.1, 13, 0.16), V(x + 1.1, 30, 0.16), V(x + 0.82, 30, 0.16)], [V(x + 1.1, 13, 0.16), V(x + 1.2, 13, 0), V(x + 1.2, 30, 0), V(x + 1.1, 30, 0.16)]], shade(SIDING, 0.97 + 0.05 * seeded(Math.floor(x / 3)))));
  p.trim.push(solid(L, R, 18.6, 19.2, 0, 0.36, ORANGE), solid(L, R, 19.2, 24.4, 0, 0.32, TEAL), solid(L, R, 29.4, 30.2, -1, 0.5, 0x57524a)); letters(p, o, 'BULKWORTH', -58, 20, 0.32, 3.6, 0xf6efdc, 0.35, 0.2);
  // 廠商收貨門（捲門開一半）、兩扇逃生門、壁燈、落水管。
  room(p, -10.9, -1.1, -1, -26, 11, COOL, { shelves: false, walls: 0x9a958a, floor: 0x8d877c }); for (let y = 6.6; y < 10.4; y += 0.45) p.metal.push(only(block(-11, -1, y, y + 0.4, -0.7, -0.55, 0xb4b6b2), 'front', 'down')); p.trim.push(solid(-11.5, -11, 0, 10.8, 0, 0.45, 0xd9a21f), solid(-1, -0.5, 0, 10.8, 0, 0.45, 0xd9a21f), solid(-11.5, -0.5, 10.4, 10.9, 0, 0.45, 0xd9a21f)); letters(p, o, 'RECEIVING', -6, 11.4, 0.12, 1.15, 0x2b2a28, 0.1);
  for (const x of [-62, 26]) p.metal.push(panel(x - 1.7, x + 1.7, 0, 7.2, -0.7, 0x7d3a2f), solid(x - 1.2, x + 1.2, 3.1, 3.35, -0.66, -0.4, 0xb9b7af));
  for (let x = L + 14; x < R; x += 44) { p.metal.push(solid(x - 0.8, x + 0.8, 15.6, 16.6, 0, 0.9, 0x3a3d3e)); p.inside.push(glowing(panel(x - 0.6, x + 0.6, 15.7, 16.2, 0.92, 0xffffff), o.lampsLit ? [3, 2.6, 1.8] : [0.6, 0.6, 0.55])); p.metal.push(only(block(x + 18, x + 18.6, 0.4, 29, 0.16, 0.7, 0x8f8b80), 'front', 'left', 'right')); }
  // 消防通道的牌子：路緣旁邊一根一根。
  for (const x of [-80, -46, 22, 66]) { p.metal.push(solid(x - 0.09, x + 0.09, 0, 7.4, 8.6, 8.78, 0x9aa09d)); p.trim.push(solid(x - 0.85, x + 0.85, 5, 7.4, 8.78, 8.84, 0xf4f2ec)); letters(p, o, 'NO PARKING', x, 6.7, 8.84, 0.24, 0xb3261e, 0.02); letters(p, o, 'FIRE', x, 6.05, 8.84, 0.42, 0xb3261e, 0.02); letters(p, o, 'LANE', x, 5.4, 8.84, 0.42, 0xb3261e, 0.02); }
  p.metal.push(only(block(12, 15, 0, 5, 0.3, 1.8, 0xb9bcb6), 'front', 'left', 'right', 'up'), solid(16, 17.2, 1, 4.4, 0.3, 1, 0x8e938f)); p.stucco.push(only(block(L, R, 0, 29.4, -140, -0.05, CON), 'right', 'back')); p.gravel.push(only(block(66, R, 28, 28.2, -140, -1, 0xd9d8d0), 'up'), only(block(L, 12, 28, 28.2, -140, -80, 0xd9d8d0), 'up'), only(block(-13, 66, 28, 28.2, -140, -1, 0xd9d8d0), 'up'));
  return [{ x0: L, x1: R, front: 0, back: -140, top: 30 }];
});
const bulkYard = house('bulkYard', (p, o) => {
  // 大門：兩扇，鐵框＋直條；兩側的門柱。
  for (const x of [0.4, 20.1, 39.8]) if (x !== 20.1) p.metal.push(solid(x - 0.35, x + 0.35, 0, 9, -45.4, -44.7, 0x6f7472)); for (const [a, b] of [[0.9, 20], [20.2, 39.3]] as const) { for (const y of [0.5, 4.3, 8.1]) p.metal.push(solid(a, b, y, y + 0.25, -45.15, -44.9, 0x7d8280)); for (let x = a; x <= b + 0.01; x += 0.62) p.metal.push(only(block(x - 0.06, x + 0.06, 0.5, 8.3, -45.1, -44.98, 0x868b89), 'front', 'left', 'right')); const m = (a + b) / 2; p.trim.push(solid(m - 3, m + 3, 4.6, 7.4, -44.9, -44.8, 0xf4f2ec)); letters(p, o, 'FIRE LANE', m, 6.2, -44.8, 0.72, 0xb3261e, 0.03); letters(p, o, 'KEEP CLEAR', m, 5.1, -44.8, 0.6, 0xb3261e, 0.03); }
  // 倒進碼頭的兩台貨櫃拖車。
  for (const [z, c] of [[-86, 0xe9e8e2], [-104, 0xdcdfe0]] as const) { p.trim.push(solid(-8, 40, 4, 13.4, z - 4.2, z + 4.2, c)); p.metal.push(solid(-6, 38, 3.2, 4, z - 1.6, z + 1.6, 0x34383a)); for (const x of [-3, 2]) for (const s of [-1, 1]) p.matte.push(cylinder(1.65, 1.65, 1, 0, -0.5, 0, 0x1c1c1c, 18).rotateX(Math.PI / 2).translate(x, 1.65, z + s * 3.4)); for (const s of [-1, 1]) p.metal.push(solid(29, 29.5, 0, 4, z + s * 2.6 - 0.3, z + s * 2.6 + 0.3, 0x55595a)); }
  // 變壓器。
  p.enamel.push(solid(29.6, 37.4, 0.75, 6.4, -13.4, -8.2, 0x4d6b52), solid(29.3, 37.7, 6.4, 6.7, -13.7, -7.9, 0x466349)); p.metal.push(panel(30.2, 33.3, 1.2, 6, -8.16, 0x57765c), panel(33.7, 36.8, 1.2, 6, -8.16, 0x57765c)); p.trim.push(panel(34.4, 36.1, 3.6, 4.9, -8.12, 0xe6b422)); for (let z = -13; z < -8.4; z += 0.5) p.metal.push(solid(29.1, 29.6, 1.4, 5.6, z, z + 0.16, 0x3f5a44));
  return [];
}, 0);
const bulkSide = { baseFt: 0, create: (o: BuildingOptions) => { const g = bulkYard.create(o), w = house('bulkWall', () => [], 0).create(o), side = bulkWall.create(o), front = createClubFront(o); void w; side.rotation.y = Math.PI / 2; side.position.set(-9.9 * 0.3048, 0.5 * 0.3048, 0); front.position.set(-76.9 * 0.3048, 0.5 * 0.3048, 92 * 0.3048); g.add(side, front); return g; } };

// ── 4-5 餐廳街：一排兩層樓的店 ─────────────────────────────────────
interface Shop { w: number; h: number; kind: 'brick' | 'stucco'; color: number; trim: number; cloth?: readonly [number, ...number[]]; sign: string; board: number; ink: number; ups: number; light?: Rgb }
function shops(p: Parts, o: BuildingOptions, x0: number, list: readonly Shop[], tables: readonly number[]): BuildingBlock[] {
  let x = x0; const blocks: BuildingBlock[] = [];
  for (const [i, s] of list.entries()) {
    const [a, b] = [x, x + s.w], door: readonly [number, number, number, number] = i % 2 ? [b - 6.4, b - 2.2, 0, 8.2] : [a + 2.2, a + 6.4, 0, 8.2], win: readonly [number, number, number, number] = i % 2 ? [a + 2, b - 7.4, 1.7, 9.4] : [a + 7.4, b - 2, 1.7, 9.4], gap = s.w / s.ups, ups = Array.from({ length: s.ups }, (_, k) => [a + gap * (k + 0.5) - 1.7, a + gap * (k + 0.5) + 1.7, 15.2, 21.4] as const);
    facade(p, s.kind, [a, b, 0, s.h], 0, s.color, [win, ...ups], s.trim, 4.4, [door]); glassDoor(p, door[0], door[1], 8.2, -0.7, s.trim, i % 2 ? door[0] + 0.7 : door[1] - 0.7); room(p, a + 0.6, b - 0.6, -1.2, -24, 11.6, s.light ?? WARM, { shelves: i % 3 === 0, walls: [0xc8a27a, 0xb9c0a8, 0xd9b48c][i % 3]!, floor: 0x7a5638 });
    ups.forEach((q, k) => { lit(p, q, 0, o.lampsLit && seeded(i * 5 + k) > 0.42); p.trim.push(solid(q[0] - 0.3, q[1] + 0.3, q[2] - 0.45, q[2], 0, 0.45, shade(s.trim, 1.3)), solid(q[0] - 0.25, q[1] + 0.25, q[3], q[3] + 0.6, 0, 0.3, shade(s.trim, 1.3))); });
    p.trim.push(solid(a + 1, b - 1, 12.6, 14.4, 0, 0.5, s.board), solid(a, b, s.h - 1.5, s.h, -0.5, 1, shade(s.color, 0.8)), solid(a, b, s.h, s.h + 0.5, -1, 1.4, shade(s.trim, 1.2))); letters(p, o, s.sign, (a + b) / 2, 12.95, 0.5, 1.15, s.ink, 0.18, 0.22); if (s.cloth) { const n = p.matte.length; awning(p, a + 1.2, b - 1.2, s.cloth, o.detail); void n; }
    p[s.kind].push(only(block(a, b, 0, s.h, -60, -0.02, s.color), 'left', 'right', 'back')); p.gravel.push(only(block(a, b, s.h - 2.2, s.h - 2, -60, -0.8, 0xbdb8aa), 'up')); if (i % 2) airConditioner(p, (a + b) / 2, s.h - 2, -20 - 6 * (i % 3), 8, 'low'); else roofVent(p, (a + b) / 2 + 3, s.h - 2, -14, 0.7, 'low');
    for (const dx of [0.6, s.w - 0.6]) { p.metal.push(solid(a + dx - 0.25, a + dx + 0.25, 10.4, 11.6, 0, 0.7, 0x2a2c2d)); p.inside.push(glowing(panel(a + dx - 0.2, a + dx + 0.2, 10.5, 11.3, 0.72, 0xffffff), o.lampsLit ? [4, 2.7, 1.2] : [0.5, 0.45, 0.35])); }
    blocks.push({ x0: a, x1: b, front: 0, back: -60, top: s.h }); x = b;
  }
  for (const t of tables) { cafeTable(p, t, o.detail); pottedShrub(p, t + 4.2, 1.4, 0.9, 0x4a3a30, 0x4a7440, 'low', Math.round(t) + 500); }
  return blocks;
}
const C = { brick: 0x9a5a42, buff: 0xc2a57c, cream: 0xe6dbc2, sage: 0x8f9d84, slate: 0x5b6872, white: 0xe9e5da, ochre: 0xc98f4a, plum: 0x6f4650, blue: 0x3f5f78 };
const dineSouth = house('dineSouth', (p, o) => shops(p, o, -138, [
  { w: 28, h: 26, kind: 'brick', color: C.brick, trim: 0x2f3432, sign: 'BAKERY', board: 0xe6dbc2, ink: 0x7a3a28, ups: 3, cloth: [0xe3dcc6, 0x9a4a38] }, { w: 32, h: 29, kind: 'stucco', color: C.sage, trim: 0x33403a, sign: 'WINE BAR', board: 0x33403a, ink: 0xe9d9a8, ups: 4 }, { w: 26, h: 25, kind: 'brick', color: C.buff, trim: 0x3a2f28, sign: 'TACOS', board: 0xc2542f, ink: 0xf6ead0, ups: 3, cloth: [0xc2542f] },
  { w: 44, h: 30, kind: 'stucco', color: 0xd8a878, trim: 0x3d4a35, sign: 'OSTERIA TREMOLINA', board: 0x3d4a35, ink: 0xf2e6c8, ups: 5, cloth: [0x4c6040] },
  { w: 26, h: 26, kind: 'brick', color: 0x7f4a3a, trim: 0x23282a, sign: 'BOOKS', board: 0x23282a, ink: 0xe8c987, ups: 3 }, { w: 30, h: 28, kind: 'stucco', color: C.cream, trim: 0x2f5a6a, sign: 'GELATO', board: 0x2f5a6a, ink: 0xf6efdc, ups: 3, cloth: [0xf0ead8, 0x2f7f96] }, { w: 28, h: 25, kind: 'brick', color: C.brick, trim: 0x35302c, sign: 'BARBER', board: 0xe9e5da, ink: 0x2b3a4a, ups: 3 }, { w: 34, h: 30, kind: 'stucco', color: C.slate, trim: 0xe0dacb, sign: 'TEA HOUSE', board: 0xe0dacb, ink: 0x39454d, ups: 4, cloth: [0x39454d] }, { w: 40, h: 26, kind: 'brick', color: C.buff, trim: 0x3a2f28, sign: 'MUSIC', board: 0x3a2f28, ink: 0xf0d9a0, ups: 5 }], [-104, 12, 76]));
const dineNorth = house('dineNorth', (p, o) => shops(p, o, -150, [
  { w: 34, h: 27, kind: 'brick', color: C.buff, trim: 0x2f3432, sign: 'FLORIST', board: 0x3f5a48, ink: 0xf0e8d0, ups: 4, cloth: [0x3f5a48] }, { w: 28, h: 30, kind: 'stucco', color: C.white, trim: 0x2b2f33, sign: 'GALLERY', board: 0x2b2f33, ink: 0xf2efe6, ups: 3 }, { w: 30, h: 25, kind: 'brick', color: 0x7f4a3a, trim: 0x31403a, sign: 'PIZZA', board: 0xb23a2a, ink: 0xf8ecd2, ups: 3, cloth: [0xb23a2a, 0xefe6d2] }, { w: 32, h: 28, kind: 'stucco', color: C.ochre, trim: 0x3a2a22, sign: 'RAMEN', board: 0x231f1e, ink: 0xf2b25a, ups: 4 },
  { w: 26, h: 31, kind: 'brick', color: C.brick, trim: 0x20262a, sign: 'TAILOR', board: 0x20262a, ink: 0xdccfae, ups: 3 }, { w: 36, h: 26, kind: 'stucco', color: 0xa9bcc0, trim: 0x38464c, sign: 'CAFE', board: 0x38464c, ink: 0xf4ecd8, ups: 4, cloth: [0xe9e2cf, 0x5b7f8a] }, { w: 30, h: 29, kind: 'brick', color: C.buff, trim: 0x4a2f28, sign: 'NOODLE BAR', board: 0x7a2e2a, ink: 0xf6e9c8, ups: 3 }, { w: 34, h: 25, kind: 'stucco', color: C.plum, trim: 0xe4d9c4, sign: 'RECORDS', board: 0xe4d9c4, ink: 0x5a3540, ups: 4 }, { w: 38, h: 28, kind: 'brick', color: C.brick, trim: 0x2f3432, sign: 'HARDWARE', board: 0x2f3f4f, ink: 0xf1ead8, ups: 4, cloth: [0x2f3f4f] }], [-20, 52]));
/** 戶外座位：平台、靠車道那一側與兩端的木箱花台、柱子與燈串。原點是平台中央的路面。 */
const parklet = house('parklet', (p, o) => {
  const W = 0x9a6d43, D = 0x6a4a30; for (let x = -16; x < 16; x += 0.8) p.matte.push(solid(x + 0.03, x + 0.77, 0.36, 0.52, -3, 3.05, shade(W, 0.88 + 0.2 * seeded(x * 9)))); p.matte.push(solid(-16, 16, 0.05, 0.36, -3, -2.8, D));
  const box = (x0: number, x1: number, z0: number, z1: number, seed: number): void => { p.matte.push(solid(x0, x1, 0.5, 2.6, z0, z1, shade(D, 1.15))); for (const y of [1.1, 1.8]) p.matte.push(only(block(x0 - 0.02, x1 + 0.02, y, y + 0.06, z0 - 0.02, z1 + 0.02, shade(D, 0.6)), 'front', 'back', 'left', 'right')); const n = Math.max(1, Math.round((x1 - x0) / 1.5)); for (let i = 0; i < n; i += 1) p.leaves.push(shrub(0.72, x0 + ((x1 - x0) * (i + 0.5)) / n, 2.95, (z0 + z1) / 2, [0x4a7440, 0x6d8a3a, SHRUB_FLOWERS][(seed + i) % 3]!, 'low', seed * 31 + i)); };
  for (let x = -16; x < 16; x += 8) box(x + 0.1, x + 7.9, -3, -1.8, Math.round(x) + 40); box(-16, -14.8, -1.7, 1.6, 3); box(14.8, 16, -1.7, 1.6, 5);
  for (const x of [-15.7, -7.9, 0, 7.9, 15.7]) for (const z of [-2.7, 2.7]) p.matte.push(solid(x - 0.2, x + 0.2, 0.5, 9.4, z - 0.2, z + 0.2, D)); for (const z of [-2.7, 2.7]) p.matte.push(solid(-16, 16, 9.2, 9.7, z - 0.18, z + 0.18, D)); for (const x of [-15.7, -7.9, 0, 7.9, 15.7]) p.matte.push(solid(x - 0.14, x + 0.14, 9.3, 9.7, -2.9, 2.9, D));
  for (let k = 0; k < 4; k += 1) for (let i = 0; i <= 8; i += 1) { const t = i / 8, x = -15.7 + k * 7.85 + 7.85 * t, z = (k % 2 ? -1 : 1) * (2.6 - 5.2 * t); p.inside.push(glowing(cylinder(0.11, 0.11, 0.24, x, 8.6 - 1.1 * 4 * t * (1 - t) + 0.4, z, 0xffffff, 8), o.lampsLit ? [7, 4.4, 1.7] : [1, 0.9, 0.7])); }
  for (const x of [-11.6, -4, 4, 11.6]) { p.trim.push(solid(x - 1.5, x + 1.5, 2.9, 3.05, -0.9, 1.3, 0xd8d2c2), solid(x - 0.1, x + 0.1, 0.5, 2.9, 0.1, 0.3, 0x2a2c2d)); for (const s of [-1, 1]) p.trim.push(solid(x + s * 2.5 - 0.7, x + s * 2.5 + 0.7, 1.9, 2.05, -0.5, 0.9, 0x3d4a35), solid(x + s * 3.1 - 0.08, x + s * 3.1 + 0.08, 2, 3.5, -0.5, 0.9, 0x3d4a35), solid(x + s * 2.5 - 0.5, x + s * 2.5 + 0.5, 0.5, 1.9, -0.05, 0.1, 0x2a2c2d)); p.inside.push(glowing(cylinder(0.12, 0.14, 0.3, x, 3.05, 0.2, 0xffffff, 8), o.lampsLit ? [6, 3.4, 1] : [0.8, 0.7, 0.5])); }
  for (const x of [-19.75, 19.75]) { p.stone.push(solid(x - 0.25, x + 0.25, 0, 0.34, -1.1, 1.9, 0xc9c4b6)); p.matte.push(solid(x - 0.26, x + 0.26, 0.1, 0.22, -0.5, 0.3, 0xe0a81c)); } for (const x of [-16.6, 16.6]) { p.matte.push(cylinder(0.16, 0.16, 3.5, x, 0, -2.9, 0xe2662a, 10), cylinder(0.17, 0.17, 0.4, x, 2.4, -2.9, 0xf4f1e6, 10), cylinder(0.17, 0.17, 0.4, x, 3, -2.9, 0xf4f1e6, 10)); }
  return [];
}, 0);

// ── 4-6 機場：圍籬、滑行道燈、停機坪、航廈、塔台；票亭；接駁車 ─────────────────
const airfield = house('airfield', (p) => {
  const F = 0x9ba19e; for (let x = -103; x <= 157; x += 10) p.metal.push(solid(x - 0.14, x + 0.14, 0, 8.2, 3.86, 4.14, F), bar([x, 8.1, 4], [x, 9.2, 3.2], 0.12, F)); for (const y of [0.4, 8]) p.metal.push(solid(-103, 157, y, y + 0.14, 3.94, 4.06, F)); for (let x = -103; x < 157; x += 1) p.metal.push(bar([x, 0.4, 4], [x + 0.9, 8, 4], 0.035, F), bar([x + 0.9, 0.4, 4], [x, 8, 4], 0.035, F)); for (const [y, z] of [[8.45, 3.75], [8.8, 3.5], [9.15, 3.25]] as const) p.metal.push(solid(-103, 157, y, y + 0.05, z - 0.03, z + 0.03, 0xb9bfbc));
  const spot = (x: number, y: number, z: number, r: number, c: Rgb): void => { p.inside.push(glowing(cylinder(r, r, r * 2, x, y, z, 0xffffff, 8), c)); };
  for (let x = -300; x <= 340; x += 32) { spot(x, 0.6, -60, 0.35, [0.5, 1.6, 9]); spot(x, 0.6, -108, 0.35, [0.5, 1.6, 9]); } for (let x = -400; x <= 500; x += 40) { spot(x, 0.6, -330, 0.7, [6, 5.4, 4]); spot(x + 20, 0.6, -390, 0.7, [6, 5.4, 4]); }
  p.gravel.push(solid(-420, 420, 0.05, 0.1, -104, -64, 0x5b5b58), solid(-420, 420, 0.05, 0.1, -250, -150, 0x6e6c66), solid(-420, 420, 0.05, 0.1, -388, -332, 0x4d4d4b));
  // 停機坪上的兩架飛機（不寫任何航空公司）。
  for (const [x, z, stripe] of [[-8, -196, 0x2f6d94], [150, -204, 0xb8552f], [-170, -200, 0x3f7f5a]] as const) { const R = 6.4, W = 0xe9ebec; p.enamel.push(cylinder(R, R, 92, 0, -46, 0, W, 24).rotateZ(Math.PI / 2).translate(x, 13, z), cylinder(0.8, R, 16, 0, 0, 0, W, 24).rotateZ(Math.PI / 2).translate(x - 46, 13, z), cylinder(1.4, R, 26, 0, 0, 0, W, 24).rotateZ(-Math.PI / 2).translate(x + 46, 13.6, z)); p.trim.push(both([[V(x + 52, 17, z), V(x + 72, 17, z), V(x + 78, 40, z), V(x + 68, 40, z)]], stripe), both([[V(x + 58, 16, z), V(x + 70, 16, z), V(x + 78, 18, z + 20), V(x + 72, 18, z + 20)], [V(x + 58, 16, z), V(x + 70, 16, z), V(x + 78, 18, z - 20), V(x + 72, 18, z - 20)], [V(x - 12, 10, z), V(x + 14, 10, z), V(x + 34, 14, z + 56), V(x + 24, 14, z + 56)], [V(x - 12, 10, z), V(x + 14, 10, z), V(x + 34, 14, z - 56), V(x + 24, 14, z - 56)]], 0xc9ced0)); for (let k = -40; k < 44; k += 3.4) p.inside.push(glowing(panel(x + k, x + k + 1, 14.2, 15.6, z + R + 0.05, 0xffffff), [2.2, 1.8, 1.1])); p.trim.push(panel(x - 45, x + 45, 11.6, 12.6, z + R + 0.04, stripe)); p.metal.push(solid(x - 38, x - 37, 0, 8, z - 0.5, z + 0.5, 0x8a8f91), solid(x + 6, x + 7, 0, 8, z + 8, z + 9, 0x8a8f91)); }
  // 航廈與塔台。
  p.stucco.push(solid(-320, 260, 0, 44, -330 - 200, -300 - 160, 0x8a8f94)); p.trim.push(solid(-330, 270, 44, 49, -540, -448, 0xb9bfc4)); for (let x = -316; x < 256; x += 12) p.inside.push(glowing(panel(x, x + 10.6, 14, 38, -459.8, 0xffffff), seeded(x) > 0.2 ? [1.9, 1.75, 1.35] : [0.9, 0.95, 0.95])); for (let x = -300; x < 250; x += 70) p.stucco.push(solid(x, x + 12, 14, 26, -458, -400, 0x9aa0a5));
  { const [x, z] = [96, -420]; p.stone.push(cylinder(8, 11, 128, x, 0, z, 0xc6c2b8, 20)); p.trim.push(cylinder(17, 12, 8, x, 128, z, 0xdad7ce, 20), cylinder(15, 18, 3, x, 148, z, 0xdad7ce, 20)); p.inside.push(glowing(cylinder(18, 16, 12, x, 136, z, 0xffffff, 20), [0.55, 0.8, 0.85])); spot(x, 152, z, 1.2, [9, 0.6, 0.4]); p.metal.push(solid(x - 0.3, x + 0.3, 151, 172, z - 0.3, z + 0.3, 0x8a8f91)); }
  return [];
});
const booth = house('booth', (p, o) => {
  const W = 0xd9dcd8, B = 0x2f5f86; // 票亭、車道上的棚子、出口的欄杆、入口的取票機。
  facade(p, 'stucco', [-3.6, 3.6, 0, 8.4], 1.6, W, [[-3, 3, 3.2, 7.4]], 0x2b2f33, 3); p.stucco.push(only(block(-3.6, 3.6, 0, 8.4, -1.6, 1.55, W), 'left', 'right', 'back')); p.inside.push(glowing(panelBack(-3, 3, 3.2, 7.4, -1.62, 0xffffff), [2.1, 1.8, 1.2]), glowing(panel(-3, 3, 3.2, 7.4, 0.4, 0xffffff), [1.6, 1.4, 1])); p.trim.push(solid(-4.2, 4.2, 8.4, 9, -2.2, 2.2, B));
  for (const x of [-4.4, 4.4]) p.metal.push(solid(x - 0.4, x + 0.4, 0, 14.5, -0.4, 0.4, 0xb9bdb9)); p.trim.push(solid(-6, 6, 14.5, 17, -16, 14, 0xe6e8e4), solid(-6.1, 6.1, 15, 16.5, -16.1, 14.1, B)); for (const z of [-9, 9]) for (const x of [-3, 3]) p.inside.push(glowing(block(x - 1.4, x + 1.4, 14.42, 14.5, z - 0.5, z + 0.5, 0xffffff), [5, 4.7, 4]));
  for (const [text, z, x, turn] of [['EXIT', -8.7, 6.14, 90], ['LONG TERM PARKING', -1, -6.14, -90]] as const) p.letters.push(lettering(text, { x: 0, y: 0, z: 0, height: 1.05, depth: 0.08, color: 0xf6f4ec }, o.detail).rotateY((turn * Math.PI) / 180).translate(x, 15.2, z));
  // 欄杆：出口的（西）與入口的（東），都抬著。
  for (const [x, s] of [[-5.2, -1], [26, 1]] as const) { p.trim.push(solid(x - 0.55, x + 0.55, 0.5, 3.8, s * 0.9 - 0.55, s * 0.9 + 0.55, 0xe0a81c), bar([x, 3.4, s * 1.2], [x, 12.6, s * 4.6], 0.32, 0xf2efe6)); for (let k = 0; k < 4; k += 1) p.trim.push(bar([x, 4.4 + k * 2.1, s * (1.57 + k * 0.776)], [x, 5.4 + k * 2.1, s * (1.94 + k * 0.776)], 0.35, 0xb3261e)); }
  p.metal.push(solid(21, 22.2, 0.5, 5, 0.3, 1.5, 0x2f5f86)); p.inside.push(glowing(panel(21.2, 22, 3.6, 4.6, 1.52, 0xffffff), [0.8, 2.4, 1.2])); // 入口的取票機
  return [];
});
/** 接駁車：25 ft，車頭朝西。 */
const shuttle = house('shuttle', (p, o) => {
  const W = 0xe7e9e8, B = 0x2f6d94; p.enamel.push(solid(-12.4, 12.5, 1.3, 9.6, -4, 4, W), solid(-12.2, 12.3, 9.6, 10, -3.7, 3.7, 0xcfd3d2)); p.trim.push(solid(-12.44, 12.54, 2.2, 3.3, -4.03, 4.03, B), solid(-3, 9, 10, 10.8, -2, 2, 0xdfe2e0));
  for (const s of [-1, 1]) { const f = s > 0 ? panel : panelBack; for (let x = -8.4; x < 11; x += 3.9) p.inside.push(glowing(f(x, x + 3.5, 4.8, 8.4, s * 4.04, 0xffffff), [1.15, 1.05, 0.8])); for (const x of [-8.4, 7.6]) p.matte.push(cylinder(1.45, 1.45, 0.8, 0, -0.4, 0, 0x17181a, 20).rotateX(Math.PI / 2).translate(x, 1.45, s * 3.7), cylinder(0.7, 0.7, 0.82, 0, -0.41, 0, 0x9aa09e, 14).rotateX(Math.PI / 2).translate(x, 1.45, s * 3.7)); p.inside.push(glowing(cylinder(0.42, 0.42, 0.12, 0, 0, 0, 0xffffff, 12).rotateZ(Math.PI / 2).translate(-12.42, 2.7, s * 3), [9, 8.4, 7])); p.inside.push(glowing(block(12.48, 12.56, 2.6, 3.8, s * 3.2 - 0.35, s * 3.2 + 0.35, 0xffffff), [4, 0.25, 0.15])); p.metal.push(solid(-13.2, -12.4, 5.6, 7.4, s * 4.4 - 0.25, s * 4.4 + 0.25, 0x1c1e20)); }
  p.inside.push(plain(polygons([[V(-12.46, 4.3, -3.6), V(-12.46, 4.3, 3.6), V(-12.46, 8.2, 3.6), V(-12.46, 8.2, -3.6)]], 0x39464c)), glowing(polygons([[V(-12.48, 8.5, -3), V(-12.48, 8.5, 3), V(-12.48, 9.4, 3), V(-12.48, 9.4, -3)]], 0xffffff), [0.12, 0.1, 0.05]));
  p.letters.push(lettering('SHUTTLE', { x: 0, y: 0, z: 0, height: 0.62, depth: 0.03, color: 0xffb03a }, o.detail).rotateY(-Math.PI / 2).translate(-12.5, 8.64, 0)); for (const s of [0, Math.PI]) p.letters.push(lettering('AIRPORT SHUTTLE', { x: 0, y: 0, z: 0, height: 0.8, depth: 0.03, color: 0xf6f4ec }, o.detail).rotateY(s).translate(1, 2.36, s ? -4.05 : 4.05));
  return [{ x0: -12.5, x1: 12.5, front: 4, back: -4, top: 10 }];
}, 0);

// ── 4-7 PICKLE ROCKET：折板屋頂的得來速 ─────────────────────────────
const pickle = house('pickle', (p, o) => {
  const [X, B] = [18, -56], RED = 0xcf4a2c, W = 0xf2ead6, GREEN = 0x5f9a3c, folds = 6, step = (2 * X + 10) / folds, edge = Array.from({ length: folds * 2 + 1 }, (_, i) => [-X - 5 + (i * step) / 2, i % 2 ? 17.4 : 12.4] as const);
  edge.slice(1).forEach(([x, y], i) => { const [a, ya] = edge[i]!; p.trim.push(both([[V(a, ya, 7), V(x, y, 7), V(x, y, B - 3), V(a, ya, B - 3)]], i % 2 ? 0xe9e2cf : 0xf3ecdb), polygons([[V(a, ya - 1.1, 7.05), V(x, y - 1.1, 7.05), V(x, y + 0.2, 7.05), V(a, ya + 0.2, 7.05)]], RED), polygons([[V(x, y - 1.1, B - 3.05), V(a, ya - 1.1, B - 3.05), V(a, ya + 0.2, B - 3.05), V(x, y + 0.2, B - 3.05)]], RED)); p.trim.push(both([[V(a, 11.4, 0.01), V(x, 11.4, 0.01), V(x, y - 0.1, 0.01), V(a, ya - 0.1, 0.01)]], W)); });
  facade(p, 'stucco', [-X, X, 0, 12], 0, W, [[-16, -3.4, 1.2, 10.4], [3.4, 16, 1.2, 10.4]], RED, 4.2, [[-2.6, 2.6, 0, 9.6]]); glassDoor(p, -2.5, 0, 9.4, -0.7, RED, -0.3); glassDoor(p, 0, 2.5, 9.4, -0.7, RED, 0.3); room(p, -X + 0.6, X - 0.6, -1.2, -28, 11.4, [2.6, 2.1, 1.35], { shelves: false, walls: 0xe8b84a, floor: 0xb8b2a4 });
  // 東牆（面向點餐車道）與北牆（取餐窗，凸出來到車道邊）。
  p.stucco.push(only(block(-X, X, 0, 12, B, -0.02, W), 'left', 'right', 'back')); for (const s of [-1, 1]) { p.enamel.push(solid(s * X - 0.12, s * X + 0.12, 0, 3.6, B, 0, GREEN)); for (let z = -8; z > B + 8; z -= 13) { p.inside.push(glowing(polygons([[V(s * (X + 0.05), 4.4, z + s * 4), V(s * (X + 0.05), 4.4, z - s * 4), V(s * (X + 0.05), 10, z - s * 4), V(s * (X + 0.05), 10, z + s * 4)]], 0xffffff), [1.5, 1.15, 0.7])); p.trim.push(solid(s * X - 0.3, s * X + 0.3, 10, 10.5, z - 4.3, z + 4.3, RED), solid(s * X - 0.3, s * X + 0.3, 4, 4.4, z - 4.3, z + 4.3, RED)); } }
  p.stucco.push(solid(-9, 3, 0, 10, B - 2.4, B, GREEN)); p.trim.push(solid(-9.6, 3.6, 9.8, 10.8, B - 6, B, RED)); p.inside.push(glowing(panelBack(-6, 0, 3.4, 7.6, B - 2.44, 0xffffff), [2.6, 2.1, 1.3])); p.letters.push(lettering('PICK UP', { x: 0, y: 0, z: 0, height: 0.85, depth: 0.1, color: 0xfff3d6 }, o.detail).rotateY(Math.PI).translate(-3, 8.4, B - 2.42));
  p.trim.push(solid(-13, 13, 19.4, 24, 3.2, 4, GREEN), solid(-9, -8.4, 14, 19.4, 3.3, 3.9, 0x8a8f91), solid(8.4, 9, 14, 19.4, 3.3, 3.9, 0x8a8f91)); letters(p, o, 'PICKLE ROCKET', 0, 20.3, 4, 2.7, 0xfff3d6, 0.4);
  // 路邊的醃黃瓜火箭。
  { const [x, z] = [27.5, -14], up = 27, rot = -0.42, place = (g: BufferGeometry): BufferGeometry => g.rotateZ(rot).translate(x, up, z), P = [[0.2, 9], [1.5, 7.4], [2.35, 5], [2.75, 2], [2.8, -2], [2.45, -5], [1.6, -7]] as const; p.metal.push(cylinder(0.45, 0.6, up - 6, x - 1.6, 0, z, 0x8a8f91, 14)); P.slice(1).forEach(([r, y], i) => { const [r0, y0] = P[i]!; p.enamel.push(place(cylinder(r0, r, y0 - y, 0, y, 0, i % 2 ? GREEN : shade(GREEN, 1.1), 20))); }); for (let k = 0; k < 3; k += 1) { const a = (k * 2 * Math.PI) / 3 + 0.5, q = (r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r); p.trim.push(place(both([[q(2, -2.6), q(4.8, -8.4), q(1.5, -7)]], RED))); } p.inside.push(place(glowing(cylinder(1.35, 0.15, 4.6, 0, -11.8, 0, 0xffffff, 14), [6, 2.6, 0.5])), place(glowing(cylinder(0.95, 0.95, 0.3, 0, 0, 0, 0xffffff, 16).rotateX(Math.PI / 2).translate(0, 3, 2.62), [1.6, 2.4, 2.6]))); }
  return [{ x0: -X, x1: X, front: 0, back: B - 2.4, top: 15 }];
});
/** 點餐島：右邊車道的菜單板（面向南邊開過來的車）、兩片小棚子、限高桿；左邊車道的菜單板在餐廳那一側。 */
const orderIsland = house('orderIsland', (p, o) => {
  const RED = 0xcf4a2c, G = 0x2f3a33, menu = (x: number, z: number): void => { p.metal.push(solid(x - 0.25, x + 0.25, 0, 2.4, z - 0.25, z + 0.25, 0x55595a)); p.trim.push(solid(x - 1.75, x + 1.75, 2.2, 8.4, z - 0.45, z + 0.1, G), solid(x - 1.85, x + 1.85, 8.4, 9.3, z - 0.5, z + 0.15, RED)); letters(p, o, 'MENU', x, 8.55, z + 0.15, 0.55, 0xfff3d6, 0.05); for (let r = 0; r < 3; r += 1) for (let c = 0; c < 2; c += 1) p.inside.push(glowing(panel(x - 1.6 + c * 1.65, x - 0.1 + c * 1.65, 2.5 + r * 1.95, 4.3 + r * 1.95, z + 0.12, 0xffffff), [[2.1, 1.5, 0.6], [1.9, 0.9, 0.5], [1.5, 1.7, 0.7]][(r + c) % 3] as Rgb)); };
  menu(0, -9); menu(-15.4, -9); // 世界座標 z = 22
  for (const x of [0, -15.4]) { p.trim.push(solid(x - 1.95, x + 1.95, 9.3, 9.6, -9.6, -6.6, 0xf2ead6)); p.inside.push(glowing(block(x - 1.3, x + 1.3, 9.24, 9.3, -8.4, -7.9, 0xffffff), [5, 4.3, 3.1])); p.metal.push(solid(x + 0.7, x + 1.3, 0, 4.4, -3.4, -2.8, 0x3a3d3e)); p.inside.push(glowing(panel(x + 0.8, x + 1.2, 3.2, 3.9, -2.78, 0xffffff), [1.2, 2, 1])); }
  p.metal.push(solid(-0.2, 0.2, 0, 11.4, 26.8, 27.2, 0xe0a81c), solid(-9, 9, 11.2, 11.5, 26.85, 27.15, 0xe0a81c)); for (const x of [-7.5, 7.5]) { p.trim.push(solid(x - 3.4, x + 3.4, 9, 9.7, 26.8, 27.2, 0xe0a81c)); letters(p, o, 'CLEARANCE 9 FT', x, 9.12, 27.2, 0.46, 0x1f2020, 0.02); for (const dx of [-2.8, 2.8]) p.metal.push(solid(x + dx - 0.03, x + dx + 0.03, 9.7, 11.2, 26.97, 27.03, 0x8a8f91)); }
  for (let z = -28; z < 28; z += 7) if (z < -12 || z > 3) p.leaves.push(shrub(0.85, 0, 0.7, z, 0x5f8a45, 'low', 300 + z));
  return [];
});

export const HOUSES = { otterby, dapplefern, bluff, shore, bulkSide, dineNorth, dineSouth, parklet, airfield, booth, shuttle, pickle, orderIsland };
