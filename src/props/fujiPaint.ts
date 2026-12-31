// 從關卡看出去的一整圈遠景：北邊是富士山，東邊是愛鷹山那樣的矮山，西邊的山後面露出一點還有雪的高山，南邊是海對岸的半島。
// 一欄一個方向，從近到遠走一遍地形，看得到的就畫上去；遠的先畫、近的蓋過去。空氣也在這裡：越遠、越貼近地面越藍越淡。
// 山在十幾公里外，玩家怎麼開都看不出它在動，所以畫成一幅就夠了；稜線另外記下來，讓網格自己切出邊。
import { createNoise, HALF_TURN, REACH, SKYLIGHT, step, SUN, SUNLIGHT, type Relief } from './fujiRelief';

/** 眼睛的海拔、離山頂多遠（公尺）：山頂在地平線上 10.7°。 */
const EYE = 600;
const AWAY = 16_800;
/** 地球是圓的，光會折一點：遠的山沉下去多少 = 距離² ÷ 這個數。 */
const CURVE = 2 * 6_371_000 * 1.16;

/** 地平線的霾（與天空底下那一截同色）；往上的空氣藍一點。數字是場景的線性亮度。 */
export const LOW_AIR = [0.42, 0.53, 0.66] as const;
const HIGH_AIR = [0.27, 0.42, 0.66] as const;
/** 每公尺散掉多少：藍光散得最多，所以遠的暗色東西偏藍。空氣越高越薄（公尺）。 */
const THIN = [1.6e-5, 2.2e-5, 3.6e-5] as const;
const AIR_HEIGHT = 1700;
/** 早晨貼著地面的一層水氣：多厚、每公尺散掉多少。 */
const DAMP = { height: 400, thick: 3e-5 } as const;

/** 顏色存成 8 位元的 sRGB，亮度除以這個數；材質再乘回來。雪在太陽底下比 1 亮。 */
export const BRIGHTEST = 3;

/** 一幅的一段：方位從 from 到 to（弧度，0 = 正北、往東為正），高低是仰角的正切。 */
export interface Strip {
  readonly from: number;
  readonly to: number;
  readonly low: number;
  readonly high: number;
  readonly columns: number;
  readonly rows: number;
  /** 線性的顏色，由下往上一列一列。 */
  readonly color: Float32Array;
  /** 每一欄的稜線（仰角的正切）。 */
  readonly skyline: Float32Array;
}

export function createStrip(fromDeg: number, toDeg: number, low: number, high: number, columns: number, rows: number): Strip {
  const color = new Float32Array(3 * columns * rows);
  for (let at = 0; at < color.length; at += 1) {
    color[at] = LOW_AIR[at % 3] ?? 0;
  }
  return { from: (fromDeg * Math.PI) / 180, to: (toDeg * Math.PI) / 180, low, high, columns, rows, color, skyline: new Float32Array(columns).fill(low) };
}

/** 隔著空氣看：顏色直接改在 paint 裡。far 是多遠，above 是比眼睛高多少，rise 是仰角的正切。 */
function throughAir(paint: Float32Array, far: number, above: number, rise: number): void {
  const thick = far * (above > 20 ? (AIR_HEIGHT / above) * (1 - Math.exp(-above / AIR_HEIGHT)) : 1);
  const damp = DAMP.thick * (rise * far > DAMP.height ? DAMP.height / rise : far);
  const high = Math.min(1, Math.max(0, rise * 6));
  for (let channel = 0; channel < 3; channel += 1) {
    const kept = Math.exp(-thick * (THIN[channel] ?? 0) - damp);
    const low = LOW_AIR[channel] ?? 0;
    paint[channel] = (paint[channel] ?? 0) * kept + (low + ((HIGH_AIR[channel] ?? 0) - low) * high) * (1 - kept);
  }
}

/** 一欄由下往上畫：高過目前畫到的地方才看得到，中間的顏色漸變；只蓋到半格的，那一格留一半給後面的東西。 */
class Column {
  private readonly perRow: number;
  private readonly last = new Float32Array(3);
  private readonly behind = new Float32Array(3);
  private column = 0;
  private filled = 0;
  private entered = -1;
  private seen = false;
  private top = 0;

  constructor(private readonly strip: Strip) {
    this.perRow = strip.rows / (strip.high - strip.low);
  }

  start(column: number): void {
    [this.column, this.filled, this.entered, this.seen, this.top] = [column, 0, -1, false, this.strip.low];
  }

  /** 這麼高看得到嗎；看不到就記著：後面再看到的是另一道稜，顏色不要跟這一道混。 */
  shows(rise: number): boolean {
    this.seen &&= rise > this.top;
    return rise > this.top;
  }

