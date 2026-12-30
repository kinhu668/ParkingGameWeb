// 4-2 園藝中心（nurseryYard.ts）共用的：零件表、合成網格、半透明的片、地上的水、插在盆裡的牌子。
// 單位是英尺。原點在碎石地的南緣、世界座標 (0, −31)；y = 0 是人行道的頂面（柏油在 −0.5）；+Z 朝走道。
import { Color, Float32BufferAttribute, Mesh, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { assembleAlley, createAlleyParts, type AlleyParts } from './alleyKit';
import { createLeafMaterial, createLeafOcclusionMaterial, FINE_LEAVES } from './foliage';
import { createBagMaterial, createSheerMaterial, createSheerOcclusion, createSheerShadow, SHEER, type Sheer } from './nurseryMaterials';
import { polygons, rod, shade, type Point } from './partShapes';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 後巷那一套（wood 是木頭、rust 是鍍鋅鋼與鐵皮），加上塑膠袋與半透明的東西。 */
export interface NurseryParts extends AlleyParts {
  readonly bags: BufferGeometry[];
  readonly sheer: BufferGeometry[];
}

export const createNurseryParts = (): NurseryParts => ({ ...createAlleyParts(), bags: [], sheer: [] });

/** 做東西的函式都收這些；rng 由檔案各自開，改一處不會動到別處的樣子。 */
export interface Look {
  readonly detail: VehicleDetail;
  readonly rng: Rng;
}

export const GALVANISED = 0xa3a8a6;
export const BLACK_PLASTIC = 0x24282a;
export const CREAM = 0xd9d3c0;
export const FERN_GREEN = 0x2c5a3a;

/** 依材質合成網格。 */
export function assembleNursery(name: string, { bags, sheer, leaves, ...kit }: NurseryParts, options: BuildingOptions & { readonly blocks: readonly BuildingBlock[] }): Group {
  const group = assembleAlley(name, { ...kit, leaves: [] }, options);
  const add = (kind: string, pieces: BufferGeometry[], material: Material): Mesh => {
    const scale = ftToM(1);
    const mesh = new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), material);
    mesh.name = `${name}:${kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add('bags', bags, createBagMaterial(options.detail));
  // 草花的葉子比建築旁邊的灌木細。
  const leaf = createLeafMaterial(FINE_LEAVES);
  add('leaves', leaves, leaf).userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(leaf);
  const film = add('sheer', sheer, createSheerMaterial(options.detail));
  film.customDepthMaterial = createSheerShadow();
  film.userData[AMBIENT_OCCLUSION_MATERIAL] = createSheerOcclusion();
  return group;
}

/** 0.9–1.1 之間：同一種東西一件一件深淺不同。 */
export const vary = (rng: Rng, amount = 0.1): number => 1 - amount + 2 * amount * rng();
/** 同一個顏色，深淺差一點。 */
export const shadeOf = (color: number, rng: Rng, amount = 0.1): number => shade(color, vary(rng, amount));
export const pickOne = <T>(rng: Rng, list: readonly [T, ...T[]]): T => list[Math.floor(rng() * list.length)] ?? list[0];

/** 面換成半透明的：alpha 是每個頂點的不透明度，across 是織紋、直條的橫向座標（英尺）。 */
export function sheer(geometry: BufferGeometry, kind: Sheer, alpha: number | ((x: number, y: number, z: number) => number), across: (x: number, y: number, z: number) => number = (x) => x): BufferGeometry {
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  const [rgba, uv]: [number[], number[]] = [[], []];
  for (let index = 0; index < positions.count; index += 1) {
    const at = [positions.getX(index), positions.getY(index), positions.getZ(index)] as const;
    rgba.push(colors.getX(index), colors.getY(index), colors.getZ(index), typeof alpha === 'number' ? alpha : alpha(...at));
    uv.push(across(...at), SHEER[kind]);
  }
  return geometry.setAttribute('color', new Float32BufferAttribute(rgba, 4)).setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

/** 半透明的四邊形；corners 從外面看是逆時針。 */
export const pane = (corners: readonly Vector3[], kind: Sheer, color: number, alpha: number | ((x: number, y: number, z: number) => number), across?: (x: number, y: number, z: number) => number): BufferGeometry =>
  sheer(polygons([corners], color), kind, alpha, across);

/** 地上的一灘水：中間一圈不透明、邊上淡掉，邊緣不規則。 */
export function puddle(x: number, z: number, [wide, deep]: readonly [number, number], y: number, { detail, rng }: Look): BufferGeometry {
  const count = detail === 'low' ? 7 : 14;
  const phase = 6 * rng();
  const rim = Array.from({ length: count }, (_, index) => {
    const angle = (-index / count) * Math.PI * 2;
    const out = 0.78 + 0.16 * Math.sin(angle * 2 + phase) + 0.1 * Math.sin(angle * 5 + 2 * phase);
    return [Math.cos(angle) * wide * out, Math.sin(angle) * deep * out] as const;
  });
  const at = (index: number, scale: number): Vector3 => {
    const [dx, dz] = rim[index % count] ?? [0, 0];
    return new Vector3(x + dx * scale, y, z + dz * scale);
  };
  const faces = rim.flatMap((_, index) => [
    [new Vector3(x, y, z), at(index, 0.72), at(index + 1, 0.72)],
    [at(index, 0.72), at(index, 1), at(index + 1, 1), at(index + 1, 0.72)],
  ]);
  const away = (px: number, pz: number): number => Math.min(...rim.map((_, index) => Math.hypot(px - at(index, 1).x, pz - at(index, 1).z)));
  return sheer(polygons(faces, 0x1d1a15), 'water', (px, _py, pz) => (away(px, pz) < 0.001 ? 0 : 0.5));
}

/** 插在盆裡、床邊的牌子：一根細桿、一張朝南往後仰的卡，上緣一條色帶、下面一行價錢（深色的一塊）。 */
export function stakeCard(parts: NurseryParts, [x, y, z]: Point, [wide, high]: readonly [number, number], accent: number, { detail, rng }: Look): void {
  const [turn, lean] = [0.5 * (rng() - 0.5), 0.18 + 0.12 * rng()];
  const at = (px: number, py: number, out = 0): Vector3 =>
    new Vector3(px, py, out).applyAxisAngle(new Vector3(1, 0, 0), -lean).applyAxisAngle(new Vector3(0, 1, 0), turn).add(new Vector3(x, y, z));
  const half = wide / 2;
  const card = (x0: number, x1: number, y0: number, y1: number, out: number): Vector3[] => [at(x0, y0, out), at(x1, y0, out), at(x1, y1, out), at(x0, y1, out)];
  const paper = shade(CREAM, vary(rng, 0.06));
  const faces = [card(-half, half, 0, high, 0), [...card(-half, half, 0, high, -0.01)].reverse(), card(-half, half, high * 0.68, high, 0.012)];
  const colors = [paper, shade(paper, 0.7), accent];
  if (detail === 'high') {
    faces.push(card(-half * 0.7, half * 0.2, high * 0.12, high * 0.52, 0.012), card(half * 0.35, half * 0.75, high * 0.3, high * 0.52, 0.012));
    colors.push(0x2b2a28, 0x2b2a28);
  }
  parts.matte.push(polygons(faces, colors));
  parts.trim.push(rod([x, y - 0.5, z - 0.02], at(0, 0.02, -0.02).toArray(), 0.012, 0.012, 0x5a5f5d, 3));
}

/** 每個頂點乘上一個倍率：髒、褪色、陰影。 */
export function toned(geometry: BufferGeometry, at: (x: number, y: number, z: number) => number): BufferGeometry {
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < colors.count; index += 1) {
    const scale = at(positions.getX(index), positions.getY(index), positions.getZ(index));
    colors.setXYZ(index, colors.getX(index) * scale, colors.getY(index) * scale, colors.getZ(index) * scale);
  }
  return geometry;
}

export const linear = (hex: number): Color => new Color(hex);

/** 在自己的座標裡（正面在 z = 0、朝 +Z）做一面東西，再轉過去、放到定位。 */
export function placed(parts: NurseryParts, turn: number, [x, y, z]: Point, build: (side: NurseryParts) => void): void {
  const side = createNurseryParts();
  build(side);
  for (const kind of Object.keys(side) as (keyof NurseryParts)[]) {
    parts[kind].push(...side[kind].map((piece) => piece.rotateY(turn).translate(x, y, z)));
  }
}
