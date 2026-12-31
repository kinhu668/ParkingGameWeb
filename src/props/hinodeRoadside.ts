// 5-1 縣道兩邊的東西。南邊：一排電線桿、白色的護欄、「茶畑前」站牌與長椅、停車場出口對面的反射鏡；
// 北邊：便利商店的高招牌、灌木裡的七面旗子、跨到車道上的藍色路標、店自己的引入柱。
// 原點是關卡的原點，y = 0 是柏油；單位是英尺。
import { CircleGeometry, CylinderGeometry, Group, PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry, type Mesh } from 'three';
import { createRng } from '../core/rng';
import { HINODE_FLAGS } from '../level/obstacleOutlines';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { arc, bent, turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { BANNERS, busStop, guideSign, pylonLogo, pylonParking, timetable } from './hinodeRoadsideSigns';
import { createPoles, onPole, strungWires, type PoleRow } from './japanPoles';
import { createSigns, flat, type SignFace } from './japanSigns';
import { tinted } from './lotProps';
import { bar, block, only, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { wire } from './wires';

const [WHITE, GALVANIZED, CEMENT] = [0xdcdad0, 0xa1a6a4, 0xb0aba0] as const;
/** 人行道、植栽帶的地面。 */
const [WALK, BED] = [CURB_HEIGHT_FT, 0.42] as const;

/** 每 30 公尺一根，路的兩頭往外幾根是遠景；low 不畫最外面的兩根。 */
const ROW: PoleRow = {
  style: 'tidy',
  road: 'north',
  places: [
    { x: -418, z: 81.6, far: true }, { x: -336, z: 81.6, far: true }, { x: -238, z: 81.6, far: true, transformer: true }, { x: -139, z: 81.6 },
    { x: -40, z: 81.6, transformer: true }, { x: 58, z: 81.6 }, { x: 157, z: 81.6, transformer: true }, { x: 256, z: 81.6, far: true },
    { x: 355, z: 81.6, far: true, transformer: true }, { x: 418, z: 81.6, far: true },
  ],
};

// ── 對面的人行道 ─────────────────────────────────────────────────────────

const RAIL = { z: 79.6, high: 2.75, low: 1.7, post: 9.84 } as const;
/** 車開得到的附近；再過去的柱子簡單畫。 */
const NEAR: Spot = [-140, 126];

/** 白色的鋼管護欄：站牌那一頭彎成一個半圓收起來。每隔幾根，柱頂有反光片：往東開的人看到橘的（右側），往西的看到白的（左側）。 */
function guardRail({ trim }: Parts, end: number, away: 1 | -1, low: boolean): void {
  const reach = (RAIL.high - RAIL.low) / 2;
  const turn = arc(end + away * (reach + 0.08), RAIL.low + reach, RAIL.z, reach, 90, 90 + away * 180, low ? 4 : 9);
  const far = away * 420;
  trim.push(pipe([[far, RAIL.high, RAIL.z], ...turn, [far, RAIL.low, RAIL.z]], 0.08, WHITE, low ? 4 : 8, 'open'));
  for (let index = 0; Math.abs(end + away * (0.75 + index * RAIL.post)) < 420; index += 1) {
    const x = end + away * (0.75 + index * RAIL.post);
    const near = x > NEAR[0] && x < NEAR[1];
    if (low && !near && index % 2 === 0) {
      continue;
    }
    const sides = near ? (low ? 5 : 10) : 4;
    const post = turned(
      near && !low ? [[0.15, 0], [0.15, 2.42], [0.1, 2.5], [0.01, 2.53]] : [[0.15, 0], [0.13, 2.5]], x, WALK, RAIL.z, shade(WHITE, 0.95 + 0.07 * ((index * 0.618) % 1)), sides,
    );
    // 腳邊的鏽與泥。
    trim.push(tinge(post, (_x, y) => (y < 0.6 ? [0.62, 0.52, 0.42] : [1, 1, 1])));
    if (near && !low && index % 3 === 1) {
      for (const [side, color] of [[-1, 0xe08a28], [1, 0xf0f0ea]] as const) {
        trim.push(turned([[0.17, 0], [0.17, 0.05], [0.01, 0.06]], 0, 0, 0, color, 12).rotateZ(-side * (Math.PI / 2)).translate(x, 3.2, RAIL.z));
      }
      trim.push(only(block(x - 0.03, x + 0.03, 2.98, 3.08, RAIL.z - 0.05, RAIL.z + 0.05, GALVANIZED), 'front', 'back', 'left', 'right'));
    }
  }
}

/** 站牌轉了一點角度：路上開過來的、對面走過來的都看得到。 */
const STOP = { x: -6, z: 80.4, turnDeg: 24 } as const;

function busStopAndBench({ trim, stone }: Parts, faces: SignFace[], low: boolean): void {
  const sides = low ? 14 : 30;
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY((STOP.turnDeg * Math.PI) / 180).translate(STOP.x, 0, STOP.z);
  trim.push(
    place(turned([[1.13, -0.07], [1.16, -0.05], [1.16, 0.05], [1.13, 0.07]], 0, 0, 0, 0x9aa09d, sides).rotateX(Math.PI / 2).translate(0, 9.3, 0)),
    place(block(-0.74, 0.74, 5.59, 7.61, -0.07, 0.07, 0x8c9290)),
    turned([[0.085, 0.2], [0.085, 8.4]], STOP.x, WALK, STOP.z, 0xc9ccc6, low ? 6 : 12),
  );
  for (const turn of [0, Math.PI]) {
    faces.push(
      { size: [2.2, 2.2], shape: place(new CircleGeometry(1.1, sides).translate(0, 9.3, 0.1).rotateY(turn)), paint: busStop, px: 96 },
      { size: [1.36, 1.9], shape: place(new PlaneGeometry(1.36, 1.9).translate(0, 6.6, 0.1).rotateY(turn)), paint: timetable, px: 110 },
    );
  }
  stone.push(turned([[0.62, 0], [0.6, 0.17], [0.52, 0.22], [0.09, 0.24]], STOP.x, WALK, STOP.z, CEMENT, low ? 8 : 18));

  // 褪色的藍色塑膠長椅。
  const [x0, x1, z, seat] = [-14.6, -9.4, 82.9, WALK + 1.36] as const;
  for (const at of [0, 0.44, 0.88]) {
    trim.push(only(block(x0, x1, seat, seat + 0.1, z - 0.62 + at, z - 0.24 + at, shade(0x7ba3bb, 1 - 0.05 * at)), 'back', 'front', 'left', 'right', 'up', 'down'));
  }
  for (const up of [0.62, 1.06]) {
    trim.push(only(block(x0, x1, seat + up, seat + up + 0.34, z + 0.62 + up * 0.12, z + 0.7 + up * 0.12, 0x7299b3), 'back', 'front', 'left', 'right', 'up', 'down'));
  }
  for (const x of [x0 + 0.5, x1 - 0.5]) {
    trim.push(
      pipe(bent([[x, WALK, z - 0.5], [x, seat - 0.04, z - 0.5], [x, seat - 0.04, z + 0.6], [x, seat + 1.4, z + 0.8]], 0.2, low ? 1 : 3), 0.05, 0x8d9392, low ? 4 : 6, 'open'),
    );
    trim.push(pipe([[x, WALK, z + 0.62], [x, seat - 0.04, z + 0.56]], 0.05, 0x8d9392, low ? 4 : 6, 'open'));
  }
}

/** 反射鏡上半圈的遮簷：正上方最深，往兩側收到沒有。朝 −Z。 */
function hood(radius: number, deep: number, sides: number, color: number): BufferGeometry {
  const piece = new CylinderGeometry(radius, radius, 1, sides, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const at = piece.getAttribute('position');
  for (let index = 0; index < at.count; index += 1) {
    at.setZ(index, at.getZ(index) > 0 ? 0 : -deep * Math.sqrt(Math.max(0, at.getY(index) / radius)));
  }
  return tinted(piece, color);
}

/** 道路反射鏡：橘色的桿子，從停車場出來的人看得到兩邊的來車。 */
function convexMirror({ trim, steel, stone }: Parts, low: boolean): void {
  const [x, z, y, orange] = [-31, 82.3, 9.2, 0xd9692a] as const;
  const [sides, radius] = [low ? 14 : 28, 1.3];
  const face = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-0.14).translate(x, y, z - 0.35);
  // 鏡面是大球的一小片；朝北、微微往下看。
  steel.push(face(tinted(new SphereGeometry(4, sides, low ? 2 : 5, 0, Math.PI * 2, 0, Math.asin(radius / 4)).translate(0, -3.78, 0).rotateX(-Math.PI / 2), 0xe8ecec)));
  trim.push(
    face(turned([[0.2, -0.2], [radius + 0.02, -0.1], [radius + 0.1, 0.1], [radius + 0.02, 0.14]], 0, 0, 0, orange, sides).rotateX(-Math.PI / 2)),
    face(hood(radius + 0.08, 0.62, low ? 8 : 16, orange)),
    turned([[0.145, 0], [0.145, y + 0.9], [0.02, y + 0.98]], x, WALK, z, orange, low ? 6 : 12),
    only(bar([x, y, z - 0.3], [x, y, z], 0.2, 0x8a8f8d), 'left', 'right', 'up', 'down'),
    ...(low ? [] : [only(block(x - 0.32, x + 0.32, 6.1, 7.3, z - 0.19, z - 0.15, WHITE), 'back', 'left', 'right', 'up', 'down')]),
  );
  stone.push(turned([[0.55, 0], [0.55, 0.06], [0.14, 0.08]], x, WALK, z, CEMENT, low ? 8 : 16));
}

// ── 店的這一邊 ───────────────────────────────────────────────────────────

/** 高招牌：柱子、兩個燈箱（東西兩面）。 */
const PYLON = { x: -47, z: 42.5, thick: 1.1, wide: 8.6 } as const;

function pylon({ trim, stone }: Parts, faces: SignFace[], low: boolean): BuildingBlock[] {
  const { x, z, thick, wide } = PYLON;
  const sides = low ? 10 : 24;
  trim.push(
    turned([[0.6, 0.3], [0.56, 12], [0.5, 21.4]], x, 0, z, 0xd3d0c5, sides),
    turned([[0.64, 0.24], [0.64, 0.36], [0.58, 0.38]], x, 0, z, 0x8f9391, sides),
    // 配電箱與它的管線。
    only(block(x - 0.86, x - 0.5, 5.2, 6.7, z - 0.42, z + 0.42, 0xbdbdb3), 'left', 'front', 'back', 'up', 'down'),
    pipe([[x - 0.62, 5.2, z], [x - 0.64, 0.3, z]], 0.06, 0x9b9d97, low ? 4 : 7, 'open'),
  );
  stone.push(turned([[0.65, 0], [0.65, 0.55]], x, 0, z, CEMENT, sides), turned([[0.65, 0.55], [0.01, 0.56]], x, 0, z, CEMENT, sides));
  // 維修用的踏腳桿。
  for (let y = 9; y < 17.4; y += low ? 2.6 : 1.3) {
    trim.push(only(block(x - 0.5, x + 0.5, y, y + 0.07, z - 0.86, z - 0.8, 0xb9b8ae), 'back', 'front', 'up', 'down', 'left', 'right'));
    trim.push(...[-0.46, 0.46].map((side) => only(block(x + side - 0.03, x + side + 0.03, y, y + 0.07, z - 0.84, z - 0.3, 0xb9b8ae), 'left', 'right', 'up', 'down')));
  }
  const boxes = ([[21.3, 29.9, pylonLogo], [17.6, 20.8, pylonParking]] as const).map(([y0, y1, paint]): BuildingBlock => {
    const [half, side] = [thick / 2, wide / 2];
    trim.push(only(block(x - half, x + half, y0 + 0.01, y1 - 0.01, z - side + 0.01, z + side - 0.01, 0xc3c2b8), 'left', 'right', 'front', 'back', 'up', 'down'));
    // 兩面各一圈鋁框，中間是壓克力的牌面。
    for (const face of [-1, 1]) {
      const [a, b] = face < 0 ? [x - half - 0.06, x - half + 0.02] : [x + half - 0.02, x + half + 0.06];
      const frame = [
        [y0, y0 + 0.13, -side, side], [y1 - 0.13, y1, -side, side], [y0 + 0.13, y1 - 0.13, -side, -side + 0.13], [y0 + 0.13, y1 - 0.13, side - 0.13, side],
      ] as const;
      for (const [low0, high0, from, to] of frame) {
        trim.push(only(block(a, b, low0, high0, z + from, z + to, 0xcfcec5), face < 0 ? 'left' : 'right', 'up', 'down', 'front', 'back'));
      }
      faces.push(
        {
          size: [wide - 0.2, y1 - y0 - 0.2], shape: flat([wide - 0.2, y1 - y0 - 0.2], [x + face * (half + 0.02), (y0 + y1) / 2, z], face < 0 ? 270 : 90), paint, glow: 1.4, px: 44,
        },
      );
    }
    return { x0: x - half, x1: x + half, front: z + side, back: z - side, base: y0, top: y1 };
  });
  return [{ x0: x - 0.6, x1: x + 0.6, front: z + 0.6, back: z - 0.6, top: 17.6 }, ...boxes];
}

/** 旗子是 45 × 150 公分的那一種：從對面看過來，布的上緣剛好在店招的紅線底下。 */
const FLAG = { wide: 1.48, high: 4.92, top: 9.12 } as const;

/** 一面旗子的布：上緣套在橫桿上，越靠外面、越往下越會飄。 */
function cloth(seed: number, turnDeg: number, low: boolean): BufferGeometry {
  const { wide, high } = FLAG;
  const phase = createRng(seed)() * Math.PI * 2;
  const piece = new PlaneGeometry(wide, high, low ? 2 : 6, low ? 4 : 12);
  const at = piece.getAttribute('position');
  for (let index = 0; index < at.count; index += 1) {
    const [out, down] = [at.getX(index) / wide + 0.5, 0.5 - at.getY(index) / high];
    const free = out * Math.min(1, down * 3);
    at.setXYZ(
      index,
      0.08 + wide * out * (1 - 0.05 * free),
      -high * down - 0.05 * out * out,
      free * (0.17 * Math.sin(down * 7.4 + out * 1.8 + phase) + 0.1 * Math.sin(out * 5 - down * 3 + phase)),
    );
  }
  piece.computeVertexNormals();
  return piece.rotateY((turnDeg * Math.PI) / 180);
}

/** 塑膠水桶座、兩節的桿子、上面的橫桿、把布扣在桿子上的帶子。 */
function flags({ trim }: Parts, faces: SignFace[], low: boolean): BuildingBlock[] {
  const { wide, high, top } = FLAG;
  return HINODE_FLAGS.x.map((x, index): BuildingBlock => {
    const [z, turnDeg] = [HINODE_FLAGS.z, [-9, 7, -4, 11, -13, 5, -7][index] ?? 0];
    const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY((turnDeg * Math.PI) / 180).translate(x, 0, z);
    trim.push(
      turned(
        low ? [[0.57, 0], [0.54, 0.28], [0.05, 0.36]] : [[0.56, 0], [0.58, 0.08], [0.54, 0.26], [0.12, 0.31], [0.1, 0.5], [0.05, 0.52]], x, BED, z,
        index % 3 === 1 ? 0x9fa7a8 : 0xc9cbc4, low ? 8 : 18,
      ),
      turned(
        low ? [[0.05, 0.3], [0.045, top - BED + 0.05]] : [[0.055, 0.3], [0.055, 4.1], [0.04, 4.14], [0.04, top - BED + 0.05], [0.01, top - BED + 0.08]],
        x, BED, z, 0xdadbd4, low ? 5 : 8,
      ),
      place(pipe([[0, top, 0], [wide + 0.12, top, 0]], 0.025, 0xdadbd4, low ? 3 : 5, 'capped')),
      ...(
        low ? [] : [0.35, 1.2, 2.1, 3, 3.9, 4.7].map(
          (down) => place(only(block(-0.055, 0.1, top - down - 0.1, top - down, -0.055, 0.055, 0xe6e3d8), 'front', 'back', 'up', 'down', 'left')),
        )
      ),
    );
    faces.push({ size: [wide, high], shape: cloth(0x77 + index, turnDeg, low).translate(x, top, z), paint: BANNERS[index] ?? BANNERS[0] ?? busStop, cloth: true, px: 78 });
    return { x0: x, x1: x + wide, front: z + 0.2, back: z - 0.2, base: top - high, top };
  });
}

/** 藍色的路標：一根柱子、兩支橫臂，牌子懸在往東的車道上面。 */
const GUIDE = { x: 84, z: 49, board: [12.5, 7.6], y: 19.8, middle: 58 } as const;

function guide({ trim, stone }: Parts, faces: SignFace[], low: boolean): BuildingBlock[] {
  const { x, z, board: [wide, high], y, middle } = GUIDE;
  const sides = low ? 7 : 16;
  trim.push(
    turned([[0.375, 0], [0.36, 8], [0.25, 23.6], [0.02, 23.7]], x, WALK, z, GALVANIZED, sides),
    turned([[0.62, 0], [0.62, 0.09], [0.37, 0.12]], x, WALK, z, shade(GALVANIZED, 0.85), low ? 6 : 12),
    only(block(x - 0.16, x + 0.16, 2.4, 3.6, z - 0.4, z - 0.3, shade(GALVANIZED, 0.9)), 'back', 'left', 'right', 'up', 'down'),
    ...[y - 2.5, y + 2.5].flatMap((at) => [
      pipe([[x, at, z], [x, at + 0.1, middle + wide / 2 - 0.6]], 0.14, GALVANIZED, low ? 5 : 9, low ? 'open' : 'capped'),
      only(block(x - 0.38, x + 0.38, at - 0.3, at + 0.3, z - 0.38, z + 0.38, shade(GALVANIZED, 0.88)), 'left', 'right', 'up', 'down', 'front', 'back'),
    ]),
    // 牌子的背面與四邊；背後三條補強的骨架。
    only(block(x - 0.42, x - 0.36, y - high / 2, y + high / 2, middle - wide / 2, middle + wide / 2, 0x9ba09e), 'right', 'up', 'down', 'front', 'back'),
    ...(
      low ? [] : [-4.2, 0, 4.2].map(
        (side) => only(
          block(x - 0.36, x - 0.14, y - high / 2 + 0.3, y + high / 2 - 0.3, middle + side - 0.1, middle + side + 0.1, 0x8d9290), 'front', 'back', 'right', 'up', 'down',
        ),
      )
    ),
  );
  stone.push(turned([[0.9, 0], [0.9, 0.03], [0.4, 0.04]], x, WALK, z, CEMENT, low ? 8 : 18));
  faces.push({ size: [wide, high], shape: flat([wide, high], [x - 0.44, y, middle], 270), paint: guideSign, px: 46 });
  return [
    { x0: x - 0.4, x1: x + 0.4, front: z + 0.4, back: z - 0.4, top: 24 }, { x0: x - 0.45, x1: x + 0.15, front: middle + wide / 2, back: z, base: y - high / 2, top: y + high / 2 },
  ];
}

/** 店自己的引入柱：電從對面的電線桿過來，到這裡經過電錶再進地下。 */
const SERVICE = { x: 73.3, z: 38, top: 21.4 } as const;

function servicePole({ trim, stone }: Parts, low: boolean): void {
  const { x, z, top } = SERVICE;
  trim.push(
    turned([[0.24, 0], [0.19, top - BED], [0.02, top - BED + 0.12]], x, BED, z, 0x8b8a80, low ? 7 : 14),
    only(block(x - 0.62, x + 0.62, 5, 7.1, z + 0.18, z + 0.8, 0xc4c4b9), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.28, x + 0.28, 7.5, 8.4, z + 0.18, z + 0.52, 0xb2b3aa), 'front', 'left', 'right', 'up', 'down'),
    pipe(
      bent([[x + 0.1, BED, z + 0.4], [x + 0.1, 7.6, z + 0.36], [x + 0.06, 8.6, z + 0.28], [x + 0.04, top - 0.5, z + 0.24]], 0.3, low ? 1 : 3), 0.07, 0x77776e, low ? 4 : 7, 'open',
    ),
  );
  stone.push(turned([[0.6, 0], [0.58, 0.14], [0.2, 0.16]], x, BED, z, CEMENT, low ? 8 : 16));
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/** 沿路的線，再加上到店裡的一條；東邊那根桿子被它往北拉，南邊有一條支線撐著。 */
function wires(row: PoleRow, { detail }: BuildingOptions, { trim }: Parts): BufferGeometry[] {
  const to = ROW.places.find(({ x }) => x === 58) ?? { x: 58, z: 81.6 };
  const guy = [new Vector3(...onPole(ROW, to, [0, 25.6, -0.5])), new Vector3(to.x, 0.2, 91)] as const;
  const [foot, cover] = [guy[1], guy[1].clone().lerp(guy[0], 0.27)];
  trim.push(pipe([foot.toArray(), cover.toArray()], 0.075, 0xd9b52a, detail === 'low' ? 4 : 7, 'open'));
  return [
    ...strungWires(row, detail),
    wire(new Vector3(...onPole(ROW, to, [-0.3, 27.4, 0.75])), new Vector3(SERVICE.x, SERVICE.top - 0.4, SERVICE.z + 0.2), 0.04, 1.5, detail),
    wire(...guy, 0.028, 0.05, 'low'),
  ];
}

export function createHinodeRoadside(options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const row = low ? { ...ROW, places: ROW.places.slice(1, -1) } : ROW;
  const [kerb, high, waving, air] = [createParts(), createParts(), createParts(), createParts()];
  const faces: SignFace[] = [];
  guardRail(kerb, -16.5, -1, low);
  guardRail(kerb, 4, 1, low);
  busStopAndBench(kerb, faces, low);
  convexMirror(kerb, low);
  servicePole(kerb, low);
  air.wires.push(...wires(row, options, kerb));
  const thin = (parts: Parts, blocks: readonly BuildingBlock[]): Group => assembleBuilding('hinodeRoadside', parts, { ...options, blocks, thin: true });
  const groups = {
    signs: thin(kerb, guide(kerb, faces, low)),
    glow: thin(high, pylon(high, faces, low)),
    cloth: thin(waving, flags(waving, faces, low)),
  } as const;
  // 牌面跟著它的柱子一起淡：每一種牌面剛好只在一組裡。
  for (const mesh of createSigns('hinodeRoadside', faces, options)) {
    groups[kindOf(mesh)].add(mesh);
  }
  const group = new Group().add(createPoles('hinodeRoadside', row, detail), assembleBuilding('hinodeRoadside', air, { ...options, blocks: [] }), ...Object.values(groups));
  group.name = 'hinodeRoadside';
  return group;
}

const kindOf = (mesh: Mesh): 'signs' | 'glow' | 'cloth' => (mesh.name.endsWith('glow') ? 'glow' : mesh.name.endsWith('cloth') ? 'cloth' : 'signs');
