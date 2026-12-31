// 「ひのでマート」的正面：繞過轉角的燈箱店招、底下的淺簷、白磁磚的柱子與矮牆、整面的鋁框玻璃、自動門，與玻璃上的牌子和海報。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry } from 'three';
import { tinge } from './backyardHouses';
import { glowing, plain } from './interiorKit';
import { flat, type SignFace, type SignPainter } from './japanSigns';
import {
  BAND, DOOR_FRAMES, DOOR_HEAD, evenly, GLASS_Z, LEFT_FRAMES, RIGHT_FRAMES, SILL, SOFFIT_Y, STORE, STRIPE, TRANSOM, upright, type Spot,
} from './hinodeMartKit';
import { hiring, newSandwich, newTea, riceSale } from './hinodeMartPosters';
import {
  allDay, automatic, bandBlank, bandLatin, bandLogo, bandName, cameras, frosted, glassStripe, LABELS, openAllYear, redPavers, services, TILE, tobacco, whiteTiles,
} from './hinodeMartSigns';
import { block, only, shade } from './partShapes';
import { glazing, tube, type BuildingOptions, type Parts } from './storefrontKit';

const EDGE = STORE.half + BAND.side;
const [SILVER, FRAME, SOFFIT, COPING, GASKET] = [0xd3d6d6, 0xc6c2b7, 0xe9e8e1, 0x3b3f42, 0x24282a];
/** 店招的每英尺像素：整條最顯眼的東西，玩家停車時離它 15 ft。 */
const BAND_PX = 66;

// ── 店招 ─────────────────────────────────────────────────────────────────

/** 燈箱的一片：從左端到右端（平面圖上的兩點），中間 wide 寬是字或店徽，兩旁是空白。 */
function lightPanel(faces: SignFace[], [ax, az]: Spot, [bx, bz]: Spot, middle: number, wide: number, paint: SignPainter): void {
  const long = Math.hypot(bx - ax, bz - az);
  const at = (along: number): Spot => [ax + ((bx - ax) * along) / long, az + ((bz - az) * along) / long];
  const height = BAND.high - BAND.low;
  const put = (from: number, to: number, size: number, picture: SignPainter): void => {
    if (to - from > 0.01) {
      faces.push({ size: [size, height], shape: upright(at(from), at(to), [BAND.low, BAND.high]), paint: picture, glow: 1.5, px: BAND_PX });
    }
  };
  put(0, middle - wide / 2, 0.5, bandBlank);
  put(middle - wide / 2, middle + wide / 2, wide, paint);
  put(middle + wide / 2, long, 0.5, bandBlank);
}

