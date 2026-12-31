// 5-3 昭和商店街北側：「写真館 あかね」。灰綠色抹灰的看板建築，三條直的窗；櫥窗裡絨布前擺著裝框的人像（只有剪影），
// 往裡退的門口兩旁各一盞圓球燈，黑底金字的招牌。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { streaks } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { chunk } from './diningRoomKit';
import { glowing, type Rgb } from './interiorKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { chamber, emptyRoom, furnish, pendant, quad, sheet, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { billboardShell, showWindow, type Billboard } from './showaHouseKit';
import { crack, lathe, mortar, powerOf, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, paperStrip } from './showaSignKit';
import { woodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1] = [72.44, 98.44] as const;
const WALL = 0x8c9c8a;
const FRAME = 0x3b2c22;
const BODY: Billboard = { x: [X0, X1], depth: 32, top: 21.4, step: [80.4, 90.5, 21.4, 22.6], color: WALL, tin: 0x7a5546 };
const SHOW: Opening = [74.3, 84.2, 2.4, 7.3];
const PORCH: Opening = [85.8, 90.4, 0, 7.9];
const SMALL: Opening = [92, 96.8, 3, 7.3];
const TALL: readonly Opening[] = [[75.6, 79.2, 12.8, 18.4], [83.7, 87.3, 12.8, 18.4], [91.8, 95.4, 12.8, 18.4]];
/** 門口往裡退多深。 */
const PORCH_DEEP = 2.6;

const SIGN = board({
  text: '写真館あかね', ground: '#26262b', ink: '#e6c98a', font: 'mincho', wide: 0.56, from: 0.24, small: [['七五三・婚礼', 0.035, 0.17], ['証明写真', 0.84, 0.12]],
  line: '#b0925a', seed: 91,
});

/** 一張人像：棚裡的漸層背景，前面幾個人的剪影（頭與肩膀）；每一個是 [中心, 頭的大小, 頭頂多高]。 */
const portrait = (warm: string, people: readonly (readonly [x: number, size: number, top: number])[]): SignPainter => (pen, width, height) => {
  fillBox(pen, '#ece4d0', 0, 0, width, height);
  const back = pen.createRadialGradient(width * 0.5, height * 0.4, 0, width * 0.5, height * 0.5, height * 0.62);
  back.addColorStop(0, warm);
  back.addColorStop(1, '#4a3c30');
  pen.fillStyle = back;
  pen.fillRect(width * 0.09, height * 0.07, width * 0.82, height * 0.86);
  pen.save();
  pen.beginPath();
  pen.rect(width * 0.09, height * 0.07, width * 0.82, height * 0.86);
  pen.clip();
  pen.fillStyle = '#2a211b';
  for (const [x, size, top] of people) {
    const [cx, cy, r] = [width * x, height * (top + size), height * size];
    pen.beginPath();
    pen.ellipse(cx, cy, r * 0.76, r, 0, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.moveTo(cx - r * 0.3, cy + r * 0.6);
    pen.quadraticCurveTo(cx - r * 0.4, cy + r * 1.4, cx - r * 1.7, cy + r * 1.8);
    pen.lineTo(cx - r * 2, height);
    pen.lineTo(cx + r * 2, height);
    pen.lineTo(cx + r * 1.7, cy + r * 1.8);
    pen.quadraticCurveTo(cx + r * 0.4, cy + r * 1.4, cx + r * 0.3, cy + r * 0.6);
    pen.fill();
  }
  pen.restore();
};
const PORTRAITS = [
  { at: [76, 4.75], size: [1.5, 1.95], paint: portrait('#d8c39a', [[0.5, 0.13, 0.2]]) },
  { at: [79.3, 5], size: [2.6, 2.1], paint: portrait('#cdb78e', [[0.3, 0.1, 0.22], [0.52, 0.11, 0.16], [0.74, 0.09, 0.3], [0.42, 0.075, 0.46]]) },
  { at: [82.4, 4.75], size: [1.5, 1.95], paint: portrait('#dcc8a4', [[0.36, 0.11, 0.24], [0.64, 0.12, 0.17]]) },
] as const;

function display(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4071);
  const { solid } = room;
  const [x0, x1, y0] = SHOW;
  chamber(room, [x0, x1, y0 - 0.1, 7.6], [-2.8, -0.42], 0x6a5138, 0x6d2a2c, 0x4a3a2c);
  // 絨布一折一折垂著；前面三個畫架上的相框。
  const folds = spread(x0, x1, low ? 10 : 30);
  solid.push(polygons(folds.slice(1).map((right, index) => {
    const [left, z] = [folds[index] ?? x0, index % 2 === 0 ? -2.5 : -2.7];
    return [new Vector3(left, y0, z), new Vector3(right, y0, index % 2 === 0 ? -2.7 : -2.5), new Vector3(right, 7.5, index % 2 === 0 ? -2.7 : -2.5), new Vector3(left, 7.5, z)];
  }), folds.slice(1).map((_, index) => shade(0x7a2a2c, index % 2 === 0 ? 1.15 : 0.62))), chunk(x0, x1, y0 - 0.1, y0 + 0.5, -2.4, -1, 0x7b5a38));
  for (const { at: [x, y], size: [wide, tall], paint } of PORTRAITS) {
    const [a, b, c, d] = [x - wide / 2 - 0.16, x + wide / 2 + 0.16, y - tall / 2 - 0.16, y + tall / 2 + 0.16];
    solid.push(only(block(a, b, c, d, -1.7, -1.5, 0x8a6430), 'front', 'left', 'right', 'up'), sheet(a + 0.05, b - 0.05, c + 0.05, d - 0.05, -1.49, 0xb58c48));
    solid.push(...[a + 0.2, b - 0.28].map((leg) => sheet(leg, leg + 0.08, y0 + 0.5, c, -1.6, 0x4a3422)));
    faces.push({ size: [wide, tall], shape: flat([wide, tall], [x, y, -1.47]), paint, glow: 0.82, px: 56 });
  }
  furnish(parts, room, [76.4, 82].map((x) => ({ at: [x, 7.2, -1], light: [1.35, 0.98, 0.58], reach: 2.9 })));
}

