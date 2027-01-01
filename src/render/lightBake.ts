// 場地的燈光（docs/web-rollout-plan.md §8.1、§10.2）：晚上的街、車庫裡面。載入時算一次每一盞燈照到哪裡、被什麼擋住，
// 畫的時候只要查表。燈再多、畫質再低，每個像素的花費都一樣；牆、地面、車受的是同一份光。
//
// 結果有兩份：
// - 格子：場地切成小方塊，每一塊記六個方向（±X、±Y、±Z）各收到多少光；表面照法線挑三個方向混合。
//   牆很薄的房間（車庫）另外算一份細的，光才不會漏到牆的另一面。
// - 地面圖：從上往下看的一張圖，比格子細，柱子與車的影子才清楚；地面有高低的話，每一點記著自己多高。
//
// 這個檔只有計算（不碰 WebGL、不碰 DOM）；掛進著色器在 siteLight.ts。單位是英尺（關卡的座標，北是 −Z，y = 0 是柏油）。
import { Color } from 'three';
import { degToRad } from '../core/units';
import type { BuildingBlock } from '../props/storefrontKit';

export type Vec3 = readonly [x: number, y: number, z: number];

/** 一片發光的面：燈管、燈罩、招牌、櫥窗、車頭燈。畫燈具的模型自己列出來（props/siteBuildings.ts），兩邊才對得起來。 */
export interface LightPanel {
  /** 中心。 */
  readonly at: Vec3;
  /** 往哪裡照：朝下、朝上、四面八方，或水平的方向（度；0 = 北、90 = 東）。 */
  readonly facing: 'down' | 'up' | 'all' | number;
  /** 水平的那一種是 [寬, 高]；其他是 [東西, 南北]。 */
  readonly size: readonly [number, number];
  readonly color: number;
  /** 正前方 10 ft 的照度（白天的太陽大約是 4）。 */
  readonly strength: number;
  /** 光有多集中：偏離正前方的餘弦的次方。不給 = 1，越小越散，車頭燈大約 12。 */
  readonly focus?: number;
  /** 近光燈：光往下打，比燈高的地方只剩一點散光。 */
  readonly lowBeam?: boolean;
}

/** 擋光的盒子：建築的牆不轉，車跟著車頭轉（heading 0 = 長的那一邊沿著 Z）。 */
export interface LightBlock {
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly base: number;
  readonly top: number;
  readonly cos: number;
  readonly sin: number;
}

export function carBlock(x: number, z: number, headingDeg: number, width: number, length: number, base: number, top: number): LightBlock {
  const heading = degToRad(headingDeg);
  return { x, z, halfX: width / 2, halfZ: length / 2, base, top, cos: Math.cos(heading), sin: Math.sin(heading) };
}
export const wallBlock = ({ x0, x1, back, front, base = 0, top }: BuildingBlock): LightBlock =>
  carBlock((x0 + x1) / 2, (back + front) / 2, 0, x1 - x0, front - back, base, top);

/** 屋子的開口：地上的一段線（與座標軸平行，從小到大），與往外的方向。 */
export interface LightOpening {
  readonly line: readonly [x0: number, z0: number, x1: number, z1: number];
  readonly out: readonly [x: number, z: number];
  /** 白天從這裡照進來的天光：開口從多高到多高，光多強（同 LightPanel）。 */
  readonly sky?: { readonly base: number; readonly top: number; readonly strength: number };
  /** 牆多厚（英尺）。給了就只有門的正前方照得到裡面的光：站在門旁邊看不到裡面，那裡的地面照外面的光。不給 = 開口四周一樣淡掉。 */
  readonly wallFt?: number;
}

export interface LightBakeInput {
  readonly lights: readonly LightPanel[];
  readonly blocks: readonly LightBlock[];
  /** 牆很薄的房間：裡面另外算一份。 */
  readonly rooms: readonly BuildingBlock[];
  /** 整個場地：西、北、東、南，與高度。 */
  readonly area: readonly [x0: number, z0: number, x1: number, z1: number];
  readonly height: number;
  /** 場地就是一棟房子的裡面：光在牆之間來回反射，外面是天氣原本的光，從這些開口換過去。不給 = 戶外。 */
  readonly indoor?: readonly LightOpening[] | undefined;
  /** 地面多高；不給 = 平的，y = 0。 */
  readonly floorFt?: ((x: number, z: number) => number) | undefined;
  /** 一格多大、地面圖一個像素多大。 */
  readonly cellFt: number;
  readonly floorTexelFt: number;
}

