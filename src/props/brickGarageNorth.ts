// 3-2 磚造車庫的北牆：停車時一路看著的那一面。五樘高窗、車格的號碼、禁菸牌、消防捲盤、車擋。單位是英尺，y = 0 是地面。
import { RingGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import { bent, type AlleyParts } from './alleyKit';
import { archBricks, BLACK_IRON, brickFace, dado, dadoRows, frosted, hang, oldTone, repaired, reveal, looked, roundel, SIDES, spandrel, STONE, type Arch, type Frame } from './brickGarageKit';
import { BACK, CEILING, CUT, LEFT, RIGHT, WINDOWS } from './brickGarageLayout';
import { cornerPipe, marks, stairCrack } from './brickGarageWalls';
import { extinguisher } from './garageThings';
import type { Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, mixed, only, polygons, prism, shade } from './partShapes';
import { flatNumber, lettering } from './signLetters';
import { stain, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const NORTH_WALL: Frame = { plane: 'z', at: BACK, side: 1 };
/** 窗退進牆裡多深。 */
const DEPTH = 0.9;
/** 號碼漆在車格的正中間。 */
const STALLS = [-43.7, -35.2, -24, -14, -3, 5, 15, 23, 35] as const;
/** 車擋只放在玩家的車碰不到的格子：[x、z]，靠牆那一輪的前面。 */
const WHEEL_STOPS = [[-43.7, -64], [-35.2, -64.3], [-24, -63.9], [-14, -63.4], [23, -64]] as const;

/** 一格玻璃的樣子：上面看到天，越往下越暗（對面的房子）；有幾片塗掉、有幾片換過。 */
function paneLight(row: number, rng: Rng): Rgb {
  const luck = rng();
  if (luck < 0.07) {
    return [0.24, 0.26, 0.22];
  }
  const tone = (0.66 + 0.15 * row) * (0.8 + 0.34 * rng());
  // 換過的玻璃：有的偏藍，有的是發黃的舊玻璃。
  return luck > 0.9 ? [0.62 * tone, 0.95 * tone, 1.25 * tone] : luck > 0.8 ? [1.06 * tone, 0.98 * tone, 0.74 * tone] : [0.9 * tone, 1.02 * tone, 1.12 * tone];
}

/** 一樘鋼窗：4 × 3 格，中間兩格寬兩格高的地方是推窗。拱的兩個角由牆擋掉，窗做成方的。 */
function steelWindow(roof: AlleyParts, arch: Arch, base: number, low: boolean, rng: Rng): void {
  const { x0, x1, crown } = arch;
  const z = BACK - DEPTH;
  const [columns, rows] = [4, 3];
  const [wide, high] = [(x1 - x0) / columns, (crown - base) / rows];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      roof.inside.push(frosted(x0 + column * wide, x0 + (column + 1) * wide, base + row * high, base + (row + 1) * high, paneLight(row, rng), low).translate(0, 0, z));
    }
  }
  const post = (x: number, half: number, y0: number, y1: number): void => void roof.trim.push(only(block(x - half, x + half, y0, y1, z, z + 0.14, BLACK_IRON), 'front', 'left', 'right'));
  const rail = (y: number, half: number, a: number, b: number): void => void roof.trim.push(only(block(a, b, y - half, y + half, z, z + 0.13, BLACK_IRON), 'front', 'up', 'down'));
  for (let column = 0; column <= columns; column += 1) {
    const x = x0 + column * wide;
    post(x, column % 4 === 0 ? 0.09 : 0.045, base, crown);
  }
  for (let row = 0; row < rows; row += 1) {
    rail(base + row * high, row === 0 ? 0.09 : 0.045, x0, x1);
  }
  // 推窗自己的框，粗一點。
  const [left, right, bottom, top] = [x0 + wide, x1 - wide, base, base + 2 * high];
  for (const x of [left - 0.03, right + 0.03]) {
    post(x, 0.075, bottom, top);
  }
  rail(top, 0.09, left, right);
}

