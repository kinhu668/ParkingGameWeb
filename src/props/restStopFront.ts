// 5-7 休息站的正面：餐廳與売店的落地玻璃、自動門、三個門洞的洗手間，西側牆前的道路情報、電話亭、消防箱，
// 走道上的旗子、長椅與點字磚。販賣機在 restStopVending.ts。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Vector3, type BufferGeometry } from 'three';
import { print } from './coinLotMachines';
import { cloth } from './furnitureShapes';
import { evenly, patch } from './hinodeMartKit';
import { automatic, TILE, whiteTiles } from './hinodeMartSigns';
import { dot, glowing, item, lightRoom, plain, type Rgb } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import { dim, placed, type Build } from './neonKit';
import { bar, block, only, rod, shade, type Point } from './partShapes';
import { REST_RAMP, REST_SHOPS } from '../sites/restArea';
import { walkHeight } from '../sites/walkRamps';
import { BAYS, CANOPY, FLOOR, GLASS, SKIN, WALK } from './restStopKit';
import { areaMap, everyone, FLAGS, frosted, guideTile, hydrantDoor, openAllDay, phoneSign, restroomWall, roadInfo, strip } from './restStopSigns';
import { bench, glazing, panel, tube, wall, type Opening } from './storefrontKit';

const { z: GLASS_Z, top: GLASS_TOP, head: HEAD } = GLASS;

// ── 玻璃 ─────────────────────────────────────────────────────────────────

/** 餐廳與売店：細的鋁框、腰的高度沒有橫框、門楣的高度一道，上面一排氣窗。 */
function windows({ parts, low }: Build): void {
  for (const [[x0, x1], step] of [[BAYS.hall, 4.92], [BAYS.shop, 4.97]] as const) {
    glazing(parts, GLASS_Z, evenly(x0, x1, step), [1.02, HEAD + 0.1, GLASS_TOP], SKIN.frame, 0.16, 0.36);
    parts.stone.push(only(block(x0, x1, 0, 0.96, GLASS_Z - 0.3, -0.12, SKIN.stone), 'front', 'up'));
    if (!low) {
      // 玻璃底下的防撞條。
      parts.trim.push(only(block(x0, x1, 2.2, 2.34, GLASS_Z + 0.02, GLASS_Z + 0.12, SKIN.silver), 'front', 'up', 'down'));
    }
  }
}

/** 大門：兩扇往兩邊滑的玻璃門、兩側固定的玻璃、上面一條燈箱與感應器，門前一塊踏墊。 */
function entrance(build: Build): void {
  const { parts, faces, low } = build;
  const [x0, x1] = BAYS.door;
  const [middle, leaf] = [(x0 + x1) / 2, 1.85];
  glazing(parts, GLASS_Z, [x0, x1], [HEAD + 1.4, GLASS_TOP], SKIN.frame, 0.16, 0.36);
  parts.trim.push(only(block(x0, x1, HEAD, HEAD + 1.4, GLASS_Z - 0.3, 0.02, SKIN.dark), 'front', 'down'));
  print(build, [x0 + 0.5, x1 - 0.5, HEAD + 0.16, HEAD + 1.24], 0.05, openAllDay, 46, 1.15);
  parts.trim.push(only(block(middle - 0.35, middle + 0.35, HEAD - 0.2, HEAD, 0.02, 0.24, 0x1d2022), 'front', 'left', 'right', 'down'));
  const pane = (left: number, right: number, z: number): void => {
    parts.glass.push(panel(left, right, FLOOR, HEAD, z, 0xffffff));
    parts.trim.push(
      ...[left, right].map((x) => only(block(x - 0.07, x + 0.07, FLOOR, HEAD, z - 0.08, z + 0.08, SKIN.silver), 'front', 'left', 'right')),
      only(block(left, right, FLOOR, FLOOR + 0.3, z - 0.07, z + 0.07, SKIN.silver), 'front', 'up'),
      only(block(left, right, HEAD - 0.16, HEAD, z - 0.07, z + 0.07, SKIN.silver), 'front', 'down'),
    );
  };
  // 右邊那扇開了一半：剛有人進去。
  pane(x0 + 0.1, middle - leaf, GLASS_Z - 0.06);
  pane(middle + leaf, x1 - 0.1, GLASS_Z - 0.06);
  pane(middle - leaf - 0.04, middle - 0.02, GLASS_Z + 0.16);
  pane(middle + 0.86, middle + leaf + 0.82, GLASS_Z + 0.16);
  for (const x of [middle - leaf / 2, middle + 0.84 + leaf / 2]) {
    faces.push({ size: [0.82, 0.57], shape: flat([0.82, 0.57], [x, 4.7, GLASS_Z + 0.26]), paint: automatic, px: 60 });
  }
  parts.matte.push(block(x0 + 0.9, x1 - 0.9, WALK, WALK + 0.05, 0.5, 4.2, 0x2d3432));
  for (const z of low ? [] : evenly(0.9, 3.8, 0.42)) {
    parts.matte.push(only(block(x0 + 1.1, x1 - 1.1, WALK + 0.05, WALK + 0.07, z - 0.07, z + 0.07, 0x3d4643), 'up'));
  }
}

