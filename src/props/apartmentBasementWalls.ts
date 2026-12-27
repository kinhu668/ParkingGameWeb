// 3-3 的牆：上漆的水泥磚，下半綠、上半灰白；幾十年的擦痕、裂縫、水痕與補丁，三扇鎖著的鐵門。
// 每一面都照「牆面是 z = 0、朝 +Z、x 往看的人的右手邊」做好，再轉到定位。車開得到：6 ft 以下不能凸出牆面 0.05 ft 以上。
import { DoubleSide, Vector3, type BufferGeometry, type Material } from 'three';
import { createRng, type Rng } from '../core/rng';
import { replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { EAST, place, WEST, type AlleyParts } from './alleyKit';
import { CEILING, FIRE_CABINET, LOBBY_DOOR, PAINT_BANDS } from './apartmentBasementKit';
import { tinge } from './backyardHouses';
import { crack, grime, hazard, runs, SIDES, smudge } from './cityGarageKit';
import { glowing } from './interiorKit';
import { block, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions } from './storefrontKit';

// ── 上漆的水泥磚 ─────────────────────────────────────────────────────────

/** 一皮多高、半塊多長；第一皮從多高開始（漆的分界正好在灰縫上）。 */
const COURSE = 2 / 3;
const HALF_BLOCK = 2 / 3;
const FIRST_COURSE = 3.4 - 5 * COURSE;

const BLOCK_FRAGMENT = /* glsl */ `
{
  // 牆面上的座標（英尺）：順著牆、往上。上下兩皮錯開半塊。
  bool kIsX = abs( sN.x ) > abs( sN.z );
  vec2 kAt = 3.28084 * vec2( kIsX ? sP.z : sP.x, sP.y ) - vec2( 0.0, ${FIRST_COURSE.toFixed(4)} );
  float kRow = floor( kAt.y / ${COURSE.toFixed(4)} );
  vec2 kSize = vec2( ${(2 * HALF_BLOCK).toFixed(4)}, ${COURSE.toFixed(4)} );
  vec2 kCell = kAt / kSize + vec2( 0.5 * mod( kRow, 2.0 ), 0.0 );
  // 離最近的縫多遠；一個像素裡縫佔了幾成（遠到縫比像素細，也只是淡掉，不會閃）。
  vec2 kOff = ( fract( kCell + 0.5 ) - 0.5 ) * kSize;
  vec2 kPixel = max( fwidth( kAt ), vec2( 1e-4 ) );
  vec2 kSeam = max( min( abs( kOff ) + 0.5 * kPixel, vec2( 0.024 ) ) - max( abs( kOff ) - 0.5 * kPixel, vec2( - 0.024 ) ), vec2( 0.0 ) ) / kPixel;
  float kTone = fract( sin( dot( vec2( floor( kCell.x ), kRow ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  diffuseColor.rgb *= ( 0.965 + 0.07 * kTone ) * ( 1.0 - 0.3 * max( kSeam.x, kSeam.y ) );
  // 縫漆過好幾層，只剩淺淺的溝：兩邊往縫裡斜。
  vec2 kLean = - 1.5 * sign( kOff ) * kSeam * min( vec2( 1.0 ), 0.024 / kPixel );
  sG += kIsX ? vec3( 0.0, kLean.y, kLean.x ) : vec3( kLean, 0.0 );
}
vec3 sBase =`;

/** 牆的材質：沒有模板縫的水泥，灰縫由著色器畫（幾千塊磚不用三角形，遠看也不會閃）。 */
export function createBlockPaint(): Material {
  const material = createScenerySurface('pavement', {
    color: 0xffffff,
    roughness: 0.6,
    overlays: { dirt: 0.45, streaks: 0.35, oil: 0, tireMarks: 0 },
    parameters: { vertexColors: true, shadowSide: DoubleSide },
  });
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, 'vec3 sBase =', BLOCK_FRAGMENT);
  };
  material.customProgramCacheKey = () => `paintedBlock:${key.call(material)}`;
  return material;
}

/** 牆漆的一塊：綠、線、白各畫自己的那一段。 */
const coat = (x0: number, x1: number, low: number, high: number): BufferGeometry[] =>
  PAINT_BANDS.filter(([y0, y1]) => y0 < high && y1 > low).map(([y0, y1, color]) => panel(x0, x1, Math.max(y0, low), Math.min(y1, high), 0, color));

