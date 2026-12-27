// 3-2 磚造車庫共用的：舊磚牆的材質與牆面、磚拱、切面的暗色蓋子、把東西擺到牆上。單位是英尺，y = 0 是地面，北 = −Z。
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST, place, type AlleyParts } from './alleyKit';
import { createWoodMaterial } from './backyardHouses';
import { block, lerp, only, polygons, shade, type BoxFace } from './partShapes';
import { glowing, type Rgb } from './interiorKit';
import { disc, panel, type BuildingBlock } from './storefrontKit';

export const BRICK = 0x9a6857;
/** 老花旗松：一百年的灰塵與煤煙，偏灰的深褐色。 */
export const WOOD = 0x5f4a38;
/** 切開的牆頂與柱頂：從上面看是一片暗的。 */
export const CUT_FACE = 0x1f1d1c;
export const BLACK_IRON = 0x23282a;
export const STONE = 0xb9b0a0;
export const SIDES: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

export const at = ({ x0, x1, back, front, base = 0, top }: BuildingBlock, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
  only(block(x0, x1, base, top, back, front, color), ...faces);
/** 朝 +Z 的圓片（套件的 disc 朝上）。 */
export const roundel = (radius: number, x: number, y: number, z: number, color: number, sides: number): BufferGeometry => disc(radius, 0, 0, 0, color, sides).rotateX(Math.PI / 2).translate(x, y, z);

// ── 磚的材質 ─────────────────────────────────────────────────────────────

/** 漆（貼圖座標 y 的整數部分）：白漆、招牌的深色底與字、換過的新磚；小數部分是多髒。 */
export const WHITEWASH = 0;
export const SIGN_GROUND = 1;
export const SIGN_LETTERS = 2;
export const REPAIRED = 3;

const OLD_BRICK = /* glsl */ `
{
  // 貼圖 1.28 m 就重複一次：照整面牆上的第幾塊磚再換一次深淺，才看不出重複。
  vec2 wallAt = abs( sN.x ) > 0.5 ? sP.zy : ( abs( sN.y ) > 0.5 ? sP.xz : sP.xy );
  vec2 course = wallAt * uSurfParams.x * vec2( 6.0, 20.0 );
  vec2 pixel = fwidth( course );
  float seen = 1.0 - smoothstep( 0.25, 0.9, max( pixel.x, pixel.y ) );
  float row = floor( course.y );
  float along = course.x + 0.5 * mod( row, 2.0 );
  // 老房子的砌法：每六皮有一排丁磚（磚頭朝外），一塊順磚的長度裡是兩塊。
  float headers = step( mod( row, 6.0 ), 0.5 );
  float joint = headers * seen * ( 1.0 - smoothstep( 0.022, 0.03 + pixel.x, abs( fract( along ) - 0.5 ) ) );
  float grout = max( sC.a, joint );
  sO.r = min( sO.r, 1.0 - 0.38 * joint );
  vec2 id = vec2( floor( along * ( 1.0 + headers ) ), row );
  float pick = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float burnt = step( 0.91, pick );
  vec3 hue = mix( vec3( 1.07, 0.97, 0.9 ), vec3( 0.93, 1.02, 1.08 ), fract( pick * 7.3 ) );
  vec3 clay = diffuseColor.rgb * mix( 1.0, sO.a * 2.0, 0.55 ) * mix( vec3( 1.0 ), hue * mix( 0.84 + 0.36 * pick, 0.6, burnt ), seen );
  vec3 lime = sC.rgb * uSurfOverTint * ( 1.0 - 0.34 * joint );
  float kind = floor( vCoat.y + 0.001 );
  float grime = vCoat.y - kind;
  // 磨損：大片的、巴掌大的、指甲大的三層，加上每一塊磚自己的運氣（漆是一塊磚一塊磚剝的）。
  float fine = texture2D( uSurfOverlayMap, wallAt.yx * 3.7 + 0.3 ).r;
  float wear = 0.62 * texture2D( uSurfOverlayMap, wallAt * 0.23 + 0.11 ).r + 0.34 * texture2D( uSurfOverlayMap, wallAt * 1.31 ).r + 0.16 * fine + 0.46 * mix( 0.5, pick, seen );
  float fresh = kind > 2.5 ? mix( vCoat.x, step( 0.5, vCoat.x + 0.6 * ( pick - 0.5 ) ), seen ) : 0.0;
  sBase = mix( clay * mix( vec3( 1.0 ), vec3( 1.22, 1.16, 1.1 ), fresh ), lime * ( 1.0 + 0.55 * fresh ), grout );
  if ( kind < 0.5 && vCoat.x > 0.0 ) {
    // 白漆蓋住磚的深淺，也填平了灰縫；剝落的地方露出原來的磚。
    float coat = smoothstep( 0.0, 0.045, vCoat.x - 0.66 * wear + 0.1 * ( sO.a - 0.5 ) - 0.05 * grout ) * smoothstep( -0.35, 0.8, vCoat.x );
    // 一百年下來：一大片一大片發黃，加上從上往下流的水痕。
    float aged = 0.6 * texture2D( uSurfOverlayMap, wallAt * vec2( 0.31, 0.37 ) + 0.63 ).r + 0.7 * texture2D( uSurfOverlayMap, wallAt * vec2( 1.9, 0.13 ) + 0.47 ).r;
    vec3 paint = vec3( 0.6, 0.57, 0.5 ) * mix( vec3( 1.06 ), vec3( 0.66, 0.6, 0.48 ), smoothstep( 0.3, 1.05, aged ) );
    sBase = mix( sBase, paint * ( 0.86 + 0.28 * sO.a ) * ( 1.0 - 0.26 * grout ), coat );
    sO.r = mix( sO.r, 1.0, 0.6 * coat );
  } else if ( kind > 0.5 && kind < 2.5 ) {
    // 牆上的老招牌：漆薄得透出磚色與灰縫，有的地方整塊不見了。
    float coat = 0.82 * smoothstep( -0.16, 0.34, vCoat.x - 0.62 * wear + 0.2 * ( sO.a - 0.5 ) - 0.16 * grout );
    vec3 paint = kind < 1.5 ? vec3( 0.075, 0.092, 0.09 ) : vec3( 0.58, 0.55, 0.47 );
    sBase = mix( sBase, paint * ( 0.8 + 0.4 * sO.a ), coat );
  }
  sBase *= mix( vec3( 1.0 ), vec3( 0.3, 0.27, 0.235 ), min( 1.0, grime * ( 0.5 + 0.9 * wear ) ) );
}
float sRough = roughnessFactor`;

/** 舊磚牆。貼圖座標是漆：x = 還剩多少（0–1），y = 哪一種漆＋多髒。 */
export function createOldBrick(): MeshStandardMaterial {
  const material = createScenerySurface('brick', { color: 0xffffff, overlayTint: 0.82, overlays: { dirt: 0.35, streaks: 0.4 }, parameters: { vertexColors: true, shadowSide: DoubleSide } });
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  const declared = '#include <common>\nvarying vec2 vCoat;';
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    const vertex = replaceOnce(shader.vertexShader, '#include <common>', declared);
    shader.vertexShader = replaceOnce(vertex, '#include <fog_vertex>', '#include <fog_vertex>\nvCoat = uv;');
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, '#include <common>', declared), 'float sRough = roughnessFactor', OLD_BRICK);
  };
  material.customProgramCacheKey = () => `garageBrick:${key.call(material)}`;
  return material;
}

