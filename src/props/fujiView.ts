// 5-1 的遠景：店的屋頂後面是富士山，四周是淡藍色的山稜，中間一圈平原（田、樹林、農家）。
// 光、雪與空氣都畫在同一張貼圖裡（fujiRelief.ts、fujiPaint.ts、fujiPlain.ts），網格只切出稜線與樹梢；一個網格、一個材質。
// 單位是英尺，座標與關卡相同（北是 −Z）；交出去之前換成公尺。
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { BRIGHTEST, createStrip, extendUp, LOW_AIR, paintMist, paintMountain, paintRange, smoothFlanks, type Range, type Strip } from './fujiPaint';
import { CENTER, paintFields, paintWoods, PLAIN, plainHaze, plainHeight, plantBelts, roadHalf, roadMiddle, scatterHouses, WOODS, type Belt, type FarHouse } from './fujiPlain';
import { createRelief } from './fujiRelief';
import type { BuildingOptions } from './storefrontKit';

/** 遠景是一圈直立的布幕；半徑離鏡頭的遠裁切面（1500 ft）還有一點空間。 */
const RADIUS = 1290;
const EYE_FT = 8;

/** 山稜，由遠到近。西邊最遠的是還有雪的南阿爾卑斯，前面是天子山地；南邊是海對岸的伊豆；東邊是愛鷹山。 */
const FAR_RANGES: readonly Range[] = [
  { from: -108, to: -38, far: 46_000, deep: 9000, high: 3250, fold: 2600, seed: 0x21, snow: 1500 },
  { from: 88, to: 212, far: 40_000, deep: 9000, high: 1250, fold: 1900, seed: 0x31 },
];
const NEAR_RANGES: readonly Range[] = [
  { from: -132, to: -27, far: 14_500, deep: 4600, high: 760, fold: 720, seed: 0x41 },
  { from: 29, to: 128, far: 13_500, deep: 5000, high: 1110, fold: 700, seed: 0x54 },
  { from: 134, to: 238, far: 9800, deep: 3000, high: 280, fold: 480, seed: 0x61 },
];

/** 貼圖由下往上分成四段：北邊（富士山，最細）、其餘三面、平原、樹林；中間空幾列，縮小時不會滲過去。最上面幾列留白，給只有頂點顏色的農家。 */
const SHEET = {
  high: { columns: 3072, north: 376, rest: 152, fields: 152, woods: 72, angles: 1440, rings: 512, folds: 64 },
  low: { columns: 1536, north: 188, rest: 76, fields: 56, woods: 40, angles: 720, rings: 288, folds: 32 },
} as const;
const GAP = 8;
/** 北邊那一段到左右幾度：再出去，富士山的裙擺已經躲在前面的山稜後面。 */
const NORTH_DEG = 44;

interface Sheet {
  readonly texture: DataTexture;
  readonly strips: readonly { readonly strip: Strip; readonly row: number }[];
  readonly fields: number;
  readonly woods: number;
  readonly crown: Float32Array;
  readonly rows: number;
}

/** 亮度 → 8 位元 sRGB；先開根號再查表，暗的地方才夠細。 */
const ENCODED = Float32Array.from({ length: 4097 }, (_, index) => {
  const value = (index / 4096) ** 2;
  return 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
});

