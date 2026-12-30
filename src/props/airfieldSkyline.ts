// 4-6 機場的遠景（airfield.ts）：北邊的山、城市的燈與天邊的光、正在進場的飛機；西邊隔著街是停車樓與旅館。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { EAST_EDGE, glint, litInside, NORTH_EDGE, paint, shining, VEIL, veil, windowWall, type FieldParts } from './airfieldKit';
import type { Rgb } from './interiorKit';
import { block, cylinder, only, polygons, rod, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, tube } from './storefrontKit';

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

// ── 山與天邊 ─────────────────────────────────────────────────────────────

/** 一道山稜：沿著 from → to，高度是幾個正弦疊起來的；顏色比天空暗一點。 */
function ridge(from: readonly [x: number, z: number], to: readonly [x: number, z: number], low: number, high: number, seed: number, color: Rgb, detail: VehicleDetail): BufferGeometry {
  const steps = detail === 'low' ? 26 : 70;
  const at = (index: number): readonly [number, number, number] => {
    const t = index / steps;
    const wave = 0.5 + 0.3 * Math.sin(5.1 * t + seed) + 0.14 * Math.sin(13.7 * t + 2.3 * seed) + 0.06 * Math.sin(41 * t + 5.1 * seed);
    return [from[0] + (to[0] - from[0]) * t, low + (high - low) * Math.max(0, wave), from[1] + (to[1] - from[1]) * t];
  };
  const faces = Array.from({ length: steps }, (_, index) => {
    const [[ax, ay, az], [bx, by, bz]] = [at(index), at(index + 1)];
    return [V(ax, 0, az), V(bx, 0, bz), V(bx, by, bz), V(ax, ay, az)];
  });
  return shining(polygons(faces, 0), color);
}

/** 山腳下的城市：一點一點的暖光，有的連成一排街燈。 */
function cityLights(parts: FieldParts, detail: VehicleDetail): void {
  const rng = createRng(0xc17);
  const colors: readonly Rgb[] = [[1.5, 0.86, 0.4], [1.3, 1.1, 0.8], [1.6, 0.7, 0.25], [0.8, 0.95, 1.2]];
  for (let index = 0; index < (detail === 'low' ? 60 : 150); index += 1) {
    const x = -416 + 910 * rng();
    const bright = 0.35 + 0.9 * rng() ** 2;
    const [r, g, b] = colors[Math.floor(4 * rng())] ?? [1, 1, 1];
    parts.glints.push(glint([x, 2 + 12 * rng() ** 2, NORTH_EDGE + 5], 0.3, [r * bright, g * bright, b * bright]));
  }
  // 山上的電視塔：三顆紅燈。
  parts.solid.push(paint(tube(0.25, 0.9, 62, -214, 20, NORTH_EDGE + 3, 0x35383b, 4), 0.1));
  for (const y of [44, 63, 82]) {
    parts.glints.push(glint([-214, y, NORTH_EDGE + 4], 0.55, [4.6, 0.24, 0.12]));
  }
}