/** 從 from 到 to 的一面牆漆，牆腳一道髒；gap 是牆上的洞（左、右、高到哪裡、從哪裡開始）：門洞從地面開始。 */
function painted(wall: AlleyParts, from: number, to: number, gap?: readonly [left: number, right: number, high: number, low?: number]): void {
  const [left, right, high, low = 0] = gap ?? [to, to, CEILING];
  for (const [x0, x1] of [[from, left], [right, to]] as const) {
    if (x1 > x0) {
      wall.stucco.push(...coat(x0, x1, 0, CEILING));
      wall.stains.push(grime([x0, x1], 0, 0.6, 0.025, 0.5));
    }
  }
  if (right > left) {
    wall.stucco.push(...coat(left, right, 0, low), ...coat(left, right, high, CEILING));
  }
}

// ── 舊的痕跡 ─────────────────────────────────────────────────────────────

const BARE_BLOCK = 0x96948b;
/** 刮痕的顏色：多半是露出來的水泥磚與底漆，偶爾是黑膠。 */
const WORN_THROUGH = [BARE_BLOCK, 0xaeaca2, 0x86847b, 0x565850] as const;

/** 刮痕：高低疏密不一、一個方向的細長橫線，頭尾不整齊。每一條待在自己的一格裡，不會疊在一起閃。 */
export function scratches(rng: Rng, [x0, x1]: readonly [number, number], y: number, high: number, colors: readonly number[], count: number): BufferGeometry {
  const tilt = 0.03 * (rng() - 0.5);
  const slots = Array.from({ length: count }, () => 0.15 + rng() ** 2);
  const total = slots.reduce((sum, slot) => sum + slot, 0);
  const tones: number[] = [];
  let up = y - high / 2;
  const faces = slots.map((slot, line) => {
    const tall = (high * slot) / total;
    const long = (x1 - x0) * (0.08 + 0.8 * rng() ** 1.6);
    const [from, middle, half] = [x0 + (x1 - x0 - long) * rng(), up + tall / 2, Math.min(0.05, tall * (0.1 + 0.3 * rng()))];
    up += tall;
    tones.push(colors[Math.floor(colors.length * rng())] ?? colors[line % colors.length] ?? BARE_BLOCK);
    const at = (t: number, side: number): Vector3 => new Vector3(from + long * t, middle + tilt * (from + long * t - x0) + side * half, 0.03);
    return [at(0, 0.2), at(0.12 + 0.2 * rng(), -1), at(0.55 + 0.2 * rng(), -0.5), at(0.9, -0.8), at(1, 0.1), at(0.6 + 0.2 * rng(), 0.4), at(0.1 + 0.3 * rng(), 1)];
  });
  return polygons(faces, tones);
}

/** 一個車格後面的牆：保險桿頂出來的黑印；高畫質再加裡面深淺不一的幾塊、刮到底漆的細線。 */
function bumped(wall: AlleyParts, rng: Rng, x: number, low: boolean): void {
  const [middle, y, wide] = [x + 2.4 * (rng() - 0.5), 1.45 + 0.6 * rng(), 0.9 + 1.2 * rng()];
  const print = (at: number, up: number, half: number, high: number, strength: number): BufferGeometry => smudge([at, up, 0.035], [half, 0.06 * (rng() - 0.5), 0], [0, high, 0], strength, low ? 6 : 12);
  wall.stains.push(print(middle, y, wide, 0.2, 0.42));
  if (!low) {
    wall.stains.push(print(middle - 0.3 * wide, y + 0.05, 0.4 * wide, 0.09, 0.5), print(middle + 0.45 * wide, y - 0.12, 0.3 * wide, 0.07, 0.45));
    wall.matte.push(scratches(rng, [middle - 0.8 * wide, middle + 0.8 * wide], y + 0.1 * (rng() - 0.5), 0.24, WORN_THROUGH, 4 + Math.floor(5 * rng())));
  }
}

/** 停在裡面、車尾朝牆的車：排氣管在牆上燻出來的黑。 */
const soot = (x: number): BufferGeometry => smudge([x, 1.05, 0.04], [0.75, 0, 0], [0, 0.6, 0], 0.6);