/** 牆的上半截：五個拱窗。 */
function windows(roof: AlleyParts, { detail }: BuildingOptions, rng: Rng): void {
  const low = detail === 'low';
  const steps = low ? 5 : 10;
  const { look, cuts } = repaired([[-12.6, 12.4, 2.6], [24, 17.3, 3.4]], (u, y) => [oldTone(u, y), 0, 0], detail);
  const arches = WINDOWS.map(({ x0, x1, y1 }): Arch => ({ x0, x1, spring: y1 - 0.75, crown: y1 }));
  const base = WINDOWS[0]?.y0 ?? CUT;
  roof.brick.push(brickFace(NORTH_WALL, [LEFT, RIGHT], [CUT, CEILING], look, detail, { cuts, holes: arches.map(({ x0, x1, crown }) => [x0, x1, base, crown + 0.05]) }));
  for (const arch of arches) {
    const { x0, x1, spring, crown } = arch;
    roof.brick.push(looked(NORTH_WALL, spandrel(arch, crown + 0.05, steps), look), reveal(NORTH_WALL, arch, [base, (base + spring) / 2, spring], DEPTH, look, steps));
    roof.trim.push(
      archBricks(NORTH_WALL, arch, 0.68, rng, detail),
      // 石頭窗台：往外伸一點，兩頭比窗寬。
      only(block(x0 - 0.3, x1 + 0.3, base - 0.36, base - 0.01, BACK - DEPTH, BACK + 0.14, shade(STONE, 0.82 + 0.12 * rng())), 'front', 'up', 'down', 'left', 'right'),
    );
    steelWindow(roof, arch, base, low, rng);
  }
}

/** 老搪瓷牌：白底紅字，螺絲孔的四周磕掉、生鏽。 */
function noSmoking(parts: AlleyParts, options: BuildingOptions): void {
  const [x, y, half, tall, z] = [5, 6.65, 2.75, 0.62, BACK];
  const red = 0x9c1f18;
  parts.enamel.push(
    only(block(x - half, x + half, y - tall, y + tall, z, z + 0.05, 0xc9c3b2), 'front', ...SIDES, 'up', 'down'),
    lettering(signText('parking_garage', 'NO SMOKING'), { x, y: y - 0.32, z: z + 0.072, height: 0.64, depth: 0, color: red }, options.detail),
    ...[-1, 1].flatMap((side) => [
      only(block(x - half + 0.12, x + half - 0.12, y + side * (tall - 0.14) - 0.03, y + side * (tall - 0.14) + 0.03, z + 0.05, z + 0.072, red), 'front'),
      only(block(x + side * (half - 0.14) - 0.03, x + side * (half - 0.14) + 0.03, y - tall + 0.17, y + tall - 0.17, z + 0.05, z + 0.072, red), 'front'),
    ]),
  );
  const rng = createRng(0x3261);
  parts.matte.push(
    polygons(
      [[-1, -1], [-1, 1], [1, -1], [1, 1], [0.38, -1]].map(([sx = 0, sy = 0]) => {
        const center = [x + sx * (half - 0.2), y + sy * (tall - (sx === 0.38 ? 0.03 : 0.2))] as const;
        return Array.from({ length: 7 }, (_, index) => {
          const angle = (index / 7) * Math.PI * 2;
          const radius = 0.07 + 0.09 * rng();
          return new Vector3(center[0] + radius * Math.cos(angle), Math.max(y - tall, center[1] + radius * Math.sin(angle)), z + 0.094);
        });
      }),
      [0x4a2a1c, 0x3a2018, 0x55301f, 0x3a2018, 0x4a2a1c],
    ),
  );
}

/** 消防水帶的捲盤：紅色的兩片圓盤，中間繞著水帶；一根管子從上面下來接一個閥。 */
function hoseReel(parts: AlleyParts, x: number, y: number, low: boolean): void {
  const sides = low ? 10 : 22;
  const [z, red] = [BACK, 0x9c231b];
  const wheel = (radius: number, from: number, thick: number, color: number): BufferGeometry => tube(radius, radius, thick, 0, 0, 0, color, sides).rotateX(Math.PI / 2).translate(x, y, z + from);
  // 外面那一片是一圈紅邊加六根輻條，看得到裡面繞著的水帶。
  parts.trim.push(
    wheel(0.95, 0.2, 0.05, red),
    wheel(0.95, 0.66, 0.05, red),
    tinted(new RingGeometry(0.72, 0.95, sides), red).translate(x, y, z + 0.712),
    ...Array.from({ length: 6 }, (_, index) => only(block(0.15, 0.76, -0.055, 0.055, 0.67, 0.712, red), 'front', 'up', 'down').rotateZ((index * Math.PI) / 3 + 0.3).translate(x, y, z)),
    wheel(0.2, 0.68, 0.15, 0x2a2c2e),
    roundel(0.2, x, y, z + 0.832, 0x2a2c2e, low ? 8 : 12),
  );
  parts.matte.push(roundel(0.8, x, y, z + 0.64, 0x574f41, sides));
  parts.matte.push(...(low ? [0.3] : [0.26, 0.37, 0.48, 0.59]).map((from) => wheel(0.8, from, low ? 0.32 : 0.085, 0x5d5546)));
  parts.trim.push(only(block(x - 0.16, x + 0.16, y - 1.1, y + 1.1, z, z + 0.2, red), 'front', 'left', 'right', 'up', 'down'));
  parts.matte.push(pipe([[x + 0.78, y + 0.1, z + 0.45], [x + 0.84, y - 0.5, z + 0.44], [x + 0.7, y - 1.5, z + 0.36], [x + 0.62, y - 2, z + 0.34]], 0.06, 0x5d5546, low ? 4 : 7));
  parts.metal.push(
    tube(0.045, 0.085, 0.42, x + 0.62, y - 2.4, z + 0.34, 0xa8863a, low ? 5 : 9),
    // 供水管從牆裡出來：牆上一片圓蓋板，轉下來。
    pipe([...bent([[x - 0.55, CUT - 0.4, z], [x - 0.55, CUT - 0.4, z + 0.2], [x - 0.55, y + 0.2, z + 0.2]], 0.16, low ? 1 : 4), [x, y, z + 0.2]], 0.07, 0x7c2019, low ? 5 : 8),
    roundel(0.17, x - 0.55, CUT - 0.4, z + 0.02, 0x7c2019, low ? 6 : 12),
    tube(0.12, 0.12, 0.24, x - 0.55, y + 1.3, z + 0.2, 0xa8863a, low ? 5 : 9),
  );
}

