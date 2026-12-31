// 5-3 昭和商店街南側：錢湯「ゆうひ湯」。一層樓高的大廳，山牆朝街的大瓦屋頂；門口一道唐破風，藍染的暖簾，裡面是下足箱與男女兩邊的門。
// 後面立著七十多尺的煙囪，直直寫著店名。單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { EAST, streaks } from './alleyKit';
import { timber } from './backyardHouses';
import { tiled } from './diningKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, spread } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { crack, facing, lathe, mortar, signBoard, slidingDoors, upright, type ShowaHouse, type ShowaShop } from './showaKit';
import { COURSE, eaveGutter, eaveTiles, ridge, smooth, TILE, tileFace } from './showaRoofKit';
import { board, hung, norenPaint } from './showaSignKit';
import { woodWindow } from './showaWindowKit';
import type { BuildingBlock, Opening } from './storefrontKit';

/** 大廳的牆、中線。 */
const [X0, X1, CX] = [63.5, 93.5, 78.5] as const;
const WALL = 0xcfc3a6;
const WOOD = 0x4b3425;
const TONE = 0x5d6366;
const PORCH: Opening = [73, 84, 0, 7.15];
const DEEP = 4.4;
const WINDOWS: readonly Opening[] = [[65, 71, 6.7, 10.7], [86, 92, 6.7, 10.7]];

// ── 大屋頂 ───────────────────────────────────────────────────────────────

/** 簷口離中線多遠、多高，前後兩端；山牆站在第十一排瓦的地方，上面的屋頂再往前伸，瓦才接得上。 */
const [HALF, EAVE, FRONT, BACK, PITCH] = [17, 13.2, 2, -35.6, 0.6] as const;
const RUN = (11 * COURSE) / Math.hypot(1, PITCH);
const [GABLE, REACH, INNER] = [FRONT - RUN, FRONT - 6 * TILE, HALF - RUN] as const;
const GABLE_Y = EAVE + PITCH * RUN;
const WALL_TOP = EAVE + PITCH * FRONT - 0.34;
/** 屋頂上的一點：離中線 across、在 z，比瓦面低 under。 */
const roof = (side: 1 | -1, across: number, z: number, under = 0): Vector3 => new Vector3(CX + side * across, EAVE + PITCH * (HALF - across) - under, z);

