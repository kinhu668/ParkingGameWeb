// 下雪的地方共用的雪：屋頂上厚厚的一層、欄杆與牆頭上的一條、靠著牆的一堆、簷口的冰柱。
// 每個函式回傳一片上好色的幾何（英尺，模型自己的座標）。雪放進 parts.gravel，合併之後用 snowy() 換上雪的材質；冰柱放進 parts.enamel。
import { CylinderGeometry, DoubleSide, MeshStandardMaterial, Vector3, type BufferGeometry, type Group } from 'three';
import { mToFt } from '../core/units';
import type { Rng } from '../core/rng';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { noise, ramp } from './beachProfile';
import { tinted } from './lotProps';
import { spread } from './nightSouthKit';
import { lerp, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { resurface } from './storefrontKit';
import { directionAt, meshOf } from './tubes';

/** 剛下的雪；剷到路邊、壓過的雪；冰。再亮的話，燈下會燒成一片白。 */
export const SNOW = 0xd3dae5;
export const PACKED_SNOW = 0xb4bcc8;
export const ICE = 0xb9cdd8;

/** low 的面數少很多；rng 決定這一片自己的起伏。 */
interface Maker {
  readonly low: boolean;
  readonly rng: Rng;
}

// ── 材質 ─────────────────────────────────────────────────────────────────

const SNOW_VERTEX = /* glsl */ `
#include <project_vertex>
vSnow = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz * ${glslFloat(mToFt(1))};
`;

/** 立體的雜訊：w 是高低，xyz 是它往三個方向的坡度。平的、直的、鼓出來的面都用同一種，才沒有拉長的紋路。 */
const SNOW_NOISE = /* glsl */ `
varying vec3 vSnow;
float snowHash( vec3 p ) {
	p = fract( p * 0.1031 );
	p += dot( p, p.zyx + 31.32 );
	return fract( ( p.x + p.y ) * p.z );
}
vec4 snowNoise( vec3 p ) {
	vec3 cell = floor( p );
	vec3 f = p - cell;
	vec3 u = f * f * ( 3.0 - 2.0 * f );
	vec2 o = vec2( 1.0, 0.0 );
	float a = snowHash( cell );
	float b = snowHash( cell + o.xyy );
	float c = snowHash( cell + o.yxy );
	float d = snowHash( cell + o.yyx );
	vec3 one = vec3( b, c, d ) - a;
	vec3 two = vec3( snowHash( cell + o.xxy ), snowHash( cell + o.yxx ), snowHash( cell + o.xyx ) ) - a - one - one.yzx;
	float three = snowHash( cell + 1.0 ) - a - dot( one + two, vec3( 1.0 ) );
	return vec4(
		6.0 * f * ( 1.0 - f ) * ( one + u.yzx * two + u.zxy * two.zxy + u.yzx * u.zxy * three ),
		a + dot( u, one ) + dot( u * u.yzx, two ) + u.x * u.y * u.z * three
	);
}
void main() {`;

/** 手掌大的凹凸、雪粒；遠到一個像素比雪粒大就淡掉，不會閃。 */
const SNOW_FRAGMENT = /* glsl */ `
#include <normal_fragment_maps>
float snowPixel = length( fwidth( vSnow ) );
float snowNear = 1.0 - smoothstep( 0.012, 0.05, snowPixel );
vec4 snowLump = snowNoise( vSnow * vec3( 0.9, 1.3, 0.8 ) );
vec4 snowGrain = snowNoise( vSnow * 29.0 );
vec3 snowLean = 0.16 * snowLump.xyz + 0.13 * snowNear * snowGrain.xyz;
vec3 snowUp = ( vec4( normal, 0.0 ) * viewMatrix ).xyz;
normal = normalize( normal - ( viewMatrix * vec4( snowLean - dot( snowLean, snowUp ) * snowUp, 0.0 ) ).xyz );
diffuseColor.rgb *= 0.9 + 0.1 * snowLump.w + 0.1 * mix( 0.5, snowGrain.w, snowNear );
`;

/** 雪：不反光，近看有細的顆粒。low 只有顏色。 */
export function createSnowMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true, shadowSide: DoubleSide });
  if (detail === 'high') {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', 'varying vec3 vSnow;\nvoid main() {'), '#include <project_vertex>', SNOW_VERTEX);
      shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', SNOW_NOISE), '#include <normal_fragment_maps>', SNOW_FRAGMENT);
    };
    material.customProgramCacheKey = () => 'snow';
  }
  return material;
}