/** 套件的磚換成舊磚。 */
export function withOldBrick(building: Group): Group {
  const walls = building.getObjectByName(`${building.name}:brick`) as Mesh | undefined;
  if (walls !== undefined) {
    walls.material = createOldBrick();
  }
  return building;
}

/** 舊木料：院子的木頭是漆過的，剝落的地方露出淺色的木頭；這裡沒有漆，露出來的跟旁邊一樣深。 */
export function createTimber(): MeshStandardMaterial {
  const material = createWoodMaterial();
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.uSurfOverTint = { value: 0.34 };
  };
  return material;
}

/** 整塊塗成同一種漆；磚的零件都要經過這裡，不然盒子原來的貼圖座標會被當成漆。 */
export function coated(geometry: BufferGeometry, amount = 0, grime = 0): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, amount, grime);
  }
  return geometry;
}

// ── 牆面 ─────────────────────────────────────────────────────────────────

/** 一面牆：x 或 z 是定值，side 是朝哪一邊。牆上的位置是 u（世界的另一個水平座標）、y、離牆面多遠。 */
export interface Frame {
  readonly plane: 'x' | 'z';
  readonly at: number;
  readonly side: 1 | -1;
  /** 磚的顏色；沒寫就是一般的 BRICK。 */
  readonly clay?: number;
}

