// PICKLE ROCKET 門前與東邊走道上的東西：三張野餐桌（下雨，傘都收起來綁著）、腳踏車架、早就沒人用的公共電話、垃圾桶。
import { Color, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { bent, place, turned, type AlleyParts } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { bikeRack } from './bikeRack';
import { createFurnitureParts, eased, oval, profile, skin } from './furnitureShapes';
import type { Rgb } from './interiorKit';
import { slab, spread } from './nightSouthKit';
import { bar, block, cylinder, only, polygons, shade } from './partShapes';
import { CHROME, CREAM, GREEN, RED } from './pickleKit';
import { addParts, litterBin, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const linear = (color: number): Rgb => {
  const { r, g, b } = new Color(color);
  return [r, g, b];
};

/** 收起來的傘：布一褶一褶地垂著，中間一條帶子綁住；傘桿插在桌子中央。 */
function foldedUmbrella(colors: readonly [number, number], low: boolean): BufferGeometry[] {
  const sides = low ? 8 : 20;
  // 由下往上：高度與半徑；綁帶那裡最細。
  const outline = [[4.05, 0.3], [4.3, 0.34], [5.1, 0.25], [5.5, 0.17], [5.75, 0.22], [6.7, 0.2], [7.7, 0.12], [8.3, 0.05]] as const;
  const rings = outline.map(([y, radius], row) =>
    oval(0, y, 0, radius, radius, 2, sides).map((point, index) => {
      const fold = 1 + (index % 2 === 0 ? 0.2 : -0.2) * (1 - row / outline.length);
      return point.set(point.x * fold, y - (index % 4 < 2 && row === 0 ? 0.14 : 0), point.z * fold);
    }),
  );
  const cloth = skin(rings, 0xffffff);
  const [first, second] = [linear(colors[0]), linear(colors[1])];
  return [
    tinge(cloth, (_x, _y, _z, index) => ((index % sides) % 8 < 4 ? first : second)),
    ...(low ? [] : [turned([[0.2, 5.36], [0.24, 5.4], [0.24, 5.52], [0.2, 5.56]], 0, 0, 0, shade(colors[0], 0.7), 12)]),
  ];
}

/** 野餐桌：漆過的木板、鍍鋅鋼管的腳，中央插一支收起來的傘。長邊沿著 X。 */
function picnicTable(parts: AlleyParts, x: number, z: number, turn: number, colors: readonly [number, number], options: BuildingOptions, seed: number): void {
  const low = options.detail === 'low';
  const rng = createRng(seed);
  place(parts, turn, x, z, (side) => {
    const plank = (z0: number, z1: number, y: number): BufferGeometry =>
      grain(only(block(-3.05 + 0.04 * rng(), 3.05 - 0.04 * rng(), y - 0.13, y, z0, z1, shade(colors[0], 0.82 + 0.3 * rng())), 'front', 'back', 'left', 'right', 'up'), 0, rng);
    side.wood.push(
      ...[-1.2, -0.72, -0.24, 0.24, 0.72].map((from) => plank(from + 0.02, from + 0.46, 2.5)),
      ...[-2.45, 1.55].flatMap((from) => [plank(from, from + 0.43, 1.48), plank(from + 0.47, from + 0.9, 1.48)]),
    );
    for (const at of [-2.1, 2.1]) {
      const leg = (front: number): BufferGeometry => bar([at, 0, front * 1.75], [at, 2.38, front * 0.75], 0.17, 0x8f9593);
      side.metal.push(leg(1), leg(-1), only(block(at - 0.08, at + 0.08, 1.2, 1.36, -2.3, 2.3, 0x8f9593), 'left', 'right', 'up', 'down', 'front', 'back'), only(block(at - 0.08, at + 0.08, 2.22, 2.38, -1.1, 1.1, 0x8f9593), 'left', 'right', 'down'));
    }
    side.metal.push(cylinder(0.07, 0.07, 8.5, 0, 0.1, 0, 0xc9cbc6, low ? 5 : 9), turned([[0.95, 0], [0.92, 0.18], [0.3, 0.26]], 0, 0, 0, 0x6c6f6c, low ? 7 : 16));
    side.steel.push(turned([[0.02, 8.5], [0.12, 8.6], [0.1, 8.72], [0, 8.8]], 0, 0, 0, CHROME, low ? 5 : 9));
    side.matte.push(...foldedUmbrella(colors, low));
  });
}

/** 聽筒的圖案（朝 +Z、中心在原點、寬 1）：一道彎的把手、兩頭的圓墊。 */
function handsetMark(color: number, low: boolean): BufferGeometry[] {
  const arc = spread(0.86, Math.PI - 0.86, low ? 4 : 10).map((angle) => (radius: number): Vector3 => new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius - 0.36, 0));
  const pad = (side: 1 | -1): Vector3[] => [[0.24, -0.22], [0.5, -0.12], [0.44, 0.13], [0.19, 0.03]].map(([x = 0, y = 0]) => new Vector3(side * x, y, 0));
  return [
    polygons(arc.slice(0, -1).map((at, index) => [at(0.44), at(0.6), (arc[index + 1] ?? at)(0.6), (arc[index + 1] ?? at)(0.44)]), color),
    polygons([pad(1), pad(-1).reverse()], color),
  ];
}

/** 公共電話：罩子掛在牆上，早就褪色了，也不亮了；黑色的話機、鍍鉻的面板與按鍵、垂下來的鎧裝線。朝 +Z，牆在 z = 0。 */
function payphone(side: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [half, shell] = [0.92, 0x5c969b];
  side.enamel.push(
    ...[-half, half].map((x) => profile([[0.02, 3.5], [0.5, 3.5], [1.2, 4.5], [1.3, 6.2], [1.3, 7.1], [0.02, 7.1]], x - 0.035, x + 0.035, shell)),
    slab(-half + 0.035, half - 0.035, 3.5, 6.45, 0, 0.08, shade(shell, 0.7)),
    slab(-half + 0.035, half - 0.035, 6.45, 7.08, 0.02, 1.28, 0xcfc8b2),
    ...handsetMark(0x3c6a70, low).map((piece) => piece.scale(0.46, 0.46, 1).translate(-0.52, 6.78, 1.31)),
    ...[-1, 1].flatMap((out) => handsetMark(0xe4dec9, low).map((piece) => piece.scale(0.8, 0.8, 1).rotateZ(-0.5).rotateY((out * Math.PI) / 2).translate(out * (half + 0.06), 5.6, 0.68))),
    low ? block(-0.48, 0.48, 4.3, 6.2, 0.08, 0.6, 0x17191a) : eased(-0.48, 0.48, 4.3, 6.2, 0.08, 0.6, 0.08, 0x17191a),
    bar([-0.27, 4.95, 0.72], [-0.27, 5.85, 0.72], 0.13, 0x101112),
    ...[4.95, 5.85].map((y) => cylinder(0.12, 0.12, 0.14, -0.27, y - 0.07, 0.74, 0x101112, low ? 5 : 9)),
  );
  side.steel.push(slab(-0.04, 0.42, 5.02, 5.86, 0.6, 0.64, CHROME), slab(0.02, 0.36, 4.42, 4.82, 0.6, 0.65, CHROME), slab(-half + 0.04, half - 0.04, 3.72, 3.8, 0.08, 0.86, 0x9ea3a1));
  if (!low) {
    // 十二個按鍵、投幣口、聽筒的鎧裝線。
    side.enamel.push(...[0.04, 0.16, 0.28].flatMap((x) => [5.1, 5.22, 5.34, 5.46].map((y) => slab(x, x + 0.07, y, y + 0.07, 0.64, 0.67, 0xd9d6ca))), slab(0.1, 0.26, 5.68, 5.72, 0.64, 0.66, 0x101112));
    side.steel.push(pipe(bent([[-0.27, 4.9, 0.72], [-0.3, 4.15, 0.9], [0.1, 3.98, 0.8], [0.14, 4.4, 0.64]], 0.25, 3), 0.028, 0xa7abaa, 5, 'open'));
  }
}

export function yard(parts: AlleyParts, options: BuildingOptions): void {
  picnicTable(parts, -13.2, 11.2, 0.12, [RED, CREAM], options, 0x91c1);
  picnicTable(parts, -5.4, 12.6, -0.07, [GREEN, CREAM], options, 0x91c2);
  picnicTable(parts, 9.6, 12.9, 0.05, [RED, CREAM], options, 0x91c3);
  const { openings, ...rack } = createFurnitureParts();
  bikeRack({ ...rack, openings }, options);
  addParts(parts, rack, (piece) => piece.rotateY(1.45).translate(24.2, 0, 5.2));
  // 正面最東邊、窗與轉角之間那一段牆。
  place(parts, 0, 17, 0.07, (side) => payphone(side, options));
  litterBin(parts, 5.4, 2, options.detail);
  // 門邊接住滴水的小傘桶。
  parts.metal.push(tube(0.42, 0.36, 1.5, -4.1, 0, 1.1, 0x8b2a1c, options.detail === 'low' ? 6 : 14));
}