/** assembleBuilding（或 assembleAlley）做好的一組：放在 gravel 裡的都換成雪。 */
export const snowy = (group: Group, detail: VehicleDetail): Group => resurface(group, 'gravel', createSnowMaterial(detail));

// ── 一格一格的面 ─────────────────────────────────────────────────────────

/** 一排一排的點連成的面：從外面看，行往右、列往上；法線是平順的。shadeOf 是每一點的明暗。 */
function skin(rows: readonly (readonly Vector3[])[], color: number, shadeOf: (row: number, column: number) => number): BufferGeometry {
  const wide = rows[0]?.length ?? 0;
  const indices = rows.slice(1).flatMap((_, row) =>
    Array.from({ length: wide - 1 }, (_cell, column) => {
      const at = row * wide + column;
      return [at, at + 1, at + wide + 1, at, at + wide + 1, at + wide];
    }).flat(),
  );
  const geometry = meshOf(rows.flatMap((row) => row.flatMap((point) => point.toArray())), rows.flatMap((row) => row.flatMap(() => [0, 1, 0])), indices, color);
  geometry.computeVertexNormals();
  // 收成一點的端面，那一點的法線可能是零（畫出來是黑的）：改成朝上。
  const normals = geometry.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    if (Math.hypot(normals.getX(index), normals.getY(index), normals.getZ(index)) < 0.5) {
      normals.setXYZ(index, 0, 1, 0);
    }
  }
  return tinge(geometry, (_x, _y, _z, index) => shadeOf(Math.floor(index / wide), index % wide));
}

/** 從 from 到 to，每一段不超過 step；含兩端。 */
const steps = (from: number, to: number, step: number): number[] => spread(from, to, Math.max(1, Math.ceil(Math.abs(to - from) / step)));

// ── 屋頂 ─────────────────────────────────────────────────────────────────

export interface RoofSnow {
  /** 屋脊的走向：x 是簷口朝 ±Z，z 是山牆朝 ±Z。 */
  readonly along: 'x' | 'z';
  /** 沿著屋脊從哪裡到哪裡。 */
  readonly span: Spot;
  /** 屋面的剖面，由座標小的那一邊的簷口往大的走：[橫的位置, 高度]。人字屋頂三個點，中間是屋脊；一片斜的庇兩個點。 */
  readonly line: readonly Spot[];
  /** 最厚的地方（直著量）。 */
  readonly thick: number;
  /** 簷口往外鼓出多遠；不給 = 厚度的四成。 */
  readonly over?: number;
  /** 頭或尾靠著牆（庇的上緣）：那一邊沒有簷口，雪堆得比較高。 */
  readonly wall?: 'first' | 'last';
  /** 座標小的那一半在屋子後面，只有從天上看得到：做得粗一點。 */
  readonly rear?: true;
  /** 遠處的屋頂：low 再粗一點。 */
  readonly far?: boolean;
}

/** 剖面上的一點：屋面在哪裡、往外鼓出幾成、厚度的幾成、第幾個斜面上離簷口多遠。 */
interface Station {
  readonly at: Spot;
  readonly out: number;
  readonly up: number;
  readonly full: number;
  readonly far: number;
}