function bigRoof(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const skirt = (across: number, z: number, side: 1 | -1, under = 0): Vector3 => new Vector3(CX + side * across, EAVE + PITCH * (FRONT - z) - under, z);
  parts.kawara.push(tileFace([skirt(HALF, FRONT, -1), skirt(HALF, FRONT, 1), skirt(INNER, GABLE, 1), skirt(INNER, GABLE, -1)], TONE));
  for (const side of [1, -1] as const) {
    // 每一面都從外面看是逆時針：右邊由前往後，左邊由後往前。
    const turn = <T>(outline: readonly T[]): T[] => (side > 0 ? [...outline] : [outline[1], outline[0], outline[3], outline[2]].filter((point): point is T => point !== undefined));
    parts.kawara.push(
      tileFace(turn([roof(side, HALF, FRONT), roof(side, HALF, BACK), roof(side, INNER, BACK), roof(side, INNER, GABLE)]), TONE),
      tileFace(turn([roof(side, INNER, REACH), roof(side, INNER, BACK), roof(side, 0, BACK), roof(side, 0, REACH)]), TONE),
      // 隅棟、降棟：一條一條壓著瓦的脊。
      smooth(only(
        bar([CX + side * (INNER + 0.1), GABLE_Y + 0.2, GABLE], [CX + side * (HALF - 0.3), EAVE + 0.4, FRONT - 0.3], 0.62, shade(TONE, 0.96)),
        'left', 'right', 'up', 'down', 'front',
      )),
      smooth(only(
        bar([CX + side * 0.4, EAVE + PITCH * HALF + 0.1, REACH - 1.2], [CX + side * INNER, GABLE_Y + 0.22, REACH - 1.2], 0.58, shade(TONE, 1.04)),
        'left', 'right', 'up', 'down', 'front', 'back',
      )),
      smooth(polygons([turn([roof(side, HALF, FRONT, 0.14), roof(side, HALF, BACK, 0.14), roof(side, HALF, BACK, -0.04), roof(side, HALF, FRONT, -0.04)])], shade(TONE, 0.84))),
      smooth(polygons(
        [turn([roof(side, 0, REACH + 0.06, 0.2), roof(side, INNER + 0.3, REACH + 0.06, 0.2), roof(side, INNER + 0.3, REACH + 0.06, -0.12), roof(side, 0, REACH + 0.06, -0.12)])],
        shade(TONE, 0.9),
      )),
    );
    // 破風板、伸出來那一段的底面；後面那一頭只有一條板子。
    parts.wood.push(polygons([
      turn([roof(side, 0, REACH, 1.15), roof(side, INNER, REACH, 1.05), roof(side, INNER, REACH, 0.2), roof(side, 0, REACH, 0.2)]),
      turn([roof(side, INNER, REACH, 0.36), roof(side, 0, REACH, 0.36), roof(side, 0, GABLE, 0.36), roof(side, INNER, GABLE, 0.36)]),
      turn([roof(side, HALF, BACK, 0.6), roof(side, 0, BACK, 0.6), roof(side, 0, BACK, 0), roof(side, HALF, BACK, 0)]),
      turn([roof(side, HALF - 2.1, FRONT - 0.1, 0.34), roof(side, HALF, FRONT - 0.1, 0.34), roof(side, HALF, BACK, 0.34), roof(side, HALF - 2.1, BACK, 0.34)]).reverse(),
    ], [0x5a3f2b, 0x46301f, 0x4a3526, 0x46301f]));
  }
  facing(shop, EAST, CX, 0, (side) => {
    ridge(side, [-REACH - 0.1, -BACK - 0.2], EAVE + PITCH * HALF, 0, TONE);
  });

  // 妻壁：白灰泥，深色的貫與束，破風的頂上掛一塊懸魚。
  const apex = EAVE + PITCH * HALF;
  parts.stucco.push(polygons([[new Vector3(CX - INNER, GABLE_Y - 0.1, GABLE), new Vector3(CX + INNER, GABLE_Y - 0.1, GABLE), new Vector3(CX, apex - 0.1, GABLE)]], 0xd8cfb8));
  const half = (y: number): number => (apex - 0.5 - y) / PITCH;
  for (const y of [GABLE_Y + 0.35, GABLE_Y + 2.35]) {
    parts.wood.push(timber([CX - half(y), CX + half(y)], [y, y + 0.42], [GABLE, GABLE + 0.16], WOOD, rng, 'front', 'up', 'down'));
  }
  for (const x of low ? [0] : [-4.4, -2.2, 0, 2.2, 4.4]) {
    parts.wood.push(timber([CX + x - 0.17, CX + x + 0.17], [GABLE_Y + 0.7, apex - 0.7 - PITCH * Math.abs(x)], [GABLE, GABLE + 0.13], WOOD, rng, 'front', 'left', 'right'));
  }
  const fish: readonly Spot[] = [
    [0, -2.1], [0.34, -1.55], [0.86, -1.3], [0.62, -0.8], [1.05, -0.3], [0.55, 0.15], [-0.55, 0.15], [-1.05, -0.3], [-0.62, -0.8], [-0.86, -1.3], [-0.34, -1.55],
  ];
  parts.wood.push(
    cutout(fish.map(([x, y]) => [CX + x, apex - 0.75 + y] as const), REACH + 0.1, 0x3f2b1e), cutout(oval(CX, apex - 1.05, 0.26, 0.26, 0, 300, 5), REACH + 0.16, 0x8a6a44),
  );

  // 前面的簷口：軒瓦、簷底、椽子、長了銅綠的天溝。
  parts.wood.push(
    polygons([[skirt(HALF, -0.3, -1, 0.34), skirt(HALF, -0.3, 1, 0.34), skirt(HALF, FRONT - 0.14, 1, 0.34), skirt(HALF, FRONT - 0.14, -1, 0.34)]], 0x46301f),
    timber([CX - HALF, CX + HALF], [EAVE - 0.36, EAVE - 0.04], [FRONT - 0.2, FRONT - 0.08], WOOD, rng, 'front', 'down'),
    ...(low ? [] : spread(CX - HALF + 0.4, CX + HALF - 0.4, 23).map((x) => only(
      bar([x, WALL_TOP - 0.12, 0], [x, EAVE - 0.4, FRONT - 0.2], 0.2, shade(WOOD, 0.9 + 0.35 * rng())), 'left', 'right', 'down', 'front',
    ))),
  );
  parts.kawara.push(low
    ? smooth(only(block(CX - HALF, CX + HALF, EAVE - 0.12, EAVE + 0.03, FRONT - 0.02, FRONT + 0.02, shade(TONE, 0.86)), 'front'))
    : eaveTiles(2 * HALF, TONE, rng).translate(CX - HALF, EAVE, FRONT));
  eaveGutter(shop, [CX - HALF, CX + HALF], EAVE - 0.14, FRONT + 0.12, 0x6a8a78);
}