// ── 洗手間 ───────────────────────────────────────────────────────────────

/** 三個門洞：男、大家都能用的、女。 */
const [MEN, ANYONE, WOMEN] = [[43.2, 48.9, 0, 8.4], [51.2, 55.4, 0, 7.6], [57.7, 63.4, 0, 8.4]] as const satisfies readonly Opening[];
/** 門洞裡面的燈：比餐廳白，看得出是洗手間。 */
const WHITE_LIGHT: Rgb = [1.02, 1.06, 1.04];

/** 白磁磚的一面：貼圖一格四塊寬、八塊高，一塊一塊接起來。 */
function tiled([x0, x1, y0, y1]: Opening, z: number, turn = 0): BufferGeometry[] {
  const [wide, high] = [TILE.wide * TILE.columns, TILE.high * TILE.rows];
  const pieces: BufferGeometry[] = [];
  for (let x = x0; x < x1 - 0.01; x += wide) {
    for (let y = y0; y < y1 - 0.01; y += high) {
      const [right, top] = [Math.min(x + wide, x1), Math.min(y + high, y1)];
      pieces.push(patch([[x, y, z], [right, y, z], [right, top, z], [x, top, z]], [0, (right - x) / wide], [0, (top - y) / high]).rotateY(turn));
    }
  }
  return pieces;
}

