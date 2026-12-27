// 3-1 朝街那一面的一樓（剖面以下的牆、門窗與玻璃；剖面以上的橫樑、招牌與雨遮）：西邊的咖啡館、儲藏室的後門與消防送水口、
// 東邊街角的大廳。照街面做：牆在 z = 0、朝 +Z，擺到 z = 90（FRONT）。人行道在車道口兩邊慢慢高到 0.5 ft。
import { CircleGeometry, CylinderGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { createAlleyParts, EAST, place, type AlleyParts } from './alleyKit';
import { steelDoor } from './apartmentBasementWalls';
import { tinge } from './backyardHouses';
import { grid } from './cityGarageKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import { AROUND, CONCRETE, CUT, DOOR, FRONT, LEFT, LINTEL, RIGHT, TOWER, type Words } from './publicGarageKit';
import { BRONZE } from './publicGaragePassage';
import { cafe, lobby } from './publicGarageRooms';
import { lettering } from './signLetters';
import { addParts, awning, glassDoor, glazing, louver, panel, wall, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const GRANITE = 0x4b4d50;
const [GREEN, CREAM, BRASS] = [0x23453a, 0xe6dcc3, 0xb98d3e];
/** 咖啡館的門面、儲藏室的後門、大廳的玻璃：從左到右。 */
const SHOP = [-58.4, -25.6] as const;
const BACK_DOOR = [-23.4, -19.4] as const;
const GLASS = 16.4;
/** 朝巷子的那一面，玻璃從街角往北這麼長。 */
const SIDE_GLASS = 15.4;
const WALK = 0.5;

/** 磨光的石板牆腳：一片一片，縫是黑的。 */
function plinth(parts: AlleyParts, x0: number, x1: number, rng: () => number): void {
  const count = Math.max(1, Math.round((x1 - x0) / 2.8));
  parts.trim.push(only(block(x0, x1, 0, 2.4, 0, 0.05, 0x141516), 'front', 'left', 'right', 'up'));
  for (let index = 0; index < count; index += 1) {
    const [a, b] = [x0 + ((x1 - x0) * index) / count, x0 + ((x1 - x0) * (index + 1)) / count];
    parts.trim.push(only(block(a + 0.02, b - 0.02, 0, 2.38, 0, 0.08, shade(GRANITE, 0.88 + 0.26 * rng())), 'front', 'left', 'right'));
  }
}

// ── 咖啡館 ───────────────────────────────────────────────────────────────

/** 木框的門面：矮牆、大玻璃、上面一排小窗，門往裡退 3 ft。 */
function shopfront(parts: AlleyParts, low: boolean): void {
  const [x0, x1] = SHOP;
  const [in0, in1, deep] = [-41.8, -36.8, 3];
  const [sill, head, top] = [2.5, 7.9, CUT - (low ? 0.2 : 0.13)];
  const z = -0.3;
  for (const [a, b, panes] of [[x0 + 0.1, in0, 2], [in1, x1 - 0.1, 2]] as const) {
    const xs = Array.from({ length: panes + 1 }, (_, index) => a + ((b - a) * index) / panes);
    glazing(parts, z, xs, low ? [sill, head, top] : [sill, head], GREEN, 0.3, 0.36);
    if (!low) {
      // 上面的小窗：每一片大玻璃上面分三格。
      glazing(parts, z, Array.from({ length: panes * 3 + 1 }, (_, index) => a + ((b - a) * index) / (panes * 3)), [head, top], GREEN, 0.16, 0.3);
    }
    parts.trim.push(only(block(a - 0.15, b + 0.15, WALK - 0.2, sill, z - 0.15, 0.02, GREEN), 'front', 'left', 'right', 'up'), only(block(a - 0.15, b + 0.15, sill, sill + 0.14, z, 0.16, shade(GREEN, 1.25)), 'front', 'left', 'right', 'up', 'down'));
    if (!low) {
      // 矮牆上一格一格的線板。
      const count = Math.round((b - a) / 2.05);
      for (let index = 0; index < count; index += 1) {
        const [left, right] = [a + 0.12 + ((b - a) * index) / count, a - 0.12 + ((b - a) * (index + 1)) / count];
        parts.trim.push(panel(left, right, WALK + 0.35, sill - 0.3, 0.035, shade(GREEN, 0.72)), panel(left + 0.09, right - 0.09, WALK + 0.44, sill - 0.39, 0.05, shade(GREEN, 1.12)));
      }
    }
  }
  // 退進去的門口：兩側的玻璃、門、天花板、門前的地。
  const side = (x: number, turn: 1 | -1): void => {
    const pane = createAlleyParts();
    glazing(pane, 0, [0, deep - 0.4], [sill, head, top], GREEN, 0.22, 0.24);
    pane.trim.push(only(block(-0.1, deep - 0.3, WALK - 0.2, sill, -0.1, 0.1, GREEN), 'front', 'up'));
    addParts(parts, pane, (piece) => (turn > 0 ? piece.rotateY(EAST).translate(x, 0, -0.4) : piece.rotateY(-EAST).translate(x, 0, -deep)));
  };
  side(in0 + 0.12, 1);
  side(in1 - 0.12, -1);
  const door = createAlleyParts();
  const [d0, d1] = [in0 + 0.75, in1 - 0.75];
  glassDoor(door, d0, d1, head - WALK - 0.1, 0, GREEN, d1 - 0.36);
  addParts(parts, door, (piece) => piece.translate(0, WALK, -deep));
  glazing(parts, -deep, [in0, d0 - 0.1], [WALK, head], GREEN, 0.2, 0.24);
  glazing(parts, -deep, [d1 + 0.1, in1], [WALK, head], GREEN, 0.2, 0.24);
  glazing(parts, -deep, [in0, in1], [head, top], GREEN, 0.2, 0.24);
  parts.trim.push(
    only(block(in0, in1, top - 0.05, top, -deep, 0, 0xcfc9b8), 'down'),
    only(block(in0, in1, 0, WALK + 0.03, -deep, 0.04, 0x8d8a82), 'up', 'front'),
    only(block(in0 + 1, in1 - 1, WALK, WALK + 0.06, -2.4, -0.5, 0x2d2c2a), 'up', 'front', 'left', 'right'),
  );
}

// ── 後門與消防送水口 ─────────────────────────────────────────────────────

function backDoor(parts: AlleyParts, low: boolean): void {
  const [x0, x1] = BACK_DOOR;
  const door = createAlleyParts();
  steelDoor(door, { x0, x1, high: 7.4, color: 0x5b6166, leaves: 1, vent: [0.8, 1.9] }, low);
  addParts(parts, door, (piece) => piece.translate(0, WALK - 0.03, 0));
  // 送水口：不鏽鋼面板、兩個斜斜朝外的接頭、紅色的蓋子與鍊子。
  const [x, y, sides] = [-17.2, 3.5, low ? 7 : 14];
  parts.steel.push(only(block(x - 0.72, x + 0.72, y - 0.46, y + 0.46, 0, 0.05, 0xc4c7c5), ...AROUND, 'up', 'down'));
  for (const side of [-1, 1]) {
    const [from, to] = [new Vector3(x + side * 0.3, y, 0.04), new Vector3(x + side * 0.42, y - 0.08, 0.5)];
    parts.metal.push(pipe([from.toArray(), to.toArray()], 0.17, BRASS, sides, 'open'));
    parts.trim.push(pipe([to.toArray(), [to.x + side * 0.03, to.y - 0.02, 0.62]], 0.2, 0xa62a20, sides));
  }
  // 牆上的對講機。
  parts.trim.push(only(block(-18.9, -18.45, 4.6, 5.4, 0, 0.09, 0x2f3437), ...AROUND, 'up', 'down'));
}

// ── 大廳 ─────────────────────────────────────────────────────────────────

/** 街角的玻璃：朝街一面、朝巷子一面，轉角一根鋼柱。 */
function lobbyGlass(parts: AlleyParts, low: boolean): void {
  const [corner, sill, head, top] = [RIGHT - 0.3, 0.95, 7.7, CUT - 0.15];
  const [d0, d1] = [21.9, 27.1];
  const z = -0.3;
  glazing(parts, z, [GLASS + 0.1, 19.2, d0], [sill, head, top], BRONZE, 0.2, 0.4);
  glazing(parts, z, [d1, 29.8, corner], [sill, head, top], BRONZE, 0.2, 0.4);
  glazing(parts, z, [d0, (d0 + d1) / 2, d1], [head, top], BRONZE, 0.2, 0.4);
  parts.trim.push(...[[GLASS, d0 + 0.1], [d1 - 0.1, corner]].map(([a = 0, b = 0]) => only(block(a, b, 0, sill, z - 0.2, 0.05, GRANITE), 'front', 'up', 'left', 'right')));
  const doors = createAlleyParts();
  const middle = (d0 + d1) / 2;
  glassDoor(doors, d0 + 0.1, middle - 0.02, head - WALK - 0.1, 0, BRONZE, middle - 0.42);
  glassDoor(doors, middle + 0.02, d1 - 0.1, head - WALK - 0.1, 0, BRONZE, middle + 0.42);
  addParts(parts, doors, (piece) => piece.translate(0, WALK, z));
  parts.metal.push(only(block(d0, d1, 0, WALK + 0.04, z - 0.3, 0.06, 0x9fa2a0), 'up', 'front'));
  parts.trim.push(only(block(RIGHT - 0.62, RIGHT + 0.02, 0, CUT, -0.62, 0.02, BRONZE), ...AROUND));
  // 朝巷子的一面。
  place(parts, EAST, RIGHT, 0, (side) => {
    glazing(side, -0.25, low ? [0.6, 8, SIDE_GLASS] : [0.6, 4.3, 8, 11.7, SIDE_GLASS], [sill, head, top], BRONZE, 0.2, 0.4);
    side.trim.push(only(block(0.6, SIDE_GLASS, 0, sill, -0.4, 0.05, GRANITE), 'front', 'up'));
  });
}

// ── 剖面以上 ─────────────────────────────────────────────────────────────

/** 一樓上面那道預鑄的橫樑：一格一格的淡淡水漬，兩條凹縫。 */
function band(roof: AlleyParts, x0: number, x1: number, top: number, seed: number, low: boolean): void {
  const rng = createRng(seed);
  const cells = Math.ceil((x1 - x0) / (low ? 8 : 1.1));
  const tones = Array.from({ length: cells + 1 }, () => rng());
  roof.stone.push(
    tinge(grid([x0, CUT, 0], [x1 - x0, 0, 0], [0, top - CUT, 0], cells, 2, CONCRETE), (x, y) => 1 - (0.05 + 0.16 * (tones[Math.round(((x - x0) / (x1 - x0)) * cells)] ?? 0) ** 2.4) * ((y - CUT) / (top - CUT))),
  );
}

/** 咖啡館伸出來的圓牌子：一把傘，傘柄是一支湯匙；兩面都看得到。 */
function roundSign(roof: AlleyParts, x: number, y: number, low: boolean): void {
  const sides = low ? 14 : 28;
  roof.rust.push(pipe([[x, y + 1.42, 0], [x, y + 1.42, 2.9]], 0.05, 0x24282a, 5), pipe([[x, y + 0.6, 0], [x, y + 1.42, 1.1]], 0.035, 0x24282a, 4));
  roof.trim.push(tinted(new CylinderGeometry(1.2, 1.2, 0.18, sides, 1, true).rotateZ(Math.PI / 2).translate(x, y, 1.65), GREEN));
  for (const side of [-1, 1]) {
    const face = createAlleyParts();
    const steps = low ? 6 : 12;
    const dome = Array.from({ length: steps + 1 }, (_, index) => new Vector3(0.78 * Math.cos((Math.PI * index) / steps), 0.08 + 0.62 * Math.sin((Math.PI * index) / steps), 0.03));
    face.trim.push(
      tinted(new CircleGeometry(1.2, sides).translate(0, 0, -0.01), GREEN),
      tinted(new CircleGeometry(1.08, sides).translate(0, 0, 0.01), CREAM),
      polygons([dome], GREEN),
      // 傘的下緣三個彎。
      ...[-0.52, 0, 0.52].map((dx) => tinted(new CircleGeometry(0.26, low ? 6 : 12).scale(1, 0.55, 1).translate(dx, 0.08, 0.05), CREAM)),
      panel(-0.035, 0.035, -0.5, 0.2, 0.07, BRASS),
      tinted(new CircleGeometry(0.2, low ? 7 : 14).scale(0.8, 1.15, 1).translate(0, -0.62, 0.07), BRASS),
    );
    addParts(roof, face, (piece) => piece.rotateY((side * Math.PI) / 2).translate(x + side * 0.1, y, 1.65));
  }
}

function upperBand(roof: AlleyParts, words: Words, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  band(roof, LEFT, -DOOR, 13, 21, low);
  band(roof, DOOR, GLASS, 13, 22, low);
  // 大廳玻璃上面：深色的鋁板，到樓梯間的底面為止。
  roof.trim.push(only(block(GLASS, RIGHT, CUT, LINTEL, -0.4, -0.02, 0x2a2e31), 'front', 'right'), ...[19.2, 21.9, 27.1, 29.8].map((x) => panel(x - 0.03, x + 0.03, CUT, LINTEL, -0.01, 0x0c0d0e)));
  // 朝巷子的一面：機房外牆的上半截、大廳玻璃上面的鋁板（樓梯間底下、還有它北邊露出來的一截）。
  place(roof, EAST, RIGHT, 0, (side) => {
    band(side, SIDE_GLASS, FRONT, 13, 23, low);
    side.trim.push(panel(0, SIDE_GLASS, CUT, LINTEL, -0.02, 0x2a2e31), panel(FRONT - TOWER.back, SIDE_GLASS, LINTEL, 13, -0.02, 0x2a2e31));
  });
  // 招牌：深綠的木板、金邊、奶油色的字。
  const [x0, x1, y0, y1] = [-54, -30, 10.95, 12.75];
  roof.trim.push(
    only(block(x0, x1, y0, y1, 0, 0.3, GREEN), ...AROUND, 'up', 'down'),
    ...[[x0 + 0.14, x1 - 0.14, y0 + 0.14, y0 + 0.2], [x0 + 0.14, x1 - 0.14, y1 - 0.2, y1 - 0.14], [x0 + 0.14, x0 + 0.2, y0 + 0.14, y1 - 0.14], [x1 - 0.2, x1 - 0.14, y0 + 0.14, y1 - 0.14]].map(([a = 0, b = 0, c = 0, d = 0]) => panel(a, b, c, d, 0.32, BRASS)),
    lettering(words.shop, { x: (x0 + x1) / 2, y: y0 + 0.42, z: 0.35, height: 0.98, depth: 0, color: CREAM }, detail),
  );
  // 兩段雨遮，門口那裡斷開。布跟招牌用同一種材質：樓上那一組少畫一次，帆布上也有淡淡的水痕。
  for (const [a, b] of [[SHOP[0], -42], [-36.6, SHOP[1]]] as const) {
    const cloth = createAlleyParts();
    awning(cloth, a, b, [0x2a5445, CREAM], detail);
    roof.trim.push(...cloth.matte.map((piece) => piece.translate(0, -1.55, 1.08)));
  }
  roundSign(roof, -25, 10.6, low);
}

export function garageFront(below: AlleyParts, above: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0xf0);
  place(below, 0, 0, FRONT, (front) => {
    front.stone.push(
      wall([LEFT, -DOOR, 0, CUT], 0, CONCRETE, [[SHOP[0], SHOP[1], 0, CUT], [BACK_DOOR[0], BACK_DOOR[1], 0, 7.87]], 0.6),
      wall([DOOR, GLASS, 0, CUT], 0, CONCRETE),
      only(block(GLASS - 0.1, GLASS, 0, CUT, -1, 0, CONCRETE), 'right'),
    );
    for (const [a, b] of [[LEFT, SHOP[0]], [SHOP[1], BACK_DOOR[0]], [BACK_DOOR[1], -DOOR - 0.45], [DOOR + 0.45, GLASS]] as const) {
      plinth(front, a, b, rng);
    }
    shopfront(front, low);
    backDoor(front, low);
    lobbyGlass(front, low);
    front.inside.push(...cafe(options), ...lobby(options));
  });
  // 朝巷子的外牆：兩個機房的百葉、一扇後門。
  place(below, EAST, RIGHT, 0, (side) => {
    side.stone.push(panel(SIDE_GLASS - FRONT, 0, 0, CUT, 0, CONCRETE));
    if (!low) {
      louver(side, -42, 4, 0, 5, 3, 0x7d8180, options.detail);
      louver(side, -28, 4, 0, 5, 3, 0x7d8180, options.detail);
    }
  });
  place(above, 0, 0, FRONT, (front) => { upperBand(front, words, options); });
}