/** 屋頂上的雪：表面微微起伏，屋脊薄一點，簷口鼓出來一圈、往下垂一點點，兩端也是圓的。人字屋頂一次做完。 */
export function roofSnow({ low, rng }: Maker, { along, span: [from, to], line, thick, over = 0.4 * thick, wall, rear, far = false }: RoofSnow): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  // 鼓出來的那一圈：角度 −90 是簷口的底，90 是雪的頂面。
  const plain = low && far;
  const nose = (coarse: boolean): number[] => (plain ? [-90, 40] : coarse ? [-90, 0, 70] : [-90, -45, -5, 35, 68]).map((degrees) => (degrees * Math.PI) / 180);
  const behind = low || (rear === true && along === 'x');
  const [first, last]: readonly [Spot, Spot] = [line[0] ?? [0, 0], line[line.length - 1] ?? [0, 0]];
  const rim = (at: Spot, side: number, coarse: boolean): Station[] =>
    nose(coarse).map((angle) => ({ at, out: side * Math.cos(angle), up: (1 + Math.sin(angle)) / 2, full: 0.76, far: 0 }));
  const slopes = line.slice(1).flatMap((end, index): Station[] => {
    const start = line[index] ?? end;
    const [rising, long] = [end[1] >= start[1], Math.hypot(end[0] - start[0], end[1] - start[1])];
    const cuts = plain ? [0.4] : low ? [0.16, 0.6] : behind && index === 0 ? [0.1, 0.4, 0.75] : [0.05, 0.13, ...steps(0.24, 0.9, 2.2 / long)];
    const inner = cuts.map((t) => (rising ? t : 1 - t)).sort((a, b) => a - b);
    return inner.map((t) => {
      const climbed = rising ? t : 1 - t;
      const swell = 0.8 + 0.2 * ramp(0, 2.6, climbed * long);
      return { at: [lerp(start[0], end[0], t), lerp(start[1], end[1], t)], out: 0, up: 1, full: swell - 0.3 * climbed ** 3, far: climbed * long };
    });
  });
  // 屋脊那一點自己一格，兩邊的斜面才接成圓的；靠牆的那一端堆高一點。
  const peaks = line.slice(1, -1).map((at): Station => ({ at, out: 0, up: 1, full: 0.6, far: Math.hypot(at[0] - first[0], at[1] - first[1]) }));
  const corner = (at: Spot): Station[] => [{ at, out: 0, up: 1, full: 1.15, far: Math.hypot(last[0] - first[0], last[1] - first[1]) }];
  const profile = [
    ...(wall === 'first' ? corner(first) : rim(first, -1, behind)),
    ...[...slopes, ...peaks].sort((a, b) => a.at[0] - b.at[0]),
    ...(wall === 'last' ? corner(last) : rim(last, 1, low).reverse()),
  ];
  // 兩端收圓：[離端點多遠, 厚度的幾成, 簷口鼓出的幾成]。
  const round = low
    ? ([[0, 0, 0], [0.5 * thick, 1, 0.8]] as const)
    : ([[0.02, 0, 0.1], [-0.16 * thick, 0.24, 0.4], [-0.2 * thick, 0.5, 0.55], [-0.08 * thick, 0.82, 0.7], [0.24 * thick, 1, 0.92]] as const);
  const [start, end, half] = [from + 0.9 * thick, to - 0.9 * thick, (from + to) / 2];
  const middle = low
    ? steps(start, end, far ? 12 : 8).slice(1, -1)
    : rear === true && along === 'z' ? [...steps(start, half, 3.8), ...steps(half, end, 1.9).slice(1)] : steps(start, end, 1.9);
  const stations = [
    ...round.map(([inset, tall, bulge]) => ({ x: from + inset, tall, bulge })),
    ...middle.map((x) => ({ x, tall: 1, bulge: 1 })),
    ...[...round].reverse().map(([inset, tall, bulge]) => ({ x: to - inset, tall, bulge })),
  ];
  const rows = stations.map(({ x, tall, bulge }) => {
    const lip = over * (0.55 + 0.9 * noise(x / 2.3, 1.7, seed));
    return profile.map(({ at: [across, base], out, up, full, far }) => {
      const wave = 0.8 + 0.26 * noise(x / 4.7, far / 3.9, seed) + 0.14 * noise(x / 1.7, far / 1.9, seed + 1);
      const droop = 0.3 * lip * bulge * Math.abs(out) * (0.3 + noise(x / 1.4, 5.1, seed + 2));
      return [across + out * lip * bulge, base + up * tall * full * thick * wave - droop] as const;
    }).map(([across, y]) => (along === 'x' ? new Vector3(x, y, across) : new Vector3(across, y, x)));
  });
  // 屋脊朝 z 的時候左右是反的：把每一排倒過來，正面才朝外。
  const flipped = along === 'z';
  return skin(flipped ? rows.map((row) => [...row].reverse()) : rows, SNOW, (row, column) => {
    const station = profile[flipped ? profile.length - 1 - column : column];
    const under = station === undefined || station.up > 0.4 ? 1 : 0.66 + 0.8 * station.up;
    return under * (0.95 + 0.08 * noise(row / 2.1, column / 2.3, seed + 3));
  });
}