/** 正面一條、兩側各 12 ft 的燈箱：鋁框、一片一片的面板、頂上的深色壓頂。 */
function signBand(parts: Parts, faces: SignFace[]): void {
  const { low, high, front, long } = BAND;
  const tail = front - long;
  const joints = [-EDGE, -22.95, -15.95, -7.55, 13.15, EDGE] as const;
  const [first, second, logo, name, latin, last] = joints;
  for (const [from, to, middle, wide, paint] of [
    [first, second, 1, 0, bandBlank],
    [second, logo, 1, 0, bandBlank],
    [logo, name, (name - logo) / 2, 5, bandLogo],
    [name, latin, (latin - name) / 2, 14.2, bandName],
    [latin, last, (last - latin) / 2, 9.4, bandLatin],
  ] as const) {
    lightPanel(faces, [from, front], [to, front], middle, wide, paint);
  }
  lightPanel(faces, [-EDGE, tail], [-EDGE, front], long / 2, 5, bandLogo);
  lightPanel(faces, [EDGE, front], [EDGE, tail], long / 2, 5, bandLogo);

  // 面板四周的鋁框：上下兩條、每道接縫一條，比面板凸出一點。
  const proud = 0.05;
  for (const [y0, y1] of [[low, low + 0.11], [high - 0.09, high]] as const) {
    parts.trim.push(
      only(block(-EDGE - proud, EDGE + proud, y0, y1, front - 0.2, front + proud, SILVER), 'front', 'up', 'down', 'left', 'right'),
      ...[-1, 1].map((side) => only(
        block(Math.min(side * EDGE, side * (EDGE + proud)), Math.max(side * EDGE, side * (EDGE + proud)), y0, y1, tail, front - 0.2, SILVER), 'left', 'right',
        'up', 'down',
      )),
    );
  }
  parts.trim.push(
    ...joints.slice(1, -1).map((x) => only(block(x - 0.035, x + 0.035, low, high, front - 0.02, front + proud, SILVER), 'front', 'left', 'right')),
    // 轉角的直框、燈箱的底、兩側尾端的蓋板。
    ...[-1, 1].flatMap((side) => {
      const [a, b] = [side * (EDGE + proud), side * (EDGE - 0.07)];
      const [inner, outer] = [side * STORE.half, side * EDGE];
      return [
        only(block(Math.min(a, b), Math.max(a, b), low, high, front - 0.07, front + proud, SILVER), 'front', 'left', 'right'),
        only(block(Math.min(inner, outer), Math.max(inner, outer), low, high, tail, front, SILVER), 'down', 'back'),
      ];
    }),
    // 正面燈箱的底：前緣往下多一道滴水。
    only(block(-STORE.half, STORE.half, low, SOFFIT_Y, front - 0.16, front, SILVER), 'down', 'back'),
  );

  // 壓頂：一段一段的深色鋼板，接頭有一片蓋板。
  const cap = [high, high + 0.27] as const;
  parts.trim.push(
    only(block(-EDGE - 0.14, EDGE + 0.14, ...cap, -0.6, front + 0.16, COPING), 'front', 'back', 'up', 'down', 'left', 'right'),
    ...[-1, 1].map((side) => {
      const [a, b] = [side * (EDGE + 0.14), side * (STORE.half - 0.7)];
      return only(block(Math.min(a, b), Math.max(a, b), ...cap, tail - 0.1, -0.6, COPING), 'left', 'right', 'up', 'down', 'back');
    }),
    ...evenly(-EDGE, EDGE, 9.8).slice(1, -1).map((x) => only(
      block(x - 0.2, x + 0.2, cap[0], cap[1] + 0.025, -0.6, front + 0.185, shade(COPING, 1.12)), 'front', 'up', 'left', 'right',
    )),
  );
}

// ── 簷底 ─────────────────────────────────────────────────────────────────

/** 簷底的八盞燈。 */
const LAMPS = Array.from({ length: 8 }, (_, index) => -24.4 + 7 * index);

