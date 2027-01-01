// 5-5 剷雪車堆出來的雪：街兩邊一長條（店門口踩低了一截）、擋住徒步街的一條、前庭兩個角落的大堆，
// 還有兩台停了一整天的車頂上的雪。車碰得到的那一面就是關卡裡障礙物的邊。單位是英尺，座標是關卡的。
import { Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { mToFt } from '../core/units';
import { extend, replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { curve, noise, ramp } from './beachProfile';
import { cloth, skin } from './furnitureShapes';
import type { Mason } from './onsenStone';
import { lerp, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { createSnowMaterial, roofSnow, SNOW, snowCap } from './snowKit';

/** 剷起來的雪：新的偏白，貼著路面的一截混著泥水。兩個都是乘在 SNOW 上的倍率。 */
const DIRT = [0.5, 0.47, 0.44] as const;

/** 剷過的雪：比落下來的雪多了拳頭大、核桃大的雪塊，雪塊之間的縫暗一點。 */
export function createPlowedSnow(detail: VehicleDetail): MeshStandardMaterial {
  const material = createSnowMaterial(detail);
  if (detail === 'high') {
    extend(material, 'plowed', (shader) => {
      shader.fragmentShader = replaceOnce(
        shader.fragmentShader,
        'vec3 snowUp =',
        `vec4 snowClod = snowNoise( vSnow * 2.9 + 7.0 );
vec4 snowCrumb = snowNoise( vSnow * 7.7 );
float snowClods = 1.0 - smoothstep( 0.05, 0.2, snowPixel );
snowLean += snowClods * ( 0.2 * snowClod.xyz + 0.16 * snowCrumb.xyz );
diffuseColor.rgb *= 1.0 - 0.3 * snowClods * ( smoothstep( 0.45, 0.1, snowClod.w ) + 0.6 * smoothstep( 0.4, 0.1, snowCrumb.w ) );
vec3 snowUp =`,
      );
    });
  }
  return material;
}

/** 髒的程度 dirty（0–1）→ 頂點的倍率。 */
const soiled = (dirty: number, bright: number): [number, number, number] =>
  DIRT.map((channel) => bright * lerp(1, channel, Math.min(1, Math.max(0, dirty)))) as [number, number, number];

export interface Bank {
  /** 朝路的那一面的牆腳，由 from 走到 to；雪在左手邊。 */
  readonly from: Spot;
  readonly to: Spot;
  readonly wide: number;
  readonly high: number;
  /** 踩低的門口：[離 from 多遠, 半寬]。 */
  readonly dips?: readonly Spot[];
  /** 後面沒有靠牆：斜到地上。 */
  readonly free?: true;
  /** 一格多長；遠看的大一點，斷面也粗一點。 */
  readonly step: number;
}

/** 斷面：[離路邊幾成的寬, 幾成的高]。朝路的一面被剷刀切得很陡。 */
const AGAINST_WALL: readonly Spot[] = [[0, 0], [0.02, 0.2], [0.05, 0.42], [0.1, 0.64], [0.2, 0.84], [0.36, 0.97], [0.56, 1], [0.78, 0.94], [1, 0.8]];
const FREE: readonly Spot[] = [[0, 0], [0.02, 0.2], [0.06, 0.44], [0.13, 0.68], [0.25, 0.89], [0.42, 1], [0.6, 0.95], [0.8, 0.6], [1, 0]];
/** 近看的斷面在每兩點中間再補一點，照平順的曲線。 */
const finer = (profile: readonly Spot[]): Spot[] =>
  profile.flatMap((spot, index): Spot[] => {
    const next = profile[index + 1];
    const middle = (spot[0] + (next?.[0] ?? 0)) / 2;
    return next === undefined ? [spot] : [spot, [middle, curve(profile, middle)]];
  });
/** 門口的兩邊離缺口的邊多遠、兩頭離盡頭多遠各切一刀，近看才是圓的。 */
const [DOOR_CUTS, END_CUTS] = [[-0.55, -0.37, -0.2, 0, 0.2, 0.37, 0.55], [0.06, 0.2, 0.42, 0.7, 1.05]] as const;

/** 一長條剷到路邊的雪。 */
export function plowed({ low, rng }: Mason, { from, to, wide, high, dips = [], free, step }: Bank): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = new Vector3((to[0] - from[0]) / long, 0, (to[1] - from[1]) / long);
  const inward = new Vector3(0, 1, 0).cross(along);
  const outline = free === true ? FREE : AGAINST_WALL;
  const near = !low && step < 1;
  const profile = near ? finer(outline) : outline.filter((_, index, all) => !low || index % 2 === 0 || index === all.length - 1);
  const dipAt = (at: number): number => Math.max(0, ...dips.map(([middle, half]) => ramp(half + 0.55, half - 0.55, Math.abs(at - middle))));
  // 一格一格；門口是用雪鏟切開的，缺口的兩邊要剛好落在格線上。
  const columns = Math.max(2, Math.round(long / (low ? Math.max(2.4, step * 3) : step)));
  const cuts = [
    ...dips.flatMap(([middle, half]) => (near ? DOOR_CUTS : [-0.3, 0.3]).flatMap((side) => [middle - half - side, middle + half + side])),
    ...(near ? END_CUTS.flatMap((at) => [at, long - at]) : []),
  ];
  const even = Array.from({ length: columns + 1 }, (_, index) => (index / columns) * long)
    .filter((at, index) => index === 0 || index === columns || cuts.every((cut) => Math.abs(cut - at) > (near ? 0.12 : 0.35)));
  const stops = [...even, ...cuts].sort((a, b) => a - b);
  const sections = stops.map((at) => {
    // 兩頭收圓，收到地上。
    const end = Math.sqrt(1 - (1 - Math.min(1, Math.min(at, long - at) / 1.6)) ** 2);
    let deep = 0;
    return profile.map(([out, up]) => {
      // 一堆一堆推上來的：大的起伏、一塊一塊的小疙瘩；腳邊只往裡面縮，不會伸到路上。
      const swell = 0.8 + 0.26 * noise(at / 6.1, 2.2, seed) + 0.2 * (noise(at / 1.7, out * 3, seed + 1) - 0.5);
      const lump = up === 0 ? 0 : (0.4 * (noise(at / 1.3, up * 2.6 + out * 3, seed + 2) - 0.5) + 0.26 * (noise(at / 0.62, up * 5 + out * 7, seed + 7) - 0.5)) * ramp(0, 0.3, up);
      const tall = lerp(high * swell, 0.66 + 0.12 * noise(at / 0.9, 7.7, seed), dipAt(at)) * lerp(0.03, 1, end);
      const back = 0.24 * noise(at / 1.9, up * 1.7, seed + 3) + 0.5 * (1 - end);
      // 上面一點不會比底下一點更靠外：翻過來的雪是一道黑縫。
      deep = Math.max(deep, lerp(back, wide, out) + lump * (out < 1 ? 1 : 0));
      return new Vector3(from[0], 0, from[1]).addScaledVector(along, at).addScaledVector(inward, deep).setY(up === 0 ? -0.04 : tall * up + 0.5 * lump * up);
    });
  });
  const rows = profile.length - 1;
  const bank = cloth(stops.length - 1, rows, (u, v) => sections[Math.round(u * (stops.length - 1))]?.[Math.round(v * rows)] ?? new Vector3(), SNOW, false);
  return tinge(bank, (x, y, z) => {
    const at = (x - from[0]) * along.x + (z - from[1]) * along.z;
    const speck = noise(at / 0.55, y / 0.3, seed + 4);
    // 越低越髒；一層一層壓過的地方有灰灰的線；門口踩得最髒。
    const grime = 0.95 * ramp(1.25, 0.1, y + 0.7 * (speck - 0.5)) + 0.22 * ramp(0.62, 0.9, noise(at / 3.1, y / 0.22, seed + 5)) + 0.4 * dipAt(at);
    return soiled(grime, 0.88 + 0.16 * noise(at / 2.3, y * 1.4, seed + 6));
  });
}

/** 推到角落的一大堆：box 是 [西, 北, 東, 南]；朝車的兩邊往上斜，東邊靠著牆，另一邊一直往後蓋過去 back 那麼遠。 */
export interface Corner {
  readonly box: readonly [west: number, north: number, east: number, south: number];
  /** 車從西邊與這一邊來。 */
  readonly open: 'north' | 'south';
  readonly high: number;
  /** 往牆後面（open 的另一頭）多蓋多遠，落到多高。 */
  readonly back: Spot;
}

export function cornerHeap({ low, rng }: Mason, { box: [west, north, east, south], open, high, back: [behind, rest] }: Corner): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const [deep, sign] = [south - north, open === 'south' ? 1 : -1];
  const front = open === 'south' ? south : north;
  const [columns, rows] = low ? [7, 7] : [34, 34];
  // 腳邊散開的碎雪最遠到哪裡：很薄，輪子壓得過去，不算碰撞。low 的格子太大，做不出來。
  const spill = low ? 0 : 0.7;
  // u 往東、v 往北，正面才朝上；inside 是離車那一邊多遠。
  const heap = cloth(columns, rows, (u, v) => {
    const [x, inside] = [lerp(west - spill, east, u), lerp(-spill, deep + behind, open === 'south' ? v : 1 - v)];
    const [dx, dz, round] = [x - west, Math.min(inside, deep), 2.4];
    const edge = dx < round && dz < round ? round - Math.hypot(round - dx, round - dz) : Math.min(dx, dz);
    const crumbs = lerp(-0.12, 0.2, ramp(-spill * lerp(0.4, 1, noise(x / 1.9, inside / 1.9, seed + 5)), 0.1, edge));
    // 牆是暖的，靠牆的一截化低了。
    const rise = (1 - (1 - Math.min(1, Math.max(0, edge) / 5.2)) ** 2.3) * lerp(0.7, 1, ramp(0, 2.6, east - x));
    const lumps = 0.88 + 0.3 * (noise(x / 3.4, inside / 3, seed) - 0.3) + 0.1 * (noise(x / 1.1, inside / 1.2, seed + 1) - 0.5);
    // 蓋到矮牆後面的一截：往後、往西都慢慢降到庭園的雪面。
    const over = inside > deep ? ramp(0, 1, (inside - deep) / behind) : 0;
    const y = lerp(high * rise * lumps, Math.min(rest, high * rise * lumps), over);
    // 碎雪外面的一圈沉到地面下：跟地面一樣高會閃。
    return new Vector3(x, edge > 0 ? Math.max(crumbs, y) : crumbs, front - sign * inside);
  }, SNOW, false);
  return tinge(heap, (x, y, z) => {
    const speck = noise(x / 0.6 + y, z / 0.6, seed + 2);
    return soiled(0.75 * ramp(1.1, 0.05, y + 0.8 * (speck - 0.5)) + 0.16 * ramp(0.66, 0.9, noise(x / 1.7, z / 1.3 + y, seed + 3)), 0.88 + 0.16 * noise(x / 2.1, z / 2.1, seed + 4));
  });
}

/** 一坨雪的剖面，由底往上：[半徑的幾成, 高的幾成]。帽子的邊鼓出來一點；墊子的邊薄薄地收掉，像積在松針上的。 */
const HAT: readonly Spot[] = [[0.86, 0], [0.99, 0.09], [1.04, 0.24], [1.01, 0.42], [0.93, 0.59], [0.79, 0.75], [0.58, 0.89], [0.32, 0.97], [0.01, 1]];
export const CUSHION: readonly Spot[] = [[1.02, 0], [0.9, 0.42], [0.66, 0.78], [0.34, 0.96], [0.01, 1]];

/**
 * 一頂圓圓的雪：燈、燈籠、松枝。底是平的，輪廓平順但不是正圓。
 * @param half 底的半徑：兩個方向（turn 是第一個方向，弧度，0 是東、轉向南）
 */
export function snowDome({ low, rng }: Mason, [x, y, z]: Point, [long, wide]: Spot, high: number, sides: number, turn = 0, outline = HAT): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const rows = outline.filter((_, index) => !low || index % 2 === 0);
  const around = low ? Math.max(6, Math.round(sides / 2)) : sides;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const rings = rows.map(([out, up]) => Array.from({ length: around }, (_, side) => {
    const angle = (side / around) * Math.PI * 2;
    const uneven = noise(2 + 1.3 * Math.cos(angle), 2 + 1.3 * Math.sin(angle), seed) - 0.5;
    const [u, v] = [long * out * Math.cos(angle) * (1 + 0.3 * uneven), wide * out * Math.sin(angle) * (1 + 0.3 * uneven)];
    return new Vector3(x + u * cos - v * sin, y + high * up * (1 + 0.4 * uneven * out), z + u * sin + v * cos);
  }));
  return tinge(skin(rings, SNOW, 'open'), (_x, height) => lerp(0.76, 1, ramp(0, 0.3 * high, height - y)));
}

