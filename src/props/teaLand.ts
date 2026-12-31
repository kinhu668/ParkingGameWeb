// 5-1 茶園的地：一階一階往富士山的方向高上去，田埂是石頭砌的；哪裡是茶園、農路、院子、菜園都記在這裡。
// 單位是英尺，座標與關卡相同（北是 −Z，縣道在 z 44 到 84）。
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, type DataTexture } from 'three';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { createNoise, step } from './fujiRelief';
import { linear, once, paintedTexture, paintEarth, type Rgb } from './teaTextures';

/** 鋪到哪裡（再外面是 fujiView 的平原）；停車場與店佔掉的一塊。 */
const LAND = { x0: -405, x1: 415, z0: -355, z1: 445 } as const;
export const LOT = { x0: -54.6, x1: 74.6 } as const;
type Profile = readonly (readonly [z: number, y: number])[];
/** 由南往北的高度；同一個 z 寫兩次就是一面牆。 */
const NORTH: Profile = [[43.8, 0.47], [42.4, 0.52], [40.4, 1.05], [-47, 1.15], [-47, 2.95], [-122, 3.35], [-125, 3.6], [-135, 3.65], [-138, 4], [-215, 4.9], [-355, 6.8]];
const BEHIND: Profile = [[-46.4, 0.5], [-53, 0.62], [-53, 2.95], [-122, 3.35], [-125, 3.6], [-135, 3.65], [-138, 4], [-215, 4.9], [-355, 6.8]];
const SOUTH: Profile = [[445, 1.3], [88.4, 1.05], [86, 0.52], [84.2, 0.47]];
/** 店的左右兩側、停車場後緣到石牆之間。 */
const BESIDE: Profile = [[-30.1, 0.5], [-46.4, 0.5]];

function heightOn(profile: Profile, z: number): number {
  const index = profile.findIndex(([at]) => at < z);
  const [after, before] = [profile[index === -1 ? profile.length - 1 : index], profile[Math.max(0, index - 1)]];
  if (after === undefined || before === undefined || index <= 0) {
    return (index === 0 ? profile[0]?.[1] : after?.[1]) ?? 0;
  }
  return before[1] + ((after[1] - before[1]) * (before[0] - z)) / (before[0] - after[0]);
}

/** 停車場兩側的草坡多寬：從路緣後面的植栽帶斜上茶園。 */
const BANK = 1.9;

/** 這裡的地面多高；馬路與停車場上不要問。 */
export function landHeight(x: number, z: number): number {
  if (z > 64) {
    return heightOn(SOUTH, z);
  }
  const out = Math.max(LOT.x0 - x, x - LOT.x1);
  const [inner, outer] = [heightOn(BEHIND, z), heightOn(NORTH, z)];
  return out <= 0 ? inner : z > -47 && out < BANK ? inner + ((outer - inner) * out) / BANK : outer;
}

/** 一塊茶園：中心、沿著茶列多長、橫著多寬、茶列朝哪邊（度，0 = 東西向、往東偏北為正）、中間往旁邊彎多少。 */
interface TeaPlot {
  readonly x: number;
  readonly z: number;
  readonly long: number;
  readonly wide: number;
  readonly turn: number;
  readonly bend: number;
}
const tea = (x0: number, x1: number, z0: number, z1: number, bend: number, turn = 0): TeaPlot => ({
  x: (x0 + x1) / 2,
  z: (z0 + z1) / 2,
  ...(Math.abs(turn) > 45 ? { long: z1 - z0, wide: x1 - x0 } : { long: x1 - x0, wide: z1 - z0 }),
  turn,
  bend,
});
/** 靠馬路的東西向，跟著路走；上面一階的朝著富士山；再遠的各有各的方向。 */
export const TEA_PLOTS: readonly TeaPlot[] = [
  tea(-184, -56, -43.5, 40.2, 1.6),
  tea(76.2, 200, -43.5, 40.2, -1.4),
  tea(-184, -60, -119, -51.5, 0.4, 84),
  tea(-46, 66, -119, -57, 1, 3),
  tea(78, 200, -119, -51.5, -0.4, 97),
  tea(-372, -198, -40, 38, 0.6, 78),
  tea(-352, -198, -118, -52, 2.4, 12),
  tea(214, 372, -40, 38, -0.6, 101),
  tea(214, 352, -118, -52, -2.4, -9),
  tea(-326, -23, 88.6, 190, 2.4),
  tea(-7, 326, 88.6, 190, -2.8),
  tea(-318, -196, 204, 318, 1.2, 81),
  tea(196, 322, 246, 324, -0.6, 94),
  tea(-96, 8, 262, 336, 2, 8),
  tea(-346, -266, -214, -146, 0.5, 87),
  tea(248, 330, -222, -150, 0.6, 6),
];