/** 店招底下的淺簷：一片一片的白板，嵌著一排燈，還有捕蟲燈與攝影機。燈整天不關，板子由燈照亮：燈旁邊亮，兩盞中間暗一點。 */
function soffit(parts: Parts, detail: BuildingOptions['detail']): void {
  const [back, front, y] = [GLASS_Z - 0.2, BAND.front - 0.16, SOFFIT_Y];
  // 發光的板子不擋太陽：上面再墊兩片一般的，影子才會落在窗戶上；高的那片離窗頂遠，貼著簷底的地方才不會漏光。
  for (const up of [0.06, 0.9]) {
    parts.trim.push(only(block(-STORE.half, STORE.half, y + up, y + up + 0.04, back, front, SOFFIT), 'down'));
  }
  const stops = [-STORE.half, ...LAMPS.flatMap((x) => [x - 1.72, x + 1.72, x + 3.5]).slice(0, -1), STORE.half];
  stops.slice(1).forEach((x1, index) => {
    const piece = plain(only(block(stops[index] ?? x1, x1, y, y + 0.1, back, front, SOFFIT), 'down'));
    parts.inside.push(tinge(piece, (x) => (LAMPS.some((lamp) => Math.abs(x - lamp) < 1.8) ? [0.9, 0.88, 0.8] : [0.6, 0.59, 0.55])));
  });
  for (const x of evenly(-STORE.half, STORE.half, 4.9).slice(1, -1)) {
    parts.trim.push(only(block(x - 0.03, x + 0.03, y - 0.015, y, back, front, shade(SOFFIT, 0.55)), 'down'));
  }
  for (const x of LAMPS) {
    parts.inside.push(plain(only(block(x - 1.72, x + 1.72, y - 0.05, y, -0.12, 0.62, 0xc4c2b9), 'down', 'front', 'back', 'left', 'right')));
    parts.inside.push(glowing(only(block(x - 1.6, x + 1.6, y - 0.07, y - 0.05, 0, 0.5, 0xffffff), 'down'), [2.1, 2, 1.75]));
  }
  const sides = detail === 'low' ? 8 : 16;
  // 捕蟲燈：黑色的籠子裡兩根藍光管。
  parts.matte.push(
    only(block(14.1, 15.5, 8.72, 9.4, 0.72, 1.16, 0x2b2e30), 'left', 'right', 'back', 'up'),
    only(block(14.1, 15.5, 8.72, 8.8, 0.72, 1.16, 0x2b2e30), 'front', 'down'),
    only(block(14.1, 15.5, 9.26, 9.4, 0.72, 1.16, 0x2b2e30), 'front'),
    ...evenly(14.2, 15.4, detail === 'low' ? 0.4 : 0.15).map((x) => only(block(x - 0.012, x + 0.012, 8.8, 9.26, 1.13, 1.155, 0x3a3e40), 'front', 'left', 'right')),
  );
  parts.inside.push(...[8.9, 9.08].map((at) => glowing(only(block(14.2, 15.4, at, at + 0.07, 0.9, 0.97, 0xffffff), 'front', 'down'), [0.45, 0.7, 2.3])));
  // 半球形的攝影機。
  parts.trim.push(tube(0.22, 0.2, 0.09, 2.7, y - 0.09, 0.3, 0xe6e6e0, sides));
  parts.enamel.push(tube(0.17, 0.1, 0.1, 2.7, y - 0.19, 0.3, 0x15181a, sides), tube(0.1, 0.02, 0.05, 2.7, y - 0.24, 0.3, 0x15181a, sides));
}

// ── 磁磚 ─────────────────────────────────────────────────────────────────

/** 一面白磁磚：照面的大小把磚稍微拉寬或壓窄，邊上都是整塊的磚。 */
function tiles([ax, az]: Spot, [bx, bz]: Spot, [y0, y1]: Spot): BufferGeometry[] {
  const long = Math.hypot(bx - ax, bz - az);
  const columns = Math.max(1, Math.round(long / TILE.wide));
  const rows = Math.max(1, Math.round((y1 - y0) / TILE.high));
  const pieces: BufferGeometry[] = [];
  for (let column = 0; column < columns; column += TILE.columns) {
    const across = Math.min(TILE.columns, columns - column);
    const at = (count: number): Spot => [ax + ((bx - ax) * count) / columns, az + ((bz - az) * count) / columns];
    for (let row = 0; row < rows; row += TILE.rows) {
      const up = Math.min(TILE.rows, rows - row);
      const y = (count: number): number => y0 + ((y1 - y0) * count) / rows;
      pieces.push(upright(at(column), at(column + across), [y(row), y(row + up)], [0, across / TILE.columns], [0, up / TILE.rows]));
    }
  }
  return pieces;
}

