// 3-1 市中心的公共停車場（publicGarage.ts）各個檔案共用的尺寸、顏色與字。用關卡的座標（英尺）與真的高度：
// 街與入口是 0，z = 0 以北停車的那半層是 5 ft，中間是坡道；北是 −Z。
import { Vector3, type BufferGeometry } from 'three';
import { createAlleyParts, EAST, WEST, type AlleyParts } from './alleyKit';
import { glowing, type Rgb } from './interiorKit';
import { block, only, polygons, shade, type BoxFace } from './partShapes';
import { lettering } from './signLetters';
import { addParts, panel, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 整棟的外緣、車道口的一半、停車那半層多高。 */
export const [LEFT, RIGHT, BACK, FRONT] = [-61, 33, -69, 90] as const;
export const DOOR = 13;
export const RISE = 5;
/** 前半棟的牆在這裡剖開；樑的底、天花板、樓板的頂；門楣的底。 */
export const [CUT, BEAM, CEILING, SLAB] = [9.6, 13.4, 15.2, 16] as const;
export const LINTEL = 11.5;

/** 坡道：從南往北的 z 與高度，頭尾各 10 ft 是一半的坡度。 */
export const RAMP_FOOT = 45.7;
export const RAMP = [
  [RAMP_FOOT, 0],
  [35.7, 0.7],
  [10, 4.3],
  [0, RISE],
] as const;
/** 車道的地面在 z 那裡多高。 */
export function groundAt(z: number): number {
  const next = RAMP.findIndex(([at]) => at <= z);
  const [[z0, y0], [z1, y1]] = [RAMP[next - 1] ?? RAMP[0], RAMP[next] ?? RAMP[3]];
  return next === 0 ? 0 : next < 0 ? RISE : y0 + ((z0 - z) / (z0 - z1)) * (y1 - y0);
}
/** 往樓上的坡道：從停車的那半層往南再上一層半。坡腳前面一道厚牆，朝車位的那一面在 UP_WALL。 */
export const UP_FOOT = -41;
export const UP_WALL = -37;
export const UP_TOP = [42, 15.25] as const;
export const upAt = (z: number): number => RISE + (Math.max(0, z - UP_FOOT) / (UP_TOP[0] - UP_FOOT)) * (UP_TOP[1] - RISE);

export const CONCRETE = 0xb9b4a9;
/** 裡面的牆：比較亮，低的地方被車與手摸髒。 */
export const INSIDE = 0xc9c5bb;
export const BLUE = 0x1f4f86;
export const YELLOW = 0xd9a516;
export const BLACK = 0x17181a;
/**
 * 房間、牆頂、柱頂的切面：樓上藏起來的時候，從上面看是深灰的實心混凝土（再暗就像一個洞）。
 * 自己發光（inside）：燈與太陽不會在上面照出一塊亮的，每一塊切面都一樣。
 */
export const CAP: Rgb = [0.05, 0.051, 0.053];

/** 樓上：每層多高；四層胸牆的底，與最上面那一圈的頂。 */
export const STOREY = 10.25;
export const STOREYS = [0, 1, 2, 3].map((level) => 13 + STOREY * level);
export const TOP = 13 + STOREY * 4 + 3.8;

/** 前半棟：車道兩邊的房間（店面、儲藏室、大廳、電梯）。 */
export const ROOMS: readonly BuildingBlock[] = [
  { x0: -33, x1: -DOOR, back: 0, front: FRONT, top: CEILING },
  { x0: LEFT, x1: -33, back: UP_TOP[0], front: FRONT, top: CEILING },
  { x0: DOOR, x1: RIGHT, back: 0, front: FRONT, top: CEILING },
];
/** 北邊與西邊（往樓上的坡道外側）的牆頂到天花板；東邊與車位前面是 3 ft 7 in 的矮牆。鏡頭越不過頂到天花板的牆，擋鏡頭的塊再高一點。 */
export const HIGH_WALLS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: RIGHT, back: BACK, front: -67, top: CEILING },
  { x0: LEFT, x1: -59, back: -67, front: UP_TOP[0], top: CEILING },
];
export const LOW_TOP = 8.6;
export const LOW_WALLS: readonly BuildingBlock[] = [
  { x0: 31, x1: RIGHT, back: -67, front: 0, top: LOW_TOP },
  { x0: -33, x1: -31, back: UP_WALL, front: 0, base: 4, top: LOW_TOP },
  { x0: -33, x1: -DOOR, back: UP_FOOT, front: UP_WALL, base: 4, top: LOW_TOP },
];
/** 柱子站在牆的那條線上，兩格一根；樑跨過整個停車層。 */
export const COLUMN_Z = [-1, -19, -37, -55] as const;
export const COLUMNS: readonly BuildingBlock[] = COLUMN_Z.flatMap((z) => [-33, 31].map((x0) => ({ x0, x1: x0 + 2, back: z - 1, front: z + 1, base: RISE, top: BEAM })));
export const BEAM_HALF = 0.8;
export const BEAMS: readonly BuildingBlock[] = COLUMN_Z.map((z) => ({ x0: z < UP_FOOT ? -59 : -33, x1: RIGHT, back: z - BEAM_HALF, front: z + BEAM_HALF, base: BEAM, top: CEILING }));
export const LINTEL_WALL: BuildingBlock = { x0: -DOOR, x1: DOOR, back: 88.4, front: FRONT, base: LINTEL, top: CEILING };
/** 天花板：停車層、車道上面。 */
export const CEILINGS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: RIGHT, back: BACK, front: UP_FOOT, base: CEILING, top: SLAB },
  { x0: -33, x1: RIGHT, back: UP_FOOT, front: 0, base: CEILING, top: SLAB },
  { x0: -DOOR, x1: DOOR, back: 0, front: 88.4, base: CEILING, top: SLAB },
];
/** 票亭島與票亭。 */
export const ISLAND: BuildingBlock = { x0: -2, x1: 2, back: 48, front: 84, top: 0.5 };
export const BOOTH: BuildingBlock = { x0: -1.6, x1: 1.6, back: 70, front: 79, base: 0.5, top: 8.4 };
/** 出口車道旁邊凹進去的一格（儲藏室的門、手推車、消防水帶）；大廳朝入口車道的窗，窗台在藍色的引導線上面。 */
export const NICHE: BuildingBlock = { x0: -17, x1: -DOOR, back: 57, front: 67, top: 8 };
export const LOBBY_WINDOW: BuildingBlock = { x0: DOOR, x1: DOOR + 0.5, back: 71, front: 82, base: 3.9, top: 8 };
/** 停車那半層南牆上的電梯門與繳費機（y 是真的高度，會跨過剖面）。 */
export const ELEVATOR: BuildingBlock = { x0: 14, x1: 20, back: 0, front: 0.8, base: RISE, top: 13.2 };
export const PAY_STATION: BuildingBlock = { x0: 21.4, x1: 23.8, back: 0, front: 0.6, base: RISE + 0.9, top: 9.5 };