/** 農路：兩道輪痕、中間長草；最長的一條鋪了水泥。 */
interface Track {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly half: number;
  readonly paved?: boolean;
}
const TRACKS: readonly Track[] = [
  { from: [-405, -130], to: [415, -130], half: 4.6, paved: true },
  { from: [-191, 44], to: [-191, -130], half: 4.2 },
  { from: [207, 44], to: [207, -130], half: 4.2 },
  { from: [-15, 84], to: [-15, 262], half: 4.4 },
  { from: [-320, 197], to: [330, 197], half: 4 },
  { from: [-52, -58], to: [-56, -126], half: 2.6 },
  { from: [70, -58], to: [72, -126], half: 2.6 },
];

type Area = readonly [x0: number, x1: number, z0: number, z1: number];
/** 剪過的草。 */
const VERGES: readonly Area[] = [[-410, 420, 39.5, 46], [-410, 420, 82, 89.6], [-57.8, -53, -48, 42], [73, 77.8, -48, 42]];
/** 院子（夯實的土與碎石）：農家在上面；最後一塊在店的旁邊與後面。 */
const YARDS: readonly Area[] = [
  [-252, -198, -204, -138], [-202, -122, -228, -138], [-58, -10, -230, -178], [-42, -28, -184, -134], [6, 62, -246, -192], [23, 37, -198, -134], [92, 152, -198, -138],
  [152, 240, -220, -138], [-55, 75, -54, -27],
  [-186, -118, 201, 256], [14, 72, 201, 252], [122, 184, 201, 264],
];

/** 菜園與別的作物：翻過的土、麥子、蔥、菜，一畦一畦。 */
const CROPS: readonly { readonly area: Area; readonly color: number; readonly soil: number; readonly pitch: number; readonly across: boolean }[] = [
  { area: [-156, -84, -262, -232], color: 0x6f8a45, soil: 0x6b5641, pitch: 3.4, across: false },
  { area: [-8, 20, -180, -140], color: 0x8ea05a, soil: 0x6f5a44, pitch: 3, across: true },
  { area: [-26, -11, -166, -140], color: 0x6f8a45, soil: 0x6b5641, pitch: 2.8, across: false },
  { area: [40, 62, -180, -140], color: 0x7c9450, soil: 0x705a42, pitch: 3.2, across: false },
  { area: [66, 138, -250, -204], color: 0xb3a052, soil: 0x9a8a4a, pitch: 1.6, across: false },
  { area: [-114, -45, -168, -140], color: 0x5f7c40, soil: 0x6b5641, pitch: 3.2, across: true },
  { area: [66, 88, -196, -142], color: 0x86984f, soil: 0x6f5a44, pitch: 2.8, across: false },
  { area: [-114, -24, 202, 254], color: 0x7c9450, soil: 0x705a42, pitch: 3.6, across: false },
  { area: [76, 118, 202, 262], color: 0xada055, soil: 0x958648, pitch: 1.6, across: true },
  { area: [14, 118, 270, 334], color: 0x6d8748, soil: 0x6b5641, pitch: 4, across: false },
  { area: [-60, 60, -290, -248], color: 0x7d9250, soil: 0x74603f, pitch: 4.4, across: false },
];

const PAINT = {
  grass: linear(0x707a45),
  dry: linear(0x938a5e),
  verge: linear(0x717d49),
  soil: linear(0x5d4a35),
  trodden: linear(0x8c7a5c),
  yard: linear(0x9d9078),
  paved: linear(0xa09c90),
  woods: linear(0x4a4a2c),
} as const;

