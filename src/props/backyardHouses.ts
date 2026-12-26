// 1-3 籬笆後面隔壁的兩棟房子，看到的是背面：左邊兩層、雨淋板牆，右邊一層、灰泥牆。零件與材質用 storefrontKit.ts 的，另外加一種木頭。
// 單位是英尺。座標照「從停車場看過去」：x 往右（西）、+Z 朝停車場、y = 0 是花圃的高度；backyards.ts 最後把整組轉 180 度擺進場景。
import { Color, LatheGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { createRng, type Rng } from '../core/rng';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { face, glowing, item, lightRoom, plain, roomShell, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, blob, block, only, type BoxFace, type Point } from './partShapes';
import { addParts, createParts, disc, electricalBox, glazing, louver, panel, stain, tube, wall, type BuildingOptions, type Opening, type Parts } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

// ── 共用 ─────────────────────────────────────────────────────────────────

/** 套件的零件，加上這裡自己的一種：木頭（套件裡沒有木紋）。 */
export interface YardParts extends Parts {
  readonly wood: BufferGeometry[];
}

export const createYardParts = (): YardParts => ({ ...createParts(), wood: [] });

/** 一面朝 +Z 做好的東西（牆面在 z = 0）：繞 Y 轉 turn、移到 (x, z)，併進整組。 */
export function mount(parts: YardParts, turn: number, x: number, z: number, build: (side: YardParts) => void): void {
  const side = createYardParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, 0, z));
}

/** 每個頂點照位置（或第幾個頂點）再乘上明暗；給三個數字就是三色各自的倍率。 */
export function tinge(geometry: BufferGeometry, at: (x: number, y: number, z: number, index: number) => number | Rgb): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < positions.count; index += 1) {
    const tone = at(positions.getX(index), positions.getY(index), positions.getZ(index), index);
    const [r, g, b] = typeof tone === 'number' ? [tone, tone, tone] : tone;
    colors.setXYZ(index, colors.getX(index) * r, colors.getY(index) * g, colors.getZ(index) * b);
  }
  return geometry;
}

const blend = (from: number, to: number, t: number): number => new Color(from).lerp(new Color(to), t).getHex();

/** 牆與柱子埋進土裡的深度。 */
const BASE = -0.15;

// ── 木頭 ─────────────────────────────────────────────────────────────────

/** 木紋的走向（弧度：0 是橫的、PI/2 是直的）與這一塊自己的位移（相鄰的板子木紋才不會接在一起）：寫在貼圖座標裡，createWoodMaterial 會讀。 */
export function grain(geometry: BufferGeometry, tilt: number, rng: Rng): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  const offset = 40 * rng();
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, offset, tilt);
  }
  return geometry;
}

/** 一根直的或橫的木料；不列面就是六面都畫。 */
export function timber(
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  color: number,
  rng: Rng,
  ...faces: readonly BoxFace[]
): BufferGeometry {
  const piece = block(x0, x1, y0, y1, z0, z1, shade(color, 0.88 + 0.24 * rng()));
  return grain(faces.length > 0 ? only(piece, ...faces) : piece, y1 - y0 > x1 - x0 ? Math.PI / 2 : 0, rng);
}

/** 木頭的材質：庫裡的木紋是橫的（雨淋板用）；直立與斜著的木料，把取樣座標與凹凸的方向一起轉過去。 */
export function createWoodMaterial(): MeshStandardMaterial {
  const material = createSurfaceMaterial('paintedWood', { color: 0xffffff, normalScale: 1.6, parameters: { vertexColors: true } });
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  const declared = '#include <common>\nvarying vec2 vTilt;';
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', declared).replace('#include <fog_vertex>', WOOD_VERTEX);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', declared).replace('vec3 sBase =', WOOD_FRAGMENT);
  };
  material.customProgramCacheKey = () => `yardWood:${key.call(material)}`;
  return material;
}

const WOOD_VERTEX = /* glsl */ `
#include <fog_vertex>
vTilt = vec2( cos( uv.y ), sin( uv.y ) );
if ( uv.y > 0.0 ) {
  float level = vSurfPos.x + vSurfPos.z;
  vSurfPos = vec3( level * vTilt.x + vSurfPos.y * vTilt.y, vSurfPos.y * vTilt.x - level * vTilt.y, 0.0 );
  vSurfPos.z = vSurfPos.x;
}
vSurfPos += uv.x;
`;

const WOOD_FRAGMENT = /* glsl */ `
if ( vTilt.y > 0.0 ) {
  float sLevel = sG.x + sG.z;
  sG = vec3( sLevel * vTilt.x - sG.y * vTilt.y, sLevel * vTilt.y + sG.y * vTilt.x, 0.0 );
  sG.z = sG.x;
}
vec3 sBase =`;

// ── 屋頂 ─────────────────────────────────────────────────────────────────

/** 瓦片一排多高、一段大約多長。 */
const SHINGLE = { low: [1.26, 9], high: [0.42, 2.6] } as const;

/** 屋頂的一面：從外面看的左下、右下、右上、左上。 */
export type Slope = readonly [Vector3, Vector3, Vector3, Vector3];

/**
 * 瀝青瓦：一排一排往上，每一排切成長短不一、深淺略有不同的幾段；每一段的上緣比較暗，是上面那一排壓下來的影子。
 * @param size 一排多高、一段大約多長
 */
export function shingles([a, b, c, d]: Slope, colors: readonly [number, number], [course, piece]: readonly [number, number], rng: Rng): BufferGeometry {
  const courses = Math.max(1, Math.round(a.distanceTo(d) / course));
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  const at = (u: number, v: number): Vector3 => a.clone().lerp(d, v).lerp(b.clone().lerp(c, v), u);
  for (let row = 0; row < courses; row += 1) {
    const [low, high] = [row / courses, (row + 1) / courses];
    const length = at(0, low).distanceTo(at(1, low));
    for (let from = 0; from < length - 0.01; ) {
      const next = from + piece * (0.4 + 1.2 * rng());
      const to = length - next < 0.5 ? length : next;
      faces.push([at(from / length, low), at(to / length, low), at(to / length, high), at(from / length, high)]);
      tones.push(shade(blend(colors[0], colors[1], rng()), 0.88 + 0.24 * rng()));
      from = to;
    }
  }
  return tinge(polygons(faces, tones), (_x, _y, _z, index) => (index % 4 < 2 ? 1.1 : 0.7));
}

/** 沿著 X 的一條屋脊：兩側各一排蓋瓦。 */
function ridgeCaps(
  [x0, x1]: readonly [number, number],
  [y, z]: readonly [number, number],
  { pitch, colors }: Gable,
  detail: VehicleDetail,
  rng: Rng,
): BufferGeometry[] {
  const [top, low] = [y + 0.09, y + 0.09 - 0.46 * pitch];
  const row = (from: number, to: number, out: number): BufferGeometry =>
    shingles([new Vector3(from, low, z + out), new Vector3(to, low, z + out), new Vector3(to, top, z), new Vector3(from, top, z)], colors, SHINGLE[detail], rng);
  return [row(x0, x1, 0.46), row(x1, x0, -0.46)];
}

