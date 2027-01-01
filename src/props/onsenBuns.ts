// 5-5 溫泉街：「温泉まんじゅう」。起點後面、第一眼最靠近的那一間：整片寬的深色木招牌，左邊臨街的窗台上疊著正在蒸的蒸籠，
// 中間掛暗紅的饅頭暖簾，右邊一層一層五顏六色的禮盒。單位是英尺；正面朝 +Z，x 往右（北）。
import { timber } from './backyardHouses';
import { chunk, counter } from './diningRoomKit';
import { glowing } from './interiorKit';
import { flat } from './japanSigns';
import { sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only } from './partShapes';
import type { Spot } from './plazaStores';
import { CREAM, DARK, flank, gableFace, ledge, massOf, overhang, shell, storey, type Body } from './onsenKit';
import { parcelStack, shelved, shopRoom, standing } from './onsenRooms';
import { andon, carved, eaveLamp, paperLamp, snowySign, wallGlow } from './onsenSigns';
import { groundFrame, showWindow } from './showaHouseKit';
import { clapboards, lathe, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { hung, norenPaint, paperStrip, priceTag } from './showaSignKit';
import type { Opening } from './storefrontKit';

const [X0, X1] = [-110.7, -88.5] as const;
const BODY: Body = { x: [X0, X1], depth: 26, eave: 18.6, rise: 6, gabled: true, out: 2.7, snow: 1.5 };
/** 蒸籠的窗口、門口、禮盒的櫥窗。 */
const STEAM: Opening = [-110.26, -103.2, 2.9, 7.3];
const DOOR: Spot = [-102.76, -96.6];
const GIFTS: Opening = [-96.16, -88.94, 1.9, 7.3];
const HEAD = 7.3;

const SIGN = carved({ text: '温泉まんじゅう', ground: '#2a180d', ink: '#f7e3b0', wide: 0.8, from: 0.1, lamps: 3, line: '#a8864a', seed: 531 });
// 左右兩幅空著，字才不會被布縫切開。
const NOREN = norenPaint('　饅頭　', '#8c1f1c', '#fff8ea', 4);
const LAMP = paperLamp('ふかしたて', { mark: 'ゆ' });

/** 一疊木頭的方蒸籠：一格一格，最上面蓋著竹編的蓋子，前面露出一排饅頭。 */
function steamers({ solid, low }: Room, x: number, z: number, tiers: number): void {
  for (let tier = 0; tier < tiers; tier += 1) {
    const y = 3.06 + tier * 0.52;
    solid.push(chunk(x - 1.05, x + 1.05, y, y + 0.46, z - 1, z + 1, tier % 2 === 0 ? 0xb99360 : 0xa9814e), sheet(x - 1.05, x + 1.05, y + 0.18, y + 0.24, z + 1.01, 0x6a4a2a));
  }
  const top = 3.06 + tiers * 0.52;
  solid.push(chunk(x - 1.12, x + 1.12, top, top + 0.12, z - 1.08, z + 1.08, 0xc2a26c), lathe(low, [[0.14, 0], [0.18, 0.12], [0.02, 0.14]], x, top + 0.12, z, 0x6a4a2a, 8));
}

/** 一盤一盤的饅頭：褐色、白的、艾草綠。 */
function buns({ solid, low }: Room, [x0, x1]: Spot, y: number, z: number, tone: number): void {
  solid.push(chunk(x0, x1, y, y + 0.1, z - 0.55, z + 0.3, 0x5e3a22));
  for (const dz of low ? [0] : [-0.24, 0.12]) {
    for (const x of spread(x0 + 0.24, x1 - 0.24, Math.max(2, Math.round((x1 - x0) / (low ? 0.8 : 0.42))))) {
      solid.push(shelved(low, [[0.2, 0], [0.19, 0.12], [0.1, 0.2], [0.02, 0.21]], x, y + 0.1, z + dz, tone, 8));
    }
  }
}

function kitchen(shop: ShowaShop): void {
  const { faces, low } = shop;
  shopRoom(shop, {
    span: [STEAM[0], DOOR[1] + 0.2], deep: [-10.5, -0.3], high: 8.9, floor: 0x6a6052, walls: 0xb59c74, wood: 0x4c3524,
    dado: 2.9, lamps: [[-108, -2], [-105, -2.4], [-99.6, -4.6], [-105, -7]], hang: 6.75, shell: 0xd9d2be, seed: 5401,
  }, (room) => {
    const { solid } = room;
    // 臨街的窗台：兩疊蒸籠、一盤一盤剛蒸好的。
    solid.push(chunk(STEAM[0], STEAM[1], 2.75, 2.92, -3.2, -0.32, 0x8a6c48), chunk(STEAM[0], STEAM[1], 0.1, 2.75, -3.1, -3, 0x5a4330));
    steamers(room, -108.9, -1.7, 5);
    steamers(room, -106.6, -1.75, 3);
    buns(room, [-105.3, -103.4], 2.92, -0.95, 0x8a5a34);
    buns(room, [-105.3, -103.4], 2.92, -2.1, 0xd9cdb0);
    standing(room, -104.6, -4.5, 0.15, { top: 0xe6e0d2, trousers: 0x3a3f4a, skin: 0xdcaa80, hair: 0xe9e5da, tall: 0.96, nod: 0.18, hands: [[-0.5, 3.4, 1], [0.4, 3.4, 1.05]] });
    counter(room, [-102.4, -97.2], [-8, -6.7], 3.3, 0x55402e, 0x8a7050);
    buns(room, [-101.8, -100], 3.3, -7.2, 0x8a5a34);
    buns(room, [-99.6, -97.8], 3.3, -7.2, 0x7a8a52);
    for (const [index, words] of ['茶まんじゅう 八十円', 'よもぎ 九十円', '白あん 八十円', '十個入 八百円'].slice(0, low ? 2 : 4).entries()) {
      const size = [0.6, 2.3] as const;
      faces.push({ size, shape: flat(size, [-101.6 + index * 1.2, 6.2, -10.36]), paint: paperStrip(words, index === 3 ? '#a8281c' : '#1d1a17'), glow: 0.82, px: 40 });
    }
  });
}

/** 禮盒的櫥窗：四層架子，藍、黃、綠、紅的包裝紙。 */
function gifts(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const [x0, x1, y0, y1] = GIFTS;
  shopRoom(shop, {
    span: [x0, x1], deep: [-4.2, -0.32], high: 8.6, floor: 0x6a5038, walls: 0xc6b18a, wood: 0x5a4030, dado: 2,
    lamps: [[-94.6, -1.2], [-92.5, -1.2], [-90.4, -1.2]], hang: 6.9, shell: 0xd9d2be, light: [1.3, 1.02, 0.68], reach: 3.6, seed: 5402,
  }, (room) => {
    for (const [row, y] of [2.1, 3.35, 4.6, 5.8].entries()) {
      const front = -0.75 - 0.42 * row;
      room.solid.push(chunk(x0, x1, row === 0 ? 0.1 : y - 0.09, y, -4.1, front, 0x5a3f2a));
      for (const [index, x] of spread(x0 + 0.1, x1 - 0.1, low ? 2 : 4).slice(0, -1).entries()) {
        const wide = (x1 - x0 - 0.2) / (low ? 2 : 4);
        parcelStack(shop, room, [x + 0.05, x + wide - 0.09], [y, y + 0.54 + 0.27 * ((index + 2 * row) % 2)], [front - 0.95, front - 0.08], row * 3 + index);
      }
      const tag = [0.86, 0.36] as const;
      // 一片玻璃後面一張；最底下一排提高，才不會被窗台遮住。
      for (const x of low ? [-92.55] : [-94.96, -92.55, -90.14]) {
        faces.push({ size: tag, shape: flat(tag, [x, row === 0 ? y + 0.04 : y - 0.2, front + 0.02]), paint: priceTag(['十個入', '二十個入', '詰め合せ', '黒糖'][row] ?? '', ['八百円', '千六百円', '千二百円', '九百円'][row] ?? ''), glow: 0.82, px: 56 });
      }
    }
    room.lights.push(glowing(sheet(x0, x1, y1 + 0.02, y1 + 0.1, -0.5, 0), [1.6 * room.power, 1.2 * room.power, 0.7 * room.power]));
  });
  showWindow(shop, GIFTS, 3, DARK);
  clapboards(shop, [x0, x1, 0.4, y0], -0.03, { color: 0x503926, battens: 0 });
  parts.stone.push(only(block(x0, x1, 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
}

function build(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  kitchen(shop);
  gifts(shop);
  groundFrame(shop, [[X0, STEAM[0]], [STEAM[1], DOOR[0]], [DOOR[1], GIFTS[0]], [GIFTS[1], X1]], HEAD, DARK);
  // 蒸籠的窗口沒有玻璃：窗板往上掀起來收在裡面。
  clapboards(shop, [STEAM[0], STEAM[1], 0.4, STEAM[2] - 0.12], -0.03, { color: 0x503926, battens: 0 });
  parts.stone.push(only(block(STEAM[0], STEAM[1], 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
  parts.wood.push(timber([STEAM[0], STEAM[1]], [STEAM[2] - 0.14, STEAM[2] + 0.04], [-0.6, 0.045], 0x7a5c3e, rng, 'front', 'up'));
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.14, 7.05], -0.2, { leaves: 4, kick: 1.6, grid: [2, 3], color: 0x5a3d29, slid: { 1: -1.45, 2: 1.45 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.14, -0.9, 0.02, 0x86817a), 'front', 'up'));
  const cloth = [5.8, 2.2] as const;
  faces.push({ size: cloth, shape: hung(cloth, [(DOOR[0] + DOOR[1]) / 2, 6.02, 0.03], 5, 0.16, low), paint: NOREN, cloth: true, px: 60 });
  parts.wood.push(only(bar([DOOR[0], 7.1, -0.03], [DOOR[1], 7.1, -0.03], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));

  clapboards(shop, [X0, X1, HEAD + 0.45, 12.2], -0.06, { color: 0x4a3424, battens: 0 });
  snowySign(shop, [X0 + 0.3, X1 - 0.3, 7.82, 10.6], 0, { paint: SIGN, edge: 0x5a3a22, glow: 0.95, px: 28, lamps: [-106.9, -99.6, -92.3], shell: 0x2f3a36, thick: 0.05 });
  ledge(shop, [X0 - 0.1, X1 + 0.1], 12.35, 1.5, 0.6);
  storey(shop, BODY, {
    clad: 'plaster', color: CREAM, span: [12.3, 18.7], posts: [-99.6],
    bands: [{ hole: [X0 + 1.2, -100.6, 13.7, 17.4], rooms: 'wwp' }, { hole: [-98.6, X1 - 1.2, 13.7, 17.4], rooms: 'ddp' }],
    rail: { span: [X0 + 0.5, X1 - 0.5], high: [13, 15], out: 1.3, kind: 'bars' },
  });
  gableFace(shop, BODY, 18.6, { clad: 'plaster', color: CREAM });
  for (const x of [-107.6, -99.6, -91.6]) {
    eaveLamp(shop, [x, 17.85, 1.1], 'wall', 0xdad4c4);
  }
  andon(shop, [X1 - 1, 13.3, 2.2], { wide: 1.3, tall: 3.3, paint: LAMP, edge: 0x35251a });
  for (const side of [-1, 1] as const) {
    flank(shop, BODY, { side, from: 8, clad: 'plaster', color: 0xa89c84 });
  }
  shell(shop, BODY, 0x8a7f6c);
}

const WARM = 0xffdcae;
export const BUNS: ShowaHouse = {
  build,
  blocks: [massOf(BODY), overhang(BODY, 2.9)],
  solids: [massOf(BODY)],
  lights: [
    { at: [-106.7, 5.2, 0.4], facing: 180, size: [7, 4.2], color: WARM, strength: 0.45 },
    { at: [-99.7, 3.6, 0.4], facing: 180, size: [6, 5], color: WARM, strength: 0.35 },
    { at: [-92.5, 4.8, 0.4], facing: 180, size: [7, 5], color: WARM, strength: 0.45 },
    { at: [-99.6, 10.8, 1.4], facing: 'down', size: [18, 1], color: 0xffc98a, strength: 0.55, focus: 3 },
    { at: [X1 - 1, 14.9, 2.2], facing: 'all', size: [1.2, 3.2], color: 0xffd9a4, strength: 0.2 },
    { at: [-99.6, 15.6, 1.2], facing: 180, size: [19, 3.6], color: 0xffc48a, strength: 0.35 },
    wallGlow(BODY.x, 17.8, 1.2, 1.3),
  ],
};
