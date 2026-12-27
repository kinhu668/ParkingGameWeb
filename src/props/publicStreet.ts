// 3-1 停車場前面的街（docs/web-rollout-plan.md §10）：對面五棟、同一側的左右鄰居、旁邊的防火巷。用關卡的座標（英尺），y = 0 是人行道的頂面。
import type { Group } from 'three';
import { createRng } from '../core/rng';
import { assembleAlley, createAlleyParts, place } from './alleyKit';
import type { Shop } from './nightNorthKit';
import { alleyWalls } from './publicStreetAlley';
import { alleyThings } from './publicStreetAlleyThings';
import { cafe, CAFE_COVER } from './publicStreetCafe';
import { bounceLight, plate, shadeUnder, thinOut } from './publicStreetKit';
import { nearEastFront, nearWest, WEST_COVERS } from './publicStreetNear';
import { office, officeRoom, OFFICE_COVERS } from './publicStreetOffice';
import { pencils } from './publicStreetPencils';
import { cafeRoom, pencilsRoom } from './publicStreetRooms';
import { leftSock, sockRoom } from './publicStreetSock';
import { toysRoom } from './publicStreetToyRoom';
import { toys, TOY_COVERS } from './publicStreetToys';
import { streetGlass, type BuildingBlock, type BuildingOptions, type Cover } from './storefrontKit';

/** 對面：正面朝北，在 z = 146.7。這些盒子是鏡頭不能鑽進去的地方。 */
const FAR_FACE = 146.7;
const FAR_SIDE: readonly BuildingBlock[] = [
  { x0: 66, x1: 112, back: FAR_FACE, front: 196, top: 26 },
  { x0: 24, x1: 66, back: FAR_FACE, front: 196, top: 38 },
  { x0: -8, x1: 24, back: FAR_FACE, front: 196, top: 18 },
  { x0: -50, x1: -8, back: FAR_FACE, front: 196, top: 40 },
  { x0: -112, x1: -50, back: FAR_FACE, front: 196, top: 54 },
  // 咖啡館伸出來的圓牌：鏡頭繞到它後面，整台車就不見了。
  { x0: -8.3, x1: -4.7, back: 143.2, front: FAR_FACE, base: 11.2, top: 14.2 },
];
/** 停車場的左右鄰居：正面朝南，在 z = 90。東邊那棟隔著防火巷，後半段很低，早上的太陽才照得進停車的那半層。 */
const NEAR_FACE = 90;
const NEAR_SIDE: readonly BuildingBlock[] = [
  { x0: -118.9, x1: -61.1, back: 10, front: NEAR_FACE, top: 44 },
  { x0: 56, x1: 110, back: 45, front: NEAR_FACE, top: 38 },
  { x0: 56, x1: 110, back: -75, front: 45, top: 20 },
];
/** 對街的雨棚蓋住的範圍（從街上看的座標）。 */
const FAR_COVERS: readonly Cover[] = [CAFE_COVER, ...TOY_COVERS, ...OFFICE_COVERS];

export function createPublicStreet(options: BuildingOptions): Group {
  const parts = createAlleyParts();
  const shop = (side: Shop['parts'], seed: number): Shop => ({ parts: side, options, low: options.detail === 'low', rng: createRng(seed) });
  // 對街：每一棟在自己的本地座標做，一起轉 180° 擺過去。
  place(parts, Math.PI, 0, FAR_FACE, (side) => {
    cafe(shop(side, 0x3c01));
    pencils(shop(side, 0x3c03));
    toys(shop(side, 0x3c05));
    office(shop(side, 0x3c07));
    leftSock(shop(side, 0x3c09));
    // 櫥窗與門都退在牆的後面：人行道的水泥接著鋪進去。
    side.stone.push(plate([[-112, -2], [-112, 0], [112, 0], [112, -2]], -0.03, 0xa39b8b, 'up'));
    shadeUnder(side, FAR_COVERS);
    bounceLight(side);
    thinOut(shop(side, 0));
    cafeRoom(shop(side, 0x3c02));
    pencilsRoom(shop(side, 0x3c04));
    toysRoom(shop(side, 0x3c06));
    officeRoom(shop(side, 0x3c08));
    sockRoom(shop(side, 0x3c0a));
  });
  place(parts, 0, 0, NEAR_FACE, (side) => {
    nearWest(shop(side, 0x3c10));
    nearEastFront(shop(side, 0x3c11));
    shadeUnder(side, WEST_COVERS);
    thinOut(shop(side, 0));
  });
  alleyWalls(shop(parts, 0x3c12));
  alleyThings(shop(parts, 0x3c13));
  return streetGlass(assembleAlley('publicStreet', parts, { ...options, blocks: [...FAR_SIDE, ...NEAR_SIDE] }), options.detail);
}
