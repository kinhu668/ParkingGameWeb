// 5-4 夜街盡頭，高架鐵路後面的大樓：正對著大街的那一棟掛著大螢幕，左邊一棟有小螢幕，右邊一棟是橘色的大看板。
// 離鏡頭兩、三百英尺：窗與房間是畫的，樓層的線腳、柱子、招牌的鐵框、空橋是真的。座標就是關卡的座標，正面朝南。
import { createRng } from '../core/rng';
import { glowing, sheet } from './interiorKit';
import { fillBox, flat, write, type Pen, type SignPainter } from './japanSigns';
import { placed, roofTop, type Build } from './neonKit';
import { board } from './neonCrossingGlow';
import { TENANTS, neonTube, spotlights, spread, washed } from './neonSigns';
import { bar, block, only } from './partShapes';

/** 大樓的正面。 */
const TOWER_FRONT = -196;

// ── 畫的牆與窗 ───────────────────────────────────────────────────────────

interface Facade {
  /** 整片多寬、多高（英尺）；下面的 at 都從左上角量。 */
  readonly size: readonly [wide: number, tall: number];
  readonly wall: readonly [top: string, bottom: string];
  readonly storey: number;
  /** 每一跨的窗：左、右；窗在一層裡的上緣與下緣。 */
  readonly bays: readonly (readonly [number, number])[];
  readonly window: readonly [head: number, sill: number];
  readonly pane: number;
  /** 亮著的比例、裡面冷光（辦公室）的比例。 */
  readonly lit: number;
  readonly cool: number;
  /** 招牌映在牆上的光。 */
  readonly glows?: readonly (readonly [x: number, y: number, radius: number, color: string])[];
  readonly seed: number;
}

/** 一格亮著的窗：辦公室看得到天花板的燈，住家與店是窗簾後面的黃光，有的放下百葉簾。 */
function litPane(pen: Pen, [x, y, w, h]: readonly [number, number, number, number], cool: boolean, mood: number): void {
  const light = pen.createLinearGradient(0, y, 0, y + h);
  for (const [stop, color] of cool ? ([[0, '#dfece4'], [0.4, '#a9bbb4'], [1, '#4d5c5a']] as const) : ([[0, '#ffdca0'], [0.45, '#e0a45c'], [1, '#6e4524']] as const)) {
    light.addColorStop(stop, color);
  }
  pen.fillStyle = light;
  pen.fillRect(x, y, w, h);
  if (cool && mood < 0.7) {
    for (const [row, share] of [[0.08, 0.86], [0.24, 0.66]] as const) {
      fillBox(pen, '#ffffff', x + (w * (1 - share)) / 2, y + h * row, w * share, Math.max(1, h * 0.07));
    }
    fillBox(pen, 'rgba(24,30,32,.75)', x + w * 0.6 * mood, y + h * 0.7, w * 0.55, h * 0.3);
  } else if (!cool && mood < 0.75) {
    for (const [side, wide] of [[0, 0.2 + 0.2 * mood], [0.72, 0.28]] as const) {
      fillBox(pen, 'rgba(150,96,50,.9)', x + w * side, y, w * wide, h);
    }
  } else {
    for (let slat = 0; slat < h / 2; slat += 1) {
      fillBox(pen, 'rgba(60,58,50,.5)', x, y + slat * 2, w, 0.8);
    }
  }
}

