// 2-1 大街的南側（擺在基地上時轉 180°，正面朝北，整天背光）：藥局、唱片行、麵包店、花店、餐館、書店，一間接一間共用牆。
// 正面在 mainSouthEast.ts 與 mainSouthWest.ts，店內在 mainSouthInterior.ts，共用的零件在 mainSouthKit.ts。
// 單位是英尺；本地座標：正面的外緣是 z = 0、朝 +Z（街道），x 往看的人的右手邊，原點在整排的中點；y = 0 是人行道的頂面。
import { Vector3, type BufferGeometry, type Group } from 'three';
import type { VehicleDetail } from '../render/quality';
import { bakery, pharmacy, records } from './mainSouthEast';
import { floristInterior, griddleInterior, ladderInterior, pharmacyInterior, recordsInterior, tallLoafInterior } from './mainSouthInterior';
import { DEPTH_FT, SHOPS, streetGlass } from './mainSouthKit';
import { books, florist, sunnyDiner } from './mainSouthWest';
import { block, only } from './partShapes';
import { crate, spread } from './plazaStores';
import { airConditioner, assembleBuilding, createParts, MEMBRANE, panel, roofVent, skylight, type BuildingOptions, type Cover, type Parts } from './storefrontKit';
import { shade } from './victorianHouse';

/** 雨棚與雨遮的範圍：底下的牆照到的天光比較少。 */
const COVERS: readonly Cover[] = [
  { x0: -100.2, x1: -73.1, y: 9.6 },
  { x0: -64.4, x1: -34.2, y: 10.2 },
  { x0: -31.9, x1: -21.4, y: 8.4 },
  { x0: -8.6, x1: 1.9, y: 8.4 },
  { x0: 39.4, x1: 70.9, y: 9.5 },
];

/** 屋頂上近看才有的東西：卷材的接縫與補過的地方、墊在木塊上的管子、上屋頂的艙門。 */
function roofDetails(parts: Parts): void {
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, tone: number): BufferGeometry => only(block(x0, x1, y, y + 0.02, z0, z1, shade(MEMBRANE, tone)), 'up');
  for (const [index, { x0, x1, deck }] of Object.values(SHOPS).entries()) {
    parts.gravel.push(...spread(x0 + 5 + (index % 3), x1 - 5 + (index % 2), 5).map((x) => flat(x, x + 0.3, -DEPTH_FT + 1, -3, deck, 0.8)));
    parts.gravel.push(flat(x0 + 4 + index, x0 + 9 + index, -16 + index * 1.3, -11 + index, deck + 0.02, 0.66), flat(x1 - 12, x1 - 5.6, -41 + index, -38 + index, deck + 0.02, 1.12));
  }
  for (const [shop, x0, x1, z] of [['pharmacy', -86, -73.4, -21.4], ['records', -70.6, -51.4, -18.6], ['bakery', -18, 2.6, -24.6], ['florist', 6, 22.4, -31.4], ['diner', 52.4, 70.6, -29.6], ['books', 73.4, 92, -22.6]] as const) {
    const y = SHOPS[shop].deck;
    parts.metal.push(only(block(x0, x1, y + 0.3, y + 0.44, z - 0.07, z + 0.07, 0x9a9f98), 'front', 'back', 'up'));
    parts.matte.push(...spread(x0 + 0.8, x1 - 0.8, 3).map((x) => crate(x - 0.3, x + 0.3, y, y + 0.3, z - 0.16, z + 0.16, 0x7a6248)));
  }
  for (const [shop, x, z] of [['pharmacy', -101, -38], ['books', 78, -40]] as const) {
    const y = SHOPS[shop].deck;
    parts.trim.push(crate(x - 1.5, x + 1.5, y, y + 1.1, z - 1.3, z + 1.3, 0xb9b6aa), crate(x - 1.62, x + 1.62, y + 1.1, y + 1.24, z - 1.42, z + 1.42, 0xa5a398));
  }
}

/** 屋頂上的東西：冷氣機組、天窗、排氣管。 */
function roofs(parts: Parts, detail: VehicleDetail): void {
  for (const [shop, x, z, length] of [['pharmacy', -90, -22, 7], ['records', -47, -20, 8], ['bakery', -22, -26, 7.4], ['florist', 26, -30, 6.4], ['diner', 48, -28, 8], ['books', 96, -24, 7]] as const) {
    // 有天窗的那兩個屋頂，low 就不放冷氣機。
    if (detail === 'high' || (shop !== 'records' && shop !== 'florist')) {
      airConditioner(parts, x, SHOPS[shop].deck, z, length, detail);
    }
  }
  for (const [shop, x, z] of [['records', -62, -26], ['florist', 13, -20], ['books', 83, -28]] as const) {
    skylight(parts, x, SHOPS[shop].deck, z);
  }
  for (const [shop, x, z, radius] of [['pharmacy', -79, -30, 0.42], ['records', -38.4, -33, 0.36], ['bakery', -15, -15.4, 0.8], ['bakery', -3, -31, 0.4], ['florist', 32, -14, 0.36], ['diner', 58, -17, 0.95], ['diner', 63.4, -19, 0.7], ['diner', 66, -34, 0.4], ['books', 103, -36, 0.4]] as const) {
    if (detail === 'high' || radius > 0.5) {
      roofVent(parts, x, SHOPS[shop].deck, z, radius, detail);
    }
  }
  if (detail === 'high') {
    roofDetails(parts);
  }
  // 每一棟的天花板裡面一片朝下的板：太陽從後面斜射，沒有它光會穿過空的屋裡、從櫥窗照到人行道上。
  for (const { x0, x1 } of Object.values(SHOPS)) {
    parts.gravel.push(only(block(x0 + 1.4, x1 - 1.4, 12, 12.1, -DEPTH_FT + 1, -2.6, 0x8a8478), 'down'));
  }
}

