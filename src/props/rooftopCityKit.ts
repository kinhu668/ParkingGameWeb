// 頂樓四周的城市（rooftopCity.ts）共用的零件：有窗的牆、整棟的方塊、屋頂的矮牆。全部進同一個網格，用 materials/cityWindows.ts 的材質。
// 單位是英尺，座標與關卡相同；街面在 STREET。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { bare, windowed, type Skin, type Windows } from '../materials/cityWindows';
import { tinted } from './lotProps';
import { block, only, shade, type BoxFace } from './partShapes';

/** 街面：頂樓的南半層是 0，下面還有四層。 */
export const STREET = -48;

/** 朝哪一邊，從朝南（+Z）轉多少。 */
const TURNS = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 } as const;
export type Side = keyof typeof TURNS;
export type Rect = readonly [x0: number, z0: number, x1: number, z1: number];

/** 樓的一面：照「x = 0 是正中央、牆面是 z = 0、朝 +Z」做好的東西，用 place 貼上去。 */
export interface Front {
  readonly wide: number;
  readonly place: (geometry: BufferGeometry) => BufferGeometry;
  /** 第幾欄、第幾層那一格的正中央與樓板（沒有窗的牆沒有格子）。 */
  readonly cell: (column: number, row: number) => readonly [x: number, y: number];
  readonly columns: number;
  readonly rows: number;
}

function frontOf([x0, z0, x1, z1]: Rect, side: Side): Pick<Front, 'wide' | 'place'> {
  const flat = side === 'south' || side === 'north';
  const [x, z] = flat ? [(x0 + x1) / 2, side === 'south' ? z1 : z0] : [side === 'east' ? x1 : x0, (z0 + z1) / 2];
  return { wide: flat ? x1 - x0 : z1 - z0, place: (geometry) => geometry.rotateY(TURNS[side]).translate(x, 0, z) };
}

/** 沒有窗的方塊；faces 不給 = 六面都畫。 */
export const lump = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, ...faces: readonly BoxFace[]): BufferGeometry => {
  const geometry = block(x0, x1, y0, y1, z0, z1, color);
  return bare(faces.length > 0 ? only(geometry, ...faces) : geometry);
};
export const UPRIGHT = ['front', 'back', 'left', 'right'] as const;

interface Mass {
  readonly rect: Rect;
  readonly base: number;
  readonly top: number;
  readonly paint: number;
  readonly skin?: Skin;
  /** 看得到的是哪幾面。 */
  readonly sides: readonly Side[];
  readonly windows: Windows;
  /** 轉角那一截、最上面與最下面沒有窗的牆。 */
  readonly corner?: number;
  readonly head?: number;
  readonly foot?: number;
  readonly seed: number;
}

const plate = (x0: number, x1: number, y0: number, y1: number, color: number): BufferGeometry =>
  tinted(new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), color);

/** 一棟（或一截）樓的牆：每一面中間是窗，轉角與上下是實牆。屋頂另外做。 */
export function mass(city: BufferGeometry[], { rect, base, top, paint, skin = 'smooth', sides, windows, corner = 0, head = 0, foot = 0, seed }: Mass): Front[] {
  return sides.map((side, index) => {
    const { wide, place } = frontOf(rect, side);
    const [left, right, low, high] = [corner - wide / 2, wide / 2 - corner, base + foot, top - head];
    const [columns, rows] = [Math.max(1, Math.round((right - left) / windows.cell[0])), Math.max(1, Math.round((high - low) / windows.cell[1]))];
    city.push(place(windowed(plate(left, right, low, high, paint), right - left, high - low, windows, skin, seed + 13 * index)));
    const solid = [[-wide / 2, left, base, top], [right, wide / 2, base, top], [left, right, high, top], [left, right, base, low]] as const;
    city.push(...solid.filter(([x0, x1, y0, y1]) => x1 > x0 && y1 > y0).map(([x0, x1, y0, y1]) => place(bare(plate(x0, x1, y0, y1, paint), skin))));
    return {
      wide,
      place,
      columns,
      rows,
      cell: (column, row) => [left + ((right - left) * (column + 0.5)) / columns, low + ((high - low) * row) / rows],
    };
  });
}

/** 平屋頂：防水層、矮牆的內側與壓頂。top 是矮牆的頂，deep 是屋頂比它低多少。 */
export function flatRoof(city: BufferGeometry[], [x0, z0, x1, z1]: Rect, top: number, deep: number, paint: number, membrane: number): void {
  const thick = 1;
  const cap = shade(paint, 1.35);
  city.push(
    lump(x0 + thick, x1 - thick, top - deep - 1, top - deep, z0 + thick, z1 - thick, membrane, 'up'),
    ...([[x0, x1, z0, z0 + thick, 'front'], [x0, x1, z1 - thick, z1, 'back'], [x0, x0 + thick, z0 + thick, z1 - thick, 'right'], [x1 - thick, x1, z0 + thick, z1 - thick, 'left']] as const).flatMap(([a, b, c, d, inner]) => [
      lump(a, b, top - deep, top, c, d, shade(paint, 0.8), inner),
      lump(a - 0.15, b + 0.15, top, top + 0.35, c - 0.15, d + 0.15, cap, ...UPRIGHT, 'up'),
    ]),
  );
}
