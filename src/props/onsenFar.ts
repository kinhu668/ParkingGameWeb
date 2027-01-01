// 5-5 溫泉街兩頭比較遠的九間：起點後面的らーめん與地酒，徒步街上的地酒、下駄と浴衣、らーめん、食事処、旅館、和菓子、喫茶。
// 都是 farHouse 一組參數；看得到店裡的兩間（地酒、下駄と浴衣）自己擺一樓。遠的窗格與雪做得粗，隔著 90 ft 看不出來。
// 單位是英尺；正面朝 +Z，x 往右（北）。
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { timber } from './backyardHouses';
import { chunk } from './diningRoomKit';
import { shrub } from './foliage';
import type { Rgb } from './interiorKit';
import { lanternPaint } from './japanKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { sheet, spread } from './nightSouthKit';
import { bar, block, only, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { CREAM, DARK, flank, gableFace, massOf, OCHRE, overhang, shell, snowPent, storey, type Body, type Cladding, type Storey } from './onsenKit';
import { bottles, shelved, shopRoom, type Bottle } from './onsenRooms';
import { andon, carved, eaveLamp, paperLamp, paperLantern, snowySign, type Carved } from './onsenSigns';
import { doorRow, groundFrame, showWindow } from './showaHouseKit';
import { clapboards, lathe, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, hung, norenPaint } from './showaSignKit';
import type { Opening } from './storefrontKit';
import { pipe } from './tubes';

interface FarPlan {
  readonly body: Body;
  readonly walls: Cladding;
  /** 一樓：自己擺，或給幾間霧玻璃的拉門。 */
  readonly front: ((shop: ShowaShop) => void) | number;
  readonly light?: Rgb;
  readonly sign: { readonly at: Opening; readonly paint: SignPainter; readonly edge: number };
  /** 庇的簷口多高、伸多遠；下面小燈的 x。 */
  readonly pent: Spot;
  readonly lamps: readonly number[];
  readonly storeys: readonly Omit<Storey, 'clad' | 'color'>[];
  readonly andon?: readonly [x: number, text: string];
  readonly noren?: readonly [x: number, paint: SignPainter];
  /** 近到看得清楚窗格與椽子。 */
  readonly near?: true;
  readonly lights?: readonly LightPanel[];
  readonly extra?: (shop: ShowaShop) => void;
}

const LAMP: Rgb = [1.06, 0.68, 0.32];
/** 二樓、三樓從哪裡到哪裡高。 */
const [SECOND, THIRD]: readonly [Spot, Spot] = [[12.3, 18.7], [18.7, 27]];

function farHouse({ body, walls, front, light = LAMP, sign, pent: [foot, out], lamps, storeys, andon: box, noren, near, lights = [], extra }: FarPlan): ShowaHouse {
  const { x: [x0, x1] } = body;
  const build = (full: ShowaShop): void => {
    const shop: ShowaShop = near === true ? full : { ...full, low: true };
    const { parts, faces, low } = shop;
    if (typeof front === 'number') {
      doorRow(shop, body.x, front, DARK, light, 2.3);
    } else {
      front(shop);
    }
    clapboards(shop, [x0, x1, typeof front === 'number' ? 8.75 : 7.8, 12.3], -0.06, { color: walls.clad === 'boards' ? walls.color : 0x4a3424, battens: 0 });
    snowySign(shop, sign.at, 0, { paint: sign.paint, edge: sign.edge, glow: 0.92, px: 16, thick: 0.05 });
    snowPent(shop, { span: [x0 - 0.12, x1 + 0.12], high: 12.35, foot, out, snow: 0.8, ...(near === true ? { ice: [0.1, 0.7] as const } : { far: true }) });
    for (const x of lamps) {
      eaveLamp(shop, [x, foot - 0.95, out - 0.6], foot - 0.1, 0xcfc9b9);
    }
    if (noren !== undefined) {
      const cloth = [5.4, 2] as const;
      faces.push({ size: cloth, shape: hung(cloth, [noren[0], 5.9, 0.03], 5, 0.15, low), paint: noren[1], cloth: true, glow: 0.6, px: 28 });
    }
    for (const each of storeys) {
      storey(shop, body, { ...walls, ...each });
    }
    if (body.gabled === true) {
      gableFace(shop, body, body.eave, { clad: 'plaster', color: walls.clad === 'boards' ? OCHRE : walls.color });
    }
    if (box !== undefined) {
      andon(shop, [box[0], 13.5, 2], { wide: 1.35, tall: 3.4, paint: paperLamp(box[1]), edge: 0x35251a });
    }
    for (const side of [-1, 1] as const) {
      flank(shop, body, { side, from: 11, ...walls, color: shade(walls.color, 0.85) });
    }
    extra?.(shop);
    shell(shop, near === true ? body : { ...body, far: true }, shade(walls.color, 0.75));
    if (near === true) {
      parts.wood.push(timber([x0, x1], [12.3, 12.6], [0, 0.1], DARK, shop.rng, 'front'));
    }
  };
  return { build, blocks: [massOf(body), overhang(body, 2.7)], solids: [massOf(body)], lights };
}

const dark = (text: string, seed: number, wide = 0.42, small: Carved['small'] = []): SignPainter =>
  carved({ text, ground: '#2a180d', ink: '#f7e3b0', wide, from: 0.5 - wide / 2, small, lamps: 2, line: '#8a6a3a', seed });
const red = (text: string, seed: number): SignPainter => board({ text, ground: '#9c241c', ink: '#ffe9b0', wide: 0.56, line: '#ffe9b0', shadow: '#5a100c', seed });
const pale = (text: string, seed: number, wide = 0.6, small: Carved['small'] = []): SignPainter =>
  board({
    text, ground: '#e9dfc6', ink: '#3a2416', font: 'mincho', wide, from: 0.5 - wide / 2,
    small: small.map(([words, from, share]) => [words, from, share]), line: '#3a2416', seed,
  });

/** 新酒的杉玉，掛在庇的下面。 */
function cedarBall({ parts, low, options }: ShowaShop, x: number, y: number): void {
  const ball = Array.from({ length: low ? 5 : 9 }, (_, index): Spot => {
    const angle = -Math.PI / 2 + (Math.PI * index) / (low ? 4 : 8);
    return [Math.max(0.02, 0.6 * Math.cos(angle)), 0.6 * Math.sin(angle)];
  });
  parts.trim.push(lathe(low, ball, x, y, 1.05, 0x8a7648, 14));
  parts.leaves.push(shrub(0.72, x, y, 1.05, 0x9a8a58, options.detail, 571));
}

/** 紅燈籠：一對，掛在庇的簷口底下。 */
const redLanterns = (xs: readonly number[], text: string, y: number) => (shop: ShowaShop): void => {
  for (const x of xs) {
    paperLantern(shop, [x, y, 1.5], 0.42, 1.02, lanternPaint(text, '#d8372a', '#1a0f0c'));
  }
};

/** 拉麵店的排煙管：從一樓的牆上彎出來，貼著牆角往上，頂上一頂小帽子。 */
const flue = (x: number, top: number) => ({ parts }: ShowaShop): void => {
  parts.metal.push(
    pipe([[x, 11.9, 0], [x, 12.2, 0.55], [x, 12.8, 0.75], [x, top, 0.75]], 0.3, 0x8a8a84, 8),
    lathe(true, [[0.5, 0], [0.5, 0.1], [0.05, 0.4]], x, top + 0.25, 0.75, 0x77776f, 14),
  );
};

/** 酒瓶的櫥窗、掛著暖簾的門口、疊起來的菰樽。 */
function sakeFront(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const [x0, x1] = [42.4, 65.6];
  const [shelves, door, casks]: readonly [Opening, Spot, Opening] = [[x0 + 0.45, 50.4, 1.9, 7.35], [50.85, 57.4], [57.85, x1 - 0.45, 1.2, 7.35]];
  shopRoom(shop, {
    span: [shelves[0], casks[1]], deep: [-8, -0.35], high: 8.9, floor: 0x5f564a, walls: 0xb39a70, wood: 0x4c3524,
    dado: 2.9, lamps: [[46.6, -1.6], [54, -4], [61.4, -1.6]], hang: 6.9, shell: 0x3f5247, seed: 5601,
  }, (room) => {
    for (const [row, y] of [2.1, 3.9, 5.5].entries()) {
      room.solid.push(chunk(shelves[0], shelves[1], row === 0 ? 0.1 : y - 0.1, y, -2.6, -0.7 - 0.4 * row, 0x5a3f2a));
      const kinds: readonly Bottle[] = [
        [0x2f4a34, 0xb8342a, 0xe9e2ce], [0x5a3a20, 0xc9a24a, 0xd9b25a],
        [0x7f9a94, 0x24406e, 0xe9e2ce], [0x24382c, 0xb8342a, 0xe9e2ce], [0x2f4a34, 0xd8d0be, 0xb8342a],
      ];
      bottles(
        shop, room, [shelves[0] + 0.1, shelves[1] - 0.1], y, -1.05 - 0.4 * row, [1.25, 0.19],
        Array.from({ length: 13 }, (_, index) => kinds[(index * (row + 2) + (index >> 2)) % 5] ?? [0x2f4a34, 0xb8342a]),
      );
    }
    // 菰樽：稻草包著的酒樽，下面兩個、上面一個，腰上一圈繩子。
    const label = [1.3, 1.2] as const;
    for (const [index, [x, y]] of ([[59.7, 1.3], [62.3, 1.3], [61, 3.2]] as const).entries()) {
      room.solid.push(
        shelved(low, [[0.95, 0], [1.08, 0.5], [1.08, 1.3], [0.92, 1.85], [0.02, 1.9]], x, y, -1.7, 0xd8c79c, 16),
        shelved(low, [[1.1, 0.24], [1.1, 0.34]], x, y, -1.7, 0x8a5a34, 16),
        shelved(low, [[1.1, 1.5], [1.08, 1.6]], x, y, -1.7, 0x8a5a34, 16),
      );
      faces.push({ size: label, shape: flat(label, [x, y + 0.92, -0.58]), paint: pale(['酒', '寿', '雪'][index] ?? '酒', 560 + index, 0.8), glow: 0.8, px: 30 });
    }
    room.solid.push(chunk(casks[0], casks[1], 0.1, 1.3, -3, -0.45, 0x5a3f2a));
  });
  groundFrame(shop, [[x0, shelves[0]], [shelves[1], door[0]], [door[1], casks[0]], [casks[1], x1]], 7.35, DARK);
  for (const opening of [shelves, casks]) {
    showWindow(shop, opening, 2, DARK);
    clapboards(shop, [opening[0], opening[1], 0.4, opening[2]], -0.03, { color: 0x4a3524, battens: 0 });
    parts.stone.push(only(block(opening[0], opening[1], 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
  }
  slidingDoors(shop, [door[0], door[1], 0.14, 7.1], -0.2, { leaves: 4, kick: 1.7, grid: [2, 3], color: 0x4f3626, slid: { 1: -1.5, 2: 1.5 } });
  parts.stone.push(only(block(door[0], door[1], 0, 0.14, -0.9, 0.02, 0x86817a), 'front', 'up'));
  parts.wood.push(only(bar([door[0], 7.0, -0.03], [door[1], 7.0, -0.03], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
  cedarBall(shop, 54.1, 10.85);
}

/** 撐開在竹竿上的浴衣：方的袖子、交叉的領子、右片壓著左片、布的皺褶；衣服以外是鏤空的。kind 是花樣。 */
const yukata = (ground: string, ink: string, sash: string, kind: 'stripes' | 'checks' | 'waves' | 'flowers', seed: number): SignPainter => (pen, width, height) => {
  const rng = createRng(seed);
  const shape = (points: readonly Spot[]): void => {
    pen.beginPath();
    points.forEach(([u, v]) => { pen.lineTo(width * u, height * v); });
    pen.closePath();
  };
  pen.clearRect(0, 0, width, height);
  fillBox(pen, '#a8854e', 0, height * 0.035, width, height * 0.022);
  pen.save();
  shape([
    [0.02, 0.05], [0.41, 0.01], [0.59, 0.01], [0.98, 0.05], [0.97, 0.47], [0.725, 0.47],
    [0.715, 0.42], [0.73, 0.99], [0.27, 0.99], [0.285, 0.42], [0.275, 0.47], [0.03, 0.47],
  ]);
  pen.clip();
  fillBox(pen, ground, 0, 0, width, height);
  const step = width * (kind === 'stripes' ? 0.038 : 0.075);
  [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [ink, ink, width * 0.007];
  for (let row = 0; row * step < height; row += 1) {
    for (let column = 0; column * step < width; column += 1) {
      const [x, y] = [column * step, row * step];
      if (kind === 'stripes') {
        fillBox(pen, ink, x, y, step * (column % 3 === 0 ? 0.42 : 0.14), step + 1);
      } else if (kind === 'checks' && (row + column) % 2 === 0) {
        fillBox(pen, ink, x, y, step, step);
      } else if (kind === 'waves') {
        for (const radius of [0.5, 0.32, 0.14]) {
          pen.beginPath();
          pen.arc(x + (row % 2) * step * 0.5, y + step, step * radius, Math.PI, 0);
          pen.stroke();
        }
      } else if (kind === 'flowers' && rng() < 0.34) {
        for (let petal = 0; petal < 5; petal += 1) {
          pen.beginPath();
          pen.arc(x + step * (0.5 + 0.3 * Math.cos(petal * 1.257)), y + step * (0.5 + 0.3 * Math.sin(petal * 1.257)), step * 0.22, 0, Math.PI * 2);
          pen.fill();
        }
      }
    }
  }
  // 袖子的縫線、右片壓著左片的那一道斜線。
  for (const seam of [
    [[0.285, 0.03], [0.285, 0.47], [0.292, 0.47], [0.292, 0.03]],
    [[0.715, 0.03], [0.715, 0.47], [0.708, 0.47], [0.708, 0.03]],
    [[0.44, 0.5], [0.4, 1], [0.41, 1], [0.452, 0.5]],
  ] as const) {
    shape(seam);
    pen.fillStyle = 'rgba(10,8,14,0.45)';
    pen.fill();
  }
  // 皺褶：直的一道一道，下襬比較深。
  for (let fold = 0; fold < 15; fold += 1) {
    const x = width * (0.04 + 0.92 * rng());
    const crease = pen.createLinearGradient(x, 0, x + width * 0.05, 0);
    crease.addColorStop(0, 'rgba(12,8,14,0)');
    crease.addColorStop(0.5, `rgba(12,8,14,${String(0.12 + 0.2 * rng())})`);
    crease.addColorStop(1, 'rgba(255,240,215,0.07)');
    pen.fillStyle = crease;
    pen.fillRect(x, height * 0.1 * rng(), width * 0.05, height);
  }
  // 領子：從兩肩交叉到腰帶；腰帶。
  for (const [color, collar] of [
    [ink, [[0.4, 0], [0.46, 0], [0.585, 0.42], [0.53, 0.42]]],
    [ink, [[0.6, 0], [0.54, 0], [0.42, 0.42], [0.475, 0.42]]],
    ['#191418', [[0.455, 0], [0.545, 0], [0.505, 0.15]]],
  ] as const) {
    shape(collar);
    pen.fillStyle = color;
    pen.fill();
  }
  fillBox(pen, sash, width * 0.27, height * 0.4, width * 0.46, height * 0.085);
  fillBox(pen, 'rgba(0,0,0,0.25)', width * 0.27, height * 0.475, width * 0.46, height * 0.02);
  pen.restore();
};
const ROBES = [
  yukata('#22406f', '#dfe3e2', '#a8342a', 'waves', 581), yukata('#e2dccb', '#2f5688', '#22406f', 'stripes', 582), yukata('#7d2a38', '#e2c48c', '#d8c49a', 'flowers', 583),
  yukata('#dcd5c2', '#24407a', '#7d2a38', 'checks', 584), yukata('#2f5a4a', '#dcd6bc', '#cbb27a', 'flowers', 585),
] as const;

/** 掛著一排浴衣、前面一階一階的架子上擺滿木屐。 */
function robeFront(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const [x0, x1] = [66.5, 92.6];
  const open: Opening = [x0 + 0.45, x1 - 0.45, 1.2, 7.35];
  shopRoom(shop, {
    span: [open[0], open[1]], deep: [-8, -0.35], high: 8.9, floor: 0x6a5e4e, walls: 0xb8a27c, wood: 0x4c3524,
    dado: 2.6, lamps: [[70.4, -2], [76.6, -2], [82.6, -2], [88.6, -2]], hang: 7.1, shell: 0xd9d2be, seed: 5602,
  }, ({ solid }) => {
    const size = [3.9, 4.5] as const;
    for (const [index, paint] of ROBES.entries()) {
      faces.push({ size, shape: flat(size, [70 + 4.8 * index, 4.75, -3.4 - 0.3 * (index % 2)]), paint, glow: 0.8, cloth: true, px: 34 });
    }
    // 木屐：桐木的一雙一雙，紅的、藍的、黑的帶子。
    for (const [row, y] of [1.35, 1.95, 2.55].entries()) {
      const front = -0.7 - 0.62 * row;
      solid.push(chunk(open[0], open[1], 0.1, y - 0.12, -2.6, front, 0x5a3f2a));
      for (const [index, x] of spread(open[0] + 0.6, open[1] - 0.6, low ? 9 : 15).entries()) {
        const strap = [0xb8342a, 0x24406e, 0x2a2622, 0x7a3050][(index + row) % 4] ?? 0xb8342a;
        for (const dx of [-0.19, 0.19]) {
          solid.push(
            only(block(x + dx - 0.15, x + dx + 0.15, y - 0.1, y + 0.08, front - 0.55, front - 0.02, 0xc09a66), 'front', 'up'),
            sheet(x + dx - 0.1, x + dx + 0.1, y + 0.08, y + 0.2, front - 0.2, strap),
          );
        }
      }
    }
  });
  groundFrame(shop, [[x0, open[0]], [open[1], x1]], 7.35, DARK);
  showWindow(shop, open, 6, DARK);
  clapboards(shop, [open[0], open[1], 0.4, open[2]], -0.03, { color: 0x4a3524, battens: 0 });
  parts.stone.push(only(block(open[0], open[1], 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
}

const PLASTER: Cladding = { clad: 'plaster', color: CREAM };
const boards = (color: number): Cladding => ({ clad: 'boards', color });
const RAMEN = norenPaint('らーめん', '#a3271d', '#fff4dc', 4);

/** 起點後面的兩間，由南到北；左邊的牆剛好到店面這一排的盡頭。 */
export const FAR_SOUTH: readonly ShowaHouse[] = [
  farHouse({
    body: { x: [-161.06, -137.5], depth: 26, eave: 27, rise: 5.8, out: 3, snow: 1.4 }, walls: PLASTER, front: 4,
    sign: { at: [-157.4, -141.2, 8.95, 11], paint: dark('地酒', 561, 0.3, [['清酒', 0.1, 0.11], ['甘酒', 0.79, 0.11]]), edge: 0x4a2f1d }, pent: [11.6, 2],
    lamps: [-157, -149.3, -141.6], noren: [-149.3, norenPaint('　地酒　', '#2c3a5c', '#f4efe2', 4)], andon: [-138.6, '地酒'], extra: (shop) => { cedarBall(shop, -153.2, 10.85); },
    storeys: [
      { span: SECOND, bands: [{ hole: [-159.4, -139.2, 13.7, 17.5], rooms: 'wwddpppp' }] },
      { span: THIRD, bands: [{ hole: [-159.4, -139.2, 20.8, 25], rooms: 'ppppwwdd' }], rail: { span: [-160.8, -137.8], high: [19.4, 21.8], out: 2, kind: 'bars' } },
    ],
  }),
  farHouse({
    body: { x: [-136.8, -111.5], depth: 26, eave: 18.5, rise: 6.3, gabled: true, out: 2.6, snow: 1.5 }, walls: PLASTER,
    near: true, front: 4, sign: { at: [-135.4, -112.9, 8.95, 11.1], paint: red('らーめん', 562), edge: 0x5e1a14 }, pent: [11.7, 1.9],
    lamps: [-128, -120.2], noren: [-124.1, RAMEN], extra: (shop) => { redLanterns([-133.4, -114.8], 'らーめん', 11.35)(shop); flue(-112.6, 21)(shop); },
    storeys: [{ span: SECOND, bands: [{ hole: [-134.6, -126, 13.8, 17.4], rooms: 'ddcc' }, { hole: [-122.4, -113.8, 13.8, 17.4], rooms: 'cccd' }] }],
  }),
];

/** 徒步街，由南到北。 */
export const FAR_NORTH: readonly ShowaHouse[] = [
  farHouse({
    body: { x: [42.4, 65.6], depth: 26, eave: 18.6, rise: 5.9, out: 3.1, snow: 1.5 }, walls: PLASTER, front: sakeFront, near: true,
    sign: { at: [43.2, 64.8, 7.95, 10.1], paint: dark('地酒', 563, 0.24, [['蔵元直送', 0.08, 0.15], ['利き酒できます', 0.72, 0.2]]), edge: 0x4a2f1d },
    pent: [11.7, 2.1],
    lamps: [44.6, 50, 58.4, 63.6], noren: [54.1, norenPaint('　酒　', '#3a4a34', '#f4efe2', 3)],
    storeys: [{
      span: SECOND, posts: [49.8, 58.2], bands: [{ hole: [44, 64, 13.7, 17.6], rooms: 'wwppfpdd', grid: [2, 4] }],
      rail: { span: [42.8, 65.2], high: [13, 14.9], out: 1.3, kind: 'cross' },
    }],
    lights: [
      { at: [46.6, 4.8, 0.4], facing: 180, size: [7, 5], color: 0xffdcae, strength: 0.75 },
      { at: [58, 4.4, 0.4], facing: 180, size: [13, 5], color: 0xffdcae, strength: 0.8 },
      { at: [54, 10.7, 1.5], facing: 'down', size: [20, 1], color: 0xffc98a, strength: 0.55 },
    ],
  }),
  farHouse({
    body: { x: [66.5, 92.6], depth: 26, eave: 27, rise: 6, gabled: true, out: 2.7, snow: 1.5 }, walls: boards(0x5f432d), front: robeFront,
    sign: { at: [67.4, 91.7, 7.95, 10.3], paint: pale('下駄と浴衣', 564, 0.5, [['はきもの', 0.06, 0.15], ['染物・和装', 0.79, 0.16]]), edge: 0x4a3324 }, pent: [11.6, 2],
    lamps: [69.4, 76.3, 83, 89.8], andon: [67.6, '下駄'],
    storeys: [
      {
        span: SECOND, bands: [{ hole: [68.2, 78.4, 13.8, 17.6], rooms: 'pppp' }, { hole: [80.7, 90.9, 13.8, 17.6], rooms: 'ddww' }],
        rail: { span: [66.9, 92.2], high: [13.1, 15], out: 1.4, kind: 'bars' },
      },
      { span: THIRD, bands: [{ hole: [68.2, 78.4, 20.8, 24.8], rooms: 'wwpp' }, { hole: [80.7, 90.9, 20.8, 24.8], rooms: 'pppd' }] },
    ],
  }),
  farHouse({
    body: { x: [93.5, 118.7], depth: 26, eave: 18.4, rise: 6.4, gabled: true, out: 2.6, snow: 1.5 }, walls: PLASTER,
    front: 4, sign: { at: [94.6, 117.6, 8.95, 11.1], paint: red('らーめん', 565), edge: 0x5e1a14 }, pent: [11.7, 1.9],
    lamps: [101.6, 110.6], noren: [106.1, RAMEN], extra: (shop) => { redLanterns([96.6, 115.6], 'らーめん', 11.35)(shop); flue(94.5, 21.5)(shop); },
    storeys: [{ span: SECOND, bands: [{ hole: [95.4, 104, 13.8, 17.4], rooms: 'ccdd' }, { hole: [108, 116.8, 13.8, 17.4], rooms: 'dccc' }] }],
  }),
  farHouse({
    body: { x: [119.5, 141.7], depth: 26, eave: 18.7, rise: 5.7, out: 3, snow: 1.4 }, walls: boards(0x54402f),
    front: 4, sign: { at: [121.4, 139.8, 8.95, 11], paint: pale('お食事処', 566, 0.5), edge: 0x4a3324 }, pent: [11.6, 2],
    lamps: [123, 130.6, 138.2], andon: [120.7, 'お食事'],
    storeys: [{ span: SECOND, bands: [{ hole: [121, 140.2, 13.7, 17.5], rooms: 'ppddwwpp' }], rail: { span: [119.9, 141.3], high: [13, 14.9], out: 1.3, kind: 'bars' } }],
  }),
  farHouse({
    body: { x: [142.5, 163.6], depth: 26, eave: 27.2, rise: 5.8, out: 3.2, snow: 1.4 }, walls: PLASTER, front: 4,
    light: [1.2, 0.76, 0.34], sign: { at: [146.4, 159.7, 8.95, 11], paint: dark('旅館', 567, 0.32), edge: 0x4a2f1d }, pent: [11.6, 2.4],
    lamps: [144.6, 149.2, 156.9, 161.5], andon: [143.7, '旅館'],
    storeys: [
      { span: SECOND, bands: [{ hole: [144, 162.1, 13.7, 17.6], rooms: 'pppppppp' }], rail: { span: [142.8, 163.3], high: [13, 14.9], out: 1.6, kind: 'bars' } },
      { span: THIRD, bands: [{ hole: [144, 162.1, 20.8, 25], rooms: 'pppwwppd' }], rail: { span: [142.8, 163.3], high: [19.4, 21.8], out: 1.8, kind: 'bars' } },
    ],
  }),
  farHouse({
    body: { x: [164.5, 188.6], depth: 26, eave: 18.5, rise: 6.2, gabled: true, out: 2.6, snow: 1.5 }, walls: boards(0x6a4c33),
    front: 4, sign: { at: [166.4, 186.7, 8.95, 11.1], paint: pale('和菓子', 568, 0.4), edge: 0x4a3324 }, pent: [11.7, 2],
    lamps: [168, 176.5, 185], storeys: [{ span: SECOND, bands: [{ hole: [166.4, 175, 13.8, 17.4], rooms: 'wwww' }, { hole: [178.2, 186.8, 13.8, 17.4], rooms: 'ppdd' }] }],
  }),
  farHouse({
    body: { x: [189.4, 206.8], depth: 26, eave: 27, rise: 5.8, out: 3, snow: 1.4 }, walls: { clad: 'plaster', color: OCHRE },
    front: 3, sign: { at: [191.4, 204.8, 8.95, 11], paint: dark('喫茶', 569, 0.36), edge: 0x4a2f1d }, pent: [11.6, 2],
    lamps: [193, 203], andon: [205.7, '珈琲'],
    storeys: [{ span: SECOND, bands: [{ hole: [191, 205.2, 13.7, 17.5], rooms: 'cccc' }] }, { span: THIRD, bands: [{ hole: [191, 205.2, 20.8, 25], rooms: 'ppdd' }] }],
  }),
];