// ── 一條雪、一堆雪、冰柱 ─────────────────────────────────────────────────

const lengthOf = (path: readonly Vector3[]): number => path.slice(1).reduce((sum, point, index) => sum + point.distanceTo(path[index] ?? point), 0);

/** 折線上走了 at 那麼遠的地方，與那裡往右手邊的方向（水平的；轉角平順地轉過去）。 */
function walk(path: readonly Vector3[], at: number): { readonly spot: Vector3; readonly right: Vector3 } {
  let [index, left] = [0, at];
  const legOf = (leg: number): number => (path[leg + 1] ?? new Vector3()).distanceTo(path[leg] ?? new Vector3());
  while (index < path.length - 2 && left > legOf(index)) {
    left -= legOf(index);
    index += 1;
  }
  const t = Math.min(1, left / Math.max(1e-6, legOf(index)));
  const ahead = directionAt(path, index, false).lerp(directionAt(path, index + 1, false), t);
  return { spot: (path[index] ?? new Vector3()).clone().lerp(path[index + 1] ?? new Vector3(), t), right: new Vector3(-ahead.z, 0, ahead.x).normalize() };
}

/**
 * 細長或圓的東西上面的雪：欄杆、牆頭、招牌、燈罩、樹枝、長椅。底是平的，兩邊鼓出來一點，兩端是圓的。
 * @param points 底面的中線（走多遠都可以、可以斜、可以彎）；只有一點就是圓的一坨
 */
export function snowCap({ low, rng }: Maker, points: readonly Point[], wide: number, high: number): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  // 只有一點：往兩邊各走半個寬，兩端的圓接起來就是一坨。
  const path = (points.length > 1 ? points : points.flatMap(([x, y, z]): Point[] => [[x - wide / 2, y, z], [x + wide / 2, y, z]])).map((point) => new Vector3(...point));
  const long = lengthOf(path);
  // 圓的一端有多長。
  const tip = Math.min(long / 2, wide * 0.55);
  const thin = wide < 0.45;
  const curve = low ? [0, 1] : [0, 0.3, 0.6, 0.85, 1];
  const ends = curve.map((t) => tip * (1 - Math.cos((t * Math.PI) / 2)));
  const inner = long > 2 * tip + 0.1 ? steps(tip, long - tip, low ? 8 : 0.95).slice(1, -1) : [];
  const stops = [...ends, ...inner, ...ends.map((at) => long - at).reverse()].filter((at, index, all) => index === 0 || at - (all[index - 1] ?? 0) > 1e-4);
  // 剖面：由左邊的底往上繞到右邊的底。[橫的（寬的一半是 1）, 高的幾成]。細的（欄杆）面數少一點也看不出來。
  const profile: readonly Spot[] = low && thin
    ? [[-1, 0], [0, 1], [1, 0]]
    : low || thin
    ? [[-1, 0], [-0.98, 0.55], [0, 1], [0.98, 0.55], [1, 0]]
    : [[-0.92, 0], [-1.1, 0.3], [-0.98, 0.66], [-0.56, 0.93], [0, 1], [0.56, 0.93], [0.98, 0.66], [1.1, 0.3], [0.92, 0]];
  const rows = stops.map((at) => {
    const { spot, right } = walk(path, at);
    const edge = Math.min(at, long - at);
    const swell = edge >= tip ? 1 : Math.sqrt(Math.max(0, 1 - (1 - edge / tip) ** 2));
    const [w, h] = [(wide / 2) * swell * (0.92 + 0.2 * noise(at / 1.3, 3.3, seed)), high * swell * (0.72 + 0.5 * noise(at / 1.9, 8.8, seed))];
    return profile.map(([out, up]) => spot.clone().addScaledVector(right, out * w).add(new Vector3(0, up * h, 0)));
  });
  return skin(rows, SNOW, (_row, column) => ((profile[column]?.[1] ?? 1) < 0.1 ? 0.7 : 1));
}