/** 在 y–z 平面裡斜著的一根木料（椽子、山牆的封簷板）：上緣從 from 到 to，往下 height 高。 */
function rafter(
  x: number,
  from: readonly [z: number, y: number],
  to: readonly [z: number, y: number],
  width: number,
  height: number,
  color: number,
): BufferGeometry {
  // 一律從 z 小的那一端畫到大的，斜面的上下才不會翻過來。
  const [[z0, y0], [z1, y1]] = from[0] < to[0] ? [from, to] : [to, from];
  const length = Math.hypot(z1 - z0, y1 - y0);
  return block(-width / 2, width / 2, -height, 0, -length / 2, length / 2, color)
    .rotateX(-Math.atan2(y1 - y0, z1 - z0))
    .translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** 屋簷的水槽：正面、底、兩端，與裡面積著落葉的槽底。 */
function gutter(parts: YardParts, x0: number, x1: number, y: number, z: number, color: number): void {
  parts.trim.push(
    only(block(x0, x1, y - 0.42, y, z, z + 0.42, color), 'front', 'down', 'left', 'right'),
    only(block(x0 + 0.03, x1 - 0.03, y - 0.2, y - 0.1, z, z + 0.4, shade(color, 0.62)), 'up'),
  );
}

/** 落水管：從屋簷的水槽斜著縮回牆邊，再往下到地面。牆面在 z = 0。 */
function downpipe(parts: YardParts, x: number, top: number, eaveOut: number, color: number, detail: VehicleDetail): void {
  const bend = top - 0.5 - eaveOut * 0.6;
  parts.trim.push(
    only(block(x - 0.14, x + 0.14, 0.3, bend, 0.04, 0.27, color), 'front', 'left', 'right'),
    only(bar([x, bend - 0.08, 0.16], [x, top - 0.45, eaveOut], 0.25, color), 'left', 'right', 'up', 'down'),
    bar([x, 0.38, 0.16], [x, 0.05, 0.75], 0.25, color),
  );
  if (detail === 'high') {
    for (const y of [bend - 0.7, bend * 0.5, 1.4]) {
      parts.trim.push(only(block(x - 0.2, x + 0.2, y, y + 0.12, 0, 0.3, shade(color, 0.8)), 'front', 'left', 'right', 'up', 'down'));
    }
  }
}

/** 屋頂上的排氣管：鉛皮的底座與管子；capped 的頂上多一頂帽子。 */
function ventPipe(parts: YardParts, x: number, y: number, z: number, height: number, capped: boolean, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 5 : 9;
  parts.metal.push(tube(0.13, 0.3, 0.42, x, y - 0.08, z, 0x86857f, segments), tube(0.12, 0.12, height, x, y, z, 0x74726b, segments));
  if (capped) {
    parts.metal.push(tube(0.14, 0.3, 0.22, x, y + height, z, 0x9b9a93, segments), tube(0.3, 0.3, 0.16, x, y + height - 0.16, z, 0x9b9a93, segments));
  }
  parts.metal.push(disc(capped ? 0.14 : 0.12, x, y + height + (capped ? 0.22 : 0), z, capped ? 0x9b9a93 : 0x14120f, segments));
}

/** 屋頂上低矮的通氣口：貼著斜面的一塊，下緣是暗的開口。 */
function lowVent(parts: YardParts, x: number, y: number, z: number, pitch: number, color: number): void {
  const [z0, z1] = [z - 0.7, z + 0.7];
  const cover = rafter(x, [z0, y + 0.7 * pitch + 0.12], [z1, y - 0.7 * pitch + 0.42], 1.5, 0.5, color);
  parts.metal.push(only(cover, 'up', 'left', 'right', 'front'));
  parts.matte.push(only(rafter(x, [z0, y + 0.7 * pitch + 0.02], [z1 + 0.03, y - 0.7 * pitch + 0.32], 1.3, 0.24, 0x100e0c), 'front'));
}

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 牆邊的燈：位置、照多遠、多亮。 */
type Lamp = readonly [x: number, y: number, reach: number, strength: number];

/** 燈照在牆上的亮度：離燈越近越亮、越暖（牆上的燈不是真的光源，照亮的範圍畫在頂點顏色裡）。 */
function lampGlow(lamps: readonly Lamp[], x: number, y: number): Rgb {
  const light = lamps.reduce((sum, [lampX, lampY, reach, strength]) => sum + strength / (1 + ((x - lampX) ** 2 + (y - lampY) ** 2) / reach ** 2) ** 2, 0);
  return [1 + light, 1 + 0.66 * light, 1 + 0.3 * light];
}

/** 牆腳濺到的泥與簷下的灰。 */
const grime = (y: number, top: number): number => 1 - 0.24 * Math.max(0, 1 - y / 1.8) - 0.34 * Math.max(0, 1 - (top - y) / 1.5);

/** 朝 +Z 的粉刷牆，切成 step 見方的小格，牆腳、簷下與燈旁邊的明暗才能不同；開口留空。 */
function plaster([x0, x1, y0, y1]: Opening, color: number, openings: readonly Opening[], step: number, lamps: readonly Lamp[]): BufferGeometry {
  const cuts = (values: readonly number[]): number[] => {
    const stops = [...new Set(values)].sort((a, b) => a - b);
    return stops.flatMap((from, index) => {
      const span = (stops[index + 1] ?? from) - from;
      const count = Math.max(1, Math.ceil(span / step));
      return Array.from({ length: count }, (_, part) => from + (span * part) / count);
    });
  };
  const xs = cuts([x0, x1, ...openings.flatMap(([left, right]) => [left, right])]);
  const ys = cuts([y0, y1, ...openings.flatMap(([, , low, high]) => [low, high])]);
  const faces: Vector3[][] = [];
  for (const [column, left] of xs.slice(0, -1).entries()) {
    const right = xs[column + 1] ?? left;
    for (const [row, low] of ys.slice(0, -1).entries()) {
      const high = ys[row + 1] ?? low;
      if (!openings.some(([a, b, c, d]) => left > a - 0.01 && right < b + 0.01 && low > c - 0.01 && high < d + 0.01)) {
        faces.push([new Vector3(left, low, 0), new Vector3(right, low, 0), new Vector3(right, high, 0), new Vector3(left, high, 0)]);
      }
    }
  }
  return tinge(polygons(faces, color), (x, y) => {
    const [r, g, b] = lampGlow(lamps, x, y);
    const dirt = grime(y, y1);
    return [r * dirt, g * dirt, b * dirt];
  });
}

/**
 * 朝 +Z 的雨淋板：一條一條，下緣凸出、底下一道暗線；碰到開口就斷開。
 * @param span 每個高度的左右兩端（山牆越往上越窄）
 */
function siding(
  [y0, y1]: readonly [number, number],
  span: (y: number) => readonly [number, number],
  color: number,
  openings: readonly Opening[],
  detail: VehicleDetail,
  rng: Rng,
  lamps: readonly Lamp[],
): BufferGeometry {
  const courses = Math.round((y1 - y0) / (detail === 'low' ? 1.17 : 0.585));
  const height = (y1 - y0) / courses;
  const lip = 0.075;
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  for (let course = 0; course < courses; course += 1) {
    const [low, high] = [y0 + course * height, y0 + (course + 1) * height];
    const [lowLeft, lowRight] = span(low);
    const [highLeft, highRight] = span(high);
    const middle = (low + high) / 2;
    const holes = openings.filter(([, , c, d]) => middle > c && middle < d).sort((a, b) => a[0] - b[0]);
    // 每一段：下緣的左右、上緣的左右；長的隨意接一次。
    const stops = [[lowLeft, highLeft], ...holes.flatMap(([a, b]) => [[a, a], [b, b]]), [lowRight, highRight]] as const;
    for (let index = 0; index + 1 < stops.length; index += 2) {
      const [from, to] = [stops[index] ?? [0, 0], stops[index + 1] ?? [0, 0]];
      const joint = to[0] - from[0] > 9 && detail === 'high' ? from[0] + (to[0] - from[0]) * (0.2 + 0.6 * rng()) : undefined;
      const pieces = joint === undefined ? [[from, to]] : [[from, [joint, joint]], [[joint, joint], to]];
      for (const [left = from, right = to] of pieces) {
        const at = (x: number | undefined, y: number, z: number): Vector3 => new Vector3(x, y, z);
        const paint = shade(color, 0.975 + 0.05 * rng() + (rng() < 0.04 ? 0.08 * rng() - 0.07 : 0));
        faces.push([at(left[0], low, lip), at(right[0], low, lip), at(right[1], high, 0.01), at(left[1], high, 0.01)]);
        paints.push(paint);
        if (detail === 'high') {
          faces.push([at(left[0], low, 0), at(right[0], low, 0), at(right[0], low, lip), at(left[0], low, lip)]);
          paints.push(shade(paint, 0.45));
        }
      }
    }
  }
  return tinge(polygons(faces, paints), (x, y, z) => {
    const [r, g, b] = lampGlow(lamps, x, y);
    // 每一塊的上緣（貼著牆的那一邊）在上面那一塊的影子裡。
    const dirt = grime(y, y1) * (z > 0.005 && z < lip ? 0.74 : 1.03);
    return [r * dirt, g * dirt, b * dirt];
  });
}

// ── 窗 ───────────────────────────────────────────────────────────────────

/** 窗的裝修：窗套的顏色與寬、窗框的顏色。 */
interface Trim {
  readonly color: number;
  readonly width: number;
  readonly frame: number;
}

/** 窗裡的簾子：百葉、窗簾、捲簾。 */
type Cloth = 'blinds' | 'curtains' | 'shade';
/** 拉上簾子的窗：哪一種簾子、裡面的燈色（沒開燈就不給）、離燈最遠的地方還有多亮（電視只照亮一小塊）。 */
interface Behind {
  readonly look: Cloth;
  readonly light: Rgb | undefined;
  readonly even?: number;
}

/** 窗簾、百葉簾或捲簾，在 z 的一片，自己會發光（套件的 inside 不吃光）。燈在房間裡的某一處：那一帶比較亮。 */
function cloth([x0, x1, y0, y1]: Opening, z: number, { look, light = [0.2, 0.2, 0.2], even = 0.5 }: Behind, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const lampX = x0 + (x1 - x0) * (0.25 + 0.5 * rng());
  const lampY = y0 + (y1 - y0) * (0.55 + 0.4 * rng());
  const fall = (x: number, y: number): number => even + (1.2 - even) / (1 + ((x - lampX) ** 2 + 0.6 * (y - lampY) ** 2) / 3.2);
  const faces: Vector3[][] = [];
  const piece = (left: number, right: number, low: number, high: number): void => {
    faces.push([new Vector3(left, low, z), new Vector3(right, low, z), new Vector3(right, high, z), new Vector3(left, high, z)]);
  };
  const [columns, rows] =
    look === 'blinds' ? [detail === 'low' ? 2 : 3, Math.round((y1 - y0) / (detail === 'low' ? 0.5 : 0.2))]
    : look === 'curtains' ? [Math.round((x1 - x0) / (detail === 'low' ? 0.8 : 0.3)), detail === 'low' ? 2 : 3]
    : [3, 3];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [wide, tall] = [(x1 - x0) / columns, (y1 - y0) / rows];
      piece(x0 + column * wide, x0 + (column + 1) * wide, y0 + row * tall, y0 + (row + 1) * tall);
    }
  }
  // 頂點的順序是左下、右下、右上、左上：百葉一片一片下緣暗，窗簾一褶一褶左邊暗。
  const fold = (index: number): number => {
    const corner = index % 4;
    return look === 'blinds' ? (corner < 2 ? 0.7 : 1.05) : look === 'curtains' ? (corner === 0 || corner === 3 ? 0.72 : 1.05) : 1;
  };
  return tinge(glowing(polygons(faces, 0xffffff), light), (x, y, _z, index) => fall(x, y) * fold(index));
}