function restrooms(build: Build): void {
  const { parts, faces, options } = build;
  const power = options.lampsLit ? 1 : 0.75;
  const [x0, x1] = BAYS.restroom;
  const clerestory: Opening = [x0 + 1.2, x1 - 2.2, 9.5, GLASS_TOP];
  parts.brick.push(wall([x0, x1, 0, CANOPY.low + 0.3], 0, SKIN.tile, [MEN, ANYONE, WOMEN, clerestory], 0.7));
  // 高處一整條毛玻璃：裡面的日光燈照得白白的。
  const bars = evenly(clerestory[0], clerestory[1], 3.5);
  bars.forEach((x, index) => {
    const next = bars[index + 1] ?? x;
    parts.trim.push(only(block(x - 0.08, x + 0.08, clerestory[2], clerestory[3], -0.32, -0.16, SKIN.frame), 'front', 'left', 'right'));
    if (next > x) {
      const size = [next - x, clerestory[3] - clerestory[2]] as const;
      faces.push({ size: [3.5, 2], shape: flat(size, [(x + next) / 2, (clerestory[2] + clerestory[3]) / 2, -0.32]), paint: frosted, glow: index % 4 === 2 ? 0.7 : 0.92, px: 30 });
    }
  });

  const solid: BufferGeometry[] = [];
  const shapes: BufferGeometry[] = [];
  const back = -4.6;
  for (const [[left, right, , head], paint] of [
    [MEN, restroomWall('man', '#2a6cc4', '#1a4a94', '男性')], [WOMEN, restroomWall('woman', '#d84a68', '#a82a48', '女性')],
  ] as const) {
    // 門洞後面是一面轉彎用的牆：色牆，左右留著進去的走道。
    solid.push(
      plain(only(block(left - 1.2, right + 1.2, 0, FLOOR, back - 3, -0.02, 0x8f9694), 'up')),
      plain(only(block(left - 1.2, right + 1.2, head + 0.3, head + 0.4, back - 3, 0, 0xe8e9e4), 'down')),
      item(left + 0.8, right - 0.8, FLOOR, FLOOR + 0.4, back - 0.3, back + 0.05, 0x5c6362),
    );
    shapes.push(
      ...tiled([left - 1.2, right + 1.2, FLOOR, head + 0.3], back - 3),
      ...tiled([0, 3 - back, FLOOR, head + 0.3], 0, Math.PI / 2).map((piece) => piece.translate(left - 1.2, 0, 0)),
      ...tiled([back - 3, 0, FLOOR, head + 0.3], 0, -Math.PI / 2).map((piece) => piece.translate(right + 1.2, 0, 0)),
    );
    const poster = flat([right - left - 1.6, head - 1], [(left + right) / 2, FLOOR + (head - 1) / 2 + 0.2, back + 0.08]);
    faces.push({ size: [4.1, 7.2], shape: poster, paint, glow: 1, always: true, px: 34 });
    parts.inside.push(glowing(only(block(left + 0.6, right - 0.6, head + 0.12, head + 0.3, -2.4, -1.9, 0xffffff), 'front', 'down'), dim([2, 2.05, 2], power)));
  }
  faces.push({ size: [TILE.wide * TILE.columns, TILE.high * TILE.rows], shape: mergeGeometries(shapes), paint: whiteTiles, glow: 0.8, always: true, px: 40 });
  parts.inside.push(...lightRoom(solid, WHITE_LIGHT, -20));
  // 中間：一扇很寬的拉門。
  const [l, r, , h] = ANYONE;
  parts.trim.push(
    only(block(l, r, WALK, h, -0.5, -0.36, 0xc9cfcc), 'front'),
    only(block(l + 0.1, l + 0.26, 2.9, 5, -0.36, -0.2, SKIN.silver), 'front', 'left', 'right'),
    only(block(l - 0.2, r + 0.2, h, h + 0.34, -0.4, 0.16, SKIN.silver), 'front', 'left', 'right', 'up', 'down'),
  );
  print(build, [l + 0.7, r - 0.3, 3.4, 5.6], -0.33, everyone, 50, 0.95);
}

// ── 西側的牆前 ───────────────────────────────────────────────────────────

/** 道路情報：左邊大螢幕、右邊印的地圖，上面一條燈箱；整座站在兩支腳上，靠著牆。 */
function infoBoard(build: Build): void {
  placed(build, 180, [-66.6, WALK, 0.9], (side) => {
    const { parts, low } = side;
    const [half, y0, y1] = [5.6, 2.3, 7.7];
    parts.trim.push(
      only(block(-half, half, y0, y1 + 1.2, -0.7, 0, 0x2f3437), 'front', 'left', 'right', 'up', 'down'),
      ...[-half + 0.7, half - 0.7].map((x) => only(block(x - 0.16, x + 0.16, 0, y0, -0.5, -0.18, 0x5d6365), 'front', 'left', 'right')),
      only(block(-half, half, y0 - 0.16, y0, -0.7, 0.22, 0x9aa0a2), 'front', 'up', 'down', 'left', 'right'),
    );
    print(side, [-half + 0.2, half - 0.2, y1 + 0.14, y1 + 1.06], 0.03, infoHead, 44, 1.15);
    print(side, [-half + 0.25, 1.55, y0 + 0.2, y1 - 0.05], 0.03, roadInfo, 70, 1.12, true);
    print(side, [1.85, half - 0.25, y0 + 0.2, y1 - 0.05], 0.03, areaMap, 56, 0.86);
    if (!low) {
      parts.trim.push(only(block(1.62, 1.78, y0 + 0.1, y1, 0, 0.06, 0x70777a), 'front', 'left', 'right'));
    }
  });
}
const infoHead: SignPainter = strip('道路情報・ご案内', '#0f6a3a', '#ffffff');

