// 3-3 走道南端關著的捲門：一片一片扣在一起的鋼板、兩側的導軌、捲筒的鐵罩、馬達與手拉鏈條、EXIT 燈箱、紅綠燈。
// 牆面是 z = 0、朝 +Z；y = 0 是地面。車開得到門前：6 ft 以下不能凸出牆面 0.05 ft 以上，所以門片退在牆面後面一點。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { CEILING } from './apartmentBasementKit';
import { hazard, SIDES } from './cityGarageKit';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, mixed, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const HALF = 9;
/** 捲筒鐵罩的底與深度：跟樑底一樣高。 */
const HOOD = { low: 7.12, deep: 1.25, end: 7.3 } as const;
const STEEL = 0x8d949a;
const DARK = 0x5f666c;

/** 門片：每一片中間微微鼓出來，上下收進扣住的縫；底下幾片比較髒，有一處被車頂凹過。 */
function curtain({ detail }: BuildingOptions): BufferGeometry {
  const low = detail === 'low';
  const rng = createRng(0x6a7e);
  const [bottom, columns] = [0.42, low ? 1 : 10];
  const count = low ? 13 : 25;
  const tall = (HOOD.low + 0.1 - bottom) / count;
  // [往上幾成, 離牆面多遠]
  const profile = low ? ([[0, -0.19], [0.2, -0.1], [0.82, -0.1], [1, -0.19]] as const) : ([[0, -0.19], [0.14, -0.13], [0.45, -0.09], [0.8, -0.12], [0.93, -0.19], [1, -0.19]] as const);
  const dent = (x: number, y: number): number => -0.09 * Math.exp(-(((x - 2.6) / 1.5) ** 2) - ((y - 1.9) / 0.55) ** 2);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let slat = 0; slat < count; slat += 1) {
    const y0 = bottom + slat * tall;
    const tone = (0.93 + 0.1 * rng()) * (0.8 + 0.2 * Math.min(1, y0 / 2.2));
    for (const [step, [up, out]] of profile.slice(0, -1).entries()) {
      const [nextUp, nextOut] = profile[step + 1] ?? [up, out];
      for (let column = 0; column < columns; column += 1) {
        const [x0, x1] = [column, column + 1].map((at) => (at / columns - 0.5) * 2 * (HALF - 0.2)) as [number, number];
        const at = (x: number, share: number, z: number): Vector3 => new Vector3(x, y0 + share * tall, z + dent(x, y0));
        faces.push([at(x0, up, out), at(x1, up, out), at(x1, nextUp, nextOut), at(x0, nextUp, nextOut)]);
        // 地上的水濺到的那幾片開始生鏽。
        const rust = 0.5 * rng() ** 2 * Math.max(0, 1 - y0 / 1.7);
        colors.push(shade(mixed(STEEL, 0x6e4a34, rust), tone * (out < -0.15 && nextOut < -0.15 ? 0.45 : 1)));
      }
    }
  }
  return polygons(faces, colors);
}