/** 半埋在雪地裡的一團東西：石頭、剪圓的灌木。at 是地面上的中心；boxy 越小越方，rough 是凹凸多少。 */
export interface Mound {
  readonly at: Point;
  readonly half: Spot;
  readonly high: number;
  readonly boxy: number;
  readonly rough: number;
  readonly seed: number;
}

/** 它的表面：angle 是哪一邊，up 由地面（0）到頂（1），負的是埋在地下的一截；out 是往外多遠。 */
export function moundAt({ at: [x, y, z], half: [long, wide], high, boxy, rough, seed }: Mound, angle: number, up: number, out = 0): Vector3 {
  const lean = Math.min(1, Math.max(0, up)) * (Math.PI / 2);
  const [flat, tall] = [Math.max(0.012, Math.cos(lean) ** boxy), Math.sin(lean) ** boxy];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const lump = 1 + rough * (noise(4 + 1.2 * cos, 4 + 1.2 * sin + up, seed) - 0.5);
  const crown = 1 + 0.6 * rough * (noise(8 + flat * cos, 8 + flat * sin, seed) - 0.5);
  return new Vector3(x + (long * lump + out) * flat * cos, y + high * (tall * crown + Math.min(0, up)) + out * tall, z + (wide * lump + out) * flat * sin);
}