// ── 唐破風 ───────────────────────────────────────────────────────────────

const HUMP = { half: 7.4, base: 9.05, rise: 2.6, out: 3.05 } as const;
/** 唐破風的曲線：u 從 −1 到 1；中間鼓起來，兩端平平地往外撇。 */
const hump = (u: number, under = 0): Spot => [CX + HUMP.half * u, HUMP.base + HUMP.rise * (0.5 + 0.5 * Math.cos(Math.PI * u)) - under];

function curvedGable(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const us = spread(-1, 1, low ? 8 : 20);
  const line = us.map((u) => hump(u));
  const strip = (under: number, z0: number, z1: number): Vector3[][] => us.slice(1).map((u, index) => {
    const [[ax, ay], [bx, by]] = [hump(us[index] ?? u, under), hump(u, under)];
    return [new Vector3(ax, ay, z1), new Vector3(bx, by, z1), new Vector3(bx, by, z0), new Vector3(ax, ay, z0)];
  });
  // 瓦的排數從兩端往中間數。
  let run = 0;
  const along = line.map(([x, y], index) => {
    const [px, py] = line[index - 1] ?? [x, y];
    run += Math.hypot(x - px, y - py);
    return run;
  });
  const tiles = polygons(strip(0, 0, HUMP.out), TONE);
  const uv = tiles.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    const [corner, piece] = [index % 4, Math.floor(index / 4)];
    const far = along[piece + (corner === 1 || corner === 2 ? 1 : 0)] ?? 0;
    uv.setXY(index, 60 + (corner < 2 ? HUMP.out / TILE : 0), Math.min(far, run - far) / COURSE);
  }
  const band = (from: number, to: number, z: number, color: number): BufferGeometry =>
    cutout([...us.map((u) => hump(u, from)), ...[...us].reverse().map((u) => hump(u, to))], z, color);
  parts.kawara.push(tiles, smooth(band(0.18, -0.03, HUMP.out + 0.01, shade(TONE, 0.88))));
  if (!low) {
    // 沿著曲線的一排軒瓦。
    const count = Math.round(run / TILE);
    for (let index = 0; index < count; index += 1) {
      const u = -1 + (2 * (index + 0.5)) / count;
      const [[ax, ay], [bx, by]] = [hump(u - 0.01), hump(u + 0.01)];
      parts.kawara.push(eaveTiles(TILE, TONE, rng).translate(-TILE / 2, 0, 0).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, HUMP.out + 0.02));
    }
  }
  facing(shop, EAST, CX, 0, (side) => {
    ridge(side, [-HUMP.out + 0.3, 0.7], HUMP.base + HUMP.rise + 0.04, 0, TONE);
  });
  // 厚厚的破風板、底下一道淺色的眉、鼓起來的天花板，與撐著它的虹梁。
  const inner = us.filter((u) => Math.abs(u) < 0.63);
  parts.wood.push(
    band(0.72, 0.18, HUMP.out - 0.06, 0x5a3f2b), band(0.88, 0.72, HUMP.out - 0.16, 0x9a7a50), polygons(strip(0.3, 0, HUMP.out - 0.1).map((face) => face.reverse()), 0x5f442f),
    timber([CX - 6.5, CX + 6.5], [8.56, 9.08], [HUMP.out - 0.85, HUMP.out - 0.35], WOOD, rng, 'front', 'down', 'up', 'back'),
    ...[-6.3, 6.3].flatMap((x) => [
      timber([CX + x - 0.24, CX + x + 0.24], [8.5, 9.02], [0, HUMP.out - 0.2], WOOD, rng, 'front', 'left', 'right', 'down'),
      only(bar([CX + x, 6.9, 0.02], [CX + x, 8.5, 1.7], 0.26, shade(WOOD, 1.1)), 'left', 'right', 'front', 'down', 'up'),
    ]),
  );
  // 兩端的側板，封住瓦與天花板中間的縫。
  for (const u of [-1, 1] as const) {
    const [x, y] = hump(u);
    parts.wood.push(timber([x - 0.07, x + 0.07], [y - 0.5, y + 0.02], [0, HUMP.out - 0.08], 0x5a3f2b, rng, 'left', 'right', 'down'));
  }
  const leaf: readonly Spot[] = [[-2.5, 0], [-1.5, 0], [-1.1, 0.5], [0, 0.72], [1.1, 0.5], [1.5, 0], [2.5, 0], [2, 0.75], [0.9, 1.3], [0, 1.45], [-0.9, 1.3], [-2, 0.75]];
  const [first = -0.6, last = 0.6] = [inner[0], inner.at(-1)];
  parts.stucco.push(cutout([[hump(first)[0], 9.05], [hump(last)[0], 9.05], ...[...inner].reverse().map((u) => hump(u, 0.7))], HUMP.out - 0.8, 0xd8cfb8));
  parts.wood.push(
    cutout(leaf.map(([x, y]) => [CX + x, 9.1 + y] as const), HUMP.out - 0.66, 0x5f442f),
    cutout(
      [
        [-0.5, -0.1], [-0.85, -0.45], [-0.35, -0.85], [0, -1.2], [0.35, -0.85], [0.85, -0.45], [0.5, -0.1],
      ].reverse().map(([x = 0, y = 0]) => [CX - x, hump(0, 0.62)[1] + y] as const),
      HUMP.out - 0.02, 0x3f2b1e,
    ),
  );
}