/** 電話亭：鋁框、三面玻璃、頂上亮著的一圈、裡面一台綠色的公共電話與厚厚的電話簿。 */
function phoneBooth(build: Build): void {
  placed(build, 180, [-56.4, WALK, 3.4], (side) => {
    const { parts, options, low } = side;
    const power = options.lampsLit ? 1 : 0.6;
    const [half, deep, top] = [1.5, 3, 7.1];
    for (const x of [-half, half]) {
      for (const z of [0, -deep]) {
        parts.trim.push(only(block(x - 0.08, x + 0.08, 0, top, z - 0.08, z + 0.08, SKIN.silver), 'front', 'left', 'right', ...(low ? [] : (['back'] as const))));
      }
      parts.trim.push(only(block(x - 0.05, x + 0.05, 0.2, 0.5, -deep, 0, SKIN.silver), 'left', 'right', 'up'));
      if (!low) {
        // low 的玻璃只映得到天空，藍藍的一片：不如不畫。
        parts.glass.push(panel(-deep, 0, 0.5, top, 0, 0xffffff).rotateY(x < 0 ? -Math.PI / 2 : Math.PI / 2).translate(x, 0, x < 0 ? -deep : 0));
      }
    }
    parts.glass.push(...(low ? [] : [panel(-half, half, 0.5, top, 0, 0xffffff)]));
    parts.trim.push(
      only(block(-half, half, 0.2, 0.5, -0.06, 0.06, SKIN.silver), 'front', 'up'),
      only(block(-half, half, 3.3, 3.42, -0.06, 0.07, SKIN.silver), 'front', 'up', 'down'),
      only(block(-half - 0.16, half + 0.16, top + 0.76, top + 0.9, -deep - 0.16, 0.2, 0x8f9696), 'front', 'left', 'right', 'up', 'down'),
      only(block(-half - 0.1, half + 0.1, top, top + 0.76, -deep - 0.1, 0.1, 0x8f9696), 'left', 'right'),
    );
    print(side, [-half - 0.08, half + 0.08, top + 0.02, top + 0.74], 0.13, phoneSign, 60, 1.15);
    // 裡面：頂上的燈、背板、台子、電話。
    const lit = (light: Rgb): Rgb => dim(light, power);
    parts.inside.push(
      glowing(only(block(-half + 0.3, half - 0.3, top - 0.12, top, -deep + 0.5, -0.5, 0xffffff), 'down', 'front'), lit([2.1, 2.15, 2])),
      ...lightRoom([
        item(-half, half, 0, 0.06, -deep, 0, 0x8a8f8c), item(-half + 0.06, half - 0.06, 0.4, top, -deep + 0.02, -deep + 0.08, 0xb9c0bc),
        item(-1.1, 1.1, 2.9, 3.05, -deep, -deep + 1.5, 0x7d8482), item(-0.95, -0.2, 3.05, 3.35, -deep + 0.4, -deep + 1.2, 0xe8d24a),
        item(-0.1, 1, 3.05, 4.65, -deep + 0.1, -deep + 0.95, 0x3aa845), item(0, 0.32, 3.4, 4.5, -deep + 0.95, -deep + 1.16, 0x1f7a2c),
        item(0.48, 0.92, 3.5, 4.0, -deep + 0.95, -deep + 0.98, 0xd9dcd4), item(0.48, 0.92, 4.14, 4.4, -deep + 0.95, -deep + 0.98, 0x26302a),
      ], lit([1.25, 1.28, 1.2]), -100),
    );
  });
}

