// 5-5 的石頭：橋、護欄與矮牆是一塊一塊砌的花崗岩（每塊自己的幾何，四邊斜進石縫）；河邊的護岸是粗石，整面用一張貼圖，凸出來的石頭上積著雪。
// 單位是英尺。
import {
  BufferAttribute, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshStandardMaterial, RGBAFormat, RepeatWrapping,
  SRGBColorSpace, Vector3, type BufferGeometry,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import { mToFt } from '../core/units';
import { extend, glslFloat, PATTERNS, replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { ramp } from './beachProfile';
import { profile } from './furnitureShapes';
import { lerp, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { SNOW } from './snowKit';
import { meshOf } from './tubes';

/** 橋與護欄的花崗岩。 */
export const GRANITE = 0x7d7f7e;
const UP = new Vector3(0, 1, 0);

/** 花崗岩：黑白的細點、一塊一塊深淺不同的斑、敲出來的粗面；只有 high 才算。照世界座標取，隔壁的石頭不會重複。 */
export function createGranite(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, vertexColors: true, shadowSide: DoubleSide });
  if (detail === 'high') {
    extend(material, 'granite', (shader) => {
      shader.vertexShader = replaceOnce(
        replaceOnce(shader.vertexShader, 'void main() {', 'varying vec3 vGranite;\nvarying vec3 vGraniteOut;\nvoid main() {'),
        '#include <project_vertex>',
        `#include <project_vertex>
vGranite = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz * ${glslFloat(mToFt(1))};
vGraniteOut = mat3( modelMatrix ) * objectNormal;`,
      );
      shader.fragmentShader = replaceOnce(
        replaceOnce(shader.fragmentShader, 'void main() {', `varying vec3 vGranite;\nvarying vec3 vGraniteOut;\n${PATTERNS}\nvoid main() {`),
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
vec3 graniteAxis = abs( vGraniteOut );
vec2 graniteAt = graniteAxis.y > 0.6 ? vGranite.xz : vec2( graniteAxis.x > graniteAxis.z ? vGranite.z : vGranite.x, vGranite.y );
float graniteNear = 1.0 - smoothstep( 0.006, 0.026, length( fwidth( graniteAt ) ) );
float graniteBlotch = noise( graniteAt * 1.7 ) + 0.5 * noise( graniteAt * 5.1 + 7.0 );
// 轉一個角度再取：雜訊的格子才不會跟石縫平行，看得出一格一格。
mat2 graniteTurn = mat2( 0.8, 0.6, - 0.6, 0.8 );
vec2 graniteBit = graniteTurn * graniteAt * 24.0;
vec2 graniteStep = vec2( 0.5, 0.0 );
float graniteRough = noise( graniteBit ) + 0.5 * noise( graniteTurn * graniteBit * 2.3 );
vec2 graniteSlope = graniteNear * ( vec2(
	noise( graniteBit + graniteStep ) + 0.5 * noise( graniteTurn * ( graniteBit + graniteStep ) * 2.3 ),
	noise( graniteBit + graniteStep.yx ) + 0.5 * noise( graniteTurn * ( graniteBit + graniteStep.yx ) * 2.3 )
) - graniteRough ) * graniteTurn;
vec3 graniteWall = graniteAxis.x > graniteAxis.z ? vec3( 0.0, graniteSlope.y, graniteSlope.x ) : vec3( graniteSlope, 0.0 );
vec3 graniteSide = graniteAxis.y > 0.6 ? vec3( graniteSlope.x, 0.0, graniteSlope.y ) : graniteWall;
normal = normalize( normal - 0.3 * ( viewMatrix * vec4( graniteSide, 0.0 ) ).xyz );
float granitePepper = smoothstep( 0.55, 0.85, noise( graniteTurn * graniteAt * 57.0 ) ) - smoothstep( 0.58, 0.88, noise( graniteAt * graniteTurn * 43.0 + 19.0 ) );
diffuseColor.rgb *= 0.8 + 0.2 * graniteBlotch + graniteNear * ( 0.22 * granitePepper + 0.12 * ( graniteRough - 0.75 ) );`,
      );
    });
  }
  return material;
}

/** 平面上的一點：東西、南北。 */
export type Plan = readonly [x: number, z: number];
/** 面上的一塊石頭：四個角 [往右, 往上]，從左下角逆時針。 */
export type Quad = readonly [Spot, Spot, Spot, Spot];
/** 砌石的一面：原點、往右與往上的方向；朝外是 along × up。 */
export interface Face {
  readonly at: Vector3;
  readonly along: Vector3;
  readonly up: Vector3;
}

/** 直立的牆面：from 是左端（從外面看）。 */
export const upright = (from: Plan, to: Plan): Face => ({ at: new Vector3(from[0], 0, from[1]), along: new Vector3(to[0] - from[0], 0, to[1] - from[1]).normalize(), up: UP });

/** low 的石頭大、少，只有正面；rng 決定每一塊的樣子。 */
export interface Mason {
  readonly low: boolean;
  readonly rng: Rng;
}

/** 一面砌石：每一塊的正面微微鼓出來，四邊斜進暗的石縫；深淺與朝向都差一點。 */
export function stones({ at, along, up }: Face, quads: readonly Quad[], color: number, { low, rng }: Mason, joint = 0.05, bulge = 0.045): BufferGeometry {
  const out = along.clone().cross(up);
  const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  const face = (points: readonly Vector3[], normal: Vector3, tones: readonly Color[]): void => {
    const first = positions.length / 3;
    points.forEach((point, index) => {
      positions.push(...point.toArray());
      normals.push(...normal.toArray());
      colors.push(...(tones[index] ?? new Color()).toArray());
    });
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  for (const quad of quads) {
    const middle = quad.reduce<[number, number]>(([u, y], [du, dy]) => [u + du / 4, y + dy / 4], [0, 0]);
    const place = ([u, y]: Spot, depth: number): Vector3 => at.clone().addScaledVector(along, u).addScaledVector(up, y).addScaledVector(out, depth);
    const rim = quad.map((corner) => place(corner, 0));
    const depth = bulge * (0.5 + rng());
    const front = quad.map(([u, y]) => place([u + Math.sign(middle[0] - u) * joint, y + Math.sign(middle[1] - y) * joint], depth));
    // 偏藍、偏褐的都有。
    const warm = 0.06 * (rng() - 0.5);
    const tone = new Color(color).multiplyScalar(0.78 + 0.4 * rng()).multiply(new Color(1 + warm, 1, 1 - warm));
    const tilt = out.clone().addScaledVector(along, 0.1 * (rng() - 0.5)).addScaledVector(up, 0.1 * (rng() - 0.5)).normalize();
    face(front, tilt, front.map(() => tone.clone().multiplyScalar(0.93 + 0.14 * rng())));
    // 石縫裡暗，斜邊也比正面暗很多：對著燈的那一邊才不會亮成一條線。
    const [dark, slope] = [0.16, 0.46].map((scale) => tone.clone().multiplyScalar(scale)) as [Color, Color];
    if (low) {
      face(rim, out, rim.map(() => dark));
    }
    for (const side of low ? [] : [0, 1, 2, 3]) {
      const next = (side + 1) % 4;
      const edge = [rim[side], rim[next], front[next], front[side]].map((point) => point ?? new Vector3());
      const [a, b, c] = edge as [Vector3, Vector3, Vector3];
      face(edge, b.clone().sub(a).cross(c.clone().sub(a)).normalize(), [dark, dark, slope, slope]);
    }
  }
  const geometry = meshOf(positions, normals, indices, 0xffffff);
  return geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
}

/** 一層一層的長方形石頭：levels 是每一層的高度（由下往上），長短不一，上下兩層的縫錯開。 */
export function courses(long: number, levels: readonly number[], [shortest, longest]: Spot, rng: Rng): Quad[] {
  return levels.slice(1).flatMap((top, index) => {
    const bottom = levels[index] ?? 0;
    const count = Math.max(1, Math.round(long / lerp(shortest, longest, 0.35 + 0.3 * rng())));
    const shift = index % 2 === 0 ? 0 : 0.5 / count;
    const joints = Array.from({ length: count }, (_, stone) => (stone + shift + (stone === 0 && shift === 0 ? 0 : 0.34 * (rng() - 0.5))) / count);
    const cuts = [0, ...joints.filter((joint) => joint > 0.12 / count), 1];
    return cuts.slice(1).map((end, stone): Quad => {
      const [u0, u1] = [(cuts[stone] ?? 0) * long, end * long];
      return [[u0, bottom], [u1, bottom], [u1, top], [u0, top]];
    });
  });
}

/**
 * 一排接起來的長石條：壓頂、橋邊的線腳、欄杆的底座。上面的兩條邊是磨圓的。
 * @param depth 從牆面往裡（負）到往外（正）
 * @param each 一條大約多長
 */
export function ledge({ at, along, up }: Face, long: number, [back, front]: Spot, [bottom, top]: Spot, each: number, { low, rng }: Mason, color: number): BufferGeometry[] {
  const count = Math.max(1, Math.round(long / (low ? each * 2 : each)));
  const place = new Matrix4().makeBasis(along, up, along.clone().cross(up)).setPosition(at);
  const cut = Math.min(0.14, (top - bottom) * 0.3, (front - back) * 0.3);
  const outline: readonly Spot[] = low
    ? [[back, bottom], [front, bottom], [front, top], [back, top]]
    : [
        [back, bottom], [front, bottom], [front, top - cut], [front - 0.3 * cut, top - 0.3 * cut],
        [front - cut, top], [back + cut, top], [back + 0.3 * cut, top - 0.3 * cut], [back, top - cut],
      ];
  return Array.from({ length: count }, (_, index) => {
    const [u0, u1] = [(index / count) * long + 0.014, ((index + 1) / count) * long - 0.014];
    return profile(outline, u0, u1, shade(color, 0.86 + 0.24 * rng())).applyMatrix4(place);
  });
}

/** 壓頂有多厚。 */
const COPING = 0.46;
/**
 * 一段矮牆：兩面都是砌石，上面一塊接一塊的壓頂。
 * @param thick 牆厚；壓頂與牆一樣寬，砌石往裡收一點
 * @param top 壓頂的頂面
 */
export function lowWall(from: Plan, to: Plan, thick: number, top: number, mason: Mason, color = GRANITE): BufferGeometry[] {
  const { low, rng } = mason;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const under = top - COPING;
  const levels = low ? [0, under] : [0, under * 0.52, under];
  const middle = upright(from, to);
  const side = (face: Face): BufferGeometry => {
    const out = face.along.clone().cross(face.up);
    return stones({ ...face, at: face.at.clone().addScaledVector(out, thick / 2 - 0.05) }, courses(long, levels, low ? [5, 8] : [2.2, 4], rng), color, mason);
  };
  return [side(middle), side(upright(to, from)), ...ledge(middle, long, [-thick / 2, thick / 2], [under, top], 4.4, mason, shade(color, 1.08))];
}

// ── 護岸 ─────────────────────────────────────────────────────────────────

/** 一張貼圖蓋多大；最下面是河底，水面在 WATER。 */
const TILE = { long: 25.6, tall: 8.5 } as const;
const WATER = 1.5;
const TILE_PX = { low: [512, 192], high: [1024, 384] } as const satisfies Readonly<Record<VehicleDetail, readonly [number, number]>>;
const ROUGH = [0x6c6f70, 0x7a7c7c, 0x5f6466, 0x85837b, 0x6d7472, 0x7d7263, 0x646a64] as const;
/** 雜訊的格子：每英尺幾格，乘上 TILE.long 是 32 的倍數，左右才接得起來。 */
const CELLS = 32 / TILE.long;

interface Rubble {
  readonly from: number;
  readonly to: number;
  readonly color: Color;
  /** 凸出來多少（0–1）：凸的上面積得住雪。 */
  readonly rise: number;
}

/** 粗石：顏色（RGB）與高低（A）；左右接得起來。 */
function rubbleTexels([wide, tall]: readonly [number, number]): Uint8Array {
  const rng = createRng(0x9a11);
  const heights = Array.from({ length: 9 }, () => 0.7 + 0.5 * rng());
  const total = heights.reduce((sum, height) => sum + height, 0);
  const levels = heights.reduce<number[]>((sums, height) => [...sums, (sums[sums.length - 1] ?? 0) + (height / total) * TILE.tall], [0]);
  const rows = heights.map((): Rubble[] => {
    const cuts = [0];
    while ((cuts[cuts.length - 1] ?? 0) < TILE.long - 2.4) {
      cuts.push((cuts[cuts.length - 1] ?? 0) + 0.75 + 1.25 * rng());
    }
    return [...cuts.slice(1), TILE.long].map((to, index) => ({
      from: cuts[index] ?? 0,
      to,
      color: new Color(ROUGH[Math.floor(rng() * ROUGH.length)] ?? 0x54575a).multiplyScalar(0.72 + 0.5 * rng()),
      rise: rng(),
    }));
  });
  const stoneAt = (row: number, x: number): Rubble | undefined => rows[row]?.find(({ from, to }) => x >= from && x < to);
  // 平滑的雜訊（0–1）；fine 是 CELLS 的幾倍，一圈剛好整數格。
  const table = Array.from({ length: 4096 }, () => rng());
  const soft = (x: number, y: number, fine: number): number => {
    const [gx, gy, wrap] = [x * CELLS * fine, y * CELLS * fine, 32 * fine];
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    const at = (a: number, b: number): number => table[(((i + a) % wrap) * 61 + (j + b) * 149 + fine * 977) % 4096] ?? 0;
    const [fx, fy] = [ramp(0, 1, gx - i), ramp(0, 1, gy - j)];
    return lerp(lerp(at(0, 0), at(1, 0), fx), lerp(at(0, 1), at(1, 1), fx), fy);
  };
  const snow = new Color(SNOW);
  const data = new Uint8Array(wide * tall * 4);
  const color = new Color();
  for (let line = 0; line < tall; line += 1) {
    for (let column = 0; column < wide; column += 1) {
      const [x0, y0] = [((column + 0.5) / wide) * TILE.long, ((line + 0.5) / tall) * TILE.tall];
      // 石頭不是方的：縫跟著歪。
      const y = Math.min(TILE.tall - 0.01, Math.max(0, y0 + 0.34 * (soft(x0, y0, 1) - 0.5) + 0.12 * (soft(x0, y0 + 40, 4) - 0.5)));
      const x = (x0 + 0.3 * (soft(x0, y0 + 80, 1) - 0.5) + 0.1 * (soft(x0, y0 + 60, 4) - 0.5) + TILE.long) % TILE.long;
      const row = Math.max(0, levels.findIndex((level) => level > y) - 1);
      const stone = stoneAt(row, x);
      const [bottom, top] = [levels[row] ?? 0, levels[row + 1] ?? TILE.tall];
      const [across, up] = [Math.min(x - (stone?.from ?? x), (stone?.to ?? x) - x), Math.min(y - bottom, top - y)];
      const round = 0.16;
      const inset = across < round && up < round ? round - Math.hypot(round - across, round - up) : Math.min(across, up);
      const [grain, facet] = [rng(), soft(x0, y0 + 20, 4)];
      const body = ramp(0.01, 0.13, inset + 0.05 * (facet - 0.5));
      color.copy(stone?.color ?? snow).multiplyScalar((0.34 + 0.66 * body) * (0.72 + 0.4 * facet + 0.18 * grain));
      let height = body * (0.35 + 0.35 * (stone?.rise ?? 0)) + 0.22 * facet + 0.06 * grain;
      // 下面那一塊凸出來，雪就積在它的肩膀上，蓋住縫、靠著上面這一塊；一坨一坨的，不是每一塊都有。
      const lump = soft(x0, row * 9.7, 2) + 0.4 * soft(x0, row * 5.3 + 30, 8) - 0.52;
      const shelf = Math.max(0, ((stoneAt(row - 1, x)?.rise ?? 0.9) - 0.2) * lump) * 1.05;
      const lip = 0.3 * Math.max(0, ((stone?.rise ?? 0) - 0.2) * lump);
      const cover = Math.max(1 - ramp(0.72, 1, (y - bottom) / Math.max(0.001, shelf)), 1 - ramp(0.5, 1, (top - y) / Math.max(0.001, lip)));
      const dry = ramp(WATER + 0.05, WATER + 0.4, y0 + 0.3 * (facet - 0.5));
      color.lerp(snow, 0.94 * cover * dry * (0.86 + 0.14 * grain));
      height = lerp(height, 0.95, cover * dry);
      // 貼著水的一截是濕的。
      color.multiplyScalar(lerp(0.4, 1, ramp(WATER - 0.1, WATER + 1.2, y0 + 0.6 * (soft(x0, 9, 1) - 0.5))));
      color.convertLinearToSRGB();
      data.set([color.r, color.g, color.b, height].map((value) => Math.max(0, Math.min(255, 255 * value))), (line * wide + column) * 4);
    }
  }
  return data;
}

function dataTexture(texels: Uint8Array, [wide, tall]: readonly [number, number]): DataTexture {
  const texture = new DataTexture(texels, wide, tall, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  [texture.minFilter, texture.magFilter, texture.generateMipmaps, texture.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 8];
  texture.needsUpdate = true;
  return texture;
}

const materials = new Map<VehicleDetail, MeshStandardMaterial>();
/** 護岸的粗石；凹凸只有 high 才算。 */
export function rubbleMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const made = materials.get(detail);
  if (made !== undefined) {
    return made;
  }
  const size = TILE_PX[detail];
  const texels = rubbleTexels(size);
  const map = dataTexture(texels.map((value, index) => (index % 4 === 3 ? 255 : value)), size);
  map.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({ map, roughness: 0.92, vertexColors: true, shadowSide: DoubleSide });
  if (detail === 'high') {
    [material.bumpMap, material.bumpScale] = [dataTexture(texels.map((_, index) => texels[index - (index % 4) + 3] ?? 0), size), 1.6];
  }
  materials.set(detail, material);
  return material;
}

/** 一段護岸：頂端在地面，從 from 到 to（牆面朝右手邊）；深淺每一段差一點，重複的貼圖才看不出來。 */
export function riverWall(from: Plan, to: Plan, rng: Rng): BufferGeometry {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const pieces = Math.max(1, Math.round(long / 12.8));
  const out = new Vector3(to[0] - from[0], 0, to[1] - from[1]).normalize().cross(UP);
  const [positions, uvs, tones, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  const shift = rng();
  for (let piece = 0; piece <= pieces; piece += 1) {
    const t = piece / pieces;
    const tone = 0.86 + 0.28 * rng();
    for (const y of [-TILE.tall, 0]) {
      positions.push(lerp(from[0], to[0], t), y, lerp(from[1], to[1], t));
      uvs.push(shift + (t * long) / TILE.long, 1 + y / TILE.tall);
      tones.push(tone, tone, tone);
    }
    if (piece > 0) {
      const at = piece * 2 - 2;
      indices.push(at, at + 2, at + 3, at, at + 3, at + 1);
    }
  }
  const geometry = meshOf(positions, positions.flatMap((_, index) => (index % 3 === 0 ? out.toArray() : [])), indices, 0xffffff);
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  return geometry.setAttribute('color', new BufferAttribute(new Float32Array(tones), 3));
}
