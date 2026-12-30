// 4-6 機場的地面（airfield.ts）：一整片，草、巡邏道、滑行道、停機坪、漆的線全部在著色器裡（airfieldNight.ts）；
// 這裡擺站在地上的東西：滑行道的藍燈與綠燈、發亮的指示牌、風向袋、遠處跑道的燈。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { EAST_EDGE, glint, GROUND, hoop, loft, NORTH_EDGE, paint, shining, SURFACE, TAXIWAY, tagged, WEST_FENCE, type FieldParts } from './airfieldKit';
import type { Rgb } from './interiorKit';
import { block, cylinder, only, polygons, rod, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { panel, tube } from './storefrontKit';

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

const BLUE: Rgb = [0.12, 0.42, 4.2];
const GREEN: Rgb = [0.1, 2.6, 0.7];
const WHITE: Rgb = [2.6, 2.4, 1.9];
const AMBER: Rgb = [3, 1.5, 0.28];
const RED: Rgb = [4, 0.22, 0.12];

/** 滑行道：兩邊每 50 ft 一盞藍燈（站在 1 ft 高的短桿上），中線每 50 ft 一盞埋在地上的綠燈。 */
function taxiway(parts: FieldParts, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 5 : 8;
  for (let x = WEST_FENCE + 14; x < EAST_EDGE - 6; x += 50) {
    for (const side of [-1, 1]) {
      const z = TAXIWAY.z + side * (TAXIWAY.half + 6);
      parts.solid.push(shining(cylinder(0.12, 0.2, 0.32, x, GROUND + 0.8, z, 0, sides), [0.1, 0.34, 2.8]));
      if (detail === 'high') {
        parts.solid.push(paint(cylinder(0.5, 0.55, 0.12, x, GROUND, z, 0x6f726f, sides), 0.2), paint(tube(0.07, 0.1, 0.75, x, GROUND + 0.1, z, 0xc99a1e, 5), 0.2));
      }
      parts.glints.push(glint([x, GROUND + 0.98, z], 0.2, BLUE));
    }
    parts.solid.push(paint(cylinder(0.5, 0.55, 0.06, x + 25, GROUND, TAXIWAY.z, 0x55585a, sides), 0.3));
    parts.glints.push(glint([x + 25, GROUND + 0.14, TAXIWAY.z], 0.17, GREEN));
  }
}

/** 遠處的跑道：兩排白燈，尾端換成琥珀色；一組紅白的下滑道燈。燈站在地上，看過去幾乎連成一條線。 */
function runway(parts: FieldParts): void {
  for (const z of [-496, -522]) {
    for (let x = -412; x < EAST_EDGE - 8; x += 46) {
      parts.glints.push(glint([x, 1.6, z], 0.34, x > 340 ? AMBER : WHITE));
    }
  }
  for (const [index, color] of [RED, RED, WHITE, WHITE].entries()) {
    parts.glints.push(glint([-236 + 11 * index, 2.2, -486], 0.6, color));
  }
}

/**
 * 發亮的指示牌（FAA 的做法）：站在巡邏道與滑行道之間的草地上，牌面對著滑過來的飛機，從停車場看過去是斜的。
 * 所在位置是黑底黃字，方向是黃底黑字加箭頭：停機坪在北邊，往西滑的飛機（bound −1）看是右前方，往東的（1）是左前方。
 * 折得斷的腳、水泥座。照著朝 +Z 做好再轉過去。
 */
function guidance(parts: FieldParts, [here, there]: readonly [string, string], x: number, bound: -1 | 1): void {
  const z = -36.5;
  const turn = -bound * (Math.PI / 2 - 0.2);
  // 往東的那一塊左右相反：方向與箭頭在左邊。
  const span = (from: number, to: number): [number, number] => (bound < 0 ? [from, to] : [-to, -from]);
  const [low, high, split] = [0.75, 3.35, -1.1];
  const yellow: Rgb = [0.98, 0.6, 0.04];
  const black: Rgb = [0.012, 0.011, 0.009];
  const print = (text: string, at: number, color: Rgb): BufferGeometry => shining(lettering(text, { x: -bound * at, y: low + 0.45, z: 0.42, height: 1.7, depth: 0, color: 0 }, 'low'), color);
  // 箭頭朝上畫好，再往停機坪那一邊斜 45 度：三角的頭、一截桿子。
  const arrow = polygons([[V(0, 1.34, 0), V(-0.71, 0.28, 0), V(0.71, 0.28, 0)], [V(-0.25, -1.34, 0), V(0.25, -1.34, 0), V(0.25, 0.28, 0), V(-0.25, 0.28, 0)]], 0);
  parts.solid.push(
    ...[
      paint(only(block(...span(-3.6, 6.9), low - 0.1, high + 0.1, -0.3, 0.3, 0x24272a), 'front', 'left', 'right', 'up', 'back'), 0.3),
      shining(panel(...span(-3.45, split), low, high, 0.33, 0), black),
      shining(panel(...span(split, 6.75), low, high, 0.33, 0), yellow),
      ...[[-3.3, split - 0.12, low + 0.12, low + 0.24], [-3.3, split - 0.12, high - 0.24, high - 0.12], [-3.3, -3.18, low + 0.12, high - 0.12], [split - 0.24, split - 0.12, low + 0.12, high - 0.12]].map(([a = 0, b = 0, c = 0, d = 0]) => shining(panel(...span(a, b), c, d, 0.42, 0), yellow)),
      print(here, (-3.45 + split) / 2, yellow),
      print(there, 1.7, black),
      shining(arrow.rotateZ((bound * Math.PI) / 4).translate(-bound * 5.25, 2.05, 0.42), black),
      paint(only(block(...span(-4.2, 7.5), -0.1, 0.22, -1.1, 1.1, 0x8a867b), 'front', 'up', 'left', 'right', 'back'), 0.1),
      ...[-2.6, 1.6, 5.8].map((leg) => paint(tube(0.12, 0.12, 0.6, -bound * leg, 0.15, 0, 0x7e8284, 5), 0.2)),
    ].map((piece) => piece.rotateY(turn).translate(x, GROUND, z)),
  );
  const halo = V(-bound * 2, 2.4, 0.9).applyAxisAngle(V(0, 1, 0), turn);
  parts.glints.push(glint([x + halo.x, halo.y, z + halo.z], 1.5, [0.055, 0.034, 0.004]));
}

/** 風向袋：柱子頂上一個會轉的框，橘色的布袋被風吹得半開、末端垂下來；上面四盞往下照的燈與一顆紅燈。 */
function windSock(parts: FieldParts, x: number, z: number, detail: VehicleDetail): void {
  const high = 19;
  const sides = detail === 'low' ? 8 : 14;
  /** 袋子一節一節：離柱子多遠、垂多低、半徑。 */
  const sections = [[1.1, 0, 1.45], [2.6, 0.12, 1.32], [4.2, 0.36, 1.18], [5.8, 0.8, 1.02], [7.4, 1.5, 0.88], [8.8, 2.5, 0.74]] as const;
  const wind = V(0.86, 0, 0.51);
  const across = V(-wind.z, 0, wind.x);
  const rings = sections.map(([along, drop, radius], index) => {
    const [, nextDrop] = sections[Math.min(index + 1, sections.length - 1)] ?? [0, drop];
    const lean = V(0, 1, 0).addScaledVector(wind, (nextDrop - drop) * 0.45).normalize();
    return hoop(V(x, high - drop, z).addScaledVector(wind, along), lean.multiplyScalar(radius), across.clone().multiplyScalar(radius), sides);
  });
  for (const [index, ring] of rings.slice(0, -1).entries()) {
    // 橘色、白色一節一節；燈從上面照，布是透光的。
    parts.solid.push(paint(loft([ring, rings[index + 1] ?? ring], true, index % 2 === 0 ? 0xd8501a : 0xd9d2c4), 0.1, 0.5));
  }
  const rim = rings[0] ?? [];
  parts.solid.push(
    paint(polygons([[...rim].reverse()], 0x5c2410), 0.1, 0.3),
    paint(tube(0.16, 0.34, high + 1.6, x, 0, z, 0xb8bab6, 8), 0.3),
    paint(cylinder(1.5, 1.6, 0.5, x, GROUND - 0.3, z, 0x8a867b, 10), 0.1),
    ...[0, 6, 12].slice(0, detail === 'low' ? 0 : 3).map((at) => paint(tube(0.35, 0.36, 2.6, x, 1.2 + at, z, 0xc2461c, 8), 0.3)),
    ...[-1, 1].map((side) => paint(rod([x, high + 1.5, z], V(x, high + 1.2, z).addScaledVector(across, side * 2.4).toArray(), 0.06, 0.06, 0x8f938f, 4), 0.2)),
  );
  for (const side of [-1, 1]) {
    const lamp = V(x, high + 1.3, z).addScaledVector(across, side * 2.4);
    parts.glints.push(glint(lamp.toArray(), 0.26, [2.4, 2, 1.3]));
  }
  parts.glints.push(glint([x, high + 1.9, z], 0.24, RED));
}

export interface FieldWords {
  readonly here: string;
  readonly there: string;
}

export function ground(parts: FieldParts, { here, there }: FieldWords, detail: VehicleDetail): void {
  const [south, north] = [-0.55, NORTH_EDGE];
  parts.solid.push(
    tagged(polygons([[V(WEST_FENCE, GROUND, south), V(EAST_EDGE, GROUND, south), V(EAST_EDGE, GROUND, north), V(WEST_FENCE, GROUND, north)]], 0xffffff), () => [SURFACE.ground, 0, 0, 0]),
  );
  taxiway(parts, detail);
  runway(parts);
  guidance(parts, [here, there], -5, -1);
  guidance(parts, [here, there], 214, 1);
  windSock(parts, -64, -44, detail);
  // 滑行道旁邊的水溝蓋、電力人孔與幾支標示管線的黃短樁。
  for (const [x, z] of [[-38, -40], [26, -38], [91, -42]] as const) {
    parts.solid.push(paint(only(block(x - 1.6, x + 1.6, 0, GROUND + 0.35, z - 1.6, z + 1.6, shade(0x8a867b, 0.9)), 'front', 'left', 'right', 'up'), 0.1));
  }
  for (const [x, z] of [[-30, -36], [12, -9.4], [47, -35], [-79, -9.2]] as const) {
    parts.solid.push(...stake([x, GROUND, z]));
  }
}

/** 標示地下管線的短樁：黃的、頂上一圈反光片。 */
const stake = ([x, y, z]: Point): BufferGeometry[] => [paint(tube(0.13, 0.13, 3, x, y, z, 0xcf9c1c, 6), 0.3, 0.02), paint(tube(0.14, 0.14, 0.3, x, y + 2.5, z, 0xd8d6cc, 6), 0.4, 0.03)];