const facade =
  ({ size: [wide, tall], wall, storey, bays, window: [head, sill], pane, lit, cool, glows = [], seed }: Facade): SignPainter =>
  (pen, w, h) => {
    const [rng, scale] = [createRng(seed), w / wide];
    const skin = pen.createLinearGradient(0, 0, 0, h);
    skin.addColorStop(0, wall[0]);
    skin.addColorStop(1, wall[1]);
    pen.fillStyle = skin;
    pen.fillRect(0, 0, w, h);
    for (let y = 0; y < tall; y += storey / 4) {
      fillBox(pen, 'rgba(0,0,0,.14)', 0, y * scale, w, 1);
    }
    for (let floor = 0; floor * storey < tall; floor += 1) {
      const y = (floor * storey + head) * scale;
      const high = Math.min((sill - head) * scale, h - y);
      const busy = rng();
      for (const [left, right] of bays) {
        const panes = Math.max(1, Math.round((right - left) / pane));
        const step = ((right - left) / panes) * scale;
        const [office, on, mood] = [rng() < cool, rng() < lit * (0.5 + busy), rng()];
        fillBox(pen, '#0a0d12', left * scale - 1, y - 1, (right - left) * scale + 2, high + 2);
        for (let index = 0; index < panes; index += 1) {
          const box = [left * scale + index * step + 0.7, y, step - 1.4, high] as const;
          if (on && rng() < 0.86) {
            litPane(pen, box, office, office ? mood : rng());
          } else {
            const sky = pen.createLinearGradient(0, y, 0, y + high);
            sky.addColorStop(0, '#1b2430');
            sky.addColorStop(1, '#0d1118');
            pen.fillStyle = sky;
            pen.fillRect(...box);
          }
        }
        fillBox(pen, 'rgba(190,196,200,.28)', left * scale - 1, y + high + 1, (right - left) * scale + 2, 1);
        fillBox(pen, 'rgba(0,0,0,.35)', left * scale - 1, y - 3, (right - left) * scale + 2, 2);
        if (rng() < 0.3) {
          fillBox(pen, '#6c7274', (left + 0.6) * scale, y + high + 2, 2.6 * scale, 1.9 * scale);
          fillBox(pen, '#24282a', (left + 1) * scale, y + high + 2 + 0.4 * scale, 1.2 * scale, 1.2 * scale);
        }
      }
    }
    // 雨水的痕跡。
    for (let streak = 0; streak < 40; streak += 1) {
      fillBox(pen, `rgba(6,8,10,${0.05 + 0.12 * rng()})`, rng() * w, rng() * h, 1 + 3 * rng(), h * (0.05 + 0.18 * rng()));
    }
    pen.save();
    pen.globalCompositeOperation = 'lighter';
    for (const [x, y, radius, color] of glows) {
      const halo = pen.createRadialGradient(x * scale, y * scale, 0, x * scale, y * scale, radius * scale);
      halo.addColorStop(0, color);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = halo;
      pen.fillRect(0, 0, w, h);
    }
    pen.restore();
  };

/** 幾跨一樣的窗。 */
const every = (from: number, wide: number, gap: number, count: number): (readonly [number, number])[] =>
  Array.from({ length: count }, (_, index) => [from + index * (wide + gap), from + index * (wide + gap) + wide] as const);

const leftFacade = facade({
  size: [64, 84], wall: ['#23262e', '#2e2a30'], storey: 10.6, bays: [...every(2.6, 9.6, 1.6, 4), [47.6, 53.2], [54.8, 60.4]],
  window: [2.2, 8], pane: 2.4, lit: 0.44, cool: 0.6, seed: 701,
  glows: [[50, 62, 26, 'rgba(40,110,170,.5)'], [59, 24, 16, 'rgba(170,110,120,.3)']],
});
const crownFacade = facade({
  size: [46, 41], wall: ['#1d2029', '#272733'], storey: 10.2, bays: every(2.4, 12.6, 1.7, 3), window: [1.6, 7.9], pane: 2.1, lit: 0.5, cool: 0.8, seed: 709,
  glows: [[23, 52, 32, 'rgba(150,60,140,.55)']],
});
const rightFacade = facade({
  size: [56, 106], wall: ['#2b2826', '#38302a'], storey: 10.8, bays: every(2.2, 7.4, 1.6, 6), window: [2.6, 8.2], pane: 2.5, lit: 0.4, cool: 0.45, seed: 719,
  glows: [[22, 74, 40, 'rgba(190,96,26,.5)'], [5, 40, 18, 'rgba(150,120,130,.32)']],
});
/** 大螢幕上面那一段牆：一片一片的金屬板、一塊屋頂啤酒園的燈箱。 */
const terraceWall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#24222e', 0, 0, w, h);
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, 'rgba(120,50,130,.05)');
  glow.addColorStop(1, 'rgba(190,80,170,.5)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  for (let seam = 0; seam <= 18; seam += 1) {
    fillBox(pen, 'rgba(0,0,0,.35)', (seam / 18) * w, 0, 1, h);
  }
  for (const y of [0.3, 0.62, 0.94]) {
    fillBox(pen, 'rgba(0,0,0,.35)', 0, y * h, w, 1);
  }
  fillBox(pen, '#1a7a3a', w * 0.27, h * 0.14, w * 0.46, h * 0.42);
  write(pen, '屋上 ビヤガーデン', [w * 0.29, h * 0.17, w * 0.42, h * 0.36], { color: '#fff2a8' });
};
/** 更遠、更暗的：左右兩邊的、街尾的都用這兩張。 */
export const DISTANT = [
  facade({ size: [60, 92], wall: ['#1c2028', '#262830'], storey: 10.4, bays: every(3, 11.6, 2.9, 4), window: [2.4, 7.8], pane: 2.9, lit: 0.36, cool: 0.7, seed: 727 }),
  facade({ size: [60, 92], wall: ['#2a2723', '#332d28'], storey: 9.6, bays: every(2.6, 6, 3.1, 6), window: [2.6, 7.2], pane: 3, lit: 0.42, cool: 0.15, seed: 733 }),
] as const;
export const DISTANT_SIZE = [60, 92] as const;