function paintSheet(detail: VehicleDetail): Sheet {
  const { columns, north, rest, fields, woods, angles, rings, folds } = SHEET[detail];
  const strips = [createStrip(-NORTH_DEG, NORTH_DEG, -0.012, 0.2, columns, north), createStrip(NORTH_DEG, 360 - NORTH_DEG, -0.012, 0.085, columns, rest)] as const;
  const relief = createRelief(angles, rings);
  for (const strip of strips) {
    FAR_RANGES.forEach((range) => paintRange(strip, range, folds));
  }
  paintMountain(strips[0], relief);
  for (const strip of strips) {
    NEAR_RANGES.forEach((range) => paintRange(strip, range, folds));
    extendUp(strip);
  }
  smoothFlanks(strips[0]);
  paintMist(strips[0], 0.034, 0.0055, 0.55, 0x91);

  const forest = paintWoods(columns, woods);
  const pages = [strips[0].color, strips[1].color, paintFields(columns, fields), forest.color];
  const heights = [north, rest, fields, woods];
  const starts = heights.map((_, index) => heights.slice(0, index).reduce((sum, rows) => sum + rows + GAP, 0));
  const rows = (starts[3] ?? 0) + woods + GAP;
  const data = new Uint8Array(4 * columns * rows).fill(255);
  const rng = createRng(0xd17);
  // 霾很平滑，8 位元會看得出一階一階：撒一點點雜點。
  const dither = Float32Array.from({ length: 4099 }, () => rng());
  pages.forEach((color, page) => {
    const [first, high] = [starts[page] ?? 0, heights[page] ?? 1];
    for (let row = first - (page === 0 ? 0 : GAP / 2); row < Math.min(rows, first + high + GAP / 2); row += 1) {
      const from = Math.min(high - 1, Math.max(0, row - first)) * columns;
      for (let column = 0; column < columns; column += 1) {
        for (let channel = 0; channel < 3; channel += 1) {
          const at = 4 * (row * columns + column) + channel;
          const bright = Math.min(1, Math.max(0, (color[3 * (from + column) + channel] ?? 0) / BRIGHTEST));
          data[at] = Math.floor((ENCODED[Math.floor(4096 * Math.sqrt(bright))] ?? 0) + (dither[at % 4099] ?? 0));
        }
      }
    }
  });
  const texture = new DataTexture(data, columns, rows, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return { texture, strips: strips.map((strip, index) => ({ strip, row: starts[index] ?? 0 })), fields: starts[2] ?? 0, woods: starts[3] ?? 0, crown: forest.crown, rows };
}

/** 畫一次要幾百毫秒：每種細節只畫一次。 */
const sheets = new Map<VehicleDetail, Sheet>();

/** 一片網格：頂點的位置、貼圖座標、顏色與蒙上多少霾。 */
class Pieces {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly hazes: number[] = [];
  private readonly indices: number[] = [];

  point(x: number, y: number, z: number, u: number, v: number, normal: readonly [number, number, number], haze = 0, tint: readonly [number, number, number] = [1, 1, 1]): number {
    this.positions.push(x, y, z);
    this.uvs.push(u, v);
    this.normals.push(...normal);
    this.colors.push(...tint);
    this.hazes.push(haze);
    return this.hazes.length - 1;
  }

  /** 四個點，逆時針是正面。 */
  quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, a, c, d);
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const set = (name: string, values: readonly number[], size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    };
    set('position', this.positions, 3);
    set('normal', this.normals, 3);
    set('uv', this.uvs, 2);
    set('color', this.colors, 3);
    set('haze', this.hazes, 1);
    return geometry.setIndex(this.indices);
  }
}

/** 遠景的布幕：一欄一片，上緣是稜線。 */
function curtain(pieces: Pieces, { strips, rows }: Sheet, detail: VehicleDetail): void {
  const steps = detail === 'high' ? [768, 640] : [288, 224];
  strips.forEach(({ strip, row }, index) => {
    const { from, to, low, high, columns, skyline } = strip;
    const count = steps[index] ?? 1;
    let before: readonly [number, number] | undefined;
    for (let at = 0; at <= count; at += 1) {
      const t = at / count;
      const way = from + (to - from) * t;
      const spot = Math.min(columns - 1, Math.max(0, t * columns - 0.5));
      const [left, right] = [skyline[Math.floor(spot)] ?? low, skyline[Math.ceil(spot)] ?? low];
      // 沒有山的方向，布幕只到地平線上面一點點。
      const top = Math.max(0.0015, left + (right - left) * (spot % 1));
      const [sin, cos] = [Math.sin(way), Math.cos(way)];
      const u = Math.min(1 - 0.5 / columns, Math.max(0.5 / columns, t));
      const point = (rise: number): number =>
        pieces.point(CENTER.x + RADIUS * sin, EYE_FT + RADIUS * rise, CENTER.z - RADIUS * cos, u, (row + (strip.rows * (rise - low)) / (high - low)) / rows, [-sin, 0, cos]);
      const now = [point(low), point(top)] as const;
      if (before !== undefined) {
        pieces.quad(before[0], now[0], now[1], before[1]);
      }
      before = now;
    }
  });
}