/** 兩端的柱子與玻璃底下的矮牆：混凝土的身體，外面貼磁磚。 */
function masonry(parts: Parts, faces: SignFace[]): void {
  const [left, first, doorLeft, doorRight, last, right] = [-STORE.half, LEFT_FRAMES[0], DOOR_FRAMES[0], DOOR_FRAMES[4], RIGHT_FRAMES[2], STORE.half];
  const [face, low] = [0.02, GLASS_Z + 0.3];
  const core = 0xb9b5aa;
  parts.stone.push(
    ...[[left, first], [last, right]].map(([x0 = 0, x1 = 0]) => only(block(x0 + 0.02, x1 - 0.02, 0, SOFFIT_Y, GLASS_Z - 0.3, 0, core), 'front', 'left', 'right')),
    ...[[first, doorLeft], [doorRight, last]].flatMap(([x0 = 0, x1 = 0]) => [
      only(block(x0, x1, 0, SILL, GLASS_Z - 0.3, low - 0.03, core), 'front', 'left', 'right', 'up'),
    ]),
  );
  // 窗台：一條微微往外斜的鋁板。
  parts.trim.push(...[[first, doorLeft], [doorRight, last]].map(([x0 = 0, x1 = 0]) => only(
    block(x0, x1, SILL, SILL + 0.07, GLASS_Z - 0.1, low + 0.08, FRAME), 'front', 'up', 'down', 'left', 'right',
  )));
  const shapes = [
    ...tiles([left, face], [first, face], [0, SOFFIT_Y]),
    ...tiles([last, face], [right, face], [0, SOFFIT_Y]),
    // 柱子朝玻璃的側面、朝外的側面（接到側牆的外牆板）。
    ...tiles([first, face], [first, GLASS_Z - 0.2], [0, SOFFIT_Y]),
    ...tiles([last, GLASS_Z - 0.2], [last, face], [0, SOFFIT_Y]),
    ...tiles([left - face, -2.62], [left - face, face], [0, SOFFIT_Y]),
    ...tiles([right + face, face], [right + face, -2.62], [0, SOFFIT_Y]),
    ...tiles([first, low], [doorLeft, low], [0, SILL]),
    ...tiles([doorRight, low], [last, low], [0, SILL]),
    ...tiles([doorLeft, low], [doorLeft, GLASS_Z - 0.2], [0, SILL]),
    ...tiles([doorRight, GLASS_Z - 0.2], [doorRight, low], [0, SILL]),
  ];
  faces.push({ size: [TILE.wide * TILE.columns, TILE.high * TILE.rows], shape: mergeGeometries(shapes), paint: whiteTiles, px: 56 });

  // 簷廊底下的地磚。
  const paver = 2.6;
  const spans = evenly(first, last, paver);
  faces.push({
    size: [paver, -GLASS_Z],
    shape: mergeGeometries(spans.slice(1).map((x1, index) => {
      const x0 = spans[index] ?? x1;
      return flat([x1 - x0, -GLASS_Z], [(x0 + x1) / 2, 0.03, GLASS_Z / 2], 180, -90);
    })),
    paint: redPavers,
    px: 48,
  });
}

// ── 玻璃與門 ─────────────────────────────────────────────────────────────

/** 一格玻璃四邊的黑色膠條。 */
function gasket(parts: Parts, [x0, x1]: Spot, [y0, y1]: Spot, z: number): void {
  const wide = 0.035;
  for (const [a, b, c, d] of [[x0, x1, y0, y0 + wide], [x0, x1, y1 - wide, y1], [x0, x0 + wide, y0, y1], [x1 - wide, x1, y0, y1]] as const) {
    parts.matte.push(only(block(a, b, c, d, z, z + 0.03, GASKET), 'front'));
  }
}