// ── 看板 ─────────────────────────────────────────────────────────────────

/** 大螢幕：晚霞裡的富士山，山頂的雪被照成粉紅，前面是湖。 */
const fujiScreen: SignPainter = (pen, w, h) => {
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.78);
  for (const [stop, color] of [[0, '#141a5c'], [0.3, '#5a2488'], [0.58, '#d23a80'], [0.8, '#ff7a3c'], [1, '#ffc25a']] as const) {
    sky.addColorStop(stop, color);
  }
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  const sun = pen.createRadialGradient(w * 0.71, h * 0.6, 0, w * 0.71, h * 0.6, h * 0.42);
  sun.addColorStop(0, 'rgba(255,240,180,.95)');
  sun.addColorStop(0.24, 'rgba(255,214,120,.75)');
  sun.addColorStop(1, 'rgba(255,120,60,0)');
  pen.fillStyle = sun;
  pen.fillRect(0, 0, w, h);
  // 橫的雲。
  const rng = createRng(739);
  for (let cloud = 0; cloud < 15; cloud += 1) {
    pen.fillStyle = cloud % 3 === 0 ? 'rgba(255,196,150,.5)' : 'rgba(120,36,110,.42)';
    pen.beginPath();
    pen.ellipse(w * rng(), h * (0.32 + 0.36 * rng()), w * (0.06 + 0.13 * rng()), h * (0.006 + 0.012 * rng()), 0, 0, Math.PI * 2);
    pen.fill();
  }
  const [peak, left, right, top, foot] = [0.47, 0.02, 0.96, 0.36, 0.8] as const;
  const slope = (t: number): number => top + (foot - top) * t ** 0.78;
  const body = pen.createLinearGradient(0, top * h, 0, foot * h);
  body.addColorStop(0, '#3a2a72');
  body.addColorStop(1, '#17143e');
  pen.fillStyle = body;
  pen.beginPath();
  for (let step = 0; step <= 24; step += 1) {
    pen.lineTo((peak - 0.035 - (peak - 0.035 - left) * (1 - step / 24)) * w, slope(1 - step / 24) * h);
  }
  for (let step = 0; step <= 24; step += 1) {
    pen.lineTo((peak + 0.035 + (right - peak - 0.035) * (step / 24)) * w, slope(step / 24) * h);
  }
  pen.fill();
  // 雪線一道一道往下伸。
  pen.fillStyle = '#ffe9f2';
  pen.beginPath();
  const snow = [
    [-0.035, 0], [-0.06, 0.075], [-0.11, 0.16], [-0.082, 0.145], [-0.066, 0.2], [-0.04, 0.13], [-0.016, 0.22],
    [0.008, 0.14], [0.036, 0.21], [0.056, 0.13], [0.092, 0.175], [0.066, 0.08], [0.035, 0],
  ] as const;
  for (const [dx, dy] of snow) {
    pen.lineTo((peak + dx) * w, (top + dy) * h);
  }
  pen.fill();
  pen.fillStyle = 'rgba(110,70,160,.45)';
  pen.beginPath();
  for (const [dx, dy] of [[-0.035, 0], [-0.06, 0.075], [-0.11, 0.16], [-0.082, 0.145], [-0.066, 0.2], [-0.04, 0.13], [-0.012, 0.06], [-0.01, 0]] as const) {
    pen.lineTo((peak + dx) * w, (top + dy) * h);
  }
  pen.fill();
  // 湖面：倒影與一條一條的波光。
  const lake = pen.createLinearGradient(0, h * 0.8, 0, h);
  lake.addColorStop(0, '#e0567a');
  lake.addColorStop(1, '#2a1c5a');
  pen.fillStyle = lake;
  pen.fillRect(0, h * 0.8, w, h * 0.2);
  for (let wave = 0; wave < 34; wave += 1) {
    fillBox(pen, wave % 3 === 0 ? 'rgba(255,220,150,.7)' : 'rgba(30,18,70,.4)', w * rng(), h * (0.81 + 0.18 * rng()), w * (0.03 + 0.09 * rng()), Math.max(1, h * 0.007));
  }
  spread(pen, 'ネオン東京', [w * 0.1, h * 0.05, w * 0.8, h * 0.24], { color: '#ffffff', outline: '#c81e78', outlineWidth: 0.1 });
  // 一塊一塊螢幕拼起來的縫。
  for (let seam = 1; seam < 10; seam += 1) {
    fillBox(pen, 'rgba(8,6,24,.2)', (seam / 10) * w, 0, 1, h);
  }
  for (let seam = 1; seam < 7; seam += 1) {
    fillBox(pen, 'rgba(8,6,24,.2)', 0, (seam / 7) * h, w, 1);
  }
};
const ticker: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0b0906', 0, 0, w, h);
  write(pen, '23:47', [w * 0.02, h * 0.1, w * 0.15, h * 0.82], { color: '#ff9a1e' });
  write(pen, '雨 18℃', [w * 0.2, h * 0.1, w * 0.2, h * 0.82], { color: '#6ad4ff' });
  write(pen, '次の信号で左へ', [w * 0.45, h * 0.08, w * 0.52, h * 0.86], { color: '#ffb42e' });
  // 一顆一顆的燈。
  for (let x = 0; x < w; x += 4) {
    fillBox(pen, 'rgba(11,9,6,.42)', x, 0, 1, h);
  }
  for (let y = 0; y < h; y += 4) {
    fillBox(pen, 'rgba(11,9,6,.42)', 0, y, w, 1);
  }
};
/** 左邊的小螢幕：夏の新曲。 */
const summerSong: SignPainter = (pen, w, h) => {
  const sea = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#18b0e8'], [0.55, '#8ae6f0'], [0.56, '#1478c8'], [1, '#0a3a8a']] as const) {
    sea.addColorStop(stop, color);
  }
  pen.fillStyle = sea;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#ffffff';
  for (const [x, y, r] of [[0.12, 0.42, 0.13], [0.22, 0.36, 0.17], [0.34, 0.44, 0.12], [0.86, 0.46, 0.12], [0.95, 0.4, 0.15]] as const) {
    pen.beginPath();
    pen.arc(x * w, y * h, r * h, 0, Math.PI * 2);
    pen.fill();
  }
  spread(pen, '夏の新曲', [w * 0.08, h * 0.08, w * 0.84, h * 0.4], { color: '#ff3a7a', outline: '#ffffff', outlineWidth: 0.16 });
  write(pen, '7月7日 発売', [w * 0.2, h * 0.66, w * 0.6, h * 0.22], { color: '#ffffff' });
};
/** 右邊的大看板：放射狀的橘黃、紅字。 */
const bigSale: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffc81c', 0, 0, w, h);
  for (let ray = 0; ray < 18; ray += 1) {
    const [from, to] = [(ray / 18) * Math.PI * 2, ((ray + 0.5) / 18) * Math.PI * 2];
    pen.fillStyle = '#ff8a14';
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.52);
    pen.lineTo(w / 2 + w * Math.cos(from), h * 0.52 + w * Math.sin(from));
    pen.lineTo(w / 2 + w * Math.cos(to), h * 0.52 + w * Math.sin(to));
    pen.fill();
  }
  spread(pen, '大売り出し', [w * 0.05, h * 0.2, w * 0.9, h * 0.46], { color: '#d8160e', outline: '#fff8e0', outlineWidth: 0.16 });
  fillBox(pen, '#d8160e', 0, h * 0.78, w, h * 0.22);
  write(pen, '全品 半額　七日まで', [w * 0.12, h * 0.8, w * 0.76, h * 0.17], { color: '#fff27a' });
  write(pen, '夏の', [w * 0.05, h * 0.04, w * 0.18, h * 0.16], { color: '#a01008' });
  washed(pen, w, h, 7);
};

