// 5-7 停車場上的立桿：八根 12 公尺的燈桿、兩塊「P 小型車」、往高速公路的綠色指示牌。
// 燈桿一根一個實例，擋在鏡頭與車之間的那一根自己淡掉。單位是英尺，原點是關卡的原點，y = 0 是柏油的頂面。
import { InstancedMesh, MathUtils, Matrix4, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { GALVANISED, profile, solid, tapered } from './furnitureShapes';
import { glowing } from './interiorKit';
import type { SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { occluderBox, registerOccluders } from './occluders';
import { block, cylinder, lerp, only, polygons, prism, rod, shade, type Point } from './partShapes';
import { expressway, idleStop, smallCars } from './restLotSigns';
import { disc, tube, type BuildingBlock } from './storefrontKit';

const { smoothstep } = MathUtils;

/** 燈桿站在哪裡；燈臂都往停車場中間伸。前四根立在分隔島的矮樹中間。 */
export const MASTS = [[-29.86, -38.06], [29.86, -10.5], [-29.86, 30.84], [29.86, 49.87], [-78.74, -13.12], [78.74, 19.69], [-42.65, 88.58], [42.65, 101.71]] as const;
const TOP = 39.37;
const ARM = 6.9;
/** 兩顆燈頭的中心離桿子多遠、燈頭的底面多高。 */
const HEADS = [2.46, 5.74] as const;
const LENS = 38.5;
/** 光從兩顆燈頭中間往下照。 */
export const MAST_LIGHTS = MASTS.map(([x, z]) => [x - Math.sign(x) * 4.27, 38.06, z] as const);

const [CONCRETE, YELLOW, BLACK] = [0xa19d93, 0xc79a1e, 0x24262a];

/** 離燈頭越近照得越亮，桿子上半截會曝成一根白燈管：越往上，鋼的顏色壓得越暗。 */
const glare = (y: number): number => lerp(1, 0.28, smoothstep(y, 20, 34));

/** 一根燈桿，燈臂朝 +X：混凝土的腳、鋼的部分、發光的面。 */
function mastParts(low: boolean, lampsLit: boolean): { readonly stone: BufferGeometry[]; readonly steel: BufferGeometry[]; readonly lens: BufferGeometry[] } {
  const [sides, foot] = [low ? 8 : 16, 1.35];
  const stone = [tube(1.08, 1.14, foot, 0, 0, 0, CONCRETE, low ? 8 : 20), disc(1.08, 0, foot, 0, shade(CONCRETE, 1.06), low ? 8 : 20)];
  const pieces = low ? 3 : 5;
  const shaft = tapered(Array.from({ length: pieces + 1 }, (_, index): Point => [0, lerp(foot, TOP, index / pieces), 0]), 0.43, 0.23, GALVANISED, sides);
  const steel = [lampsLit ? tinge(shaft, (_x, y) => glare(y)) : shaft, rod([0, 38.96, 0], [ARM, 39.16, 0], 0.13, 0.085, GALVANISED, low ? 5 : 10)];
  const lens: BufferGeometry[] = [];
  const bright = lampsLit ? ([6.2, 6.5, 6.8] as const) : ([0.62, 0.64, 0.66] as const);
  for (const middle of HEADS) {
    steel.push(solid(low ? 'low' : 'high')(middle - 1.15, middle + 1.15, LENS, LENS + 0.26, -0.56, 0.56, 0.05, shade(GALVANISED, 0.82)));
    steel.push(only(block(middle - 0.16, middle + 0.16, LENS + 0.26, 39.1, -0.13, 0.13, GALVANISED), 'front', 'back', 'left', 'right'));
    lens.push(glowing(only(block(middle - 1, middle + 1, LENS - 0.03, LENS, -0.43, 0.43, 0xffffff), 'down', 'front', 'back', 'left', 'right'), bright));
  }
  if (low) {
    return { stone, steel, lens };
  }
  // 腳上黃黑相間的反光帶：外圈的燈桿旁邊停車，免得被撞。
  const [from, to, count] = [0.62, 1.06, 14];
  const rim = (y: number): number => 1.14 - (0.06 * y) / foot + 0.02;
  const corner = (step: number, y: number): Vector3 => new Vector3(rim(y) * Math.cos((step / count) * Math.PI * 2), y, rim(y) * Math.sin((step / count) * Math.PI * 2));
  stone.push(polygons(
    Array.from({ length: count }, (_, step) => [corner(step, from), corner(step + 1, from), corner(step + 1, to), corner(step, to)]),
    Array.from({ length: count }, (_, step) => (step % 2 === 0 ? YELLOW : BLACK)),
    new Vector3(0, 0.84, 0),
  ));
  // 底板、三角形的加勁板與螺栓；檢修孔的小門；桿子頂上抱著燈臂的箍。
  steel.push(cylinder(0.78, 0.78, 0.09, 0, foot, 0, GALVANISED, 16));
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * Math.PI * 2;
    steel.push(profile([[0.38, 0], [0.72, 0], [0.4, 0.5]], -0.025, 0.025, GALVANISED).translate(0, foot + 0.09, 0).rotateY(turn));
    steel.push(cylinder(0.055, 0.055, 0.17, 0, foot + 0.09, 0.64, shade(GALVANISED, 0.8), 5).rotateY(turn + Math.PI / 6));
  }
  steel.push(only(block(-0.2, 0.2, foot + 1.5, foot + 2.7, 0.36, 0.445, shade(GALVANISED, 0.92)), 'front', 'left', 'right', 'up', 'down'));
  steel.push(only(block(-0.05, 0.05, foot + 2.05, foot + 2.15, 0.445, 0.47, shade(GALVANISED, 0.6)), 'front', 'left', 'right', 'up', 'down'));
  steel.push(tube(0.27, 0.275, 0.62, 0, 38.65, 0, shade(GALVANISED, 0.92), sides));
  for (const middle of HEADS) {
    for (const z of [-0.34, 0, 0.34]) {
      steel.push(only(block(middle - 0.95, middle + 0.95, LENS + 0.26, LENS + 0.38, z - 0.018, z + 0.018, shade(GALVANISED, 0.7)), 'left', 'right', 'front', 'back', 'up'));
    }
  }
  return { stone, steel, lens };
}

type MastMaterials = Readonly<Record<'stone' | 'steel' | 'lens', Material>>;

/** 八根燈桿：每一根自己擋、自己淡。 */
export function addMasts(group: Group, name: string, detail: VehicleDetail, lampsLit: boolean, materials: MastMaterials): void {
  const parts = mastParts(detail === 'low', lampsLit);
  const meshes = (['stone', 'steel', 'lens'] as const).map((kind) => {
    const scale = ftToM(1);
    const mesh = new InstancedMesh(mergeGeometries(parts[kind]).scale(scale, scale, scale), materials[kind], MASTS.length);
    mesh.name = `${name}:${{ stone: 'stone', steel: 'metal', lens: 'inside' }[kind]}`;
    [mesh.castShadow, mesh.receiveShadow] = [kind !== 'lens', kind !== 'lens'];
    MASTS.forEach(([x, z], index) => {
      mesh.setMatrixAt(index, new Matrix4().makeRotationY(x < 0 ? 0 : Math.PI).setPosition(ftToM(x), 0, ftToM(z)));
    });
    return mesh;
  });
  group.add(...meshes);
  registerOccluders(group, MASTS.map(([x, z], index) => ({
    boxes: [
      occluderBox({ x: ftToM(x), y: ftToM(TOP / 2), z: ftToM(z) }, { x: ftToM(0.9), y: ftToM(TOP), z: ftToM(0.9) }),
      occluderBox({ x: ftToM(x - (Math.sign(x) * ARM) / 2), y: ftToM(38.8), z: ftToM(z) }, { x: ftToM(ARM), y: ftToM(0.8), z: ftToM(1.2) }),
    ],
    parts: meshes.map((mesh) => ({ mesh, index })),
    passable: true,
  })));
}

// ── 牌子 ─────────────────────────────────────────────────────────────────

/** 圓角的鋁板（背面是亮的鋁）與貼在前面的牌面，朝 +Z；(x, y) 是板子的中央，背面在 z。 */
function plate({ parts, faces }: Build, [width, height]: readonly [number, number], corner: number, [x, y, z]: Point, paint: SignPainter, glow: number, px: number): void {
  const outline = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).flatMap(([side, up], quarter) =>
    [0, 1, 2, 3].map((step): readonly [number, number] => {
      const angle = (quarter + step / 3) * (Math.PI / 2);
      return [side * (width / 2 - corner) + corner * Math.cos(angle), up * (height / 2 - corner) + corner * Math.sin(angle)];
    }),
  );
  parts.trim.push(prism(outline, 0, 0.06, 0x9ea3a3).rotateX(Math.PI / 2).translate(x, y, z));
  const face = polygons([outline.map(([across, up]) => new Vector3(across, up, 0))], 0xffffff);
  const uv = face.getAttribute('uv');
  outline.forEach(([across, up], index) => uv.setXY(index, across / width + 0.5, up / height + 0.5));
  faces.push({ size: [width, height], shape: face.translate(x, y, z + 0.085), paint, glow, px });
}