// ── 門口 ─────────────────────────────────────────────────────────────────

const SIGN = board({ text: 'ゆうひ湯', ground: '#3a2a20', ink: '#ffe2a6', font: 'mincho', wide: 0.7, seed: 281, line: '#a8864a' });
const NOREN = norenPaint('ゆ', '#27406e', '#f4efe2', 5);
const [MEN, WOMEN] = [norenPaint('男', '#27406e', '#f4efe2', 2), norenPaint('女', '#a8322a', '#f4efe2', 2)] as const;
/** 下足箱：一格一格的小木門，每一扇一塊寫著號碼的木牌。 */
const lockers = (columns: number, rows: number, seed: number): SignPainter => (pen, width, height) => {
  const rng = createRng(seed);
  fillBox(pen, '#4a2e1a', 0, 0, width, height);
  const [w, h] = [width / columns, height / rows];
  for (let cell = 0; cell < columns * rows; cell += 1) {
    const [x, y, tone] = [w * (cell % columns), h * Math.floor(cell / columns), 0.82 + 0.3 * rng()];
    fillBox(pen, `rgb(${[158, 110, 62].map((channel) => String(Math.round(channel * tone))).join(',')})`, x + w * 0.05, y + h * 0.06, w * 0.9, h * 0.88);
    fillBox(pen, '#e2cfa0', x + w * 0.3, y + h * 0.2, w * 0.4, h * 0.42);
    write(pen, [...'一二三四五六七八九'][cell % 9] ?? '一', [x + w * 0.32, y + h * 0.22, w * 0.36, h * 0.38], { color: '#2a1a10', font: 'mincho' });
    fillBox(pen, '#c9a24a', x + w * 0.44, y + h * 0.74, w * 0.12, h * 0.08);
  }
};
const [WIDE_BOX, SIDE_BOX] = [lockers(3, 7, 282), lockers(5, 7, 283)] as const;
/** 牆上貼著的三張：櫻花祭的海報、町內運動會、直寫的小心火燭。 */
const posters: SignPainter = (pen, width, height) => {
  const rng = createRng(286);
  fillBox(pen, '#6a4a30', 0, 0, width, height);
  const [w, top, tall] = [width * 0.29, height * 0.07, height * 0.86];
  const [a, b, c] = [width * 0.03, width * 0.355, width * 0.68] as const;
  // 夜裡的櫻花：深藍的天、一團一團的花。
  fillBox(pen, '#2f4a78', a, top, w, tall);
  fillBox(pen, '#3a241a', a + w * 0.46, top + tall * 0.6, w * 0.08, tall * 0.4);
  for (let index = 0; index < 60; index += 1) {
    pen.fillStyle = index % 3 === 0 ? '#f7d9dc' : '#e6a3b2';
    pen.beginPath();
    pen.arc(a + w * (0.08 + 0.84 * rng()), top + tall * (0.36 + 0.34 * rng() ** 1.4), w * 0.05, 0, Math.PI * 2);
    pen.fill();
  }
  write(pen, '花まつり', [a + w * 0.06, top + tall * 0.05, w * 0.88, tall * 0.25], { color: '#fbf3df', weight: 900 });
  // 運動會：從底下放射出來的光芒。
  fillBox(pen, '#ebe3cb', b, top, w, tall);
  pen.save();
  pen.beginPath();
  pen.rect(b, top, w, tall);
  pen.clip();
  pen.fillStyle = '#d9822f';
  for (let ray = 0; ray < 9; ray += 1) {
    const [from, to] = [Math.PI * (1 + ray / 9), Math.PI * (1 + (ray + 0.5) / 9)];
    pen.beginPath();
    pen.moveTo(b + w / 2, top + tall);
    pen.lineTo(b + w / 2 + Math.cos(from) * w * 2, top + tall + Math.sin(from) * w * 2);
    pen.lineTo(b + w / 2 + Math.cos(to) * w * 2, top + tall + Math.sin(to) * w * 2);
    pen.fill();
  }
  pen.restore();
  fillBox(pen, '#1f4a8a', b, top + tall * 0.08, w, tall * 0.32);
  write(pen, '町内運動会', [b + w * 0.05, top + tall * 0.1, w * 0.9, tall * 0.28], { color: '#fbf3df', weight: 900 });
  fillBox(pen, '#efe6cd', c, top, w, tall);
  write(pen, '火の用心', [c + w * 0.24, top + tall * 0.04, w * 0.52, tall * 0.9], { color: '#b8281c', font: 'mincho', weight: 900, vertical: true });
};