/** 牆上的一點（u、y、離牆面多遠）在世界裡的位置。 */
export const onWall = ({ plane, at: level, side }: Frame, u: number, y: number, out = 0): Vector3 =>
  plane === 'x' ? new Vector3(level + side * out, y, u) : new Vector3(u, y, level + side * out);

/** 站在牆前面看，u 是不是往左邊變大。 */
const mirrored = ({ plane, side }: Frame): boolean => (plane === 'z') !== side > 0;

export type WallPoint = readonly [u: number, y: number, out?: number];

/** 貼在牆上的幾片：每一片照 u 往右、y 往上看是逆時針。 */
export function wallFaces(frame: Frame, faces: readonly (readonly WallPoint[])[], color: number | readonly number[]): BufferGeometry {
  return polygons(
    faces.map((face) => {
      const points = face.map(([u, y, out = 0]) => onWall(frame, u, y, out));
      return mirrored(frame) ? points.reverse() : points;
    }),
    color,
  );
}

/** 朝 +Z 做好的東西（牆面在 z = 0）掛到牆上；鏡射的牆（朝東、朝北）本地的 x 往 −u。 */
export function hang(parts: AlleyParts, frame: Frame, u: number, build: (side: AlleyParts) => void): void {
  const turn = frame.plane === 'x' ? (frame.side > 0 ? EAST : WEST) : frame.side > 0 ? 0 : Math.PI;
  place(parts, turn, frame.plane === 'x' ? frame.at : u, frame.plane === 'x' ? u : frame.at, build);
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
export const ramp = (low: number, high: number, value: number): number => smooth(Math.min(1, Math.max(0, (value - low) / (high - low))));
const spot = (u: number, y: number): number => {
  const wave = Math.sin(u * 127.1 + y * 311.7) * 43758.5453;
  return wave - Math.floor(wave);
};
/** 平滑的亂數（0–1），每 1 一個值。 */
export function mottle(u: number, y: number): number {
  const [column, row] = [Math.floor(u), Math.floor(y)];
  const [s, t] = [smooth(u - column), smooth(y - row)];
  return lerp(lerp(spot(column, row), spot(column + 1, row), s), lerp(spot(column, row + 1), spot(column + 1, row + 1), s), t);
}

/** 牆面一點的樣子：磚的明暗、還剩多少漆、哪一種漆＋多髒。第二個點是那一格的中心：決定整格屬於哪一塊。 */
export type Look = (u: number, y: number, cell: readonly [u: number, y: number]) => readonly [tone: number, coat: number, grime: number];

/** 一塊長方形（u0、u1、y0、y1）。 */
export type Patch = readonly [number, number, number, number];
const within = ([u0, u1, y0, y1]: Patch, [u, y]: readonly [number, number]): boolean => u > u0 && u < u1 && y > y0 && y < y1;

/** 分成大約 step 寬的幾段，cuts 一定有線。 */
export function lines(from: number, to: number, step: number, cuts: readonly number[]): number[] {
  const fixed = [...new Set([from, ...cuts.filter((cut) => cut > from + 0.01 && cut < to - 0.01), to])].sort((a, b) => a - b);
  return fixed.flatMap((start, index) => {
    const end = fixed[index + 1];
    const count = end === undefined ? 1 : Math.ceil((end - start) / step);
    return Array.from({ length: count }, (_, part) => start + (((end ?? start) - start) * part) / count);
  });
}

/** 一面磚牆：切成格子，每一格自己的四個角照位置上色。 */
export function brickFace(
  frame: Frame,
  [u0, u1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  look: Look,
  detail: VehicleDetail,
  { cuts = [[], []], holes = [] }: { readonly cuts?: readonly [u: readonly number[], y: readonly number[]]; readonly holes?: readonly Patch[] } = {},
): BufferGeometry {
  const [wide, high] = detail === 'low' ? [7, 3.5] : [3.2, 1.9];
  const columns = lines(u0, u1, wide, [...cuts[0], ...holes.flatMap(([from, to]) => [from, to])]);
  const rows = lines(y0, y1, high, [...cuts[1], ...holes.flatMap(([, , from, to]) => [from, to])]);
  const faces: WallPoint[][] = [];
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let column = 0; column + 1 < columns.length; column += 1) {
      const [left = 0, right = 0, low = 0, top = 0] = [columns[column], columns[column + 1], rows[row], rows[row + 1]];
      if (!holes.some((hole) => within(hole, [(left + right) / 2, (low + top) / 2]))) {
        faces.push([[left, low], [right, low], [right, top], [left, top]]);
      }
    }
  }
  return looked(frame, faces, look);
}