function horizon(parts: FieldParts, detail: VehicleDetail): void {
  /** 兩頭淡掉（−1、1）；0 是最亮的中間。 */
  const glow = (x0: number, x1: number, z: number, high: number, color: Rgb, from = -1, to = 1): BufferGeometry =>
    veil([[x0, 0, z], [x1, 0, z], [x1, high, z], [x0, high, z]], [[from, 0], [to, 0], [to, 1], [from, 1]], color, VEIL.glow);
  // 城市的光在山的後面，山才是剪影；西邊是市中心，最亮。山腳前面再一層薄薄的。
  const behind = NORTH_EDGE - 1.5;
  const EASTERN: Rgb = [0.056, 0.035, 0.0185];
  parts.haze.push(
    glow(-420, 200, behind, 170, [0.085, 0.052, 0.026]),
    glow(-230, 380, behind, 140, [0.062, 0.039, 0.02]),
    // 這兩片在東北角接起來。
    glow(40, EAST_EDGE + 0.8, behind, 130, EASTERN, -1, 0),
    glow(0, 520, 0, 130, EASTERN, 0, 1).rotateY(-Math.PI / 2).translate(EAST_EDGE + 0.8, 0, behind),
    glow(-420, EAST_EDGE, NORTH_EDGE + 9, 34, [0.012, 0.0085, 0.006]),
  );
  parts.solid.push(
    ridge([-420, NORTH_EDGE], [EAST_EDGE, NORTH_EDGE], 14, 46, 1.7, [0.0075, 0.0105, 0.018], detail),
    ridge([-420, NORTH_EDGE + 8], [EAST_EDGE, NORTH_EDGE + 8], 4, 17, 4.2, [0.0045, 0.0062, 0.0095], detail),
    ridge([EAST_EDGE, NORTH_EDGE + 8], [EAST_EDGE, -20], 8, 26, 0.6, [0.0045, 0.0062, 0.0095], detail),
  );
  cityLights(parts, detail);
  // 正在進場的兩架：很遠，只看得到落地燈；後面那架更高、更小。
  parts.glints.push(
    glint([-318, 121, NORTH_EDGE + 2], 1, [7, 6.6, 5.6]),
    glint([-323.4, 122, NORTH_EDGE + 2], 0.5, [3.2, 3, 2.6]),
    glint([-312.6, 122, NORTH_EDGE + 2], 0.5, [3.2, 3, 2.6]),
    glint([-318, 125.4, NORTH_EDGE + 2], 0.36, [2.6, 0.15, 0.1]),
    glint([-404, 151, NORTH_EDGE + 2], 0.6, [4.6, 4.3, 3.7]),
  );
}

// ── 對街的停車樓 ─────────────────────────────────────────────────────────

const GARAGE = { west: -318, east: -188, south: -34, north: -184, deck: 11, floors: 5 } as const;