function porch(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  const room = emptyRoom(options, 5081);
  const [x0, x1, , top] = PORCH;
  const back = -DEEP;
  chamber(room, [x0, x1, 0.14, 8.2], [back, -0.42], 0x9a9488, 0x9a7a52, 0x6a5038);
  const middle = [1.9, 5] as const;
  faces.push({ size: middle, shape: flat(middle, [CX, 2.9, back + 0.05]), paint: WIDE_BOX, glow: 0.8, px: 40 });
  const wide = [3.4, 5] as const;
  for (const [x, turn] of [[x1 - 0.05, 270], [x0 + 0.05, 90]] as const) {
    faces.push({ size: wide, shape: flat(wide, [x, 2.9, back / 2 - 0.2], turn), paint: SIDE_BOX, glow: 0.8, px: 40 });
  }
  pendant(room, CX, 7.35, -1.5, 0.5, 8.2, 0xe6ddc8, [3, 2.3, 1.3]);
  furnish(parts, room, [{ at: [CX, 6.9, -1.6], light: [1.5, 1.12, 0.66], reach: 4.6 }]);
  // 左邊女湯、右邊男湯。
  for (const [a, b, paint] of [[x0 + 0.25, CX - 1.15, WOMEN], [CX + 1.15, x1 - 0.25, MEN]] as const) {
    slidingDoors(shop, [a, b, 0.14, 7], back + 0.12, { leaves: 2, kick: 1.9, grid: [2, 3], color: WOOD, frosted: { top: 6.8, light: [1, 0.74, 0.42] } });
    const cloth = [b - a - 0.5, 1.35] as const;
    faces.push({ size: cloth, shape: hung(cloth, [(a + b) / 2, 6.25, back + 0.45], 3, 0.12, low), paint, cloth: true, px: 48 });
  }
  parts.stone.push(only(block(x0, x1, 0, 0.14, -0.42, 0, 0x8f8a80), 'front', 'up'));
  const noren = [10.2, 2.55] as const;
  faces.push({ size: noren, shape: hung(noren, [CX, 5.75, 0.02], 5, 0.16, low), paint: NOREN, cloth: true, px: 48 });
  parts.wood.push(
    only(bar([x0, 7, -0.05], [x1, 7, -0.05], 0.12, 0x9a7a4c), 'left', 'right', 'up', 'down'),
    // 比牆上的洞伸進去一點點，不與洞口的側面疊在同一個平面上。
    ...[[x0 - 0.6, x0 + 0.02], [x1 - 0.02, x1 + 0.6]].map(([a = 0, b = 0]) => timber([a, b], [0.3, 11.3], [-0.5, 0.05], WOOD, rng, 'front', 'left', 'right')),
    timber([x0 + 0.02, x1 - 0.02], [top - 0.02, top + 0.3], [-0.45, 0.05], WOOD, rng, 'front', 'down'),
  );
  signBoard(shop, [CX - 4.2, CX + 4.2, 7.3, 8.95], 0.38, SIGN, 0x2a1d14, { glow: 0.55, px: 48 });
}