/** 往裡退的門口：兩側的牆、磨石子的地、兩扇木框玻璃門，裡面看得到櫃台與幕布。 */
function porch(shop: ShowaShop): void {
  const { parts, low, options } = shop;
  // 比牆上的洞小一點：同一個平面會閃。
  const [x0, x1, top] = [PORCH[0] + 0.02, PORCH[1] - 0.02, PORCH[3] - 0.02];
  const deep = -PORCH_DEEP;
  const wallSide = shade(WALL, 0.9);
  parts.stucco.push(polygons([
    [new Vector3(x0, 0, 0), new Vector3(x0, 0, deep), new Vector3(x0, top, deep), new Vector3(x0, top, 0)],
    [new Vector3(x1, 0, deep), new Vector3(x1, 0, 0), new Vector3(x1, top, 0), new Vector3(x1, top, deep)],
    [new Vector3(x0, top, deep), new Vector3(x1, top, deep), new Vector3(x1, top, 0), new Vector3(x0, top, 0)],
  ], [wallSide, wallSide, shade(WALL, 1.05)]));
  parts.stone.push(only(block(x0, x1, 0, 0.3, deep, -0.12, 0x9a9486), 'front', 'up'));
  slidingDoors(shop, [x0, x1, 0.3, 7.2], deep + 0.1, { leaves: 2, kick: 1.9, grid: [2, 2], color: FRAME });
  parts.stucco.push(panel(x0, x1, 7.2, top, deep + 0.02, wallSide));
  // 門廊天花板上的一盞乳白玻璃燈。
  parts.inside.push(glowing(
    lathe(low, [[0.42, 0], [0.38, -0.14], [0.22, -0.26], [0.02, -0.3]], (x0 + x1) / 2, top - 0.02, -1.3, 0, 14),
    dim([1.9, 1.4, 0.8], options.lampsLit ? 1 : 0.3),
  ));
  const room = emptyRoom(options, 4072);
  chamber(room, [x0 - 1.5, x1 + 1.5, 0.3, 8.6], [-10, deep - 0.2], 0x6a4a38, 0xb9a684, 0x7a6448);
  room.solid.push(
    chunk(x0 - 1, x0 + 1.6, 0.3, 3.5, -7.4, -6, 0x6a4630), sheet(x0 + 2, x1 + 0.8, 0.4, 7.6, -9.8, 0x7d8f94),
    sheet(x0 + 0.1, x0 + 1.3, 4.6, 6.2, -9.85, 0x5a4430), sheet(x0 + 0.22, x0 + 1.18, 4.72, 6.08, -9.8, 0xd8cba8),
  );
  // 蛇腹的老相機架在三腳架上。
  const cx = x1 - 1.3;
  room.solid.push(
    chunk(cx - 0.42, cx + 0.42, 4.2, 5.1, -7.2, -6.4, 0x5a3420),
    lathe(low, [[0.2, 0], [0.24, 0.1], [0.24, 0.3]], 0, 0, 0, 0xb08a42, 12).rotateX(Math.PI / 2).translate(cx, 4.65, -6.4),
    ...[-0.55, 0, 0.55].map((dx) => sheet(cx + dx - 0.04, cx + dx + 0.04, 0.4, 4.2, -6.8, 0x5a3420)),
  );
  pendant(room, (x0 + x1) / 2, 7.1, -5.4, 0.62, 8.6, 0xd8cba8, [2.6, 1.85, 1]);
  furnish(parts, room, [{ at: [(x0 + x1) / 2, 6.9, -5], light: [1.35, 0.95, 0.52], reach: 4.6 }]);
}

