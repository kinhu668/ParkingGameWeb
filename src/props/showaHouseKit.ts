// 5-3 昭和商店街兩側共用的整間店屋：兩層樓木造的殼（樓上的牆與窗、山牆、後牆、瓦屋頂）、看板建築的平頂門面、
// 一樓的柱子大樑與氣窗、櫥窗，還有遠處看的整間小店（farShop）。近的店在自己的檔案裡擺一樓與店裡。
// 單位是英尺；正面朝 +Z，牆面在 z = 0，y = 0 是柏油路面。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { EAST, streaks, WEST } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import type { Rgb } from './interiorKit';
import type { SignPainter } from './japanSigns';
import { quad, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { clapboards, facing, frosted, lights, mortar, powerOf, signBoard, slidingDoors, upright, type ShowaHouse, type ShowaShop } from './showaKit';
import { corrugated, eaveGutter, gableEnd, rainPipe, ridged, roofAt, tiledRoof, wallTop, type TiledRoof } from './showaRoofKit';
import { woodWindow, type WoodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';

const GUTTER = 0x77705f;

export interface TimberHouse {
  /** 左右兩面山牆、往後多深。 */
  readonly x: Spot;
  readonly depth: number;
  /** 屋脊的方向：不給是平入（屋簷朝街），true 是妻入（山牆朝街）。 */
  readonly gabled?: true;
  readonly eave: number;
  readonly tone: number;
  /** 樓上的牆：下見板或灰泥，從 from 那麼高開始（以下是店面，自己做）。 */
  readonly clad: 'boards' | 'mortar';
  readonly color: number;
  readonly from: number;
  readonly frame: number;
  readonly windows: readonly Omit<WoodWindow, 'color'>[];
  /** 簷口做不做一片一片的軒瓦與椽子。 */
  readonly near?: boolean;
  /** 妻入的山牆三角是灰泥的（不給就是直的板子）。 */
  readonly plaster?: true;
}

/** 屋頂的尺寸；妻入的在轉了 90 度的座標裡（本地的 x 往北、z 往東）。 */
function roofOf({ x: [x0, x1], depth, gabled, eave, tone, near = true }: TimberHouse): TiledRoof {
  const close = near ? (['front'] as const) : [];
  return gabled === true
    ? { x: [-1.9, depth + 1.4], eaves: [x0 - x1 - 0.2, 0.2], walls: [x0 - x1, 0], eave, tone, near: [], gutter: GUTTER }
    : { x: [x0 - 0.2, x1 + 0.2], eaves: [-depth - 1.8, 2.1], walls: [-depth, 0], eave, tone, near: close, gutter: GUTTER };
}
export const houseBlock = (house: TimberHouse): BuildingBlock => {
  const roof = roofOf(house);
  return { x0: house.x[0], x1: house.x[1], front: 0, back: -house.depth, top: roofAt(roof, (roof.eaves[0] + roof.eaves[1]) / 2) };
};

/** 樓上與屋頂：正面的牆與窗、兩側的山牆、後牆的兩扇窗、瓦屋頂、天溝與前面的落水管。 */
export function timberShell(shop: ShowaShop, house: TimberHouse): void {
  const { parts, low, rng, options } = shop;
  const { x: [x0, x1], depth, gabled = false, clad, color, from, frame, windows, plaster } = house;
  const roof = roofOf(house);
  const top = gabled ? roof.eave - 0.3 : wallTop(roof, 0);
  const holes = windows.map(({ hole }) => hole);
  if (clad === 'boards') {
    clapboards(shop, [x0 + 0.4, x1 - 0.4, from, top], 0, { color }, holes);
  } else {
    mortar(shop, [x0 + 0.4, x1 - 0.4, from, top], 0, color, holes, 0.3);
    parts.stains.push(streaks(options.detail)((x0 + x1) / 2, x1 - x0 - 1, top, low ? 6 : 14, 3, 0, Math.floor(9000 * rng())));
  }
  for (const x of [x0, x1 - 0.42]) {
    parts.wood.push(timber([x, x + 0.42], [from, top], [-0.3, 0.06], frame, rng, 'front', 'left', 'right'));
  }
  for (const each of windows) {
    woodWindow(shop, 0.02, { ...each, color: frame });
  }
  const side = clad === 'boards' ? 0x9a8f80 : shade(color, 0.84);
  // 兩側的牆比角落的柱子退進去一點點，不疊在同一個平面上閃爍。
  const inset = 0.02;
  if (gabled) {
    // 山牆的三角：直的板子、中間一道橫樑、頂上的通風口。
    const middle = (x0 + x1) / 2;
    const line = (x: number): number => wallTop(roof, x - x1);
    if (plaster === true) {
      parts.stucco.push(polygons([[new Vector3(x0, top, 0), new Vector3(x1, top, 0), new Vector3(middle, line(middle), 0)]], color));
    } else {
      parts.wood.push(upright(shop, [x0, x1], top, line, -0.02, 0.9, shade(color, 1.1), middle));
    }
    parts.wood.push(
      timber([x0, x1], [top - 0.28, top + 0.06], [0, 0.16], frame, rng, 'front', 'up', 'down'),
      ...spread(line(middle) - 2.2, line(middle) - 1.3, low ? 2 : 5).map((y) => timber([middle - 0.75, middle + 0.75], [y, y + 0.1], [0, 0.12], frame, rng, 'front', 'up', 'down')),
    );
    parts.stucco.push(
      panel(-x1, -x0, 0, top, 0, side).rotateY(Math.PI).translate(0, 0, -depth),
      polygons([[new Vector3(x1, top, -depth), new Vector3(x0, top, -depth), new Vector3(middle, line(middle), -depth)]], side),
    );
    facing(shop, EAST, x1, 0, (east) => {
      east.parts.stucco.push(panel(0, depth, 0, top + 0.3, -inset, side), panel(-depth, 0, 0, top + 0.3, -inset, side).rotateY(Math.PI).translate(0, 0, x0 - x1));
      tiledRoof(east, roof);
    });
  } else {
    parts.stucco.push(gableEnd(roof, x0 + inset, -1, 0, side), gableEnd(roof, x1 - inset, 1, 0, side));
    tiledRoof(shop, roof);
    rainPipe(shop, [[x0 + 0.24, roof.eave - 0.25, 2.2], [x0 + 0.24, roof.eave - 0.8, 1.6], [x0 + 0.24, roof.eave - 1.7, 0.2], [x0 + 0.24, from + 0.3, 0.2]], GUTTER);
  }
  if (!gabled) {
    rearWall(shop, house, wallTop(roof, -depth));
  }
}

/** 後牆：下半截是浪板，上面一扇亮的、一扇暗的窗，角落一根落水管。只有從上面看得到，做得簡單。 */
function rearWall(shop: ShowaShop, { x: [x0, x1], depth, color, frame, near = true }: TimberHouse, top: number): void {
  facing(shop, Math.PI, 0, -depth, (rear) => {
    const [a, b] = [-x1, -x0];
    rear.parts.rust.push(ridged(upright(rear, [a, b], 0, () => 9.2, 0, 2.6, shade(color, 0.95))));
    rear.parts.stucco.push(panel(a, b, 9.2, top, 0, shade(color, 0.86)));
    for (const [share, life] of near || !shop.low ? ([[0.3, 'curtain'], [0.72, 'dark']] as const) : []) {
      const x = a + (b - a) * share;
      woodWindow({ ...rear, low: true }, 0.24, { hole: [x - 2.4, x + 2.4, 12.4, 16.2], life, leaves: 2, rows: 2, color: frame, bright: 0.8 });
    }
    rainPipe(rear, [[b - 0.5, top - 0.2, 0.2], [b - 0.5, 0.2, 0.2]], GUTTER);
  });
}

// ── 看板建築：平頂的門面 ─────────────────────────────────────────────────

export interface Billboard {
  readonly x: Spot;
  readonly depth: number;
  /** 女兒牆的頂；中間高起來的一階：左、右、頂。 */
  readonly top: number;
  readonly step?: Opening;
  readonly color: number;
  readonly tin: number;
}

/** 門面後面的房子：女兒牆的背面與壓頂、往後斜的浪板屋頂、兩側與後面的牆。正面自己做。 */
export function billboardShell(shop: ShowaShop, { x: [x0, x1], depth, top, step, color, tin }: Billboard): void {
  const { parts, low, rng } = shop;
  const [high, foot] = [top - 1.4, top - 4.6];
  const side = shade(color, 0.82);
  parts.stucco.push(
    only(block(x0, x1, high - 0.5, top, -0.9, 0, color), 'back'), only(block(x0, x1, high, top, -0.9, 0, color), 'left', 'right'),
    ...[[x0, -1], [x1, 1]].map(([x = 0, out = 1]) => {
      const face = [new Vector3(x, 0, 0), new Vector3(x, 0, -depth), new Vector3(x, foot, -depth), new Vector3(x, high, -0.9), new Vector3(x, high, 0)];
      return polygons([out > 0 ? face : face.reverse()], side);
    }),
    panel(-x1, -x0, 0, foot, 0, side).rotateY(Math.PI).translate(0, 0, -depth),
  );
  const cap = (a: number, b: number, y: number): void => {
    parts.stone.push(only(block(a, b, y, y + 0.22, -1.05, 0.2, 0x9b9a8e), 'front', 'back', 'left', 'right', 'up', 'down'));
  };
  if (step === undefined) {
    cap(x0 - 0.03, x1 + 0.03, top);
  } else {
    parts.stucco.push(only(block(step[0], step[1], top, step[3], -0.9, 0.05, shade(color, 1.02)), 'front', 'back', 'left', 'right', 'down'));
    cap(x0 - 0.03, step[0], top);
    cap(step[1], x1 + 0.03, top);
    cap(step[0] - 0.15, step[1] + 0.15, step[3]);
  }
  const back = -depth - 1.2;
  parts.rust.push(corrugated(
    [new Vector3(x1 + 0.15, foot, back), new Vector3(x0 - 0.15, foot, back), new Vector3(x0 - 0.15, high + 0.1, -0.85), new Vector3(x1 + 0.15, high + 0.1, -0.85)],
    tin, rng, low, 0.45,
  ));
  parts.wood.push(timber([x0 - 0.15, x1 + 0.15], [foot - 0.4, foot - 0.03], [back, back + 0.1], 0x5a4838, rng, 'back', 'down'));
  eaveGutter(shop, [x0, x1], foot - 0.1, back - 0.16, GUTTER);
}

// ── 一樓 ─────────────────────────────────────────────────────────────────

/** 一樓的骨架：石頭的柱腳、柱子（每根給左右）、門楣上的大樑；head 是開口的頂。closed：柱子之間都是門，看不到柱子的側面。 */
export function groundFrame({ parts, low, rng }: ShowaShop, posts: readonly Spot[], head: number, color: number, closed = false): void {
  const sides = low ? [] : (['left', 'right', 'up'] as const);
  for (const [x0, x1] of posts) {
    parts.wood.push(timber([x0, x1], [0.3, head + 0.4], [-0.5, 0], color, rng, 'front', ...(low && closed ? [] : (['left', 'right'] as const))));
    parts.stone.push(only(block(x0 - 0.04, x1 + 0.04, 0, 0.3, -0.55, 0.03, 0x8f8a7e), 'front', ...sides));
  }
  parts.wood.push(timber([posts[0]?.[0] ?? 0, posts.at(-1)?.[1] ?? 0], [head, head + 0.45], [-0.4, 0.03], color, rng, 'front', 'down'));
}

/** 氣窗：門楣上一排小格子的窗，霧玻璃透著店裡的光。 */
export function transom(shop: ShowaShop, [x0, x1, y0, y1]: Opening, color: number, light: Rgb): void {
  const { parts, low, rng } = shop;
  const panes = Math.max(1, Math.round((x1 - x0) / (low ? 5 : 2.9)));
  parts.wood.push(timber([x0, x1], [y0 - 0.2, y0], [-0.42, -0.04], color, rng, 'front', 'down', ...(low ? [] : (['up'] as const))));
  for (const [index, right] of spread(x0, x1, panes).slice(1).entries()) {
    const left = x0 + ((x1 - x0) * index) / panes;
    parts.wood.push(...(low ? [right - 0.1] : [left, right - 0.1]).map((x) => timber([x, x + 0.1], [y0, y1], [-0.24, -0.14], color, rng, 'front')));
    lights(shop, [left + 0.1, right - 0.1, y0, y1], -0.2, low ? [3, 1] : [4, 2], color, 0.07);
    parts.inside.push(frosted(shop, [left, right, y0, y1], -0.3, dim(light, powerOf(shop) * (0.72 + 0.36 * rng()))));
  }
}

/** 大玻璃的櫥窗：木框分成幾片，下面接窗台。 */
export function showWindow({ parts, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, panes: number, color: number): void {
  const z = -0.12;
  for (const [index, x] of spread(x0, x1, panes).entries()) {
    const half = index === 0 || index === panes ? 0.12 : 0.08;
    parts.wood.push(timber([Math.max(x0, x - half), Math.min(x1, x + half)], [y0, y1], [z - 0.2, z], color, rng, 'front', 'left', 'right'));
  }
  parts.wood.push(
    timber([x0, x1], [y1 - 0.14, y1], [z - 0.2, z - 0.01], color, rng, 'front', 'down'),
    timber([x0, x1], [y0, y0 + 0.16], [z - 0.34, z + 0.12], color, rng, 'front', 'up'),
  );
  parts.glass.push(panel(x0, x1, y0 + 0.16, y1 - 0.14, z - 0.1, 0xffffff));
}

/** 一整排霧玻璃的拉門：柱子之間每一間兩扇，上面是氣窗。遠的店、關著的店用。 */
export function doorRow(shop: ShowaShop, [x0, x1]: Spot, bays: number, color: number, light: Rgb, kick = 2.1): void {
  const { parts, low, rng } = shop;
  const post = 0.4;
  const posts = spread(x0, x1 - post, bays).map((x): Spot => [x, x + post]);
  groundFrame(shop, posts, 8.3, color, true);
  for (const [index, [, left]] of posts.slice(0, -1).entries()) {
    const right = posts[index + 1]?.[0] ?? x1;
    transom(shop, [left, right, 7.05, 8.3], color, light);
    slidingDoors(shop, [left, right, 0.12, 6.85], -0.16, { leaves: low ? 1 : 2, kick, grid: [2, 3], color, frosted: { top: 6.66, light } });
    if (low) {
      // 兩扇門併成一片，中間疊在一起的門框補一條寬的。
      parts.wood.push(timber([(left + right) / 2 - 0.2, (left + right) / 2 + 0.2], [0.12, 6.85], [-0.2, -0.15], color, rng, 'front'));
    }
    parts.stone.push(only(block(left, right, 0, 0.12, -0.6, -0.02, 0x928d82), 'front', 'up'));
  }
}

/** 店裡的後牆：一間一根柱子、半截的腰板、頂上一道樑；z 是牆面，dado 是腰板的頂。 */
export function innerFrame({ solid, low, rng }: Room, [x0, x1]: Spot, z: number, dado: number, top: number, wood: number): void {
  const posts = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / (low ? 6 : 3.1))));
  const boards = spread(x0, x1, low ? 2 : Math.round((x1 - x0) / 0.8));
  solid.push(
    polygons(boards.slice(1).map((right, index) => quad(boards[index] ?? x0, right - 0.03, 0.1, dado, z + 0.03)), boards.slice(1).map(() => shade(wood, 0.95 + 0.4 * rng()))),
    sheet(x0, x1, dado, dado + 0.16, z + 0.06, shade(wood, 0.8), low ? 1 : 4),
    sheet(x0, x1, top - 0.55, top, z + 0.08, shade(wood, 0.7), low ? 1 : 4),
    ...posts.map((x) => sheet(Math.max(x0, x - 0.17), Math.min(x1, x + 0.17), 0.1, top, z + 0.07, shade(wood, 0.76), 1, low ? 1 : 3)),
  );
}