/**
 * 一塊格子：最低與最高的角、每一邊幾格、一格多大；六個方向一個接一個疊在貼圖的 Y 上，從第 firstRow 列開始。
 * 不是整數格的時候，最後一格會超出最高的角。
 */
export interface LightGrid {
  readonly low: Vec3;
  readonly high: Vec3;
  readonly cells: Vec3;
  readonly cellFt: number;
  readonly firstRow: number;
}

/** RGBA，一個通道一個浮點數；size 是貼圖的寬、高、深。A 只有地面圖用：那裡的地面多高。 */
export interface LightTexels {
  readonly data: Float32Array;
  readonly size: Vec3;
}

export interface BakedLight {
  readonly texels: LightTexels;
  /** 第一塊是整個場地，後面是房間。 */
  readonly grids: readonly LightGrid[];
  readonly floor: LightTexels;
  /** 地面圖的西北角、一個像素多大。 */
  readonly floorLow: readonly [x: number, z: number];
  readonly floorTexelFt: number;
  readonly indoor: readonly LightOpening[] | undefined;
}

/** 房間裡的一格固定這麼大。 */
const ROOM_CELL_FT = 1;
/** 照度掉到這麼低就不算了；再強的燈也只算到這麼遠。 */
const FAINTEST = 0.02;
const FARTHEST_FT = 90;
/** 一片大的燈切成不超過這麼大的小塊。 */
const PATCH_FT = 12;
/** 照亮的地面反射回來的光：每 8 ft 見方當成一片朝上的燈；柏油與水泥大約反射兩成。 */
const BOUNCE_PATCH_FT = 8;
const BOUNCE_ALBEDO = 0.2;
/** 近光燈照在比燈高的地方，剩下多少。 */
const LOW_BEAM_STRAY = 0.08;
/** 房間的牆是白的，光來回反射：到處都多這麼多倍的平均照度。 */
const ROOM_FILL = 0.45;
/** 坡道上的影子：每隔大約這麼高投一次，中間的地面照遠近混合。 */
const FLOOR_STEP_FT = 1.25;
const FACES = 6;
const CHANNELS = 4;
const FLOOR_HEIGHT = 3;
/** 影子的取樣：一片燈 8 點，影子的邊緣才會軟；一個位元記一點有沒有被擋住。 */
const SHADOW_SAMPLES = 8;
const ALL_BLOCKED = 2 ** SHADOW_SAMPLES - 1;

interface Emitter {
  readonly at: Vec3;
  /** 往哪裡照；四面八方的沒有。 */
  readonly axis: Vec3 | undefined;
  /** 中心到兩條邊。 */
  readonly across: Vec3;
  readonly along: Vec3;
  readonly focus: number;
  readonly lowBeam: boolean;
  /** 1 ft 遠的照度。 */
  readonly rgb: Vec3;
  /** 有大小的燈，靠得很近也不會無限亮。 */
  readonly softSq: number;
  readonly rangeFt: number;
}

const scaled = ([x, y, z]: Vec3, by: number): Vec3 => [x * by, y * by, z * by];
/** 燈上的一點：u、v 從 −1 到 1。 */
const pointOn = ({ at, across, along }: Pick<Emitter, 'at' | 'across' | 'along'>, u: number, v: number): Vec3 => [
  at[0] + across[0] * u + along[0] * v,
  at[1] + across[1] * u + along[1] * v,
  at[2] + across[2] * u + along[2] * v,
];
const rangeOf = (rgb: Vec3): number => Math.min(FARTHEST_FT, Math.sqrt(Math.max(...rgb) / FAINTEST));

