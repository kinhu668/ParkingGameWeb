// 5-3 昭和商店街北側的後面：停車格盡頭的木板圍籬、店家後院（倒車時鏡頭站在這裡的上空，5.5 ft 以上要空著）、再後面一排住家。
// 單位是英尺；x 是關卡的 x，店面的牆線是 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { turned } from './alleyKit';
import { timber, tinge } from './backyardHouses';
import { flat, fillBox, write, type SignPainter } from './japanSigns';
import { spread } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { bulb, lathe, upright, type ShowaFence, type ShowaHouse, type ShowaShop } from './showaKit';
import { corrugated, gableEnd, roofAt, tiledRoof, wallTop, type TiledRoof } from './showaRoofKit';
import { woodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

// ── 停車格盡頭的圍籬 ─────────────────────────────────────────────────────

/** 圍籬的正面；停車格的寬是 x ±SLOT。 */
const FENCE = -17.8;
const SLOT = 3.94;
const PLANK = 0x775b42;

const PARKING: SignPainter = (pen, width, height) => {
  fillBox(pen, '#f0e7cb', 0, 0, width, height);
  pen.strokeStyle = '#8a2f22';
  pen.lineWidth = height * 0.035;
  pen.strokeRect(height * 0.06, height * 0.06, width - height * 0.12, height * 0.88);
  write(pen, 'まるふく豆腐店', [width * 0.07, height * 0.12, width * 0.86, height * 0.36], { color: '#26201a' });
  write(pen, '専用駐車場', [width * 0.07, height * 0.5, width * 0.86, height * 0.4], { color: '#a8322a' });
  for (const [x, y] of [[0.02, 0.06], [0.98, 0.06], [0.02, 0.94], [0.98, 0.94]] as const) {
    const spot = pen.createRadialGradient(width * x, height * y, 0, width * x, height * y, height * 0.1);
    spot.addColorStop(0, 'rgba(96,46,22,0.9)');
    spot.addColorStop(1, 'rgba(110,60,30,0)');
    pen.fillStyle = spot;
    pen.fillRect(width * x - height * 0.1, height * y - height * 0.1, height * 0.2, height * 0.2);
  }
  // 牌子跟著圍籬淡掉，不吃場地的燈：右上方那盞燈照下來的光畫在牌面上。
  pen.globalCompositeOperation = 'multiply';
  const pool = pen.createRadialGradient(width * 0.86, -height * 0.7, height * 0.3, width * 0.86, -height * 0.7, width * 1.02);
  pool.addColorStop(0, '#ffdcae');
  pool.addColorStop(0.5, '#c79c74');
  pool.addColorStop(1, '#6f625c');
  pen.fillStyle = pool;
  pen.fillRect(0, 0, width, height);
};

/** 掛燈的那根柱子。 */
const LAMP_POST = 3.6;

/** 直的木板一片一片高低不齊、兩道橫木、三根柱子；整組淡得掉，倒車時不擋車。 */
function slotFence({ parts, faces, low, rng }: ShowaShop): void {
  const xs = spread(-SLOT, SLOT, low ? 9 : 15);
  for (const [index, right] of xs.slice(1).entries()) {
    const left = xs[index] ?? -SLOT;
    const [top, back] = [5.3 + 0.3 * rng(), 0.03 * rng()];
    const plank = timber(
      [left + 0.012, right - 0.012], [0.08, top], [FENCE - 0.11 - back, FENCE - 0.05 - back], PLANK, rng, 'front', 'back', 'up',
      ...(low ? [] : (['left', 'right'] as const)),
    );
    // 靠地的一截吸了水，比較黑。
    parts.wood.push(tinge(plank, (_x, y) => (y < 1 ? 0.62 : 1)));
  }
  for (const y of [1.2, 4.4]) {
    parts.wood.push(timber([-SLOT, SLOT], [y - 0.14, y + 0.14], [FENCE - 0.3, FENCE - 0.12], shade(PLANK, 0.82), rng, 'front', 'back', 'up', 'down'));
  }
  for (const x of [-3.6, 0, LAMP_POST]) {
    parts.wood.push(timber([x - 0.17, x + 0.17], [0, x === LAMP_POST ? 8.3 : 5.5], [FENCE - 0.64, FENCE - 0.3], shade(PLANK, 0.76), rng, 'front', 'back', 'left', 'right', 'up'));
  }
  parts.wood.push(timber([-2.62, 2.62], [2.42, 4.38], [FENCE - 0.05, FENCE - 0.01], 0x7a6248, rng, 'front', 'left', 'right', 'up', 'down', 'back'));
  const size = [5.1, 1.82] as const;
  faces.push({ size, shape: flat(size, [0, 3.4, FENCE + 0.02]), paint: PARKING, glow: 0.92, always: true, px: 100 });
}

/** 圍籬上那盞燈的燈罩口。 */
const LAMP = [2.1, 7.15, FENCE + 0.35] as const;

/** 圍籬柱子上的一盞燈泡，與圍籬底下的水泥。 */
function parkingLamp(shop: ShowaShop): void {
  const { parts, low } = shop;
  parts.stone.push(only(block(-SLOT, SLOT, 0, 0.16, FENCE - 0.5, FENCE - 0.02, 0x8b877b), 'front', 'back', 'up'));
  // 燈從邊上的柱子伸出來：柱子立在中間的話，倒車時正好擋在車的前面。
  const [x, y, z] = LAMP;
  const post = FENCE - 0.35;
  parts.metal.push(pipe(
    low ? [[LAMP_POST, y + 0.7, post], [x, y + 0.3, z]] : [
      [LAMP_POST, y + 0.5, post], [LAMP_POST - 0.3, y + 0.78, post + 0.2], [x + 0.3, y + 0.78, z - 0.2], [x, y + 0.6, z], [x, y + 0.22, z],
    ],
    0.045, 0x2f2b27, low ? 3 : 6, 'open',
  ));
  parts.enamel.push(
    lathe(low, [[0.42, 0], [0.4, 0.04], [0.16, 0.16], [0.09, 0.26]], x, y, z, 0x3f5f52, 14),
    lathe(low, [[0.11, 0.24], [0.16, 0.13], [0.4, 0.01]], x, y, z, 0xe6e0d0, 14),
  );
  bulb(shop, x, y + 0.1, z, 0.15);
}

// ── 後院 ─────────────────────────────────────────────────────────────────

const [YARD_FRONT, YARD_BACK] = [-19.7, -50] as const;
const SOIL = 0x8a7860;

/** 一片踩實的泥地，切成幾塊、深淺不同；深的店（後牆在 −32）從那裡開始。 */
const PLOTS: readonly (readonly [x0: number, x1: number, front: number])[] = [
  [-196, -46.2, -32], [-46.2, -26.2, YARD_FRONT], [-26.2, 24.2, YARD_FRONT], [24.2, 46.7, YARD_FRONT], [46.7, 72.2, YARD_FRONT], [72.2, 129, -32],
];

function ground({ parts, low, rng }: ShowaShop): void {
  for (const [x0, x1, front] of PLOTS) {
    const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / (low ? 20 : 7))), low ? 2 : 4];
    const [xs, zs] = [spread(x0, x1, columns), spread(YARD_BACK, front, rows)];
    const faces = xs.slice(1).flatMap((right, column) => zs.slice(1).map((near, row) => {
      const [left, far] = [xs[column] ?? x0, zs[row] ?? YARD_BACK];
      return [new Vector3(left, 0.1, near), new Vector3(right, 0.1, near), new Vector3(right, 0.1, far), new Vector3(left, 0.1, far)];
    }));
    parts.stucco.push(polygons(faces, faces.map(() => shade(SOIL, 0.9 + 0.18 * rng()))));
  }
  // 停車格圍籬後面的水泥地，與兩家後門前的踏腳石。
  parts.stone.push(only(block(-26, 24, 0.1, 0.16, -23.4, YARD_FRONT, 0x9c988c), 'up', 'back'), only(block(-SLOT, SLOT, 0.1, 0.16, YARD_FRONT, FENCE - 0.6, 0x96928a), 'up'));
  for (const [x, z] of low ? [] : [[-12.6, -24.4], [-12.2, -26.3], [-13, -28.2], [-12.5, -30], [14.9, -24.5], [15.4, -26.4], [14.8, -28.4]] as const) {
    parts.stone.push(only(block(x - 0.75, x + 0.75, 0.1, 0.22, z - 0.6, z + 0.6, shade(0xa3a096, 0.86 + 0.2 * rng())), 'front', 'back', 'left', 'right', 'up'));
  }
}