  draw(rise: number, paint: Float32Array): void {
    const { rows, columns, color, low } = this.strip;
    const from = this.filled;
    const to = Math.min(rows, (rise - low) * this.perRow);
    for (let row = Math.floor(from); row < to; row += 1) {
      const at = 3 * (row * columns + this.column);
      if (row !== this.entered) {
        this.behind.set(color.subarray(at, at + 3));
        this.entered = row;
      }
      const [start, end] = [Math.max(row, from), Math.min(row + 1, to)];
      const t = this.seen ? ((start + end) / 2 - from) / (to - from) : 1;
      for (let channel = 0; channel < 3; channel += 1) {
        const old = this.last[channel] ?? 0;
        color[at + channel] = (color[at + channel] ?? 0) + (old + ((paint[channel] ?? 0) - old) * t - (this.behind[channel] ?? 0)) * (end - start);
      }
    }
    this.last.set(paint);
    [this.filled, this.top, this.seen] = [Math.max(from, to), rise, true];
  }

  finish(): void {
    const { skyline } = this.strip;
    skyline[this.column] = Math.max(skyline[this.column] ?? 0, this.top);
  }
}

/** 富士山。 */
export function paintMountain(strip: Strip, { angles, rings, height, color }: Relief): void {
  const column = new Column(strip);
  const paint = new Float32Array(3);
  const wide = angles + 1;
  for (let index = 0; index < strip.columns; index += 1) {
    const way = strip.from + ((strip.to - strip.from) * (index + 0.5)) / strip.columns;
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    column.start(index);
    const end = AWAY * cos + 400;
    for (let far = 3200; far < end; ) {
      const [x, z] = [far * sin, AWAY - far * cos];
      const r = Math.sqrt(x * x + z * z);
      const u = Math.min(angles - 0.001, Math.max(0, ((Math.atan2(x, z) + HALF_TURN) / (2 * HALF_TURN)) * angles));
      const v = Math.min(rings - 0.001, Math.sqrt(r / REACH) * rings);
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const at = j * wide + i;
      const [du, dv] = [u - i, v - j];
      const [a, b, c, d] = [(1 - du) * (1 - dv), du * (1 - dv), (1 - du) * dv, du * dv];
      const above = (height[at] ?? 0) * a + (height[at + 1] ?? 0) * b + (height[at + wide] ?? 0) * c + (height[at + wide + 1] ?? 0) * d - EYE - (far * far) / CURVE;
      const rise = above / far;
      if (column.shows(rise)) {
        for (let channel = 0; channel < 3; channel += 1) {
          const from = 3 * at + channel;
          paint[channel] = (color[from] ?? 0) * a + (color[from + 3] ?? 0) * b + (color[from + 3 * wide] ?? 0) * c + (color[from + 3 * wide + 3] ?? 0) * d;
        }
        throughAir(paint, far, above, rise);
        column.draw(rise, paint);
      }
      // 兩側的坡是斜斜掠過去的，走一步就跨過好幾道溝：走細一點，顏色才平均。
      const graze = (x / r) ** 4;
      far += Math.min(110, Math.max(9, 0.008 * r)) * (1 - 0.6 * graze);
    }
    column.finish();
  }
}

/** 一排山：方位（度）、多遠、多深（公尺）、稜線最高比眼睛高多少、皺褶多寬；snow 是雪線（比眼睛高多少）。 */
export interface Range {
  readonly from: number;
  readonly to: number;
  readonly far: number;
  readonly deep: number;
  readonly high: number;
  readonly fold: number;
  readonly seed: number;
  readonly snow?: number;
}

const FOREST = [0.036, 0.058, 0.032] as const;
const ROCK_SNOW = [0.8, 0.83, 0.88] as const;

