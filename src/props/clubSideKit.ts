// 4-4 量販店側面（clubSide.ts）各個檔案共用的：零件的種類、牆與門洞的位置、牌子上的字、幾樣到處都有的小東西。
// 單位是英尺，用關卡的座標：北是 −Z、東是 +X、y = 0 是柏油。
// 牆上的東西照「朝 +Z、牆面是 z = 0、y = 0 是人行道」做好，再用 onWall 貼到朝東的側牆上：那時的本地 x 往北，等於 −z。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { smear } from './alleyKit';
import { YELLOW } from './clubFront';
import { turned } from './interiorKit';
import { block, only, polygons, type BoxFace, type Point } from './partShapes';
import { addParts, createParts, tube, type Opening, type Parts } from './storefrontKit';

/** 套件的零件，加上棧板的木頭與纏在貨外面的收縮膜。 */
export interface SideParts extends Parts {
  readonly wood: BufferGeometry[];
  readonly film: BufferGeometry[];
}

export const createSideParts = (): SideParts => ({ ...createParts(), wood: [], film: [] });

/** 側牆的牆面、牆腳人行道的頂面；牆的南北兩端（北端在卸貨的院子後面）。混凝土板的面比牆面再凸出 FACE。 */
export const WALL_X = -10.2;
export const FACE = 0.12;
export const WALK_Y = 0.5;
export const [SOUTH, NORTH] = [89.5, -176] as const;
/** 大門：兩根柱子之間是整條車道。 */
export const GATE_Z = -45;
export const DRIVE_EAST = 40.2;

/** 側牆上的門洞：左、右、下、上。 */
export const DOORS = {
  exitSouth: [-63.7, -60.3, 0, 7.4],
  receiving: [-11, -1, 0, 10.4],
  staff: [2.6, 6, 0, 7.4],
  riser: [17, 20.4, 0, 7.2],
  exitNorth: [24.3, 27.7, 0, 7.4],
} as const satisfies Record<string, Opening>;

/** 整個地方用到的字：每一個只跟招牌表要一次（clubSide.ts），到處重複用。 */
export interface Words {
  readonly name: string;
  readonly receiving: string;
  readonly bell: string;
  readonly noParking: string;
  readonly fireLane: string;
  readonly keepClear: string;
  readonly riser: string;
  readonly connection: string;
  readonly danger: string;
  readonly voltage: string;
}

/** 一面朝 +Z 做好的東西：繞 Y 轉 turn、移到定位，併進整組。 */
export function place(parts: SideParts, turn: number, [x, y, z]: Point, build: (side: SideParts) => void): void {
  const side = createSideParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, y, z));
}

export const EAST = Math.PI / 2;
export const onWall = (parts: SideParts, build: (wall: SideParts) => void): void => place(parts, EAST, [WALL_X, WALK_Y, 0], build);

/** 靠著牆的盒子看得到的面。 */
export const SHOWN = ['front', 'left', 'right', 'up', 'down'] as const satisfies readonly BoxFace[];
export const AROUND = ['front', 'back', 'left', 'right', 'up'] as const satisfies readonly BoxFace[];

/** 釘在牆上的盒子：背面不畫。 */
export const fixed = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), ...SHOWN);

/** 站在地上的盒子：底面不畫。 */
export const standing = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), ...AROUND);

/** 朝 +Z 的一片平的多邊形（逆時針）。 */
export const flat = (outline: readonly (readonly [number, number])[], z: number, color: number): BufferGeometry =>
  polygons([outline.map(([x, y]) => new Vector3(x, y, z))], color);

/** 朝上的一片矩形：畫在地上的線、鐵蓋板。 */
export const ground = (x0: number, x1: number, y: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y - 0.01, y, z0, z1, color), 'up');

/** 朝 +Z 的一片圓。 */
export const round = (x: number, y: number, z: number, radius: number, color: number, segments: number): BufferGeometry =>
  flat(
    Array.from({ length: segments }, (_, index) => {
      const angle = (index / segments) * Math.PI * 2;
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
    }),
    z,
    color,
  );

/** 牆上一片四邊淡掉的髒：鞋印、手印、濺上來的泥（地上的 smear 立起來）。 */
export const grime = (x: readonly [number, number], [y0, y1]: readonly [number, number], z: number, strength: number, soft: number): BufferGeometry =>
  smear(x, [-y1, -y0], 0, strength, soft).rotateX(Math.PI / 2).translate(0, 0, z);

/** 灌了水泥的黃色鋼管，圓頂；離地一圈反光帶。 */
export function bollard(parts: SideParts, x: number, z: number, height: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 7 : 14;
  const radius = 0.27;
  const crown: readonly (readonly [number, number])[] = detail === 'low' ? [] : [[radius * 0.8, height - 0.04]];
  parts.metal.push(
    turned([[radius, 0], [radius, height - 0.14], ...crown, [0.01, height]], x, z, YELLOW, segments),
    tube(radius + 0.01, radius + 0.01, 0.3, x, height - 0.75, z, 0xd8d5c8, segments),
  );
}