const PARKING_SIGNS = [[-29.86, 55.12], [29.86, -51.18]] as const;

/** 「P 小型車」：鋁板後面兩條加勁的槽鐵，用箍鎖在一根鋼管上；底下一塊請熄火。 */
function parkingSign(build: Build): void {
  const { parts, low } = build;
  const sides = low ? 6 : 12;
  parts.metal.push(tube(0.125, 0.125, 10.75, 0, 0, 0, GALVANISED, sides), disc(0.125, 0, 10.75, 0, shade(GALVANISED, 0.7), sides));
  plate(build, [4.92, 3.12], 0.22, [0, 9.02, 0.24], smallCars, 0.6, 72);
  plate(build, [2.9, 1.05], 0.08, [0, 6.75, 0.24], idleStop, 0.5, 72);
  for (const [y, half] of [[10.05, 2.2], [7.99, 2.2], [6.75, 1.2]] as const) {
    parts.trim.push(only(block(-half, half, y - 0.08, y + 0.08, 0.13, 0.24, 0x8f9494), 'back', 'left', 'right', 'up', 'down'));
    if (!low) {
      parts.metal.push(tube(0.15, 0.15, 0.14, 0, y - 0.07, 0, shade(GALVANISED, 0.85), sides));
      parts.metal.push(...[-0.2, 0.2].map((x) => rod([x, y, 0.13], [x, y, -0.02], 0.028, 0.028, shade(GALVANISED, 0.7), 6)));
    }
  }
}