/** 蓋在它上面的雪：下緣高高低低（edge 的範圍），厚度很快長到 thick。 */
export function moundSnow({ low }: Mason, mound: Mound, [lowest, highest]: Spot, thick: number): BufferGeometry {
  const sides = low ? 7 : 18;
  const rows = low ? [0, 0.3, 0.68, 1] : [0, 0.06, 0.18, 0.36, 0.56, 0.78, 1];
  const rings = rows.map((v) => Array.from({ length: sides }, (_, side) => {
    const angle = (side / sides) * Math.PI * 2;
    const edge = lerp(lowest, highest, noise(6 + 1.7 * Math.cos(angle), 6 + 1.7 * Math.sin(angle), mound.seed + 1));
    return moundAt(mound, angle, lerp(edge, 1, v), lerp(-0.04, thick, Math.min(1, 4 * v) ** 0.6));
  }));
  return tinge(skin(rings, SNOW, 'open'), (_x, _y, _z, index) => (index < sides ? 0.72 : index < 2 * sides ? 0.9 : 1));
}

// ── 車頂上的雪 ───────────────────────────────────────────────────────────

/** 一台車頂上的雪要照著的鈑金，車子自己的座標（公尺，車頭朝 −z）：[z, y] 由前往後。 */
interface Shell {
  readonly roof: readonly Spot[];
  readonly half: number;
  /** 車頂兩邊比中間低多少；前緣中間往前多少。 */
  readonly crown: number;
  readonly bow: number;
  readonly hood: readonly Spot[];
  readonly hoodHalf: number;
  /** 後視鏡的頂面。 */
  readonly mirrors: readonly (readonly [x: number, y: number, z: number])[];
}