/** 水泥車擋：上緣削角，前面被輪胎磨黑；兩根鋼筋釘在地上。 */
function wheelStop(parts: AlleyParts, x: number, z: number, rng: Rng): void {
  const color = shade(0xa59d8e, 0.85 + 0.2 * rng());
  const profile = prism([[-0.25, 0], [0.25, 0], [0.16, 0.44], [-0.16, 0.44]], -2.9, 2.9, color).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
  parts.stone.push(profile.rotateY(0.03 * (rng() - 0.5)).translate(x, 0, z));
  parts.matte.push(
    polygons(
      [-1.9, 1.7].map((dx) => [new Vector3(x + dx - 0.45, 0.1, z + 0.262), new Vector3(x + dx + 0.4, 0.1, z + 0.262), new Vector3(x + dx + 0.34, 0.36, z + 0.21), new Vector3(x + dx - 0.36, 0.38, z + 0.206)]),
      0x4a4640,
    ),
  );
}

export function northWall(room: AlleyParts, roof: AlleyParts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const rng = createRng(0x3260);
  const { look, cuts } = repaired([[19.4, 6.2, 3], [-30, 6.9, 3.4]], dado, detail);
  room.brick.push(brickFace(NORTH_WALL, [LEFT, RIGHT], [0, CUT], look, detail, { cuts: [cuts[0], [...cuts[1], ...dadoRows(detail)]] }));
  windows(roof, options, rng);
  // 編號漆在白牆裙的上面：停好了也看得到，不會被車頂遮住。
  for (const [index, x] of STALLS.entries()) {
    room.matte.push(flatNumber(index + 1, x, 5.05, BACK + 0.03, 0.95, mixed(0xcfc8b8, 0x8a4a3a, 0.16)));
  }
  marks(room, NORTH_WALL, [[4.4, 1.7, 3.4, 0.4, 0x55504a], [6.6, 1.2, 2.6, 0.3, 0x26221f], [14, 1.8, 3, 0.36, 0x8c1f1a], [-24.4, 1.7, 3.6, 0.4, 0x2c4a7c], [35.6, 1.9, 3, 0.4, 0x26221f]], options, rng);
  room.matte.push(stairCrack(NORTH_WALL, -7.6, 4.3, 22, -1, rng));
  noSmoking(room, options);
  // 雨水管在兩扇窗中間、兩根格柵中間；前面停著車。
  hang(room, NORTH_WALL, 22, (side) => cornerPipe(side, 0, CUT, low));
  hang(roof, NORTH_WALL, 22, (side) => cornerPipe(side, CUT, CEILING, low));
  hoseReel(room, 30.2, 5, low);
  extinguisher(room, 27.7, 3.3, BACK + 0.2, detail);
  for (const [x, z] of WHEEL_STOPS) {
    wheelStop(room, x, z, rng);
  }
  if (!low) {
    // 窗台兩頭滴下來的水痕。
    room.stains.push(...[-34, -17, 2, 20.2].map((x, index) => stain(x, 0.6, 8.96, 5, 3.6, BACK + 0.004, 70 + index)));
  }
}
