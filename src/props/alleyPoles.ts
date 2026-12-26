// 後巷東側的兩根木頭電線桿（alleyHomes.ts）：橫擔與礙子、變壓器、往上爬的鐵釘、伸到巷子上面的舊路燈，與掛在它們之間、接到每一戶的電線。
// 桿子一根一個實例：擋在鏡頭與車之間的那一根自己淡掉。單位是英尺（實例的幾何換成公尺）。
import { BufferAttribute, CylinderGeometry, Group, InstancedMesh, Matrix4, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { bent, createAlleyWood, turned, type AlleyParts } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { occluderBox, registerOccluders } from './occluders';
import { bar, block, only } from './partShapes';
import { cable } from './streetDetails';
import { pipe } from './tubes';
import { shade } from './victorianHouse';

const POLES = [
  { x: 11.4, z: 46 },
  { x: 11.4, z: -46 },
] as const;
const TOP = 34;
/** 路燈的玻璃：桿子以西多遠、多高。 */
const LAMP = { reach: 7.9, y: 25 } as const;
export const POLE_LIGHTS: readonly LightPanel[] = POLES.map(({ x, z }) => ({ at: [x - LAMP.reach, LAMP.y, z], facing: 'down', size: [2, 1], color: 0xffb066, strength: 8 }));

const WOOD = 0x6b6053;
const STEEL = 0x8b908e;
/** 橫擔的高度；上面四個礙子離桿子多遠。 */
const ARM_Y = 31.4;
const PINS = [-3.6, -1.5, 1.5, 3.6] as const;
/** 電話與有線電視的粗纜線掛在桿子朝巷子的那一側。 */
const [PHONE_Y, SECONDARY_Y] = [23, 28.3];

/** 一根桿子：原點在桿腳。 */
function poleGeometry(detail: VehicleDetail): BufferGeometry {
  const low = detail === 'low';
  const rng = createRng(0x90e1);
  const sides = low ? 7 : 14;
  const upright = (piece: BufferGeometry): BufferGeometry => grain(piece, Math.PI / 2, rng);
  const level = (piece: BufferGeometry): BufferGeometry => grain(piece, 0, rng);
  // 防腐油：離地 6 ft 以下黑一點，越往上曬得越白。
  const trunk = tinge(tinted(new CylinderGeometry(0.36, 0.5, TOP, sides, low ? 2 : 6).translate(0, TOP / 2, 0), WOOD), (_x, y) => 0.62 + 0.5 * Math.min(1, y / 22));
  const pieces = [
    upright(trunk),
    level(block(-4.1, 4.1, ARM_Y - 0.2, ARM_Y + 0.2, -0.62, -0.3, shade(WOOD, 1.05))),
    level(block(-2.2, 2.2, SECONDARY_Y - 0.17, SECONDARY_Y + 0.17, -0.6, -0.32, shade(WOOD, 0.95))),
    level(only(bar([-2.1, ARM_Y - 0.1, -0.64], [-0.1, ARM_Y - 2.1, -0.46], 0.09, STEEL), 'left', 'right', 'up', 'down')),
    level(only(bar([2.1, ARM_Y - 0.1, -0.64], [0.1, ARM_Y - 2.1, -0.46], 0.09, STEEL), 'left', 'right', 'up', 'down')),
    // 路燈的燈臂：從桿子往上彎出去；底下一根細的撐桿。
    level(pipe(bent([[-0.3, 22.6, 0], [-2.4, 24.7, 0], [-6.7, 25.34, 0]], 2, low ? 2 : 6), 0.095, STEEL, low ? 5 : 8)),
    level(only(bar([-0.35, 21.4, 0], [-3.1, 24.76, 0], 0.07, STEEL), 'left', 'right', 'up', 'down')),
    level(only(block(-0.5, -0.24, 21.2, 22.9, -0.16, 0.16, STEEL), 'left', 'front', 'back', 'up', 'down')),
    // 燈頭：扁的蛋形鐵殼。
    level(tinted(new SphereGeometry(1, low ? 8 : 14, low ? 4 : 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.42, 0.36, 0.56).translate(-LAMP.reach + 0.12, LAMP.y + 0.16, 0), 0x9aa09d)),
    level(tinted(new CylinderGeometry(1, 0.96, 0.16, low ? 8 : 14, 1, true).scale(1.42, 1, 0.56).translate(-LAMP.reach + 0.12, LAMP.y + 0.1, 0), 0x7d8380)),
    // 貼著桿子上去的電線管、接線盒。
    upright(pipe([[0.05, 0, 0.55], [0.03, 14, 0.5], [0, 28, 0.44]], 0.09, 0x6b706e, low ? 4 : 7)),
    level(block(-0.42, 0.42, PHONE_Y - 1.9, PHONE_Y - 0.4, 0.4, 0.86, 0x8f948f)),
    level(only(block(-0.3, 0.3, 5.2, 6.1, 0.46, 0.5, 0xc7b23a), 'front', 'left', 'right', 'up', 'down')),
  ];
  for (const x of PINS) {
    const outline = low ? ([[0.08, 0], [0.19, 0.38], [0.01, 0.68]] as const) : ([[0.04, 0], [0.04, 0.26], [0.17, 0.28], [0.19, 0.42], [0.1, 0.5], [0.12, 0.62], [0.01, 0.68]] as const);
    pieces.push(level(turned(outline, x, ARM_Y + 0.2, -0.46, 0x6d4a35, low ? 5 : 8)));
  }
  for (const x of [-1.9, 0.9, 1.9]) {
    pieces.push(level(turned(low ? [[0.13, 0], [0.12, 0.34]] : [[0.03, 0], [0.13, 0.05], [0.13, 0.3], [0.01, 0.36]], x, SECONDARY_Y + 0.17, -0.46, 0xb8bcb4, low ? 5 : 8)));
  }
  // 往上爬的鐵釘：左右交替，10 ft 以上才有。
  for (let y = 10, side = 1; y < 30; y += low ? 3.6 : 1.5, side = -side) {
    pieces.push(level(only(bar([side * 0.34, y, 0.06], [side * 0.86, y + 0.03, 0.06], 0.06, 0x5c5f5e), 'left', 'right', 'up', 'down', 'front', 'back')));
  }
  return mergeGeometries(pieces);
}

/** 掛在南邊那一根桿子上的變壓器：灰色的鐵桶、頂上兩個瓷套管、散熱片與鐵架。 */
function transformerGeometry(detail: VehicleDetail): BufferGeometry {
  const rng = createRng(0x71a2);
  const low = detail === 'low';
  const [x, y, z, gray] = [0, 25.3, 1.42, 0xa0a6a3];
  const pieces = [
    turned(low ? [[0.01, 0], [0.76, 0.08], [0.78, 2.86], [0.01, 3.12]] : [[0.01, 0], [0.72, 0.03], [0.76, 0.12], [0.76, 2.7], [0.82, 2.74], [0.82, 2.9], [0.3, 3.1], [0.01, 3.12]], x, y, z, gray, low ? 9 : 18),
    ...[-0.34, 0.34].map((dx) => turned(low ? [[0.13, 0], [0.12, 0.3], [0.03, 0.56]] : [[0.05, 0], [0.15, 0.06], [0.08, 0.16], [0.14, 0.24], [0.07, 0.34], [0.12, 0.42], [0.03, 0.56]], x + dx, y + 3, z, 0x6d4a35, low ? 5 : 8)),
    ...[0.5, 2.2].map((up) => block(-0.3, 0.3, y + up, y + up + 0.24, 0.34, z - 0.6, 0x6b706e)),
    block(-0.24, 0.24, y + 1.1, y + 1.7, z + 0.74, z + 0.8, 0xd9d3c2),
    ...(low ? [] : [-1, 1].flatMap((side) => [-0.3, 0, 0.3].map((dz) => only(block(side > 0 ? 0.68 : -0.96, side > 0 ? 0.96 : -0.68, y + 0.5, y + 2.4, z + dz - 0.03, z + dz + 0.03, shade(gray, 0.85)), 'left', 'right', 'front', 'back', 'up', 'down')))),
  ];
  return mergeGeometries(pieces.map((piece) => grain(piece, 0, rng)));
}

/** 電線桿（與變壓器）。 */
export function createPoles(detail: VehicleDetail): Group {
  const material = createAlleyWood();
  const scale = ftToM(1);
  const instanced = (geometry: BufferGeometry, name: string, spots: readonly { readonly x: number; readonly z: number }[]): InstancedMesh => {
    const mesh = new InstancedMesh(geometry.scale(scale, scale, scale), material, spots.length);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    spots.forEach(({ x, z }, index) => mesh.setMatrixAt(index, new Matrix4().makeTranslation(ftToM(x), 0, ftToM(z))));
    return mesh;
  };
  const poles = instanced(poleGeometry(detail), 'alleyPoles', POLES);
  const transformer = instanced(transformerGeometry(detail), 'alleyTransformer', POLES.slice(0, 1));
  const group = new Group();
  group.add(poles, transformer);
  registerOccluders(
    group,
    POLES.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(TOP / 2), z: ftToM(z) }, { x: ftToM(1), y: ftToM(TOP), z: ftToM(1) })],
      parts: [{ mesh: poles, index }, ...(index === 0 ? [{ mesh: transformer, index: 0 }] : [])],
      passable: true,
    })),
  );
  return group;
}