/** 往高速公路的指示牌：一根粗的鋼柱往停車場伸出兩支臂，牌子吊在車道上面。 */
const GUIDE = { x: -80.3, z: -30, from: -78.05, wide: 20.3, y: 21.6, tall: 8.86 } as const;
function guideSign(build: Build): void {
  const { parts, low } = build;
  const { wide, y, tall } = GUIDE;
  const [near, far, sides] = [GUIDE.from - GUIDE.x, GUIDE.from + GUIDE.wide - GUIDE.x, low ? 8 : 18];
  parts.trim.push(only(block(-1.7, 1.7, 0, 0.7, -1.7, 1.7, CONCRETE), 'front', 'back', 'left', 'right', 'up'));
  parts.metal.push(tube(0.44, 0.56, 26.8, 0, 0.7, 0, GALVANISED, sides), disc(0.44, 0, 27.5, 0, GALVANISED, sides));
  plate(build, [wide, tall], 0.42, [near + wide / 2, y, 0.62], expressway, 0.72, 34);
  for (const beam of [y - 2.35, y + 2.35]) {
    parts.metal.push(rod([0.3, beam, 0], [far - 0.4, beam + 0.12, 0], 0.32, 0.22, GALVANISED, low ? 6 : 12));
    parts.metal.push(tube(0.62, 0.62, 0.8, 0, beam - 0.4, 0, shade(GALVANISED, 0.92), sides));
  }
  for (let index = 0; index < 5; index += 1) {
    const x = near + 1.3 + (index * (wide - 2.6)) / 4;
    parts.trim.push(only(block(x - 0.12, x + 0.12, y - tall / 2 + 0.25, y + tall / 2 - 0.25, 0.3, 0.62, 0x8f9494), 'back', 'left', 'right', 'up', 'down'));
  }
  if (low) {
    return;
  }
  parts.metal.push(block(-0.95, 0.95, 0.7, 0.82, -0.95, 0.95, GALVANISED));
  for (let index = 0; index < 8; index += 1) {
    const turn = (index / 8) * Math.PI * 2;
    parts.metal.push(profile([[0.5, 0], [0.9, 0], [0.53, 0.85]], -0.03, 0.03, GALVANISED).translate(0, 0.82, 0).rotateY(turn));
  }
  for (const x of [-0.8, 0.8]) {
    parts.metal.push(...[-0.8, 0.8].map((z) => cylinder(0.075, 0.075, 0.26, x, 0.82, z, shade(GALVANISED, 0.75), 6)));
  }
}

export function lotSigns(build: Build): void {
  for (const [x, z] of PARKING_SIGNS) {
    placed(build, 180, [x, 0, z], parkingSign);
  }
  placed(build, 180, [GUIDE.x, 0, GUIDE.z], guideSign);
}

/** 牌子與桿子各佔的地方。 */
export const SIGN_BLOCKS: readonly BuildingBlock[] = [
  ...PARKING_SIGNS.flatMap(([x, z]): BuildingBlock[] => [
    { x0: x - 0.2, x1: x + 0.2, back: z - 0.2, front: z + 0.2, top: 10.75 },
    { x0: x - 2.46, x1: x + 2.46, back: z - 0.1, front: z + 0.35, base: 6.2, top: 10.6 },
  ]),
  { x0: GUIDE.x - 0.6, x1: GUIDE.x + 0.6, back: GUIDE.z - 0.6, front: GUIDE.z + 0.6, top: 27.5 },
  { x0: GUIDE.from, x1: GUIDE.from + GUIDE.wide, back: GUIDE.z - 0.4, front: GUIDE.z + 0.75, base: GUIDE.y - GUIDE.tall / 2, top: GUIDE.y + GUIDE.tall / 2 },
];