/** 牆上的一扇窗（牆面在 z = 0）：窗套、凸出的窗台、框與玻璃，後面是簾子；behind 不給 = 看得到房間（另外用 room 擺）。 */
function houseWindow(parts: YardParts, hole: Opening, sashes: number, behind: Behind | undefined, trim: Trim, detail: VehicleDetail, rng: Rng): void {
  const [x0, x1, y0, y1] = hole;
  const { color, width, frame } = trim;
  const around: Opening = [x0 - width, x1 + width, y0 - width, y1 + width];
  parts.trim.push(
    wall(around, 0.1, color, [hole], 0.5),
    only(block(around[0] - 0.08, around[1] + 0.08, y0 - 0.14, y0, 0, 0.26, color), 'front', 'up', ...(detail === 'low' ? [] : ['left', 'right', 'down'] as const)),
  );
  if (detail === 'high') {
    parts.trim.push(
      only(block(around[0], around[1], around[2], around[3], 0, 0.1, shade(color, 0.85)), 'left', 'right', 'up', 'down'),
      only(block(around[0] - 0.06, around[1] + 0.06, around[3], around[3] + 0.07, 0, 0.18, color), 'front', 'left', 'right', 'up', 'down'),
    );
  }
  // 窗台兩邊滴下來的水痕；拉門的下緣就在地上，沒有。
  if (y0 > 2.5) {
    parts.stains.push(stain((x0 + x1) / 2, x1 - x0 + width, y0 - 0.2, 3, 2.2, 0.08, Math.round(1000 * rng())));
  }
  const inset = 0.09;
  const xs = Array.from({ length: sashes + 1 }, (_, index) => x0 + inset + ((x1 - x0 - 2 * inset) * index) / sashes);
  glazing(parts, -0.2, xs, [y0 + inset, y1 - inset], frame, 0.17, 0.14);
  if (behind !== undefined) {
    parts.inside.push(cloth(hole, -0.44, behind, detail, rng));
  }
}

/** 後門（牆面在 z = 0）：門套、漆過的門板，上半截是玻璃與短簾，下半截兩塊凸起的飾板，右邊是把手；門口一階水泥。 */
function backDoor(side: YardParts, hole: Opening, light: Rgb | undefined, detail: VehicleDetail, rng: Rng): void {
  const [x0, x1, y0, y1] = hole;
  const paint = 0x55706c;
  const pane: Opening = [x0 + 0.5, x1 - 0.5, y0 + 3.3, y1 - 0.55];
  const { color, width } = BROWN;
  side.trim.push(wall([x0 - width, x1 + width, y0, y1 + width], 0.1, color, [hole], 0.3), wall(hole, -0.16, paint, [pane], 0.1));
  for (const left of [x0 + 0.5, (x0 + x1) / 2 + 0.12]) {
    side.trim.push(only(block(left, left + (x1 - x0) / 2 - 0.62, y0 + 0.7, y0 + 2.8, -0.16, -0.11, shade(paint, 0.92)), 'front', 'left', 'right', 'up', 'down'));
  }
  glazing(side, -0.24, [pane[0], (pane[0] + pane[1]) / 2, pane[1]], [pane[2], pane[3]], paint, 0.09, 0.08);
  side.inside.push(cloth(pane, -0.36, { look: 'curtains', light }, detail, rng));
  side.metal.push(
    blob(0.13, x1 - 0.26, y0 + 3, -0.02, 0xa8925c),
    only(block(x1 - 0.33, x1 - 0.19, y0 + 3.4, y0 + 3.55, -0.16, -0.1, 0xa8925c), 'front', 'up', 'down', 'left', 'right'),
  );
  side.stone.push(only(block(x0 - 0.5, x1 + 0.5, BASE, y0 - 0.4, 0, 1.6, 0x9d978b), 'front', 'left', 'right', 'up'));
}