/** 消防箱：紅色的鐵櫃，上面一顆紅燈；旁邊的牆上一支滅火器。 */
function hydrant(build: Build): void {
  placed(build, 180, [-76.4, WALK, 0.95], (side) => {
    const { parts, options, low } = side;
    const [half, high] = [1.15, 4.6];
    parts.enamel.push(only(block(-half, half, 0.15, high, -0.9, 0, 0xb8231a), 'front', 'left', 'right', 'up'));
    print(side, [-half + 0.08, half - 0.08, 0.25, high - 0.08], 0.015, hydrantDoor, 44);
    const lamp = dot(0, 0, 0, 0.3, 0xffffff, low ? 8 : 16).translate(0, 5.5, -0.5);
    parts.trim.push(tube(0.36, 0.36, 0.4, 0, 0, 0, 0x9aa0a2, low ? 8 : 16).rotateX(Math.PI / 2).translate(0, 5.5, -0.92));
    parts.inside.push(glowing(lamp, dim([2.6, 0.24, 0.12], options.lampsLit ? 1 : 0.4)));
  });
}

// ── 走道上 ───────────────────────────────────────────────────────────────

/** のぼり旗：水泥座、白桿、一片微微飄著的布。 */
function banner(build: Build, x: number, z: number, turn: number, paint: SignPainter | undefined): void {
  if (paint === undefined) {
    return;
  }
  placed(build, 180 + turn, [x, WALK, z], ({ parts, faces, low }) => {
    const [wide, bottom, top] = [1.97, 1.9, 7.8];
    const sides = low ? 5 : 8;
    parts.stone.push(tube(0.5, 0.62, 0.42, 0, 0, 0, 0x8d8a82, low ? 8 : 14), dot(0, 0, 0, 0.5, 0x8d8a82, low ? 8 : 14).rotateX(-Math.PI / 2).translate(0, 0.42, 0));
    parts.trim.push(rod([0, 0.3, 0], [0, top + 0.5, 0], 0.045, 0.04, 0xd8dad6, sides), rod([0, top + 0.1, 0], [wide, top + 0.1, 0], 0.03, 0.03, 0xd8dad6, sides));
    const [columns, rows] = low ? [3, 4] : [6, 9];
    const wave = (u: number, v: number): number => 0.02 + 0.16 * (1 - v) * Math.sin(u * 3.1 + v * 2.4) * u;
    const shape = cloth(columns, rows, (u, v) => new Vector3(0.05 + u * wide, bottom + v * (top - bottom), wave(u, v)), 0xffffff, false);
    const uv = shape.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(index, (index % (columns + 1)) / columns, Math.floor(index / (columns + 1)) / rows);
    }
    // 後面是亮著的店，布透著光。
    faces.push({ size: [wide, top - bottom], shape, paint, cloth: true, glow: 0.55, px: 44 });
  });
}