// ── 大樓 ─────────────────────────────────────────────────────────────────

/** 每一棟的左右、正面、後面、下緣、頂。 */
export const TOWERS = [
  [-44, 20, TOWER_FRONT, -250, 0, 114], [24, 78, TOWER_FRONT, -250, 0, 95], [28, 74, -206, -250, 95, 137], [82, 138, TOWER_FRONT, -250, 0, 140],
] as const;
/** 大螢幕與跑馬燈的框。 */
const [SCREEN, TICKER] = [[26.4, 75.6, 46.6, 80.6], [26.4, 75.6, 39.6, 43.8]] as const;

/** 一格一格直排的燈箱，正面朝南。 */
function column(build: Build, x: number, y: number, names: readonly (keyof typeof TENANTS)[]): void {
  names.forEach((name, index) => {
    const bottom = y + index * 6.1;
    board(build, [x, x + 4.7, bottom, bottom + 5.4], TOWER_FRONT, TENANTS[name], { glow: name === 'vacant' ? 0.5 : 1.5, px: 13, deep: 1.1 });
  });
}

export function towers(build: Build): void {
  const { parts, faces, options, low } = build;
  const paint = ([x0, x1, y0, y1]: readonly [number, number, number, number], z: number, look: SignPainter, px: number): void => {
    const size = [x1 - x0, y1 - y0] as const;
    faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint: look, glow: 1, px });
  };
  paint([-44, 20, 30, 114], TOWER_FRONT + 0.3, leftFacade, 6.5);
  paint([28, 74, 95.6, 136.6], -205.7, crownFacade, 7);
  paint([82, 138, 34, 140], TOWER_FRONT + 0.3, rightFacade, 6.5);
  paint([24, 78, 81.6, 95], TOWER_FRONT + 0.3, terraceWall, 8);
  // 屋頂啤酒園的一串燈泡。
  for (let bulb = 0; bulb < (low ? 9 : 26); bulb += 1) {
    const x = 25 + (52 * bulb) / (low ? 8 : 25);
    const glass = only(block(x - 0.2, x + 0.2, 97.4, 97.9, TOWER_FRONT - 0.6, TOWER_FRONT - 0.2, 0xffffff), 'front');
    parts.inside.push(glowing(glass, options.lampsLit ? [4.4, 2.9, 1.2] : [0.6, 0.5, 0.4]));
  }
  // 正中間那一棟：螢幕四周的牆面磚，分得夠細，螢幕的光才有漸層。
  parts.enamel.push(sheet(24, 78, 30, 95, TOWER_FRONT, 0x565a66, low ? 6 : 12, low ? 8 : 14));
  for (const [x0, x1, front, back, base, top] of TOWERS) {
    parts.stucco.push(only(block(x0, x1, base, top - 0.4, back, front, 0x3c3f48), 'left', 'right', 'back'));
    // 樓板邊上的線腳與女兒牆。
    placed(build, 180, [0, 0, front], (side) => {
      const things = { house: [x0 + 4, x0 + 16, -34, -22, 9], tank: [x1 - 9, -30], units: [x0 + 20, -12, 4] } as const;
      roofTop({ ...side, low: true }, { x0, x1, back: back - front, top, skin: 'stucco', color: 0x4a4d56, ...things });
    });
  }
  for (let floor = 0; floor < 8; floor += 1) {
    parts.stucco.push(only(block(-44.2, 20.2, 114 - (floor + 1) * 10.6 + 0.6, 114 - (floor + 1) * 10.6 + 1.3, TOWER_FRONT, TOWER_FRONT + 1, 0x4a4c56), 'front', 'up', 'down'));
  }
  for (const x of [82.4, ...every(83.2, 7.4, 1.6, 6).map(([, right]) => right + 0.8)]) {
    parts.stucco.push(only(block(x - 0.45, x + 0.45, 34, 139.6, TOWER_FRONT, TOWER_FRONT + 1.2, 0x5a5048), 'front', 'left', 'right'));
  }
  // 大螢幕：框、底下的檢修走道、跑馬燈。
  board(build, SCREEN, TOWER_FRONT, fujiScreen, { glow: 1.45, px: 14, deep: 2.6, frame: 0x14151b, always: true });
  board(build, TICKER, TOWER_FRONT, ticker, { glow: 1.6, px: 14, deep: 2.2, frame: 0x14151b, always: true });
  const [walk, out] = [45.2, TOWER_FRONT + 5];
  parts.trim.push(only(block(25.4, 76.6, walk - 0.3, walk, TOWER_FRONT, out, 0x4a4d54), 'front', 'left', 'right', 'up', 'down'));
  for (let post = 0; post <= (low ? 6 : 20); post += 1) {
    const x = 25.6 + (50.8 * post) / (low ? 6 : 20);
    parts.trim.push(only(block(x - 0.1, x + 0.1, walk, walk + 2.6, out - 0.2, out, 0x6a6e76), 'front', 'left', 'right'));
  }
  parts.trim.push(only(block(25.4, 76.6, walk + 2.5, walk + 2.7, out - 0.25, out + 0.05, 0x6a6e76), 'front', 'up', 'down'));
  const rim = [[25.9, 46.1], [76.1, 46.1], [76.1, 81.1], [25.9, 81.1]] as const;
  neonTube(build, rim.map(([x, y]) => [x, y, TOWER_FRONT + 2.8] as const), 'violet', 0.24, true);
  // 左右兩塊看板。
  board(build, [-5, 17.4, 46.4, 62.4], TOWER_FRONT, summerSong, { glow: 1, px: 12, deep: 2, always: true });
  board(build, [83.8, 122.8, 51.6, 76.4], TOWER_FRONT, bigSale, { glow: 1.15, px: 12, deep: 1.8 });
  placed(build, 180, [0, 0, TOWER_FRONT], (side) => {
    spotlights(side, [84.6, 122], 76.7, 1.6, low ? 4 : 7);
  });
  for (let brace = 0; brace < (low ? 0 : 5); brace += 1) {
    const x = 86 + brace * 8.7;
    parts.trim.push(only(bar([x, 46.8, TOWER_FRONT + 0.2], [x, 51.4, TOWER_FRONT + 1.7], 0.3, 0x5a5048), 'left', 'right', 'up', 'down'));
  }
  column(build, 13.4, 66.6, ['izakaya', 'sauna', 'mahjong', 'english', 'fortune', 'karaoke', 'vacant']);
  column(build, 84.2, 82.4, ['yakiniku', 'comics', 'dentist', 'bar', 'sushi', 'school', 'travel', 'vacant']);
  // 屋頂角落的紅色航空警示燈。
  for (const [x, y, z] of [[29, 138.4, -207], [73, 138.4, -207], [83, 141.4, -197], [137, 141.4, -197], [-43, 115.4, -197]] as const) {
    const lamp = only(block(x - 0.45, x + 0.45, y, y + 1, z - 0.45, z + 0.45, 0xffffff), 'front', 'left', 'right', 'up');
    parts.inside.push(glowing(lamp, options.lampsLit ? [2.6, 0.05, 0.02] : [0.6, 0.1, 0.08]));
  }
}
