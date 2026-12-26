// 電影院（cinemaFront.ts）的招牌：影廳轉角直立的霓虹店名、入口上方滿是燈泡的雨棚與片名看板。
// 用關卡的座標（英尺），y = 0 是柏油。
import { Shape, ShapeGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { bulbs, glowSheet, halfRound, IVORY, neonHalo, neonTube, outOf, OXBLOOD, pointAt, roundedFront, sweep, walkAlong, type NeonColor, type Station } from './cinemaKit';
import { plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import { addParts, createParts, DARK_STEEL, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe, strokesOf } from './tubes';
import { polygons, shade } from './victorianHouse';

type Outline = readonly (readonly [number, number])[];

const MIDNIGHT = 0x0c1119;
const UP = new Vector3(0, 0, 1);

/** 平面上的一片（可以是凹的），朝 +Z。 */
const cutout = (outline: Outline, z: number, color: number): BufferGeometry =>
  tinted(new ShapeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y)))).translate(0, 0, z), color);

/** 輪廓（逆時針）從 z0 拉到 z1 的側面。 */
const rim = (outline: Outline, z0: number, z1: number, color: number): BufferGeometry =>
  polygons(
    outline.map(([x, y], index) => {
      const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [x, y];
      return [new Vector3(x, y, z0), new Vector3(nextX, nextY, z0), new Vector3(nextX, nextY, z1), new Vector3(x, y, z1)];
    }),
    color,
  );

const lineAt = (outline: Outline, z: number): Vector3[] => outline.map(([x, y]) => new Vector3(x, y, z));

/** 立體字，裡面走霓虹管，底板被照亮一圈。 */
function neonLetters(parts: Parts, text: string, x: number, y: number, z: number, height: number, face: number, light: NeonColor, options: BuildingOptions, squeeze = 1): void {
  const shape = (geometry: BufferGeometry): BufferGeometry => geometry.translate(-x, 0, 0).scale(squeeze, 1, 1).translate(x, 0, 0);
  const letters = lettering(text, { x, y, z, height, depth: 0.16, color: face }, options.detail);
  for (const { points, closed } of strokesOf(letters, height * 0.085)) {
    const line = points.map((point) => point.setZ(z + 0.3));
    parts.inside.push(shape(neonTube(line, Math.min(0.075, height * 0.026), light, options, closed)), shape(neonHalo(line, height * 0.55, light, options, UP, 0.28, closed)));
  }
  parts.letters.push(shape(letters));
}

// ── 直立的店名 ───────────────────────────────────────────────────────────

/** 兩面的位置（x）、中線（z）、鐵箱的半寬與半厚。 */
const BLADE = { x: 37.55, z: -11.52, half: 1.3, thick: 0.55 } as const;
/** 箱身從 low 到 high，底下收成圓的，頂上退兩階；月亮在最上面，偏向牆那一邊。 */
const BODY = { low: 16.5, high: 40.9 } as const;
const MOON = { off: 0.5, y: 43.98, radius: 1.86, bite: 1.46, away: 0.79 } as const;

/** 箱子的輪廓，往裡縮 inset。 */
function bladeOutline(inset: number, steps: number): Outline {
  const half = BLADE.half - inset;
  const foot = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = Math.PI * (1 + index / steps);
    return [half * Math.cos(angle), BODY.low + (2.4 - inset) * Math.sin(angle)] as const;
  });
  const [one, two, top] = [0.98 - inset, 0.62 - inset, BODY.high - inset];
  return [...foot, [half, top], [one, top], [one, top + 0.62], [two, top + 0.62], [two, top + 1.2], [-two, top + 1.2], [-two, top + 0.62], [-one, top + 0.62], [-one, top], [-half, top]];
}

/** 弦月：外圈一段圓弧、內圈一段圓弧；north 是牆在這一面的哪一邊。 */
function crescent(north: 1 | -1, inset: number, steps: number): Outline {
  const [radius, bite, away] = [MOON.radius - inset, MOON.bite + inset, MOON.away];
  const horn = Math.acos((bite * bite - radius * radius - away * away) / (2 * radius * away));
  const inner = Math.acos((radius * Math.cos(horn) + away) / bite);
  const arc = (x: number, size: number, from: number, to: number): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, index) => {
      const angle = 0.22 + from + ((to - from) * index) / steps;
      return [x + size * Math.cos(angle), MOON.y + size * Math.sin(angle)];
    });
  const [shiftX, shiftY] = [away * Math.cos(0.22), away * Math.sin(0.22)];
  const points = [...arc(0, radius, -horn, horn), ...arc(-shiftX, bite, inner, -inner).map(([x, y]) => [x, y - shiftY] as [number, number])];
  const placed = points.map(([x, y]) => [north * (x + MOON.off), y] as const);
  return north > 0 ? placed : placed.reverse();
}