/** 平原：馬路以北與以南各半圈，讓開馬路。 */
function plain(pieces: Pieces, { fields, rows }: Sheet, detail: VehicleDetail): void {
  const [across, out] = detail === 'high' ? [96, 12] : [36, 6];
  const high = SHEET[detail].fields;
  /** 離中心 r 的這一圈，馬路的邊在哪個方位：side −1 = 北邊、1 = 南邊；east 1 = 東。 */
  const roadside = (r: number, side: number, east: number): number => {
    const x = CENTER.x + east * r;
    const down = roadMiddle(x) + side * roadHalf(x) - CENTER.z;
    return Math.asin(Math.min(1, Math.max(-1, down / r)));
  };
  for (const side of [-1, 1]) {
    const grid: number[][] = [];
    for (let ring = 0; ring <= out; ring += 1) {
      const t = ring / out;
      const r = PLAIN.from + (PLAIN.to - PLAIN.from) * t;
      const [west, east] = [-Math.PI / 2 - roadside(r, side, -1), Math.PI / 2 + roadside(r, side, 1)];
      const [start, end] = side < 0 ? [west, east] : [east, 2 * Math.PI + west];
      const v = (fields + 0.5 + t * (high - 1)) / rows;
      grid.push(
        Array.from({ length: across + 1 }, (_, index) => {
          const way = start + ((end - start) * index) / across;
          return pieces.point(CENTER.x + r * Math.sin(way), plainHeight(way, r), CENTER.z - r * Math.cos(way), way / (2 * Math.PI), v, [0, 1, 0]);
        }),
      );
    }
    grid.slice(1).forEach((outer, ring) => {
      const inner = grid[ring] ?? [];
      for (let index = 0; index < across; index += 1) {
        pieces.quad(inner[index] ?? 0, inner[index + 1] ?? 0, outer[index + 1] ?? 0, outer[index] ?? 0);
      }
    });
  }
}

/** 朝著鏡頭的那一面照到多少太陽：太陽在東南，往北、往西看到的是亮的一面，往東南看是背光。 */
const facing = (way: number): number => 0.74 + 0.3 * Math.cos(way - (308 * Math.PI) / 180);

/** 平原上的樹林：貼著畫好的一長條，上緣照樹梢切。 */
function belts(pieces: Pieces, { woods, rows, crown }: Sheet, items: readonly Belt[], detail: VehicleDetail): void {
  const high = SHEET[detail].woods;
  for (const { way, r, long, tall, start, slant } of items) {
    const pitch = (detail === 'high' ? 3 : 8) * Math.max(1, r / 700);
    const count = Math.max(4, Math.round(long / pitch));
    const light = facing(way);
    let before: readonly [number, number] | undefined;
    for (let at = 0; at <= count; at += 1) {
      const t = at / count - 0.5;
      const [angle, away] = [way + (t * long) / r, r + slant * t];
      // 林子縮小了，樹也跟著密一點；兩端收矮。
      const u = (start + ((t + 0.5) * long) / tall) / WOODS.long;
      const end = Math.sqrt(Math.min(1, 7 * (0.5 - Math.abs(t))));
      const top = (crown[Math.floor((((u % 1) + 1) % 1) * crown.length)] ?? 20) * (0.35 + 0.65 * end);
      const [x, z] = [CENTER.x + away * Math.sin(angle), CENTER.z - away * Math.cos(angle)];
      const foot = plainHeight(angle, away) - 1;
      const point = (y: number): number => {
        const v = (woods + 0.5 + (y / WOODS.high) * (high - 1)) / rows;
        return pieces.point(x, foot + y * tall, z, u, v, [-Math.sin(angle), 0, Math.cos(angle)], plainHaze(away), [light, light, light]);
      };
      const now = [point(0), point(top)] as const;
      if (before !== undefined) {
        pieces.quad(before[0], now[0], now[1], before[1]);
      }
      before = now;
    }
  }
}

