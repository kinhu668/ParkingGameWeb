// 3-2 磚造車庫的尺寸：牆、柱、樑、天窗、店面各在哪裡。單位是英尺，y = 0 是地面，街在南邊（+Z）。
// 碰撞盒寫在關卡裡：這裡的牆、店面、輪胎架、柱腳要跟它一樣大。
import type { BuildingBlock } from './storefrontKit';

/** 牆的內側；南邊的正面。 */
export const [LEFT, RIGHT, BACK, FRONT] = [-48, 43, -66.5, 69];
/** 這個高度以上跟著屋頂一組：鏡頭高過木樑就整組看穿，像剖開的模型。 */
export const CUT = 9;
/** 木樑的底與頂、屋頂板的底與頂。 */
export const [GIRDER, GIRDER_TOP, CEILING, ROOF] = [16.5, 17.9, 19.5, 20];
/** 兩扇大門的門楣。 */
export const LINTEL = 10.5;

/** 四面的外牆、儲藏室、候車室、入口旁邊的牆垛。 */
export const WALLS: readonly BuildingBlock[] = [
  { x0: -50, x1: 45, back: -69, front: BACK, top: CEILING },
  { x0: -50, x1: LEFT, back: BACK, front: FRONT, top: CEILING },
  { x0: RIGHT, x1: 45, back: BACK, front: FRONT, top: CEILING },
  { x0: LEFT, x1: -26, back: 50, front: 52, top: CEILING },
  { x0: LEFT, x1: -26, back: 67, front: FRONT, top: CEILING },
  { x0: -28, x1: -26, back: 52, front: 67, top: CEILING },
  { x0: -12, x1: 29, back: 50, front: 52, top: CEILING },
  { x0: -12, x1: 29, back: 67, front: FRONT, top: CEILING },
  { x0: -12, x1: -10, back: 52, front: 67, top: CEILING },
  { x0: 27, x1: 29, back: 52, front: 67, top: CEILING },
  { x0: 42, x1: RIGHT, back: 50, front: FRONT, top: CEILING },
];
/** 出口與入口的車道。 */
export const DOORWAYS = [
  { x0: -26, x1: -12 },
  { x0: 29, x1: 42 },
] as const;
/** 兩扇大門上面的牆。 */
export const LINTELS: readonly BuildingBlock[] = DOORWAYS.map((door) => ({ ...door, back: 67, front: FRONT, base: LINTEL, top: CEILING }));

/** 正中間的改裝店：矮磚牆，上面是鋼窗，沒有天花板。 */
export const SHOP = { x0: 10, x1: 28, back: -28, front: 30, sill: 3.4, top: CUT } as const;
/** 店外面靠著牆的輪胎架。 */
export const TYRE_RACK = { x0: 12, x1: 22, back: -31, front: SHOP.back, top: 4.6 } as const;
/** 亮著的吊燈：店裡四盞（舉升機那一盞在車的東側，照亮車身的側面，不會離引擎蓋太近）、候車室兩盞、儲藏室一盞。 */
export const PENDANTS = [
  { x: 17, z: -22, strength: 3 },
  { x: 25, z: -11.5, strength: 3 },
  { x: 19, z: 3, strength: 3 },
  { x: 19, z: 22.5, strength: 3 },
  { x: 1, z: 59.5, strength: 2.4 },
  { x: 16, z: 59.5, strength: 2.4 },
  { x: -37, z: 59.5, strength: 1.6 },
] as const;

/** 木柱：底下 3 ft 是 2 ft 見方的水泥座。 */
export const FOOT = 3;
export const POSTS: readonly { readonly x: number; readonly z: number }[] = [
  ...[-30, -8, 10, 28].map((x) => ({ x, z: -51 })),
  ...[-27, -9, 9, 27, 45].map((z) => ({ x: -30, z })),
  ...[-27, -9, 9, 27].map((z) => ({ x: -8, z })),
];
/** 店面的矮牆裡也有木柱：樑才不會從 x = −8 一路空到東牆。 */
export const SHOP_POSTS: readonly { readonly x: number; readonly z: number }[] = [-27.4, -9, 9, 27].flatMap((z) => [10.6, 27.4].map((x) => ({ x, z })));

/** 東西向的木樑。最南邊那一根只到西邊那排柱子；兩條車道進出的地方各有一根，架在南邊的磚牆上。 */
export const GIRDERS: readonly BuildingBlock[] = [
  ...[-51, -27, -9, 9, 27].map((z) => ({ x0: LEFT, x1: RIGHT, z })),
  { x0: LEFT, x1: -29, z: 45 },
  ...DOORWAYS.map(({ x0, x1 }) => ({ x0, x1, z: 51 })),
].map(({ x0, x1, z }) => ({ x0, x1, back: z - 0.5, front: z + 0.5, base: GIRDER, top: GIRDER_TOP }));

/** 兩排天窗在兩條走道上面，每兩根樑中間一片；玻璃比屋頂高一點，四周是一圈木框。 */
export const SKYLIGHT_X = [[-24, -14], [30.5, 40.5]] as const;
export const SKYLIGHT_Z = [[-63.5, -54.5], [-46, -32], [-24, -12], [-6, 6], [12, 24], [31, 45], [53, 66]] as const;
export const SKYLIGHT_TOP = 20.7;

/** 屋頂板：天窗以外的地方。 */
export const DECK: readonly BuildingBlock[] = [
  ...[[-50, -24], [-14, 30.5], [40.5, 45]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -69, front: FRONT, base: CEILING, top: ROOF })),
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    [...SKYLIGHT_Z, [FRONT, FRONT] as const].map(([z], index) => ({ x0, x1, back: SKYLIGHT_Z[index - 1]?.[1] ?? -69, front: z, base: CEILING, top: ROOF })),
  ),
];

/** 候車室朝車庫的窗與門、朝街的拱窗。 */
export const WAITING_ROOM = {
  window: { x0: 1.5, x1: 10.5, y0: 3.6, y1: 7.6 },
  door: { x0: 13, x1: 16.5, y1: 7.7 },
  street: { x0: 3, x1: 13, base: 3, spring: 7.6, crown: 8.5 },
} as const;

/** 北牆的高窗。 */
export const WINDOWS = [-39, -22, -3, 15, 33].map((x) => ({ x0: x - 5, x1: x + 5, y0: 9.6, y1: 15.6 }));