/** 車格一的箱型車、車格三的輕型廂車（車型的板金見 src/vehicle）。 */
export const BOXVAN: Shell = {
  roof: [[-0.5, 1.71], [-0.2, 1.767], [0.1, 1.799], [0.45, 1.819], [0.8, 1.828], [1.2, 1.829], [1.6, 1.822], [1.9, 1.803], [2.1, 1.78]],
  half: 0.67, crown: 0.055, bow: 0.28,
  hood: [[-2.1, 0.995], [-1.9, 1.05], [-1.7, 1.094], [-1.5, 1.128], [-1.36, 1.148]],
  hoodHalf: 0.66,
  mirrors: [[-0.861, 1.268, -0.735], [0.861, 1.268, -0.735]],
};
export const KEIWAGON: Shell = {
  roof: [[-0.82, 1.728], [-0.7, 1.751], [-0.4, 1.777], [0, 1.79], [0.6, 1.79], [1.2, 1.774], [1.5, 1.752]],
  half: 0.58, crown: 0.06, bow: 0.4,
  hood: [[-1.6, 1.034], [-1.4, 1.063], [-1.2, 1.093], [-1.06, 1.108]],
  hoodHalf: 0.52,
  mirrors: [],
};

/** 車頂上的一層厚雪、引擎蓋上融了一半的薄雪、後視鏡上的一坨；at 是車子的中心，heading 180 是車頭朝南。 */
export function carSnow(mason: Mason, { roof, half, crown, bow, hood, hoodHalf, mirrors }: Shell, at: Spot, heading: 0 | 180, thick: number): BufferGeometry[] {
  const { low, rng } = mason;
  const seed = Math.floor(rng() * 1e6);
  const [first, last] = [roof[0]?.[0] ?? 0, roof[roof.length - 1]?.[0] ?? 0];
  const slab = roofSnow(mason, { along: 'z', span: [mToFt(first), mToFt(last)], line: [[mToFt(-half), -mToFt(crown)], [0, 0], [mToFt(half), -mToFt(crown)]], thick, over: 0.13 });
  const positions = slab.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    const [x, z] = [positions.getX(index), positions.getZ(index)];
    // 屋頂的雪是照直的屋脊做的：貼到車頂的弧線上，前緣跟著擋風玻璃彎。
    const front = ramp(mToFt(first) + 2.4, mToFt(first), z);
    positions.setXYZ(index, x, positions.getY(index) - 0.05 + mToFt(curve(roof, z / mToFt(1))), z + front * mToFt(bow * (x / mToFt(1)) ** 2));
  }
  const [front, rear] = [hood[0]?.[0] ?? 0, hood[hood.length - 1]?.[0] ?? 0];
  const sheet = cloth(low ? 5 : 20, low ? 4 : 12, (u, v) => {
    // 四個角都是圓的，前緣化得參差不齊，邊緣沉進鈑金裡；前面窄一點：引擎蓋的兩個前角往下彎，雪早就滑掉了。
    const side = lerp(-1, 1, u);
    const [across, z] = [side * lerp(1, 0.84, v), lerp(rear + 0.26 * hoodHalf ** 2 * side ** 2, front, v)];
    const melted = v + 0.3 * (noise(u * 4.4, 3.3, seed) - 0.5) + 0.12 * (noise(u * 11, 6.1, seed + 2) - 0.5);
    const inside = ramp(0, 0.5, 1 - Math.hypot(Math.max(0, Math.abs(side) - 0.6) / 0.4, Math.max(0, 0.22 - v) / 0.22 + Math.max(0, melted - 0.5) / 0.42));
    const deep = 0.19 * inside * (0.6 + 0.7 * noise(u * 5, v * 3.4, seed + 1)) - lerp(0.05, 0.16, v) * (1 - inside);
    return new Vector3(mToFt(across * hoodHalf), mToFt(curve(hood, z) - 0.022 * Math.abs(across * 0.9) ** 2.4) + deep, mToFt(z));
  }, SNOW, false);
  const caps = low ? [] : mirrors.map(([x, y, z]) => snowCap(mason, [[mToFt(x), mToFt(y) - 0.02, mToFt(z)]], 0.4, 0.17));
  return [slab, sheet, ...caps].map((piece) => piece.rotateY(heading === 180 ? Math.PI : 0).translate(at[0], 0, at[1]));
}