/** 一排山：稜線高高低低，朝這邊的坡上一條一條的支稜與山溝。 */
export function paintRange(strip: Strip, { from, to, far, deep, high, fold, seed, snow }: Range, detail: number): void {
  const [crest, spur, crease] = [createNoise(seed), createNoise(seed + 1), createNoise(seed + 2)];
  const column = new Column(strip);
  const paint = new Float32Array(3);
  const peak = (way: number): number => {
    const [t, at] = [(way - from) / (to - from), way * 0.21];
    const jagged = 0.26 * crest(at, 0.5) + 0.17 * crest(at * 2.7, 5.5) + 0.075 * crest(at * 7.1, 9.5) + 0.034 * crest(at * 19, 14.5) + 0.016 * crest(at * 47, 21.5);
    return high * step(0, 0.3, t) * step(1, 0.7, t) * (0.62 + jagged);
  };
  /** 山坡上一點的高度：along 是沿著稜線幾公尺，t 從山腳（0）到稜線（1）。 */
  const slope = (top: number, along: number, t: number): number => {
    const s = along / fold + 0.5 * spur(along / fold / 3, 3 * t);
    const cut = 0.62 * (1 - Math.abs(spur(s, 1.4 * t + 20))) + 0.38 * (1 - Math.abs(crease(2.7 * s, 3 * t)));
    return top * t ** 1.25 * (1 - 0.5 * cut * Math.max(0, 1 - t) ** 0.7);
  };
  for (let index = 0; index < strip.columns; index += 1) {
    const turned = ((strip.from + ((strip.to - strip.from) * (index + 0.5)) / strip.columns) * 180) / Math.PI;
    // 西邊的山寫成負的角度，第二幅卻是一路往東數過 180°。
    const way = turned > to ? turned - 360 : turned;
    if (way <= from || way >= to) {
      continue;
    }
    const top = peak(way);
    const along = ((way * Math.PI) / 180) * far;
    // 往東的方向（沿著稜線）與往山裡的方向，各有多少朝著太陽。
    const turn = (way * Math.PI) / 180;
    const [sunAlong, sunIn] = [SUN.x * Math.cos(turn) + SUN.z * Math.sin(turn), SUN.x * Math.sin(turn) - SUN.z * Math.cos(turn)];
    column.start(index);
    for (let count = 0; count <= detail; count += 1) {
      const t = count / detail;
      const at = far - deep * (1 - t);
      const y = slope(top, along, t);
      const rise = (y - (at * at) / CURVE) / at;
      if (!column.shows(rise)) {
        continue;
      }
      const side = (slope(top, along + 60, t) - y) / 60;
      const up = (slope(top, along, t + 0.02) - y) / (0.02 * deep);
      const long = Math.sqrt(1 + side * side + up * up);
      const sun = Math.max(0, (SUN.y - side * sunAlong - up * sunIn) / long);
      const white = snow === undefined ? 0 : step(snow - 160, snow + 260, y + 260 * crease(along / 300, 6 * t));
      for (let channel = 0; channel < 3; channel += 1) {
        const ground = FOREST[channel] ?? 0;
        paint[channel] = (ground + ((ROCK_SNOW[channel] ?? 0) - ground) * white) * ((SUNLIGHT[channel] ?? 0) * sun + (SKYLIGHT[channel] ?? 0));
      }
      throughAir(paint, at, y, rise);
      column.draw(rise, paint);
    }
    column.finish();
  }
}

/**
 * 兩側的坡是斜斜掠過去的，相鄰的兩欄會差半步，看起來像梳子的齒：離正中央越遠，左右越混在一起。
 * 那裡的雪溝幾乎是橫的，所以不會糊掉；正中央的溝是直的，不動。
 */
export function smoothFlanks({ from, to, columns, rows, color }: Strip): void {
  const shares = Float32Array.from({ length: columns }, (_, column) => 0.25 * step(0.04, 0.13, Math.abs(from + ((to - from) * (column + 0.5)) / columns)));
  for (let row = 0; row < rows; row += 1) {
    const start = 3 * row * columns;
    for (let pass = 0; pass < 2; pass += 1) {
      const line = color.slice(start, start + 3 * columns);
      for (let at = 3; at < line.length - 3; at += 1) {
        const middle = line[at] ?? 0;
        color[start + at] = middle + ((line[at - 3] ?? 0) + (line[at + 3] ?? 0) - 2 * middle) * (shares[Math.floor(at / 3)] ?? 0);
      }
    }
  }
}

/** 山腳下早晨的薄霧：一縷一縷貼著樹林，上緣很軟。 */
export function paintMist({ from, to, low, high, columns, rows, color }: Strip, center: number, thick: number, strength: number, seed: number): void {
  const [long, short, drift] = [createNoise(seed), createNoise(seed + 1), createNoise(seed + 2)];
  for (let row = 0; row < rows; row += 1) {
    const rise = low + ((high - low) * (row + 0.5)) / rows;
    if (Math.abs(rise - center) > 3 * thick) {
      continue;
    }
    for (let column = 0; column < columns; column += 1) {
      const way = from + ((to - from) * (column + 0.5)) / columns;
      const middle = center + thick * 0.9 * drift(way * 4, 0.5);
      const body = Math.exp(-(((rise - middle) / thick) ** 2));
      const wisp = 0.5 + 0.6 * long(way * 9, rise * 260 + 3) + 0.35 * short(way * 31, rise * 620 + 9);
      const cover = strength * body * step(0.1, 1, wisp);
      const at = 3 * (row * columns + column);
      for (let channel = 0; channel < 3; channel += 1) {
        const under = color[at + channel] ?? 0;
        color[at + channel] = under + (([0.66, 0.74, 0.84][channel] ?? 0) - under) * cover;
      }
    }
  }
}

/** 稜線以上抄稜線的顏色（邊上才不會滲進別的顏色）。 */
export function extendUp({ low, high, columns, rows, color, skyline }: Strip): void {
  for (let column = 0; column < columns; column += 1) {
    const top = Math.max(0, Math.min(rows - 1, Math.floor((((skyline[column] ?? low) - low) / (high - low)) * rows) - 1));
    const from = 3 * (top * columns + column);
    for (let row = top + 1; row < rows; row += 1) {
      color.copyWithin(3 * (row * columns + column), from, from + 3);
    }
  }
}