/**
 * 店裡左右兩側的牆，做法與後牆一樣；[back, front] 是從哪裡到哪裡。
 * low 只做西邊那一面：從起點往西開，看進店裡正對著它。北側的西邊在左手邊，南側（west = 'right'）在右手邊。
 */
export function innerSides(room: Room, [x0, x1]: Spot, [back, front]: Spot, dado: number, top: number, wood: number, west: 'left' | 'right' = 'left'): void {
  const walls: readonly (readonly [turn: number, x: number, span: Spot])[] = [[EAST, x0, [-front, -back]], [WEST, x1, [back, front]]];
  for (const [turn, x, span] of !room.low ? walls : west === 'left' ? walls.slice(0, 1) : walls.slice(1)) {
    const wall: Room = { ...room, solid: [] };
    innerFrame(wall, span, 0, dado, top, wood);
    room.solid.push(...wall.solid.map((piece) => piece.rotateY(turn).translate(x, 0, 0)));
  }
}

export interface FarShop {
  readonly house: TimberHouse;
  readonly bays: number;
  readonly sign: SignPainter;
  readonly light: Rgb;
  /** 招牌以外的東西：暖簾、酒桶。 */
  readonly extra?: (shop: ShowaShop) => void;
  /** 場地的燈光算到哪裡：這個範圍外的店沒有燈。不給是北側的（西 −120、東 130）。 */
  readonly lit?: Spot;
  /** 招牌從哪裡到哪裡；不給是整個門面。 */
  readonly board?: Spot;
}

