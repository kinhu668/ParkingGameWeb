// 4-1 超市的正面：一整片玻璃與淺藍色的直框、兩道自動門、一格實心的琺瑯板、兩旁亂砌的石牆、白色的平雨遮，
// 雨遮上一個鐵架撐著一個一個的紅字。尺寸在 otterbyMarketKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { bent, EAST, place, WEST, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { glowing, pick, plain } from './interiorKit';
import { arcBand, arcSheet, arcWall, arcY, CANOPY, COLORS, DEPTH, GLASS_Z, MULLIONS, PIER, price, seep, type Span } from './otterbyMarketKit';
import { bar, block, mixed, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { flatCanopy, glazing, hoseBib, panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe, strokesOf } from './tubes';

const { blue: BLUE, white: WHITE, red: RED, steel: STEEL } = COLORS;
/** 玻璃牆的橫框：窗台、與門一樣高的氣窗、頂到雨遮底下的上緣。 */
const [SILL, DOOR_HEAD, HEAD] = [0.95, 7.4, 9.2];
/** 右邊兩格是門，再往左一格是實心的板子，其餘都是玻璃。 */
const [PANELS, DOORS]: readonly [Span, Span] = [[32.4, 39.6], [39.6, 54]];

// ── 兩旁的石牆 ───────────────────────────────────────────────────────────

/** 黃砂岩。雨遮與屋簷的陰影裡只照到藍藍的天光：那裡的石頭要亮一點、紅一點，看起來才跟太陽底下的是同一種。 */
const STONES = [0xc8a981, 0xb89a72, 0xd3b890, 0xa88b66, 0xc0a07c, 0xa08a6c, 0xba946a] as const;
const inShade = (stone: number): number => shade(mixed(stone, 0xe08a50, 0.5), 1.25);
const MORTAR = 0x93805f;

/**
 * 亂砌的方石，朝 +Z：高矮寬窄不一的石塊拼滿一片牆，塊與塊之間露出後面的灰縫；上緣照 topAt 切齊。
 * 鑿過的毛面：每一塊凸出來的多少不同，四角深淺不一，四邊斜著收進灰縫裡。sunTo 是太陽照得到多高。
 */
function ashlar([x0, x1]: Span, topAt: (x: number) => number, sunTo: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const low = detail === 'low';
  const edge = low ? 0 : 0.07;
  const [columns, rise] = [Math.max(2, Math.round((x1 - x0) / (low ? 1 : 0.5))), low ? 0.86 : 0.43];
  const unit = (x1 - x0) / columns;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const taken = new Set<number>();
  for (let row = 0; row * rise < Math.max(topAt(x0), topAt(x1)); row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (taken.has(row * columns + column)) {
        continue;
      }
      const [wanted, tall] = [low ? 1 + Math.floor(3 * rng()) : 2 + Math.floor(4 * rng()), 1 + Math.floor((low ? 2 : 3) * rng())];
      let wide = 1;
      while (wide < wanted && column + wide < columns && !taken.has(row * columns + column + wide)) {
        wide += 1;
      }
      for (let cell = 0; cell < wide * tall; cell += 1) {
        taken.add((row + Math.floor(cell / wide)) * columns + column + (cell % wide));
      }
      const gap = 0.022;
      const [left, right, bottom] = [x0 + column * unit + gap, x0 + (column + wide) * unit - gap, row * rise + gap];
      const topOf = (x: number): number => Math.min((row + tall) * rise - gap, topAt(x));
      const [topLeft, topRight, out] = [topOf(left), topOf(right), 0.04 + 0.06 * rng()];
      if (Math.min(topLeft, topRight) - bottom < 0.2) {
        continue;
      }
      const stone = shade(pick(rng, STONES, STONES[0]), 0.88 + 0.24 * rng());
      const color = (bottom + topLeft) / 2 < sunTo ? stone : inShade(stone);
      const rough = (x: number, y: number): Vector3 => new Vector3(x, y, out + 0.03 * rng());
      const [a, b, c, d] = [rough(left + edge, bottom + edge), rough(right - edge, bottom + edge), rough(right - edge, topRight - edge), rough(left + edge, topLeft - edge)];
      faces.push([a, b, c, d]);
      colors.push(color);
      if (!low) {
        const rim = (x: number, y: number): Vector3 => new Vector3(x, y, -0.03);
        const [e, f, g, h] = [rim(left, bottom), rim(right, bottom), rim(right, topRight), rim(left, topLeft)];
        faces.push([e, f, b, a], [f, g, c, b], [g, h, d, c], [h, e, a, d]);
        colors.push(color, color, color, color);
      }
    }
  }
  return polygons(faces, colors);
}