/** 窗裡的一個房間（牆面在 z = 0）：地板、天花板、三面牆與家具；floor 是地板的高度，家具的 y 從地板算起。 */
function room(
  parts: YardParts,
  [x0, x1]: readonly [number, number],
  floor: number,
  depth: number,
  wallColor: number,
  light: Rgb,
  furniture: readonly BufferGeometry[],
): void {
  const shell = roomShell({ x0, x1, frontZ: -0.5, backZ: -depth, ceiling: 8, floorColor: 0x6d5a47, wallColor, ceilingColor: 0xe4ddcf });
  parts.inside.push(...lightRoom([...shell, ...furniture], light, -depth).map((piece) => piece.translate(0, floor, 0)));
}

/** 燈罩：上下兩圈，中間最亮。 */
function lampShade(radius: number, height: number, x: number, y: number, z: number, light: Rgb): BufferGeometry {
  return tinge(glowing(tube(radius * 0.7, radius, height, x, y, z, 0xffffff, 8), light), (_x, py) => (py < y + height / 2 ? 1.1 : 0.8));
}

// ── 屋頂的組合 ───────────────────────────────────────────────────────────

/** 一個人字形屋頂，屋脊沿著 X：兩端（含挑出去的部分）、兩邊屋簷的位置與高度、斜度。ridgeX1 不給就和 x1 一樣（接進別的屋頂時比較長）。 */
interface Gable {
  readonly x0: number;
  readonly x1: number;
  readonly ridgeX1?: number;
  readonly near: number;
  readonly far: number;
  readonly eave: number;
  readonly pitch: number;
  readonly colors: readonly [number, number];
  readonly trim: number;
  readonly soffit: number;
}

const ridgeOf = ({ near, far, eave, pitch }: Gable): readonly [y: number, z: number] => [eave + ((near - far) / 2) * pitch, (near + far) / 2];

/** 瓦面、底下的簷底板、屋脊的蓋瓦與兩側屋簷的封簷板。farDetail 是 far 那一面瓦的細節：背對停車場的只有俯視的鏡頭看得到，用省的做法。 */
function gableRoof(parts: YardParts, roof: Gable, detail: VehicleDetail, farDetail: VehicleDetail, rng: Rng): void {
  const { x0, x1, ridgeX1 = x1, near, far, eave, colors, trim, soffit } = roof;
  const [ridgeY, ridgeZ] = ridgeOf(roof);
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const slopes: Slope[] = [
    [at(x0, eave, near), at(x1, eave, near), at(ridgeX1, ridgeY, ridgeZ), at(x0, ridgeY, ridgeZ)],
    [at(x1, eave, far), at(x0, eave, far), at(x0, ridgeY, ridgeZ), at(ridgeX1, ridgeY, ridgeZ)],
  ];
  for (const [index, slope] of slopes.entries()) {
    parts.gravel.push(shingles(slope, colors, SHINGLE[index === 0 ? detail : farDetail], rng));
    parts.trim.push(polygons([[...slope].reverse().map((corner) => corner.clone().setY(corner.y - 0.42))], soffit));
  }
  parts.gravel.push(...ridgeCaps([x0 - 0.04, ridgeX1], [ridgeY, ridgeZ], roof, detail, rng));
  for (const [z, face] of [[near, 'front'], [far - 0.12, 'back']] as const) {
    parts.trim.push(only(block(x0, x1, eave - 0.62, eave - 0.03, z, z + 0.12, trim), face, 'down', 'left', 'right'));
  }
}

/** 山牆那一端的封簷板：順著兩邊的斜面，在 x 往外凸出一點。 */
function bargeBoards(parts: YardParts, roof: Gable, x: number): void {
  const { near, far, eave, trim } = roof;
  const [ridgeY, ridgeZ] = ridgeOf(roof);
  for (const z of [near, far]) {
    parts.trim.push(rafter(x, [z, eave - 0.02], [ridgeZ, ridgeY - 0.02], 0.13, 0.6, trim));
  }
}

// ── 右邊：1960 年代的一層樓 ranch ─────────────────────────────────────────

const RANCH = { x0: 10, x1: 50, near: -14, far: -42, floor: 1, plate: 9.2, wingX: 35, wingNear: -6.2 };
const RANCH_ROOF: Gable = {
  x0: 9, x1: 51, near: -12.25, far: -43.75, eave: 8.97, pitch: 1 / 3, colors: [0x86776a, 0x6b5d4f], trim: 0x5d4735, soffit: 0xb6a68c,
};
/** 往籬笆伸出來的那一翼，屋脊朝停車場：在轉了 90 度的座標裡做（X 是離籬笆多遠，Z 是原來的 x）。 */
const WING_ROOF: Gable = { ...RANCH_ROOF, x0: 5.1, x1: 12.6, ridgeX1: 21.6, near: 51.5, far: 33.5, eave: 9.05 };
const STUCCO = 0xcdbb9b;
const BROWN: Trim = { color: 0x665040, width: 0.27, frame: 0x8c867a };

/** 屋頂在 z 的高度（朝停車場的那一面）。 */
const heightAt = ({ near, eave, pitch }: Gable, z: number): number => eave + (near - z) * pitch;

