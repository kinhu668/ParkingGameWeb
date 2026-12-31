// 富士山的地形與它自己的顏色（還沒有空氣）：從靜岡那一側看得到的半圈，做成極座標的格子，再由 fujiPaint.ts 畫成一幅遠景。
// 長度是公尺、高度是海拔；原點在火山口的正中央，x 往東、z 往南（朝著關卡），角度從正南往東算。
import { createRng } from '../core/rng';

type Noise = (x: number, y: number) => number;

/** 有種子的二維起伏，−1…1：格子點上是亂數，中間平滑地接起來；每 cells 格（2 的次方）重複一次。 */
export function createNoise(seed: number, cells = 128): Noise {
  const rng = createRng(seed);
  const table = new Float32Array(cells * cells);
  for (let at = 0; at < table.length; at += 1) {
    table[at] = 2 * rng() - 1;
  }
  return (x, y) => {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const u = x - column;
    const v = y - row;
    const across = u * u * (3 - 2 * u);
    const down = v * v * (3 - 2 * v);
    const left = column & (cells - 1);
    const right = (column + 1) & (cells - 1);
    const top = (row & (cells - 1)) * cells;
    const bottom = ((row + 1) & (cells - 1)) * cells;
    const a = table[top + left] ?? 0;
    const b = table[top + right] ?? 0;
    const c = table[bottom + left] ?? 0;
    const d = table[bottom + right] ?? 0;
    return a + (b - a) * across + (c - a + (a - b - c + d) * across) * down;
  };
}

export const step = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** 離火山口中心多遠（公尺）→ 海拔：上面 35°，越往下越緩，拖得很長的裙擺。 */
const PROFILE = [
  [0, 3560], [250, 3600], [360, 3728], [520, 3640], [1000, 3334], [1500, 3018], [2000, 2726], [2500, 2466], [3000, 2240], [4000, 1872], [5000, 1592],
  [6000, 1372], [8000, 1052], [10_000, 838], [12_000, 690], [14_000, 580], [17_000, 480],
] as const;
/** 火山口的一圈有高有低：[角度（度）, 比平均高多少]。左邊那個尖的是最高的劍峰（3776 m）。 */
const RIM = [
  [-120, 6], [-96, -26], [-78, 26], [-64, 50], [-50, 18], [-36, -22], [-20, 4], [-6, -20], [10, -34], [22, -12], [36, -36], [54, -4], [74, 12], [92, -6], [120, 4],
] as const;

