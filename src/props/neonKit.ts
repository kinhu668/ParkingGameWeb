// 5-4 東京夜街的大樓共用的零件（西側 neonWest*.ts，東側照樣用）：一層一層的牆與帶狀窗、窗裡的房間、小磚、
// 室外機、管線、鐵梯、屋頂。招牌在 neonSigns.ts。
// 都朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊；別的方向用 placed() 轉過去。單位是英尺。
import { DoubleSide, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { createRng } from '../core/rng';
import { degToRad } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { glowing, item, plain, type Rgb } from './interiorKit';
import { fillBox, flat, type SignFace, type SignPainter } from './japanSigns';
import { bar, block, only, shade, type BoxFace, type Point } from './partShapes';
import { addParts, createParts, joint, louver, panel, shell, stain, wall, type BuildingOptions, type Opening, type Parts } from './storefrontKit';
import { pipe } from './tubes';

/** 正在做的東西：零件與招牌往哪裡放、畫質。 */
export interface Build {
  readonly parts: Parts;
  readonly faces: SignFace[];
  readonly options: BuildingOptions;
  readonly low: boolean;
}

export const createBuild = (options: BuildingOptions): Build => ({ parts: createParts(), faces: [], options, low: options.detail === 'low' });

/** 朝 +Z 做好的東西轉到朝 facingDeg（0 = −Z、90 = +X、180 = +Z、270 = −X），原點搬到 (x, y, z)。 */
export function placed(build: Build, facingDeg: number, [x, y, z]: Point, make: (side: Build) => void): void {
  const side = createBuild(build.options);
  make(side);
  const move = (piece: BufferGeometry): BufferGeometry => piece.rotateY(degToRad(180 - facingDeg)).translate(x, y, z);
  addParts(build.parts, side.parts, move);
  build.faces.push(...side.faces.map((face) => ({ ...face, shape: move(face.shape) })));
}

/** 老大樓的小磚：磚的紋路縮小一半，釉面淋了雨會反光。用 resurface 換掉 brick。 */
export const smallTiles = (): MeshStandardMaterial =>
  Object.assign(
    createScenerySurface('brick', { color: 0xffffff, tileM: 0.62, roughness: 0.5, normalScale: 0.55, overlayTint: 0.5, parameters: { vertexColors: true } }),
    { shadowSide: DoubleSide },
  );

export const dim = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

/** 自己發光的一片：每個頂點多亮由位置決定。 */
export function shaded(geometry: BufferGeometry, light: (x: number, y: number, z: number) => Rgb): BufferGeometry {
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    colors.setXYZ(index, ...(light(positions.getX(index), positions.getY(index), positions.getZ(index)) as [number, number, number]));
  }
  return plain(geometry);
}

// ── 窗裡 ─────────────────────────────────────────────────────────────────

/** 玻璃比牆面退多少；低畫質幾乎貼平，窗洞四周的側面就不用畫。 */
const revealOf = (low: boolean): number => (low ? 0.06 : 0.45);
/** 窗裡的畫一律這麼大，貼上去再拉成窗格的大小。 */
const PANE: SignFace['size'] = [3.6, 5.6];

