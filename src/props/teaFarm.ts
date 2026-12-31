// 5-1 茶園裡的農家：兩層樓的入母屋與平房、土藏、鐵皮的農具間、塑膠布溫室、防霜的風扇、小神社的鳥居。
// 單位是英尺；每一棟在自己的座標裡做好（正面朝 +Z、屋脊沿 X、y = 0 是院子），再搬到定位。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { outdoorUnit } from './japanKit';
import { tinted } from './lotProps';
import { bar, block, cylinder, only, polygons, rod, shade } from './partShapes';
import { addParts, createParts, panel, tube, type BuildingBlock } from './storefrontKit';
import { landHeight } from './teaLand';
import { skirtRoof, tiled, tiledRoof, type FarmParts } from './teaRoofs';
import { stoneWalls } from './teaWalls';

const createFarmParts = (): FarmParts => ({ ...createParts(), tiles: [] });

const [SASH, GLASS, WOOD, CONCRETE] = [0x8e8a80, 0x2a3338, 0x54402f, 0xaaa598];
const FRONT = ['front', 'left', 'right', 'up', 'down'] as const;

/** 牆的外面：四面牆各自的座標換成房子的座標。side 0 = 正面、1 = 右、2 = 背面、3 = 左。 */
const onWall = (parts: FarmParts, side: 0 | 1 | 2 | 3, out: number, build: (face: FarmParts) => void): void => {
  const face = createFarmParts();
  build(face);
  addParts(parts, face, (piece) => piece.translate(0, 0, out).rotateY((side * Math.PI) / 2));
};

/** 橫拉的鋁窗：幾扇玻璃、窗框，裡面拉著窗簾或紙門；兩旁收雨戶的盒子。 */
function sash(face: FarmParts, x: number, y: number, wide: number, high: number, rng: Rng, detail: VehicleDetail, shutters = false): void {
  const [left, right, top] = [x - wide / 2, x + wide / 2, y + high];
  const panes = Math.max(2, Math.round(wide / 2.9));
  face.enamel.push(panel(left, right, y, top, 0.06, GLASS));
  if (detail === 'high') {
    for (let pane = 0; pane < panes; pane += 1) {
      // 玻璃後面淺色的是窗簾或紙門，每一扇拉的程度不同。
      const [from, drawn] = [left + (wide * pane) / panes, rng()];
      if (drawn > 0.35) {
        face.enamel.push(panel(from + 0.12, from + (wide / panes) * (0.35 + 0.6 * drawn), y + 0.15, top - 0.15, 0.09, shade(0x9c978a, 0.7 + 0.4 * rng())));
      }
      if (pane > 0) {
        face.matte.push(only(block(from - 0.09, from + 0.09, y, top, 0.05, 0.2, SASH), 'front', 'left', 'right'));
      }
    }
  }
  if (detail === 'low') {
    face.matte.push(panel(left - 0.1, right + 0.1, y - 0.24, y, 0.08, SASH));
    return;
  }
  face.matte.push(
    only(block(left - 0.16, right + 0.16, top, top + 0.18, 0, 0.3, SASH), 'front', 'up', 'down'),
    only(block(left - 0.16, right + 0.16, y - 0.2, y, 0, 0.36, SASH), 'front', 'up', 'down'),
    only(block(left - 0.16, left, y, top, 0, 0.26, SASH), 'front', 'left'),
    only(block(right, right + 0.16, y, top, 0, 0.26, SASH), 'front', 'right'),
  );
  if (shutters) {
    face.matte.push(only(block(left - 2.9, left - 0.16, y - 0.2, top + 0.18, 0, 0.42, 0x6d5b48), ...FRONT));
  }
}

interface House {
  readonly x: number;
  readonly z: number;
  /** 正面朝哪邊：0 = 南，往東為正（度）。 */
  readonly turn: number;
  readonly wide: number;
  readonly deep: number;
  readonly floors: 1 | 2;
  readonly roof: number;
  readonly wall: number;
  /** 屋頂兩端的斜面往裡幾英尺（teaRoofs.ts）。 */
  readonly hip: number;
  readonly solar?: boolean;
  readonly balcony?: boolean;
}