export interface SnowHeap {
  /** 從牆腳（或中線）往外多寬、最高多高。 */
  readonly wide: number;
  readonly high: number;
  /** 不靠牆：path 是中線，兩邊都斜下去。 */
  readonly free?: boolean;
  readonly color?: number;
}

/** 地上的一堆雪。path 是牆腳的線（x、z），雪在往前走的右手邊；邊緣與高低都不規則，兩頭漸漸變低。 */
export function snowHeap({ low, rng }: Maker, path: readonly Spot[], { wide, high, free = false, color = PACKED_SNOW }: SnowHeap): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const line = path.map(([x, z]) => new Vector3(x, 0, z));
  const long = lengthOf(line);
  const taper = Math.min(long * 0.4, 1.6 * high + 0.5);
  const cuts = free ? (low ? [-1, -0.5, 0, 0.5, 1] : [-1, -0.82, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.82, 1]) : low ? [0, 0.55, 1] : [0, 0.22, 0.45, 0.66, 0.85, 1];
  const rows = steps(0, long, low ? 4.5 : 0.8).map((at) => {
    const { spot, right } = walk(line, at);
    const end = ramp(0, taper, Math.min(at, long - at));
    return cuts.map((cut) => {
      const reach = wide * (0.35 + 0.65 * end) * (0.74 + 0.52 * noise(at / 2.7, cut < 0 ? 4.4 : 9.1, seed));
      const lumps = 0.62 + 0.5 * noise(at / 2.1, cut * 1.4, seed + 1) + 0.24 * noise(at / 0.8, cut * 3.1, seed + 2);
      const y = high * end * lumps * Math.max(0, 1 - Math.abs(cut) ** 1.9);
      return spot.clone().addScaledVector(right, cut * reach).setY(Math.abs(cut) === 1 ? -0.04 : y);
    });
  });
  return skin(rows, color, (row, column) => 0.9 + 0.16 * noise(row / 2.7, column / 1.6, seed + 3));
}

/**
 * 簷口的一排冰柱：長短不一、有疏有密，根部粗、尖端細。放進 parts.enamel。
 * @param sizes 最短與最長
 */
export function icicles({ low, rng }: Maker, from: Point, to: Point, [short, long]: Spot, pitch = 0.4): BufferGeometry[] {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const count = Math.max(1, Math.round(start.distanceTo(end) / (low ? pitch * 3.2 : pitch)));
  const cluster = rng() * 9;
  return Array.from({ length: count }, (_, index): BufferGeometry[] => {
    const t = (index + 0.5 + 0.8 * (rng() - 0.5)) / count;
    const at = start.clone().lerp(end, t);
    const size = lerp(short, long, rng() ** 2 * (0.4 + 0.6 * Math.sin(cluster + t * 7) ** 2));
    // 有些地方沒有結冰。
    return rng() < 0.2 ? [] : [tinted(
      new CylinderGeometry(0.03 + 0.045 * size, 0, size, low ? 3 : 5, 1, true).translate(at.x, at.y - size / 2, at.z), ICE,
    )];
  }).flat();
}