/** 遠處的農家：一個盒子加兩片屋頂，亮面朝東南。 */
function farHouse(pieces: Pieces, { at, wide, deep, turn, roof, wall, r }: FarHouse, white: readonly [number, number]): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const spot = (x: number, y: number, z: number): Vector3 => new Vector3(x * cos + z * sin, y, z * cos - x * sin).add(at);
  const sun = new Vector3(0.638, 0.588, 0.498);
  const [w, d, eave, ridge, over] = [wide / 2, deep / 2, 11 + 7 * ((r * 7.3) % 1), 6, 2];
  const face = (corners: readonly Vector3[], hex: number): void => {
    const [a, b, c] = corners;
    if (a === undefined || b === undefined || c === undefined) {
      return;
    }
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const light = (0.32 + 1.05 * Math.max(0, normal.dot(sun))) / BRIGHTEST;
    const paint = new Color(hex).multiplyScalar(light);
    const [first = 0, second = 0, third = 0, fourth] = corners.map((corner) =>
      pieces.point(corner.x, corner.y, corner.z, white[0], white[1], [normal.x, normal.y, normal.z], plainHaze(r), [paint.r, paint.g, paint.b]),
    );
    pieces.triangle(first, second, third);
    if (fourth !== undefined) {
      pieces.triangle(first, third, fourth);
    }
  };
  const top = eave + ridge;
  for (const s of [-1, 1]) {
    face([spot(-s * w, 0, s * d), spot(s * w, 0, s * d), spot(s * w, eave, s * d), spot(-s * w, eave, s * d)], wall);
    // 一排玻璃門；兩層樓的上面再一排窗。離得遠，要浮出牆面多一點才不會閃。
    for (const [y0, y1, from, to] of [[2, 7.6, -0.84, 0.4], [eave - 5, eave - 2, -0.7, 0.7]].slice(0, eave > 14 ? 2 : 1)) {
      const [x0, x1, z] = [s * w * (from ?? 0), s * w * (to ?? 0), s * (d + 0.6)];
      face([spot(x0, y0 ?? 0, z), spot(x1, y0 ?? 0, z), spot(x1, y1 ?? 0, z), spot(x0, y1 ?? 0, z)], 0x3c454b);
    }
    face([spot(s * w, 0, s * d), spot(s * w, 0, -s * d), spot(s * w, eave, -s * d), spot(s * w, eave, s * d)], wall);
    face([spot(s * w, eave, s * d), spot(s * w, eave, -s * d), spot(s * w, top, 0)], wall);
    const [out, low] = [s * (w + over), eave - 0.8];
    face([spot(-out, low, s * (d + over)), spot(out, low, s * (d + over)), spot(out, top + 0.4, 0), spot(-out, top + 0.4, 0)], roof);
  }
}

/** 貼圖乘頂點顏色，再蒙上霾；自己畫好了光，不吃場景的燈與霧。 */
function createFarMaterial(map: DataTexture): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ map, vertexColors: true, fog: false });
  material.color.setScalar(BRIGHTEST);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAir = { value: new Color(...LOW_AIR) };
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float haze;\nvarying float vHaze;\nvoid main() {\nvHaze = haze;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uAir;\nvarying float vHaze;\nvoid main() {')
      // 邊緣的取樣點會超出三角形，內插出負的顏色：一個黑點經過光暈就是一大片黑，所以夾住。
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix( diffuseColor.rgb * clamp( vColor.rgb, vec3( 0.0 ), vec3( 2.0 ) ), uAir, clamp( vHaze, 0.0, 1.0 ) );');
  };
  material.customProgramCacheKey = () => 'fujiView';
  return material;
}

export function createFujiView({ detail }: BuildingOptions): Group {
  const sheet = sheets.get(detail) ?? paintSheet(detail);
  sheets.set(detail, sheet);
  const pieces = new Pieces();
  curtain(pieces, sheet, detail);
  plain(pieces, sheet, detail);
  belts(pieces, sheet, plantBelts(detail === 'high' ? 60 : 26), detail);
  scatterHouses(detail === 'high' ? 70 : 34).forEach((house) => farHouse(pieces, house, [0.5, 1 - 1 / sheet.rows]));
  const scale = ftToM(1);
  const mesh = new Mesh(mergeGeometries([pieces.build()]).scale(scale, scale, scale), createFarMaterial(sheet.texture));
  mesh.name = 'fujiView:inside';
  mesh.renderOrder = DRAW_ORDER.backdrop;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  const view = new Group();
  view.name = 'fujiView';
  return view.add(mesh);
}