function ranch(parts: YardParts, { detail, lampsLit }: BuildingOptions): void {
  const rng = createRng(0x4a11);
  const { x0, x1, near, far, floor, plate, wingX, wingNear } = RANCH;
  const head = floor + 6.8;
  const lit = (light: Rgb): Rgb | undefined => (lampsLit ? light : undefined);
  const step = detail === 'low' ? 4 : 1.6;

  // 靠籬笆的牆：廚房的窗、客廳的玻璃拉門、浴室的小窗。
  mount(parts, 0, 0, near, (side) => {
    const kitchen: Opening = [12.4, 16.6, floor + 3.3, head];
    const slider: Opening = [19.4, 25.8, floor, head];
    const bath: Opening = [30.4, 32.6, floor + 4.7, head];
    const lamps: Lamp[] = lampsLit ? [[18, 7.2, 1.7, 4], [22.6, 9, 5, 0.6]] : [];
    side.stucco.push(plaster([x0, wingX, BASE, plate], STUCCO, [kitchen, slider, bath], step, lamps));
    houseWindow(side, kitchen, 2, undefined, BROWN, detail, rng);
    houseWindow(side, slider, 2, undefined, BROWN, detail, rng);
    houseWindow(side, bath, 1, { look: 'shade', light: lit([1.3, 1.02, 0.62]) }, BROWN, detail, rng);
    room(side, [10.5, 18.5], floor, 10, 0xd8c79c, lampsLit ? [3.1, 2.4, 1.45] : [0.3, 0.3, 0.3], [
      item(10.6, 18.4, 0, 3, -10, -8, 0xa58a63),
      item(10.6, 14.2, 4.5, 7.2, -10, -8.9, 0x8d6b46),
      item(16.4, 18.4, 0, 6.2, -10, -7.6, 0xb9bcbc),
      item(14.4, 16.2, 5.2, 6, -10, -8.6, 0x3b3c3d),
      ...(detail === 'low' ? [] : [12.95, 13.75, 16]).flatMap((x, index) => [
        item(x - 0.15, x + 0.15, 3.3, 3.62, -0.95, -0.65, 0x9a5c3e),
        plain(blob(0.24 + 0.05 * index, x, 3.82, -0.8, 0x54713a)),
      ]),
    ]);
    room(side, [17.6, 29.5], floor, 14, 0xcdb488, lampsLit ? [2.9, 1.95, 0.95] : [0.25, 0.25, 0.25], [
      item(18.8, 25.2, 0, 2.7, -7.4, -4.8, 0x5c5348),
      item(18.4, 28.6, 0.02, 0.05, -12, -3.4, 0x7f5b4c),
      item(19.6, 24.4, 1.2, 1.35, -10.8, -9, 0x4f3626),
      item(26, 28.6, 0, 6.6, -14, -12.8, 0x4f3626),
      face(20.2, 22.8, 4.3, 6.2, -13.95, 0x33454c),
      face(23.6, 24.9, 4.5, 6, -13.95, 0x6d5231),
    ]);
    side.inside.push(
      lampShade(0.42, 0.62, 14.5, floor + 5.6, -4.2, lampsLit ? [3.4, 2.6, 1.5] : [0.4, 0.38, 0.33]),
      lampShade(0.6, 0.9, 26.1, floor + 4.6, -6.4, lampsLit ? [3.3, 2.2, 1.05] : [0.4, 0.38, 0.33]),
      cloth([slider[0], slider[0] + 1.3, floor, head], -0.62, { look: 'curtains', light: lit([1, 0.82, 0.55]) }, detail, rng),
    );
    side.metal.push(only(block(22.5, 22.62, floor + 2.9, floor + 4, -0.14, -0.02, 0x2a2826), 'front', 'left', 'right'));
    porchLight(side, 18, 6.9, lampsLit);
    patioCover(side, [19, 33.2], detail, lampsLit, rng);
  });

  // 伸出來的那一翼：正面的大窗透出電視的藍光；側面是後門。
  mount(parts, 0, 0, wingNear, (side) => {
    const window: Opening = [39.6, 45.4, floor + 3, head];
    side.stucco.push(plaster([wingX, x1, BASE, plate], STUCCO, [window], step, []));
    houseWindow(side, window, 3, undefined, BROWN, detail, rng);
    // 窗簾沒拉攏：中間看得到暗暗的房間、牆上的電視。
    const parted: Behind = { look: 'curtains', light: lit([0.36, 0.56, 1.1]), even: 0.16 };
    const off: Rgb = [0.03, 0.03, 0.035];
    side.inside.push(
      cloth([39.5, 41.7, floor + 3, head], -0.62, parted, detail, rng),
      cloth([43, 45.5, floor + 3, head], -0.62, parted, detail, rng),
      glowing(face(44.9, 48.6, floor + 3.8, floor + 5, -9.86, 0xffffff), lit([0.42, 0.85, 1.7]) ?? off),
      glowing(face(44.9, 48.6, floor + 2.9, floor + 3.8, -9.86, 0xffffff), lit([0.2, 0.36, 0.42]) ?? off),
    );
    room(side, [36, 49], floor, 10, 0xb9ad98, lampsLit ? [0.2, 0.3, 0.55] : [0.2, 0.2, 0.2], [
      item(44, 48.9, 0, 1.9, -10, -8.6, 0x3a2c22),
      item(44.8, 48.7, 2.8, 5.1, -9.98, -9.9, 0x101114),
    ]);
    wallUnit(side, 37.4, floor + 4.6, detail);
    gableBoards(side, [wingX, x1], plate, 1 / 3, rng);
    louver(side, (wingX + x1) / 2, plate + 0.55, 0.12, 1.9, 1.1, 0x5d4735, detail);
  });
  mount(parts, -Math.PI / 2, wingX, near, (side) => {
    const door: Opening = [1.5, 4.5, floor, head];
    side.stucco.push(plaster([0, wingNear - near, BASE, plate], STUCCO, [door], step, lampsLit ? [[5.6, 6.7, 1.7, 5]] : []));
    backDoor(side, door, lit([2, 1.35, 0.65]), detail, rng);
    porchLight(side, 5.6, 6.4, lampsLit);
  });

  // 兩側的山牆與後面（從停車場幾乎看不到，只要簡單的牆）。
  const depth = near - far;
  for (const [turn, x, z, length] of [[Math.PI / 2, x1, wingNear, wingNear - far], [-Math.PI / 2, x0, far, depth]] as const) {
    mount(parts, turn, x, z, (side) => {
      const window: Opening = [length - 8, length - 4, floor + 3.6, head];
      const start = turn > 0 ? length - depth : 0;
      side.stucco.push(
        plaster([0, length, BASE, plate], STUCCO, [window], step * 2, []),
        polygons([[new Vector3(start, plate, 0), new Vector3(start + depth, plate, 0), new Vector3(start + depth / 2, plate + depth / 6 - 0.05, 0)]], STUCCO),
      );
      houseWindow(side, window, detail === 'low' ? 1 : 2, { look: 'blinds', light: undefined }, BROWN, detail, rng);
      louver(side, start + depth / 2, plate + 2, 0, 2, 1.5, 0x5d4735, detail);
    });
  }
  parts.stucco.push(only(block(x0, x1, BASE, plate, far, near, STUCCO), 'back'));

  gableRoof(parts, RANCH_ROOF, detail, 'low', rng);
  bargeBoards(parts, RANCH_ROOF, RANCH_ROOF.x0);
  bargeBoards(parts, RANCH_ROOF, RANCH_ROOF.x1);
  mount(parts, Math.PI / 2, 0, 0, (side) => {
    gableRoof(side, WING_ROOF, detail, detail, rng);
    bargeBoards(side, WING_ROOF, WING_ROOF.x0);
  });
  // 露出來的椽子頭。
  if (detail === 'high') {
    for (let x = 9.6; x < 33; x += 2) {
      parts.trim.push(only(rafter(x, [near, 9.14], [-12.26, 8.56], 0.15, 0.42, RANCH_ROOF.trim), 'left', 'right', 'down'));
    }
  }
  gutter(parts, 9, 33.4, 8.9, -12.12, 0x5f4a38);
  mount(parts, -Math.PI / 2, 33.38, -12.4, (side) => gutter(side, 0, 7.4, 8.98, 0, 0x5f4a38));
  mount(parts, 0, 0, near, (side) => downpipe(side, 10.4, 8.9, 1.9, 0xb9a888, detail));

  // 屋頂上：磚煙囪、排氣管、通氣口、渦輪通風球與小耳朵。
  chimney(parts, 21.6, -24.6, heightAt(RANCH_ROOF, -23.4), rng);
  ventPipe(parts, 13.6, heightAt(RANCH_ROOF, -19), -19, 1.1, false, detail);
  ventPipe(parts, 31.4, heightAt(RANCH_ROOF, -17.5), -17.5, 0.9, false, detail);
  ventPipe(parts, 16.8, heightAt(RANCH_ROOF, -22), -22, 1.5, true, detail);
  lowVent(parts, 11.8, heightAt(RANCH_ROOF, -25.2), -25.2, 1 / 3, 0x6c6257);
  turbine(parts, 27.4, heightAt(RANCH_ROOF, -25), -25, detail);
  dish(parts, 38.6, heightAt(RANCH_ROOF, -24.6), -24.6, detail);
}

