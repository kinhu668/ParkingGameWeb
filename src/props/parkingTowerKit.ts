// 5-6 機械停車塔（parkingTower*.ts）共用的尺寸、顏色與小形狀。
// 尺寸照真的「大型車」那一型用公尺：原點是鐵板的正中央、地面是 y = 0；+Z 朝門口（東），+X 是面對塔的右手邊（北）。
// 靜態的零件做好以後用 inMetres() 放大成套件的英尺；會動的零件（parkingTowerMoving.ts）直接就是公尺。
import { CanvasTexture, SRGBColorSpace, Vector3, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import { DOOR_UP_M } from '../effects/parkingTower';
import { SIDES, runs } from './cityGarageKit';
import { createBuild, type Build } from './neonKit';
import { block, only, polygons, shade } from './partShapes';
import { addParts, type Opening } from './storefrontKit';

/** 塔身的外皮：半寬、背面、正面、屋頂。 */
export const SHAFT = { half: 3.285, back: -3.66, front: 3.92, top: 28 } as const;
/** 裡面的房間：車碰得到的那一圈。柱子、導軌與牆板都在這一圈後面。 */
export const ROOM = { half: 3.05, back: -3.3, front: 3.62 } as const;
/** 門洞的半寬與高；門洞上面到 LINTEL 為止的那一條擋住鏡頭時會淡掉。 */
export const DOOR = { half: 1.3, top: DOOR_UP_M } as const;
export const LINTEL = 2.35;
/** 會淡掉的那一條有多寬（一半）：剛好蓋住門框。 */
export const LINTEL_HALF = 1.5;
/** 盡頭的鏡子：半寬、下緣與上緣在哪裡；上緣往前傾，照得到車頭與輪胎。 */
export const MIRROR = { half: 0.62, foot: { y: 0.505, z: -3.5 }, top: { y: 1.32, z: -3.375 } } as const;
/** 字幕燈的箱子：緊接在鏡子上面，低到從門外、越過車頂還看得到整行字。 */
export const TEXT_SIGN = { bottom: MIRROR.top.y, top: MIRROR.top.y + 0.88 } as const;
/** 門上面的紅綠燈：中心多高、燈面離牆多遠。 */
export const SIGNAL = { y: 2.585, out: 0.204 } as const;
/** 正面平的鋼板到這裡為止，上面是角波鋼板。 */
export const FACE_TOP = 3.95;
/** 識別色的那一圈。 */
export const BAND = { y0: 23.2, y1: 26.3, out: 0.07 } as const;
/** 轉盤的半徑；鐵板的半寬與半長。 */
export const TABLE = 2.8;
export const PALLET = { half: 1.08, long: 2.675 } as const;

export const PAINT = {
  ivory: 0xd8d0bc,
  band: 0x2f7b90,
  orange: 0xdf9430,
  /** 正面、門扇、裡面的牆板與鋼架。 */
  front: 0xcfcabb,
  door: 0x9da6a2,
  wall: 0xd3d7d4,
  steel: 0x71828c,
  yellow: 0xd9a516,
  black: 0x17181a,
  red: 0xb3261c,
} as const;

const FT = mToFt(1);

/** 用公尺做好一組零件與招牌，放大成英尺併進 build。 */
export function inMetres(build: Build, make: (own: Build) => void): void {
  const own = createBuild(build.options);
  make(own);
  const grow = (piece: BufferGeometry): BufferGeometry => piece.scale(FT, FT, FT);
  addParts(build.parts, own.parts, grow);
  build.faces.push(...own.faces.map((face) => ({ ...face, size: [face.size[0] * FT, face.size[1] * FT] as const, shape: grow(face.shape) })));
}

type Profile = readonly (readonly [number, number])[];

/** 摺出來的鋼板：斷面（x, z）由左往右，從 y0 拉到 y1，朝 +Z。tones 是每一段的明暗。 */
export function folded(profile: Profile, y0: number, y1: number, color: number, tones: readonly number[] = []): BufferGeometry {
  const pieces = profile.slice(1).map(([x, z], index) => {
    const [fromX, fromZ] = profile[index] ?? [x, z];
    return [new Vector3(fromX, y0, fromZ), new Vector3(x, y0, z), new Vector3(x, y1, z), new Vector3(fromX, y1, fromZ)];
  });
  return polygons(pieces, pieces.map((_, index) => shade(color, tones[index] ?? 1)));
}

/** 沿著 Z 拉長的型鋼：斷面（x, y）從左下往上、往右、再往下，外面是正面；兩端沒有封。back = 另一頭（z0）的斷面，不給 = 一樣。 */
export function rolled(front: Profile, [z0, z1]: readonly [number, number], color: number, tones: readonly number[] = [], back = front): BufferGeometry {
  const near = front.map(([x, y]) => new Vector3(x, y, z1));
  const far = back.map(([x, y]) => new Vector3(x, y, z0));
  const pieces = near.slice(1).map((to, index) => [near[index] ?? to, to, far[index + 1] ?? to, far[index] ?? to]);
  return polygons(pieces, pieces.map((_, index) => shade(color, tones[index] ?? 1)));
}

/** 平放的一片矩形，朝上。 */
export function slab(x0: number, x1: number, z0: number, z1: number, y: number, color: number): BufferGeometry {
  return polygons([[new Vector3(x0, y, z1), new Vector3(x1, y, z1), new Vector3(x1, y, z0), new Vector3(x0, y, z0)]], color);
}

/** 一圈框：外緣是 [x0, x1, y0, y1]、寬 rim。順序是左、右、下、上：少一邊的框自己拿掉。 */
export function framing([x0, x1, y0, y1]: Opening, rim: number, z0: number, z1: number, color: number): BufferGeometry[] {
  const sides: Opening[] = [[x0, x0 + rim, y0, y1], [x1 - rim, x1, y0, y1], [x0 + rim, x1 - rim, y0, y0 + rim], [x0 + rim, x1 - rim, y1 - rim, y1]];
  return sides.map((side) => only(block(...side, z0, z1, color), ...SIDES));
}

/** 牆上往下流的水痕（公尺）：粗細是套件照英尺定的。 */
export function drip([x0, x1]: readonly [number, number], y: number, count: number, reach: number, z: number, seed: number): BufferGeometry {
  return runs([x0 * FT, x1 * FT], y * FT, count, reach * FT, z * FT, seed).scale(1 / FT, 1 / FT, 1 / FT);
}

/** 自己一張的小畫面；測試裡沒有 DOM，就沒有貼圖。 */
export function picture(width: number, height: number, paint: (pen: CanvasRenderingContext2D, width: number, height: number) => void): CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  canvas.lang = 'ja';
  const pen = canvas.getContext('2d');
  if (pen === null) {
    return null;
  }
  paint(pen, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