/** 其中一面，朝 +Z 做好；north 是牆在右邊（1，東面）還是左邊（−1，西面）。 */
function bladeFace(name: string, north: 1 | -1, options: BuildingOptions): Parts {
  const parts = createParts();
  const low = options.detail === 'low';
  const steps = low ? 6 : 14;
  const face = BLADE.thick;
  parts.enamel.push(cutout(bladeOutline(0, steps), face, MIDNIGHT));
  parts.trim.push(pipe(bladeOutline(0.04, steps).map(([x, y]) => [x, y, face]), 0.075, IVORY, low ? 3 : 5, 'joined'));
  const border = lineAt(bladeOutline(0.2, steps), face + 0.14);
  parts.inside.push(neonTube(border, 0.05, 'sea', options, true), neonHalo(border, 0.36, 'sea', options, UP, 0.12, true));

  // 一個字母一格，從上到下。
  const pitch = 3;
  for (const [index, letter] of [...name].entries()) {
    neonLetters(parts, letter, 0, BODY.high - 0.5 - 2.5 - index * pitch, face, 2.5, 0xa3260f, 'red', options, letter === 'M' ? 0.9 : 1);
  }
  // 底下收尖的地方：三道越來越短的橫線。
  for (const [index, half] of [0.86, 0.62, 0.34].entries()) {
    const y = 16.05 - index * 0.52;
    parts.inside.push(neonTube([new Vector3(-half, y, face + 0.12), new Vector3(half, y, face + 0.12)], 0.05, 'gold', options));
  }

  // 弦月，與它抱著的日晷：圓心、時刻的光芒、斜的晷針。
  const arc = low ? 7 : 22;
  const moon = crescent(north, 0, arc);
  parts.letters.push(cutout(moon, 0.26, 0xd9a43e));
  parts.trim.push(rim(moon, 0, 0.26, shade(IVORY, 0.8)));
  parts.inside.push(neonTube(lineAt(crescent(north, 0.1, arc), 0.36), 0.05, 'white', options, true));
  const [dialX, dialY] = [north * (MOON.off - 0.72), MOON.y - 0.12];
  for (let ray = 0; ray < 7; ray += 1) {
    const angle = Math.PI / 2 + north * (0.5 + ray * 0.36);
    const [from, to] = [0.36, ray % 2 === 0 ? 1.02 : 0.78];
    const at = (reach: number): Vector3 => new Vector3(dialX + reach * Math.cos(angle), dialY + reach * Math.sin(angle), 0.24);
    parts.inside.push(neonTube([at(from), at(to)], 0.04, 'gold', options));
  }
  parts.letters.push(
    cutout(Array.from({ length: low ? 8 : 16 }, (_, index) => [dialX + 0.24 * Math.cos((index * Math.PI) / (low ? 4 : 8)), dialY + 0.24 * Math.sin((index * Math.PI) / (low ? 4 : 8))] as const), 0.22, 0xd9a43e),
    tinted(polygons([[new Vector3(dialX, dialY, 0.24), new Vector3(dialX + north * 0.5, dialY + 0.1, 0.24), new Vector3(dialX + north * 0.34, dialY + 0.95, 0.24)]], 0, new Vector3(dialX, dialY, -1)), 0xf0dcae),
  );
  return parts;
}