function build(shop: ShowaShop): void {
  const { parts, faces, low, rng, options } = shop;
  mortar(shop, [X0, X1, 0, BODY.top], 0, WALL, [SHOW, PORCH, SMALL, ...TALL], 0.42);
  const ends = low ? [] : (['left', 'right'] as const);
  const relief = (x0: number, x1: number, y0: number, y1: number, out: number, tone = 1.04): void => {
    parts.stucco.push(only(block(x0, x1, y0, y1, 0, out, shade(WALL, tone)), 'front', 'up', 'down', ...ends));
  };
  // 壁柱、窗上的眉線、女兒牆底的線腳。
  for (const x of [X0, 81, 89.7, X1 - 0.8]) {
    relief(x, x + 0.8, 11.6, 20, 0.13, 0.98);
  }
  relief(X0, X1, 11.35, 11.6, 0.2);
  relief(X0, X1, 20, 20.35, 0.26);
  for (const hole of TALL) {
    relief(hole[0] - 0.25, hole[1] + 0.25, 18.5, 18.75, 0.18);
    relief(hole[0] - 0.2, hole[1] + 0.2, 12.5, 12.74, 0.18, 0.95);
  }
  for (const [index, hole] of TALL.entries()) {
    woodWindow(shop, -0.12, { hole, life: index === 1 ? 'dark' : 'curtain', leaves: 2, rows: 4, color: FRAME, bright: index === 0 ? 0.6 : 0.85 });
  }
  crack(shop, [75.4, 12.6], -112, 1.6, 0);
  crack(shop, [91.4, 8.1], 58, 2.2, 0);
  parts.stains.push(streaks(options.detail)(85.4, 25, 19.9, low ? 10 : 24, 3.4, 0, 92), streaks(options.detail)(85.4, 24, 11.3, low ? 5 : 12, 1.2, 0, 93));

  // 墨綠的瓷磚貼到窗台；櫥窗、小窗。
  const tile = (x0: number, x1: number, y1: number): void => {
    parts.enamel.push(tiled([x0, x1], [0.2, y1], 0.04, low ? 1.2 : 0.49, 0x59615a, () => shade(0x3f5a4e, 0.82 + 0.36 * rng())));
  };
  tile(X0 + 0.02, PORCH[0], 2.18);
  tile(PORCH[1], X1 - 0.02, 2.18);
  parts.stone.push(
    only(block(X0, PORCH[0], 0, 0.2, -0.3, 0.04, 0x86837a), 'front', 'up'),
    only(block(PORCH[1], X1, 0, 0.2, -0.3, 0.04, 0x86837a), 'front', 'up'),
    only(block(SHOW[0] - 0.2, SHOW[1] + 0.2, 2.18, 2.4, -0.42, 0.05, 0xa7a498), 'front', 'up', 'left', 'right'),
  );
  showWindow(shop, SHOW, 3, FRAME);
  display(shop);
  showWindow(shop, SMALL, 2, FRAME);
  const glow: Rgb = [0.92, 0.66, 0.36];
  parts.inside.push(glowing(polygons([quad(SMALL[0], SMALL[1], SMALL[2], SMALL[3], -0.4)], 0), dim(glow, 0.8 * powerOf(shop))));
  parts.wood.push(...spread(SMALL[0], SMALL[1], low ? 4 : 10).slice(1, -1).map((x) => timber(
    [x - 0.05, x + 0.05], [SMALL[2] + 0.16, SMALL[3] - 0.14], [-0.4, -0.36], 0x7a5a3a, rng, 'front',
  )));
  for (const [x, words] of [[91.3, '七五三'], [97.5, '記念写真']] as const) {
    const size = [0.72, 2.5] as const;
    faces.push({ size, shape: flat(size, [x, 5.2, 0.035]), paint: paperStrip(words, '#e6c98a', '#2c3a34'), px: 60 });
  }
  porch(shop);
  // 門口上面的水泥小簷，兩旁的圓球燈。
  parts.stone.push(only(block(PORCH[0] - 0.5, PORCH[1] + 0.5, 7.95, 8.25, 0, 2, 0xa8a598), 'front', 'left', 'right', 'up', 'down'));
  for (const x of [85.2, 91]) {
    const ball = [[0.06, -0.36], [0.24, -0.28], [0.35, -0.1], [0.36, 0.05], [0.26, 0.26], [0.1, 0.36]] as const;
    parts.inside.push(glowing(lathe(low, low ? ball.filter((_, index) => index % 2 === 0) : ball, x, 7.05, 0.62, 0, 14), dim([2.3, 1.75, 1.05], options.lampsLit ? 1 : 0.3)));
    parts.metal.push(
      lathe(low, [[0.15, 0], [0.15, 0.08], [0.06, 0.16]], x, 7.4, 0.62, 0x3a342d, 10),
      pipe(low ? [[x, 7.7, 0], [x, 7.5, 0.62]] : [[x, 7.5, 0], [x, 7.72, 0.2], [x, 7.74, 0.45], [x, 7.54, 0.62]], 0.04, 0x3a342d, low ? 3 : 5, 'open'),
    );
  }
  signBoard(shop, [X0 + 0.7, X1 - 0.7, 8.65, 11.15], 0.4, SIGN, 0x4a3a28, { px: 56 });
  billboardShell(shop, BODY);
}