/** 共用牆的接縫：每一棟的正面前後差幾吋。縫的後面墊一條暗的；比隔壁高、比隔壁凸出來的那一側補上端面，才不會看進亮著的店裡。 */
function partyWalls(parts: Parts): void {
  parts.matte.push(...([[-72, 18.2, -1.26], [-34, 14.6, -1.06], [4, 15.3, -1.06], [38, 14.6, -0.96], [72, 14.6, -1.16]] as const).map(([x, high, z]) => panel(x - 0.3, x + 0.3, 0, high, z, 0x4a4038)));
  parts.stucco.push(only(block(SHOPS.bakery.x0, SHOPS.bakery.x1, 12, 17.3, -1.37, -1, 0xf2e3c3), 'left', 'right'));
  parts.trim.push(only(block(SHOPS.florist.x0, SHOPS.florist.x1, 0, 15.6, -0.92, -0.6, 0x2a4d3d), 'left', 'right'));
}

/** 正面背光，但是對面的牆與馬路曬得到太陽，暖光反射回來：朝街的面與簷底提亮多少（紅、綠、藍再各乘一點）。 */
const BOUNCE = { stucco: 0.95, brick: 0.5, stone: 0.45, trim: 0.55, metal: 0.4, enamel: 0.5, matte: 0.5, letters: 0.6, leaves: 0.3 } as const;

function bounceLight(parts: Parts): void {
  for (const [kind, strength] of Object.entries(BOUNCE) as [keyof typeof BOUNCE, number][]) {
    for (const piece of parts[kind]) {
      const [positions, normals, colors] = [piece.getAttribute('position'), piece.getAttribute('normal'), piece.getAttribute('color')];
      for (let index = 0; index < positions.count; index += 1) {
        const light = positions.getZ(index) < -4 ? 0 : strength * Math.max(0, normals.getZ(index), -0.6 * normals.getY(index));
        colors.setXYZ(index, colors.getX(index) * (1 + light * 1.1), colors.getY(index) * (1 + light), colors.getZ(index) * (1 + light * 0.8));
      }
    }
  }
}

/** low 在手機上看：方塊上不到 5 吋寬的側面、頂面、底面只有一兩個像素，拿掉；正面都留著。 */
function dropThinFaces(pieces: readonly BufferGeometry[]): void {
  for (const piece of pieces) {
    const [index, positions, normals] = [piece.getIndex(), piece.getAttribute('position'), piece.getAttribute('normal')];
    const point = (attribute: typeof positions, at: number): Vector3 => new Vector3().fromBufferAttribute(attribute, at);
    // 方塊六個面各四個頂點，順序固定：第一、二個面背對背，第五個（頂點 16–19）是正面。
    if (index === null || positions.count !== 24 || point(normals, 0).dot(point(normals, 4)) > -0.99) {
      continue;
    }
    const edges = (first: number): number[] => [first + 1, first + 2].map((next) => point(positions, first).distanceTo(point(positions, next)));
    const faces = Array.from({ length: index.count / 6 }, (_, face) => Array.from({ length: 6 }, (_corner, corner) => index.getX(face * 6 + corner)));
    const front = (face: readonly number[]): boolean => Math.floor((face[0] ?? 0) / 4) === 4;
    // 桿子的「正面」是它的端面，不能只留那一片。
    if (faces.some(front) && Math.max(...edges(16)) > 0.4) {
      piece.setIndex(faces.filter((face) => front(face) || Math.min(...edges(Math.floor((face[0] ?? 0) / 4) * 4)) > 0.42).flat());
    }
  }
}

export function createMainSouth({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  pharmacy(parts, lampsLit, detail);
  records(parts, detail);
  bakery(parts, lampsLit, detail);
  florist(parts, lampsLit, detail);
  sunnyDiner(parts, lampsLit, detail);
  books(parts, lampsLit, detail);
  partyWalls(parts);
  roofs(parts, detail);
  bounceLight(parts);
  parts.inside.push(
    ...pharmacyInterior(detail),
    ...recordsInterior(detail),
    ...tallLoafInterior(detail),
    ...floristInterior(detail),
    ...griddleInterior(detail),
    ...ladderInterior(detail),
  );
  if (detail === 'low') {
    dropThinFaces([parts.stucco, parts.brick, parts.stone, parts.trim, parts.metal, parts.steel, parts.enamel, parts.matte, parts.inside].flat());
  }
  const street = assembleBuilding('mainSouth', parts, {
    detail,
    lampsLit,
    covers: COVERS,
    blocks: Object.values(SHOPS).map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: -DEPTH_FT, top })),
  });
  streetGlass(street, detail);
  return street;
}