/** 百葉簾：燈光從一片一片的縫裡漏出來。 */
const blinds = (gap: string, slat: string): SignPainter => (pen, w, h) => {
  fillBox(pen, gap, 0, 0, w, h);
  const count = 24;
  for (let row = 0; row < count; row += 1) {
    fillBox(pen, slat, 0, (row / count) * h, w, (h / count) * (row % 7 === 3 ? 0.5 : 0.74));
  }
  for (const x of [0.22, 0.78]) {
    fillBox(pen, 'rgba(30,24,16,.5)', x * w, 0, 1, h);
  }
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(255,255,255,.16)');
  fade.addColorStop(1, 'rgba(10,8,6,.5)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
};
/** 拉上的窗簾，中間沒拉攏。 */
const curtain: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffe2ae', 0, 0, w, h);
  const folds = 13;
  for (let fold = 0; fold < folds; fold += 1) {
    if (fold !== 6) {
      fillBox(pen, fold % 2 === 0 ? '#b98a56' : '#8c6238', (fold / folds) * w, 0, w / folds + 1, h);
    }
  }
  const fade = pen.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(255,226,170,.35)');
  fade.addColorStop(1, 'rgba(20,10,4,.45)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
};
/** 貨堆到窗邊：紙箱的背影，上面還看得到天花板的燈。 */
const cartons: SignPainter = (pen, w, h) => {
  fillBox(pen, '#8d9484', 0, 0, w, h);
  fillBox(pen, '#fbfff2', w * 0.08, h * 0.05, w * 0.84, h * 0.05);
  const rng = createRng(77);
  for (let row = 0; row < 4; row += 1) {
    for (let x = -0.1 * rng(); x < 1; ) {
      const wide = 0.26 + 0.22 * rng();
      const tone = 34 + 34 * rng();
      if (row < 3 || rng() < 0.5) {
        fillBox(pen, `rgb(${tone * 1.7},${tone * 1.25},${tone * 0.8})`, x * w, h * (0.8 - row * 0.19), wide * w - 1, h * 0.2);
        fillBox(pen, 'rgba(210,190,140,.25)', (x + wide / 2 - 0.02) * w, h * (0.8 - row * 0.19), w * 0.04, h * 0.2);
      }
      x += wide;
    }
  }
};
/** 包廂的窗：貼了深色的膜，裡面的彩燈暈開。 */
const film: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1c1030', 0, 0, w, h);
  const spots = [['#ff4a9a', 0.25, 0.3, 0.6], ['#4a7aff', 0.8, 0.55, 0.7], ['#a04aff', 0.45, 0.85, 0.6]] as const;
  for (const [color, x, y, radius] of spots) {
    const glow = pen.createRadialGradient(x * w, y * h, 0, x * w, y * h, radius * w);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(28,16,48,0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
  }
};
/** 高的樓層用畫的辦公室：從街上往上看是天花板，一排一排的燈管越遠越短，窗邊是櫃子與盆栽的背影。 */
const office = (seed: number): SignPainter => (pen, w, h) => {
  const rng = createRng(seed);
  const air = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#b9c9c6'], [0.5, '#8d9f9e'], [0.52, '#7b8b88'], [1, '#3c4746']] as const) {
    air.addColorStop(stop, color);
  }
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  for (const [y, half, tall] of [[0.07, 0.62, 0.085], [0.24, 0.46, 0.055], [0.37, 0.36, 0.035]] as const) {
    if (rng() > 0.14) {
      fillBox(pen, '#fbfff8', (0.5 - half + 0.1 * rng()) * w, y * h, 2 * half * w, tall * h);
    }
  }
  for (let x = -0.1 * rng(); x < 1; ) {
    const [wide, tall] = [0.12 + 0.24 * rng(), 0.12 + 0.24 * rng()];
    const tone = 26 + 30 * rng();
    fillBox(pen, `rgb(${tone},${tone * 1.1},${tone * 1.12})`, x * w, h * (1 - tall), wide * w + 1, tall * h);
    x += wide;
  }
};
/** 暖色的店：垂下來的燈，靠窗坐著的人只看得到頭與肩膀的影子。 */
const dining = (seed: number): SignPainter => (pen, w, h) => {
  const rng = createRng(seed);
  const air = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#8a5a2a'], [0.35, '#e0a04c'], [0.75, '#b87432'], [1, '#4a2a12']] as const) {
    air.addColorStop(stop, color);
  }
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  for (let lamp = 0; lamp < 2; lamp += 1) {
    const [x, y] = [(0.26 + 0.48 * lamp + 0.1 * (rng() - 0.5)) * w, (0.2 + 0.08 * rng()) * h];
    fillBox(pen, '#2a1a10', x - 0.5, 0, 1, y);
    pen.fillStyle = '#fff4cf';
    pen.beginPath();
    pen.arc(x, y, w * 0.075, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#1c100a';
  for (const at of rng() < 0.35 ? [0.5] : [0.27, 0.74]) {
    const [x, y] = [(at + 0.08 * (rng() - 0.5)) * w, (0.66 + 0.06 * rng()) * h];
    pen.beginPath();
    pen.arc(x, y, w * 0.085, 0, Math.PI * 2);
    pen.ellipse(x, y + h * 0.17, w * 0.19, h * 0.11, 0, 0, Math.PI * 2);
    pen.fill();
  }
  fillBox(pen, '#1c100a', 0, h * 0.84, w, h * 0.16);
};
/** 旅館的房間：紗簾拉了一半，後面一盞檯燈。 */
const bedroom: SignPainter = (pen, w, h) => {
  fillBox(pen, '#6e4c2c', 0, 0, w, h);
  const lamp = pen.createRadialGradient(w * 0.68, h * 0.55, 0, w * 0.68, h * 0.55, w * 0.7);
  lamp.addColorStop(0, '#fff0c0');
  lamp.addColorStop(1, 'rgba(110,76,44,0)');
  pen.fillStyle = lamp;
  pen.fillRect(0, 0, w, h);
  for (let fold = 0; fold < 7; fold += 1) {
    fillBox(pen, fold % 2 === 0 ? 'rgba(236,214,176,.92)' : 'rgba(196,166,120,.92)', (fold / 7) * w * 0.52, 0, (w * 0.52) / 7 + 1, h);
  }
};
/** 每一種窗有幾張畫，相鄰的輪著用。 */
const PAINTED: Readonly<Record<string, readonly [paints: readonly SignPainter[], glow: number]>> = {
  B: [[blinds('#ffe6b4', '#a98d62')], 0.85],
  S: [[blinds('#f4fbff', '#8fa3ad')], 0.8],
  C: [[curtain], 0.8],
  X: [[cartons], 0.55],
  F: [[film], 1.3],
  o: [[office(3), office(8), office(21)], 1],
  w: [[dining(5), dining(12), dining(19)], 1.05],
  h: [[bedroom], 0.85],
};

/** 開著燈的房間：從街上往上看，看到的多半是天花板與一排一排的燈。O 是辦公室，W 是暖色的店。 */
function room({ parts, low, options }: Build, [x0, x1]: readonly [number, number], [floor, sill, head]: Point, life: string, seed: number): void {
  const rng = createRng(seed);
  const [front, back, ceiling] = [-revealOf(low) - 0.12, -12.5, head + 0.5];
  const warm = life === 'W';
  const power = (options.lampsLit ? 1 : 0.3) * (0.8 + 0.4 * rng());
  const [air, lamp]: readonly [Rgb, Rgb] = warm ? [[0.62, 0.33, 0.12], [3, 1.9, 0.85]] : [[0.5, 0.6, 0.62], [2.5, 2.8, 2.75]];
  // 靠窗的地方吃不到裡面的燈，暗一點。
  const face = (geometry: BufferGeometry, by: number): void => {
    parts.inside.push(shaded(geometry, (_x, _y, z) => dim(air, power * by * (z > front - 0.5 ? 0.55 : 1))));
  };
  face(only(block(x0, x1, ceiling, ceiling + 0.1, back, front, 0), 'down'), 1);
  face(only(block(x0, x1, floor, ceiling, back - 0.1, back, 0), 'front'), 0.8);
  face(only(block(x0 - 0.1, x0, floor, ceiling, back, front, 0), 'right'), 0.62);
  face(only(block(x1, x1 + 0.1, floor, ceiling, back, front, 0), 'left'), 0.62);
  face(only(block(x0, x1, floor, floor + 0.05, back, front, 0), 'up'), 0.3);
  const wide = x1 - x0;
  const columns = low ? 1 : Math.max(1, Math.round(wide / 5.2));
  for (const depth of low ? [3.5, 9] : [2.6, 6, 9.6]) {
    for (let column = 0; column < columns; column += 1) {
      const [middle, half] = [x0 + (wide * (column + 0.5)) / columns, (wide / columns) * (warm ? 0.09 : 0.36)];
      const drop = warm ? 1.6 : 0.03;
      // 偶爾有一支不亮。
      if (low || rng() > 0.12) {
        const bottom = ceiling - drop;
        const fixture = block(middle - half, middle + half, bottom, bottom + (warm ? 0.5 : 0.02), -depth - 0.4, -depth + 0.4, 0xffffff);
        parts.inside.push(glowing(only(fixture, 'down', ...(warm ? (['front'] as const) : [])), dim(lamp, power)));
      }
    }
  }
  if (low) {
    return;
  }
  // 窗邊的矮櫃與上面的東西：檔案夾、紙箱、盆栽。
  const shelf = sill + 0.1;
  parts.inside.push(shaded(item(x0, x1, floor, shelf, front - 1.6, front - 0.15, 0), () => dim(air, 0.22 * power)));
  for (let x = x0 + 0.3; x < x1 - 1; x += 0.9 + 1.6 * rng()) {
    if (rng() < 0.6) {
      const tone = 0.16 + 0.3 * rng();
      const hue: Rgb = [tone * (0.8 + 0.6 * rng()), tone * (0.8 + 0.4 * rng()), tone * (0.7 + 0.5 * rng())];
      parts.inside.push(shaded(item(x, x + 0.5 + 0.5 * rng(), shelf, shelf + 0.5 + 1.1 * rng(), front - 1.3, front - 0.3, 0), () => dim(hue, power)));
    }
  }
}

/** 窗格裡貼一張畫（簾子、色膜、窗上的大字）；out 是比玻璃退多少。 */
export function paneFace({ faces, low }: Build, [x0, x1, y0, y1]: Opening, paint: SignPainter, glow: number, { size = PANE, px = 16, back = 0.1 } = {}): void {
  faces.push({ size, shape: flat([x1 - x0, y1 - y0], [(x0 + x1) / 2, (y0 + y1) / 2, -revealOf(low) - back]), paint, glow, px });
}

/**
 * 一個窗洞：玻璃、直框與橫框、每一格後面的樣子。lives 一格一個字：O 辦公室、W 店、B 暖的百葉簾、S 白的、C 窗簾、X 紙箱、F 色膜、. 關燈；
 * 高的樓層用畫的就夠：o 辦公室、w 店、h 旅館的房間。
 */
export function windowBand(build: Build, [x0, x1, y0, y1]: Opening, floor: number, lives: string, frame: number, seed: number): void {
  const { parts, low } = build;
  const z = -revealOf(low);
  const cells = [...lives];
  const at = (cell: number): number => x0 + ((x1 - x0) * cell) / cells.length;
  parts.glass.push(panel(x0, x1, y0, y1, z, 0xffffff));
  for (let from = 0; from < cells.length; ) {
    const life = cells[from] ?? '.';
    let to = from + 1;
    // 相鄰的同一種是同一間；簾子一格一片。
    while (cells[to] === life && PAINTED[life] === undefined) {
      to += 1;
    }
    const [paints, glow] = PAINTED[life] ?? [[], 0];
    const paint = paints[(seed + from) % paints.length];
    if (paint !== undefined) {
      paneFace(build, [at(from), at(to), y0, y1], paint, glow * (0.7 + 0.45 * createRng(seed + from)()));
    } else if (life === '.') {
      parts.enamel.push(panel(at(from), at(to), y0, y1, z - 0.3, 0x0b0f14));
    } else {
      room(build, [at(from), at(to)], [floor, y0, y1], life, seed * 7 + from);
    }
    from = to;
  }
  const sides: readonly BoxFace[] = low ? ['front'] : ['front', 'left', 'right'];
  for (let cell = 0; cell <= cells.length; cell += 1) {
    parts.trim.push(only(block(at(cell) - 0.08, at(cell) + 0.08, y0, y1, z - 0.06, z + 0.14, frame), ...sides));
  }
  for (const y of low ? [] : [y0 + 0.08, y0 + 1.5, y1 - 0.08]) {
    parts.trim.push(only(block(x0, x1, y - 0.08, y + 0.08, z - 0.05, z + 0.1, frame), 'front', 'up'));
  }
}

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 二樓以上的一片牆：每一層一條窗，窗與窗之間是磚或灰泥。 */
export interface Front {
  readonly x0: number;
  readonly x1: number;
  readonly skin: 'brick' | 'stucco' | 'stone' | 'enamel';
  readonly color: number;
  /** 從多高開始、每一層多高、窗台與窗頂離樓板多高。 */
  readonly from: number;
  readonly storey: number;
  readonly window: readonly [sill: number, head: number];
  /** 窗洞的左右；每一層都一樣。 */
  readonly bays: readonly (readonly [x0: number, x1: number])[];
  readonly frame: number;
  /** 由下往上一層一個字串（windowBand 的 lives），窗洞之間用空格分開；- = 那裡沒有窗，空字串 = 整層沒有窗。 */
  readonly lives: readonly string[];
  /** 牆頂；最後一層以上到這裡是女兒牆。 */
  readonly top: number;
  readonly seed: number;
}

/** 晚上的光是從街上來的：40 ft 以上的牆越高越暗（燈光只算到那裡，再上去都是同一個亮度）。 */
const streetFade = (y: number, lampsLit: boolean): number => (lampsLit ? 1 - 0.55 * Math.min(1, Math.max(0, (y - 38) / 60)) : 1);

/** 二樓以上的一整面牆：一層一層的牆、窗框、窗台與窗裡的東西；直柱（pier）、招牌與屋頂（roofTop）另外加。 */
export function storeys(build: Build, { x0, x1, skin, color, from, storey, window: [sill, head], bays, frame, lives, top, seed }: Front): void {
  const { parts, low } = build;
  /** 低畫質的一層：窗的上下各一條、窗與窗之間各一塊。 */
  const plain = (y: number, holes: readonly Opening[], tone: number): BufferGeometry[] => [
    panel(x0, x1, y, holes.length === 0 ? y + storey : y + sill, 0, tone),
    ...(holes.length === 0 ? [] : [panel(x0, x1, y + head, y + storey, 0, tone)]),
    ...holes.map(([left], index) => panel(holes[index - 1]?.[1] ?? x0, left, y + sill, y + head, 0, tone)),
    ...holes.slice(-1).map(([, right]) => panel(right, x1, y + sill, y + head, 0, tone)),
  ];
  const rng = createRng(seed);
  lives.forEach((life, index) => {
    const y = from + index * storey;
    const tone = shade(color, (0.95 + 0.1 * rng()) * streetFade(y, build.options.lampsLit));
    const rows = life.split(' ');
    const openings = bays.flatMap(([left, right], bay) => {
      const cells = rows[bay] ?? '';
      return cells === '' || cells === '-' ? [] : [{ hole: [left, right, y + sill, y + head] as const, cells, bay }];
    });
    const holes = openings.map(({ hole }) => hole);
    parts[skin].push(...(low ? plain(y, holes, tone) : [wall([x0, x1, y, y + storey], 0, tone, holes, revealOf(low))]));
    openings.forEach(({ hole, cells, bay }) => {
      const [left, right, low0] = hole;
      windowBand(build, hole, y, cells, frame, seed + index * 31 + bay * 5);
      // 窗台的鋁板：凸出一點，底下是雨水流過的痕跡。
      parts.trim.push(only(block(left - 0.1, right + 0.1, low0 - 0.12, low0 + 0.015, -revealOf(low), 0.14, shade(frame, 1.15)), 'front', ...(low ? [] : (['up', 'down'] as const))));
      if (!low && y < 62) {
        parts.stains.push(stain((left + right) / 2, right - left, low0 - 0.12, Math.round((right - left) / 2.6), 2.4, 0, seed + index * 11 + bay));
      }
    });
    parts.matte.push(joint(x0, x1, y - 0.04, y + 0.04, 0, tone));
  });
  const last = from + lives.length * storey;
  if (top > last) {
    const tone = shade(color, 0.97 * streetFade(last, build.options.lampsLit));
    parts[skin].push(panel(x0, x1, last, top, 0, tone));
    parts.matte.push(joint(x0, x1, last - 0.04, last + 0.04, 0, tone));
  }
}

/** 凸出牆面的直柱：從 y0 到 y1，一樣越高越暗。 */
export function pier({ parts, options }: Build, skin: Front['skin'], x: number, wide: number, [y0, y1]: readonly [number, number], out: number, color: number): void {
  const post = only(block(x - wide / 2, x + wide / 2, y0, y1, 0, out, color), 'front', 'left', 'right', 'up', 'down');
  const [positions, colors] = [post.getAttribute('position'), post.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const fade = streetFade(positions.getY(index), options.lampsLit);
    colors.setXYZ(index, colors.getX(index) * fade, colors.getY(index) * fade, colors.getZ(index) * fade);
  }
  parts[skin].push(post);
}

// ── 牆上的設備 ───────────────────────────────────────────────────────────

/** 室外機的正面：風扇的鐵網、右邊的檢修蓋、淋雨的髒痕。 */
const unitFront: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c6c3b6', 0, 0, w, h);
  const [x, y, radius] = [w * 0.37, h * 0.52, h * 0.42];
  pen.lineWidth = Math.max(1, h * 0.012);
  const circle = (r: number): void => {
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
  };
  circle(radius);
  pen.fillStyle = '#202427';
  pen.fill();
  pen.strokeStyle = '#8f8d83';
  for (let ring = 1; ring <= 6; ring += 1) {
    circle((radius * ring) / 6);
    pen.stroke();
  }
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = (spoke * Math.PI) / 4;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
    pen.stroke();
  }
  fillBox(pen, 'rgba(60,58,50,.6)', w * 0.755, h * 0.04, Math.max(1, w * 0.008), h * 0.92);
  fillBox(pen, '#e6e3d8', w * 0.8, h * 0.14, w * 0.14, h * 0.12);
  for (const [at, wide] of [[0.1, 0.05], [0.62, 0.07], [0.86, 0.04]] as const) {
    fillBox(pen, 'rgba(70,58,40,.22)', w * at, 0, w * wide, h);
  }
};

