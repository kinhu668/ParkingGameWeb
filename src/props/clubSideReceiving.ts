// 收貨口（clubSide.ts）：半開的捲門、裡面亮著燈的收貨區、按鈴的小門，與門口正在卸貨的東西。
// 在 onWall 裡做：朝 +Z、牆面是 z = 0、x 往北、y = 0 是人行道。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { smear, trail } from './alleyKit';
import { CREAM, knob, ORANGE, TEAL, YELLOW } from './clubFront';
import { jarLight, plate, steelDoor } from './clubSideFittings';
import { bollard, DOORS, FACE, fixed, grime, round, standing, type SideParts, type Words } from './clubSideKit';
import { carton, emptyPallets } from './clubSidePallets';
import { face, fluorescent, GROCERY, item, lightRoom, PAINT, plain, roomShell, stocked } from './interiorKit';
import { bar, polygons, shade } from './partShapes';
import { flatNumber, lettering } from './signLetters';
import { gooseneck, panel, stain, type Opening } from './storefrontKit';

const [LEFT, RIGHT, , HEAD] = DOORS.receiving;
/** 捲門停在這個高度：人彎腰就進得去，貨架看得到下半截。 */
const HALFWAY = 5.9;
export const CURTAIN = 0xa7a89f;

/** 捲門的門片：一節一節，節與節之間往後凹一道。 */
export function slats([a, b, y0, y1]: Opening, z: number, pitch: number): BufferGeometry {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const row = (low: number, z0: number, high: number, z1: number, tone: number): void => {
    faces.push([new Vector3(a, low, z0), new Vector3(b, low, z0), new Vector3(b, high, z1), new Vector3(a, high, z1)]);
    colors.push(shade(CURTAIN, tone));
  };
  for (let y = y0; y < y1; y += pitch) {
    row(y, z - 0.05, y + pitch * 0.24, z, 0.72);
    row(y + pitch * 0.24, z, y + pitch * 0.86, z, 1);
    row(y + pitch * 0.86, z, y + pitch, z - 0.05, 1.04);
  }
  return polygons(faces, colors);
}

/** 捲門：兩側的導軌刷成黃色、門片一節一節、最下面一根橡膠底條與手把。 */
function rollDoor(parts: SideParts, detail: VehicleDetail): void {
  for (const [x0, x1] of [[LEFT, LEFT + 0.42], [RIGHT - 0.42, RIGHT]] as const) {
    parts.trim.push(fixed(x0, x1, 0, HEAD, -0.48, FACE + 0.1, YELLOW), panel(x0 + 0.05, x1 - 0.05, 0.1, 1.2, FACE + 0.13, 0x77601f));
  }
  parts.trim.push(
    fixed(LEFT, RIGHT, HEAD - 0.36, HEAD, -0.48, FACE + 0.1, YELLOW),
    // 牆腳兩邊撞出來的鐵角與黑色的橡膠墊。
    ...[LEFT - 0.36, RIGHT + 0.04].map((x) => fixed(x, x + 0.32, 0, 4.2, FACE, FACE + 0.07, 0x8c8f8a)),
  );
  parts.matte.push(...[LEFT + 0.03, RIGHT - 0.39].flatMap((x) => [0.9, 2.5].map((y) => fixed(x, x + 0.36, y, y + 0.9, FACE + 0.1, FACE + 0.42, 0x1f2021))));

  const [a, b, z] = [LEFT + 0.42, RIGHT - 0.42, -0.34];
  parts.trim.push(
    slats([a, b, HALFWAY, HEAD - 0.4], z, detail === 'low' ? 0.9 : 0.3),
    fixed(a, b, HALFWAY - 0.22, HALFWAY + 0.02, z - 0.06, z + 0.09, 0x6d6f6a),
    fixed((a + b) / 2 - 0.35, (a + b) / 2 + 0.35, HALFWAY + 0.12, HALFWAY + 0.2, z, z + 0.16, 0x3b3d3b),
  );
  parts.matte.push(fixed(a, b, HALFWAY - 0.34, HALFWAY - 0.22, z - 0.03, z + 0.05, 0x1c1d1e));
}