/** 遠處的店：一排拉門、橫招牌、樓上。 */
export function farShop({ house, bays, sign, light, extra, lit = [-112, 122], board }: FarShop): ShowaHouse {
  const { x: [x0, x1], frame } = house;
  const [left, right] = board ?? [x0 + 0.5, x1 - 0.5];
  const block_ = houseBlock(house);
  const wide = (x1 - x0) * 0.8;
  const middle = (x0 + x1) / 2;
  const panels: LightPanel[] = [
    { at: [middle, 4.8, 0.4], facing: 180, size: [wide, 5], color: 0xffbf80, strength: 0.9 },
    ...house.windows.filter(({ life }) => life !== 'dark').map(({ hole: [a, b, c, d] }): LightPanel => ({
      at: [(a + b) / 2, (c + d) / 2, 0.6], facing: 180, size: [b - a, d - c], color: 0xffb468, strength: 0.4,
    })),
  ];
  return {
    build: (shop) => {
      doorRow(shop, [x0, x1], bays, frame, light);
      shop.parts.stucco.push(panel(x0, x1, 8.75, house.from, 0, 0xa3967e));
      signBoard(shop, [left, right, 9.1, 11.6], 0.42, sign, frame, { px: 24 });
      shop.parts.wood.push(only(bar([x0, house.from, 0.1], [x1, house.from, 0.1], 0.24, frame), 'left', 'right', 'up', 'down'));
      timberShell(shop, house);
      extra?.(shop);
    },
    blocks: [block_],
    lights: x1 > lit[0] && x0 < lit[1] ? panels : [],
    solids: x1 > lit[0] && x0 < lit[1] ? [block_] : [],
  };
}