function windows(parts: Parts, faces: SignFace[], detail: BuildingOptions['detail']): void {
  const [bar, deep] = [0.2, 0.36];
  for (const xs of [LEFT_FRAMES, RIGHT_FRAMES]) {
    glazing(parts, GLASS_Z, xs, [SILL + 0.14, TRANSOM - bar / 2], FRAME, bar, deep);
    glazing(parts, GLASS_Z, xs, [TRANSOM + bar / 2, SOFFIT_Y - 0.06], FRAME, bar, deep);
    for (const [index, x1] of xs.slice(1).entries()) {
      const x0 = xs[index] ?? x1;
      const pane: Spot = [x0 + bar / 2, x1 - bar / 2];
      faces.push(
        { size: [6, 1.8], shape: upright([pane[0], GLASS_Z - 0.04], [pane[1], GLASS_Z - 0.04], [SILL + 0.2, STRIPE[0]]), paint: frosted, glow: 0.8, px: 40 },
        { size: [0.4, 0.27], shape: upright([pane[0], GLASS_Z + 0.03], [pane[1], GLASS_Z + 0.03], STRIPE), paint: glassStripe, px: 60 },
      );
      if (detail === 'high') {
        gasket(parts, pane, [SILL + 0.24, TRANSOM - bar], GLASS_Z + 0.01);
        gasket(parts, pane, [TRANSOM + bar, SOFFIT_Y - 0.16], GLASS_Z + 0.01);
      }
    }
  }
}

/** 自動門：兩旁固定、中間兩扇往旁邊滑；門楣是裝馬達的長箱子，上面一排氣窗。 */
function door(parts: Parts, faces: SignFace[], detail: BuildingOptions['detail']): void {
  const [left, slideLeft, middle, slideRight, right] = DOOR_FRAMES;
  const box = [DOOR_HEAD, DOOR_HEAD + 0.72] as const;
  const [fixed, sliding] = [GLASS_Z, GLASS_Z - 0.16];
  const leaf = (x0: number, x1: number, z: number, stile: number): void => {
    glazing(parts, z, [x0 + stile / 2, x1 - stile / 2], [0.21, DOOR_HEAD - 0.08], FRAME, stile, 0.12);
    // 門扇的下框比較高：擋鞋尖。
    parts.trim.push(only(block(x0, x1, 0.05, 0.42, z - 0.05, z + 0.055, FRAME), 'front', 'up'));
    faces.push({ size: [0.4, 0.27], shape: upright([x0 + stile, z + 0.03], [x1 - stile, z + 0.03], STRIPE), paint: glassStripe, px: 60 });
    if (detail === 'high') {
      gasket(parts, [x0 + stile, x1 - stile], [0.42, DOOR_HEAD - 0.18], z + 0.01);
    }
  };
  leaf(left + 0.06, slideLeft + 0.06, fixed, 0.16);
  leaf(slideRight - 0.06, right - 0.06, fixed, 0.16);
  leaf(slideLeft - 0.04, middle - 0.006, sliding, 0.14);
  leaf(middle + 0.006, slideRight + 0.04, sliding, 0.14);
  glazing(parts, GLASS_Z, DOOR_FRAMES, [box[1] + 0.06, SOFFIT_Y - 0.06], FRAME, 0.16, 0.36);
  parts.trim.push(
    ...[left, right].map((x) => only(block(x - 0.1, x + 0.1, 0, SOFFIT_Y, GLASS_Z - 0.18, GLASS_Z + 0.2, FRAME), 'front', 'left', 'right')),
    only(block(left, right, ...box, GLASS_Z - 0.2, GLASS_Z + 0.24, SILVER), 'front', 'up', 'down'),
    // 箱子正面的檢修蓋縫。
    ...[middle - 2.6, middle + 2.6].map((x) => only(block(x - 0.012, x + 0.012, box[0] + 0.04, box[1] - 0.04, GLASS_Z + 0.24, GLASS_Z + 0.25, shade(SILVER, 0.5)), 'front')),
  );
  parts.steel.push(only(block(left, right, 0.02, 0.05, GLASS_Z - 0.32, GLASS_Z + 0.12, 0xb9bcbc), 'up', 'front'));
  // 感應器：貼在門楣中間的黑色長條。
  parts.enamel.push(block(middle - 0.42, middle + 0.42, box[0] + 0.05, box[0] + 0.3, GLASS_Z + 0.24, GLASS_Z + 0.4, 0x16191b));
  parts.inside.push(glowing(only(block(middle + 0.24, middle + 0.29, box[0] + 0.15, box[0] + 0.2, GLASS_Z + 0.4, GLASS_Z + 0.405, 0xffffff), 'front'), [0.2, 1.6, 0.4]));
  const stick = (paint: SignPainter, size: Spot, x: number, y: number, z: number, px = 96): void => {
    faces.push({ size, shape: flat(size, [x, y, z + 0.03]), paint, px });
  };
  stick(automatic, [0.72, 0.5], (slideLeft + middle) / 2, 4.75, sliding);
  stick(automatic, [0.72, 0.5], (middle + slideRight) / 2, 4.75, sliding);
  stick(cameras, [0.74, 0.5], left + 1.22, 5.35, fixed);
  stick(services, [1.05, 1.35], right - 1.2, 4.55, fixed);
  stick(allDay, [1.1, 0.52], left + 1.22, 4.62, fixed);
}