/** 折線上的值，轉折處磨圓（單調的三次曲線：不會多出鼓包）。 */
function curve(points: readonly (readonly [number, number])[]): (x: number) => number {
  const slopes = points.map(([x, y], index) => {
    const [before, after] = [points[index - 1], points[index + 1]];
    if (before === undefined || after === undefined) {
      return 0;
    }
    const [a, b] = [(y - before[1]) / (x - before[0]), (after[1] - y) / (after[0] - x)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    const index = Math.min(points.length - 2, Math.max(0, points.findIndex(([at]) => at > x) - 1));
    const [[x0, y0], [x1, y1]] = [points[index] ?? [0, 0], points[index + 1] ?? [1, 0]];
    const wide = x1 - x0;
    const t = Math.min(1, Math.max(0, (x - x0) / wide));
    const [t2, t3] = [t * t, t * t * t];
    return y0 * (2 * t3 - 3 * t2 + 1) + (slopes[index] ?? 0) * wide * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + (slopes[index + 1] ?? 0) * wide * (t3 - t2);
  };
}

/** 一座山的格子：高度與三個顏色；角度均勻、半徑是平方（山頂密、裙擺疏）。 */
export interface Relief {
  readonly angles: number;
  readonly rings: number;
  readonly height: Float32Array;
  readonly color: Float32Array;
}

/** 正南的兩側各到幾弧度、外圈的半徑。 */
export const HALF_TURN = 1.75;
export const REACH = 16_000;

/** 早晨的太陽在東南，比關卡裡的低一點、偏東一點：左邊的坡才有陰影，山溝才看得出深淺。z 往南。 */
export const SUN = { x: 0.8, y: 0.39, z: 0.456 } as const;
/** 太陽與天空的顏色。 */
export const SUNLIGHT = [1.86, 1.71, 1.46] as const;
export const SKYLIGHT = [0.25, 0.35, 0.56] as const;

/**
 * 寶永山：1707 年在右邊的山腰炸開的火口。長軸朝下坡的方向（比真的偏南一點，從這裡才看得進去），
 * 往上的那面牆又高又陡，往下的那一邊很矮；外側留下一個鼓包，下面還有兩個小火口，更下面是二子山。
 */
const BOWL = { x: 1500, z: 1190, out: [0.6, 0.8], uphill: 690, downhill: 430, across: 520, floor: 2420, rise: 650 } as const;
const BUMPS = [[2060, 940, 150, 400], [2010, 1760, -75, 290], [2330, 2290, -55, 270], [3020, 3900, 85, 260], [3420, 4380, 65, 230]] as const;

/** 顏色（線性）：雪、熔岩、紅色的火山渣、森林界線的矮木、檜木林、雜木林。 */
const SNOW = [0.93, 0.945, 0.965] as const;
/** 太陽照著的雪再亮幾成：粒雪是閃的，比白牆亮。 */
const SPARKLE = 0.62;
const LAVA = [0.1, 0.07, 0.063] as const;
const RUST = [0.165, 0.085, 0.064] as const;
const SCRUB = [0.088, 0.078, 0.046] as const;
const CEDAR = [0.022, 0.04, 0.026] as const;
const GROVE = [0.046, 0.066, 0.034] as const;

/** 寶永火口的形狀：這一點的碗有多高；不在附近就是無限高。crag 是牆上一條一條的岩脈（−1…1）。 */
function bowlHeight(x: number, z: number, crag: Noise): number {
  const [dx, dz] = [x - BOWL.x, z - BOWL.z];
  const down = dx * BOWL.out[0] + dz * BOWL.out[1];
  const across = dx * BOWL.out[1] - dz * BOWL.out[0];
  const [u, v] = [down / (down < 0 ? BOWL.uphill : BOWL.downhill), across / BOWL.across];
  const out = Math.sqrt(u * u + v * v);
  if (out > 1.5) {
    return Infinity;
  }
  const around = Math.atan2(v, u);
  const veins = step(0.25, 0.8, out) * (34 * crag(9 * around + 40, 1.3 * out) + 14 * crag(23 * around + 80, 2 * out));
  return BOWL.floor + BOWL.rise * (out * (1 + 0.06 * crag(2.2 * around + 9, 0.5))) ** 2.5 + veins;
}

/** 一格一格算出高度、日照與雪。 */
export function createRelief(angles: number, rings: number): Relief {
  const [bend, twist, broad, ribs, ravine, gully] = [createNoise(0xf0), createNoise(0xf1), createNoise(0xf2), createNoise(0xf3), createNoise(0xf4), createNoise(0xf5)];
  const [rill, scratch, patch, stand] = [createNoise(0xf6), createNoise(0xf7), createNoise(0xf8), createNoise(0xf9)];
  const [profile, rim] = [curve(PROFILE), curve(RIM)];
  const wide = angles + 1;
  const height = new Float32Array(wide * (rings + 1));
  /** 在山溝裡多深（0–1）：雪留在溝裡。寶永火口裡面記成 −1。 */
  const hollow = new Float32Array(height.length);
  const radii = Float32Array.from({ length: rings + 1 }, (_, ring) => Math.max(1, REACH * (ring / rings) ** 2));
  const turns = Float32Array.from({ length: wide }, (_, column) => HALF_TURN * ((2 * column) / angles - 1));
  const lips = turns.map((turn) => rim((turn * 180) / Math.PI));
  const [sines, cosines] = [turns.map(Math.sin), turns.map(Math.cos)];
  /** 每一道溝從不同的高度開始：不然整圈會在同一個高度一起轉彎。 */
  const starts = turns.map((turn) => 6 + 1.5 * twist(turn * 17, 70) + 0.6 * twist(turn * 43, 71));
  const wideStarts = turns.map((turn) => 1.6 * twist(turn * 7.3, 76.5));

  for (let ring = 0; ring <= rings; ring += 1) {
    const r = radii[ring] ?? 1;
    const base = profile(r);
    // 山頂的一圈與裙擺比較平；最深的溝在半山腰。
    const rough = step(330, 1500, r) * (1 - 0.78 * step(3400, 8000, r));
    const lip = Math.exp(-(((r - 360) / 230) ** 2));
    const swell = 45 * step(900, 3000, r);
    // 溝越往下越長、越窄；最細的那兩種在山頂附近還沒刻出來。
    const run = Math.log2(1 + r / 300);
    const narrow = r / 1700;
    const cut = step(400, 1700, r);
    for (let column = 0; column < wide; column += 1) {
      const turn = turns[column] ?? 0;
      const at = ring * wide + column;
      // 溝往下彎彎曲曲，粗的細的疊在一起；東側蓋著火山砂，比較平。
      const way = turn + 0.05 * bend(turn * 2.3 + 40, r / 1800) + 0.017 * twist(turn * 9 + 60, r / 560);
      const start = run + (starts[column] ?? 0);
      const smooth = 1 - 0.42 * step(0.45, 1.5, turn);
      const deep = Math.max(0, 1 - (1.9 + narrow) * Math.abs(ribs(way * 5.1 + 30, 0.4 * run + (wideStarts[column] ?? 0))));
      const middle = Math.max(0, 1 - (1.7 + narrow) * Math.abs(ravine(way * 11.3 + 50, 1.3 * start)));
      const small = Math.max(0, 1 - (1.8 + 0.6 * narrow) * Math.abs(gully(way * 24 + 90, 2.1 * start)));
      const fine = Math.max(0, 1 - 2 * Math.abs(rill(way * 51 + 120, 3.4 * start)));
      const carved = 92 * deep * deep + 54 * middle * middle + cut * (25 * small * small + 10 * fine);
      let y = base + lip * (lips[column] ?? 0) + swell * broad(turn * 1.5 + 20, r / 4200) - rough * smooth * carved;
      let inside = Math.min(1, 0.34 * deep ** 3 + 0.42 * middle ** 3 + cut * (0.36 * small + 0.22 * fine));
      const [x, z] = [r * (sines[column] ?? 0), r * (cosines[column] ?? 0)];
      if (x > 600 && z > 0 && r < 6200) {
        for (const [bx, bz, rise, size] of BUMPS) {
          const away = ((x - bx) ** 2 + (z - bz) ** 2) / (size * size);
          y += away < 6 ? rise * Math.exp(-away) : 0;
        }
        const bowl = r < 3000 ? bowlHeight(x, z, twist) : Infinity;
        if (bowl < y) {
          [y, inside] = [bowl, -1];
        }
      }
      height[at] = y;
      hollow[at] = inside;
    }
  }

  /** 寶永火口裡面：往太陽的方向看出去，被鼓包擋住的在影子裡。 */
  const shaded = (x: number, z: number, y: number): boolean => {
    for (let far = 60; far < 900; far += 60) {
      const [px, pz] = [x + SUN.x * far, z + SUN.z * far];
      const column = Math.round(((Math.atan2(px, pz) + HALF_TURN) / (2 * HALF_TURN)) * angles);
      const ring = Math.round(Math.sqrt(Math.sqrt(px * px + pz * pz) / REACH) * rings);
      if ((height[ring * wide + column] ?? 0) > y + SUN.y * far + 8) {
        return true;
      }
    }
    return false;
  };

  const color = new Float32Array(3 * height.length);
  for (let ring = 1; ring < rings; ring += 1) {
    const r = Math.max(60, radii[ring] ?? 0);
    const run = (radii[ring + 1] ?? 0) - (radii[ring - 1] ?? 0);
    const arc = (4 * HALF_TURN * r) / angles;
    for (let column = 1; column < angles; column += 1) {
      const turn = turns[column] ?? 0;
      const at = ring * wide + column;
      const y = height[at] ?? 0;
      const [sin, cos] = [sines[column] ?? 0, cosines[column] ?? 0];
      const down = ((height[at + wide] ?? 0) - (height[at - wide] ?? 0)) / run;
      // 橫向的起伏加強一點：遠看才有一條一條的稜。
      const side = (1.35 * ((height[at + 1] ?? 0) - (height[at - 1] ?? 0))) / arc;
      const long = Math.sqrt(1 + down * down + side * side);
      const crater = (hollow[at] ?? 0) < 0;
      const facing = (SUN.y - down * (SUN.x * sin + SUN.z * cos) - side * (SUN.x * cos - SUN.z * sin)) / long;
      const sun = facing <= 0 || (crater && shaded(r * sin, r * cos, y)) ? 0 : facing;
      const deep = crater ? 0.1 : (hollow[at] ?? 0);
      const streak = scratch(turn * 92 + 70, r / 330);
      const blotch = patch(turn * 13 + 30, r / 1500);

      // 雪：溝裡留得最低，稜上早就化了；西側照不到太陽，留得多一點。越往下越碎。
      const line = 2610 - 640 * deep + 160 * blotch + 110 * streak - 90 * step(0.2, -1.4, turn) + 90 * step(0.7, 1.7, turn) + (crater ? 260 : 0);
      const bare = step(0.25, 0.85, streak - 1.3 * deep + 0.3) * step(3150, 2600, y) * 0.6;
      const snow = step(-55, 60, y - line) * (1 - bare) * (1 - 0.8 * step(1.45, 2.3, long));

      // 沒有雪的地方：上面是熔岩，再下去是矮木，然後是森林；森林在稜上長得高，溝裡是崩下來的石頭。
      const rust = crater ? 0.75 : step(-0.1, 0.7, blotch) * step(2500, 3100, y);
      const trees = step(-150, 150, 2180 - 190 * deep + 150 * blotch - y);
      const scrub = step(-120, 120, 2380 + 130 * blotch - y);
      // 森林：檜木林與雜木林一塊一塊，樹冠細細的明暗。
      const grain = stand(turn * 150 + 200, r / 260);
      const leafy = step(-0.15, 0.6, stand(turn * 41 + 10, r / 1100) + 0.35 * grain + 0.5 * step(1700, 1000, y) - 0.25);
      const mottle = 1 + 0.16 * streak + 0.14 * blotch + 0.3 * grain * trees;
      const sky = (0.55 + 0.45 / long) * (1 - 0.35 * deep);
      for (let channel = 0; channel < 3; channel += 1) {
        let ground = (LAVA[channel] ?? 0) + ((RUST[channel] ?? 0) - (LAVA[channel] ?? 0)) * rust;
        ground += ((SCRUB[channel] ?? 0) - ground) * scrub;
        ground += ((CEDAR[channel] ?? 0) + ((GROVE[channel] ?? 0) - (CEDAR[channel] ?? 0)) * leafy - ground) * trees;
        const paint = ground * mottle * (1 - snow) + (SNOW[channel] ?? 0) * snow;
        color[3 * at + channel] = paint * ((SUNLIGHT[channel] ?? 0) * sun * (1 + SPARKLE * snow) + (SKYLIGHT[channel] ?? 0) * sky);
      }
    }
  }
  // 邊上的一圈沒有鄰居，照抄裡面那一格。
  for (let ring = 0; ring <= rings; ring += 1) {
    const inner = Math.min(rings - 1, Math.max(1, ring)) * wide;
    for (const column of ring === inner / wide ? [0, angles] : turns.keys()) {
      const from = 3 * (inner + Math.min(angles - 1, Math.max(1, column)));
      color.copyWithin(3 * (ring * wide + column), from, from + 3);
    }
  }
  return { angles, rings, height, color };
}