/** 牆面上任意形狀的幾片，照 look 上色。 */
export function looked(frame: Frame, faces: readonly (readonly WallPoint[])[], look: Look): BufferGeometry {
  const geometry = wallFaces(frame, faces, BRICK);
  const [colors, uv] = [geometry.getAttribute('color'), geometry.getAttribute('uv') as BufferAttribute];
  const clay = new Color(frame.clay ?? BRICK);
  let vertex = 0;
  for (const face of faces) {
    const middle = [face.reduce((sum, [u]) => sum + u, 0) / face.length, face.reduce((sum, [, y]) => sum + y, 0) / face.length] as const;
    for (const [u, y] of mirrored(frame) ? [...face].reverse() : face) {
      const [tone, coat, grime] = look(u, y, middle);
      colors.setXYZ(vertex, clay.r * tone, clay.g * tone, clay.b * tone);
      uv.setXY(vertex, coat, grime);
      vertex += 1;
    }
  }
  return geometry;
}

/** 老磚牆的明暗：一大片一大片不一樣，越靠近天花板煤煙越重。 */
export const oldTone = (u: number, y: number): number => (0.8 + 0.24 * mottle(u / 8.3 + 3.1, y / 4.6) + 0.16 * mottle(u / 2.9, y / 2.2 + 7.7)) * (1 - 0.5 * ramp(13.5, 19.5, y));

/** 下面 DADO 高漆成白色的牆：地面的水氣往上滲，漆從牆腳先掉；上緣是刷子刷的，高高低低。 */
export const DADO = 4;
const DADO_EDGE = DADO + 0.14;
export const dadoRows = (detail: VehicleDetail): readonly number[] => (detail === 'low' ? [0.9, 2.5, DADO - 0.14, DADO_EDGE] : [0.3, 0.95, 1.5, 2.5, 3.4, DADO - 0.14, DADO_EDGE]);
export const dado: Look = (u, y) => {
  if (y > DADO_EDGE - 0.01) {
    return [oldTone(u, y), 0, 0];
  }
  const worn = 0.3 * mottle(u / 3.7 + 11.2, y / 1.4) + 0.2 * mottle(u / 13.1, 5.5);
  const bumper = 0.2 * ramp(0.9, 1.6, y) * (1 - ramp(2.4, 3.1, y));
  const coat = 1.04 - worn - bumper - 0.36 * (1 - ramp(0, 0.9, y));
  return [oldTone(u, y), coat, 0.1 + 0.7 * (1 - ramp(0, 0.8, y)) + 0.2 * mottle(u / 2.3, y / 1.7 + 4) + 0.12 * bumper];
};