/** 停著的車的車尾，朝 +Z：車身、往內收的車廂、透出後面亮光的後窗、尾燈。樓上的被護欄擋掉下半截。 */
function parkedCar(x: number, y: number, z: number, high: number, color: number, whole: boolean): BufferGeometry {
  const face = (corners: readonly (readonly [number, number])[], out: number): Vector3[] => corners.map(([px, py]) => V(x + px, y + py, z + out));
  const box = (x0: number, x1: number, y0: number, y1: number, out: number): Vector3[] => face([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out);
  const cabin = [face([[-2.7, 2.9], [2.7, 2.9], [2.05, high], [-2.05, high]], 0), face([[-2.15, 3.15], [2.15, 3.15], [1.75, high - 0.35], [-1.75, high - 0.35]], 0.3)];
  const below = [box(-3.05, 3.05, 0.9, 2.9, 0), box(-2.9, 2.9, 0.1, 0.9, -0.5), box(-2.95, -2.1, 2.15, 2.6, 0.3), box(2.1, 2.95, 2.15, 2.6, 0.3)];
  return litInside(polygons([...cabin, ...(whole ? below : [])], [color, 0x3d413b, color, 0x0c0d0e, 0x54120e, 0x54120e].slice(0, whole ? 6 : 2)));
}

/** 樓層的一面：外牆的護欄、柱子、天花板上的日光燈、護欄後面露出上半截的車。朝 +Z 做好，再轉到朝東。 */
function garageFace(wide: number, detail: VehicleDetail, rng: Rng): { readonly solid: BufferGeometry[]; readonly glints: BufferGeometry[] } {
  const { deck, floors } = GARAGE;
  const solid: BufferGeometry[] = [];
  const glints: BufferGeometry[] = [];
  const concrete = 0x8d897f;
  const bays = Math.round(wide / 25);
  for (let floor = 0; floor < floors; floor += 1) {
    const y = floor * deck;
    // 護欄（樓板的邊連著）；底層沒有。
    solid.push(paint(only(block(0, wide, y - (floor === 0 ? 0 : 1.6), y + (floor === 0 ? 0.4 : 3.3), -0.9, 0, shade(concrete, 0.94 + 0.1 * rng())), 'front', 'up', 'down'), 0.08));
    const ceiling = y + deck - 1.6;
    solid.push(
      litInside(panel(0, wide, y, ceiling, -46, 0x4f5148)),
      litInside(polygons([[V(0, ceiling, -46), V(wide, ceiling, -46), V(wide, ceiling, -0.9), V(0, ceiling, -0.9)]], 0x85887a)),
    );
    // 天花板的橫樑擋出一條一條的影子；每一條車道一排燈。
    for (const z of detail === 'low' ? [-14] : [-10, -22, -34]) {
      solid.push(litInside(only(block(0, wide, ceiling - 1.5, ceiling, z - 0.8, z, 0x3c3f38), 'front', 'down')));
    }
    for (let bay = 0; bay < bays; bay += 1) {
      const x = ((bay + 0.5) * wide) / bays;
      solid.push(shining(panel(x - 2.1, x + 2.1, ceiling - 1.9, ceiling - 1.6, -6, 0), [1.15, 1.22, 1.05]));
      if (detail === 'high') {
        solid.push(shining(panel(x - 2, x + 2, ceiling - 1.9, ceiling - 1.6, -28, 0), [0.8, 0.86, 0.74]));
      }
      for (const side of [-0.27, 0.24]) {
        if (rng() < 0.72) {
          solid.push(parkedCar(x + (side * wide) / bays, y, -2.4 - 2 * rng(), 4.7 + 1.1 * rng() ** 2, [0x181a1e, 0x282b2f, 0x2e1719, 0x17222f, 0x3d3e38][Math.floor(5 * rng())] ?? 0x181a1e, floor === 0));
        }
      }
    }
  }
  const top = floors * deck;
  solid.push(paint(only(block(0, wide, top - 1.6, top + 3.4, -0.9, 0, concrete), 'front', 'up', 'down'), 0.08));
  for (let bay = 0; bay <= bays; bay += 1) {
    const x = (bay * wide) / bays;
    solid.push(paint(only(block(Math.max(0, x - 1), Math.min(wide, x + 1), 0, top, -2.6, -0.5, shade(concrete, 1.06)), 'front', 'left', 'right'), 0.08));
    // 頂樓的燈柱。
    if (bay % 2 === 1) {
      solid.push(paint(rod([x, top, -30], [x, top + 20, -30], 0.3, 0.22, 0x5a5f62, 5), 0.2));
      glints.push(glint([x, top + 19.6, -28.6], 0.6, [2.5, 2.6, 2.3]));
    }
  }
  return { solid, glints };
}

/** 樓梯間：角落的玻璃塔，看得到一層一層折上去的樓梯。朝 +Z。 */
function stairTower(high: number): BufferGeometry[] {
  const pieces = [
    litInside(panel(0, 15, 0, high, -9, 0xb7ad8c)),
    litInside(only(block(0, 15, 0, high, -9, 0, 0x8a8369), 'right', 'left')),
    paint(only(block(-0.8, 0.4, 0, high + 2, -9, 0.4, 0x8d897f), 'front', 'left', 'right'), 0.1),
    paint(only(block(14.6, 15.8, 0, high + 2, -9, 0.4, 0x8d897f), 'front', 'left', 'right'), 0.1),
    paint(only(block(-0.8, 15.8, high, high + 2.4, -9, 0.4, 0x8d897f), 'front', 'left', 'right', 'up'), 0.1),
  ];
  for (let y = 0; y < high - 6; y += GARAGE.deck) {
    pieces.push(
      litInside(only(block(0.4, 14.6, y - 0.5, y + 0.3, -8, -0.4, 0x3b382e), 'front')),
      litInside(polygons([[V(2.4, y + 0.3, -3), V(4, y + 0.3, -3), V(12.6, y + GARAGE.deck - 0.5, -3), V(11, y + GARAGE.deck - 0.5, -3)]], 0x2a2822)),
      shining(panel(5, 10, y + GARAGE.deck - 1.4, y + GARAGE.deck - 1, -1, 0), [1.3, 1.22, 0.92]),
    );
  }
  for (const x of [5, 10]) {
    pieces.push(paint(panel(x - 0.18, x + 0.18, 0, high, 0.1, 0x2b2f32), 0.2));
  }
  return pieces;
}

function garage(parts: FieldParts, words: string, detail: VehicleDetail): void {
  const { west, east, south, north, deck, floors } = GARAGE;
  const rng = createRng(0x6a7a);
  const top = deck * floors;
  const [front, side] = [garageFace(east - west, detail, rng), garageFace(south - north, detail, rng)];
  const toEast = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI / 2).translate(east, 0, south);
  const toSouth = (piece: BufferGeometry): BufferGeometry => piece.translate(west, 0, south);
  parts.solid.push(...front.solid.map(toSouth), ...side.solid.map(toEast));
  parts.glints.push(...front.glints.map(toSouth), ...side.glints.map(toEast));
  parts.solid.push(
    paint(panel(0, 1, 0, 1, 0, 0x55585a).rotateX(-Math.PI / 2).scale(east - west, 1, south - north).translate(west, top, south), 0.1),
    ...stairTower(top + 8).map((piece) => piece.translate(east - 15.5, 0, south + 9.4)),
    paint(only(block(west - 1, east + 1, 0, top, north - 1, north, 0x8d897f), 'back', 'left', 'right'), 0.08),
    shining(lettering(words, { x: (west + east) / 2 - 8, y: top - 1.2, z: south + 0.5, height: 4, depth: 0, color: 0 }, 'low'), [1.15, 1.12, 1]),
  );
}