/** 後院的木涼棚（牆面在 z = 0）：柱子、斜撐、樑、一根一根挑出去的椽子，上面釘一排細木條；沿著樑掛一串燈泡。 */
function patioCover(side: YardParts, [x0, x1]: readonly [number, number], detail: VehicleDetail, lampsLit: boolean, rng: Rng): void {
  const redwood = 0x80634a;
  side.stone.push(only(block(x0 - 0.8, x1 + 1.7, BASE, 0.06, 0, 9.4, 0xa39c8e), 'front', 'left', 'right', 'up'));
  const [out, tail, high, low] = [7.6, 9, 8.3, 7.78];
  const slope = (z: number): number => high + ((low - high) * z) / tail;
  const beam = slope(out) - 0.46;
  side.wood.push(
    timber([x0, x1], [high - 0.5, high], [0, 0.13], redwood, rng, 'front', 'up', 'down'),
    timber([x0 - 0.7, x1 + 0.3], [beam - 0.62, beam], [out - 0.15, out + 0.15], redwood, rng),
  );
  const posts = [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3];
  for (const [index, x] of posts.entries()) {
    side.wood.push(timber([x - 0.15, x + 0.15], [BASE, beam - 0.62], [out - 0.15, out + 0.15], redwood, rng, 'front', 'back', 'left', 'right'));
    // 斜撐只往樑的裡面撐。整組最後會轉 180 度，木紋的斜向在場景裡是反過來的。
    for (const way of index === 0 ? [1] : index === posts.length - 1 ? [-1] : [-1, 1]) {
      const [from, to]: [Point, Point] = [[x + way * 0.1, beam - 2.1, out], [x + way * 1.6, beam - 0.6, out]];
      side.wood.push(grain(only(bar(from, to, 0.24, shade(redwood, 0.9)), 'left', 'right', 'up', 'down'), (way > 0 ? 0.75 : 0.25) * Math.PI, rng));
    }
  }
  for (let x = x0 + 0.2; x < x1; x += detail === 'low' ? 3.4 : 1.7) {
    side.wood.push(grain(rafter(x, [0, high], [tail, low], 0.13, 0.46, shade(redwood, 0.9 + 0.2 * rng())), 0, rng));
  }
  for (let z = 0.4; z < tail - 0.1; z += detail === 'low' ? 0.86 : 0.43) {
    side.wood.push(timber([x0 - 0.35, x1 + 0.2], [slope(z), slope(z) + 0.12], [z - 0.07, z + 0.07], 0x94795c, rng, 'front', 'up', 'down', 'back'));
  }
  // 燈串：每兩根柱子之間垂一段。
  const bulbs = detail === 'low' ? 4 : 7;
  for (const [index, from] of posts.slice(0, -1).entries()) {
    const to = posts[index + 1] ?? from;
    const at = (t: number): Point => [from + (to - from) * t, beam - 0.5 - 0.75 * 4 * t * (1 - t), out + 0.22];
    for (let step = 0; step < bulbs; step += 1) {
      side.trim.push(only(bar(at(step / bulbs), at((step + 1) / bulbs), 0.035, 0x1c1b1a), 'left', 'right', 'up', 'down'));
      const [x, y, z] = at((step + 0.5) / bulbs);
      const bulb = new SphereGeometry(0.12, detail === 'low' ? 4 : 6, detail === 'low' ? 2 : 4).translate(x, y - 0.12, z);
      side.inside.push(glowing(bulb, lampsLit ? [5, 3.3, 1.5] : [0.6, 0.57, 0.5]));
    }
  }
}

/** 裝在牆洞裡的老冷氣：外殼、一條條的百葉、底下滴水留的污痕。 */
function wallUnit(side: YardParts, x: number, y: number, detail: VehicleDetail): void {
  const shell = 0xb3ab99;
  side.metal.push(only(block(x - 1.05, x + 1.05, y, y + 1.3, 0, 0.95, shell), 'front', 'left', 'right', 'up', 'down'));
  for (let slat = 0; slat < (detail === 'low' ? 2 : 6); slat += 1) {
    const low = y + 0.12 + (slat * 1.1) / (detail === 'low' ? 2 : 6);
    side.metal.push(panel(x - 0.92, x + 0.92, low, low + 0.09, 0.97, 0x4d4a43));
  }
  side.stains.push(stain(x, 1.4, y, 4, 3.2, 0, 77));
}

/** 屋頂上會轉的通風球：頸子、鼓起來的一圈葉片、頂蓋。 */
function turbine(parts: YardParts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const fins = detail === 'low' ? 8 : 18;
  parts.metal.push(tube(0.42, 0.5, 0.85, x, y - 0.25, z, 0x8f8e88, fins));
  const ball = new SphereGeometry(0.62, fins, detail === 'low' ? 3 : 6, 0, Math.PI * 2, 0.35, 2.2).scale(1, 0.86, 1).translate(x, y + 1.02, z);
  parts.metal.push(tinge(tinted(ball, 0xa3a29c), (px, _y, pz) => (Math.round((Math.atan2(pz - z, px - x) / Math.PI / 2) * fins) % 2 === 0 ? 1 : 0.35)));
  parts.metal.push(disc(0.24, x, y + 1.54, z, 0x9c9b95, fins));
}

/** 衛星天線：這裡的都朝南，所以從停車場看到的是它的背面。 */
function dish(parts: YardParts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 2 : 3;
  const rim = Array.from({ length: steps + 1 }, (_, index) => new Vector2((0.93 * index) / steps, 0.16 * (index / steps) ** 2));
  // 點從中心往外排是碗的外面，反過來排是裡面。
  for (const [points, color] of [[rim, 0x8f908e], [[...rim].reverse(), 0xb9b9b5]] as const) {
    const bowl = new LatheGeometry([...points], detail === 'low' ? 8 : 16);
    parts.trim.push(tinted(bowl.rotateX(-0.75).translate(x, y + 1.9, z - 0.1), color));
  }
  parts.metal.push(
    bar([x, y - 0.1, z], [x, y + 1.85, z], 0.14, 0x6d6e6c),
    bar([x, y + 0.9, z], [x + 0.6, y + 0.1, z + 0.75], 0.07, 0x6d6e6c),
    bar([x, y + 1.2, z - 0.2], [x, y + 2.1, z - 1.35], 0.07, 0x6d6e6c),
    block(x - 0.13, x + 0.13, y + 2.05, y + 2.3, z - 1.5, z - 1.25, 0x55565a),
  );
}

/** 山牆尖上直的木板與壓縫條，下緣一道橫的飾板；牆面在 z = 0。 */
function gableBoards(side: YardParts, [x0, x1]: readonly [number, number], y: number, pitch: number, rng: Rng): void {
  const middle = (x0 + x1) / 2;
  const top = (x: number): number => y + ((x1 - x0) / 2 - Math.abs(x - middle)) * pitch;
  const color = 0x7a614a;
  side.wood.push(grain(polygons([[new Vector3(x0, y, 0.04), new Vector3(x1, y, 0.04), new Vector3(middle, top(middle), 0.04)]], color), Math.PI / 2, rng));
  for (let x = x0 + 1; x < x1 - 0.5; x += 1) {
    side.wood.push(timber([x - 0.07, x + 0.07], [y, top(x) - 0.02], [0.04, 0.12], color, rng, 'front', 'left', 'right'));
  }
  side.trim.push(only(block(x0, x1, y - 0.1, y + 0.3, 0, 0.16, 0x5d4735), 'front', 'up', 'down'));
}

/** 牆上的門燈：底座、玻璃罩、尖頂。 */
function porchLight(side: YardParts, x: number, y: number, lampsLit: boolean): void {
  side.metal.push(
    only(block(x - 0.14, x + 0.14, y, y + 0.6, 0, 0.08, 0x23211f), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.2, x + 0.2, y + 0.62, y + 0.7, 0.06, 0.48, 0x23211f), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.17, x + 0.17, y - 0.05, y + 0.02, 0.1, 0.44, 0x23211f), 'front', 'left', 'right', 'down'),
  );
  side.inside.push(
    glowing(only(block(x - 0.14, x + 0.14, y + 0.02, y + 0.62, 0.12, 0.42, 0xffffff), 'front', 'left', 'right'), lampsLit ? [4.2, 3, 1.6] : [0.5, 0.48, 0.42]),
  );
}