/** stains 的底色是暗褐；頂點顏色調高就變成鏽水。 */
const RUST = [7.5, 2.7, 1] as const;

/**
 * 滲水的裂縫：水泥磚裂起來沿著灰縫走樓梯，往上一皮、往旁邊半塊；底下流出水痕與鏽水。
 * @param half 從第幾個半塊開始（與 course 同奇偶，那裡才有直的縫）
 */
function leak(wall: AlleyParts, half: number, course: number, steps: number, way: 1 | -1, seed: number, low: boolean): void {
  const at = (step: number, up: number): readonly [number, number] => [(half + way * step) * HALF_BLOCK, FIRST_COURSE + (course + step + up) * COURSE];
  const line = Array.from({ length: steps }, (_, step) => [at(step, 0), at(step, 1)]).flat();
  wall.matte.push(crack(line, 0.03, 0.03, 0x3a3631));
  // 水從橫的那一截流出來：每一階自己幾道，最長的到牆腳。
  for (let step = 0; step + 1 < steps; step += low ? 2 : 1) {
    const [[x, y], [next]] = [at(step, 1), at(step + 1, 0)];
    const from = [Math.min(x, next) + 0.08, Math.max(x, next) - 0.08] as const;
    wall.stains.push(runs(from, y, low ? 1 : 2, y - 0.2, 0.035, seed + step));
    if (step % 2 === 1) {
      wall.stains.push(tinge(runs(from, y, low ? 1 : 3, y - 0.6, 0.045, seed + 20 + step), () => RUST));
    }
  }
}

/** 補過的一塊：抹平的水泥，漆的顏色跟旁邊差一點。 */
export function patch(rng: Rng, x: number, y: number, wide: number, high: number, color: number): BufferGeometry {
  const corners = [[-1, -1], [-0.2, -1.06], [1, -0.94], [1.05, 0.1], [0.96, 1], [0.1, 1.05], [-1.02, 0.95], [-0.95, 0]] as const;
  return polygons([corners.map(([u, v]) => new Vector3(x + (wide / 2) * (u + 0.06 * rng()), y + (high / 2) * (v + 0.08 * rng()), 0.02))], color);
}

/** 牆角碰掉的漆與水泥。edge 是轉角的 x，way 是牆往哪邊去。 */
export function flakes(rng: Rng, edge: number, way: 1 | -1, count: number): BufferGeometry {
  return polygons(
    Array.from({ length: count }, () => {
      const [high, deep] = [0.12 + 0.4 * rng() ** 2, 0.06 + 0.2 * rng()];
      const y = 0.05 + high + 3 * rng();
      const face = [[0, -1], [0.6, -0.55], [1, 0.05], [0.62, 0.5], [0, 1]].map(([out = 0, up = 0]) => new Vector3(edge + way * deep * out, y + high * up, 0.025));
      return way > 0 ? face : face.reverse();
    }),
    BARE_BLOCK,
  );
}

// ── 鐵門 ─────────────────────────────────────────────────────────────────

/** 門扇的正面退進牆裡這麼多：把手也不會凸出牆面。 */
const LEAF_Z = -0.17;

/** 門上的百葉：暗的底，一片一片往下斜。 */
function louvre(x0: number, x1: number, y0: number, y1: number, color: number, low: boolean): BufferGeometry[] {
  const count = low ? 4 : 9;
  const pitch = (y1 - y0) / count;
  const slats = Array.from({ length: count }, (_, index) => {
    const y = y0 + index * pitch;
    return [new Vector3(x0, y, LEAF_Z + 0.09), new Vector3(x1, y, LEAF_Z + 0.09), new Vector3(x1, y + pitch * 0.8, LEAF_Z + 0.02), new Vector3(x0, y + pitch * 0.8, LEAF_Z + 0.02)];
  });
  return [
    panel(x0, x1, y0, y1, LEAF_Z + 0.015, shade(color, 0.3)),
    polygons(slats, color),
    ...[[x0 - 0.07, x0, y0 - 0.07, y1 + 0.07], [x1, x1 + 0.07, y0 - 0.07, y1 + 0.07], [x0, x1, y0 - 0.07, y0], [x0, x1, y1, y1 + 0.07]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(a, b, c, d, LEAF_Z, LEAF_Z + 0.1, shade(color, 0.9)), ...SIDES)),
  ];
}