/** 路燈發光的玻璃，與所有的電線：併進東側的整組（電線很細，不必跟著桿子淡掉）。 */
export function polesAndWires(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  const glass: readonly [number, number, number] = lampsLit ? [9, 5.6, 2.5] : [0.62, 0.6, 0.55];
  for (const { x, z } of POLES) {
    const lens = new SphereGeometry(1, low ? 8 : 14, low ? 4 : 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.1, 0.42, 0.5).translate(x - LAMP.reach - 0.1, LAMP.y + 0.05, z);
    parts.inside.push(glowing(lens, glass));
  }
  const wire = (from: readonly [number, number, number], to: readonly [number, number, number], radius: number, sag: number): void => {
    const piece = cable(new Vector3(...from), new Vector3(...to), radius, sag, Math.max(3, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / (low ? 21 : 6))));
    // 併進半透明的那一組（不透明度是 1）：線太細，不算擋住車的東西，也不必投影。
    piece.setAttribute('color', new BufferAttribute(new Float32Array(piece.getAttribute('position').count * 4).fill(1), 4));
    parts.stains.push(piece);
  };
  const [south, north] = POLES;
  const x = south.x;
  /** 沿著巷子的一條：北端、北桿、南桿、南端。 */
  const along = (dx: number, dz: number, y: number, radius: number, sag: number): void => {
    wire([x + dx, y - 0.2, -100], [x + dx, y, north.z + dz], radius, sag * 0.4);
    wire([x + dx, y, north.z + dz], [x + dx, y, south.z + dz], radius, sag);
    wire([x + dx, y, south.z + dz], [x + dx, y - 0.1, 92], radius, sag * 0.32);
  };
  for (const dx of PINS) {
    along(dx, -0.46, ARM_Y + 0.82, 0.036, 1.5 + 0.12 * dx);
  }
  for (const dx of [-1.9, 1.9]) {
    along(dx, -0.46, SECONDARY_Y + 0.4, 0.042, 1.7);
  }
  along(-0.52, 0, PHONE_Y, 0.075, 1.3);
  along(-0.46, 0.1, PHONE_Y - 0.9, 0.055, 1.75);
  // 接到每一戶的電線，與過馬路接到對面兩棟的。
  const [low0, high0] = [SECONDARY_Y + 0.3, PHONE_Y - 0.2];
  for (const [pole, tx, ty, tz] of [[south, 53.6, 10.4, 60], [south, 57.6, 10.2, 36], [north, 59.6, 19.4, -36], [north, 57.6, 10.6, -58], [south, -10.3, 21.6, 56], [north, -10.2, 14.4, -50]] as const) {
    wire([pole.x, low0, pole.z], [tx, ty, tz], 0.05, 1.3);
    wire([pole.x, high0, pole.z], [tx, ty - 0.5, tz + 0.5], 0.034, 1.1);
  }
  // 變壓器到上下兩排線的跳線。
  for (const dx of [-0.34, 0.34]) {
    wire([x + dx, 28.8, south.z + 1.42], [x + dx * 4.4, ARM_Y + 0.7, south.z - 0.4], 0.03, 0.5);
  }
}