/** 門裡面：水泥地、日光燈、兩排疊到頂的貨架、拆到一半的貨；早上的太陽從門口斜斜照進去一塊。 */
function backRoom(detail: VehicleDetail): BufferGeometry[] {
  const [x0, x1, back] = [-19, 5, -26];
  const lift = 0.04;
  const sun = polygons(
    [[new Vector3(LEFT + 0.42, lift, -0.5), new Vector3(RIGHT - 0.42, lift, -0.5), new Vector3(RIGHT + 1.7, lift, -7), new Vector3(LEFT + 2.6, lift, -7)]],
    0xffffff,
  );
  const goods = [
    ...[-2.4, -9.2, -16].flatMap((z, bay) => [
      stocked([-15.2, z], [-15.2, z - 6.4], 0.5, 3, bay === 1 ? PAINT - 1 : GROCERY, 0.13 + bay * 0.31),
      stocked([-15.2, z], [-15.2, z - 6.4], 5.4, 3, GROCERY + 1, 0.55 - bay * 0.2),
    ]),
    // 北邊靠牆的一排：從車道上斜斜看進去，看到的多半是這一面。
    ...[-2, -9].flatMap((z, bay) => [
      stocked([4, z - 6.4], [4, z], 0.5, 4, bay * 2, 0.3 + 0.35 * bay),
      stocked([4, z - 6.4], [4, z], 6, 3, PAINT, 0.6 * bay),
    ]),
    item(3.6, 4, 5.35, 5.7, -15.4, -2, 0xc2611d),
    ...[-2, -8.7, -15.4].map((z) => item(3.6, 3.85, 0.05, 11, z - 0.3, z, 0x23477a)),
    ...[-8, 0.4].flatMap((x, bay) => [
      stocked([x - 6, back + 3], [x, back + 3], 0.5, 4, bay * 2, 0.4 * bay),
      stocked([x - 6, back + 3], [x, back + 3], 6, 3, GROCERY + 1, 0.7 - 0.3 * bay),
    ]),
    item(-15.6, -15.1, 5, 5.3, -22.5, -2.2, 0xc2611d),
    item(-14.2, 0.6, 5.5, 5.85, back + 2.8, back + 3.1, 0xc2611d),
  ];
  const loose = [
    item(-3.9, -0.6, 0.05, 0.42, -11.2, -7.6, 0x8d6c45),
    item(-3.7, -0.8, 0.42, 3.6, -11, -7.8, 0xa3845a),
    item(-9.6, -6.4, 0.05, 0.42, -15, -11, 0x8d6c45),
    item(-9.4, -6.6, 0.42, 4.6, -14.8, -11.2, 0x8f9da2),
    face(-9.4, -6.6, 2.4, 2.5, -11.18, 0x55636a),
    face(-3.7, -0.8, 1.95, 2.05, -7.78, 0x5c472c),
    face(-2.3, -2.2, 0.42, 3.6, -7.78, 0x5c472c),
    // 地上的黃線。
    ...[-11.6, -0.4].map((x) => plain(standing(x, x + 0.3, 0, lift, back + 4, -0.6, 0xc99a2a))),
  ];
  const rooms = roomShell({ x0, x1, frontZ: -0.5, backZ: back, ceiling: 13.5, floorColor: 0x918b80, wallColor: 0xb7b2a5, ceilingColor: 0x77756d });
  const lit = lightRoom([...rooms, ...goods, ...(detail === 'low' ? loose.slice(0, 4) : loose)], [0.62, 0.6, 0.54], back);
  const lights = [-4, -12, -20].flatMap((z) => [-11, -3].map((x) => fluorescent(x, 12.6, z, 4, [2.4, 2.4, 2.2])));
  const patch = plain(sun);
  const colors = patch.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, 0.46, 0.42, 0.35);
  }
  return [...lit, ...lights, patch];
}

/** 門口的平板推車，上面疊著剛從車上搬下來的箱子。 */
function platformTruck(parts: SideParts, x: number, z: number, detail: VehicleDetail): void {
  const rng = createRng(0x7a2);
  parts.trim.push(
    standing(x - 2, x + 2, 0.72, 0.86, z - 1.1, z + 1.1, 0x4c5a62),
    ...[-1, 1].map((side) => bar([x + 1.85, 0.86, z + side], [x + 2.15, 3.4, z + side], 0.11, 0x9fa5a5)),
    bar([x + 2.15, 3.4, z - 1.05], [x + 2.15, 3.4, z + 1.05], 0.12, 0x9fa5a5),
  );
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-0.85, 0.85]) {
      parts.matte.push(knob(x + dx, 0.32, z + dz - 0.08, z + dz + 0.08, 0.32, 0x1f2122, detail === 'low' ? 6 : 12));
    }
  }
  for (const [x0, x1, y0, y1, dz, color] of [
    [-1.9, -0.4, 0.86, 2, 0, 0xa9845a],
    [-0.35, 1.5, 0.86, 1.8, 0.1, 0xb39268],
    [-1.7, -0.1, 1.97, 2.92, -0.1, 0xb08c62],
  ] as const) {
    carton(parts, [x + x0, x + x1], [y0, y1], [z - 0.95 + dz, z + 0.8 + dz], color, rng, detail, ['front', 'left', 'right', 'back'], true);
  }
}