/** 磚煙囪：煙囪身、上面凸出的兩皮磚、水泥的頂、兩根陶管與屋面交接處的鐵皮。base 是煙囪前緣屋面的高度。 */
function chimney(parts: YardParts, x: number, z: number, base: number, rng: Rng): void {
  const brick = 0xa06a52;
  const sides = ['front', 'back', 'left', 'right'] as const;
  parts.brick.push(
    only(block(x - 1.6, x + 1.6, base - 1, 17.6, z - 1.15, z + 1.15, shade(brick, 0.95 + 0.1 * rng())), ...sides),
    only(block(x - 1.74, x + 1.74, 17.2, 17.9, z - 1.29, z + 1.29, brick), ...sides, 'down'),
  );
  parts.stone.push(only(block(x - 1.82, x + 1.82, 17.9, 18.15, z - 1.37, z + 1.37, 0x9d978b), ...sides, 'up', 'down'));
  for (const flue of [-0.75, 0.75]) {
    parts.matte.push(
      only(block(x + flue - 0.42, x + flue + 0.42, 18.15, 18.75, z - 0.42, z + 0.42, 0x9a6a4e), ...sides),
      only(block(x + flue - 0.34, x + flue + 0.34, 18.6, 18.76, z - 0.34, z + 0.34, 0x0d0b0a), 'up'),
    );
  }
  parts.metal.push(only(block(x - 1.66, x + 1.66, base - 0.3, base + 0.35, z - 1.2, z + 1.21, 0x7d7a72), 'front'));
}

// ── 左邊：1980 年代的兩層樓 ──────────────────────────────────────────────

const TALL = { x0: -46, x1: -6, near: -14, far: -42, floor: 1, upper: 10, plate: 18.3 };
const TALL_ROOF: Gable = {
  x0: -47.2, x1: -4.8, near: -12.4, far: -43.6, eave: 18, pitch: 5 / 12, colors: [0x6e6860, 0x565049], trim: 0xd9d3c4, soffit: 0xcfc9ba,
};
const SIDING = 0x9a9f9d;
const WHITE: Trim = { color: 0xded8ca, width: 0.36, frame: 0xe6e2d8 };

function twoStorey(parts: YardParts, { detail, lampsLit }: BuildingOptions): void {
  const rng = createRng(0x2571);
  const { x0, x1, near, far, floor, upper, plate } = TALL;
  const [head, upperHead] = [floor + 6.8, upper + 6.8];
  const lit = (light: Rgb): Rgb | undefined => (lampsLit ? light : undefined);
  const depth = near - far;
  const band = (side: YardParts, from: number, to: number): void => {
    side.trim.push(
      only(block(from, to, upper - 0.45, upper + 0.05, 0, 0.13, WHITE.color), 'front', 'up', 'down'),
      only(block(from, to, BASE, 0.45, 0, 0.11, shade(WHITE.color, 0.72)), 'front', 'up'),
    );
  };
  const corner = (side: YardParts, x: number, top: number): void => {
    side.trim.push(only(block(x - 0.2, x + 0.2, BASE, top, 0, 0.12, WHITE.color), 'front', 'left', 'right'));
  };

  // 靠籬笆的牆：樓上臥室的玻璃拉門外面有陽台，底下是餐廳的拉門與廚房的窗。
  mount(parts, 0, 0, near, (side) => {
    const balconyDoor: Opening = [-18.4, -12.4, upper + 0.1, upperHead];
    const diningDoor: Opening = [-17.6, -11.4, floor, head];
    const kitchen: Opening = [-28, -23.4, floor + 3.4, head];
    const den: Opening = [-41, -35.4, floor + 2.6, head];
    const bath: Opening = [-24.2, -22, upper + 4, upperHead];
    const bedroom: Opening = [-32.6, -27.6, upper + 3, upperHead];
    const guest: Opening = [-42.2, -37.2, upper + 3, upperHead];
    const holes = [balconyDoor, diningDoor, kitchen, den, bath, bedroom, guest];
    const lamps: Lamp[] = lampsLit ? [[-11.2, upper + 6.2, 1.7, 4], [-14.5, 8.6, 4, 0.8]] : [];
    side.trim.push(siding([BASE, plate], () => [x0, x1], SIDING, holes, detail, rng, lamps));
    houseWindow(side, balconyDoor, 2, { look: 'curtains', light: lit([2.3, 1.55, 0.78]) }, WHITE, detail, rng);
    houseWindow(side, diningDoor, 2, undefined, WHITE, detail, rng);
    houseWindow(side, kitchen, 2, { look: 'blinds', light: lit([1.7, 1.5, 1.1]) }, WHITE, detail, rng);
    houseWindow(side, den, 2, { look: 'blinds', light: undefined }, WHITE, detail, rng);
    houseWindow(side, bath, 1, { look: 'shade', light: lit([1.1, 0.95, 0.68]) }, WHITE, detail, rng);
    houseWindow(side, bedroom, 2, { look: 'blinds', light: undefined }, WHITE, detail, rng);
    houseWindow(side, guest, 2, { look: 'curtains', light: lit([1.5, 0.92, 0.42]) }, WHITE, detail, rng);
    room(side, [-21, -8], floor, 12, 0xc9bfa4, lampsLit ? [2.7, 1.95, 1.05] : [0.25, 0.25, 0.25], [
      item(-17, -12, 2.3, 2.5, -7, -4, 0x5a3c26),
      item(-17.6, -11.4, 0.02, 0.05, -8.4, -2.6, 0x8d8069),
      ...[-16.2, -14.5, -12.8].flatMap((x) => [item(x - 0.6, x + 0.6, 1.4, 1.55, -3.6, -2.5, 0x3d2b1e), item(x - 0.6, x + 0.6, 1.55, 3.1, -2.6, -2.48, 0x4a3524)]),
      item(-20.4, -18.4, 0, 6.4, -12, -10.8, 0x6b4a30),
      face(-16.2, -13, 4, 6.2, -11.95, 0x48604f),
    ]);
    side.inside.push(lampShade(0.7, 0.5, -14.5, floor + 5.4, -5.4, lampsLit ? [3.6, 2.6, 1.4] : [0.4, 0.38, 0.33]));
    porchLight(side, -11.2, upper + 5.9, lampsLit);
    band(side, x0, x1);
    corner(side, x0 + 0.2, plate);
    corner(side, x1 - 0.2, plate);
    side.trim.push(only(block(x0, x1, plate - 0.55, plate, 0, 0.13, WHITE.color), 'front', 'down'));
    balcony(side, [-20.4, -10.4], upper, detail, rng);
    for (const x of [x0 + 0.75, x1 - 0.75]) {
      downpipe(side, x, 17.9, 1.75, WHITE.color, detail);
    }
  });

  // 兩側的山牆：雨淋板一路做到屋脊底下。朝西（右邊）的那一面曬得到夕陽，有煙囪與電表。
  const rise = (y: number): number => Math.max(0, (y - plate) / TALL_ROOF.pitch);
  const gable = (side: YardParts, holes: readonly Opening[]): void => {
    side.trim.push(siding([BASE, plate + (depth / 2) * TALL_ROOF.pitch - 0.1], (y) => [rise(y), depth - rise(y)], SIDING, holes, detail, rng, []));
    louver(side, depth / 2, 20.6, 0.08, 1.9, 2.2, WHITE.color, detail);
    band(side, 0, depth);
    corner(side, 0.2, plate);
    corner(side, depth - 0.2, plate);
  };
  mount(parts, Math.PI / 2, x1, near, (side) => {
    const [front, stairs, low]: [Opening, Opening, Opening] = [[1.9, 5.6, upper + 3, upperHead], [17.4, 20, upper + 1.2, upperHead], [18, 21.6, floor + 3.4, head]];
    gable(side, [front, stairs, low]);
    houseWindow(side, front, 2, { look: 'blinds', light: undefined }, WHITE, detail, rng);
    houseWindow(side, stairs, 1, { look: 'shade', light: lit([1.2, 0.9, 0.5]) }, WHITE, detail, rng);
    houseWindow(side, low, 2, { look: 'curtains', light: undefined }, WHITE, detail, rng);
    chase(side, 7.2, 11.8, 27, detail, rng);
    electricalBox(side, 24.4, 3.6, 0.08, 8.6);
  });
  mount(parts, -Math.PI / 2, x0, far, (side) => {
    const window: Opening = [18, 22, upper + 3, upperHead];
    gable(side, [window]);
    houseWindow(side, window, detail === 'low' ? 1 : 2, { look: 'curtains', light: undefined }, WHITE, detail, rng);
  });
  parts.trim.push(only(block(x0, x1, BASE, plate, far, near, SIDING), 'back'));

  gableRoof(parts, TALL_ROOF, detail, 'low', rng);
  bargeBoards(parts, TALL_ROOF, TALL_ROOF.x0);
  bargeBoards(parts, TALL_ROOF, TALL_ROOF.x1);
  gutter(parts, TALL_ROOF.x0, TALL_ROOF.x1, 17.93, -12.27, WHITE.color);
  ventPipe(parts, -22.8, heightAt(TALL_ROOF, -18.5), -18.5, 1.2, false, detail);
  ventPipe(parts, -30, heightAt(TALL_ROOF, -21), -21, 1.4, true, detail);
  for (const x of [-12, -20.5, -29, -37.5]) {
    lowVent(parts, x, heightAt(TALL_ROOF, -25), -25, TALL_ROOF.pitch, 0x55514d);
  }
}