/** 換過磚、重新勾過縫的地方：[中心 u、中心 y、一半寬]；邊緣一塊一塊跟著磚走，遠處的簡化版不畫。 */
export type Spot = readonly [u: number, y: number, half: number];
/** 補丁都是一半 1.4 ft 高；中心的 y 每 0.7 ft 挑一個，切面的橫線才能共用。 */
const SPOT_ROWS = [-1.4, -0.7, 0, 0.7, 1.4] as const;
export function repaired(all: readonly Spot[], base: Look, detail: VehicleDetail): { readonly look: Look; readonly cuts: readonly [readonly number[], readonly number[]] } {
  const spots = detail === 'low' ? [] : all;
  return {
    look: (u, y, cell) => {
      const hit = spots.find(([cu, cy, half]) => within([cu - half, cu + half, cy - 1.4, cy + 1.4], cell));
      if (hit === undefined) {
        return base(u, y, cell);
      }
      const [cu, cy, half] = hit;
      return [oldTone(u, y) * 1.04, Math.min(1, 2.1 * (1 - Math.max(Math.abs(u - cu) / half, Math.abs(y - cy) / 1.4))), REPAIRED];
    },
    cuts: [
      spots.flatMap(([u, , half]) => [-1, -0.5, 0, 0.5, 1].map((part) => u + part * half)),
      [...new Set(spots.flatMap(([, y]) => SPOT_ROWS.map((row) => Math.round((y + row) * 100) / 100)))],
    ],
  };
}

// ── 毛玻璃 ───────────────────────────────────────────────────────────────

/** 一片透光的毛玻璃（朝 +Z，在 z = 0）：貼著鋼條的一圈積灰，中間最亮。 */
export function frosted(x0: number, x1: number, y0: number, y1: number, light: Rgb, low: boolean): BufferGeometry {
  if (low) {
    return glowing(panel(x0, x1, y0, y1, 0, 0xffffff), light);
  }
  const rim = 0.2 * Math.min(x1 - x0, y1 - y0);
  const corners = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([s, t]) => ({
    outer: new Vector3(s === 0 ? x0 : x1, t === 0 ? y0 : y1, 0),
    inner: new Vector3(s === 0 ? x0 + rim : x1 - rim, t === 0 ? y0 + rim : y1 - rim, 0),
  }));
  const around = corners.map((corner, index) => {
    const next = corners[(index + 1) % 4] ?? corner;
    return [corner.outer, next.outer, next.inner, corner.inner];
  });
  const glass = glowing(polygons([corners.map(({ inner }) => inner), ...around], 0xffffff), light);
  const colors = glass.getAttribute('color');
  for (let index = 4; index < colors.count; index += 1) {
    if (index % 4 < 2) {
      colors.setXYZ(index, light[0] * 0.66, light[1] * 0.66, light[2] * 0.63);
    }
  }
  return glass;
}

// ── 磚拱 ─────────────────────────────────────────────────────────────────

export interface Arch {
  readonly x0: number;
  readonly x1: number;
  /** 起拱的高度與拱頂。 */
  readonly spring: number;
  readonly crown: number;
}