/** 位置照核可的圖；北邊的看得到正面，南邊的看得到廚房那一面。店正後方的兩棟退得夠遠，第一眼裡屋脊不會從店的屋頂上冒出來。 */
const HOUSES: readonly House[] = [
  { x: -222, z: -172, turn: 5, wide: 40, deep: 26, floors: 1, roof: 0x707a80, wall: 0xd2c6ae, hip: 7 },
  { x: -158, z: -189, turn: -3, wide: 36, deep: 28, floors: 2, roof: 0x66564a, wall: 0xdcd4c0, hip: 5 },
  { x: -34, z: -206, turn: 2, wide: 32, deep: 21, floors: 1, roof: 0x5f686e, wall: 0xcbb999, hip: 0 },
  { x: 31, z: -221, turn: -4, wide: 36, deep: 22, floors: 1, roof: 0x6b5a4c, wall: 0xd8d0be, hip: 6 },
  { x: 120, z: -172, turn: 3, wide: 35, deep: 27, floors: 2, roof: 0x6a747a, wall: 0xddd5c3, hip: 5, solar: true },
  { x: 188, z: -190, turn: -5, wide: 34, deep: 25, floors: 2, roof: 0x4c555d, wall: 0xc8c2b4, hip: 0, balcony: true },
  { x: -150, z: 232, turn: 4, wide: 36, deep: 26, floors: 2, roof: 0x646e74, wall: 0xd8cfba, hip: 5 },
  { x: 42, z: 227, turn: -2, wide: 34, deep: 25, floors: 2, roof: 0x525b62, wall: 0xcfc8b8, hip: 0, balcony: true },
  { x: 152, z: 239, turn: 3, wide: 38, deep: 25, floors: 1, roof: 0x6f5d4e, wall: 0xd5cab2, hip: 6.5 },
];