/** 轉角的直立招牌：深色的鐵箱，兩面都是霓虹，面街的窄邊一排燈泡。 */
export function bladeSign(parts: Parts, name: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  for (const north of [1, -1] as const) {
    addParts(parts, bladeFace(name, north, options), (piece) => piece.rotateY((north * Math.PI) / 2).translate(BLADE.x, 0, BLADE.z));
  }
  const { x, z, half, thick } = BLADE;
  parts.trim.push(rim(bladeOutline(0, low ? 6 : 14), -thick, thick, OXBLOOD).rotateY(Math.PI / 2).translate(x, 0, z));
  // 低細節的燈泡是一片，斜著朝街口才看得到。
  const [count, out] = low ? [18, new Vector3(0.6, 0, 0.8)] : [32, UP];
  parts.inside.push(
    bulbs(
      Array.from({ length: count }, (_, index) => ({ point: new Vector3(x, BODY.low + 0.4 + ((BODY.high - BODY.low - 0.8) * index) / (count - 1), z + half + (low ? 0.06 : 0)), out })),
      low ? 0.17 : 0.13,
      options,
    ),
  );
  // 接到牆上的鋼架。
  for (const y of [18.4, 25.6, 32.8, 39.6]) {
    parts.metal.push(only(block(x - 0.3, x + 0.3, y, y + 0.3, -13, z - half + 0.02, DARK_STEEL), 'left', 'right', 'up', 'down'), only(block(x - 0.5, x + 0.42, y - 0.35, y + 0.65, -13, -12.94, DARK_STEEL), 'front', 'left', 'right', 'up', 'down'));
  }
}

// ── 雨棚 ─────────────────────────────────────────────────────────────────

const CORNER_FT = 1.8;
/** 看板的上下緣；看板比飾帶退後一點。 */
const BOARD = { low: 15.95, high: 18.05, back: 0.08 } as const;

/** 印在看板與海報上的字：平的，亮度就是顏色。 */
export const printed = (text: string, x: number, y: number, z: number, height: number, color: number, options: BuildingOptions, tracking = 0.13): BufferGeometry =>
  plain(lettering(text, { x, y, z, height, depth: 0, color, tracking }, options.detail));

interface TitleLine {
  readonly text: string;
  readonly y: number;
  readonly height: number;
  readonly color: number;
}

/** 片名看板：乳白的壓克力後面是燈管（中間亮、上下暗），掛字的橫軌，黑的字。朝 +Z，牌面在 z = 0。 */
function letterBoard(x0: number, x1: number, lines: readonly TitleLine[], options: BuildingOptions): Parts {
  const parts = createParts();
  const { low, high } = BOARD;
  const power = options.lampsLit ? 1 : 0.5;
  const columns = Math.max(1, Math.round((x1 - x0) / 4));
  parts.inside.push(
    glowSheet(x0, x1, low, high, 0, columns * 2, options.detail === 'low' ? 2 : 4, (u, v): Rgb => {
      const tone = power * (0.8 + 0.3 * Math.sin(Math.PI * v)) * (Math.round(u * columns * 2) % 2 === 0 ? 0.92 : 1);
      return [1.16 * tone, 1.06 * tone, 0.86 * tone];
    }),
  );
  for (let column = 1; column < columns; column += 1) {
    const x = x0 + ((x1 - x0) * column) / columns;
    parts.inside.push(plain(tinted(cutout([[x - 0.025, low], [x + 0.025, low], [x + 0.025, high], [x - 0.025, high]], 0.012, 0), 0x6d6248)));
  }
  for (const { text, y, height, color } of lines) {
    for (const rail of [y - 0.06, y + height + 0.02]) {
      parts.inside.push(plain(cutout([[x0, rail], [x1, rail], [x1, rail + 0.045], [x0, rail + 0.045]], 0.018, 0x7d7258)));
    }
    parts.inside.push(printed(text, (x0 + x1) / 2, y, 0.05, height, color, options, 0.17));
  }
  parts.trim.push(
    only(block(x0 - 0.12, x0, low, high, -0.1, 0.09, IVORY), 'front', 'left', 'right'),
    only(block(x1, x1 + 0.12, low, high, -0.1, 0.09, IVORY), 'front', 'left', 'right'),
  );
  return parts;
}