/** 一片燈切成小塊，光平分。 */
function emittersOf({ at, facing, size: [wide, high], color, strength, focus = 1, lowBeam = false }: LightPanel): Emitter[] {
  const flat = typeof facing !== 'number';
  const turn = flat ? 0 : degToRad(facing);
  const axis: Vec3 | undefined = !flat ? [Math.sin(turn), 0, -Math.cos(turn)] : facing === 'all' ? undefined : [0, facing === 'down' ? -1 : 1, 0];
  const [columns, rows] = [Math.ceil(wide / PATCH_FT), Math.ceil(high / PATCH_FT)];
  const across = scaled([Math.cos(turn), 0, Math.sin(turn)], wide / 2 / columns);
  const along = scaled(flat ? [0, 0, 1] : [0, 1, 0], high / 2 / rows);
  const { r, g, b } = new Color(color);
  // 平方反比：10 ft 的照度是 1 ft 的百分之一。
  const rgb = scaled([r, g, b], (strength * 100) / (columns * rows));
  return Array.from({ length: columns * rows }, (_, index) => ({
    at: pointOn({ at, across, along }, 2 * (index % columns) + 1 - columns, 2 * Math.floor(index / columns) + 1 - rows),
    axis,
    across,
    along,
    focus,
    lowBeam,
    rgb,
    softSq: 1 + (wide / 2 / columns) ** 2 + (high / 2 / rows) ** 2,
    rangeFt: rangeOf(rgb),
  }));
}

const smoothstep = (low: number, high: number, value: number): number => {
  const t = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return t * t * (3 - 2 * t);
};

/** 往 (dx, dy, dz) 的方向照出去，那裡是 1 ft 遠的幾倍亮（還沒算表面的角度與遮擋）。 */
function reach({ axis, focus, lowBeam, softSq, rangeFt }: Emitter, dx: number, dy: number, dz: number): number {
  const distanceSq = dx * dx + dy * dy + dz * dz;
  // 遠處平滑地收到 0，照得到的範圍才有盡頭。
  const far = distanceSq / (rangeFt * rangeFt);
  const facing = axis === undefined ? 1 : (axis[0] * dx + axis[1] * dy + axis[2] * dz) / Math.sqrt(distanceSq);
  if (far >= 1 || facing <= 0) {
    return 0;
  }
  const edge = 1 - far * far;
  const above = lowBeam ? LOW_BEAM_STRAY + (1 - LOW_BEAM_STRAY) * (1 - smoothstep(-0.02, 0.04, dy / Math.sqrt(distanceSq))) : 1;
  return ((focus === 1 ? facing : facing ** focus) * above * edge * edge) / (distanceSq + softSq);
}

/**
 * 一列格子（從西到東，離燈的 dy、dz 固定）裡，這盞燈照得到的那一段：從離燈多遠到多遠。
 * 只是先跳過一定是 0 的格子；照不到的一列，西邊會大於東邊。
 */
function litSpan({ axis, rangeFt }: Emitter, dy: number, dz: number): readonly [west: number, east: number] {
  const halfSq = rangeFt * rangeFt - dy * dy - dz * dz;
  if (halfSq <= 0) {
    return [1, 0];
  }
  const half = Math.sqrt(halfSq);
  if (axis === undefined) {
    return [-half, half];
  }
  const beside = axis[1] * dy + axis[2] * dz;
  if (axis[0] === 0) {
    return beside > 0 ? [-half, half] : [1, 0];
  }
  const front = -beside / axis[0];
  return axis[0] > 0 ? [Math.max(-half, front), half] : [-half, Math.min(half, front)];
}

/** 從 a 到 b 的線段有沒有穿過這個盒子。 */
function crosses({ x, z, halfX, halfZ, base, top, cos, sin }: LightBlock, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  // 盒子的三個方向各切出線段上的一段（0 是 a、1 是 b），三段有重疊就是穿過。平行的方向用很小的數代替 0。
  const perY = 1 / (by - ay || 1e-9);
  const midY = ((base + top) / 2 - ay) * perY;
  const spanY = Math.abs(((top - base) / 2) * perY);
  const perU = 1 / ((bx - ax) * cos + (bz - az) * sin || 1e-9);
  const midU = ((x - ax) * cos + (z - az) * sin) * perU;
  const spanU = Math.abs(halfX * perU);
  const perV = 1 / ((bz - az) * cos - (bx - ax) * sin || 1e-9);
  const midV = ((z - az) * cos - (x - ax) * sin) * perV;
  const spanV = Math.abs(halfZ * perV);
  return Math.max(0, midY - spanY, midU - spanU, midV - spanV) < Math.min(1, midY + spanY, midU + spanU, midV + spanV);
}