const WARM = 0xffc689;
const MASS: BuildingBlock = { x0: X0, x1: X1, front: 0, back: -BODY.depth, top: BODY.top };
export const PHOTO: ShowaHouse = {
  build,
  blocks: [MASS],
  // 門口退進去的地方，光照得到。
  solids: [
    { ...MASS, x1: PORCH[0] }, { ...MASS, x0: PORCH[1] }, { ...MASS, x0: PORCH[0], x1: PORCH[1], front: -PORCH_DEEP },
    { ...MASS, x0: PORCH[0], x1: PORCH[1], base: PORCH[3] },
  ],
  lights: [
    { at: [79.2, 5, 0.4], facing: 180, size: [9.4, 4.4], color: WARM, strength: 0.9 },
    { at: [88.1, 4.4, 0.4 - PORCH_DEEP], facing: 180, size: [4, 5.4], color: WARM, strength: 0.6 },
    { at: [94.4, 5.2, 0.4], facing: 180, size: [4.6, 4], color: WARM, strength: 0.4 },
    ...[85.2, 91].map((x): LightPanel => ({ at: [x, 7.05, 0.62], facing: 'all', size: [0.7, 0.7], color: 0xffd09a, strength: 0.5 })),
    { at: [93.6, 15.6, 0.4], facing: 180, size: [3.4, 5], color: 0xffb468, strength: 0.35 },
    { at: [77.4, 15.6, 0.4], facing: 180, size: [3.4, 5], color: 0xffb468, strength: 0.25 },
  ],
};