/** 一棟農家。 */
function farmhouse({ wide, deep, floors, roof, wall, hip, solar = false, balcony = false }: House, detail: VehicleDetail, seed: number): FarmParts {
  const parts = createFarmParts();
  const rng = createRng(seed);
  const [W, D, floor] = [wide / 2, deep / 2, 1.4];
  const under = 10.2;
  const board = 0x5d4a3a;
  parts.stone.push(only(block(-W, W, 0, floor, -D, D, CONCRETE), 'front', 'back', 'left', 'right'));
  parts.stucco.push(only(block(-W, W, floor, under, -D, D, wall), 'front', 'back', 'left', 'right'));
  // 腰壁：下半截釘燒過的杉板。
  parts.matte.push(only(block(-W - 0.08, W + 0.08, floor, 4.6, -D - 0.08, D + 0.08, 0x3f342b), 'back', 'left', 'right'));
  const upper = { W: W - 3.2, D: D - 3.2, y: 12.6, under: 20.4 };
  const slope = 0.47;
  const main = createFarmParts();
  const ridgeY =
    floors === 1
      ? under + tiledRoof(main, { wide: wide + 6, deep: deep + 6, slope, hip, color: roof, gable: wall, board }, detail)
      : upper.under + tiledRoof(main, { wide: 2 * upper.W + 5.4, deep: 2 * upper.D + 5.4, slope, hip, color: roof, gable: wall, board }, detail);
  addParts(parts, main, (piece) => piece.translate(0, floors === 1 ? under : upper.under, 0));
  if (floors === 2) {
    const skirt = createFarmParts();
    skirtRoof(skirt, wide + 5.6, deep + 5.6, 6, 0.42, roof, board, detail);
    addParts(parts, skirt, (piece) => piece.translate(0, under, 0));
    parts.stucco.push(only(block(-upper.W, upper.W, upper.y, upper.under, -upper.D, upper.D, wall), 'front', 'back', 'left', 'right'));
  }

  // 正面：一整排落地的玻璃拉門，右邊是玄關。
  onWall(parts, 0, D, (face) => {
    const long = wide - 15;
    sash(face, -W + 3.6 + long / 2, floor + 0.5, long, 6.4, rng, detail);
    face.matte.push(only(block(-W + 2, -W + 4.6 + long, 0.9, 1.25, 0, 2.6, 0x7a6650), 'front', 'up', 'left', 'right'));
    const door = W - 5.4;
    face.matte.push(panel(door - 3, door + 3, floor, floor + 7, 0.05, WOOD));
    face.enamel.push(panel(door - 2.6, door + 2.6, floor + 0.3, floor + 6.6, 0.08, 0x6f6a5c));
    for (let x = door - 2.6; x < door + 2.7; x += detail === 'high' ? 0.65 : 2.6) {
      face.matte.push(panel(x - 0.07, x + 0.07, floor + 0.3, floor + 6.6, 0.11, WOOD));
    }
    face.stone.push(only(block(door - 3.6, door + 3.6, 0, 0.7, 0, 4.4, 0xb4afa2), 'front', 'left', 'right', 'up'));
  });
  // 背面：廚房、浴室、廁所的小窗，瓦斯桶與室外機都在這邊。
  onWall(parts, 2, D, (face) => {
    for (const [x, y, w, h] of [[-W + 6, 5.2, 5, 2.8], [-W + 14, 5.6, 2.6, 2], [W - 5, 4.8, 4.4, 3.4]] as const) {
      sash(face, x, y, w, h, rng, detail);
    }
    face.matte.push(panel(1.2, 4.2, floor, floor + 6.6, 0.12, 0x6d6a62));
    if (detail === 'high') {
      outdoorUnit(face, [W - 11, 0.2, 0.2], 180, 'low');
      face.metal.push(...[-0.55, 0.55].map((dx) => cylinder(0.5, 0.5, 4.1, 7 + dx, 0.2, 0.9, 0xb9bcb8, 9)), block(-2.6, -0.9, 3.4, 5.4, 0.1, 0.8, 0xd8d6cc));
    }
  });
  for (const side of [1, 3] as const) {
    onWall(parts, side, W, (face) => sash(face, D * 0.2, 4.9, 5.4, 3.6, rng, detail, true));
  }
  if (floors === 2) {
    const span = upper.W;
    onWall(parts, 0, upper.D, (face) => {
      sash(face, -span / 2 + 0.6, balcony ? 13 : 14.6, 6, balcony ? 5.8 : 4, rng, detail, !balcony);
      sash(face, span / 2 + 0.6, balcony ? 13 : 14.6, 6, balcony ? 5.8 : 4, rng, detail, !balcony);
      if (balcony) {
        // 鋁欄杆的陽台，早上曬著棉被。
        face.metal.push(
          only(block(-span + 1, span - 1, 12.2, 12.6, 0, 4, 0xb9b6ac), ...FRONT),
          only(block(-span + 1, span - 1, 16, 16.2, 3.85, 4.05, 0xc6c3b8), ...FRONT),
          ...Array.from({ length: detail === 'high' ? 19 : 7 }, (_, index, count = detail === 'high' ? 18 : 6) => {
            const x = -span + 1.1 + ((2 * span - 2.2) * index) / count;
            return panel(x - 0.09, x + 0.09, 12.6, 16, 3.95, 0xc6c3b8);
          }),
        );
        for (const [x, w, color] of [[-span + 4.5, 4.4, 0xe0dccf], [-span + 9.4, 4, 0xb9c6cf], [span - 4.4, 4.2, 0xd8b9b4]] as const) {
          face.matte.push(only(block(x - w / 2, x + w / 2, 13.4, 16.34, 3.8, 4.16, color), ...FRONT));
        }
      }
    });
    onWall(parts, 2, upper.D, (face) => {
      sash(face, -span / 2, 15, 4.6, 3.4, rng, detail);
      sash(face, span / 2 - 1, 15, 4.6, 3.4, rng, detail);
      sash(face, 0, 16, 1.8, 2.4, rng, detail);
    });
    for (const side of [1, 3] as const) {
      onWall(parts, side, upper.W, (face) => sash(face, 0, 15, 4.6, 3.4, rng, detail));
    }
  }
  if (solar) {
    // 屋頂上的太陽能熱水器：深色的集熱板，上面橫著一個水桶。
    const [y, z] = [ridgeY - 3.1, 3.1 / slope];
    const tilt = Math.atan(slope);
    const lay = (piece: BufferGeometry): BufferGeometry => piece.rotateX(tilt).translate(-4, y, z);
    parts.enamel.push(lay(block(-3.2, 3.2, 0.3, 0.6, -2, 4.6, 0x1f2a38)));
    parts.metal.push(lay(tinted(new CylinderGeometry(0.85, 0.85, 6.8, 10).rotateZ(Math.PI / 2).translate(0, 1.2, -2.4), 0xc9ccca)));
  }
  if (detail === 'high') {
    // 電視天線。
    const x = -W * 0.35;
    parts.metal.push(bar([x, ridgeY, 0], [x, ridgeY + 7.5, 0], 0.13, 0xa7aaa8), bar([x - 1.8, ridgeY + 6.8, 0], [x + 2.4, ridgeY + 6.8, 0], 0.1, 0xa7aaa8));
    parts.metal.push(...[-1.6, -0.8, 0, 0.8, 1.6].map((dx) => bar([x + dx, ridgeY + 6.8, -0.9], [x + dx, ridgeY + 6.8, 0.9], 0.08, 0xa7aaa8)));
  }
  return parts;
}