function contains({ x, z, halfX, halfZ, base, top, cos, sin }: LightBlock, px: number, py: number, pz: number): boolean {
  const [dx, dz] = [px - x, pz - z];
  return py > base && py < top && Math.abs(dx * cos + dz * sin) < halfX && Math.abs(dz * cos - dx * sin) < halfZ;
}

/** 擋得到這盞燈的盒子：在照得到的範圍裡，而且不是整個在燈的背後。 */
const blocksAhead = (blocks: readonly LightBlock[], { at, axis, rangeFt }: Emitter): LightBlock[] =>
  blocks.filter(({ x, z, halfX, halfZ, base, top, cos, sin }) => {
    const [dx, dz] = [x - at[0], z - at[2]];
    if (Math.hypot(dx, dz) > rangeFt + Math.hypot(halfX, halfZ)) {
      return false;
    }
    if (axis === undefined) {
      return true;
    }
    const [ax, ay, az] = axis;
    const farthest = Math.abs(ax * cos + az * sin) * halfX + Math.abs(az * cos - ax * sin) * halfZ;
    return ax * dx + az * dz + farthest + ay * ((ay > 0 ? top : base) - at[1]) > 0;
  });

/** 盒子在東西、南北方向各佔多寬（一半）。 */
const spreadX = ({ halfX, halfZ, cos, sin }: LightBlock): number => Math.abs(cos) * halfX + Math.abs(sin) * halfZ;
const spreadZ = ({ halfX, halfZ, cos, sin }: LightBlock): number => Math.abs(sin) * halfX + Math.abs(cos) * halfZ;
/** 燈與 z、燈與高度 y 之間的盒子：其他的擋不到那裡的格子。 */
const betweenZ = (blocks: readonly LightBlock[], lampZ: number, z: number): LightBlock[] =>
  blocks.filter((block) => Math.max(z, lampZ) >= block.z - spreadZ(block) && Math.min(z, lampZ) <= block.z + spreadZ(block));
const betweenY = (blocks: readonly LightBlock[], lampY: number, y: number): LightBlock[] =>
  blocks.filter(({ base, top }) => Math.max(y, lampY) >= base && Math.min(y, lampY) <= top);

function add(data: Float32Array, index: number, rgb: Vec3, by: number): void {
  data[index] = (data[index] ?? 0) + rgb[0] * by;
  data[index + 1] = (data[index + 1] ?? 0) + rgb[1] * by;
  data[index + 2] = (data[index + 2] ?? 0) + rgb[2] * by;
}

/** 走過格子裡的每一格（from 到 to，不含 to）。 */
function eachCell(from: Vec3, to: Vec3, visit: (x: number, y: number, z: number) => void): void {
  for (let z = from[2]; z < to[2]; z += 1) {
    for (let y = from[1]; y < to[1]; y += 1) {
      for (let x = from[0]; x < to[0]; x += 1) {
        visit(x, y, z);
      }
    }
  }
}

/**
 * 一塊格子裡，每一格的六個方向收到的光，加進 texels。
 * @param filled 對這一塊來說是實心的盒子：牆，加上另外算的房間
 */
