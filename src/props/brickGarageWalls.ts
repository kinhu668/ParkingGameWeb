// 3-2 磚造車庫的外牆：東牆（一進場就看到），還有兩面長牆共用的舊東西。單位是英尺，y = 0 是地面。
// 6 ft 以下最多凸出 0.05 ft：車可以貼著牆開。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Box3, Color, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { AlleyParts } from './alleyKit';
import { archBricks, archLine, BLACK_IRON, brickFace, BRICK, DADO, dado, dadoRows, hang, looked, mottle, oldTone, repaired, REPAIRED, reveal, SIGN_GROUND, SIGN_LETTERS, spandrel, wallFaces, type Arch, type Frame, type Look, type Patch, type Spot, type WallPoint } from './brickGarageKit';
import { BACK, CEILING, CUT, FRONT, GIRDERS, GIRDER, LEFT, RIGHT } from './brickGarageLayout';
import { block, mixed, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { stain, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

export const EAST_WALL: Frame = { plane: 'x', at: RIGHT, side: -1 };
export const WEST_WALL: Frame = { plane: 'x', at: LEFT, side: 1 };
/** 磚縫在世界座標裡的位置（貼圖一塊磚 1.28 m ÷ 6、一皮 1.28 m ÷ 20）。 */
const [STRETCHER, COURSE] = [0.69991, 0.209974];

// ── 牆上的痕跡 ───────────────────────────────────────────────────────────

/** 保險桿、輪胎擦過的一片：一束長短不一、兩頭尖的橫線。 */
export function scrapes(frame: Frame, u: number, y: number, [long, high]: readonly [number, number], color: number, rng: Rng, count: number): BufferGeometry {
  const slant = 0.06 * (rng() - 0.5);
  const faces: WallPoint[][] = [];
  const colors: number[] = [];
  for (let line = 0; line < count; line += 1) {
    const off = count === 1 ? 0 : (2 * line) / (count - 1) - 1;
    const middle = 1 - 0.5 * Math.abs(off);
    const length = long * middle * (0.35 + 0.65 * rng());
    const from = u - long / 2 + (long - length) * rng();
    const half = (high / count) * middle * (0.2 + 0.28 * rng());
    const point = (t: number, up: number): WallPoint => [from + length * t, y + (off * high) / 2 + slant * length * t + up, 0.02];
    faces.push([point(0, 0), point(0.25, -half), point(0.7, -0.8 * half), point(1, 0), point(0.62, half), point(0.2, 0.7 * half)]);
    colors.push(mixed(0xb9b2a2, color, 0.35 + 0.5 * rng()));
  }
  return wallFaces(frame, faces, colors);
}

/** 階梯狀的裂縫：順著灰縫一皮一皮往上爬（地震、沉陷留下的）。 */
export function stairCrack(frame: Frame, from: number, y: number, courses: number, step: 1 | -1, rng: Rng): BufferGeometry {
  const faces: WallPoint[][] = [];
  const first = Math.round(y / COURSE);
  let index = Math.round(from / STRETCHER);
  for (let row = first; row < first + courses; row += 1) {
    const u = (index - (row % 2 === 0 ? 0 : 0.5)) * STRETCHER;
    const wide = 0.012 + 0.016 * Math.sin((Math.PI * (row - first + 0.5)) / courses) * (0.6 + 0.6 * rng());
    faces.push([[u - wide, row * COURSE, 0.02], [u + wide, row * COURSE, 0.02], [u + wide, (row + 1) * COURSE, 0.02], [u - wide, (row + 1) * COURSE, 0.02]]);
    // 往上一皮的豎縫錯開半塊磚。
    const nextIndex = row % 2 === 0 ? index + (step > 0 ? 1 : 0) : index - (step > 0 ? 0 : 1);
    const next = (nextIndex - ((row + 1) % 2 === 0 ? 0 : 0.5)) * STRETCHER;
    const [left, right] = [Math.min(u, next), Math.max(u, next)];
    faces.push([[left, (row + 1) * COURSE - wide, 0.021], [right, (row + 1) * COURSE - wide, 0.021], [right, (row + 1) * COURSE + wide, 0.021], [left, (row + 1) * COURSE + wide, 0.021]]);
    index = nextIndex;
  }
  return wallFaces(frame, faces, 0x1d1815);
}

/** 拉桿的鑄鐵錨板：五角星，中間鼓起來、鎖一顆方螺帽。朝 +Z。 */
function starPlate(parts: AlleyParts, y: number, radius: number, color: number, seed: number, low: boolean): void {
  const rim = Array.from({ length: 10 }, (_, index): Vector3 => {
    const angle = Math.PI / 2 + (index * Math.PI) / 5;
    const reach = index % 2 === 0 ? radius : 0.45 * radius;
    return new Vector3(Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.02);
  });
  const middle = new Vector3(0, y, 0.13);
  parts.metal.push(polygons(rim.map((point, index) => [middle, point, rim[(index + 1) % 10] ?? point]), rim.map((_, index) => shade(color, index % 2 === 0 ? 1 : 0.82))));
  if (!low) {
    parts.metal.push(only(block(-0.075, 0.075, y - 0.075, y + 0.075, 0.1, 0.2, shade(color, 0.8)), 'front', 'left', 'right', 'up', 'down'));
    parts.stains.push(stain(0, 0.5, y - 0.12, 4, 1.7, 0.004, seed));
  }
}

/** 樑頭底下的鑄鐵托架：貼牆的背板、上面的托板、中間一片弧形的肋。朝 +Z，中心在 x = 0。 */
function corbel(parts: AlleyParts): void {
  const iron = 0x2b2523;
  const top = GIRDER - 0.02;
  parts.trim.push(
    only(block(-0.42, 0.42, top - 1.9, top, 0, 0.09, iron), 'front', 'left', 'right', 'down'),
    only(block(-0.46, 0.46, top - 0.11, top, 0.09, 1.25, iron), 'front', 'left', 'right', 'down'),
  );
  const curve = Array.from({ length: 6 }, (_, index): [number, number] => {
    const angle = (index / 5) * (Math.PI / 2);
    return [1.15 - 1.06 * Math.sin(angle), top - 0.11 - 1.65 * (1 - Math.cos(angle))];
  });
  // 三角形都從牆角那一點張開：弧是凹的，換成別的點會翻面。
  for (const side of [-0.05, 0.05]) {
    const points = curve.map(([z, y]) => new Vector3(side, y, z));
    parts.trim.push(polygons([[new Vector3(side, top - 0.11, 0.09), ...(side > 0 ? points : points.reverse())]], shade(iron, 1.15)));
  }
}

/** 磚封起來的舊門洞：封的磚退進去一點、顏色不一樣，上面還看得到原來的磚拱。 */
export function brickedUp(parts: AlleyParts, frame: Frame, arch: Arch, options: BuildingOptions, look: Look, rng: Rng): { readonly hole: Patch } {
  const { x0, x1, crown } = arch;
  const steps = options.detail === 'low' ? 6 : 12;
  const depth = -0.16;
  const line = archLine(arch, steps);
  const back = (u: number, y: number): WallPoint => [u, y, depth];
  // 封上去的磚比較新、用水泥砂漿砌的，灰縫比較白；下半截跟著整面牆一起漆過。
  const infill: Look = (u, y, cell) => {
    const [, coat, grime] = look(u, y, cell);
    return cell[1] > DADO ? [0.96 + 0.2 * oldTone(u + 40, y), 1, REPAIRED + 0.1] : [1.12, Math.max(0, coat - 0.06), grime];
  };
  const rows = [0, ...dadoRows(options.detail), 5.5, arch.spring];
  parts.brick.push(
    looked(
      frame,
      [
        ...rows.slice(0, -1).map((low, index): WallPoint[] => [back(x0, low), back(x1, low), back(x1, rows[index + 1] ?? low), back(x0, rows[index + 1] ?? low)]),
        ...line.slice(0, -1).map(([u, y], index): WallPoint[] => {
          const [next, nextY] = line[index + 1] ?? [u, y];
          // 頭尾兩段在起拱的地方收成三角形。
          return [back(u, arch.spring), back(next, arch.spring), ...[[next, nextY], [u, y]].filter(([, high = 0]) => high > arch.spring + 0.001).map(([a = 0, b = 0]) => back(a, b))];
        }),
      ],
      infill,
    ),
    looked(frame, spandrel(arch, crown + 0.05, steps), look),
    reveal(frame, arch, rows, -depth, look, steps),
  );
  parts.matte.push(archBricks(frame, arch, 0.68, rng, options.detail));
  return { hole: [x0, x1, 0, crown + 0.05] };
}

/** 磚上漆的舊招牌：一塊褪色的深底、一圈細線、一行字。漆剝掉的地方露出後面的磚。 */
function ghostSign(parts: AlleyParts, frame: Frame, center: number, y: number, high: number): void {
  // L 與 Y 中間不留字距，看起來才一樣寬：分兩段排，每一段都是置中的，再接起來。
  const text = signText('parking_garage', 'MONTHLY PARKING');
  const pieces = [text.slice(0, 6), text.slice(6)].map((part) => lettering(part, { x: 0, y: y - high / 2, z: 0.024, height: high, depth: 0, color: 0xffffff }, 'high'));
  const [first = 0, second = 0] = pieces.map((piece) => new Box3().setFromBufferAttribute(piece.getAttribute('position') as BufferAttribute).max.x);
  const letters = mergeGeometries(pieces.map((piece, index) => piece.translate(index === 0 ? -second : first, 0, 0)));
  const half = first + second + 0.75;
  const tall = high / 2 + 0.62;
  // 南邊那一頭曬得到太陽，剩得比較少。
  const faded = (u: number, height: number): number => 0.24 + 0.52 * mottle(u / 3.1 + 20, height / 1.9) - 0.12 * (u / half);
  hang(parts, frame, center, (side) => {
    const clay = new Color(BRICK);
    const positions = letters.getAttribute('position');
    const uv = letters.getAttribute('uv');
    for (let index = 0; index < positions.count; index += 1) {
      const [u, height] = [positions.getX(index), positions.getY(index)];
      const tone = oldTone(center + u, height);
      letters.getAttribute('color').setXYZ(index, clay.r * tone, clay.g * tone, clay.b * tone);
      uv.setXY(index, 0.08 + faded(u, height), SIGN_LETTERS + 0.15);
    }
    side.brick.push(letters);
  });
  const columns = 14;
  const cells = (out: number, from: number, to: number, low: number, top: number, count: number): WallPoint[][] =>
    Array.from({ length: count }, (_, index): WallPoint[] => {
      const [a, b] = [from + ((to - from) * index) / count, from + ((to - from) * (index + 1)) / count];
      return [[center + a, low, out], [center + b, low, out], [center + b, top, out], [center + a, top, out]];
    });
  const ground: Look = (u, height) => [oldTone(u, height), faded(u - center, height), SIGN_GROUND + 0.1];
  const border: Look = (u, height) => [oldTone(u, height), faded(u - center, height), SIGN_LETTERS + 0.15];
  parts.brick.push(looked(frame, [...cells(0.004, -half, half, y - tall, y, columns), ...cells(0.004, -half, half, y, y + tall, columns)], ground));
  const line = 0.09;
  const [x, h] = [half - 0.22, tall - 0.22];
  parts.brick.push(
    looked(frame, [...cells(0.024, -x, x, y - h, y - h + line, columns), ...cells(0.024, -x, x, y + h - line, y + h, columns), ...cells(0.024, -x, -x + line, y - h + line, y + h - line, 1), ...cells(0.024, x - line, x, y - h + line, y + h - line, 1)], border),
  );
}

/** 從天花板下來的電線管，接到牆上的舊閘刀開關箱；底在 7 ft 以上。 */
function switchBox(room: AlleyParts, roof: AlleyParts, frame: Frame, u: number, low: boolean): void {
  hang(room, frame, u, (side) => {
    side.metal.push(
      only(block(-0.42, 0.42, 7.25, 8.45, 0, 0.36, 0x39423d), 'front', 'left', 'right', 'up', 'down'),
      only(block(-0.34, 0.34, 7.33, 8.37, 0.36, 0.385, 0x434d47), 'front', 'left', 'right', 'up', 'down'),
      block(0.42, 0.5, 7.7, 8.1, 0.12, 0.24, 0x8c1f1a),
      tube(0.05, 0.05, CUT - 8.45, 0, 8.45, 0.16, BLACK_IRON, low ? 5 : 8),
    );
  });
  hang(roof, frame, u, (side) => {
    side.trim.push(tube(0.05, 0.05, CEILING - CUT, 0, CUT, 0.16, BLACK_IRON, low ? 5 : 8));
    for (const y of low ? [] : [11, 14, 17]) {
      side.trim.push(only(block(-0.11, 0.11, y, y + 0.09, 0, 0.23, BLACK_IRON), 'front', 'left', 'right', 'up', 'down'));
    }
  });
}

/** 牆的上半截：煤煙、樑頭的托架。 */
export function upperWall(roof: AlleyParts, frame: Frame, to: number, spots: readonly Spot[], options: BuildingOptions): void {
  const { look, cuts } = repaired(spots, (u, y) => [oldTone(u, y), 0, 0], options.detail);
  roof.brick.push(brickFace(frame, [BACK, to], [CUT, CEILING], look, options.detail, { cuts }));
  // 外側高過隔壁屋頂的那一面。
  const outer: Frame = { plane: 'x', at: frame.at - 2 * frame.side, side: frame.side > 0 ? -1 : 1 };
  roof.brick.push(looked(outer, [[[-69, 8.4], [FRONT, 8.4], [FRONT, CEILING], [-69, CEILING]]], (u) => [oldTone(u, 9), 0, 0.2]));
  for (const { back, front, x0, x1 } of GIRDERS) {
    const z = (back + front) / 2;
    if (z < to && (frame.side > 0 ? x0 : x1) === frame.at) {
      hang(roof, frame, z, corbel);
    }
  }
}

/** 保險桿高度的刮痕、輪胎蹭的黑印：[位置、高度、多長、多高、顏色]。 */
type Mark = readonly [number, number, number, number, number];
export function marks(parts: AlleyParts, frame: Frame, list: readonly Mark[], options: BuildingOptions, rng: Rng): void {
  for (const [u, y, long, high, color] of list) {
    parts.matte.push(scrapes(frame, u, y, [long, high], color, rng, options.detail === 'low' ? 3 : 8));
  }
}

const RUBBER = 0x26221f;

export function eastWall(room: AlleyParts, roof: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x3201);
  const door: Arch = { x0: 13.2, x1: 18.4, spring: 7, crown: 7.75 };
  const { look, cuts } = repaired([[27.5, 6.2, 3.4], [-22, 6.9, 2.8], [-37.5, 6.2, 4], [40, 6.9, 3.2], [-58, 6.9, 3]], dado, options.detail);
  const { hole } = brickedUp(room, EAST_WALL, door, options, look, rng);
  room.brick.push(brickFace(EAST_WALL, [BACK, 50], [0, CUT], look, options.detail, { cuts: [cuts[0], [...cuts[1], ...dadoRows(options.detail)]], holes: [hole] }));
  ghostSign(room, EAST_WALL, -4.5, 6.05, 1.5);
  // 隔壁樓板的拉桿：第九根會打在拱圈上，挪到門的旁邊。
  for (let index = 0; index < 12; index += 1) {
    hang(room, EAST_WALL, -58.5 + 9 * index - (index === 8 ? 1.6 : 0), (side) => starPlate(side, 8.35, 0.46, index % 5 === 3 ? 0x4a3226 : 0x33261f, 50 + index, low));
  }
  switchBox(room, roof, EAST_WALL, 26.4, low);
  marks(
    room,
    EAST_WALL,
    [
      [34, 1.9, 5.5, 0.5, 0x2c4a7c], [30.5, 0.7, 3.8, 0.42, RUBBER], [22.5, 1.7, 3.4, 0.36, RUBBER], [8, 2.1, 6.2, 0.42, 0x8c1f1a], [5, 0.8, 4.4, 0.5, RUBBER], [1.5, 1.5, 2.8, 0.3, 0x55504a],
      [-9, 1.85, 4.6, 0.46, 0x3a3d40], [-14, 0.65, 3.2, 0.36, RUBBER], [-20.5, 2.2, 7, 0.5, 0x33563f], [-29, 0.8, 5, 0.5, RUBBER], [-33.5, 1.8, 6, 0.6, 0x55504a], [-41, 2, 4, 0.4, 0x8a8f94], [45, 1.4, 4, 0.5, RUBBER],
    ],
    options,
    rng,
  );
  room.matte.push(stairCrack(EAST_WALL, 18.6, 7.85, 5, 1, rng), stairCrack(EAST_WALL, -46, 4.1, 23, 1, rng));
  if (!low) {
    // 牆頭漏過水的地方。
    hang(room, EAST_WALL, -50.6, (side) => side.stains.push(stain(0, 1.4, 8.95, 7, 5.5, 0.004, 91)));
    hang(room, EAST_WALL, 9.4, (side) => side.stains.push(stain(0, 1.2, 8.95, 5, 4, 0.004, 92)));
  }
  upperWall(roof, EAST_WALL, 50, [[4, 12.5, 4.4], [-40, 13.2, 3.4], [31, 11.8, 3]], options);
}

/** 屋頂的鑄鐵雨水管，順著牆角下去。 */
export function cornerPipe(parts: AlleyParts, from: number, to: number, low: boolean): void {
  const iron = 0x4b4038;
  parts.trim.push(pipe([[0, from, 0.3], [0, to, 0.3]], 0.17, iron, low ? 6 : 10, 'open'));
  for (let y = from + 1.2; y < to; y += 5) {
    parts.trim.push(tube(0.225, 0.225, 0.3, 0, y, 0.3, shade(iron, 0.85), low ? 6 : 10));
  }
}