interface SteelDoor {
  readonly x0: number;
  readonly x1: number;
  readonly high: number;
  readonly color: number;
  /** 幾扇；單扇的把手在右邊。 */
  readonly leaves: 1 | 2;
  /** 百葉從多高到多高；沒有就不給。 */
  readonly vent?: readonly [number, number];
}

/** 鎖著的鐵門：框、門扇、鉸鏈、把手，底下是推車撞花的鍍鋅踢板。 */
export function steelDoor(wall: AlleyParts, { x0, x1, high, color, leaves, vent }: SteelDoor, low: boolean): void {
  const [frame, deep] = [0.18, -0.3];
  const dark = shade(color, 0.72);
  wall.metal.push(
    only(block(x0, x0 + frame, 0, high, deep, 0.04, dark), 'front', 'right', 'left'),
    only(block(x1 - frame, x1, 0, high, deep, 0.04, dark), 'front', 'left', 'right'),
    only(block(x0, x1, high - frame, high, deep, 0.04, dark), 'front', 'down', 'up'),
  );
  const wide = (x1 - x0 - 2 * frame) / leaves;
  const rng = createRng(Math.round(x0 * 100) + 5000);
  for (let index = 0; index < leaves; index += 1) {
    const [a, b] = [x0 + frame + index * wide, x0 + frame + (index + 1) * wide];
    // 把手靠著中間的門縫；鉸鏈在另一邊。
    const handle = index === 0 ? b - 0.28 : a + 0.28;
    const hinge = index === 0 ? a : b;
    wall.metal.push(only(block(a + 0.012, b - 0.012, 0.05, high - frame - 0.012, LEAF_Z - 0.1, LEAF_Z, color), 'front', 'left', 'right'));
    wall.rust.push(
      only(block(a + 0.1, b - 0.1, 0.14, 0.95, LEAF_Z, LEAF_Z + 0.012, 0x8f918e), 'front', 'up'),
      only(block(handle - 0.07, handle + 0.07, 3.1, 3.7, LEAF_Z, LEAF_Z + 0.02, 0xa9aba7), ...SIDES),
      only(block(Math.min(handle, handle + (index === 0 ? -0.36 : 0.36)), Math.max(handle, handle + (index === 0 ? -0.36 : 0.36)), 3.42, 3.49, LEAF_Z + 0.1, LEAF_Z + 0.16, 0xb6b8b4), ...SIDES),
      only(block(handle - 0.04, handle + 0.04, 3.41, 3.5, LEAF_Z, LEAF_Z + 0.16, 0xa9aba7), ...SIDES),
      ...[0.8, 3.3, 5.8].map((y) => only(block(hinge - 0.03, hinge + 0.03, y, y + 0.36, LEAF_Z, LEAF_Z + 0.05, dark), ...SIDES)),
    );
    if (vent !== undefined) {
      wall.metal.push(...louvre(a + 0.42, b - 0.42, vent[0], vent[1], shade(color, 0.94), low));
    }
    if (!low) {
      wall.matte.push(scratches(rng, [a + 0.1, b - 0.1], 0.62, 0.7, [0x5b5c5a, 0xc7c8c4, 0x6b4a38], 10).translate(0, 0, LEAF_Z - 0.01), scratches(rng, [a + 0.15, b - 0.3], 1.9, 0.9, [shade(color, 0.55), shade(color, 1.45)], 5).translate(0, 0, LEAF_Z - 0.02));
    }
  }
  wall.stains.push(smudge([(x0 + x1) / 2, 3.2, 0.045 + LEAF_Z], [0.9, 0, 0], [0, 0.8, 0], 0.3));
}

/** 門上的牌子：鐵片，字印在上面。 */
function plate(wall: AlleyParts, text: string, x: number, [y0, y1]: readonly [number, number], wide: number, board: number, ink: number, { detail }: BuildingOptions): void {
  const high = (y1 - y0) * 0.58;
  wall.trim.push(only(block(x - wide / 2, x + wide / 2, y0, y1, 0, 0.05, board), ...SIDES), lettering(text, { x, y: (y0 + y1 - high) / 2, z: 0.075, height: high, depth: 0, color: ink, tracking: 0.2 }, detail));
}

// ── 十面牆 ───────────────────────────────────────────────────────────────