function lightCells(
  { data, size }: LightTexels,
  { low, cells, cellFt, firstRow }: LightGrid,
  emitters: readonly Emitter[],
  blocks: readonly LightBlock[],
  filled: readonly LightBlock[],
): void {
  const [columns, levels, depth] = cells;
  const slot = (face: number, x: number, y: number, z: number): number => CHANNELS * (x + size[0] * (firstRow + face * levels + y + size[1] * z));
  const cell = (x: number, y: number, z: number): number => x + columns * (y + levels * z);
  /** 從 near 到 far（英尺）的那一段碰得到第幾格到第幾格（不含）。 */
  const cellsIn = (axis: 0 | 1 | 2, near: number, far: number): readonly [number, number] => [
    Math.max(0, Math.floor((near - low[axis]) / cellFt)),
    Math.min(cells[axis], Math.ceil((far - low[axis]) / cellFt)),
  ];
  let open = new Uint8Array(columns * levels * depth).fill(1);
  for (const block of filled) {
    const [x0, x1] = cellsIn(0, block.x - spreadX(block), block.x + spreadX(block));
    const [y0, y1] = cellsIn(1, block.base, block.top);
    const [z0, z1] = cellsIn(2, block.z - spreadZ(block), block.z + spreadZ(block));
    eachCell([x0, y0, z0], [x1, y1, z1], (x, y, z) => {
      if (contains(block, low[0] + (x + 0.5) * cellFt, low[1] + (y + 0.5) * cellFt, low[2] + (z + 0.5) * cellFt)) {
        open[cell(x, y, z)] = 0;
      }
    });
  }

  // 夜裡的大場地要走上千萬格，所以這裡是最直接的迴圈：不用 eachCell，整列照不到就跳過。
  for (const emitter of emitters) {
    const { at, rgb, rangeFt } = emitter;
    const [lampX, lampY, lampZ] = at;
    const near = blocksAhead(blocks, emitter);
    const faint = FAINTEST / 8 / Math.max(...rgb);
    // 相鄰的格子多半被同一個盒子擋住：先試上一次擋住的那一個。
    let last = near[0];
    const [y0, y1] = cellsIn(1, lampY - rangeFt, lampY + rangeFt);
    const [z0, z1] = cellsIn(2, lampZ - rangeFt, lampZ + rangeFt);
    for (let z = z0; z < z1; z += 1) {
      const pz = low[2] + (z + 0.5) * cellFt;
      const dz = pz - lampZ;
      const beside = betweenZ(near, lampZ, pz);
      for (let y = y0; y < y1; y += 1) {
        const py = low[1] + (y + 0.5) * cellFt;
        const dy = py - lampY;
        const [west, east] = litSpan(emitter, dy, dz);
        const [x0, x1] = cellsIn(0, lampX + west, lampX + east);
        const between = betweenY(beside, lampY, py);
        cells: for (let x = x0; x < x1; x += 1) {
          if (open[cell(x, y, z)] === 0) {
            continue;
          }
          const px = low[0] + (x + 0.5) * cellFt;
          const dx = px - lampX;
          const light = reach(emitter, dx, dy, dz);
          if (light < faint || (last !== undefined && crosses(last, px, py, pz, lampX, lampY, lampZ))) {
            continue;
          }
          for (const block of between) {
            if (crosses(block, px, py, pz, lampX, lampY, lampZ)) {
              last = block;
              continue cells;
            }
          }
          const each = light / Math.sqrt(dx * dx + dy * dy + dz * dz);
          add(data, slot(dx < 0 ? 0 : 1, x, y, z), rgb, each * Math.abs(dx));
          add(data, slot(dy < 0 ? 2 : 3, x, y, z), rgb, each * Math.abs(dy));
          add(data, slot(dz < 0 ? 4 : 5, x, y, z), rgb, each * Math.abs(dz));
        }
      }
    }
  }

  // 牆裡面的格子填成隔壁的光（往裡面兩格）：貼著牆取樣時會混到它們，不填的話牆邊多一圈黑。
  for (let round = 0; round < 2; round += 1) {
    const before = open;
    open = before.slice();
    eachCell([0, 0, 0], cells, (x, y, z) => {
      if (before[cell(x, y, z)] === 1) {
        return;
      }
      const neighbours: Vec3[] = [
        [x - 1, y, z],
        [x + 1, y, z],
        [x, y - 1, z],
        [x, y + 1, z],
        [x, y, z - 1],
        [x, y, z + 1],
      ];
      const lit = neighbours.filter(([a, b, c]) => a >= 0 && b >= 0 && c >= 0 && a < columns && b < levels && c < depth && before[cell(a, b, c)] === 1);
      if (lit.length > 0) {
        open[cell(x, y, z)] = 1;
      }
      for (const [a, b, c] of lit) {
        for (let face = 0; face < FACES; face += 1) {
          const source = slot(face, a, b, c);
          add(data, slot(face, x, y, z), [data[source] ?? 0, data[source + 1] ?? 0, data[source + 2] ?? 0], 1 / lit.length);
        }
      }
    });
  }
}