/** 雨棚底下：一格一格的淺天花，金色的底，每格幾排燈泡，燈泡四周亮、之間暗。 */
function soffit(parts: Parts, { x0, x1, back, front, base = 0 }: BuildingBlock, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [left, right, far, near] = [x0 + 0.5, x1 - 0.5, back + 0.1, front - 0.5];
  const bays = 12;
  const wide = (right - left) / bays;
  const field = base + 0.3;
  const at: { point: Vector3; out: Vector3 }[] = [];
  // 低細節的燈泡是一片，往下也往街上斜，遠看才是圓的。
  const down = low ? new Vector3(0, -0.7, 0.7).normalize() : new Vector3(0, -1, 0);
  const hang = low ? field - 0.12 : field;
  const [across, deep] = low ? [4, 3] : [5, 4];
  const gold: Rgb = options.lampsLit ? (low ? [0.95, 0.55, 0.2] : [1.7, 0.92, 0.29]) : [0.34, 0.27, 0.16];
  for (let bay = 0; bay < bays; bay += 1) {
    const [a, b] = [left + bay * wide + 0.16, left + (bay + 1) * wide - 0.16];
    const sheet = glowSheet(a, b, far, near, 0, low ? 2 : across * 2, low ? 2 : deep * 2, (u, v): Rgb => {
      const edge = Math.min(1, 2.4 * Math.min(u, 1 - u) + 0.45) * Math.min(1, 2.4 * Math.min(v, 1 - v) + 0.45);
      // 高細節的格線每隔一條穿過燈泡：離燈泡一格就暗一階。
      const away = low || !options.lampsLit ? 0 : [u * across, v * deep].filter((cell) => Math.round(cell * 2) % 2 === 0).length;
      const tone = edge * (1 - 0.34 * away);
      return [gold[0] * tone, gold[1] * tone, gold[2] * tone];
    });
    // 朝 +Z 的面往下翻：原本的 y 變成 z。
    parts.inside.push(sheet.rotateX(Math.PI / 2).translate(0, field, 0));
    for (let column = 0; column < across; column += 1) {
      for (let row = 0; row < deep; row += 1) {
        at.push({ point: new Vector3(a + ((b - a) * (column + 0.5)) / across, hang, far + ((near - far) * (row + 0.5)) / deep), out: down });
      }
    }
  }
  parts.inside.push(bulbs(at, low ? 0.2 : 0.17, options));
  // 格子的樑與四周的框。
  for (let bay = 0; bay <= bays; bay += 1) {
    const x = left + bay * wide;
    parts.enamel.push(only(block(x - 0.16, x + 0.16, base, field, far, near, OXBLOOD), 'left', 'right', 'down'));
  }
  parts.enamel.push(
    only(block(x0 + 0.1, x1 - 0.1, base + 0.01, field, near, front - 0.02, OXBLOOD), 'back', 'down'),
    only(block(x0 + 0.05, left, base + 0.01, field, back, front - 0.3, OXBLOOD), 'right', 'down'),
    only(block(right, x1 - 0.05, base + 0.01, field, back, front - 0.3, OXBLOOD), 'left', 'down'),
  );
}

export interface MarqueeTexts {
  readonly name: string;
  readonly nowPlaying: string;
  /** 正面中間、左、右的片名。 */
  readonly middle: string;
  readonly left: string;
  readonly right: string;
}

/** 句子從第 count 個字後面斷成兩行。 */
const splitAfter = (text: string, count: number): [string, string] => {
  const words = text.split(' ');
  return [words.slice(0, count).join(' '), words.slice(count).join(' ')];
};