function hall(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  mortar(shop, [X0, X1, 0, WALL_TOP], 0, WALL, [PORCH, ...WINDOWS], 0.4);
  const side = shade(WALL, 0.84);
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  parts.stucco.push(polygons([
    [at(X1, 0, 0), at(X1, 0, -34), at(X1, WALL_TOP, -34), at(X1, WALL_TOP, 0)], [at(X0, 0, -34), at(X0, 0, 0), at(X0, WALL_TOP, 0), at(X0, WALL_TOP, -34)],
    [at(X1, 0, -34), at(X0, 0, -34), at(X0, WALL_TOP, -34), at(CX, EAVE + PITCH * HALF - 0.34, -34), at(X1, WALL_TOP, -34)],
  ], side));
  for (const [index, [x0, x1]] of ([[X0, PORCH[0] - 0.6], [PORCH[1] + 0.6, X1]] as const).entries()) {
    parts.enamel.push(tiled([x0, x1], [0.3, 3.6], 0.045, low ? 1.6 : 0.55, 0x8a8a80, () => shade(0x4a5a62, 0.78 + 0.5 * rng())));
    parts.stone.push(only(block(x0, x1, 0, 0.3, -0.3, 0.05, 0x86806f), 'front', 'up'));
    // 柱與貫；簷下一根一根的腕木撐著出桁。
    parts.wood.push(
      timber([x0, x1], [3.6, 3.86], [-0.05, 0.05], WOOD, rng, 'front', 'up'), timber([x0, x1], [11.3, 11.66], [-0.05, 0.16], WOOD, rng, 'front', 'up', 'down'),
      ...(index === 0 ? [x0 - 0.02] : [x1 - 0.43]).map((x) => timber([x, x + 0.45], [3.86, WALL_TOP], [-0.05, 0.05], WOOD, rng, 'front', 'left', 'right')),
      ...spread(x0 + 0.24, x1 - 0.24, low ? 1 : 3).map((x) => timber([x - 0.17, x + 0.17], [12.62, 12.98], [0, 1.3], shade(WOOD, 1.1), rng, 'front', 'down', 'left', 'right')),
    );
    const hole = WINDOWS[index];
    if (hole !== undefined) {
      woodWindow(shop, -0.12, { hole, life: 'paper', leaves: 4, rows: 3, color: WOOD, bright: 0.95 });
      parts.wood.push(timber([hole[0] - 0.3, hole[1] + 0.3], [hole[2] - 0.24, hole[2]], [0, 0.28], WOOD, rng, 'front', 'up', 'down', 'left', 'right'));
    }
    const sheets = [5, 1.95] as const;
    if (index === 0) {
      faces.push({ size: sheets, shape: flat(sheets, [x0 + 4.5, 5.1, 0.045]), paint: posters, px: 40 });
    }
  }
  parts.wood.push(timber([X0 - 1.4, X1 + 1.4], [12.98, 13.34], [0.86, 1.14], WOOD, rng, 'front', 'down', 'left', 'right'));
  // 兩側的窄巷用板牆擋著。
  for (const [a, b] of [[61.02, X0], [X1, 95.95]] as const) {
    parts.wood.push(upright(shop, [a, b], 0.1, () => 6.4, -0.5, 0.6, 0x5a4532), timber([a, b], [6.4, 6.6], [-0.62, -0.4], 0x4a3828, rng, 'front', 'up'));
  }
  parts.stains.push(streaks(options.detail)(CX, 28, WALL_TOP - 0.4, low ? 6 : 16, 2.2, 0, 284));
  crack(shop, [71.8, 10.9], -120, 1.6, 0);
  crack(shop, [86.4, 6.2], -60, 1.4, 0);
}

// ── 煙囪 ─────────────────────────────────────────────────────────────────