/** 弧拱的底緣：從左到右 count 段。over 是往外推多遠（拱磚的外緣）。 */
export function archLine({ x0, x1, spring, crown }: Arch, count: number, over = 0): [number, number][] {
  const [half, rise] = [(x1 - x0) / 2, crown - spring];
  const radius = (half * half + rise * rise) / (2 * rise);
  const reach = Math.asin(half / radius);
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = -reach + (2 * reach * index) / count;
    return [(x0 + x1) / 2 + (radius + over) * Math.sin(angle), crown - radius + (radius + over) * Math.cos(angle)];
  });
}

/** 拱的底緣到 top 之間的牆面（牆上留的洞是方的）。 */
export const spandrel = (arch: Arch, top: number, count: number): WallPoint[][] => {
  const line = archLine(arch, count);
  return line.slice(0, -1).map(([u, y], index) => {
    const [next, nextY] = line[index + 1] ?? [u, y];
    return [[u, y], [next, nextY], [next, top], [u, top]];
  });
};

/** 洞的側面與拱的底面，往牆裡 depth 深；rows 是側面從下到上分幾段。照 look 上色，暗一截。 */
export function reveal(frame: Frame, arch: Arch, rows: readonly number[], depth: number, look: Look, steps: number): BufferGeometry {
  const { x0, x1 } = arch;
  const back = (u: number, y: number): WallPoint => [u, y, -depth];
  const line = archLine(arch, steps);
  return looked(
    frame,
    [
      ...rows.slice(0, -1).flatMap((low, index): WallPoint[][] => {
        const high = rows[index + 1] ?? low;
        return [
          [[x0, low], back(x0, low), back(x0, high), [x0, high]],
          [back(x1, low), [x1, low], [x1, high], back(x1, high)],
        ];
      }),
      ...line.slice(0, -1).map(([u, y], index): WallPoint[] => {
        const [next, nextY] = line[index + 1] ?? [u, y];
        return [back(u, y), back(next, nextY), [next, nextY], [u, y]];
      }),
    ],
    (u, y, cell) => {
      const [tone, coat, grime] = look(u, y, cell);
      return [0.72 * tone, coat, grime];
    },
  );
}

/** 一圈立砌的拱磚，凸出牆面 0.04 ft，磚與磚之間看到底下的一圈灰泥；簡化版的窗（寬、離得遠）磚畫得寬，不留縫。 */
export function archBricks(frame: Frame, arch: Arch, high: number, rng: () => number, detail: VehicleDetail): BufferGeometry {
  const plain = detail === 'low' && arch.x1 - arch.x0 > 7;
  const count = Math.round(((arch.x1 - arch.x0) * 1.04) / (plain ? 0.55 : 0.3));
  // 沿著拱從第 a 點到第 b 點的一塊（一塊磚有 8 點）；inset 是上下各縮進多少。
  const piece = (a: number, b: number, inset: number, out: number): WallPoint[] => {
    const [inner, outer] = [archLine(arch, count * 8, inset), archLine(arch, count * 8, high - inset)];
    const point = (line: readonly [number, number][], t: number): WallPoint => {
      const [[u, y], [nextU, nextY]] = [line[Math.floor(t)] ?? ([0, 0] as const), line[Math.ceil(t)] ?? ([0, 0] as const)];
      return [lerp(u, nextU, t % 1), lerp(y, nextY, t % 1), out];
    };
    return [point(inner, a), point(inner, b), point(outer, b), point(outer, a)];
  };
  const mortar = plain ? [] : Array.from({ length: Math.ceil(count / 2) }, (_, index) => piece(index * 16, Math.min(count, index * 2 + 2) * 8, 0.015, 0.02));
  const gap = plain ? 0 : 0.6;
  const bricks = Array.from({ length: count }, (_, index) => piece(index * 8 + gap, index * 8 + 8 - gap, 0, 0.04));
  return wallFaces(frame, [...mortar, ...bricks], [...mortar.map(() => 0x857a6d), ...bricks.map(() => shade(frame.clay ?? BRICK, rng() < 0.12 ? 0.55 : 0.72 + 0.3 * rng()))]);
}