interface WallWords {
  readonly trash: string;
  readonly electrical: string;
  readonly laundry: string;
}

/** 東、西兩面長牆：每一格後面的黑印、排氣燻黑的地方、裂縫與補丁。z 都是關卡的座標。 */
interface SideWall {
  readonly from: number;
  readonly stalls: readonly number[];
  readonly soot: readonly number[];
  /** [第幾個半塊, 第幾皮, 幾階, 往哪邊] */
  readonly leaks: readonly (readonly [half: number, course: number, steps: number, way: 1 | -1])[];
  readonly patches: readonly (readonly [z: number, y: number, wide: number, high: number, color: number])[];
}

const EAST_WALL: SideWall = {
  from: -26.5,
  stalls: [-22.25, -11.75, 7.25, 15.75, 34.75, 45.25],
  soot: [-1.6, 24.7],
  leaks: [[2, 4, 5, 1], [31, 1, 4, 1], [61, 3, 6, -1]],
  patches: [[-7.4, 2.5, 1.7, 1.2, 0x568f81], [12.2, 1.2, 1.1, 1.5, 0x5f8478]],
};
const WEST_WALL: SideWall = {
  from: -30,
  stalls: [-25.4, -21.6, -11.75, -3.25, 15.75, 26.25, 34.75],
  soot: [5.6, 46.6],
  leaks: [[-25, 3, 6, -1], [32, 2, 4, 1]],
  patches: [[-18.6, 1.6, 1.5, 1.9, 0x3b7064], [10.8, 4.6, 1.4, 1.1, 0xcac9c1]],
};

function sideWall(parts: AlleyParts, side: 1 | -1, { from, stalls, soot: exhausts, leaks, patches }: SideWall, low: boolean): void {
  // 牆面的 x：東牆是 z，西牆是 −z。
  place(parts, side > 0 ? WEST : EAST, side * 27, 0, (wall) => {
    const rng = createRng(0xb1 + side);
    painted(wall, Math.min(side * from, side * 50), Math.max(side * from, side * 50));
    for (const z of stalls) {
      bumped(wall, rng, side * z, low);
    }
    wall.stains.push(...exhausts.map((z) => soot(side * z)));
    leaks.forEach(([half, course, steps, way], index) => {
      leak(wall, side * half, course, steps, way, 700 + 10 * index + side, low);
    });
    wall.trim.push(...patches.map(([z, y, wide, high, color]) => patch(rng, side * z, y, wide, high, color)));
  });
}