/** 正面一片、靠玻璃的那一側凸出來的一條、繞過轉角的一段；左右兩座各砌各的。 */
function stonePiers(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const [near, back, corner] = [-1.2, GLASS_Z - 0.3, -6.4];
  const under = (x: number): number => arcY(x, DEPTH.plank);
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * PIER[0], side * PIER[1]];
    const across: Span = side > 0 ? PIER : [-PIER[1], -PIER[0]];
    // 石塊用細砂粒的表面（gravel）：水泥的貼圖有模板的接縫與螺栓孔。
    parts.gravel.push(arcWall(across, 0, DEPTH.plank, near - 0.05, 3, MORTAR), ashlar(across, under, 4.6, detail, rng).translate(0, 0, near));
    place(parts, side > 0 ? WEST : EAST, inner, 0, (wall) => {
      const run: Span = side > 0 ? [back, near] : [-near, -back];
      wall.gravel.push(panel(...run, 0, under(PIER[0]), -0.05, MORTAR), ashlar(run, () => under(PIER[0]), side > 0 ? 0 : 4, detail, rng));
    });
    place(parts, side > 0 ? EAST : WEST, outer, 0, (wall) => {
      const run: Span = side > 0 ? [-near, -corner] : [corner, near];
      wall.gravel.push(panel(...run, -0.5, under(PIER[1]), -0.05, MORTAR), ashlar(run, () => under(PIER[1]), side > 0 ? 99 : 0, detail, rng));
    });
  }
  // 門牌號碼：消防隊從街上要看得到。
  parts.trim.push(lettering('4120', { x: 57, y: 6.9, z: near + 0.14, height: 0.85, depth: 0.08, color: 0x24211d, tracking: 0.3 }, detail));
  hoseBib(parts, 58.6, near + 0.12);
}

// ── 玻璃牆與門 ───────────────────────────────────────────────────────────

/** 雨遮底下的玻璃、上面一直到木頭拱的玻璃，與矮牆。 */
function glassWall(parts: AlleyParts, detail: VehicleDetail): void {
  const [left, right] = [MULLIONS[0] ?? 0, PIER[0]];
  const steps = detail === 'low' ? 36 : 56;
  const [width, deep] = [0.32, 0.35];
  glazing(parts, GLASS_Z, MULLIONS.filter((x) => x < PANELS[0] + 0.1), [SILL, DOOR_HEAD, HEAD], BLUE, width, 2 * deep);
  // 門與實心板子上面的氣窗。
  glazing(parts, GLASS_Z, MULLIONS.filter((x) => x > PANELS[0] - 0.1), [DOOR_HEAD, HEAD], BLUE, width, 2 * deep);
  parts.stone.push(only(block(left, DOORS[0], 0, SILL - 0.1, GLASS_Z - 0.2, GLASS_Z + 0.42, 0x9a9283), 'front', 'right'));
  parts.trim.push(only(block(left, DOORS[0], SILL - 0.1, SILL + 0.04, GLASS_Z - 0.2, GLASS_Z + 0.56, shade(BLUE, 1.12)), 'front', 'right', 'up', 'down'));

  parts.glass.push(arcWall([left, right], CANOPY.high, DEPTH.arch, GLASS_Z, steps, 0xffffff));
  for (const x of MULLIONS) {
    parts.trim.push(only(block(x - width / 2, x + width / 2, CANOPY.high, arcY(x, DEPTH.arch) + 0.1, GLASS_Z - deep, GLASS_Z + deep, BLUE), 'front', 'left', 'right'));
  }
  const crossbar = (x0: number, x1: number, y: number): BufferGeometry =>
    only(block(x0, x1, y - 0.13, y + 0.13, GLASS_Z - deep, GLASS_Z + deep - 0.04, BLUE), 'front', 'up', 'down');
  parts.trim.push(
    crossbar(-39.6, 39.6, 17.4),
    arcBand([left, right], [DEPTH.arch, DEPTH.arch + 0.3], GLASS_Z + deep - 0.02, steps, BLUE),
    arcSheet([left, right], [GLASS_Z, GLASS_Z + deep - 0.02], DEPTH.arch + 0.3, 'down', steps, BLUE),
    // 玻璃的下緣：雨遮的防水層在這裡往上翻。
    only(block(left, right, CANOPY.high, CANOPY.high + 0.45, GLASS_Z, GLASS_Z + 0.5, shade(WHITE, 0.8)), 'front', 'up'),
  );
}