/** 分離式冷氣的室外機：[x, y, z] 是背面底邊的中間，朝 +Z；hung = 掛在牆上的角架，包著膠帶的冷媒管沿著牆往上。 */
export function airUnit({ parts, faces, low }: Build, [x, y, z]: Point, hung = true): void {
  const [half, back, front, top] = [1.31, z + 0.25, z + 1.2, y + 1.9];
  parts.metal.push(only(block(x - half, x + half, y + 0.12, top, back, front, 0xc6c3b6), 'left', 'right', 'up', ...(low ? [] : (['down'] as const))));
  faces.push({ size: [2.62, 1.78], shape: flat([2.62, 1.78], [x, y + 1.01, front + 0.005]), paint: unitFront, px: 44 });
  if (low) {
    return;
  }
  parts.matte.push(
    only(block(x + half - 0.35, x + half - 0.12, y + 0.7, top + (hung ? 2.2 : 0.4), z, z + 0.2, 0xb9b4a4), 'front', 'left', 'right'),
    only(block(x + half - 0.35, x + half - 0.12, y + 0.7, y + 0.92, z + 0.2, back, 0xb9b4a4), 'right', 'up'),
  );
  if (hung) {
    for (const side of [-0.95, 0.95]) {
      parts.trim.push(
        only(block(x + side - 0.06, x + side + 0.06, y, y + 0.12, z, front + 0.1, 0x7d8184), 'front', 'left', 'right', 'down'),
        only(bar([x + side, y - 0.9, z + 0.05], [x + side, y, front - 0.15], 0.09, 0x7d8184), 'left', 'right', 'up', 'down'),
      );
    }
  }
}

