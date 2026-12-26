// 2-1 的郵局：1930 年代的公共建築，簡化的古典樣式——花崗石的牆腳、淺色石灰石、有凹槽的扁平壁柱、七格高窗配青銅的窗框與窗間板。
// 入口在正中間那一格（x = −36），左右各三格；最西邊 8 ft 是往裡退一點的側翼，樓上辦公室的門開在這裡。
// 玻璃後面的大廳在 northPostLobby.ts。單位是英尺；正面最前緣是 z = 0。
import { Color, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { SHRUB_COLORS } from './foliage';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { ashlar, circle, emblem, flutedPath, mapleLeaf, molding, relief, reveals, roofing, rooftopUnit, upperWindow } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import { postLobby, stairHall } from './northPostLobby';
import { crate, post, quad, rail, sash, slab, spread, thin, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import { addressPlate, downspout, panel, roofVent, shell, skylight, stain, tube, type BuildingOptions, type Parts } from './storefrontKit';

const POST_OFFICE = { x0: -80, x1: 0, back: -56, top: 24 } as const;
const DECK_FT = 20.4;
/** 入口的中線。 */
const POST_CENTER = -36;
/** 主樓的西端；再過去是側翼。 */
const MAIN_X0 = -72;
/** 每一側的三扇窗，離中線多遠；兩扇之間是壁柱。 */
const POST_WINDOWS = [[8, 14], [16.2, 22.2], [24.4, 30.4]] as const;
/** 門口那一格的半寬。 */
const PORTAL = 4.6;

const LIMESTONE = 0xdfd1b5;
const GRANITE = 0x8d877d;
const BRONZE = 0x64503a;
const BRASS = 0xc9a768;

/** 主樓與側翼的牆面、玻璃。 */
const WALL_Z = -0.45;
const WING_Z = -1.45;
const GLASS_Z = -1.95;
/** 花崗石牆腳、窗台、窗頂、簷口下緣。 */
const [BASE, SILL, HEAD, CORNICE] = [2.35, 3.1, 17, 21];

const SIDES = [-1, 1] as const;
/** 離中線 from 到 to 的一段，放到左邊或右邊。 */
const span = (side: -1 | 1, from: number, to: number): Spot => (side === 1 ? [POST_CENTER + from, POST_CENTER + to] : [POST_CENTER - to, POST_CENTER - from]);

/** 一扇高窗：石頭的窗下牆與窗台、青銅窗框、上下兩段玻璃，中間一塊鑄銅的窗間板。 */
function tallWindow(parts: Parts, [x0, x1]: Spot, detail: VehicleDetail): void {
  const middle = (x0 + x1) / 2;
  parts.trim.push(
    panel(x0, x1, BASE, SILL, WALL_Z - 0.5, shade(LIMESTONE, 0.94)),
    slab(x0, x1, SILL - 0.05, SILL + 0.16, GLASS_Z, WALL_Z - 0.3, shade(LIMESTONE, 1.03)),
  );
  const [low, high] = [10.8, 13];
  const columns = spread(x0 + 0.07, x1 - 0.07, 3);
  sash(parts, GLASS_Z, columns, spread(SILL + 0.3, low, 4), BRONZE, 0.15, 0.3, detail);
  sash(parts, GLASS_Z, columns, spread(high, HEAD - 0.14, 2), BRONZE, 0.15, 0.3, detail);
  // 窗間板：外框、三塊凹板，中間一片楓葉。
  parts.trim.push(
    panel(x0, x1, low, high, GLASS_Z + 0.06, shade(BRONZE, 0.8)),
    thin(detail, rail, x0, x1, low, low + 0.26, GLASS_Z, GLASS_Z + 0.26, BRONZE),
    thin(detail, rail, x0, x1, high - 0.26, high, GLASS_Z, GLASS_Z + 0.26, BRONZE),
    ...columns.slice(1, -1).map((x) => thin(detail, post, x - 0.13, x + 0.13, low, high, GLASS_Z, GLASS_Z + 0.22, BRONZE)),
    ...columns.slice(0, -1).map((x, index) => {
      const center = x + (x1 - x0 - 0.14) / 6;
      return index === 1
        ? emblem(mapleLeaf(1.4, detail), [middle, (low + high) / 2], GLASS_Z + 0.06, 0.1, 0xa98a52, detail)
        : relief([[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]], [center, (low + high) / 2], GLASS_Z + 0.07, 0.2, shade(BRONZE, 1.12));
    }),
  );
  parts.stains.push(stain(middle, x1 - x0 - 0.6, SILL - 0.02, detail === 'low' ? 3 : 7, 0.7, WALL_Z - 0.5, Math.round(x0 * 13) + 900));
}

/** 有凹槽的扁平壁柱：柱礎、柱身、簡化的柱頭（三道直槽與一片楓葉）。 */
function pilaster(parts: Parts, [x0, x1]: Spot, detail: VehicleDetail): void {
  const front = WALL_Z - 0.12;
  parts.trim.push(
    molding(flutedPath(x0, x1, GLASS_Z - 0.2, front, 5, detail), [[0, BASE], [0, 15.7]], LIMESTONE),
    slab(x0 - 0.04, x1 + 0.04, BASE, 3.2, GLASS_Z, front + 0.1, shade(LIMESTONE, 0.97)),
    slab(x0 - 0.02, x1 + 0.02, 15.5, 15.7, GLASS_Z, front + 0.07, shade(LIMESTONE, 1.03)),
    slab(x0 - 0.05, x1 + 0.05, 15.86, HEAD, GLASS_Z, front + 0.12, LIMESTONE),
  );
  const middle = (x0 + x1) / 2;
  if (detail === 'high') {
    parts.trim.push(emblem(mapleLeaf(0.82, detail), [middle, 16.42], front + 0.12, 0.05, shade(LIMESTONE, 1.06), detail));
    for (const side of SIDES) {
      const x = middle + side * 0.78;
      parts.trim.push(...[-0.12, 0.12].map((dx) => slab(x + dx - 0.05, x + dx + 0.05, 16.02, 16.84, front + 0.12, front + 0.18, LIMESTONE)));
    }
  }
}

/** 平的石板柱：入口兩旁與主樓兩端。 */
function pier(parts: Parts, [x0, x1]: Spot, detail: VehicleDetail, seed: number): void {
  parts.trim.push(
    only(block(x0, x1, BASE, HEAD, GLASS_Z - 0.75, WALL_Z - 0.02, shade(LIMESTONE, 0.97)), 'left', 'right'),
    ashlar([x0, x1, BASE, HEAD], WALL_Z, LIMESTONE, [detail === 'low' ? x1 - x0 : 2.75, detail === 'low' ? 2.95 : 1.63], createRng(seed)),
  );
}

/** 窗子上面的雕刻帶：每一格一塊淺浮雕，柱子上方三道直槽。 */
function carvedBand(parts: Parts, detail: VehicleDetail): void {
  const [low, high, z] = [HEAD, 18.35, WALL_Z];
  parts.trim.push(only(block(MAIN_X0, POST_OFFICE.x1, low, high, GLASS_Z - 0.8, z, LIMESTONE), 'front', 'down', 'right', 'left'));
  const light = shade(LIMESTONE, 1.05);
  const middle = (low + high) / 2 + 0.03;
  for (const side of SIDES) {
    for (const [index, [from, to]] of POST_WINDOWS.entries()) {
      const [x0, x1] = span(side, from, to);
      const center = (x0 + x1) / 2;
      parts.trim.push(relief(circle(0.5, detail === 'low' ? 6 : 14), [center, middle], z + 0.005, 0.2, light));
      // 圓花兩旁一片一片斜的葉子，朝中間倒。
      const leaves = detail === 'low' ? 2 : 5;
      for (const flip of SIDES) {
        for (let leaf = 0; leaf < leaves; leaf += 1) {
          const x = center + flip * (0.86 + (leaf + 0.5) * (2 / leaves));
          const [half, lean] = [1 / leaves, flip * 0.16];
          parts.trim.push(relief([[-half + lean, -0.42], [half * 0.4 + lean, -0.42], [half - lean, 0.42], [-half * 0.4 - lean, 0.42]], [x, middle], z + 0.005, 0.13, light));
        }
      }
      const next = POST_WINDOWS[index + 1]?.[0];
      const over = next === undefined ? (to + 36) / 2 : (to + next) / 2;
      const column = POST_CENTER + side * over;
      parts.trim.push(...[-0.5, 0, 0.5].map((dx) => thin(detail, post, column + dx - 0.15, column + dx + 0.15, low + 0.16, high - 0.1, z, z + 0.11, light)));
    }
  }
  parts.trim.push(emblem(mapleLeaf(1.15, detail), [POST_CENTER, middle], z, 0.07, light, detail));
}

/** 雕刻帶以上：刻著局名的橫帶、簷口與底下一顆一顆的齒飾、牆頂。側翼往裡退，線腳跟著轉。 */
function crown(parts: Parts, detail: VehicleDetail): void {
  const { x0, x1, top } = POST_OFFICE;
  const plan: readonly Spot[] = [[x0, -4], [x0, WING_Z], [MAIN_X0, WING_Z], [MAIN_X0, WALL_Z], [x1, WALL_Z], [x1, -4]];
  const rng = createRng(0x90f1);
  const stone: Spot = detail === 'low' ? [12, 2.7] : [4.8, 1.34];
  parts.trim.push(
    molding(plan, [[0, 18.35], [0.24, 18.35], [0.24, 18.5], [0.1, 18.62], [0, 18.62]], shade(LIMESTONE, 1.03)),
    ashlar([MAIN_X0, x1, 18.62, CORNICE], WALL_Z, LIMESTONE, stone, rng),
    ashlar([x0, MAIN_X0, HEAD, CORNICE], WING_Z, LIMESTONE, stone, rng),
    // 正面的石頭轉過牆角 3 ft，再過去是普通的磚。
    only(block(x0, x1, HEAD, CORNICE, -4, WING_Z, shade(LIMESTONE, 0.96)), 'left', 'right'),
    only(block(MAIN_X0, x1, HEAD, CORNICE, WING_Z, WALL_Z - 0.02, shade(LIMESTONE, 0.96)), 'left', 'right'),
    molding(plan, [[0, 20.95], [0.16, 20.95], [0.16, 21.42], [0.9, 21.42], [0.9, 21.74], [1.02, 21.8], [1.14, 22], [1.14, 22.1], [0, 22.42]], shade(LIMESTONE, 1.02)),
    molding(plan.map(([x, z]): Spot => [x, z - 0.2]), [[0, 22.3], [0, 23.55], [0.14, 23.55], [0.14, 23.98], [-1.6, 23.98]], [LIMESTONE, LIMESTONE, shade(LIMESTONE, 1.05), shade(LIMESTONE, 0.92)]),
  );
  if (detail === 'high') {
    const teeth = [
      ...spread(MAIN_X0 + 0.3, x1 - 0.3, 88).map((x) => [x, WALL_Z] as const),
      ...spread(x0 + 0.3, MAIN_X0 - 0.3, 9).map((x) => [x, WING_Z] as const),
    ];
    parts.trim.push(...teeth.map(([x, z]) => only(block(x - 0.2, x + 0.2, 21.12, 21.42, z + 0.16, z + 0.5, LIMESTONE), 'front', 'right', 'down')));
  }
  parts.stains.push(
    ...[-66, -48, -24, -8].map((x) => stain(x, 13, 20.95, detail === 'low' ? 5 : 12, 1.5, WALL_Z, Math.round(x * 3) + 1200)),
    stain(-76, 6, 20.95, 5, 2.2, WING_Z, 1300),
  );
  const text = signText('post_office', 'MAPLE HOLLOW POST OFFICE');
  parts.letters.push(lettering(text, { x: POST_CENTER, y: 19, z: WALL_Z, height: 1.55, depth: 0.2, color: 0x4a3722 }, detail));
  // 側面的磚牆退 0.03 ft，讓轉過牆角的石頭蓋在外面。
  shell(parts, parts.brick, { ...POST_OFFICE, x0: x0 + 0.03, x1: x1 - 0.03, front: WING_Z - 0.3, base: 0, top: top - 0.1, deck: DECK_FT, color: 0xc7a58c, cap: { height: 0.3, out: 0, color: shade(LIMESTONE, 0.9) } });
}

/** 一扇銅門：門框、下半的銅板、玻璃外面的直格、直的長把手。 */
function bronzeDoor(parts: Parts, x0: number, x1: number, height: number, z: number, handleX: number, detail: VehicleDetail): void {
  const [stile, kick] = [0.42, 1.5];
  parts.glass.push(panel(x0, x1, kick, height, z, 0xffffff));
  parts.trim.push(
    post(x0 + 0.02, x0 + stile, 0.04, height, z - 0.1, z + 0.12, BRONZE),
    post(x1 - stile, x1 - 0.02, 0.04, height, z - 0.1, z + 0.12, BRONZE),
    thin(detail, rail, x0, x1, height - 0.45, height, z - 0.1, z + 0.12, BRONZE),
    thin(detail, rail, x0, x1, 0.04, kick, z - 0.1, z + 0.06, shade(BRONZE, 0.9)),
    ...spread(x0 + stile, x1 - stile, 4).slice(1, -1).map((x) => thin(detail, post, x - 0.035, x + 0.035, kick, height - 0.45, z + 0.02, z + 0.08, BRONZE)),
    ...[3.1, 5.9].map((y) => thin(detail, rail, x0 + stile, x1 - stile, y, y + 0.12, z + 0.02, z + 0.1, BRONZE)),
  );
  parts.steel.push(thin(detail, slab, x0 + 0.12, x1 - 0.12, 0.14, 0.85, z + 0.06, z + 0.09, BRASS), thin(detail, slab, handleX - 0.05, handleX + 0.05, 2.7, 5, z + 0.22, z + 0.32, BRASS));
}

/** 入口：往裡退的一格，兩扇銅門與兩旁的格窗、上面的銅楣與大玻璃。 */
function portal(parts: Parts, detail: VehicleDetail): void {
  const [x0, x1] = [POST_CENTER - PORTAL, POST_CENTER + PORTAL];
  const z = -2.55;
  const [doorTop, lintel] = [8.2, 9.7];
  parts.trim.push(
    // 門口一圈往外凸的石頭邊框。
    ...SIDES.map((side) => slab(...span(side, PORTAL - 0.02, PORTAL + 0.42), BASE, HEAD, WALL_Z, WALL_Z + 0.16, shade(LIMESTONE, 1.03))),
    only(block(x0, x1, 0, 0.09, z - 0.3, 0, shade(GRANITE, 1.1)), 'up'),
    slab(x0, x1, doorTop, lintel, z - 0.2, z + 0.42, BRONZE),
    thin(detail, slab, x0, x1, lintel - 0.24, lintel, z, z + 0.62, shade(BRONZE, 1.15)),
    relief(circle(0.62, detail === 'low' ? 8 : 20), [POST_CENTER, 8.86], z + 0.42, 0.06, shade(BRONZE, 0.8)),
    emblem(mapleLeaf(1, detail), [POST_CENTER, 8.86], z + 0.47, 0.08, 0xc2a05e, detail),
    ...SIDES.flatMap((side) => [8.55, 8.86, 9.17].map((y) => thin(detail, rail, ...span(side, 0.95, 4.2), y - 0.07, y + 0.07, z + 0.42, z + 0.48, shade(BRONZE, 1.2)))),
  );
  bronzeDoor(parts, POST_CENTER - 3.05, POST_CENTER - 0.02, doorTop, z, POST_CENTER - 0.55, detail);
  bronzeDoor(parts, POST_CENTER + 0.02, POST_CENTER + 3.05, doorTop, z, POST_CENTER + 0.55, detail);
  for (const side of SIDES) {
    const [a, b] = span(side, 3.25, 4.5);
    sash(parts, z, [a, b], spread(1.5, doorTop, 5), BRONZE, 0.22, 0.34, detail);
    parts.trim.push(thin(detail, slab, a, b, 0.05, 1.5, z - 0.15, z + 0.12, shade(BRONZE, 0.9)), post(...span(side, 3.02, 3.3), 0, doorTop, z - 0.12, z + 0.17, BRONZE));
  }
  // 兩扇門中間的縫裡有一條擋板（在玻璃前面），不會透光也不會反光。
  parts.trim.push(panel(POST_CENTER - 0.08, POST_CENTER + 0.08, 0.05, doorTop, z + 0.05, shade(BRONZE, 0.5)));
  sash(parts, z, [-4.45, -2.65, -0.9, 0.9, 2.65, 4.45].map((x) => POST_CENTER + x), [lintel, 10.8, 13, 14.95, HEAD - 0.1], BRONZE, 0.17, 0.36, detail);
}

/** 入口兩旁的大銅燈：上下兩支托架、八角的玻璃燈罩、尖頂。 */
function lantern(parts: Parts, x: number, y: number, wallZ: number, size: number, lampsLit: boolean, detail: VehicleDetail): void {
  const z = wallZ + 0.72 * size;
  const sides = detail === 'low' ? 5 : 8;
  const [low, high, radius] = [y, y + 1.9 * size, 0.42 * size];
  parts.trim.push(
    thin(detail, slab, x - 0.24 * size, x + 0.24 * size, low - 0.5 * size, high + 0.6 * size, wallZ, wallZ + 0.1, BRONZE),
    slab(x - 0.07, x + 0.07, low - 0.22 * size, low - 0.08 * size, wallZ, z, BRONZE),
    slab(x - 0.07, x + 0.07, high + 0.2 * size, high + 0.32 * size, wallZ, z, BRONZE),
    tube(radius * 1.18, radius * 0.5, 0.26 * size, x, low - 0.2 * size, z, BRONZE, sides),
    tube(radius * 0.45, radius * 1.3, 0.34 * size, x, high, z, BRONZE, sides),
    tube(0.02, radius * 0.45, 0.4 * size, x, high + 0.34 * size, z, BRONZE, sides),
    ...(detail === 'low' ? [] : spread(0, Math.PI, 4).map((angle) => {
      const [bx, bz] = [x + Math.cos(angle) * radius * 1.02, z + Math.sin(angle) * radius * 1.02];
      return post(bx - 0.035, bx + 0.035, low, high, bz - 0.05, bz + 0.03, BRONZE);
    })),
  );
  parts.inside.push(glowing(tube(radius, radius, high - low, x, low, z, 0xffffff, sides), lampsLit ? [2.9, 2.15, 1.2] : [0.86, 0.79, 0.62]));
}

/** 側翼：石板牆、樓上辦公室的銅門、上面一扇小窗、門牌與落水管。 */
function wing(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0 } = POST_OFFICE;
  const [door0, door1, top, z] = [-78, -74.4, 8.1, WING_Z - 0.9];
  const [win0, win1, sill, head] = [-77.5, -74.9, 10.9, 15.4];
  const face = shade(LIMESTONE, 0.98);
  const rng = createRng(0x3a1e);
  const stone: Spot = detail === 'low' ? [9, 3] : [2.6, 1.6];
  parts.trim.push(
    ashlar([x0, door0, BASE, HEAD], WING_Z, face, stone, rng),
    ashlar([door1, MAIN_X0, BASE, HEAD], WING_Z, face, stone, rng),
    ashlar([door0, door1, top, sill], WING_Z, face, stone, rng),
    ashlar([door0, door1, head, HEAD], WING_Z, face, stone, rng),
    ...[[door0, win0], [win1, door1]].map(([a = 0, b = 0]) => panel(a, b, sill, head, WING_Z, face)),
    // 門洞與窗洞的側面、窗台。
    molding([[door0, WING_Z], [door0, z - 0.2]], [[0, 0], [0, top]], shade(face, 0.94)),
    molding([[door1, z - 0.2], [door1, WING_Z]], [[0, 0], [0, top]], shade(face, 0.94)),
    only(block(door0, door1, top, top + 0.1, z - 0.2, WING_Z, face), 'down'),
    reveals([win0, win1, sill, head], WING_Z, WING_Z - z, shade(face, 0.94)),
    slab(win0 - 0.2, win1 + 0.2, sill - 0.25, sill, z, WING_Z + 0.14, shade(face, 1.04)),
    // 門上的小雨披與下面兩個托座。
    slab(door0 - 0.35, door1 + 0.35, top + 0.1, top + 0.42, WING_Z, WING_Z + 0.75, shade(face, 1.04)),
    ...[door0 - 0.18, door1 + 0.18].map((x) => thin(detail, slab, x - 0.16, x + 0.16, top - 0.5, top + 0.1, WING_Z, WING_Z + 0.4, face)),
    slab(door0, door1, 6.9, 7.15, z - 0.1, z + 0.16, BRONZE),
    ...[door0, door1 - 0.14].map((x) => post(x, x + 0.14, 0, top, z - 0.2, z + 0.06, BRONZE)),
  );
  bronzeDoor(parts, door0 + 0.12, door1 - 0.12, 6.9, z, door1 - 0.75, detail);
  sash(parts, z, [door0 + 0.12, (door0 + door1) / 2, door1 - 0.12], [7.15, top - 0.08], BRONZE, 0.16, 0.26, detail);
  upperWindow(parts, [win0, win1, sill, head], z + 0.25, { paint: BRONZE, curtain: 0xcdbf9d, blind: 0.4 }, detail);
  parts.inside.push(...stairHall([door0 - 0.3, door1 + 0.3], z - 0.25, detail));
  lantern(parts, -73.2, 6.2, WING_Z, 0.6, lampsLit, detail);
  addressPlate(parts, 114, -78.75, 6.3, WING_Z);
  downspout(parts, -79.75, WING_Z, 20.7, 0x6b5a43, detail);
  parts.stains.push(stain((win0 + win1) / 2, 2.4, sill - 0.25, 4, 2.2, WING_Z, 5521));
}

/** 牆腳靠著的矮石槽，種一排修得方方正正的樹籬：深色的心，正面、頂面與兩端密密貼著葉片。 */
function hedge(parts: Parts, x0: number, x1: number, detail: VehicleDetail, seed: number): void {
  const [back, front, top] = [0.12, 2, 1.05];
  parts.stone.push(
    crate(x0, x1, 0, top - 0.16, back, front - 0.06, shade(GRANITE, 0.95)),
    crate(x0 - 0.05, x1 + 0.05, top - 0.16, top, back, front, shade(GRANITE, 1.08)),
  );
  const [left, right, near, high] = [x0 + 0.42, x1 - 0.42, front - 0.4, top + 1.3];
  parts.matte.push(only(block(x0 + 0.2, x1 - 0.2, top, top + 0.012, back + 0.2, front - 0.22, 0x3a2c20), 'up'), crate(left, right, top, high, back + 0.2, near, 0x27361a));
  const rng = createRng(seed);
  const [size, step] = detail === 'low' ? [1.3, 1] : [0.62, 0.36];
  const cards: BufferGeometry[] = [];
  /** 貼在樹籬表面的一片葉子：turn 把朝 +Z 的葉片轉到那一面。 */
  const leaf = (x: number, y: number, z: number, turn: (card: BufferGeometry) => BufferGeometry): void => {
    const card = turn(new PlaneGeometry(size, size).rotateZ(rng() * 6.3).rotateX((rng() - 0.5) * 0.9).rotateY((rng() - 0.5) * 0.9)).translate(x + (rng() - 0.5) * 0.12, y + (rng() - 0.5) * 0.1, z);
    const light = (0.62 + 0.5 * ((y - top) / 1.3)) * (0.82 + 0.36 * rng());
    cards.push(tinted(card, new Color(SHRUB_COLORS[Math.floor(rng() * SHRUB_COLORS.length)] ?? 0x3d5528).multiplyScalar(1.25 * light).getHex()));
  };
  for (const x of spread(left, right, Math.round((right - left) / step))) {
    for (const y of spread(top + 0.2, high - 0.05, Math.round(1.05 / step))) {
      leaf(x, y, near + 0.02, (card) => card);
    }
    for (const z of spread(back + 0.4, near - 0.05, Math.round(1 / step))) {
      leaf(x, high, z, (card) => card.rotateX(-Math.PI / 2));
    }
  }
  for (const y of spread(top + 0.2, high, Math.round(1.1 / step))) {
    for (const z of spread(back + 0.3, near, Math.round(1.1 / step))) {
      leaf(right, y, z, (card) => card.rotateY(Math.PI / 2));
    }
  }
  parts.leaves.push(...cards);
}

/** 屋頂的旗杆與一面被風吹向西南的星條旗（簡化）：正反兩面，波浪從旗杆往外越來越大。 */
function flag(parts: Parts, detail: VehicleDetail): void {
  const [x, z, top] = [POST_CENTER, -2.05, 33.55];
  const sides = detail === 'low' ? 5 : 8;
  parts.steel.push(tube(0.07, 0.14, top - 22, x, 22, z, 0xd9d9d4, sides), tube(0.05, 0.16, 0.16, x, top + 0.2, z, BRASS, sides), tube(0.16, 0.05, 0.16, x, top + 0.04, z, BRASS, sides));
  parts.trim.push(tube(0.3, 0.42, 0.5, x, 23.9, z, shade(BRONZE, 1.1), sides));
  const [long, tall] = [7, 4];
  const at = (u: number, v: number): Vector3 => {
    const along = long * u * 0.95;
    const wave = 0.42 * u * Math.sin(u * 8.6 - v * 1.1) + 0.1 * Math.sin(u * 17 + v * 2) * u;
    return new Vector3(x - 0.1 - (along + wave) * Math.SQRT1_2, top - 0.35 - tall * (1 - v) - 0.95 * u ** 1.6 + 0.14 * Math.sin(u * 7) * u, z + 0.1 + (along - wave) * Math.SQRT1_2);
  };
  const columns = spread(0, 1, detail === 'low' ? 5 : 14);
  const [union, half] = [0.4, 6 / 13];
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const patch = (u0: number, u1: number, v0: number, v1: number, color: number): void => {
    const points = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    faces.push(points, [...points].reverse());
    colors.push(color, color);
  };
  for (const [index, u0] of columns.slice(0, -1).entries()) {
    const u1 = columns[index + 1] ?? u0;
    const blue = u0 < union - 0.01;
    for (let stripe = 0; stripe < (blue ? 6 : 13); stripe += 1) {
      patch(u0, u1, stripe / 13, (stripe + 1) / 13, stripe % 2 === 0 ? 0xa62630 : 0xeae6dc);
    }
    if (blue) {
      patch(u0, u1, half, 1, 0x24305c);
    }
  }
  if (detail === 'high') {
    // 星星：藍底上一排一排的白點，正反兩面各往外浮一點。
    for (const [row, v] of spread(half + 0.07, 0.93, 4).entries()) {
      for (const u of spread(0.035 + (row % 2) * 0.03, 0.365 - (row % 2) * 0.03, 5 - (row % 2))) {
        const points = [at(u - 0.012, v), at(u, v - 0.026), at(u + 0.012, v), at(u, v + 0.026)];
        for (const out of SIDES) {
          const lift = new Vector3(Math.SQRT1_2, 0, Math.SQRT1_2).multiplyScalar(-out * 0.03);
          const star = points.map((point) => point.clone().add(lift));
          faces.push(out === 1 ? star.reverse() : star);
          colors.push(0xf1eee6);
        }
      }
    }
  }
  parts.matte.push(polygons(faces, colors));
}

/** 屋頂：中間一排照亮分信室的天窗、兩台冷氣機組、通風管。 */
function roof(parts: Parts, detail: VehicleDetail): void {
  for (const x of detail === 'low' ? [-36] : [-46, -36, -26]) {
    skylight(parts, x, DECK_FT, -32);
  }
  roofing(parts, [POST_OFFICE.x0, POST_OFFICE.x1], [POST_OFFICE.back, WING_Z - 0.3], DECK_FT, 0xb7ab95, detail);
  rooftopUnit(parts, -62, DECK_FT, -40, 11, detail);
  rooftopUnit(parts, -12, DECK_FT, -36, 9, detail);
  for (const [x, z] of [[-70, -22], [-18, -18]] as const) {
    roofVent(parts, x, DECK_FT, z, 0.4, detail);
  }
}

export function postOffice(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  const { x0, x1 } = POST_OFFICE;
  // 花崗石的牆腳，在門口斷開。
  const profile: readonly Spot[] = [[0.43, 0], [0.43, 1.98], [0.2, 2.22], [-0.52, 2.36]];
  const runs: readonly (readonly Spot[])[] = [
    [[MAIN_X0, WING_Z], [MAIN_X0, WALL_Z], [POST_CENTER - PORTAL, WALL_Z], [POST_CENTER - PORTAL, -2.4]],
    [[POST_CENTER + PORTAL, -2.4], [POST_CENTER + PORTAL, WALL_Z], [x1, WALL_Z], [x1, WING_Z]],
  ];
  parts.stone.push(...runs.map((path) => molding(path, profile, [GRANITE, shade(GRANITE, 1.1), shade(GRANITE, 1.05)])));
  const wingBase: readonly Spot[] = [[0.3, 0], [0.3, 2], [0, 2.36]];
  parts.stone.push(molding([[x0, WING_Z], [-78, WING_Z], [-78, WING_Z - 0.8]], wingBase, GRANITE), molding([[-74.4, WING_Z - 0.8], [-74.4, WING_Z], [MAIN_X0, WING_Z]], wingBase, GRANITE));
  const seams = spread(x0 + 2, x1 - 4, 19).filter((x) => Math.abs(x - POST_CENTER) > 6 && x > MAIN_X0 + 1);
  parts.matte.push(polygons(seams.map((x) => quad(x - 0.02, x + 0.02, 0.05, 1.97, -0.012)), shade(GRANITE, 0.5)));

  for (const side of SIDES) {
    POST_WINDOWS.forEach(([from, to], index) => {
      tallWindow(parts, span(side, from, to), detail);
      const next = POST_WINDOWS[index + 1]?.[0];
      if (next !== undefined) {
        pilaster(parts, span(side, to, next), detail);
      }
    });
    pier(parts, span(side, PORTAL, 8), detail, 0x51de + side);
    pier(parts, span(side, 30.4, 36), detail, 0x51d0 + side);
    // 兩端的石柱上各一塊圓的楓葉浮雕。
    const x = POST_CENTER + side * 33.2;
    parts.trim.push(
      emblem(circle(1.3, detail === 'low' ? 10 : 28), [x, 13.2], WALL_Z, 0.1, shade(LIMESTONE, 0.97), detail),
      emblem(mapleLeaf(1.8, detail), [x, 13.2], WALL_Z + 0.1, 0.07, shade(LIMESTONE, 1.07), detail),
    );
    lantern(parts, POST_CENTER + side * 6.3, 6.5, WALL_Z, 1, lampsLit, detail);
  }
  carvedBand(parts, detail);
  crown(parts, detail);
  portal(parts, detail);
  wing(parts, lampsLit, detail);
  // 門口旁邊的投信口。
  parts.steel.push(thin(detail, slab, -28.9, -28.2, 3.5, 4.5, WALL_Z, WALL_Z + 0.06, BRASS), thin(detail, slab, -28.82, -28.28, 4.05, 4.25, WALL_Z + 0.06, WALL_Z + 0.12, shade(BRASS, 0.6)));
  const hedges = [[-71, -64.2], [-56.2, -43.2], [-28.8, -24], [-16, -1.2]] as const;
  for (const [index, [a, b]] of hedges.entries()) {
    hedge(parts, a, b, detail, 0x4ed6 + index);
  }
  flag(parts, detail);
  roof(parts, detail);
  parts.inside.push(...postLobby([MAIN_X0 + 1, x1 - 1], POST_CENTER, detail));
}
