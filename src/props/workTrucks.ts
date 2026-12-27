// 園藝中心的兩台工程貨車：造景公司的（車斗圍著木欄、載著樹苗與工具）、送土來的平台貨車（車斗上還有幾棧板的土）。
// 本地 X = 橫向、−Z = 前方；外框的底面（X × Z）要剛好等於 obstacleTypes.ts 的預設碰撞盒（7 × 20 英尺）。
import type { BufferGeometry } from 'three';
import { wheelParts } from './deliveryVan';
import { assemble, box } from './partShapes';

const TRIM = 0x24272a;

const chassis = (paint: number): BufferGeometry[] => [
  box(6.4, 0.7, 19.6, 0, 1.3, 0, TRIM),
  box(6.6, 5, 6, 0, 1.8, -6.8, paint),
  box(6, 1.8, 0.1, 0, 4.4, -9.85, 0x1c262e),
  box(7, 0.4, 13, 0, 2.6, 3.5, 0x7a6a55),
  ...[-1, 1].flatMap((side) => [...wheelParts(1.35, 0.9, side * 2.8, -6.6), ...wheelParts(1.35, 0.9, side * 2.8, 5.6)]),
];

export const createLandscapeTruckGeometry = (): BufferGeometry =>
  assemble([...chassis(0x2f5d43), ...[-3.4, 3.4].flatMap((x) => [3.6, 4.8, 6].map((y) => box(0.15, 0.7, 13, x, y, 3.5, 0x9a7a4e)))]);

export const createFlatbedTruckGeometry = (): BufferGeometry =>
  assemble([...chassis(0xd8d6cd), ...[-0.5, 4, 8].map((z) => box(4, 3.4, 3.4, 0, 3, z, 0x6e5138))]);