/** 紅綠燈：黑盒子、遮光罩；門關著，亮紅燈。在 x 的牆面上，整個在捲筒的鐵罩下面。 */
function signal(parts: Parts, x: number, low: boolean): void {
  const [bottom, top, deep] = [6.02, 7.1, 0.36];
  parts.trim.push(only(block(x - 0.32, x + 0.32, bottom, top, 0.08, deep, 0x1c1f20), ...SIDES), only(block(x - 0.12, x + 0.12, bottom + 0.4, top - 0.4, 0, 0.08, DARK), ...SIDES));
  for (const [y, light] of [[top - 0.32, [0.95, 0.012, 0.006]], [bottom + 0.32, [0.01, 0.07, 0.03]]] as const) {
    parts.inside.push(glowing(new CylinderGeometry(0.21, 0.21, 0.04, low ? 8 : 16).rotateX(Math.PI / 2).translate(x, y, deep + 0.02), light));
    parts.trim.push(tinted(new CylinderGeometry(0.25, 0.25, 0.26, low ? 6 : 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(x, y, deep + 0.13), 0x1c1f20));
  }
}

export function rollUpGate(parts: AlleyParts, exit: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { low: under, deep, end } = HOOD;
  // 鍍鋅的鋼板：rust 是淡淡鋅花的那一種，metal 的鏽點一格一格重複，這麼大一片看得出來。
  parts.rust.push(
    curtain(options),
    // 導軌：貼著兩側的牆。
    ...[-1, 1].map((side) => only(block(Math.min(side * HALF, side * 8.62), Math.max(side * HALF, side * 8.62), 0, under, -0.25, 0.04, DARK), 'front', 'left', 'right')),
    // 底桿：兩支角鋼夾著橡膠條。
    only(block(-8.62, 8.62, 0.09, 0.45, -0.2, -0.03, shade(STEEL, 0.86)), 'front', 'up'),
    // 鐵罩：正面、斜的下緣、兩端的封板。
    only(block(-HALF, end, under + 0.3, CEILING, 0, deep, STEEL), 'front', 'right'),
    polygons([[new Vector3(-HALF, under, deep - 0.34), new Vector3(end, under, deep - 0.34), new Vector3(end, under + 0.3, deep), new Vector3(-HALF, under + 0.3, deep)]], shade(STEEL, 0.9)),
    only(block(-HALF, end, under, under + 0.3, -0.2, deep - 0.34, shade(STEEL, 0.8)), 'down', 'right'),
    ...[-4.5, 0, 4.5].map((x) => only(block(x - 0.05, x + 0.05, under + 0.3, CEILING, deep, deep + 0.02, shade(STEEL, 0.8)), ...SIDES)),
  );
  parts.trim.push(hazard([-8.6, 8.6, 0.12, 0.42], -0.015, low ? 1.4 : 0.7));
  parts.matte.push(only(block(-8.6, 8.6, 0, 0.12, -0.16, -0.05, 0x141414), 'front'));
  // 馬達、減速箱與斷電時用手拉的鏈條：鏈條貼著旁邊的牆垂下來。
  const [motorX, wheelX] = [8.15, 8.9];
  parts.metal.push(
    only(block(motorX - 0.6, motorX + 0.35, 7.2, 7.72, 0.15, 0.85, 0x4f6a63), ...SIDES),
    only(block(end, HALF, 7.72, 7.8, 0, 1, DARK), 'front', 'down'),
    tinted(new CylinderGeometry(0.2, 0.2, 0.62, low ? 7 : 14).rotateX(Math.PI / 2).translate(motorX - 0.25, 7.42, 1.12), 0x3d5650),
    tinted(new CylinderGeometry(0.24, 0.24, 0.05, low ? 7 : 14).rotateZ(Math.PI / 2).translate(wheelX - 0.1, 7.46, 0.5), DARK),
    ...[0.32, 0.68].map((z) => only(block(wheelX + 0.06, wheelX + 0.09, 3.2, 7.46, z - 0.015, z + 0.015, 0x9a9d9b), 'front', 'left', 'back')),
    only(block(wheelX + 0.06, wheelX + 0.1, 3.17, 3.2, 0.3, 0.7, 0x9a9d9b), 'left'),
  );
  signal(parts, -7.9, low);
  // 吊在罩子前面的 EXIT 燈箱。
  const z = deep + 0.22;
  parts.trim.push(only(block(-0.95, 0.95, 7.2, 7.86, deep + 0.03, z, 0xd9d8cf), ...SIDES));
  parts.inside.push(
    glowing(panel(-0.88, 0.88, 7.26, 7.8, z + 0.02, 0), [1, 0.94, 0.8]),
    glowing(lettering(exit, { x: 0, y: 7.33, z: z + 0.04, height: 0.4, depth: 0, color: 0xffffff, tracking: 0.2 }, options.detail), [0.62, 0.012, 0.008]),
  );
  // 開關盒與往天花板的電管。
  parts.metal.push(pipe([[-6.6, 7.86, 0.5], [-6.6, 7.86, deep]], 0.04, 0x9a9d9b, 4, 'open'));
}