/** 沿著牆走的管子：排水、瓦斯、電線管；high 每隔一段有固定環。 */
export function pipeRun({ parts, low }: Build, points: readonly Point[], radius: number, color: number, straps: readonly Point[] = []): void {
  parts.metal.push(pipe(points, radius, color, low ? 4 : 7, 'open'));
  for (const [x, y, z] of low ? [] : straps) {
    parts.metal.push(only(block(x - radius - 0.12, x + radius + 0.12, y - 0.06, y + 0.06, 0, z + radius + 0.02, shade(color, 0.8)), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 貼著牆的方形風管：餐廳的油煙從這裡上屋頂。 */
export function duct({ parts, low }: Build, x: number, [y0, y1]: readonly [number, number], wide: number, out: number): void {
  const zinc = 0x9aa0a3;
  parts.metal.push(only(block(x - wide / 2, x + wide / 2, y0, y1, 0.15, 0.15 + out, zinc), 'front', 'left', 'right', 'up', 'down'));
  for (let y = y0 + 3.2; !low && y < y1; y += 4) {
    parts.metal.push(only(block(x - wide / 2 - 0.08, x + wide / 2 + 0.08, y, y + 0.14, 0, 0.24 + out, shade(zinc, 0.82)), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 牆上的排氣罩：不鏽鋼的小盒子，底下是油與雨水流過的痕跡。 */
export function ventHood({ parts, low }: Build, x: number, y: number, seed: number, out = 0.5): void {
  parts.metal.push(only(block(x - 0.42, x + 0.42, y, y + 0.72, 0, out, 0xb7babb), 'front', 'left', 'right', 'up', 'down'));
  if (!low) {
    parts.matte.push(only(block(x - 0.34, x + 0.34, y - 0.01, y, 0.05, out - 0.06, 0x17191a), 'down'));
    parts.stains.push(stain(x, 0.9, y + 0.1, 4, 5.5, 0, seed));
  }
}

/** 鋼製的室外梯，一層折返一次：x0–x1 是整座的寬，從牆往外 out；floors 是每一層平台的高度。 */
export function fireStair({ parts, low }: Build, [x0, x1]: readonly [number, number], out: number, floors: readonly number[], color: number): void {
  const [landing, lane] = [3, out / 2];
  const rail = (from: Point, to: Point, thick: number): void => {
    parts.trim.push(only(bar(from, to, thick, color), 'left', 'right', 'up', 'down'));
  };
  const flight = (ax: number, ay: number, bx: number, by: number, z0: number): void => {
    for (const z of low ? [z0 + lane - 0.1] : [z0 + 0.1, z0 + lane - 0.1]) {
      rail([ax, ay - 0.35, z], [bx, by - 0.35, z], low ? 0.45 : 0.3);
    }
    const steps = low ? 4 : 8;
    for (let step = 0; step < steps; step += 1) {
      const [x, y] = [ax + ((bx - ax) * (step + 0.5)) / steps, ay + ((by - ay) * (step + 0.8)) / steps];
      parts.metal.push(only(block(x - 0.42, x + 0.42, y - 0.09, y, z0 + 0.08, z0 + lane - 0.08, shade(color, 0.85)), 'up', 'front', 'down'));
    }
  };
  floors.slice(0, -1).forEach((y, index) => {
    const next = floors[index + 1] ?? y;
    const middle = (y + next) / 2;
    flight(x0 + landing, y, x1 - landing, middle, lane);
    flight(x1 - landing, middle, x0 + landing, next, 0);
    parts.metal.push(
      only(block(x1 - landing, x1, middle - 0.18, middle, 0, out, shade(color, 0.9)), 'up', 'down', 'front', 'right', 'left'),
      only(block(x0, x0 + landing, next - 0.18, next, 0, out, shade(color, 0.9)), 'up', 'down', 'front', 'right', 'left'),
    );
    for (const lift of low ? [3.4] : [1.8, 3.4]) {
      rail([x0 + landing, y + lift, out], [x1 - landing, middle + lift, out], 0.11);
      rail([x1 - landing, middle + lift, out], [x1, middle + lift, out], 0.11);
      rail([x0, next + lift, out], [x0 + landing, next + lift, out], 0.11);
      rail([x1 - 0.06, middle + lift, 0.05], [x1 - 0.06, middle + lift, out], 0.11);
      rail([x0 + 0.06, next + lift, 0.05], [x0 + 0.06, next + lift, out], 0.11);
    }
    for (const [x, base] of low ? [] : ([[x1 - landing, middle], [x1 - 0.06, middle], [x0 + landing, next], [x0 + 0.06, next]] as const)) {
      rail([x, base, out], [x, base + 3.4, out], 0.11);
    }
  });
  // 外側的兩支柱子從各自最下面的平台開始，平台底下用斜撐撐回牆上。
  const [bottom, second, top] = [floors[0] ?? 0, floors[1] ?? 0, (floors[floors.length - 1] ?? 0) + 3.4];
  const half = (bottom + second) / 2;
  for (const [x, from] of [[x0 + 0.06, bottom], [x1 - 0.06, half]] as const) {
    parts.trim.push(only(block(x - 0.14, x + 0.14, from - 0.18, top, out - 0.28, out, color), 'front', 'left', 'right', 'down'));
  }
  for (const [x, y] of [[x0 + 0.2, bottom], [x0 + landing - 0.2, bottom], [x1 - landing + 0.2, half], [x1 - 0.2, half]] as const) {
    rail([x, y - 3.2, 0.05], [x, y - 0.2, out - 0.3], 0.18);
  }
  // 最下面的平台：欄杆，外側掛著平常收起來的直梯。
  for (const lift of low ? [3.4] : [1.8, 3.4]) {
    rail([x0, bottom + lift, out], [x0 + landing, bottom + lift, out], 0.11);
    rail([x0 + 0.06, bottom + lift, 0.05], [x0 + 0.06, bottom + lift, out], 0.11);
  }
  rail([x0 + landing, bottom, out], [x0 + landing, bottom + 3.4, out], 0.11);
  const [left, right, hung] = [x0 + 0.9, x0 + 2.1, out + 0.14];
  for (const x of [left, right]) {
    rail([x, bottom - 1.4, hung], [x, bottom + 5.2, hung], 0.1);
  }
  for (let y = bottom - 1; !low && y < bottom + 5; y += 1) {
    rail([left, y, hung], [right, y, hung], 0.07);
  }
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

export interface Roof {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  readonly top: number;
  readonly skin: Front['skin'];
  readonly color: number;
  /** 樓梯間（電梯機房）：左右、前後、多高。 */
  readonly house?: readonly [x0: number, x1: number, back: number, front: number, height: number];
  /** 水塔的中心。 */
  readonly tank?: readonly [x: number, z: number];
  /** 一排室外機：從哪裡開始、幾台。 */
  readonly units?: readonly [x: number, z: number, count: number];
}

/** 屋頂：女兒牆、防水層、樓梯間、水塔、一排室外機。 */
export function roofTop(build: Build, { x0, x1, back, top, skin, color, house, tank, units }: Roof): void {
  const { parts, low } = build;
  const deck = top - 3.2;
  shell(parts, parts[skin], { x0, x1, back, front: 0, base: deck, top, deck, color, cap: { height: 0.3, out: 0.1, color: 0x8b8d8a } });
  if (house !== undefined) {
    const [left, right, far, near, height] = house;
    const roof = deck + height;
    parts.stucco.push(only(block(left, right, deck, roof, far, near, shade(color, 1.12)), 'front', 'back', 'left', 'right'));
    parts.gravel.push(only(block(left, right, roof - 0.1, roof, far, near, 0x9d998d), 'up'));
    parts.trim.push(only(block(left - 0.2, right + 0.2, roof, roof + 0.35, far - 0.2, near + 0.2, 0x777a78), 'front', 'back', 'left', 'right', 'up', 'down'));
    placed(build, 180, [left + 2.4, deck, near], (side) => {
      side.parts.trim.push(panel(-1.4, 1.4, 0, 6.8, 0.03, 0x6d7674));
      louver(side.parts, 4, 4.2, 0, 2.2, 1.6, 0x8d9290, build.options.detail);
    });
  }
  if (tank !== undefined) {
    // 玻璃纖維的水塔：一格一格的板，站在鋼架上。
    const [x, z] = tank;
    const [base, half, tall] = [deck + 2.2, 3.1, 6.2];
    const cream = 0xb9b59c;
    parts.enamel.push(only(block(x - half, x + half, base, base + tall, z - half, z + half, cream), 'front', 'back', 'left', 'right', 'up'));
    for (const side of [-1, 1]) {
      const leg = x + side * (half - 0.3);
      parts.metal.push(
        ...[-half + 0.2, half - 0.2].map((dz) => only(block(leg - 0.15, leg + 0.15, deck, base, z + dz - 0.15, z + dz + 0.15, 0x6d7173), 'front', 'back', 'left', 'right')),
      );
    }
    parts.metal.push(only(block(x - half - 0.2, x + half + 0.2, base - 0.3, base, z - half - 0.2, z + half + 0.2, 0x6d7173), 'front', 'back', 'left', 'right'));
    const [edge, seams] = [half + 0.05, shade(cream, 0.72)];
    for (const seam of low ? [] : [-half / 3, half / 3]) {
      const level = base + tall / 2 + seam;
      parts.matte.push(
        only(block(x + seam - 0.05, x + seam + 0.05, base, base + tall, z - edge, z + edge, seams), 'front', 'back', 'up'),
        only(block(x - edge, x + edge, base, base + tall, z + seam - 0.05, z + seam + 0.05, seams), 'left', 'right'),
        only(block(x - edge, x + edge, level - 0.05, level + 0.05, z - edge, z + edge, seams), 'front', 'back', 'left', 'right'),
      );
    }
  }
  if (units !== undefined) {
    const [x, z, count] = units;
    for (let index = 0; index < count; index += 1) {
      airUnit(build, [x + index * 3.1, deck + 0.3, z], false);
    }
    parts.stone.push(only(block(x - 1.6, x + (count - 1) * 3.1 + 1.6, deck, deck + 0.35, z + 0.1, z + 1.3, 0x86837a), 'front', 'left', 'right', 'up'));
  }
}