interface Shed {
  readonly x: Spot;
  readonly z: Spot;
  /** 前後（z 大的一邊）屋簷多高；不超過 5.4。 */
  readonly high: number;
  readonly low: number;
  readonly wall: number;
  readonly tin: number;
}
const SHEDS: readonly Shed[] = [
  { x: [-24.6, -18.2], z: [-33.5, -28.6], high: 5.3, low: 4.5, wall: 0x6e543c, tin: 0x7a5a48 },
  { x: [18, 23.6], z: [-36.2, -31], high: 5.2, low: 4.4, wall: 0x7a7a70, tin: 0x64786c },
  { x: [28.4, 35], z: [-31, -26], high: 5.3, low: 4.5, wall: 0x72573f, tin: 0x8a8d88 },
  { x: [-44.4, -38.6], z: [-34, -28.8], high: 5.2, low: 4.4, wall: 0x6a4f3a, tin: 0x6c7f86 },
  { x: [56, 63.4], z: [-30.6, -25.4], high: 5.3, low: 4.4, wall: 0x7d6148, tin: 0x7a5a48 },
  { x: [-66, -58], z: [-44, -38.5], high: 5.2, low: 4.5, wall: 0x73583f, tin: 0x64786c },
  { x: [84, 91], z: [-43, -38], high: 5.2, low: 4.4, wall: 0x6e5a44, tin: 0x8a8d88 },
];