/** 限高桿吊在門楣前面。 */
export const CLEARANCE_BAR: BuildingBlock = { x0: 2.4, x1: 12.6, back: 92.05, front: 92.55, base: 8.17, top: 8.7 };
/** 街角的樓梯間、直立的招牌。 */
export const TOWER: BuildingBlock = { x0: 16, x1: 34, back: 80, front: 91.4, base: LINTEL, top: 60 };
export const BLADE: BuildingBlock = { x0: DOOR + 0.4, x1: DOOR + 1.6, back: FRONT, front: 98, base: 18, top: 44 };

/** 整棟用到的字（每一個只跟招牌表要一次，見 publicGarage.ts）。 */
export interface Words {
  readonly name: string;
  readonly blade: string;
  readonly enter: string;
  readonly exit: string;
  readonly clearance: string;
  readonly pay: string;
  readonly full: string;
  readonly shop: string;
  readonly lift: string;
}

/** 四面、不畫上下。 */
export const AROUND: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

/** 一塊只畫得到的面。 */
export const boxOf = ({ x0, x1, back, front, base = 0, top }: BuildingBlock, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
  only(block(x0, x1, base, top, back, front, color), ...faces);

/** 照關卡座標、從 y = 0 做起的東西：每一點抬到那裡的地面（跟著坡道走）。 */
export function onGround(geometry: BufferGeometry): BufferGeometry {
  const at = geometry.getAttribute('position');
  for (let index = 0; index < at.count; index += 1) {
    at.setY(index, at.getY(index) + groundAt(at.getZ(index)));
  }
  return geometry;
}

/**
 * 車道兩邊牆上的東西：照「牆面是 z = 0、朝 +Z、x 往看的人的右手邊、y = 0 是地面」做好，再貼到牆上。
 * @param side −1 是西邊的牆（x = −13，朝東），1 是東邊的
 * @param tilted 畫在牆上的（漆、髒）跟著坡道斜；掛在牆上的（箱子、管子）照 z 那裡的地面放正
 */
export function onWall(parts: AlleyParts, side: 1 | -1, z: number, tilted: boolean, build: (wall: AlleyParts) => void): void {
  const wall = createAlleyParts();
  build(wall);
  addParts(parts, wall, (piece) => {
    const placed = piece.rotateY(side < 0 ? EAST : WEST).translate(side * DOOR, tilted ? 0 : groundAt(z), z);
    return tilted ? onGround(placed) : placed;
  });
}

/** 一塊招牌：中心的 x、底、面的 z，寬、高、箱子多厚；字的高度。 */
interface Board {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly wide: number;
  readonly high: number;
  readonly deep: number;
  readonly letter: number;
}

/** 裡面有燈的招牌箱：鐵皮的箱子、壓克力的面、字；朝 +Z。字往旁邊移 shift（空出箭頭的位置）。 */
export function lightBox(parts: AlleyParts, text: string, { x, y, z, wide, high, deep, letter }: Board, board: Rgb, ink: Rgb, { detail, lampsLit }: BuildingOptions, shift = 0): void {
  const lit = (piece: BufferGeometry, on: Rgb): BufferGeometry => glowing(piece, lampsLit ? on : [on[0] * 0.3, on[1] * 0.3, on[2] * 0.3]);
  const [x0, x1] = [x - wide / 2, x + wide / 2];
  parts.trim.push(only(block(x0, x1, y, y + high, z - deep, z, 0x3a3f42), ...AROUND, 'up', 'down'));
  parts.inside.push(
    lit(panel(x0 + 0.08, x1 - 0.08, y + 0.08, y + high - 0.08, z + 0.02, 0), board),
    lit(lettering(text, { x: x + shift, y: y + (high - letter) / 2, z: z + 0.04, height: letter, depth: 0, color: 0 }, detail), ink),
  );
}

/** 鍊子的一段：一節橫、一節直的小鐵片，中間垂下去 sag。 */
export function chain(from: Vector3, to: Vector3, sag: number, link: number, color: number): BufferGeometry {
  const count = Math.max(2, Math.round(from.distanceTo(to) / link));
  const at = (t: number): Vector3 => from.clone().lerp(to, t).add(new Vector3(0, -4 * sag * t * (1 - t), 0));
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const [a, b] = [at((index - 0.28) / count), at((index + 1.28) / count)];
    const along = b.clone().sub(a).normalize();
    const flat = new Vector3(0, 1, 0).cross(along);
    const side = (flat.lengthSq() < 0.01 ? new Vector3(1, 0, 0) : flat.normalize()).applyAxisAngle(along, (index % 2 === 0 ? 1 : 3) * (Math.PI / 4)).multiplyScalar(Math.min(link * 0.32, 0.09));
    const quad = [a.clone().sub(side), b.clone().sub(side), b.clone().add(side), a.clone().add(side)];
    faces.push(quad, [...quad].reverse());
    colors.push(shade(color, index % 2 === 0 ? 1.1 : 0.72), shade(color, index % 2 === 0 ? 0.8 : 0.9));
  }
  return polygons(faces, colors);
}