/** 收貨口整組。 */
export function receiving(parts: SideParts, words: Words, lampsLit: boolean, detail: VehicleDetail): void {
  rollDoor(parts, detail);
  parts.inside.push(...backRoom(detail));

  // 招牌：跟腰帶同一種青綠的鋁板，下緣一條橘線；兩盞彎頸燈。
  const middle = (LEFT + RIGHT) / 2;
  parts.trim.push(fixed(middle - 6.2, middle + 6.2, 13.7, 15.7, 0.12, 0.4, TEAL), fixed(middle - 6.2, middle + 6.2, 13.6, 13.78, 0.12, 0.44, ORANGE));
  parts.letters.push(lettering(words.receiving, { x: middle, y: 14.1, z: 0.42, height: 1.2, depth: 0.1, color: CREAM }, detail));
  for (const dx of [-3.4, 3.4]) {
    gooseneck(parts, middle + dx, 16.1, 0.24, lampsLit, detail);
  }

  // 小門：窄窄的一條玻璃、門鈴與牌子、門號。
  const [door0, door1] = DOORS.staff;
  steelDoor(parts, DOORS.staff, 0x5b6763, 1, detail);
  parts.enamel.push(panel(door1 - 1.05, door1 - 0.75, 4.1, 6.3, -0.17, 0x1d2427));
  parts.trim.push(fixed(door1 - 1.13, door1 - 0.67, 4.02, 6.38, -0.2, -0.18, 0x49534f));
  jarLight(parts, (door0 + door1) / 2, 8.7, lampsLit, detail);
  parts.trim.push(fixed(6.74, 7.06, 4.7, 5.42, FACE, FACE + 0.16, 0xb9bbb5), flatNumber(12, 1, 6.6, FACE + 0.05, 1.1, 0x4a4238));
  parts.metal.push(round(6.9, 4.95, FACE + 0.18, 0.08, 0xa3261f, 8));
  plate(parts, words.bell, 8.1, 4.75, FACE, [1.5, 0.5], 0.23, [0xdcd8cc, 0x23292a], detail);

  bollard(parts, LEFT - 1, 1.75, 3.7, detail);
  bollard(parts, RIGHT + 1, 1.75, 3.7, detail);
  emptyPallets(parts, [-14.4, 0, 2.5], detail === 'low' ? 5 : 8, detail, createRng(0x7a1));
  platformTruck(parts, -7.2, 5.6, detail);

  parts.stains.push(stain(middle, 11, HEAD + 2.5, 8, 2.2, FACE, 41));
  if (detail === 'high') {
    // 門邊的牆：手推車蹭的、手扶的；門口的地：拖板車來回壓出來的黑印，與門檻外面踩髒的一片。
    const y = 0.03;
    const track = (from: number, to: number, lift: number): BufferGeometry =>
      trail([[from, 0.2], [from + (to - from) * 0.3, 3.4], [to, 6.6], [to + 0.3, 9.6]], y + lift, [0.09, 0.05], 0.3);
    parts.stains.push(
      grime([LEFT - 3.2, LEFT - 0.4], [0.1, 3.4], FACE + 0.1, 0.3, 1.1),
      grime([RIGHT + 0.4, door0 - 0.1], [0.1, 3.6], FACE + 0.1, 0.32, 1),
      grime([door1 - 1.1, door1 - 0.25], [2.6, 4.4], -0.15, 0.3, 0.4),
      smear([LEFT + 0.6, RIGHT - 0.6], [0.1, 3.4], y, 0.26, 1.2),
      track(-9.2, -8.1, 0.012),
      track(-7.4, -6.3, 0.016),
      track(-5, -5.4, 0.02),
      track(-3.2, -3.7, 0.024),
    );
  }
}