/** 從上面看的一張地圖，一層一層蓋上去：顏色，與這裡是草（1）還是土（0）。 */
class LandMap {
  readonly color: Float32Array;
  readonly grass: Float32Array;
  /** 一格的邊界歪多少（英尺）、深淺：邊界不是一刀切齊的。 */
  readonly ragged: Float32Array;
  readonly quick: Float32Array;
  readonly slow: Float32Array;

  constructor(readonly size: number) {
    const cells = size * size;
    this.color = new Float32Array(3 * cells);
    [this.grass, this.ragged, this.quick, this.slow] = [new Float32Array(cells), new Float32Array(cells), new Float32Array(cells), new Float32Array(cells)];
  }

  readonly x = (column: number): number => LAND.x0 + ((LAND.x1 - LAND.x0) * (column + 0.5)) / this.size;
  readonly z = (row: number): number => LAND.z0 + ((LAND.z1 - LAND.z0) * (row + 0.5)) / this.size;

  /** 這個範圍裡的每一格問一次。 */
  each([x0, x1, z0, z1]: Area, visit: (at: number, x: number, z: number) => void): void {
    const cell = (value: number, from: number, to: number): number => Math.min(this.size, Math.max(0, Math.floor(((value - from) / (to - from)) * this.size)));
    const [left, right] = [cell(x0, LAND.x0, LAND.x1), cell(x1, LAND.x0, LAND.x1)];
    const bottom = cell(z1, LAND.z0, LAND.z1);
    for (let row = cell(z0, LAND.z0, LAND.z1); row < bottom; row += 1) {
      for (let column = left; column < right; column += 1) {
        visit(row * this.size + column, this.x(column), this.z(row));
      }
    }
  }

  blend(at: number, paint: Rgb, share: number): void {
    for (const channel of [0, 1, 2] as const) {
      const old = this.color[3 * at + channel] ?? 0;
      this.color[3 * at + channel] = old + (paint[channel] - old) * share;
    }
  }
}