/** 盒子的 12 條邊：前四個角在底面，後四個在頂面。 */
const BOX_EDGES = [0, 1, 2, 3].flatMap((corner) => {
  const next = (corner + 1) % 4;
  return [[corner, next], [corner + 4, next + 4], [corner, corner + 4]] as const;
});

/** 一點光把盒子的影子投在高度 floorY 的地面上：每一列（z）從哪個 x 到哪個 x，交給 fill。 */
function castShadow(
  { x, z, halfX, halfZ, base, top, cos, sin }: LightBlock,
  [sx, sy, sz]: Vec3,
  floorY: number,
  [firstZ, lastZ, stepZ]: Vec3,
  fill: (row: number, west: number, east: number) => void,
): void {
  if (base >= sy || top <= floorY) {
    return;
  }
  const corners = [Math.max(base, floorY), Math.min(top, sy - 0.01)].flatMap((y) =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) => {
      const [cx, cz] = [x + u * halfX * cos - v * halfZ * sin, z + u * halfX * sin + v * halfZ * cos];
      const stretch = (sy - floorY) / (sy - y);
      return [sx + (cx - sx) * stretch, sz + (cz - sz) * stretch] as const;
    }),
  );
  const edges = BOX_EDGES.map(([from, to]) => {
    const [[x0, z0], [x1, z1]] = [corners[from] ?? [0, 0], corners[to] ?? [0, 0]];
    return { x0, z0, z1, slope: (x1 - x0) / (z1 - z0) };
  });
  const zs = corners.map((corner) => corner[1]);
  const last = Math.floor((Math.min(lastZ, Math.max(...zs)) - firstZ) / stepZ);
  for (let row = Math.max(0, Math.ceil((Math.min(...zs) - firstZ) / stepZ)); row <= last; row += 1) {
    const at = firstZ + row * stepZ;
    let west = Infinity;
    let east = -Infinity;
    for (const { x0, z0, z1, slope } of edges) {
      if (z0 > at !== z1 > at) {
        const crossing = x0 + (at - z0) * slope;
        west = Math.min(west, crossing);
        east = Math.max(east, crossing);
      }
    }
    fill(row, west, east);
  }
}

/** 影子要投在哪幾個高度，與那個高度附近的地面佔地面圖的哪幾列；平地只有一個。 */
interface FloorStep {
  readonly y: number;
  readonly stepFt: number;
  readonly first: number;
  readonly end: number;
}