const STACK = { x: 58, z: -36.8, high: 72, foot: 3, top: 2.1 } as const;
const thick = (y: number): number => STACK.foot + ((STACK.top - STACK.foot) * y) / STACK.high;
/** 直寫在煙囪上的店名：褪色的白底，被雨水沖得一條一條。 */
const TALL_NAME: SignPainter = (pen, width, height) => {
  const rng = createRng(285);
  fillBox(pen, '#d6ccb6', 0, 0, width, height);
  write(pen, 'ゆうひ湯', [width * 0.1, height * 0.015, width * 0.8, height * 0.97], { color: '#33291f', weight: 900, vertical: true });
  for (let index = 0; index < 26; index += 1) {
    const from = height * rng() * 0.7;
    fillBox(pen, `rgba(166,150,126,${String(0.2 + 0.35 * rng())})`, width * rng(), from, width * (0.01 + 0.03 * rng()), height * (0.08 + 0.4 * rng()));
  }
};

function chimney(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const { x, z, high } = STACK;
  const tube = (from: number, to: number, more: number, color: number): BufferGeometry => lathe(low, [[thick(from) + more, from], [thick(to) + more, to]], x, 0, z, color, 22);
  parts.stucco.push(tube(0, 63, 0, 0xb3a68e), tube(63, high, 0, 0x7d7264));
  parts.metal.push(...[20, 44, 66].map((y) => tube(y, y + 0.6, 0.07, 0x5a4f44)));
  parts.stone.push(lathe(low, [[thick(high), high], [thick(high) + 0.22, high + 0.05], [thick(high) + 0.22, high + 0.7], [1.5, high + 0.7]], x, 0, z, 0x8a8074, 22));
  parts.metal.push(lathe(low, [[1.55, 0], [0.02, 0.01]], x, high + 0.45, z, 0x15120f, 14));
  // 字從正東往街的方向轉一點，從起點與停車格都讀得到。
  const size = [3.4, 26] as const;
  const shape = new PlaneGeometry(1, 1, low ? 4 : 10, 1);
  const points = shape.getAttribute('position');
  for (let index = 0; index < points.count; index += 1) {
    const [turn, y] = [((points.getX(index) * 82 + 24) * Math.PI) / 180, 49 + points.getY(index) * size[1]];
    const radius = thick(y) + 0.06;
    points.setXYZ(index, x - radius * Math.cos(turn), y, z + radius * Math.sin(turn));
  }
  shape.computeVertexNormals();
  faces.push({ size, shape, paint: TALL_NAME, px: 20 });
  // 爬梯：兩根扶手、一格一格的踏桿。
  const front = (y: number): number => z + thick(y) + 0.34;
  for (const dx of [-0.6, 0.6]) {
    parts.metal.push(only(bar([x + dx, 17, front(17)], [x + dx, high + 2.4, front(high)], 0.12, 0x4a4038), 'front', 'left', 'right'));
  }
  if (!low) {
    parts.metal.push(polygons(
      spread(18, high, 42).map((y) => [
        new Vector3(x - 0.6, y, front(y)), new Vector3(x + 0.6, y, front(y)), new Vector3(x + 0.6, y + 0.12, front(y)), new Vector3(x - 0.6, y + 0.12, front(y)),
      ]),
      0x4a4038,
    ));
  }
}

function build(shop: ShowaShop): void {
  hall(shop);
  porch(shop);
  bigRoof(shop);
  curvedGable(shop);
  chimney(shop);
}

const HALL: BuildingBlock = { x0: X0, x1: X1, front: 0, back: -34, top: 16.5 };
const WARM = 0xffc486;
export const BATH: ShowaHouse = {
  build,
  blocks: [
    HALL, { x0: CX - 9, x1: CX + 9, front: GABLE, back: -34, top: 22, base: 16.5 },
    { x0: STACK.x - 3, x1: STACK.x + 3, front: STACK.z + 3, back: STACK.z - 3, top: STACK.high },
  ],
  // 門口退進去的地方，光照得到。
  solids: [
    { ...HALL, x1: PORCH[0] }, { ...HALL, x0: PORCH[1] }, { ...HALL, x0: PORCH[0], x1: PORCH[1], front: -DEEP }, { ...HALL, x0: PORCH[0], x1: PORCH[1], base: PORCH[3] },
  ],
  lights: [
    { at: [CX, 3.7, 0.4], facing: 180, size: [10.4, 6.6], color: WARM, strength: 1.1 },
    { at: [CX, 8.1, 0.6], facing: 180, size: [8, 1.5], color: 0xffd29a, strength: 0.3 },
    ...WINDOWS.map(([a, b, c, d]) => ({ at: [(a + b) / 2, (c + d) / 2, 0.5] as const, facing: 180, size: [b - a, d - c] as const, color: 0xffc078, strength: 0.5 })),
  ],
};