/** 入口的雨棚：圓角、上下兩圈燈泡、霓虹線、三面片名看板，頂上立著店名。 */
export function marquee(parts: Parts, box: BuildingBlock, texts: MarqueeTexts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, back, front, base = 0, top } = box;
  const steps = low ? 3 : 8;
  const edge = roundedFront(x0, x1, back, front, CORNER_FT, steps);
  const band = (from: number, to: number, out: number, color: number): BufferGeometry => sweep(edge, [[out, from], [out, to]], color);
  const ledge = (y: number, from: number, to: number, color: number): BufferGeometry => sweep(edge, [[from, y], [to, y]], color);
  // 上下兩道酒紅的飾帶、中間退進去的底；台階朝上與朝下的面也要。
  parts.enamel.push(
    band(base, 15.5, 0, OXBLOOD),
    band(18.5, top, 0, OXBLOOD),
    ledge(15.5, 0, -0.2, shade(OXBLOOD, 0.8)),
    ledge(18.5, -0.2, 0, shade(OXBLOOD, 0.8)),
    band(15.5, 18.5, -0.2, MIDNIGHT),
  );
  for (const y of [base + 0.05, 15.5, 18.5, top - 0.05]) {
    parts.trim.push(sweep(edge, halfRound(0, y, 0.06, low ? 2 : 4), IVORY, true));
  }
  const line = (y: number, out: number): Vector3[] => edge.map((station) => pointAt(station, out, y));
  parts.inside.push(neonTube(line(15.72, -0.05), 0.05, 'red', options), neonTube(line(18.28, -0.05), 0.05, 'sea', options));
  const chasers = walkAlong(edge, low ? 1.8 : 1.1);
  parts.inside.push(
    bulbs(
      [15.27, 18.75].flatMap((y) => chasers.map((station: Station) => ({ point: pointAt(station, 0, y), out: outOf(station) }))),
      low ? 0.17 : 0.13,
      options,
    ),
  );
  // 圓角：橫的圓棱，之間走霓虹線。
  for (const corner of [edge.slice(1, steps + 2), edge.slice(steps + 2, 2 * steps + 3)]) {
    for (const [index, y] of [16.25, 16.75, 17.25, 17.75].entries()) {
      parts.enamel.push(sweep(corner, halfRound(-0.2, y, 0.22, low ? 2 : 5), IVORY, true));
      if (index < 3) {
        parts.inside.push(neonTube(corner.map((station) => pointAt(station, 0.02, y + 0.25)), 0.04, 'gold', options));
      }
    }
  }

  const [ink, red] = [0x070707, 0xa80f0a];
  const onFront = (x: number, half: number, lines: readonly TitleLine[]): void => {
    addParts(parts, letterBoard(-half, half, lines, options), (piece) => piece.translate(x, 0, front - BOARD.back));
  };
  const [leftTop, leftLow] = splitAfter(texts.left, 3);
  onFront(80, 12.6, [{ text: texts.nowPlaying, y: 17.36, height: 0.56, color: red }, { text: texts.middle, y: 16.1, height: 1.06, color: ink }]);
  onFront(56.2, 9.4, [{ text: leftTop, y: 17.1, height: 0.8, color: ink }, { text: leftLow, y: 16.1, height: 0.8, color: ink }]);
  onFront(103.8, 9.4, [{ text: texts.right, y: 16.4, height: 1.2, color: ink }]);
  // 看板之間的柱子：三道直的霓虹。
  for (const x of [66.5, 93.5]) {
    parts.enamel.push(only(block(x - 0.75, x + 0.75, 15.95, 18.05, front - 0.2, front + 0.02, OXBLOOD), 'front', 'left', 'right', 'up', 'down'));
    for (const dx of [-0.4, 0, 0.4]) {
      parts.inside.push(neonTube([new Vector3(x + dx, 16.1, front + 0.08), new Vector3(x + dx, 17.9, front + 0.08)], 0.045, dx === 0 ? 'gold' : 'sea', options));
    }
  }
  const [endTop, endLow] = splitAfter(texts.middle, 2);
  const [endMiddle, endBottom] = splitAfter(endLow, 1);
  for (const side of [1, -1] as const) {
    const board = letterBoard(-1.6, 1.6, [endTop, endMiddle, endBottom].map((text, index) => ({ text, y: 17.42 - index * 0.68, height: 0.5, color: ink })), options);
    addParts(parts, board, (piece) => piece.rotateY((side * Math.PI) / 2).translate(side > 0 ? x1 - BOARD.back : x0 + BOARD.back, 0, -36.95));
  }

  soffit(parts, box, options);
  parts.gravel.push(polygons([edge.map((station) => pointAt(station, 0, top - 0.03))], 0x5b564e, new Vector3((x0 + x1) / 2, 0, (back + front) / 2)));

  // 立在雨棚上的店名與後面的鋼架；四根斜拉桿吊在牆上。
  neonLetters(parts, texts.name, 80, top + 0.7, front - 1.2, 3.3, 0x8c2410, 'red', options);
  for (const y of [top + 0.62, top + 4.06]) {
    parts.metal.push(only(bar([68.9, y, front - 1.3], [91.1, y, front - 1.3], 0.14, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
  for (const x of [70.5, 75.2, 80, 84.8, 89.5]) {
    parts.metal.push(
      only(bar([x, top, front - 1.36], [x, top + 4.1, front - 1.36], 0.16, DARK_STEEL), 'left', 'right', 'up', 'down'),
      only(bar([x, top + 3.4, front - 1.4], [x, top, front - 3.9], 0.12, DARK_STEEL), 'left', 'right', 'up', 'down'),
    );
  }
  for (const x of [49, 62, 98, 111]) {
    parts.metal.push(
      only(bar([x, top, front - 1], [x, 27, back], 0.13, 0x8b8f8d), 'left', 'right', 'up', 'down'),
      only(block(x - 0.35, x + 0.35, 26.6, 27.4, back, back + 0.12, 0x8b8f8d), 'front', 'left', 'right', 'up', 'down'),
    );
  }
}