function yards(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  ground(shop);
  const plank = low ? 2.6 : 0.8;
  for (const { x: [x0, x1], z: [back, front], high, low: eave, wall, tin } of SHEDS) {
    parts.wood.push(
      ...(['front', 'back'] as const).map((side) => {
        const [z, top] = side === 'front' ? [front, high - 0.15] : [back, eave - 0.1];
        const piece = upright(shop, side === 'front' ? [x0, x1] : [-x1, -x0], 0.1, () => top, 0, plank, wall);
        return side === 'front' ? piece.translate(0, 0, z) : piece.rotateY(Math.PI).translate(0, 0, z);
      }),
      ...[[x0, -1], [x1, 1]].map(([x = 0, out = 1]) => upright(shop, out > 0 ? [-front, -back] : [back, front], 0.1, (u) => {
        const z = out > 0 ? -u : u;
        return eave + ((high - eave) * (z - back)) / (front - back) - 0.12;
      }, 0, plank, shade(wall, 0.92)).rotateY((out * Math.PI) / 2).translate(x, 0, 0)),
    );
    const fall = (high - eave) / (front - back);
    parts.rust.push(corrugated(
      [
        new Vector3(x1 + 0.4, eave - 0.5 * fall, back - 0.5), new Vector3(x0 - 0.4, eave - 0.5 * fall, back - 0.5),
        new Vector3(x0 - 0.4, high + 0.5 * fall, front + 0.5), new Vector3(x1 + 0.4, high + 0.5 * fall, front + 0.5),
      ],
      tin, rng, low, 0.5,
    ));
    // 壓著鐵皮的石頭。
    for (let stone = 0; stone < (low ? 0 : 4); stone += 1) {
      const [x, t] = [x0 + (x1 - x0) * rng(), rng()];
      parts.stone.push(turned([[0.26, 0], [0.3, 0.12], [0.16, 0.24], [0.02, 0.26]], x, eave + (high - eave) * t, back + (front - back) * t, shade(0x8f8b80, 0.8 + 0.3 * rng()), 6));
    }
  }
}

/** 院子之間的板牆：從 front 往北到後面那一排住家；停車格的正後面不立牆，倒車時鏡頭站在那裡。 */
const WALLS: readonly (readonly [x: number, front: number, high: number])[] = [
  [-46.2, -21, 4.6], [-26.2, -24, 4.8], [4.6, -21, 4.4], [24.2, -23, 4.7], [46.7, -22, 4.6], [72.2, -33, 4.8], [-69.6, -33, 4.6],
];
const [NORTH, NORTH_HIGH] = [-48.6, 5] as const;
/** 曬衣竿：兩根柱子的 x、z。 */
const LINES: readonly (readonly [x0: number, x1: number, z: number])[] = [[-22, -8, -38], [7, 19, -41], [28, 42, -37], [50, 66, -40], [-43, -30, -40]];