/** 玻璃上沿的一排商品牌（薄燈箱，整天亮著，才不會在簷下暗成藍色）、玻璃裡面的海報、柱子上的兩塊直牌。 */
function notices(parts: Parts, faces: SignFace[]): void {
  for (const [index, [x, width, paint]] of LABELS.entries()) {
    const [y, half] = [7.02 + 0.04 * ((index * 5) % 3), width / 2];
    parts.trim.push(only(block(x - half - 0.035, x + half + 0.035, y - 0.835, y + 0.835, GLASS_Z + 0.01, GLASS_Z + 0.09, FRAME), 'front', 'left', 'right', 'up', 'down'));
    faces.push({ size: [width, 1.6], shape: flat([width, 1.6], [x, y, GLASS_Z + 0.115]), paint, glow: 1.05, always: true, px: 76 });
  }
  // 海報從裡面貼，每張都有一點點歪；天黑之後由店裡的燈透出來。
  for (const [paint, x, y, tilt] of [[riceSale, -23, 4.95, 0.012], [newTea, -10.45, 4.98, -0.008], [newSandwich, 2.75, 4.96, 0.006], [hiring, 22.2, 4.98, -0.01]] as const) {
    faces.push({ size: [1.9, 2.66], shape: flat([1.9, 2.66], [0, 0, 0]).rotateZ(tilt).translate(x, y, GLASS_Z - 0.03), paint, glow: 0.8, px: 66 });
  }

  // 直牌：鋁框的薄箱子鎖在磁磚上。
  for (const [paint, x, y, size] of [[openAllYear, 26.85, 5.7, [2.7, 4.6]], [tobacco, -28.55, 5.1, [0.9, 3.2]]] as const) {
    const [half, tall] = [size[0] / 2, size[1] / 2];
    parts.trim.push(only(block(x - half - 0.05, x + half + 0.05, y - tall - 0.05, y + tall + 0.05, 0.02, 0.15, SILVER), 'front', 'left', 'right', 'up', 'down'));
    faces.push({ size, shape: flat(size, [x, y, 0.175]), paint, px: 66 });
  }
}

export function storeFront(parts: Parts, faces: SignFace[], { detail }: BuildingOptions): void {
  signBand(parts, faces);
  soffit(parts, detail);
  masonry(parts, faces);
  // 簷下的窗框照得到上面的燈：越往上越偏暖，不然整排只剩天空的藍。其他的材質直接放進 parts。
  const framed: Parts = { ...parts, trim: [] };
  windows(framed, faces, detail);
  door(framed, faces, detail);
  notices(framed, faces);
  parts.trim.push(...framed.trim.map((piece) => tinge(piece, (_x, y) => (y > 5.8 ? [1.32, 1.08, 0.86] : 1))));
}