/** 土藏：白灰泥的厚牆、下半截黑的，屋頂墊高一截，牆頂一圈厚的線腳。 */
function storehouse(detail: VehicleDetail): FarmParts {
  const parts = createFarmParts();
  const white = 0xdfdacd;
  parts.stone.push(only(block(-9, 9, 0, 1, -7, 7, 0x8f8a7f), 'front', 'back', 'left', 'right'));
  parts.stucco.push(
    only(block(-8.7, 8.7, 1, 15.6, -6.7, 6.7, white), 'front', 'back', 'left', 'right'),
    only(block(-9.2, 9.2, 14.4, 15.6, -7.2, 7.2, white), ...FRONT, 'back'),
  );
  parts.matte.push(only(block(-8.85, 8.85, 1, 6.2, -6.85, 6.85, 0x34332f), 'front', 'back', 'left', 'right'));
  const roof = createFarmParts();
  tiledRoof(roof, { wide: 22.4, deep: 18.6, slope: 0.5, hip: 0, color: 0x59626a, gable: white, board: 0xd2cdbf }, detail);
  addParts(parts, roof, (piece) => piece.translate(0, 15.9, 0));
  for (const s of [-1, 1]) {
    // 兩端山牆上的小窗與打開的厚窗板。
    parts.matte.push(only(block(s * 8.7 - 0.06, s * 8.7 + 0.06, 10.6, 12.8, -1, 1, 0x26241f), s > 0 ? 'right' : 'left'));
    for (const z of [-1.7, 1.7]) {
      parts.stucco.push(block(s * 8.95 - 0.25, s * 8.95 + 0.25, 10.4, 13, z - 0.65, z + 0.65, white));
    }
  }
  parts.matte.push(only(block(-2.2, 2.2, 1, 8.2, 6.7, 7.05, 0x2f2b25), 'front', 'left', 'right', 'up'));
  return parts;
}

/** 農具間：鐵皮的單坡屋頂，正面敞開，裡面放著採茶的籃子與塑膠箱。 */
function shed(color: number, detail: VehicleDetail, seed: number): FarmParts {
  const parts = createFarmParts();
  const rng = createRng(seed);
  const [W, D] = [12, 7.5];
  parts.metal.push(
    only(block(-W, W, 0, 8.4, -D, -D + 0.1, color), 'back', 'front'),
    ...[-1, 1].flatMap((s) => {
      const side = [new Vector3(s * W, 0, D), new Vector3(s * W, 0, -D), new Vector3(s * W, 8.4, -D), new Vector3(s * W, 11, D)];
      return [polygons([s > 0 ? side : [...side].reverse()], color), polygons([s > 0 ? [...side].reverse() : side], shade(color, 0.45))];
    }),
    // 屋頂：一條一條的浪板，舊的那幾片有鏽。
    ...Array.from({ length: detail === 'high' ? 10 : 3 }, (_, index, count = detail === 'high' ? 10 : 3) => {
      const [x0, x1] = [-W - 1 + ((2 * W + 2) * index) / count, -W - 1 + ((2 * W + 2) * (index + 1)) / count];
      const lift = 0.05 * (index % 2);
      const sheet = [new Vector3(x0, 11.35 + lift, D + 2), new Vector3(x1, 11.35 + lift, D + 2), new Vector3(x1, 8.2 + lift, -D - 1), new Vector3(x0, 8.2 + lift, -D - 1)];
      return polygons([sheet, [...sheet].reverse()], rng() < 0.3 ? 0x7a5a44 : shade(0x8c9490, 0.9 + 0.2 * rng()));
    }),
  );
  parts.matte.push(
    ...[-W + 0.3, 0, W - 0.3].map((x) => only(block(x - 0.2, x + 0.2, 0, 11, D - 0.4, D, 0x6b5a48), ...FRONT, 'back')),
    ...Array.from({ length: detail === 'high' ? 9 : 3 }, (_, index) => {
      const [x, y] = [-9 + 2.7 * (index % 5) + rng(), index < 5 ? 0.1 : 1.6];
      return block(x, x + 2.2, y, y + 1.4, -2 + rng(), 0.4 + rng(), [0xc2a03c, 0x3e6796, 0xc2a03c, 0x8b8f8a][index % 4] ?? 0xc2a03c);
    }),
  );
  return parts;
}