export function basementWalls(parts: AlleyParts, words: WallWords, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x33d);
  // 盡頭那一面：左邊垃圾間的雙扇門，正中間是電梯間（apartmentBasementLobby.ts）。
  place(parts, 0, 0, -30, (wall) => {
    const door: SteelDoor = { x0: -26.8, x1: -22.1, high: 6.85, color: 0x7a4c2d, leaves: 2, vent: [1.25, 2.55] };
    painted(wall, -27, -12, [door.x0, door.x1, door.high]);
    painted(wall, -12, -5, [FIRE_CABINET.x0, FIRE_CABINET.x1, FIRE_CABINET.y1, FIRE_CABINET.y0]);
    painted(wall, -5, 9, [-LOBBY_DOOR.half, LOBBY_DOOR.half, LOBBY_DOOR.high]);
    steelDoor(wall, door, low);
    plate(wall, words.trash, -24.45, [7, 7.55], 2.6, 0x5a4632, 0xe9e4d4, options);
    leak(wall, -22, 4, 5, 1, 801, low);
    bumped(wall, rng, -17.5, low);
    wall.stains.push(runs([-20.6, -12], CEILING, low ? 4 : 10, 2.6, 0.03, 802), runs([4.6, 8.6], CEILING, low ? 2 : 6, 2, 0.03, 803));
  });
  // 目標車位北邊那道厚牆：朝走道的一頭、朝車位的一面。轉角包著黃黑的角鐵。
  place(parts, WEST, 9, 0, (wall) => {
    painted(wall, -30, -26.5);
    wall.trim.push(hazard([-26.86, -26.48, 0.12, 3.9], 0.035, 0.9, 0.9), only(block(-26.88, -26.48, 0.1, 3.92, 0, 0.03, 0x4a4d4e), 'front', 'left', 'up'));
  });
  place(parts, 0, 0, -26.5, (wall) => {
    painted(wall, 9, 27);
    wall.trim.push(hazard([8.98, 9.36, 0.12, 3.9], 0.035, 0.9, -0.9), only(block(8.98, 9.38, 0.1, 3.92, 0, 0.03, 0x4a4d4e), 'front', 'right', 'up'));
    // 貼著牆的一格：每個人都蹭過。
    wall.stains.push(smudge([13.6, 1.75, 0.035], [3.4, 0.12, 0], [0, 0.2, 0], 0.55), smudge([19.5, 2.3, 0.045], [2.2, -0.1, 0], [0, 0.12, 0], 0.4));
    if (!low) {
      wall.matte.push(...([[10.3, 13.1, 1.7, 0.3], [12.6, 16.4, 1.95, 0.34], [17.6, 21.3, 2.3, 0.24]] as const).map(([from, to, y, high]) => scratches(rng, [from, to], y, high, WORN_THROUGH, 9)));
    }
    leak(wall, 34, 4, 5, 1, 811, low);
  });
  sideWall(parts, 1, EAST_WALL, low);
  sideWall(parts, -1, WEST_WALL, low);
  // 南邊兩間鎖著的房間，朝北的那兩面停著車（牆面的 x 是 −x）。
  place(parts, Math.PI, 0, 50, (wall) => {
    painted(wall, 9, 27);
    painted(wall, -27, -9);
    wall.matte.push(flakes(rng, 9, 1, low ? 2 : 7), flakes(rng, -9, -1, low ? 2 : 7));
    leak(wall, -29, 3, 5, 1, 821, low);
    wall.stains.push(runs([12, 24], CEILING, low ? 3 : 8, 2.4, 0.03, 822));
  });
  // 機房：灰門、黃牌子。
  place(parts, EAST, -9, 0, (wall) => {
    const door: SteelDoor = { x0: -57.6, x1: -54.2, high: 6.85, color: 0x7d8286, leaves: 1, vent: [1.3, 2.5] };
    painted(wall, -62, -50, [door.x0, door.x1, door.high]);
    steelDoor(wall, door, low);
    plate(wall, words.electrical, -55.9, [7.02, 7.5], 3.3, 0xd9a92c, 0x1c1b19, options);
    wall.matte.push(flakes(rng, -50, -1, low ? 2 : 7));
  });
  // 洗衣間：門上一小塊夾鐵絲的玻璃，裡面亮著燈。
  place(parts, WEST, 9, 0, (wall) => {
    const door: SteelDoor = { x0: 53.4, x1: 56.8, high: 6.85, color: 0x9a9c8e, leaves: 1 };
    painted(wall, 50, 62, [door.x0, door.x1, door.high]);
    steelDoor(wall, door, low);
    plate(wall, words.laundry, 55.1, [7.02, 7.5], 2.3, 0xe4dfcd, 0x2d5f57, options);
    const [x0, x1, y0, y1] = [54.5, 55.7, 4.1, 5.9];
    wall.inside.push(glowing(panel(x0, x1, y0, y1, LEAF_Z + 0.015, 0), [0.95, 0.9, 0.68]), glowing(panel(53.62, 56.58, 0.005, 0.045, LEAF_Z - 0.05, 0), [1.1, 1, 0.75]));
    const wires = low ? 0 : 5;
    wall.metal.push(
      ...[[x0 - 0.1, x0, y0 - 0.1, y1 + 0.1], [x1, x1 + 0.1, y0 - 0.1, y1 + 0.1], [x0, x1, y0 - 0.1, y0], [x0, x1, y1, y1 + 0.1]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(a, b, c, d, LEAF_Z, LEAF_Z + 0.06, 0x7f8175), ...SIDES)),
      ...Array.from({ length: wires }, (_, index) => panel(x0 + 0.2 * (index + 1) - 0.008, x0 + 0.2 * (index + 1) + 0.008, y0, y1, LEAF_Z + 0.03, 0x34332d)),
      ...Array.from({ length: wires + (low ? 0 : 3) }, (_, index) => panel(x0, x1, y0 + 0.2 * (index + 1) - 0.008, y0 + 0.2 * (index + 1) + 0.008, LEAF_Z + 0.03, 0x34332d)),
    );
    wall.matte.push(flakes(rng, 50, 1, low ? 2 : 7));
  });
}