/** 院子之間的板牆：淡得掉的那一組。 */
function yardFences({ parts, low, rng }: ShowaShop): void {
  const run = (from: Spot, to: Spot, high: number, color: number): void => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / (low ? 9 : 1.6)));
    const at = (t: number, y: number): Vector3 => new Vector3(from[0] + (to[0] - from[0]) * t, y, from[1] + (to[1] - from[1]) * t);
    const faces = Array.from({ length: count }, (_, index) => {
      const top = high - 0.18 * rng();
      return [at(index / count + 0.004, 0.1), at((index + 1) / count - 0.004, 0.1), at((index + 1) / count - 0.004, top), at(index / count + 0.004, top)];
    });
    const colors = faces.map(() => shade(color, 0.8 + 0.4 * rng()));
    const fence = polygons([...faces, ...faces.map((face) => [...face].reverse())], [...colors, ...colors.map((tone) => shade(tone, 0.85))]);
    const uv = fence.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(index, 7 * Math.floor(index / 4), Math.PI / 2);
    }
    parts.wood.push(fence);
  };
  for (const [x, front, high] of WALLS) {
    run([x, front], [x, NORTH + 0.1], high, 0x6d553f);
  }
  run([-70, NORTH], [100, NORTH], NORTH_HIGH, 0x64503c);
}

/** 曬衣竿：兩根柱子一支竹竿，毛巾、襯衫、床單一件一件夾著。 */
function laundry({ parts, low, rng }: ShowaShop): void {
  for (const [x0, x1, z] of LINES) {
    for (const x of [x0, x1]) {
      parts.wood.push(timber([x - 0.12, x + 0.12], [0, 5.4], [z - 0.12, z + 0.12], 0x6d5a45, rng, 'front', 'back', ...(low ? [] : (['left', 'right'] as const))));
    }
    parts.wood.push(timber([x0 - 0.5, x1 + 0.5], [5.2, 5.32], [z - 0.06, z + 0.06], 0xa58a55, rng, 'front', 'back', 'up', 'down'));
    for (let x = x0 + 0.6; x < x1 - 2; ) {
      const [wide, long] = [1 + 2.6 * rng() ** 2, 1.8 + 1.7 * rng()];
      const color = shade([0xe0dccf, 0x9db3c4, 0xd9cfae, 0xc9b7ab, 0xdedbd2, 0x7f93a8][Math.floor(6 * rng())] ?? 0xe0dccf, 0.88 + 0.16 * rng());
      const sway = 0.24 * (rng() - 0.5);
      const face = [new Vector3(x, 5.25 - long, z + sway), new Vector3(x + wide, 5.25 - long + 0.1, z + sway), new Vector3(x + wide, 5.3, z), new Vector3(x, 5.3, z)];
      parts.trim.push(polygons([face, [...face].reverse()], [color, shade(color, 0.88)]));
      x += wide + 0.25 + 0.6 * rng();
    }
  }
}

// ── 後面一排住家 ─────────────────────────────────────────────────────────

interface Home {
  readonly x: Spot;
  readonly z: Spot;
  readonly eave: number;
  readonly wall: number;
  readonly tone: number;
  /** 牆是灰泥還是直的木板。 */
  readonly boards?: true;
  readonly windows: readonly { readonly hole: Opening; readonly life: 'paper' | 'curtain' | 'dark' }[];
}
const HOMES: readonly Home[] = [
  {
    x: [-118, -86], z: [-80, -52], eave: 17.6, wall: 0xb4a78d, tone: 0x5b6166,
    windows: [{ hole: [-111, -104, 11.4, 15.6], life: 'dark' }, { hole: [-99, -92, 11.4, 15.6], life: 'paper' }],
  },
  {
    x: [-80, -52], z: [-82, -51.5], eave: 18.2, wall: 0x745a42, tone: 0x676b6c, boards: true,
    windows: [{ hole: [-75, -68, 11.8, 16], life: 'curtain' }, { hole: [-63, -57, 11.8, 16], life: 'dark' }],
  },
  {
    x: [-46, -21], z: [-81, -52], eave: 17.8, wall: 0xc0b498, tone: 0x565c62,
    windows: [{ hole: [-42, -35, 11.5, 15.7], life: 'dark' }, { hole: [-31, -25, 11.5, 15.7], life: 'curtain' }],
  },
  {
    x: [-15, 11.5], z: [-83, -51], eave: 18.4, wall: 0x6f553e, tone: 0x5b6166, boards: true,
    windows: [
      { hole: [-11, -4.6, 11.8, 16.1], life: 'paper' }, { hole: [1.2, 7.6, 11.8, 16.1], life: 'curtain' },
      { hole: [-9.6, -3.4, 3, 7], life: 'curtain' }, { hole: [2.6, 8, 3, 7], life: 'dark' },
    ],
  },
  {
    x: [17.5, 45], z: [-80, -52.5], eave: 17.6, wall: 0xa9a08c, tone: 0x646a6c,
    windows: [{ hole: [21, 28, 11.4, 15.6], life: 'dark' }, { hole: [34, 41, 11.4, 15.6], life: 'paper' }],
  },
  {
    x: [51, 78], z: [-83, -51.5], eave: 18.1, wall: 0x7a5f46, tone: 0x595f64, boards: true,
    windows: [{ hole: [55, 62, 11.7, 15.9], life: 'curtain' }, { hole: [67, 74, 11.7, 15.9], life: 'dark' }],
  },
  {
    x: [84, 116], z: [-81, -52], eave: 17.7, wall: 0xb9ad93, tone: 0x5f6568,
    windows: [{ hole: [89, 96, 11.4, 15.6], life: 'paper' }, { hole: [103, 110, 11.4, 15.6], life: 'dark' }],
  },
];