function paintMap(size: number): DataTexture {
  const [wide, broad, fine] = [createNoise(0xa1), createNoise(0xa2), createNoise(0xa3)];
  const map = new LandMap(size);
  const { grass, ragged, quick, slow } = map;
  map.each([LAND.x0, LAND.x1 + 1, LAND.z0, LAND.z1 + 1], (at, x, z) => {
    const [large, small] = [broad(x / 34, z / 34), fine(x / 5.5, z / 5.5)];
    [slow[at], quick[at], ragged[at], grass[at]] = [large, small, 1.1 * small + 0.7 * large, 0.92];
    map.blend(at, PAINT.grass, 1);
    map.blend(at, PAINT.dry, step(0.05, 0.8, 0.6 * large + 0.5 * wide(x / 90, z / 70) + 0.25 * small));
  });
  for (const { area, color, soil, pitch, across } of CROPS) {
    const [x0, x1, z0, z1] = area;
    const [plant, earth] = [linear(color), linear(soil)];
    map.each(area, (at, x, z) => {
      if (Math.min(x - x0, x1 - x, z - z0, z1 - z) > (ragged[at] ?? 0)) {
        const ridge = Math.sin(((across ? x : z) / pitch) * 2 * Math.PI);
        map.blend(at, earth, 1);
        map.blend(at, plant, step(-0.5, 0.6, ridge + 0.5 * (quick[at] ?? 0)));
        grass[at] = 0.45 + 0.3 * ridge;
      }
    });
  }
  for (const { x: middleX, z: middleZ, long, wide: broadside, bend, turn } of TEA_PLOTS) {
    const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const [reachX, reachZ] = [
      (Math.abs(cos) * long + Math.abs(sin) * broadside) / 2 + 6,
      (Math.abs(sin) * long + Math.abs(cos) * broadside) / 2 + 6,
    ];
    map.each([middleX - reachX, middleX + reachX, middleZ - reachZ, middleZ + reachZ], (at, x, z) => {
      const [dx, dz] = [x - middleX, z - middleZ];
      const along = dx * cos - dz * sin;
      const out = dx * sin + dz * cos - bend * (1 - (2 * along / long) ** 2);
      const inside = Math.min(long / 2 - Math.abs(along), broadside / 2 - Math.abs(out));
      const edge = ragged[at] ?? 0;
      if (inside > edge - 2.6) {
        // 茶列兩頭踩出來的一圈，裡面是蓋了枯葉的黑土。
        map.blend(at, PAINT.trodden, 1);
        map.blend(at, PAINT.grass, Math.max(0, 0.35 + 0.4 * (quick[at] ?? 0)));
        map.blend(at, PAINT.soil, step(-1.6, 0.8, inside - edge * 0.5));
        grass[at] = 0.35 * step(1, -1.6, inside);
      }
    });
  }
  // 人行道後面與停車場兩側的草坡、店的左右與後面。
  for (const area of VERGES) {
    const [x0, x1, z0, z1] = area;
    map.each(area, (at, x, z) => {
      const inside = Math.min(x - x0, x1 - x, z - z0, z1 - z) - 0.6 * (ragged[at] ?? 0);
      map.blend(at, PAINT.verge, step(-0.4, 0.8, inside));
      grass[at] = Math.max(grass[at] ?? 0, step(-0.4, 0.8, inside));
    });
  }
  for (const area of YARDS) {
    const [x0, x1, z0, z1] = area;
    map.each(area, (at, x, z) => {
      const inside = Math.min(x - x0, x1 - x, z - z0, z1 - z) - (ragged[at] ?? 0);
      if (inside > 0) {
        map.blend(at, PAINT.yard, step(0, 4, inside));
        grass[at] = 0.7 * step(5, 0, inside);
      }
    });
  }
  for (const { from, to, half, paved = false } of TRACKS) {
    const [ax, az] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(ax, az);
    const reach = half + 3;
    map.each([Math.min(from[0], to[0]) - reach, Math.max(from[0], to[0]) + reach, Math.min(from[1], to[1]) - reach, Math.max(from[1], to[1]) + reach], (at, x, z) => {
      const t = ((x - from[0]) * ax + (z - from[1]) * az) / long;
      const off = Math.abs(((x - from[0]) * az - (z - from[1]) * ax) / long);
      const inside = half - off;
      if (t > 0 && t < long && inside > 0.5 * (ragged[at] ?? 0) - 0.4) {
        // 兩道輪痕，中間與兩邊長草；鋪水泥的整條都是灰的。
        const rut = paved ? step(-0.2, 0.7, inside) : step(1.5, 0.5, Math.abs(off - 0.56 * half) - 0.3 * (quick[at] ?? 0)) * step(-0.4, 0.8, inside);
        map.blend(at, PAINT.grass, 1);
        map.blend(at, paved ? PAINT.paved : PAINT.trodden, rut);
        grass[at] = 0.9 * (1 - rut);
      }
    });
  }
  // 樹林底下是落葉。
  for (const [z0, z1] of [[LAND.z0, -290], [330, LAND.z1 + 1]] as const) {
    map.each([LAND.x0, LAND.x1 + 1, z0, z1], (at, _x, z) => map.blend(at, PAINT.woods, 0.85 * (z < 0 ? step(-290, -318, z) : step(330, 356, z))));
  }

  const data = new Uint8Array(4 * size * size);
  for (let at = 0; at < size * size; at += 1) {
    const light = 1 + 0.12 * (slow[at] ?? 0) + 0.1 * (quick[at] ?? 0);
    for (let channel = 0; channel < 3; channel += 1) {
      data[4 * at + channel] = 255 * Math.sqrt(Math.min(1, Math.max(0, (map.color[3 * at + channel] ?? 0) * light)));
    }
    data[4 * at + 3] = 255 * Math.min(1, Math.max(0, grass[at] ?? 0));
  }
  return paintedTexture(data, size, false);
}

/** 近看的顆粒：一格 9 ft。 */
const GRAIN_FT = 9;