/** 一扇落地的門片：窄邊框、高的底框；會滑動的那一扇有推板與腰帶，玻璃上貼一條防撞的色帶。 */
function leaf(parts: AlleyParts, [x0, x1]: Span, z: number, sliding: boolean): void {
  const metal = shade(BLUE, 1.08);
  const top = DOOR_HEAD - 0.05;
  const rail = (y0: number, y1: number): BufferGeometry => only(block(x0, x1, y0, y1, z - 0.08, z + 0.08, metal), 'front', 'up', 'down');
  parts.glass.push(panel(x0 + 0.2, x1 - 0.2, 0.8, top - 0.3, z, 0xffffff));
  parts.trim.push(
    only(block(x0, x0 + 0.21, 0.04, top, z - 0.1, z + 0.1, metal), 'front', 'left', 'right'),
    only(block(x1 - 0.21, x1, 0.04, top, z - 0.1, z + 0.1, metal), 'front', 'left', 'right'),
    rail(0.04, 0.8),
    rail(top - 0.3, top),
  );
  parts.matte.push(panel(x0 + 0.21, x1 - 0.21, 4.7, 4.86, z + 0.05, 0xd8d2c2));
  if (sliding) {
    parts.trim.push(only(block(x0 + 0.3, x1 - 0.3, 3.2, 3.5, z + 0.1, z + 0.2, 0xc4c7c4), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 兩道自動門：中間兩扇往兩旁滑，外側兩扇固定；門頂的機器箱、感應器、進出的牌子，門前的踏墊與分隔的扶手。 */
function entrance(parts: AlleyParts, { detail }: BuildingOptions): void {
  const [left, right] = DOORS;
  const middle = (left + right) / 2;
  leaf(parts, [left + 0.16, left + 3.75], GLASS_Z - 0.1, false);
  leaf(parts, [right - 3.75, right], GLASS_Z - 0.1, false);
  leaf(parts, [left + 3.6, middle - 0.16], GLASS_Z + 0.14, true);
  leaf(parts, [middle + 0.16, right - 3.6], GLASS_Z + 0.14, true);
  parts.trim.push(
    ...[left, middle].map((x) => only(block(x - 0.16, x + 0.16, 0, DOOR_HEAD, GLASS_Z - 0.35, GLASS_Z + 0.35, BLUE), 'front', 'left', 'right')),
    only(block(left + 0.1, right, DOOR_HEAD - 0.1, DOOR_HEAD + 0.55, GLASS_Z - 0.2, GLASS_Z + 0.62, WHITE), 'front', 'left', 'up', 'down'),
  );
  for (const [x, word, plate] of [[left + 5.3, 'IN', 0x2f6a4a], [right - 5.3, 'OUT', RED]] as const) {
    const z = GLASS_Z + 0.62;
    parts.trim.push(only(block(x - 0.75, x + 0.75, DOOR_HEAD - 0.03, DOOR_HEAD + 0.48, z, z + 0.05, plate), 'front', 'left', 'right', 'up', 'down'));
    parts.letters.push(lettering(signText('open_lot', word), { x, y: DOOR_HEAD + 0.07, z: z + 0.05, height: 0.32, depth: 0.03, color: 0xe9e4d6, tracking: 0.25 }, detail));
    parts.matte.push(only(block(x + 1.1, x + 1.5, DOOR_HEAD + 0.05, DOOR_HEAD + 0.25, z, z + 0.16, 0x1d1f20), 'front', 'left', 'right', 'up', 'down'));
    // 一條一條溝的橡膠踏墊；test 規定貼地的面不能寬過 2 ft。
    const ribs = detail === 'low' ? 2 : 8;
    const pitch = 3.52 / ribs;
    for (let rib = 0; rib < ribs; rib += 1) {
      const x0 = x - 1.75 + rib * pitch;
      const [high, color] = rib % 2 === 0 ? [0.055, 0x2b2d30] : [0.03, 0x1d1f21];
      parts.matte.push(only(block(x0, x0 + pitch, 0, high, GLASS_Z + 0.5, 2.5, color), 'front', 'left', 'right', 'up'));
    }
  }
  const rail = bent([[middle, 0, GLASS_Z + 0.7], [middle, 3, GLASS_Z + 0.7], [middle, 3, 1.6], [middle, 0, 1.6]], 0.45, detail === 'low' ? 2 : 4);
  parts.steel.push(pipe(rail, 0.075, 0xb6bab8, detail === 'low' ? 4 : 8), pipe([[middle, 1.6, GLASS_Z + 0.75], [middle, 1.6, 1.55]], 0.06, 0xb6bab8, detail === 'low' ? 4 : 8));
}

/** 實心的一格：三片琺瑯板與鋁壓條。 */
function solidBay(parts: AlleyParts): void {
  const [x0, x1] = PANELS;
  const wide = (x1 - x0) / 3;
  for (const [index, color] of [0x4d8296, 0xd6cdb8, 0x4d8296].entries()) {
    parts.enamel.push(panel(x0 + index * wide, x0 + (index + 1) * wide, SILL, DOOR_HEAD, GLASS_Z + 0.1, color));
  }
  for (const x of [x0 + wide, x0 + 2 * wide]) {
    parts.trim.push(only(block(x - 0.06, x + 0.06, SILL, DOOR_HEAD, GLASS_Z + 0.1, GLASS_Z + 0.22, BLUE), 'front', 'left', 'right'));
  }
}

/** 促銷的紙：從裡面貼在玻璃上，手貼的，每一張都歪一點。一條色帶、兩行代替字的色條、一個大大的價錢。 */
function saleSheet([x, y]: readonly [number, number], [wide, high]: readonly [number, number], [paper, ink]: readonly [number, number], amount: number, rng: Rng): BufferGeometry[] {
  const [right, top] = [wide / 2, high / 2];
  const sheet = [
    panel(-right, right, -top, top, 0, paper),
    panel(-right, right, top * 0.62, top * 0.94, 0.01, ink),
    panel(-right * 0.8, right * 0.8, top * 0.36, top * 0.48, 0.01, 0x4a4640),
    panel(-right * 0.62, right * 0.5, top * 0.16, top * 0.26, 0.01, 0x4a4640),
    ...price(amount, { x: 0, y: -top * 0.82, z: 0.02, height: high * 0.37, color: ink }, 'high'),
  ];
  const tilt = 0.05 * (rng() - 0.5);
  // 紙背著店裡的燈、朝著雨遮的陰影：比外面太陽下的白紙暗得多。
  return sheet.map((piece) => plain(tinge(piece.rotateZ(tilt).translate(x, y, GLASS_Z - 0.2), () => 0.62)));
}

/** 玻璃上的紙：促銷的紙貼在裡面，營業時間與刷卡的貼紙貼在門旁邊的玻璃外面；除了數字都沒有字。 */
function papers(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const [white, yellow, ink, blue] = [0xe8e2cf, 0xe6bd42, 0xa8281a, 0x23456e];
  parts.inside.push(
    ...saleSheet([-22.9, 5.2], [2.6, 3.4], [yellow, ink], 49, rng),
    ...saleSheet([-19.7, 5.4], [2.5, 3.2], [white, blue], 89, rng),
    ...saleSheet([13.2, 5.8], [4.2, 2.5], [yellow, blue], 279, rng),
    ...saleSheet([19.6, 5.6], [2.5, 3.1], [white, ink], 69, rng),
    ...(detail === 'low'
      ? []
      : [
          ...saleSheet([-50.6, 5.7], [4.4, 2.6], [white, ink], 119, rng),
          ...saleSheet([-12.9, 6], [3, 2.2], [white, ink], 399, rng),
          ...saleSheet([30.3, 5.1], [2.6, 3.4], [white, ink], 159, rng),
        ]),
  );
  const [x, z] = [DOORS[0] + 1.3, GLASS_Z - 0.03];
  parts.matte.push(
    panel(x - 0.55, x + 0.55, 5.1, 6.6, z, 0xd9d4c6),
    panel(x - 0.4, x + 0.4, 6.25, 6.42, z + 0.03, 0x2f4a66),
    ...[6, 5.84, 5.68, 5.52, 5.36].map((y) => panel(x - 0.4, x + 0.34, y - 0.03, y + 0.03, z + 0.03, 0x6b6a66)),
    ...[0x2c4d86, 0xc7a02c, 0xb5402b, 0x4c8a5c].map((color, index) => panel(x + 0.8 + (index % 2) * 0.46, x + 1.2 + (index % 2) * 0.46, 5.9 - Math.floor(index / 2) * 0.34, 6.16 - Math.floor(index / 2) * 0.34, z, color)),
  );
}

// ── 雨遮與招牌 ───────────────────────────────────────────────────────────

/** 平的雨遮：白鐵皮的邊、底下一格一格的天花板與嵌燈、頂上的防水層；前緣幾根細鋼柱。 */
function canopy(parts: AlleyParts, { detail, lampsLit }: BuildingOptions, rng: Rng): void {
  const { low, high, front } = CANOPY;
  const [half, back] = [60.9, GLASS_Z];
  flatCanopy(parts, [-half, half], [low, high], [back, front], WHITE, 0xfffaf0, lampsLit, detail);
  // 前緣一塊一塊鐵皮的縫，後面是暗的。
  parts.matte.push(panel(-half, half, low + 0.02, high - 0.1, front - 0.06, 0x3b3833));
  for (let x = -half + 5.3; x < half - 1; x += 5.3) {
    parts.trim.push(only(block(x - 0.02, x + 0.02, low + 0.015, low + 0.05, back, front - 0.1, shade(WHITE, 0.5)), 'down'));
    // 雨水從接縫滲出來：有的縫乾淨，有的好幾條。
    for (let drips = Math.floor(rng() * (detail === 'low' ? 2 : 4)); drips > 0; drips -= 1) {
      const at = x + 0.7 * (rng() - 0.5);
      parts.stains.push(seep(at, high - 0.1, 1.5, front, Math.round(at * 97) + 7000));
    }
  }
  // 防水層一張一張搭接，低的地方積過水，比較髒。
  const sheet = (2 * half - 0.4) / 14;
  for (let index = 0; index < 14; index += 1) {
    const x = 0.2 - half + index * sheet;
    parts.gravel.push(only(block(x, x + sheet, high, high + 0.1, back, front - 0.3, shade(0xaaa598, 0.9 + 0.16 * rng())), 'up'));
  }
  const sides = detail === 'low' ? 6 : 14;
  for (const x of [-57, -39.6, -25.2, -10.8, 10.8, 25.2, 39.6, 57]) {
    const z = front - 0.7;
    parts.trim.push(
      tube(0.17, 0.17, low, x, 0, z, BLUE, sides),
      only(block(x - 0.4, x + 0.4, 0, 0.07, z - 0.4, z + 0.4, shade(BLUE, 0.7)), 'front', 'left', 'right', 'up'),
      only(block(x - 0.35, x + 0.35, low - 0.06, low + 0.04, z - 0.35, z + 0.35, shade(BLUE, 0.9)), 'front', 'left', 'right', 'down'),
    );
  }
}

/** 立在雨遮上的紅字：一根一根的立柱與橫桿撐著，後面斜的拉桿；字面上一道沒亮的霓虹管。字是漆過的鐵皮，不反光：會反光的話，迎著太陽的那幾個會變成粉紅色。 */
function letterSign(parts: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const [y, z, foot] = [CANOPY.high + 0.6, 2.9, CANOPY.high + 0.1];
  // 這是整個畫面的主角：低細節也用圓滑的筆畫，只省掉字的厚度。
  const shape = { x: 0, y, height: 4.3, color: RED, tracking: 0.2, ...(low ? { z: z + 0.5, depth: 0 } : { z, depth: 0.5 }) };
  const letters = lettering(signText('open_lot', "OTTERBY'S MARKET"), shape, 'high');
  parts.matte.push(letters);
  if (!low) {
    for (const { points, closed } of strokesOf(letters, shape.height * 0.08)) {
      const path = points.map(({ x, y: high, z: out }) => [x, high, out + 0.07] as const);
      parts.inside.push(glowing(pipe(path, 0.045, 0xffffff, 4, closed ? 'joined' : 'open'), lampsLit ? [3.4, 1.1, 0.7] : [0.86, 0.66, 0.58]));
    }
  }
  for (const rail of [y + 0.95, y + 3.35]) {
    parts.metal.push(only(block(-26.8, 26.8, rail - 0.09, rail + 0.09, z - 0.2, z - 0.02, STEEL), 'front', 'back', 'up', 'down'));
  }
  for (let x = -25.65; x < 26; x += low ? 10.26 : 5.13) {
    parts.metal.push(
      only(block(x - 0.08, x + 0.08, foot, y + 3.9, z - 0.4, z - 0.2, STEEL), 'front', 'back', 'left', 'right', 'up'),
      only(block(x - 0.35, x + 0.35, foot, foot + 0.07, z - 0.75, z + 0.05, shade(STEEL, 0.8)), 'front', 'left', 'right', 'up'),
      only(bar([x, y + 3.5, z - 0.4], [x, foot, -0.7], 0.14, STEEL), 'left', 'right', 'up', 'down'),
    );
  }
}

/** 超市的正面。 */
export function marketFront(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  stonePiers(parts, options.detail, rng);
  glassWall(parts, options.detail);
  entrance(parts, options);
  solidBay(parts);
  papers(parts, options.detail, rng);
  canopy(parts, options, rng);
  letterSign(parts, options);
}