// ── 旅館 ─────────────────────────────────────────────────────────────────

function hotel(parts: FieldParts, words: string, detail: VehicleDetail): void {
  const [west, east, south, north, storey, floors] = [-404, -262, -262, -322, 10, 10];
  const top = 6 + storey * floors;
  const wall = 0x9b9080;
  const columns = Math.round((east - west) / 13);
  parts.solid.push(
    windowWall([west, east, 16, top], south, wall, columns, floors - 1, 3),
    windowWall([-(south - north), 0, 16, top], 0, shade(wall, 0.94), 5, floors - 1, 8).rotateY(Math.PI / 2).translate(east, 0, north),
    paint(only(block(west, east, 0, 16, north, south, shade(wall, 0.7)), 'front', 'right'), 0.1),
    // 大廳：整面玻璃，暖光；柱子把它切成一格一格。
    ...Array.from({ length: 7 }, (_, index) => shining(panel(west + 12 + 18 * index, west + 27 + 18 * index, 1.5, 13, south + 0.4, 0), index % 3 === 1 ? [0.42, 0.27, 0.13] : [0.78, 0.52, 0.27])),
    // 進口的雨棚，底下一排嵌燈。
    paint(block(-352, -304, 13.4, 15.6, south, south + 26, 0x4a4038), 0.2),
    shining(panel(-350, -306, 0, 24, 0, 0).rotateX(Math.PI / 2).translate(0, 13.3, south + 1), [0.75, 0.52, 0.28]),
    // 女兒牆的燈帶、屋頂的機房、中間凸出來的一條素牆。
    paint(only(block(west - 1, east + 1, top, top + 3.4, north - 1, south + 1, shade(wall, 0.8)), 'front', 'right', 'up'), 0.1),
    shining(panel(west, east, top - 0.7, top - 0.1, south + 0.5, 0), [0.32, 0.42, 0.7]),
    paint(only(block(-352, -312, top + 3.4, top + 17, north + 12, south - 14, shade(wall, 0.62)), 'front', 'right', 'up'), 0.1),
    paint(only(block(east - 40, east - 27, 0, top + 3, south, south + 1.6, shade(wall, 0.72)), 'front', 'right', 'left'), 0.1),
    shining(lettering(words, { x: -332, y: top + 5.4, z: south - 13.4, height: 9, depth: 0, color: 0 }, detail), [2.6, 0.22, 0.12]),
  );
  parts.glints.push(glint([-332, top + 18, south - 20], 0.4, [4, 0.22, 0.12]), glint([-332, top + 10, south - 12], 11, [0.05, 0.004, 0.002]));
  // 進口的車道旁邊幾棵矮樹的剪影與路燈。
  for (const [x, z] of [[-244, -232], [-196, -232], [-352, -226]] as const) {
    parts.solid.push(paint(tube(0.25, 0.4, 24, x, 0, z, 0x4b5053, 5), 0.2), paint(cylinder(0.9, 0.9, 0.4, x, 24, z, 0x4b5053, 6), 0.2));
    parts.glints.push(glint([x, 23.6, z], 0.6, [2.4, 1.55, 0.75]));
  }
}

export interface SkylineWords {
  readonly garage: string;
  readonly hotel: string;
}

export function skyline(parts: FieldParts, words: SkylineWords, detail: VehicleDetail): void {
  horizon(parts, detail);
  garage(parts, words.garage, detail);
  hotel(parts, words.hotel, detail);
}