function home(shop: ShowaShop, { x: [x0, x1], z: [back, front], eave, wall, tone, boards, windows }: Home): void {
  const { parts } = shop;
  const roof: TiledRoof = { x: [x0 - 1, x1 + 1], eaves: [back - 1.8, front + 2], walls: [back, front], eave, tone, near: [] };
  const top = wallTop(roof, front);
  if (boards) {
    parts.wood.push(upright(shop, [x0, x1], 0, () => top, front, 1.5, wall));
  } else {
    parts.stucco.push(panel(x0, x1, 0, top, front, wall));
  }
  parts.stucco.push(
    panel(-x1, -x0, 0, wallTop(roof, back), 0, shade(wall, 0.8)).rotateY(Math.PI).translate(0, 0, back),
    gableEnd(roof, x0, -1, 0, shade(wall, 0.92)),
    gableEnd(roof, x1, 1, 0, shade(wall, 0.86)),
  );
  tiledRoof(shop, roof);
  for (const { hole, life } of windows) {
    // 從停車格看得到的那一家才有外框與欄杆。
    const seen = x0 < 0 && x1 > 0;
    woodWindow(
      { ...shop, low: true }, front + 0.33,
      { hole, life, leaves: 2, rows: 2, color: 0x4b3a2c, bright: 0.8, ...(seen ? {} : { plain: true }), ...(seen && hole[2] > 9 ? { rail: 1.1 } : {}) },
    );
  }
  parts.wood.push(only(bar([x0, 9.4, front + 0.06], [x1, 9.4, front + 0.06], 0.3, shade(wall, 0.6)), 'left', 'right', 'up', 'down'));
}

function build(shop: ShowaShop): void {
  parkingLamp(shop);
  yards(shop);
  laundry(shop);
  HOMES.forEach((each) => {
    home(shop, each);
  });
}

const homeBlock = ({ x: [x0, x1], z: [back, front], eave }: Home): BuildingBlock => ({
  x0, x1, front, back,
  top: roofAt({ x: [x0, x1], eaves: [back - 1.8, front + 2], walls: [back, front], eave }, (back + front) / 2),
});

const YARD_LIGHTS: readonly LightPanel[] = [{ at: [LAMP[0], LAMP[1] - 0.2, LAMP[2]], facing: 'all', size: [0.5, 0.5], color: 0xffbd74, strength: 0.85 }];
/** 後院與住家：住家才擋鏡頭；燈光算不到那麼遠，不必當擋光的牆。 */
export const YARDS: ShowaHouse = { build, blocks: HOMES.map(homeBlock), lights: YARD_LIGHTS, solids: [] };

export const SLOT_FENCE: ShowaFence = {
  build: slotFence,
  blocks: [
    { x0: -SLOT, x1: SLOT, front: FENCE, back: FENCE - 0.65, top: 5.6 },
    { x0: LAMP_POST - 0.2, x1: LAMP_POST + 0.2, front: FENCE - 0.25, back: FENCE - 0.65, base: 5.6, top: 8.3 },
  ],
};
export const YARD_FENCES: ShowaFence = {
  build: yardFences,
  blocks: [
    ...WALLS.map(([x, front, top]): BuildingBlock => ({ x0: x - 0.15, x1: x + 0.15, front, back: NORTH, top })),
    { x0: -70, x1: 100, front: NORTH + 0.15, back: NORTH - 0.15, top: NORTH_HIGH },
  ],
};
