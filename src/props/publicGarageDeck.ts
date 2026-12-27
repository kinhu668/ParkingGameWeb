// 3-1 停車那半層的東西：黃色門框的電梯、嵌在牆裡的繳費機、往樓上那條坡道（鐵鍊、客滿的牌子、三角錐、斜的欄杆）、
// 柱子旁邊的落水管與消防立管。車開得到的地方，6 ft 以下不能凸出牆面 0.05 ft 以上。
import { CircleGeometry, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { EAST, place, turned, WEST, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { hazard } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade, type BoxFace } from './partShapes';
import { DRAIN_PIPES, DRAIN_RADIUS } from './publicGarageCeiling';
import { AROUND, BEAM, BLACK, BLUE, CEILING, chain, CUT, ELEVATOR, INSIDE, PAY_STATION, RISE, UP_FOOT, UP_TOP, upAt, YELLOW, type Words } from './publicGarageKit';
import { lettering } from './signLetters';
import { panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const STEEL = 0xb4b7b5;
const WHITE = 0xe9e7df;

/** 會亮的東西開燈與沒開燈。 */
const lit = (piece: BufferGeometry, on: Rgb, { lampsLit }: BuildingOptions): BufferGeometry => glowing(piece, lampsLit ? on : [on[0] * 0.2, on[1] * 0.2, on[2] * 0.2]);

// ── 電梯 ─────────────────────────────────────────────────────────────────

/** 電梯門口上面的燈：貼在樑底，烘光（publicGarage.ts）也用它。 */
export const LIFT_LAMP = { x: (ELEVATOR.x0 + ELEVATOR.x1) / 2, z: -1, y: BEAM - 0.2, long: 4 } as const;

function elevator(below: AlleyParts, above: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [half, opening, head] = [3, 2.05, 12.3];
  const [amber, frame] = [[2.6, 1.05, 0.08] as Rgb, 0xdba51c];
  // 門框高過剖面：下半截留著，上半截跟著樓上一起藏。
  place(below, Math.PI, 0, 0, (lower) => {
    place(above, Math.PI, 0, 0, (upper) => {
      const x = -LIFT_LAMP.x;
      const tall = (kind: 'trim' | 'rust', x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, ...faces: readonly BoxFace[]): void => {
        const piece = (from: number, to: number): BufferGeometry[] => (to > from ? [tinge(only(block(x + x0, x + x1, from, to, z0, z1, color), ...faces), (px) => (kind === 'rust' ? 1 + 0.06 * Math.sin(px * 37) : 1))] : []);
        lower[kind].push(...piece(y0, Math.min(y1, CUT)));
        upper[kind].push(...piece(Math.max(y0, CUT), y1));
      };
      for (const side of [-1, 1]) {
        const [a, b] = [Math.min(side * half, side * opening), Math.max(side * half, side * opening)];
        // 黃色烤漆的門框，裡面一圈不鏽鋼。
        tall('trim', a, b, RISE, head, -0.5, 0.035, frame, 'front', 'left', 'right');
        tall('rust', Math.min(side * opening, side * (opening - 0.16)), Math.max(side * opening, side * (opening - 0.16)), RISE, head, -0.5, -0.12, 0xd0d3d1, 'front', 'left', 'right');
        // 兩片門：一片分三段折，髮絲紋一條深一條淺。
        for (const [from, to] of low ? [[0.012, 1.89]] : [[0.012, 0.64], [0.64, 1.27], [1.27, 1.89]]) {
          tall('rust', Math.min(side * (from ?? 0), side * (to ?? 0)), Math.max(side * (from ?? 0), side * (to ?? 0)), RISE + 0.05, head - 0.05, -0.5, -0.34, 0xc3c7c6, 'front');
        }
      }
      tall('trim', -0.012, 0.012, RISE, head, -0.5, -0.36, 0x0b0c0d, 'front');
      upper.trim.push(
        only(block(x - half, x + half, head, ELEVATOR.top, -0.5, 0.035, frame), 'front', 'down', 'up'),
        lettering(words.lift, { x: x - 0.72, y: head + 0.24, z: 0.05, height: 0.44, depth: 0, color: BLACK }, options.detail),
        panel(x + 1.62, x + 2.78, head + 0.17, head + 0.75, 0.047, 0x0b0c0d),
      );
      upper.inside.push(
        lit(lettering('1', { x: x + 2.46, y: head + 0.26, z: 0.06, height: 0.4, depth: 0, color: 0 }, options.detail), amber, options),
        lit(polygons([[new Vector3(x + 1.8, head + 0.34, 0.06), new Vector3(x + 2.16, head + 0.34, 0.06), new Vector3(x + 1.98, head + 0.6, 0.06)]], 0), amber, options),
      );
      // 門檻的滑軌、外面叫電梯的面板。
      lower.metal.push(only(block(x - opening, x + opening, RISE, RISE + 0.045, -0.5, 0, 0x9ea19f), 'up', 'front'));
      lower.rust.push(only(block(x + 2.36, x + 2.7, RISE + 3.2, RISE + 4.15, 0, 0.022, 0xd0d3d1), ...AROUND, 'up', 'down'));
      for (const [up, on] of [[3.86, [0.5, 0.95, 1.2]], [3.46, [0.12, 0.13, 0.14]]] as const) {
        lower.inside.push(lit(tinted(new CircleGeometry(0.085, low ? 8 : 16).translate(x + 2.53, RISE + up, 0.045), 0), on, options));
      }
    });
  });
  // 樑底的長燈，暖色，只照門口。
  const { x, y, z, long } = LIFT_LAMP;
  above.trim.push(only(block(x - long / 2 - 0.1, x + long / 2 + 0.1, y, BEAM, z - 0.32, z + 0.32, 0x4a4f51), ...AROUND));
  above.inside.push(lit(only(block(x - long / 2, x + long / 2, y - 0.03, y, z - 0.24, z + 0.24, 0), 'down', ...AROUND), [3, 2.3, 1.35], options));
}

// ── 繳費機 ───────────────────────────────────────────────────────────────

/** 嵌在牆裡的繳費機：藍色的框跟牆面一樣平，裡面的面板往內退。 */
function payStation(below: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  place(below, Math.PI, 0, 0, (wall) => {
    const [x0, x1, y0, y1] = [-PAY_STATION.x1, -PAY_STATION.x0, PAY_STATION.base ?? 0, PAY_STATION.top];
    const [x, rim, deep] = [(x0 + x1) / 2, 0.13, -0.24];
    wall.trim.push(
      ...[[x0, x0 + rim, y0, y1], [x1 - rim, x1, y0, y1], [x0 + rim, x1 - rim, y0, y0 + rim], [x0 + rim, x1 - rim, y1 - rim, y1]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(a, b, c, d, deep, 0.04, BLUE), ...(low ? (['front'] as const) : ([...AROUND, 'up', 'down'] as const)))),
      panel(x0 + rim, x1 - rim, y0 + rim, y1 - 0.72, deep, 0xd6d5cc),
      panel(x - 0.62, x + 0.62, 7.72, 8.58, deep + 0.03, 0x0b0d0f),
      panel(x + 0.28, x + 0.86, 6.92, 7.12, deep + 0.03, 0x17191a),
      panel(x + 0.28, x + 0.86, 6.62, 6.76, deep + 0.03, 0x17191a),
    );
    wall.rust.push(
      only(block(x - 0.86, x + 0.86, y0 + rim, y0 + 0.5, deep, -0.02, STEEL), 'front', 'up'),
      panel(x - 0.84, x - 0.06, 6.56, 7.3, deep + 0.025, 0xc9ccca),
    );
    wall.inside.push(
      lit(panel(x0 + rim, x1 - rim, y1 - 0.72, y1 - rim, -0.05, 0), [0.03, 0.14, 0.34], options),
      lit(lettering(words.pay, { x, y: y1 - 0.6, z: -0.03, height: 0.35, depth: 0, color: 0 }, options.detail), [1.7, 1.75, 1.8], options),
      lit(panel(x - 0.54, x + 0.54, 7.8, 8.5, deep + 0.045, 0), [0.1, 0.34, 0.5], options),
      ...[[-0.44, 0.3, 8.3], [-0.44, 0.42, 8.12], [-0.44, 0.02, 7.94]].map(([a = 0, b = 0, y = 0]) => lit(panel(x + a, x + b, y, y + 0.07, deep + 0.055, 0), [0.9, 1.05, 1.1], options)),
      lit(panel(x + 0.28, x + 0.86, 7.18, 7.24, deep + 0.04, 0), [0.2, 1.5, 0.45], options),
    );
    for (let key = 0; key < (low ? 0 : 12); key += 1) {
      const [a, y] = [x - 0.77 + 0.225 * (key % 3), 6.63 + 0.16 * Math.floor(key / 3)];
      wall.trim.push(panel(a, a + 0.17, y, y + 0.11, deep + 0.04, 0x3f4547));
    }
  });
}

// ── 往樓上的坡道 ─────────────────────────────────────────────────────────

const cone = (x: number, z: number, y: number, low: boolean): BufferGeometry[] => {
  const sides = low ? 6 : 14;
  const [orange, wide] = [0xd9531e, 0.62];
  return [
    only(block(x - wide, x + wide, y, y + 0.1, z - wide, z + wide, shade(orange, 0.8)), ...AROUND, 'up'),
    turned([[0.46, 0.1], [0.355, 0.86]], x, y, z, orange, sides),
    turned([[0.36, 0.86], [0.25, 1.52]], x, y, z, WHITE, sides),
    turned([[0.245, 1.52], [0.11, 2.3], [0.001, 2.33]], x, y, z, orange, sides),
  ];
};

/** 兩根桿子、中間拴在柱子上的兩道鐵鍊。 */
function barrier(below: AlleyParts, low: boolean): void {
  const x = -32;
  const posts = [-65.6, -42.4] as const;
  const [link, sides] = [low ? 1 : 0.32, low ? 6 : 14];
  for (const z of posts) {
    below.trim.push(
      turned(low ? [[0.18, 0], [0.18, 3.48], [0.001, 3.56]] : [[0.18, 0], [0.18, 3.42], [0.14, 3.52], [0.001, 3.56]], x, RISE, z, YELLOW, sides),
      tube(0.194, 0.194, 0.24, x, RISE + 2.86, z, WHITE, sides),
      only(block(x - 0.38, x + 0.38, RISE, RISE + 0.05, z - 0.38, z + 0.38, 0x6d706d), ...AROUND, 'up'),
    );
  }
  for (const [from, to] of [[posts[0] + 0.18, -56.02], [-53.98, posts[1] - 0.18]] as const) {
    for (const y of [RISE + 3.1, RISE + 1.9]) {
      below.trim.push(chain(new Vector3(x, y, from), new Vector3(x, y, to), 0.42, link, YELLOW));
    }
  }
}

/** 客滿的牌子：兩隻腳站在鐵鍊前面，朝東；背面看得到骨架。 */
function fullSign(below: AlleyParts, words: Words, { detail }: BuildingOptions): void {
  const red = 0xa3221b;
  place(below, EAST, -31.4, -48.2, (sign) => {
    const [half, y0, y1] = [4.5, RISE + 0.95, RISE + 3.75];
    const [first, last] = [words.full.slice(0, words.full.lastIndexOf(' ')), words.full.slice(words.full.lastIndexOf(' ') + 1)];
    sign.trim.push(
      only(block(-half, half, y0, y1, -0.05, 0, 0x8f9492), 'back', 'left', 'right', 'up', 'down'),
      panel(-half, half, y0, y1, 0, WHITE),
      panel(-half + 0.13, half - 0.13, y0 + 0.13, y1 - 0.13, 0.014, red),
      lettering(first, { x: 0, y: y0 + 1.53, z: 0.03, height: 0.84, depth: 0, color: WHITE }, detail),
      lettering(last, { x: 0, y: y0 + 0.34, z: 0.03, height: 0.98, depth: 0, color: WHITE }, detail),
    );
    for (const x of [-2.9, 2.9]) {
      sign.rust.push(
        only(block(x - 0.08, x + 0.08, RISE, y1 - 0.1, -0.21, -0.05, 0x8d9290), ...AROUND, 'up'),
        only(block(x - 0.08, x + 0.08, RISE, RISE + 0.14, -1.4, 0.35, 0x8d9290), ...AROUND, 'up'),
        pipe([[x, RISE + 0.12, -1.3], [x, RISE + 1.7, -0.14]], 0.04, 0x8d9290, 4, 'open'),
      );
    }
    sign.rust.push(...[y0 + 0.4, y1 - 0.5].map((y) => only(block(-half + 0.1, half - 0.1, y, y + 0.12, -0.13, -0.05, 0x9a9f9d), 'back', 'up', 'down')));
  });
}

/** 坡道靠停車格的那一邊：水泥的路緣、跟著斜的三道欄杆；另一邊牆上的扶手，高過牆的剖面的一截跟著樓上藏。 */
function ramp(below: AlleyParts, above: AlleyParts, low: boolean): void {
  const [x, from, to, sides] = [-33.3, UP_FOOT + 0.4, -0.2, low ? 4 : 8];
  const at = (px: number, up: number, z: number): Vector3 => new Vector3(px, upAt(z) + up, z);
  const slab = (x0: number, x1: number, z0: number, z1: number): Vector3[][] => [
    [at(x0, 0.5, z0), at(x0, 0.5, z1), at(x1, 0.5, z1), at(x1, 0.5, z0)],
    [at(x0, 0, z0), at(x0, 0, z1), at(x0, 0.5, z1), at(x0, 0.5, z0)],
    [at(x1, 0, z0), at(x1, 0, z1), at(x1, 0.5, z1), at(x1, 0.5, z0)],
    [at(x0, 0, z0), at(x1, 0, z0), at(x1, 0.5, z0), at(x0, 0.5, z0)],
  ];
  below.stone.push(polygons(slab(-33.6, -33, UP_FOOT, 0), INSIDE, at(-33.3, 0.2, -20)));
  const rail = (up: number, radius: number): BufferGeometry => pipe([at(x, up, from).toArray(), at(x, up, to).toArray()], radius, 0xa9adab, sides);
  below.rust.push(rail(1.45, 0.055), rail(2.45, 0.055), rail(3.5, 0.085));
  for (let z = from; z <= to + 0.1; z += (to - from) / 6) {
    below.rust.push(pipe([at(x, 0.5, z).toArray(), at(x, 3.5, z).toArray()], 0.075, 0x9ba09f, sides, 'open'));
    if (!low) {
      below.rust.push(only(block(x - 0.2, x + 0.2, upAt(z) + 0.46, upAt(z) + 0.54, z - 0.2, z + 0.2, 0x8d9290), ...AROUND, 'up'));
    }
  }
  const cut = 2;
  for (const [parts, start, end] of [[below, -40, cut], [above, cut, UP_TOP[0] - 20]] as const) {
    parts.rust.push(pipe([at(-58.7, 3, start).toArray(), at(-58.7, 3, end).toArray()], 0.08, 0xa9adab, sides));
    for (let z = start + 2; z < (low ? start : end); z += 7) {
      parts.rust.push(pipe([at(-59, 2.8, z).toArray(), at(-58.7, 2.92, z).toArray()], 0.045, 0x8d9290, 4, 'open'));
    }
  }
}

// ── 管子 ─────────────────────────────────────────────────────────────────

/** 落水管的下半截：貼著柱子，靠車的一截包著黃色的護板；消防立管在西南角。 */
function pipes(below: AlleyParts, above: AlleyParts, low: boolean): void {
  const sides = low ? 6 : 14;
  const iron = 0x6b6f70;
  for (const [x, z] of DRAIN_PIPES) {
    below.rust.push(tube(DRAIN_RADIUS, DRAIN_RADIUS, BEAM - 0.1 - RISE, x, RISE, z, iron, sides), ...(low ? [] : [9.4, 12.2]).map((y) => tube(DRAIN_RADIUS + 0.05, DRAIN_RADIUS + 0.05, 0.16, x, y, z, 0x4c5051, sides)));
    below.trim.push(only(block(x - 0.38, x + 0.38, RISE + 0.1, RISE + 3.4, z - 0.36, z + 0.36, YELLOW), 'left', 'right', 'front', 'back', 'up'));
    place(below, 0, x, z + 0.37, (face) => face.trim.push(hazard([-0.38, 0.38, RISE + 0.1, RISE + 3.4], 0, low ? 1.5 : 0.9)));
    place(below, x > 0 ? WEST : EAST, x - Math.sign(x) * 0.39, z, (face) => face.trim.push(hazard([-0.36, 0.36, RISE + 0.1, RISE + 3.4], 0, low ? 1.5 : 0.9)));
  }
  const [x, z, red] = [-30.4, -0.6, 0xa62a20];
  below.trim.push(
    tube(0.2, 0.2, BEAM - 0.1 - RISE, x, RISE, z, red, sides),
    pipe([[x, RISE + 3.6, z], [x + 0.62, RISE + 3.6, z]], 0.15, red, sides),
    tinted(new CylinderGeometry(0.22, 0.22, 0.16, sides).rotateZ(Math.PI / 2).translate(x + 0.68, RISE + 3.6, z), 0xb48a35),
  );
  if (!low) {
    below.trim.push(tinted(new CylinderGeometry(0.26, 0.26, 0.05, sides).rotateX(Math.PI / 2).translate(x + 0.32, RISE + 3.6, z - 0.32), 0x7d1c15), pipe([[x + 0.32, RISE + 3.6, z], [x + 0.32, RISE + 3.6, z - 0.3]], 0.05, 0x7d1c15, 5, 'open'));
  }
  above.trim.push(tube(0.2, 0.2, CEILING - BEAM + 0.1, x, BEAM - 0.1, z, red, sides));
}

export function garageDeck(below: AlleyParts, above: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  elevator(below, above, words, options);
  payStation(below, words, options);
  barrier(below, low);
  fullSign(below, words, options);
  ramp(below, above, low);
  pipes(below, above, low);
  below.trim.push(...[[-36.4, -45.4], [-36.2, -60.4], [-37.6, -51.6]].slice(0, low ? 2 : 3).flatMap(([x = 0, z = 0]) => cone(x, z, upAt(z), low)));
}