function floorSteps({ data, size: [columns, rows] }: LightTexels): FloorStep[] {
  let [lowest, highest] = [Infinity, -Infinity];
  for (let index = FLOOR_HEIGHT; index < data.length; index += CHANNELS) {
    const height = data[index] ?? 0;
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  const count = Math.ceil((highest - lowest) / FLOOR_STEP_FT);
  const stepFt = count === 0 ? 1 : (highest - lowest) / count;
  return Array.from({ length: count + 1 }, (_, step) => {
    const y = lowest + step * stepFt;
    let [first, end] = [rows, 0];
    for (let index = 0; index < columns * rows; index += 1) {
      if (Math.abs((data[CHANNELS * index + FLOOR_HEIGHT] ?? 0) - y) < stepFt) {
        const row = Math.floor(index / columns);
        first = Math.min(first, row);
        end = row + 1;
      }
    }
    return { y, stepFt, first, end };
  });
}

/** 朝上的地面收到的光。 */
function lightFloor(
  { data, size: [columns, rows] }: LightTexels,
  [lowX, lowZ]: BakedLight['floorLow'],
  texelFt: number,
  emitters: readonly Emitter[],
  blocks: readonly LightBlock[],
): void {
  const column = (x: number): number => Math.min(Math.max(Math.round((x - lowX) / texelFt), 0), columns);
  const row = (z: number): number => Math.min(Math.max(Math.round((z - lowZ) / texelFt), 0), rows);
  const blocked = new Uint8Array(columns * rows);
  const steps = floorSteps({ data, size: [columns, rows, 1] });
  for (const emitter of emitters) {
    const { at, across, along, rgb, rangeFt } = emitter;
    const [wide, high] = [Math.hypot(...across), Math.hypot(...along)];
    const [us, vs] = wide > high * 3 ? [8, 1] : high > wide * 3 ? [1, 8] : [4, 2];
    const near = blocksAhead(blocks, emitter);
    const [x0, x1] = [column(at[0] - rangeFt), column(at[0] + rangeFt)];
    for (const { y, stepFt, first, end } of steps) {
      const [z0, z1] = [Math.max(row(at[2] - rangeFt), first), Math.min(row(at[2] + rangeFt), end)];
      const scan: Vec3 = [lowZ + (z0 + 0.5) * texelFt, lowZ + z1 * texelFt, texelFt];
      for (let bit = 0; bit < SHADOW_SAMPLES; bit += 1) {
        const sample = pointOn(emitter, (2 * (bit % us) + 1) / us - 1, (2 * Math.floor(bit / us) + 1) / vs - 1);
        for (const block of near) {
          castShadow(block, sample, y, scan, (z, west, east) => {
            const start = columns * (z0 + z);
            for (let index = start + Math.max(x0, column(west)); index < start + Math.min(x1, column(east)); index += 1) {
              blocked[index] = (blocked[index] ?? 0) | (1 << bit);
            }
          });
        }
      }
      for (let z = z0; z < z1; z += 1) {
        const dz = lowZ + (z + 0.5) * texelFt - at[2];
        // 地面在燈的下面，低多少每一格不同：只算低一點點，那一段才不會漏。
        const [west, east] = litSpan(emitter, -1e-6, dz);
        for (let x = column(at[0] + west); x < column(at[0] + east); x += 1) {
          const index = CHANNELS * (x + columns * z);
          const ground = data[index + FLOOR_HEIGHT] ?? 0;
          const share = 1 - Math.abs(ground - y) / stepFt;
          const dy = ground - at[1];
          let mask = blocked[x + columns * z] ?? 0;
          if (mask === ALL_BLOCKED || share <= 0 || dy >= 0) {
            continue;
          }
          let seen = SHADOW_SAMPLES;
          for (; mask !== 0; mask &= mask - 1) {
            seen -= 1;
          }
          const dx = lowX + (x + 0.5) * texelFt - at[0];
          const light = (reach(emitter, dx, dy, dz) * -dy) / Math.sqrt(dx * dx + dy * dy + dz * dz);
          add(data, index, rgb, (light * share * seen) / SHADOW_SAMPLES);
        }
        blocked.fill(0, columns * z + x0, columns * z + x1);
      }
    }
  }
}

/** 照亮的地面當成一片一片朝上的燈。 */
function bounceEmitters({ data, size: [columns, rows] }: LightTexels, [lowX, lowZ]: BakedLight['floorLow'], texelFt: number): Emitter[] {
  const step = Math.round(BOUNCE_PATCH_FT / texelFt);
  const half = BOUNCE_PATCH_FT / 2;
  const emitters: Emitter[] = [];
  for (let z = 0; z + step <= rows; z += step) {
    for (let x = 0; x + step <= columns; x += step) {
      const sum = new Float32Array(3);
      eachCell([x, 0, z], [x + step, 1, z + step], (a, _, c) => {
        const index = CHANNELS * (a + columns * c);
        add(sum, 0, [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0], 1);
      });
      // 漫反射：1 ft 遠的照度 = 照度 × 反射率 × 面積 ÷ π。
      const rgb = scaled([sum[0] ?? 0, sum[1] ?? 0, sum[2] ?? 0], (BOUNCE_ALBEDO * texelFt * texelFt) / Math.PI);
      if (rangeOf(rgb) > half) {
        const ground = data[CHANNELS * (x + step / 2 + columns * (z + step / 2)) + FLOOR_HEIGHT] ?? 0;
        const at: Vec3 = [lowX + (x + step / 2) * texelFt, ground + 0.2, lowZ + (z + step / 2) * texelFt];
        emitters.push({ at, axis: [0, 1, 0], across: [half, 0, 0], along: [0, 0, half], focus: 1, lowBeam: false, rgb, softSq: half * half, rangeFt: rangeOf(rgb) });
      }
    }
  }
  return emitters;
}

/** 房間裡的牆來回反射：平均的照度乘上一個比例，加到每一格的每個方向與地面。 */
function fillRoom(
  { data, size }: LightTexels,
  { low, high, cells, firstRow }: LightGrid,
  floor: LightTexels,
  floorLow: BakedLight['floorLow'],
  texelFt: number,
): void {
  const rows: [Vec3, Vec3] = [[0, firstRow, 0], [cells[0], firstRow + FACES * cells[1], cells[2]]];
  const slot = (x: number, row: number, z: number): number => CHANNELS * (x + size[0] * (row + size[1] * z));
  const sum = new Float32Array(3);
  eachCell(...rows, (x, row, z) => {
    const index = slot(x, row, z);
    add(sum, 0, [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0], 1);
  });
  const fill = scaled([sum[0] ?? 0, sum[1] ?? 0, sum[2] ?? 0], ROOM_FILL / (cells[0] * cells[1] * cells[2] * FACES));
  eachCell(...rows, (x, row, z) => {
    add(data, slot(x, row, z), fill, 1);
  });
  const texel = (at: number, start: number): number => Math.round((at - start) / texelFt);
  eachCell(
    [texel(low[0], floorLow[0]), 0, texel(low[2], floorLow[1])],
    [texel(high[0], floorLow[0]), 1, texel(high[2], floorLow[1])],
    (x, _, z) => {
      add(floor.data, CHANNELS * (x + floor.size[0] * z), fill, 1);
    },
  );
}

const blank = (size: Vec3): LightTexels => ({ data: new Float32Array(size[0] * size[1] * size[2] * CHANNELS), size });

/** 排好整個場地的格子與地面圖；光都還是 0，由 bakeLight 填。 */
export function layOutLight({ rooms, area: [x0, z0, x1, z1], height, indoor, floorFt, cellFt, floorTexelFt }: LightBakeInput): BakedLight {
  const siteCells: Vec3 = [Math.ceil((x1 - x0) / cellFt), Math.ceil(height / cellFt), Math.ceil((z1 - z0) / cellFt)];
  const grids: LightGrid[] = [{ low: [x0, 0, z0], high: [x1, height, z1], cells: siteCells, cellFt, firstRow: 0 }];
  let rows = FACES * siteCells[1];
  for (const room of rooms) {
    const cells: Vec3 = [Math.round((room.x1 - room.x0) / ROOM_CELL_FT), Math.round(room.top / ROOM_CELL_FT), Math.round((room.front - room.back) / ROOM_CELL_FT)];
    grids.push({ low: [room.x0, 0, room.back], high: [room.x1, room.top, room.front], cells, cellFt: ROOM_CELL_FT, firstRow: rows });
    rows += FACES * cells[1];
  }
  const floor = blank([Math.ceil((x1 - x0) / floorTexelFt), Math.ceil((z1 - z0) / floorTexelFt), 1]);
  if (floorFt !== undefined) {
    eachCell([0, 0, 0], [floor.size[0], 1, floor.size[1]], (x, _, z) => {
      floor.data[CHANNELS * (x + floor.size[0] * z) + FLOOR_HEIGHT] = floorFt(x0 + (x + 0.5) * floorTexelFt, z0 + (z + 0.5) * floorTexelFt);
    });
  }
  return { texels: blank([siteCells[0], rows, siteCells[2]]), grids, floor, floorLow: [x0, z0], floorTexelFt, indoor };
}

/** 算出整個場地的光，填進 baked。 */
export function bakeLight(input: LightBakeInput, baked = layOutLight(input)): BakedLight {
  const { lights, blocks, rooms } = input;
  const { texels, grids, floor, floorLow, floorTexelFt, indoor } = baked;
  const direct = lights.flatMap(emittersOf);
  lightFloor(floor, floorLow, floorTexelFt, direct, blocks);
  const emitters = [...direct, ...bounceEmitters(floor, floorLow, floorTexelFt)];
  grids.forEach((grid, index) => {
    lightCells(texels, grid, emitters, blocks, index === 0 ? [...blocks, ...rooms.map(wallBlock)] : blocks);
    if (index > 0 || indoor !== undefined) {
      fillRoom(texels, grid, floor, floorLow, floorTexelFt);
    }
  });
  return baked;
}