/** 塑膠布溫室：半圓的隧道，一圈一圈的鐵管；兩側的布捲起來一截透氣。 */
function greenhouse(long: number, detail: VehicleDetail): FarmParts {
  const parts = createFarmParts();
  const [radius, sides] = [8, detail === 'high' ? 12 : 6];
  const arc = (r: number, x: number): Vector3[] =>
    Array.from({ length: sides + 1 }, (_, index) => {
      const angle = (Math.PI * index) / sides;
      return new Vector3(x, 1 + r * 1.12 * Math.sin(angle), r * Math.cos(angle));
    });
  const [near, far] = [arc(radius, -long / 2), arc(radius, long / 2)];
  parts.enamel.push(
    polygons(
      near.slice(1).map((point, index) => [near[index] ?? point, far[index] ?? point, far[index + 1] ?? point, point]),
      near.slice(1).map((_, index) => (index === 0 || index === sides - 1 ? 0x59664a : shade(0xc9d2cf, 0.94 + 0.06 * (index % 2)))),
    ),
    polygons([[...near], [...far].reverse()], [0xb4bfba, 0xb4bfba]),
  );
  for (let x = -long / 2; x <= long / 2 + 0.1; x += detail === 'high' ? 6 : 22) {
    const ring = [arc(radius + 0.09, x - 0.1), arc(radius + 0.09, x + 0.1)] as const;
    parts.metal.push(polygons(ring[0].slice(1).map((point, index) => [ring[0][index] ?? point, ring[1][index] ?? point, ring[1][index + 1] ?? point, point]), 0x9ba39f));
  }
  parts.matte.push(only(block(long / 2, long / 2 + 0.08, 0, 7, -2, 2, 0x8f9692), 'right'), only(block(-long / 2 - 0.08, -long / 2, 0, 7, -2, 2, 0x8f9692), 'left'));
  return parts;
}

/** 路邊的小神社：紅色的鳥居、後面石階上的小祠。 */
function shrine(detail: VehicleDetail): FarmParts {
  const parts = createFarmParts();
  const [red, sides] = [0xb5402c, detail === 'high' ? 10 : 5];
  for (const s of [-1, 1]) {
    parts.matte.push(rod([s * 4.9, 0, 0], [s * 4.5, 12.4, 0], 0.48, 0.42, red, sides));
    parts.stone.push(cylinder(0.75, 0.8, 0.9, s * 4.9, 0, 0, 0x55544e, sides));
    // 笠木兩端往上翹。
    parts.matte.push(
      bar([0, 13.1, 0], [s * 7.6, 13.6, 0], 0.85, 0x3a2f2a),
      bar([0, 12.5, 0], [s * 7.2, 12.95, 0], 0.7, red),
    );
  }
  parts.matte.push(block(-6.1, 6.1, 9.7, 10.5, -0.25, 0.25, red), block(-0.5, 0.5, 10.5, 12.4, -0.2, 0.2, red));
  parts.stone.push(block(-4.5, 4.5, 0, 1.4, -26, -18, 0x9d988c), block(-2.4, 2.4, 0, 0.7, -18, -16.6, 0xa8a397));
  parts.matte.push(only(block(-2.6, 2.6, 1.4, 6.4, -24.4, -20, 0x6a523c), 'front', 'left', 'right', 'back'));
  const slope = (s: number): Vector3[] => [new Vector3(-4 * s, 0, 4 * s), new Vector3(4 * s, 0, 4 * s), new Vector3(4 * s, 3, 0), new Vector3(-4 * s, 3, 0)];
  parts.tiles.push(tiled([slope(1), slope(-1)], 0x59625f).translate(0, 6.4, -22.2));
  return parts;
}

