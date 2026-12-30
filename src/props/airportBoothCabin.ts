// 4-6 票亭：直紋鋼板的小屋，上半截三面是玻璃。朝出場車道（北）的中間是收錢的拉窗，東頭是門，西頭是實牆、掛著冷氣。
// 裡面自己發光（inside）：從三面都看得進去，所以每一樣都是整塊的。
import { CircleGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { arc, bent, EAST, place, WEST, type AlleyParts } from './alleyKit';
import { AROUND, BLACK, BLUE, CABIN, GRAPHITE, lit, PANEL_WHITE, round, SHOWN } from './airportBoothKit';
import { grid, grime, runs, underLamps, type Lamps } from './cityGarageKit';
import { tinted } from './lotProps';
import { block, only, shade, type BoxFace } from './partShapes';
import { rounded } from './publicGarageIsland';
import { lettering } from './signLetters';
import { panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const { x0: WEST_X, x1: EAST_X, half: HALF, plinth: PLINTH, sill: SILL, head: HEAD, top: TOP } = CABIN;
const MIDDLE = (WEST_X + EAST_X) / 2;
const LONG = EAST_X - WEST_X;
/** 不鏽鋼也用噴漆的金屬：晚上沒有東西可以映，真的鏡面會是黑的。 */
const STAINLESS = 0xb0b4b3;
/** 牆板的上緣；屋簷的底。 */
const SKIN_TOP = SILL - 0.1;
const EAVE = 7.42;

/** 繞票亭一圈的一條：四面，out 是突出牆面多少。 */
const ring = (y0: number, y1: number, out: number, color: number, ...more: readonly BoxFace[]): BufferGeometry =>
  only(block(WEST_X - out, EAST_X + out, y0, y1, -HALF - out, HALF + out, color), ...AROUND, ...more);

/** 鋼板的直紋：一道一道的暗溝。 */
function ribs(side: AlleyParts, half: number, y0: number, y1: number, detail: VehicleDetail): void {
  const count = Math.round((2 * half - 0.5) / (detail === 'low' ? 1.35 : 0.45));
  for (let rib = 0; rib <= count; rib += 1) {
    const x = -half + 0.25 + ((2 * half - 0.5) * rib) / count;
    side.trim.push(panel(x - 0.035, x + 0.035, y0, y1, 0.02, shade(PANEL_WHITE, 0.62)));
  }
}

/** 一面有窗的牆，朝 +Z、中心在 x = 0：下半截鋼板、窗框、玻璃。bars 是窗梃的位置。 */
function windowWall(side: AlleyParts, half: number, bars: readonly number[], detail: VehicleDetail): void {
  ribs(side, half, PLINTH + 0.12, SKIN_TOP - 0.1, detail);
  for (const x of bars) {
    side.metal.push(only(block(x - 0.05, x + 0.05, SILL, HEAD, -0.14, 0.01, GRAPHITE), 'front', 'back', 'left', 'right'));
  }
  const edges = [-half + 0.14, ...bars, half - 0.14];
  for (const [index, from] of edges.slice(0, -1).entries()) {
    side.glass.push(panel(from, edges[index + 1] ?? from, SILL, HEAD, -0.07, 0xffffff));
  }
}

/** 收錢的拉窗：上下軌道、開了一半的那一扇、窗台上的不鏽鋼檯面、下面的傳錢抽屜。 */
function cashWindow(side: AlleyParts, low: boolean): void {
  const [left, right] = [-1.55, 1.55];
  side.metal.push(
    only(block(left, right, SILL - 0.05, SILL + 0.02, -0.5, 0.21, STAINLESS), ...SHOWN),
    only(block(left, right, SILL + 0.02, SILL + 0.09, -0.1, 0.03, STAINLESS), 'front', 'up'),
    only(block(left, right, HEAD - 0.09, HEAD, -0.1, 0.03, STAINLESS), 'front', 'down'),
  );
  // 往旁邊推開的一扇，框比固定的那一扇突出來。
  const [x0, x1, z] = [0.35, 1.95, 0.015];
  for (const [fromX, toX, fromY, toY] of [[x0, x0 + 0.09, SILL + 0.09, HEAD - 0.09], [x1 - 0.09, x1, SILL + 0.09, HEAD - 0.09], [x0, x1, SILL + 0.09, SILL + 0.18], [x0, x1, HEAD - 0.18, HEAD - 0.09]] as const) {
    side.metal.push(only(block(fromX, toX, fromY, toY, z - 0.04, z + 0.03, 0x575d60), ...SHOWN));
  }
  side.metal.push(only(block(-0.72, 0.72, 2.72, 3.12, 0, 0.09, STAINLESS), ...SHOWN));
  side.trim.push(panel(-0.6, 0.6, 2.98, 3.03, 0.095, BLACK));
  if (!low) {
    // 抽屜的把手、對講的圓孔、窗上的貼紙。
    side.metal.push(only(block(-0.25, 0.25, 2.79, 2.84, 0.09, 0.15, 0x8d9190), ...SHOWN));
    side.trim.push(
      round(-2.4, 2.9, 0.012, 0.21, 0x2a2e30, 16),
      panel(1.05, 1.55, 6.05, 6.4, 0.06, 0xdedbd0),
      panel(1.09, 1.26, 6.12, 6.24, 0.065, 0x274d7d),
      panel(1.3, 1.51, 6.12, 6.24, 0.065, 0xa8452c),
    );
  }
}

/** 東頭的門：深色的門框、下半截的踢板、門把與鉸鏈；玻璃裡面掛著亮的牌子。 */
function door(side: AlleyParts, open: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [left, right, bottom] = [-1.24, 1.24, 0.08];
  const frame = (x0: number, x1: number, y0: number, y1: number, out: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, -0.02, out, color), ...SHOWN);
  side.metal.push(
    frame(left - 0.09, left, bottom, HEAD, 0.05, GRAPHITE), frame(right, right + 0.09, bottom, HEAD, 0.05, GRAPHITE), frame(left - 0.09, right + 0.09, HEAD, HEAD + 0.09, 0.05, GRAPHITE),
    // 門扇：邊框與下半截。
    frame(left + 0.03, right - 0.03, bottom + 0.05, 3.25, 0.035, PANEL_WHITE),
    frame(left + 0.03, left + 0.25, 3.25, HEAD - 0.03, 0.035, PANEL_WHITE), frame(right - 0.25, right - 0.03, 3.25, HEAD - 0.03, 0.035, PANEL_WHITE), frame(left + 0.25, right - 0.25, HEAD - 0.25, HEAD - 0.03, 0.035, PANEL_WHITE),
  );
  side.metal.push(frame(left + 0.1, right - 0.1, bottom + 0.1, bottom + 0.75, 0.045, STAINLESS));
  side.metal.push(frame(right - 0.22, right - 0.08, 2.75, 3.15, 0.055, 0x7d817f), frame(right - 0.52, right - 0.12, 3, 3.06, 0.14, 0xb9bcba));
  if (!low) {
    side.metal.push(...[0.8, 3.5, 6.3].map((y) => frame(left - 0.03, left + 0.03, y, y + 0.32, 0.07, 0x8d9190)));
    for (let slat = 0; slat < 5; slat += 1) {
      side.trim.push(panel(-0.55, 0.55, 1.35 + 0.13 * slat, 1.41 + 0.13 * slat, 0.04, shade(PANEL_WHITE, 0.4)));
    }
  }
  // 「營業中」的燈牌掛在玻璃裡面。
  side.inside.push(
    lit(panel(-0.78, 0.78, 5.72, 6.32, -0.16, 0), options, [0.02, 0.03, 0.05]),
    lit(lettering(open, { x: 0, y: 5.85, z: -0.145, height: 0.34, depth: 0, color: 0, tracking: 0.16 }, options.detail), options, [0.25, 2.2, 0.8]),
  );
}

export function cabin(parts: AlleyParts, open: string, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  parts.stone.push(ring(0, PLINTH, 0.1, 0x8b877d, 'up'));
  parts.trim.push(
    ring(PLINTH, PLINTH + 0.1, 0.02, GRAPHITE, 'up'),
    ring(PLINTH + 0.1, SKIN_TOP, 0, PANEL_WHITE),
    ring(HEAD, EAVE, 0, GRAPHITE),
    // 屋頂：四周突出的圓角封板，底下一道亮的邊。
    ...rounded({ x0: WEST_X - 0.32, x1: EAST_X + 0.32, back: -1.84, front: 1.84, top: 0 }, 0.16, low ? 1 : 4, [[0.05, EAVE - 0.03], [0, EAVE + 0.02], [0, TOP - 0.08], [0.06, TOP], [0.3, TOP]], shade(BLUE, 0.62)),
    only(block(WEST_X - 0.3, EAST_X + 0.3, EAVE - 0.03, EAVE - 0.02, -1.8, 1.8, 0xb5b5ae), 'down'),
    only(block(WEST_X - 0.02, EAST_X + 0.02, TOP - 0.02, TOP + 0.015, -1.52, 1.52, 0x747977), 'up'),
  );
  parts.metal.push(ring(SKIN_TOP, SILL, 0.05, STAINLESS, 'up', 'down'));
  for (const x of [WEST_X, EAST_X - 0.17]) {
    for (const z of [-HALF, HALF - 0.17]) {
      parts.metal.push(only(block(x, x + 0.17, SILL, HEAD, z, z + 0.17, GRAPHITE), ...AROUND));
    }
  }

  const half = LONG / 2;
  place(parts, Math.PI, MIDDLE, -HALF, (side) => {
    windowWall(side, half, [-1.6, 1.6], detail);
    cashWindow(side, low);
  });
  place(parts, 0, MIDDLE, HALF, (side) => { windowWall(side, half, [-1.35, 1.35], detail); });
  place(parts, WEST, WEST_X, 0, (side) => {
    side.trim.push(panel(-HALF + 0.17, HALF - 0.17, SILL, HEAD, 0, PANEL_WHITE));
    ribs(side, HALF, PLINTH + 0.12, SKIN_TOP - 0.1, detail);
    airConditioner(side, low);
  });
  place(parts, EAST, EAST_X, 0, (side) => {
    side.glass.push(panel(-1.02, 1.02, 3.25, HEAD - 0.2, 0, 0xffffff));
    door(side, open, options);
  });
  roofThings(parts, low);
  weather(parts, low);
}

/** 窗下的冷氣：機身、百葉、滴水的管子。 */
function airConditioner(side: AlleyParts, low: boolean): void {
  side.metal.push(only(block(-0.82, 0.82, 1.25, 2.55, 0, 0.58, 0xbdbcb4), ...SHOWN));
  for (let slat = 0; slat < (low ? 3 : 8); slat += 1) {
    const pitch = low ? 0.36 : 0.135;
    side.metal.push(only(block(-0.7, 0.7, 1.36 + slat * pitch, 1.36 + (slat + 0.45) * pitch, 0.58, 0.6, 0x4c5052), 'front', 'up', 'down'));
  }
}

/** 屋頂上：扁的空調、從棚子的柱子拉過來的電線管、角落的監視器。 */
function roofThings(parts: AlleyParts, low: boolean): void {
  parts.trim.push(...rounded({ x0: 2.4, x1: 5.1, back: -0.95, front: 0.95, top: 0 }, 0.25, low ? 1 : 4, [[0.12, TOP + 0.06], [0, TOP + 0.14], [0, TOP + 0.6], [0.16, TOP + 0.74], [0.5, TOP + 0.76]], 0x9da19e));
  for (let slat = 0; slat < (low ? 2 : 6); slat += 1) {
    const x = 2.75 + slat * (low ? 1 : 0.36);
    parts.trim.push(only(block(x, x + 0.16, TOP + 0.24, TOP + 0.5, -0.965, 0.965, 0x3a3f41), 'front', 'back'));
  }
  const corner = [EAST_X - 0.5, 1.25] as const;
  parts.metal.push(
    pipe(bent([[EAST_X + 1.1, 9.6, 1.12], [EAST_X + 0.5, 9.6, 1.12], [EAST_X - 0.9, TOP + 0.9, 0.7], [EAST_X - 0.9, TOP, 0.7]], 0.5, low ? 1 : 4), 0.055, 0xa9acaa, low ? 4 : 7, 'open'),
    tube(0.16, 0.16, 0.12, corner[0], TOP, corner[1], 0xa9aca8, low ? 6 : 12),
  );
}

/** 牆腳濺的泥、窗台底下的水痕。 */
function weather(parts: AlleyParts, low: boolean): void {
  for (const [turn, x, z, half, seed] of [[Math.PI, MIDDLE, -HALF, LONG / 2, 31], [0, MIDDLE, HALF, LONG / 2, 37], [EAST, EAST_X, 0, HALF, 41]] as const) {
    place(parts, turn, x, z, (side) => {
      side.stains.push(grime([-half + 0.05, half - 0.05], PLINTH + 0.1, 1.25, 0.05, 0.34), runs([-half + 0.3, half - 0.3], SKIN_TOP - 0.02, Math.round(half * (low ? 1 : 3)), 1.1, 0.04, seed));
    });
  }
}

// ── 裡面 ─────────────────────────────────────────────────────────────────

const WOOD = 0x7d6249;
/** 南面放下來的捲簾：從 x 到 x，拉到多高。 */
const BLINDS = [[0.22, 2.58, 4.5], [5.42, 7.78, 5.3]] as const;
const COUNTER = 3.34;

export function cabinInside(parts: AlleyParts, options: BuildingOptions): void {
  const { lampsLit, detail } = options;
  const low = detail === 'low';
  const [west, east, north, south, floor, ceiling] = [WEST_X + 0.16, EAST_X - 0.16, -HALF + 0.16, HALF - 0.16, PLINTH + 0.05, HEAD + 0.02];
  // 天花板的兩片燈，加上電熱器橘色的光。
  const lamps: Lamps = { at: [[2.2, ceiling - 0.3, 0], [5.8, ceiling - 0.3, 0]], power: lampsLit ? 6.5 : 0, fill: lampsLit ? 0.3 : 0.1, tint: [1.12, 0.96, 0.72] };
  const wall = 0xb4ae9e;
  const linen = 0xd8cdb4;
  const rng = createRng(0x4b1);
  const things: BufferGeometry[] = [
    // 窗台以下的牆、地板、天花板。
    grid([west, floor, north], [east - west, 0, 0], [0, SILL - floor, 0], 4, 2, wall),
    grid([east, floor, south], [west - east, 0, 0], [0, SILL - floor, 0], 4, 2, wall),
    grid([west, floor, south], [0, 0, north - south], [0, SILL - floor, 0], 2, 2, wall),
    grid([east, floor, north], [0, 0, south - north], [0, SILL - floor, 0], 2, 2, wall),
    grid([west, floor, south], [east - west, 0, 0], [0, 0, north - south], 4, 2, 0x4e4a43),
    grid([west, ceiling, north], [east - west, 0, 0], [0, 0, south - north], 6, 2, 0xd2cec2),
    // 西頭是實牆；對面的窗放下了兩片捲簾，一片只拉到一半。
    grid([west, SILL, south], [0, 0, north - south], [0, ceiling - SILL, 0], 3, 4, wall),
    ...BLINDS.map(([x0, x1, y]) => grid([x1, y, south - 0.02], [x0 - x1, 0, 0], [0, ceiling - y, 0], 4, 4, linen)),
    // 檯面：拉窗底下一長條、對面一條窄的架子。
    block(west + 0.1, east - 1.9, COUNTER - 0.12, COUNTER, north, north + 0.95, WOOD),
    block(west + 0.1, west + 1.5, floor, COUNTER - 0.12, north, north + 0.85, 0x4a4f52),
    block(west, east - 1.4, COUNTER - 0.1, COUNTER, south - 0.55, south, WOOD),
    // 收銀機：抽屜、鍵盤、給客人看的小螢幕；旁邊是刷卡機。
    block(4.2, 5.3, COUNTER, COUNTER + 0.34, north + 0.12, north + 0.92, 0x2a2e30),
    block(4.35, 5.15, COUNTER + 0.34, COUNTER + 0.56, north + 0.3, north + 0.9, 0x3b4043),
    block(4.45, 5.05, COUNTER + 0.95, COUNTER + 1.3, north + 0.16, north + 0.26, 0x1c2022),
    block(4.71, 4.79, COUNTER + 0.34, COUNTER + 0.95, north + 0.18, north + 0.24, 0x1c2022),
    // 收費員的螢幕：畫面朝南，西邊再一台監視畫面朝東。
    block(1.9, 3.35, COUNTER + 0.34, COUNTER + 1.32, north + 0.32, north + 0.42, 0x1d2123),
    block(2.5, 2.75, COUNTER, COUNTER + 0.4, north + 0.34, north + 0.42, 0x1d2123),
    block(2.3, 2.95, COUNTER, COUNTER + 0.04, north + 0.2, north + 0.6, 0x1d2123),
    block(west + 0.02, west + 0.14, 5.45, 6.55, -0.3, 1.1, 0x1d2123),
    // 高腳椅：中柱、椅面、椅背，背上披著反光背心。
    tinted(new CylinderGeometry(0.07, 0.07, 1.6, 6, 1, true).translate(3.4, floor + 0.9, 0.35), 0x7b8082),
    tinted(new CylinderGeometry(0.66, 0.6, 0.2, low ? 8 : 16).translate(3.4, floor + 1.85, 0.35), 0x24282c),
    block(2.95, 3.85, floor + 2.35, floor + 3.75, 0.86, 0.97, 0x24282c),
    block(2.87, 3.93, floor + 2.6, floor + 3.82, 0.82, 1.02, 0xc7cf2e),
    block(2.86, 3.94, floor + 2.95, floor + 3.1, 0.81, 1.03, 0xd9d7cd),
    // 電熱器：窄架子的西頭，正面朝窗。
    block(0.75, 1.75, COUNTER, COUNTER + 0.86, south - 0.5, south - 0.12, 0xcfcdc4),
    // 掛在西牆的外套。
    block(west, west + 0.24, 3.9, 5.3, -1.28, -0.62, 0x37506b),
  ];
  if (!low) {
    things.push(
      tinted(new CylinderGeometry(0.62, 0.68, 0.09, 14).translate(3.4, floor + 0.1, 0.35), 0x33373a),
      // 保溫瓶、紙杯、筆筒、收據印表機、票根、對講機的底座。
      tinted(new CylinderGeometry(0.12, 0.13, 0.78, 10).translate(2.6, COUNTER + 0.39, south - 0.28), 0x2f6b57),
      tinted(new CylinderGeometry(0.13, 0.1, 0.33, 10).translate(3.7, COUNTER + 0.17, north + 0.5), 0xe2dccd),
      tinted(new CylinderGeometry(0.1, 0.1, 0.3, 8).translate(5.55, COUNTER + 0.15, north + 0.3), 0x5d3f2f),
      ...[-0.03, 0.03, 0.06].map((dx, pen) => block(5.55 + dx, 5.57 + dx, COUNTER + 0.2, COUNTER + 0.52 + 0.03 * pen, north + 0.29, north + 0.31, [0xb3372c, 0x274d7d, 0x23272b][pen] ?? 0x23272b)),
      block(3.95, 4.65, COUNTER, COUNTER + 0.42, south - 0.5, south - 0.05, 0x34393c),
      block(4.05, 4.5, COUNTER + 0.42, COUNTER + 0.62, south - 0.3, south - 0.28, 0xeae6d8),
      ...[0, 1, 2, 3].map((sheet) => block(5 + 0.05 * rng(), 5.5 + 0.06 * rng(), COUNTER + 0.03 * sheet, COUNTER + 0.03 * sheet + 0.025, south - 0.48, south - 0.12, [0xe9e4d3, 0xe3cd7f, 0xdfe5e6, 0xe9e4d3][sheet] ?? 0xe9e4d3)),
      // 一小盆植物。
      tinted(new CylinderGeometry(0.17, 0.13, 0.25, 9).translate(6.05, COUNTER + 0.13, south - 0.28), 0xb0603c),
      ...Array.from({ length: 7 }, (_, leaf) => {
        const angle = leaf * 0.9;
        return pipe(arc(0, 0, 0, 0.3, 170, 100, 3), 0.035, leaf % 2 === 0 ? 0x4f8a4c : 0x3c7443, 4, 'capped').translate(0.3, 0, 0).rotateY(angle).translate(6.05, COUNTER + 0.24, south - 0.28);
      }),
      // 西牆：月曆、掛著鑰匙的板子。
      block(west, west + 0.04, 4, 5.2, 0, 0.9, 0xe6e1d2),
      block(west + 0.04, west + 0.05, 4.8, 5.15, 0.05, 0.85, 0x4e7f9c),
      // 貼在拉窗旁邊的便條。
      block(1.1, 1.45, 5.6, 6, north + 0.02, north + 0.03, 0xe9dc8e),
      block(0.6, 0.98, 5.75, 6.15, north + 0.02, north + 0.03, 0xeae6d8),
    );
  }
  parts.inside.push(
    ...things.map((piece) => underLamps(piece, lamps)),
    // 捲簾的背面：光透過布，朝進場車道。
    ...BLINDS.map(([x0, x1, y]) => lit(grid([x0, y, south], [x1 - x0, 0, 0], [0, ceiling - y, 0], 1, 1, 0), options, [0.62, 0.49, 0.31])),
  );

  const on = (geometry: BufferGeometry, r: number, g: number, b: number): void => { parts.inside.push(lit(geometry, options, [r, g, b])); };
  for (const x of [2.2, 5.8]) {
    on(only(block(x - 0.95, x + 0.95, ceiling - 0.09, ceiling - 0.02, -0.42, 0.42, 0), ...AROUND, 'down'), 2.3, 2.02, 1.5);
  }
  // 電熱器的三條燒紅的石英管，與後面反光板的橘色。
  on(panel(-0.42, 0.42, 0.12, 0.74, 0, 0).rotateY(Math.PI).translate(1.25, COUNTER, south - 0.505), 0.42, 0.1, 0.02);
  for (const y of [0.25, 0.43, 0.61]) {
    on(panel(-0.4, 0.4, y - 0.03, y + 0.03, 0, 0).rotateY(Math.PI).translate(1.25, COUNTER, south - 0.515), 3.2, 0.85, 0.12);
  }
  // 螢幕：收費員的畫面（朝南）、收據金額（朝北）、四格監視畫面（朝東）。
  on(panel(1.96, 3.29, COUNTER + 0.4, COUNTER + 1.26, north + 0.43, 0), 0.16, 0.3, 0.46);
  on(panel(2.05, 2.7, COUNTER + 0.95, COUNTER + 1.15, north + 0.44, 0), 0.7, 0.85, 0.95);
  on(panel(-0.24, 0.24, 1.0, 1.25, 0, 0).rotateY(Math.PI).translate(4.75, COUNTER, north + 0.15), 0.12, 1.15, 0.5);
  for (const [index, [z, y]] of ([[0.05, 5.52], [0.72, 5.52], [0.05, 6.03], [0.72, 6.03]] as const).entries()) {
    on(panel(-0.32, 0.32, 0, 0.47, 0, 0).rotateY(EAST).translate(west + 0.15, y, z), 0.24 + 0.08 * (index % 2), 0.33 + 0.05 * index, 0.4);
  }
  on(tinted(new CircleGeometry(0.035, 6).rotateY(Math.PI), 0).translate(1.62, COUNTER + 0.08, south - 0.51), 1.6, 0.1, 0.05);
}
