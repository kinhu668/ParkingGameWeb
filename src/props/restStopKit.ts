// 5-7 東湾パーキングエリア的本館（restStop*.ts）共用的尺寸。單位是英尺；正面朝 +Z、牆面在 z = 0，x 往看的人的右手邊。
// 店前的走道是場地自己鋪的，頂面在 y = 0.5：站在走道上的東西都從 WALK 開始。

export const WALK = 0.5;
/** 屋裡的地板：比走道高一點點，兩片才不會疊在一起。 */
export const FLOOR = 0.56;
/** 本館：兩側、背面、頂、屋頂板；深色的飾板從哪裡開始。 */
export const HALL = { left: -78.74, right: 65.62, back: -39.37, top: 21.65, deck: 18.4, band: 14.44 } as const;
/** 一整條的雨庇。 */
export const CANOPY = { left: -82.02, right: 68.9, low: 13.29, high: 14.44, front: 10.5 } as const;
/** 雨庇的柱子：每 5.4 公尺一根。 */
export const POSTS = { xs: [-75.46, -57.74, -40.03, -22.31, -4.59, 13.12, 30.84, 48.56, 65.2], z: 8.86, radius: 0.29 } as const;
/** 玻璃退在牆面後面；玻璃的頂與門楣。 */
export const GLASS = { z: -0.55, top: 11.45, head: 7.7 } as const;
/** 正面由西到東：販賣機的牆、餐廳、大門、売店、洗手間。 */
export const BAYS = { hall: [-12.3, 17.2], door: [18.1, 24.9], shop: [25.8, 40.7], restroom: [42, 65.62] } as const;
/** 屋裡：餐廳與大門是通的一大間，売店在右邊。 */
export const ROOMS = { hall: { x0: -12.9, x1: 25.3, back: -25 }, shop: { x0: 25.3, x1: 41.4, back: -20 }, front: -0.9, ceiling: 10.9 } as const;

/** 顏色：白磁磚、牆腳的石頭、深色的金屬、玻璃的鋁框、柱子與把手。 */
export const SKIN = { tile: 0xe4e1d8, stone: 0x96928a, dark: 0x4b5154, frame: 0x3f4447, silver: 0xa9aeb0 } as const;