/** 陽台（牆面在 z = 0）：兩根柱子、樑、底下看得到的格柵、木地板、白欄杆，椅子與晾著的浴巾。 */
function balcony(side: YardParts, [x0, x1]: readonly [number, number], y: number, detail: VehicleDetail, rng: Rng): void {
  const out = 5.4;
  const { color } = WHITE;
  const [deck, rail] = [y - 0.02, y + 3.45];
  side.stone.push(only(block(x0 - 0.6, x1 + 0.6, BASE, 0.06, 0, out + 1.4, 0x9d978b), 'front', 'left', 'right', 'up'));
  const part = (left: number, right: number, low: number, high: number, back: number, front: number, ...faces: BoxFace[]): void => {
    side.trim.push(only(block(left, right, low, high, back, front, color), ...faces));
  };
  for (let z = 0.1; z < out - 0.05; z += detail === 'low' ? 1.325 : 0.482) {
    side.wood.push(timber([x0 + 0.05, x1 - 0.05], [deck - 0.1, deck], [z, z + (detail === 'low' ? 1.3 : 0.46)], 0x8b7a66, rng, 'up', 'down'));
  }
  part(x0, x1, deck - 0.95, deck - 0.02, out - 0.13, out, 'front', 'down', 'back', 'left', 'right');
  part(x0, x0 + 0.13, deck - 0.95, deck - 0.02, 0, out, 'left', 'right', 'down');
  part(x1 - 0.13, x1, deck - 0.95, deck - 0.02, 0, out, 'left', 'right', 'down');
  for (let x = x0 + 1.33; detail === 'high' && x < x1 - 0.5; x += 1.33) {
    side.wood.push(timber([x - 0.065, x + 0.065], [deck - 0.88, deck - 0.1], [0, out - 0.13], 0x93836f, rng, 'left', 'right', 'down'));
  }
  part(x0 + 0.2, x1 - 0.2, deck - 1.75, deck - 0.95, out - 1.05, out - 0.65, 'front', 'back', 'down');
  for (const x of [x0 + 0.5, x1 - 0.5]) {
    part(x - 0.23, x + 0.23, BASE, deck - 1.75, out - 1.08, out - 0.62, 'front', 'back', 'left', 'right');
  }
  // 欄杆：柱子、上下橫木、一根一根的立柱。
  for (const [x, z] of [[x0 + 0.15, out - 0.15], [x1 - 0.15, out - 0.15], [(x0 + x1) / 2, out - 0.15], [x0 + 0.15, 0.2], [x1 - 0.15, 0.2]] as const) {
    part(x - 0.15, x + 0.15, deck, rail + 0.12, z - 0.15, z + 0.15, 'front', 'back', 'left', 'right', 'up');
  }
  for (const [low, high] of [[rail - 0.12, rail], [deck + 0.25, deck + 0.4]] as const) {
    part(x0, x1, low, high, out - 0.24, out - 0.06, 'front', 'back', 'up', 'down');
    part(x0 + 0.06, x0 + 0.24, low, high, 0, out, 'left', 'right', 'up', 'down');
    part(x1 - 0.24, x1 - 0.06, low, high, 0, out, 'left', 'right', 'up', 'down');
  }
  const gap = detail === 'low' ? 0.9 : 0.42;
  for (let x = x0 + 0.5; x < x1 - 0.35; x += gap) {
    part(x - 0.055, x + 0.055, deck + 0.4, rail - 0.12, out - 0.2, out - 0.1, 'front', ...(detail === 'low' ? [] : ['left', 'right'] as const));
  }
  for (let z = 0.6; z < out - 0.4; z += gap) {
    part(x0 + 0.1, x0 + 0.2, deck + 0.4, rail - 0.12, z - 0.055, z + 0.055, 'left', 'front');
    part(x1 - 0.2, x1 - 0.1, deck + 0.4, rail - 0.12, z - 0.055, z + 0.055, 'right', 'front');
  }
  // 搭在欄杆上晾的浴巾：褪色的珊瑚紅，兩頭各一道淺色的條紋。
  for (const [low, high, paint] of [[-1.75, 0.03, 0xb9705a], [-1.55, -1.38, 0xe0d3b8], [-1.25, -1.17, 0xe0d3b8]] as const) {
    const proud = paint === 0xb9705a ? 0 : 0.02;
    side.matte.push(only(block(x0 + 1.4, x0 + 3.5, rail + low, rail + high, out - 0.27 - proud, out - 0.03 + proud, paint), 'front', 'up', 'back', 'left', 'right'));
  }
}

/** 外凸的煙囪（牆面在 z = 0）：木框架包雨淋板，四角白邊，頂上一圈鐵皮帽與擋火星的網罩。 */
function chase(side: YardParts, x0: number, x1: number, top: number, detail: VehicleDetail, rng: Rng): void {
  const out = 1.9;
  const panelled = (turn: number, x: number, z: number, length: number): void => {
    mount(side, turn, x, z, (wallSide) => {
      wallSide.trim.push(
        siding([BASE, top], () => [0, length], SIDING, [], detail, rng, []),
        only(block(0, 0.3, BASE, top, 0, 0.1, WHITE.color), 'front', 'right'),
        only(block(length - 0.3, length, BASE, top, 0, 0.1, WHITE.color), 'front', 'left'),
      );
    });
  };
  panelled(0, x0, out, x1 - x0);
  panelled(-Math.PI / 2, x0, 0, out);
  panelled(Math.PI / 2, x1, out, out);
  side.trim.push(only(block(x0, x1, 19, top, 0, 0.1, SIDING), 'back'));
  side.metal.push(
    block(x0 - 0.16, x1 + 0.16, top, top + 0.18, -0.16, out + 0.16, 0x6f6e69),
    tube(0.5, 0.5, 0.7, (x0 + x1) / 2, top + 0.18, out / 2, 0x5b5a56, detail === 'low' ? 6 : 12),
    tube(0.12, 0.8, 0.22, (x0 + x1) / 2, top + 0.92, out / 2, 0x6f6e69, detail === 'low' ? 6 : 12),
  );
}

/** 兩棟房子的牆（從停車場看）：左右兩邊、靠籬笆與遠的那一面、高度；擋鏡頭用。 */
export const HOUSE_WALLS = [
  { x0: RANCH.x0, x1: RANCH.x1, near: RANCH.near, far: RANCH.far, top: 11 },
  { x0: RANCH.wingX, x1: RANCH.x1, near: RANCH.wingNear, far: RANCH.near, top: 10 },
  { x0: TALL.x0, x1: TALL.x1, near: TALL.near, far: TALL.far, top: 20 },
] as const;

export function houses(parts: YardParts, options: BuildingOptions): void {
  ranch(parts, options);
  twoStorey(parts, options);
}