/** 地面的材質：地圖給顏色（存成開根號的亮度），土與草的顆粒照地圖的 A 混。 */
function createEarthMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: once(`land ${detail}`, () => paintMap(detail === 'high' ? 768 : 448)) });
  const uGrain = { value: paintEarth(detail === 'high' ? 512 : 256) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = uGrain;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D uGrain;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        /* glsl */ `{
  vec4 land = texture2D( map, vMapUv );
  vec2 at = vMapUv * vec2( ${((LAND.x1 - LAND.x0) / GRAIN_FT).toFixed(3)}, ${((LAND.z1 - LAND.z0) / GRAIN_FT).toFixed(3)} );
  vec2 grain = texture2D( uGrain, at ).rg;
  // 再疊兩層轉了角度、放大的深淺，才看不出一格一格重複。
  float cloud = texture2D( uGrain, mat2( 0.31, 0.17, -0.17, 0.31 ) * at ).b + texture2D( uGrain, mat2( 0.07, -0.11, 0.11, 0.07 ) * at ).b - 1.0;
  // 草比較高的地方先蓋過土；曬乾的那幾塊偏黃。
  float grass = smoothstep( 0.3, 0.7, land.a + 0.5 * ( grain.g - 0.5 ) );
  vec3 dry = mix( vec3( 1.0 ), vec3( 1.0 + 0.28 * cloud, 1.0 + 0.06 * cloud, 1.0 - 0.2 * cloud ), grass );
  diffuseColor.rgb *= land.rgb * land.rgb * dry * mix( grain.r * 1.95, grain.g * 2.2, grass ) * ( 1.0 + 0.5 * cloud );
}`,
      );
  };
  material.customProgramCacheKey = () => 'teaLand';
  return material;
}

/** 一塊一塊的地：沿著 x 切開，南北照高度的折線；牆（同一個 z 寫兩次）由石頭另外砌，這裡跳過。 */
export function createLand(detail: VehicleDetail): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const scale = ftToM(1);
  /** 一塊四邊形：西南、東南、東北、西北；水平的位置是 x0、x1 與南北兩條線。 */
  const quad = (x0: number, x1: number, south: readonly [z: number, west: number, east: number], north: readonly [z: number, west: number, east: number]): void => {
    const first = positions.length / 3;
    const rise = [(south[2] - south[1] + north[2] - north[1]) / (2 * (x1 - x0)), (north[1] - south[1] + north[2] - south[2]) / (2 * (south[0] - north[0]))] as const;
    const long = Math.hypot(rise[0], 1, rise[1]);
    for (const [px, py, pz] of [[x0, south[1], south[0]], [x1, south[2], south[0]], [x1, north[2], north[0]], [x0, north[1], north[0]]] as const) {
      positions.push(px * scale, py * scale, pz * scale);
      normals.push(-rise[0] / long, 1 / long, rise[1] / long);
      uvs.push((px - LAND.x0) / (LAND.x1 - LAND.x0), (pz - LAND.z0) / (LAND.z1 - LAND.z0));
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const [west, east] = [LOT.x0 - BANK, LOT.x1 + BANK];
  const flat: readonly (readonly [number, number, Profile])[] = [
    [LAND.x0, west, NORTH], [east, LAND.x1, NORTH], [LOT.x0, LOT.x1, BEHIND], [LAND.x0, LAND.x1, SOUTH], [LOT.x0, -22.4, BESIDE], [39.1, LOT.x1, BESIDE],
  ];
  for (const [x0, x1, profile] of flat) {
    profile.slice(1).forEach(([z, y], index) => {
      const [southZ, southY] = profile[index] ?? [z, y];
      if (southZ !== z) {
        quad(x0, x1, [southZ, southY, southY], [z, y, y]);
      }
    });
  }
  // 停車場兩側的草坡；牆的北邊沒有坡，直接接過去。
  NORTH.slice(1).forEach(([z, y], index) => {
    const [southZ, southY] = NORTH[index] ?? [z, y];
    if (southZ !== z) {
      const [low, lowSouth] = z < -47 ? [y, southY] : [heightOn(BEHIND, z), heightOn(BEHIND, southZ)];
      quad(west, LOT.x0, [southZ, southY, lowSouth], [z, y, low]);
      quad(LOT.x1, east, [southZ, lowSouth, southY], [z, low, y]);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, createEarthMaterial(detail));
  mesh.name = 'teaFields:land';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