/** 點字磚：從洗手間前面降下來的路緣走上去，沿著牆分岔到三個門洞與大門口；起點、轉彎與門口是點的，中間是線的。 */
function guidePath({ faces }: Build): void {
  const [line, stop]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  /** 一塊磚貼著走道，斜坡上的跟著斜。 */
  const lay = (into: BufferGeometry[], x: number, z: number, along: boolean): void => {
    const tile = flat([0.98, 0.98], [0, 0, 0], 180, -90).rotateY(along ? Math.PI / 2 : 0).translate(x, 0, z);
    const corners = tile.getAttribute('position');
    for (let corner = 0; corner < corners.count; corner += 1) {
      corners.setY(corner, walkHeight([REST_RAMP], corners.getX(corner), REST_SHOPS + corners.getZ(corner)) + 0.03);
    }
    into.push(tile);
  };
  const turnZ = 6.7;
  /** 每一條岔路：在哪裡、從哪裡到哪裡（都離牆多遠）。 */
  const branches = [[21.5, 4.7, turnZ], [46.5, 1.7, turnZ], [REST_RAMP.x, 1.7, 13.7], [60.5, 1.7, turnZ]] as const;
  for (const [x, from, to] of branches) {
    for (let z = from; z < to + 0.5; z += 1) {
      lay([from, turnZ, to].some((end) => Math.abs(z - end) < 0.5) ? stop : line, x, z, true);
    }
  }
  for (let x = 22.5; x < 60; x += 1) {
    if (branches.every(([branch]) => branch !== x)) {
      lay(line, x, turnZ, false);
    }
  }
  for (const [shapes, dots] of [[line, false], [stop, true]] as const) {
    faces.push({ size: [1, 1], shape: mergeGeometries(shapes), paint: dots ? dotTile : lineTile, px: 44 });
  }
}
const [lineTile, dotTile] = [guideTile(false), guideTile(true)];

/** 長椅、窗邊兩個不鏽鋼的垃圾筒、雨庇底下吊著的指示牌。 */
function furniture(build: Build): void {
  for (const x of [-3.6, 6.4, 33.6]) {
    placed(build, 180, [x, WALK, 0.35], ({ parts }) => bench(parts, 0));
  }
  const { parts, low } = build;
  for (const x of low ? [] : [-9.6, 13.4]) {
    // 圓筒、黑色的底圈、往中間斜的蓋子，蓋子中間是投入口。
    parts.trim.push(tube(0.43, 0.43, 0.14, x, WALK, 1.4, 0x24272a, 14), tube(0.42, 0.42, 1.86, x, WALK + 0.14, 1.4, 0xa3a9ab, 14));
    parts.trim.push(tube(0.27, 0.44, 0.12, x, WALK + 1.98, 1.4, 0xb4b9ba, 14));
    parts.matte.push(dot(0, 0, 0, 0.28, 0x141618, 14).rotateX(-Math.PI / 2).translate(x, WALK + 2.09, 1.4));
  }
  // 雨庇底下吊著的兩塊指示牌：餐廳／洗手間往哪走。
  for (const [x, paint, wide] of [[-21, toMachines, 5], [36.4, toRestroom, 5.4]] as const) {
    const rail = (at: number): readonly [Point, Point] => [[at, 11.2, 5.2], [at, CANOPY.low, 5.2]];
    for (const at of [x - wide / 2 + 0.5, x + wide / 2 - 0.5]) {
      parts.trim.push(bar(...rail(at), 0.07, 0x5d6365));
    }
    parts.trim.push(only(block(x - wide / 2, x + wide / 2, 10.1, 11.2, 5.02, 5.36, shade(SKIN.dark, 0.9)), 'front', 'left', 'right', 'up', 'down'));
    build.faces.push({ size: [wide, 1], shape: flat([wide - 0.14, 0.98], [x, 10.65, 5.4]), paint, glow: 1.1, px: 44 });
  }
}
const [toMachines, toRestroom] = [strip('← 自販機　お食事 →', '#24324a', '#ffffff'), strip('お手洗い →', '#f2f2ec', '#1f3a5a')];

export function restStopFront(build: Build): void {
  windows(build);
  entrance(build);
  restrooms(build);
  infoBoard(build);
  phoneBooth(build);
  hydrant(build);
  guidePath(build);
  furniture(build);
  // 車最遠開得到 z = 11.48（關卡的邊界）：旗子與座子都在它後面。離雨庇的柱子遠一點，兩樣合起來才不會遮住車。
  const places = [[-1.4, 10.6, 6], [5.2, 10.8, -9], [12, 10.5, 4], [29.6, 10.7, -5]] as const;
  places.forEach(([x, z, turn], index) => banner(build, x, z, turn, FLAGS[index]));
}