/** 防霜風扇：晚上結霜的時候把上面比較暖的空氣吹下來，扇頭朝著茶樹低頭。 */
function frostFan(detail: VehicleDetail, rng: Rng): FarmParts {
  const parts = createFarmParts();
  const [sides, top, white] = [detail === 'high' ? 8 : 5, 21.5 + 2 * rng(), 0xdedcd2];
  parts.metal.push(tube(0.15, 0.24, top, 0, 0, 0, 0xb3b6b2, sides));
  if (detail === 'high') {
    // 桿上的控制箱、往上的電線管、轉頭的軸承。
    parts.metal.push(
      block(-0.36, 0.36, 4.4, 5.8, 0.2, 0.72, 0xc4c6bf),
      tube(0.05, 0.05, top - 6, 0.24, 5.8, 0.1, 0x3d4041, 4),
      cylinder(0.34, 0.34, 0.5, 0, top - 0.4, 0, 0x9a9e9b, sides),
    );
  }
  const head = createFarmParts();
  head.enamel.push(
    tinted(new CylinderGeometry(0.42, 0.5, 2.3, sides).rotateX(Math.PI / 2), white),
    tinted(new CylinderGeometry(0.12, 0.34, 0.5, sides).rotateX(Math.PI / 2).translate(0, 0, 1.4), 0x7b8488),
  );
  const start = rng() * Math.PI;
  for (let index = 0; index < 4; index += 1) {
    // 扇葉：斜斜的一片，尖端扭得少一點；兩面都看得到。
    const blade = [new Vector3(-0.2, 0.3, 0.14), new Vector3(0.24, 0.3, -0.16), new Vector3(0.36, 2.1, -0.08), new Vector3(-0.22, 2.1, 0.08)];
    head.enamel.push(polygons([[...blade].reverse(), blade], [0xe2e0d6, 0xc9c8c0]).translate(0, 0, 1.3).rotateZ(start + (index * Math.PI) / 2));
  }
  const [tilt, turn] = [0.42 + 0.14 * rng(), 0.5 + 0.5 * rng()];
  addParts(parts, head, (piece) => piece.rotateX(tilt).translate(0, 0, 0.35).rotateY(turn).translate(0, top + 0.3, 0));
  return parts;
}

/** 店的正後方不放：第一眼裡那裡只有富士山。 */
const FANS: readonly (readonly [number, number])[] = [
  [-150, -20], [-110, -90], [130, -30], [190, -80], [-60, 130], [110, 140], [-250, 4], [286, -8], [-188, 152], [240, 156], [-272, 118], [-280, -84], [272, -86],
];

/** 全部擺好的農家，與擋鏡頭的方塊。 */
export function createFarms(detail: VehicleDetail): { readonly parts: FarmParts; readonly blocks: readonly BuildingBlock[] } {
  const parts = createFarmParts();
  const place = (made: FarmParts, x: number, z: number, turnDeg: number): void => {
    const [turn, y] = [(turnDeg * Math.PI) / 180, landHeight(x, z)];
    addParts(parts, made, (piece) => piece.rotateY(turn).translate(x, y, z));
  };
  HOUSES.forEach((house, index) => place(farmhouse(house, detail, 0x4a0 + index), house.x, house.z, house.turn));
  place(storehouse(detail), -192, -216, -4);
  place(storehouse(detail), 154, -208, 86);
  place(shed(0x7d8a86, detail, 0x5e1), -178, -148, 8);
  place(shed(0x8f8272, detail, 0x5e2), 226, -152, -8);
  place(shed(0x74827c, detail, 0x5e3), 12, 209, 176);
  place(shed(0x867a69, detail, 0x5e4), -122, 208, 184);
  place(greenhouse(66, detail), 236, 212, 3);
  place(greenhouse(66, detail), 236, 232, 3);
  place(shrine(detail), 332, 38, 0);
  const rng = createRng(0xfa9);
  for (const [x, z] of detail === 'high' ? FANS : FANS.slice(0, 8)) {
    place(frostFan(detail, rng), x, z, 0);
  }
  stoneWalls(parts, detail);
  const blocks = HOUSES.map(({ x, z, wide, deep, floors }) => {
    const top = landHeight(x, z) + (floors === 2 ? 24 : 15);
    return { x0: x - wide / 2, x1: x + wide / 2, front: z + deep / 2, back: z - deep / 2, top };
  });
  return { parts, blocks };
}
