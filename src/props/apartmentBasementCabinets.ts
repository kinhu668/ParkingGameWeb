// 3-3 車頭上方的儲物櫃，一戶一個：房東一次釘好的夾板箱子，鎖在牆上的角鐵架上；三十年下來有的漆過、有的門鬆了、有的少一扇。
// 每一個都照「牆面是 z = 0、朝 +Z」做好，再轉到定位；車格中心的 z 就是牆面上的 x（西牆要變號）。
import type { BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { createAlleyParts, EAST, indoors, place, WEST, type AlleyParts } from './alleyKit';
import { timber } from './backyardHouses';
import { SIDES, smudge } from './cityGarageKit';
import { bicycle, carton, tote } from './garageThings';
import { bar, block, only, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const TOP = 7.6;
const PLYWOOD = 0xa08a6c;
const STEEL = 0x7b7e7e;

/** 關著；上面的鉸鏈撐著、歪了；拆掉不見了。 */
type Door = 'shut' | 'loose' | 'gone';

interface Cabinet {
  /** 1 是東牆，−1 是西牆。 */
  readonly side: 1 | -1;
  readonly z: number;
  readonly unit: string;
  readonly half: number;
  readonly bottom: number;
  readonly deep: number;
  /** 夾板的原色，或住戶自己漆的（漆過就看不到木紋）；號碼的墨色。 */
  readonly color: number;
  readonly painted: boolean;
  readonly ink: number;
  readonly doors: readonly [left: Door, right: Door];
  /** 倒車入庫時跟車鏡頭會退進這幾個櫃子裡：只畫朝外的正面，從裡面看出去才是空的。 */
  readonly hollow: boolean;
}

const BOX = { half: 3.9, bottom: 4.6, deep: 3.5, color: PLYWOOD, painted: false, ink: 0x2a251e, doors: ['shut', 'shut'], hollow: false } as const;
/** 休旅車車尾朝牆停，比櫃子還高：後面只放得下一個淺的。 */
const SHALLOW = { ...BOX, deep: 1.25, color: 0x8d9290, painted: true } as const;
/** 1B、1C 旁邊是目標車位與迴車的空地，車尾會掃過來：住戶自己的小櫃子，釘在車格的南半邊（z = −12.5 以南）。 */
const CABINETS: readonly Cabinet[] = [
  { ...BOX, side: 1, z: -10.15, half: 2.25, unit: '1B', color: 0xc7c2b2, painted: true, hollow: true },
  { ...SHALLOW, side: 1, z: -3.25, unit: '2A', hollow: true },
  { ...BOX, side: 1, z: 7.25, unit: '3A', color: 0x9a8467 },
  { ...BOX, side: 1, z: 15.75, unit: '3B', color: 0x55786c, painted: true, ink: 0xdedacb, doors: ['shut', 'loose'] },
  { ...BOX, side: 1, z: 26.25, unit: '4A' },
  { ...BOX, side: 1, z: 34.75, unit: '4B', color: 0xab9678 },
  { ...BOX, side: 1, z: 45.25, unit: '5A', color: 0x8e785c },
  { ...BOX, side: -1, z: -10.35, half: 2, deep: 2.6, unit: '1C', color: 0x9c8769 },
  { ...BOX, side: -1, z: 7.25, unit: '2D', doors: ['gone', 'shut'] },
  { ...BOX, side: -1, z: 15.75, unit: '3C', color: 0xbdb7a6, painted: true },
  { ...BOX, side: -1, z: 26.25, unit: '4C', color: 0x93805f },
  { ...BOX, side: -1, z: 34.75, unit: '4D', color: 0x65503f, ink: 0xd8d0ba },
  { ...SHALLOW, side: -1, z: 45.25, unit: '5C' },
];
/** 2C 沒有櫃子，牆上掛著腳踏車。 */
const BICYCLE_Z = -3.25;
/**
 * 目標車位的：掛高一點，玩家的車（4.6 ft）倒得進去；用鐵條吊在樓板上，牆上沒有伸出來的架子。
 * 倒車入庫時跟車鏡頭貼著這面牆滑過去：櫃子要淺，不然它的側板會擋掉右半個畫面；
 * 鏡頭最低 4.97 ft，底不能跟它一樣高，不然畫面上會橫著一條線。
 */
const OVER_TARGET: Cabinet = { ...SHALLOW, side: 1, z: -22.3, unit: '1A', half: 3.7, bottom: 4.9, color: 0xb9b3a2, hollow: true };

/** 擋光的盒子：與畫出來的一樣大。 */
export const CABINET_SOLIDS: readonly BuildingBlock[] = [...CABINETS, OVER_TARGET].map(({ side, z, half, bottom, deep }) => ({
  x0: side > 0 ? 27 - deep : -27,
  x1: side > 0 ? 27 : deep - 27,
  back: z - half,
  front: z + half,
  base: bottom,
  top: TOP,
}));

/** 少一扇門的那一半：看得到裡面的層板與堆著的箱子。 */
function contents(own: AlleyParts, [x0, x1]: readonly [number, number], bottom: number, deep: number, color: number, rng: Rng, low: boolean): void {
  const [dark, back, shelf] = [shade(color, 0.5), 0.1, (bottom + TOP) / 2 + 0.1];
  own.wood.push(
    timber([x0, x1], [bottom, TOP], [0, back], dark, rng, 'front'),
    timber([x0 - 0.06, x0], [bottom, TOP], [back, deep], dark, rng, 'right'),
    timber([x1, x1 + 0.06], [bottom, TOP], [back, deep], dark, rng, 'left'),
    timber([x0, x1], [bottom, bottom + 0.05], [back, deep], dark, rng, 'up', 'front'),
    timber([x0, x1], [TOP - 0.05, TOP], [back, deep], dark, rng, 'down', 'front'),
    timber([x0, x1], [shelf, shelf + 0.06], [back, deep - 0.5], shade(color, 0.8), rng, 'up', 'front', 'down'),
  );
  const [floor, upper] = [bottom + 0.05, shelf + 0.06];
  carton(own, [x0 + 0.15, x0 + 1.5], floor, 1.15, [1.2, deep - 0.35], 0x8f6b41, rng);
  carton(own, [x0 + 0.3, x0 + 1.35], upper, 0.8, [1.4, deep - 0.75], 0xa27c4e, rng);
  if (!low) {
    tote(own, [x0 + 1.75, x1 - 0.2], floor, 1.05, [0.8, deep - 0.45], 0x3d5a78, 0x2b3f54);
    carton(own, [x0 + 1.7, x1 - 0.4], upper, 0.62, [1.1, deep - 0.8], 0x94703f, rng);
  }
}

/** 一扇門：夾板，四周釘一圈木條，外側兩片長鉸鏈。 */
function door(own: AlleyParts, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number, { color, painted, hollow }: Cabinet, hinge: 1 | -1, state: Door, rng: Rng, low: boolean): void {
  const [face, rail, edge] = [z + 0.05, 0.27, hinge > 0 ? x1 : x0];
  const stick = low || hollow ? (['front'] as const) : SIDES;
  const trim = shade(color, 0.93);
  const boards = [
    timber([x0, x1], [y0, y1], [z, face], color, rng, ...stick),
    timber([x0, x0 + rail], [y0, y1], [face, face + 0.05], trim, rng, ...stick),
    timber([x1 - rail, x1], [y0, y1], [face, face + 0.05], trim, rng, ...stick),
    timber([x0 + rail, x1 - rail], [y0, y0 + rail], [face, face + 0.05], trim, rng, ...stick),
    timber([x0 + rail, x1 - rail], [y1 - rail, y1], [face, face + 0.05], trim, rng, ...stick),
  ];
  // 下面那片鉸鏈的螺絲掉了：整扇門繞著上面那一片往下垂，靠裡的一角掉到另一扇門的前面。
  const hang = (piece: BufferGeometry): BufferGeometry => (state === 'loose' ? piece.translate(-edge, 0.4 - y1, 0.06).rotateZ(hinge * 0.055).translate(edge, y1 - 0.4, 0) : piece);
  own[painted ? 'trim' : 'wood'].push(...boards.map(hang));
  if (!low) {
    own.rust.push(...[y0 + 0.4, y1 - 0.4].map((y) => hang(only(block(Math.min(edge, edge - hinge * 0.75), Math.max(edge, edge - hinge * 0.75), y - 0.05, y + 0.05, face + 0.05, face + 0.07, STEEL), ...stick))));
  }
}

/** 一個櫃子；x 是牆面上的中心。 */
function cabinet(own: AlleyParts, x: number, box: Cabinet, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const { half, bottom, deep, color, painted, ink, doors, unit, hollow } = box;
  const outer = hollow ? (['front'] as const) : SIDES;
  const rng = createRng(Math.round(box.z * 100) + 9000 * (box.side + 2));
  const [x0, x1, face] = [x - half, x + half, deep + 0.1];
  own[painted ? 'trim' : 'wood'].push(timber([x0, x1], [bottom, TOP], [0, deep], shade(color, 0.92), rng, 'left', 'right'));
  own.wood.push(timber([x0, x1], [bottom, TOP], [0, deep], shade(PLYWOOD, 0.8), rng, 'down'));
  // 頂上三十年的灰：從上面看不能比車還亮。
  own.matte.push(only(block(x0, x1, bottom, TOP, 0, deep, 0x35312a), 'up'));
  doors.forEach((state, index) => {
    const [a, b] = index === 0 ? [x0, x] : [x, x1];
    if (state === 'gone') {
      contents(own, [a + 0.06, b - 0.06], bottom, deep, color, rng, low);
      return;
    }
    own.matte.push(panel(a, b, bottom, TOP, deep, 0x17130e));
    door(own, [a + 0.035, b - 0.02], [bottom + 0.04, TOP - 0.04], deep + 0.005, box, index === 0 ? -1 : 1, state, rng, low);
  });
  // 噴漆的門牌，噴在關著的那一扇上。
  const plate = doors[0] === 'shut' ? x - half / 2 : x + half / 2;
  own.trim.push(lettering(unit, { x: plate, y: (bottom + TOP) / 2 + 0.16, z: deep + 0.075, height: 0.52, depth: 0, color: ink, tracking: 0.24 }, detail));
  if (doors.every((state) => state === 'shut')) {
    const y = (bottom + TOP) / 2 - 0.1;
    const lock = rng() < 0.5 ? 0xa98a4a : 0x9da2a4;
    own.rust.push(only(block(x - 0.34, x + 0.13, y - 0.06, y + 0.06, face, face + 0.025, 0x9a9d9c), ...outer), only(block(x - 0.02, x + 0.16, y - 0.3, y - 0.1, face + 0.02, face + 0.09, lock), ...outer));
    if (!low && !hollow) {
      own.rust.push(pipe([[x + 0.02, y - 0.1, face + 0.06], [x + 0.03, y + 0.02, face + 0.06], [x + 0.11, y + 0.02, face + 0.06], [x + 0.12, y - 0.1, face + 0.06]], 0.013, 0xb9bcbc, 4));
      own.stains.push(smudge([x, y - 0.05, face + 0.03], [0.75, 0, 0], [0, 0.5, 0], 0.32));
    }
  }
}

/** 櫃子底下的兩個角鐵架：在兩邊的角落，車頭從中間進去。 */
function brackets(own: AlleyParts, x: number, { half, bottom, deep }: Cabinet, low: boolean): void {
  for (const at of [x - half + 0.35, x + half - 0.35]) {
    own.rust.push(only(bar([at, bottom - 0.45 * deep, 0.05], [at, bottom - 0.05, 0.82 * deep], 0.08, STEEL), 'left', 'right', 'up', 'down'));
    if (!low) {
      own.rust.push(
        only(block(at - 0.07, at + 0.07, bottom - 0.5 * deep, bottom, 0, 0.03, STEEL), 'front', 'left', 'right', 'down'),
        only(block(at - 0.07, at + 0.07, bottom - 0.05, bottom, 0.03, 0.9 * deep, STEEL), 'front', 'left', 'right', 'down'),
      );
    }
  }
}

export function storageCabinets(parts: AlleyParts, options: BuildingOptions): void {
  for (const box of CABINETS) {
    place(parts, box.side > 0 ? WEST : EAST, box.side * 27, 0, (wall) => {
      cabinet(wall, box.side * box.z, box, options);
      brackets(wall, box.side * box.z, box, options.detail === 'low');
      wall.wood.forEach(indoors);
    });
  }
  place(parts, EAST, -27, 0, (wall) => {
    bicycle(wall, -BICYCLE_Z, 5.5, 0.4, 0x2f6d8a, options.detail);
  });
}

/** 目標車位上方的那一個跟著天花板：鏡頭從上面看車的時候，不能蓋住車尾。 */
export function cabinetOverTarget(roof: Parts, options: BuildingOptions): void {
  const { z, half, deep } = OVER_TARGET;
  const own = createAlleyParts();
  place(own, WEST, 27, 0, (wall) => {
    cabinet(wall, z, OVER_TARGET, options);
    for (const x of [z - half + 0.3, z + half - 0.3]) {
      wall.rust.push(only(block(x - 0.07, x + 0.07, TOP, 8, deep - 0.4, deep - 0.26, STEEL), 'front', 'back', 'left', 'right'));
    }
  });
  roof.trim.push(...own.wood, ...own.trim, ...own.matte);
  roof.metal.push(...own.rust);
}
