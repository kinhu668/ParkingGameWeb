// 3-1 樓上四層停車的樓面與屋頂的邊（全部在會看穿的那一組，不能有玻璃與水痕）：預鑄水泥的胸牆、柱子、鋼索，
// 從開口看得到裡面的雙 T 樑、一排一排的日光燈與車頭朝外的車。只有從街上抬頭看得到：朝街的一面做細，
// 朝巷子的一面只做街口看得到的前面幾格，北面、西面與屋頂上面沒有鏡頭會到，只把盒子封起來。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { EAST, place, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { parkedCar, type CarShape } from './cityGarageCars';
import { grid, underLamps, type Lamps } from './cityGarageKit';
import { glowing } from './interiorKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import { AROUND, BACK, BEAM, BLUE, FRONT, INSIDE, LEFT, RIGHT, STOREY, STOREYS, TOP, TOWER } from './publicGarageKit';
import { panel, tube, type BuildingOptions } from './storefrontKit';

/** 預鑄的胸牆多高；樓板在胸牆底上面 3 ft，所以樓板邊只有 0.8 ft 高的矮緣，靠鋼索擋車。 */
const HIGH = 3.8;
const FLOOR = 3;
const PRECAST = 0xc4bdad;
const GROOVE = 0x504b42;
const SOFFIT = 0xaaa69b;
/** 朝街那一面的柱子（中心的 x）；從街上看得到裡面多深。 */
const COLUMN_XS = [LEFT + 1, -41, -21.9, -2.8, TOWER.x0 - 1] as const;
const DEPTH = 25;

/** 一台車頭朝外的車。 */
type Parked = readonly [level: number, x: number, shape: CarShape, paint: number];
/** 從開口看得到的一段樓面，照那一面的座標：x 的範圍、外牆的柱子、停的車、街上會有鏡頭的地方。 */
interface Deck {
  readonly x0: number;
  readonly x1: number;
  readonly columns: readonly number[];
  readonly cars: readonly Parked[];
  readonly eyes: readonly Vector3[];
}
const STREET: Deck = {
  x0: LEFT + 0.8,
  x1: TOWER.x0 - 0.1,
  columns: COLUMN_XS,
  cars: [
    [0, -54.6, 'crossover', 0xb4b7b5],
    [0, -34.4, 'van', 0x2c3a4c],
    [0, -15.6, 'hatch', 0x5e1c18],
    [0, 7, 'sedan', 0x82878b],
    [0, -46.4, 'sedan', 0x24272a],
    [1, -28.6, 'crossover', 0x5b5f62],
    [1, -10, 'van', 0xbdbcb5],
    [1, -50.4, 'crossover', 0x3b1f1f],
    [2, -17, 'crossover', 0x8b8f91],
    [2, 6.4, 'van', 0x31424f],
  ],
  eyes: [-60, -20, 20, 60].flatMap((x) => [[5, 12], [14.5, 34], [14.5, 20]].map(([y = 0, z = 0]) => new Vector3(x, y, z))),
};
/** 朝巷子的一面：街口看得到的一段，前面緊鄰樓梯間的一格是電梯的機房，沒有這麼深。 */
const ALLEY: Deck = {
  x0: -64,
  x1: -24,
  columns: [-80, -61.4, -42.8, -24.1],
  cars: [
    [0, -56.8, 'crossover', 0x8f2f26],
    [0, -47.3, 'sedan', 0xb9bcba],
    [0, -37.9, 'van', 0x3a4046],
    [1, -56.8, 'sedan', 0x2f4358],
    [1, -38, 'hatch', 0xa7a59d],
    [2, -47.3, 'van', 0x6d7175],
  ],
  eyes: [new Vector3(-118, 14.5, 36), new Vector3(-118, 6, 36), new Vector3(-126, 14.5, 52), new Vector3(-108, 9, 57)],
};

// ── 外牆 ─────────────────────────────────────────────────────────────────

/** 一片胸牆（朝 +Z，外面是 z = 0）：斜的下緣、兩道凹線、壓頂，雨水從壓頂流下來一條深一條淺。 */
function spandrel(side: AlleyParts, x0: number, x1: number, y: number, seed: number, cells: number): void {
  const rng = createRng(seed);
  const tones = Array.from({ length: cells + 1 }, () => rng());
  const tone = 0.93 + 0.11 * rng();
  const point = (x: number, up: number, out: number): Vector3 => new Vector3(x, y + up, out);
  side.stone.push(
    tinge(grid([x0, y + 0.55, 0], [x1 - x0, 0, 0], [0, 2.95, 0], cells, 1, PRECAST), (x, py) => tone * (1 - (0.42 * (tones[Math.round(((x - x0) / (x1 - x0)) * cells)] ?? 0) ** 3 * (py - y)) / 3.5)),
    polygons([[point(x0, 0, -0.45), point(x1, 0, -0.45), point(x1, 0.55, 0), point(x0, 0.55, 0)]], shade(PRECAST, 0.94 * tone)),
    only(block(x0, x1, y, y + 0.5, -1.1, -0.45, shade(PRECAST, 0.85)), 'down'),
    only(block(x0, x1, y + 3.5, y + HIGH, -1.1, 0.13, shade(PRECAST, 1.05)), 'front', 'up', 'down'),
    only(block(x0, x1, y, y + HIGH, -1.1, 0, shade(PRECAST, 0.8)), 'back'),
  );
  side.trim.push(panel(x0 - 0.045, x0 + 0.045, y + 0.5, y + 3.5, 0.03, 0x37332d));
}

/** 整排的凹線。 */
const grooves = (x0: number, x1: number, y: number): BufferGeometry[] => [1.28, 2.72].map((up) => panel(x0, x1, y + up, y + up + 0.075, 0.015, GROOVE));

/** 朝巷子的一面：胸牆、柱子、鋼索；街口看不到的地方，開口裡面是暗的，天花板上一排燈。 */
function alleySide(side: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [from, to] = [-TOWER.back, -BACK];
  const bays = low ? 4 : 8;
  const wide = (to - from) / bays;
  for (const [level, base] of [...STOREYS, TOP - HIGH].entries()) {
    if (low) {
      side.stone.push(only(block(from, to, base, base + HIGH, -1.1, 0, PRECAST), 'front', 'up', 'down', 'back'));
    } else {
      for (let bay = 0; bay < bays; bay += 1) {
        spandrel(side, from + bay * wide, from + (bay + 1) * wide, base, 1100 + level * 20 + bay, 4);
      }
    }
    side.trim.push(...grooves(from, to, base));
    if (base < TOP - HIGH) {
      const [open, above] = [base + HIGH, base + STOREY];
      side.stone.push(...Array.from({ length: bays }, (_, bay) => only(block(from + bay * wide - 0.9, from + bay * wide + 0.9, open, above, -1.9, -0.3, shade(PRECAST, 0.9)), 'front', 'left', 'right')));
      side.rust.push(...CABLES[low ? 'low' : 'high'].map((up) => only(block(from, to, open + up - 0.028, open + up + 0.028, -0.86, -0.8, 0x6f7473), 'front', ...(low ? [] : (['up'] as const)))));
      // 裡面的牆從上面的燈往下暗；機房的牆離燈近，亮一點。
      const lampXs = Array.from({ length: bays }, (_, bay) => from + bay * wide + 9);
      for (const [x0, x1, tone] of low ? ([[from, to, 0.07]] as const) : ([[from, ALLEY.x0, 0.24], [ALLEY.x1, to, 0.07]] as const)) {
        side.inside.push(
          tinge(glowing(panel(x0, x1, open - 0.8, above + 1.8, -13, 0), [tone, tone * 1.02, tone * 1.02]), (_x, y) => 0.45 + 0.55 * ((y - open) / (above - open))),
          glowing(only(block(x0, x1, above + 1.8, above + 2, -13, -1.1, 0), 'down'), [0.075, 0.078, 0.08]),
          ...lampXs.filter((x) => x > x0 && x < x1).map((x) => glowing(only(block(x - 4, x + 4, above + 1.1, above + 1.3, -7.4, -7, 0), 'down', 'front'), options.lampsLit ? [1.5, 1.6, 1.7] : [0.4, 0.41, 0.42])),
        );
      }
      if (!low) {
        storey(side, ALLEY, level, base, options);
      }
    }
  }
}

// ── 從街上看進去的樓面 ───────────────────────────────────────────────────

const TUBE_ZS = [-7.5, -19] as const;
/** 開口的鋼索在胸牆上面多高。 */
const CABLES = { low: [0.8, 1.7, 2.6], high: [0.5, 1.05, 1.6, 2.15, 2.7] } as const;

/** 從街上看得到的三角形才留著：背對著街的、整片被胸牆（頂在 rim）擋住的都不要。 */
function seen(piece: BufferGeometry, rim: number, eyes: readonly Vector3[]): BufferGeometry[] {
  const positions = piece.getAttribute('position');
  const corners = Array.from(piece.getIndex()?.array ?? Array.from({ length: positions.count }, (_, index) => index));
  const [normal, middle] = [new Vector3(), new Vector3()];
  const kept: number[] = [];
  for (let at = 0; at < corners.length; at += 3) {
    const face = corners.slice(at, at + 3);
    const [a = middle, b = middle, c = middle] = face.map((corner) => new Vector3().fromBufferAttribute(positions, corner));
    normal.copy(b).sub(a).cross(c.clone().sub(a));
    middle.copy(a).add(b).add(c).divideScalar(3);
    const shows = eyes.some((eye) => normal.dot(eye.clone().sub(middle)) > 0 && [a, b, c].some((corner) => corner.y + ((eye.y - corner.y) * -corner.z) / (eye.z - corner.z) > rim));
    if (shows) {
      kept.push(...face);
    }
  }
  return kept.length === 0 ? [] : [piece.setIndex(kept)];
}

function storey(roof: AlleyParts, deck: Deck, level: number, base: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, columns } = deck;
  const [floor, ceiling, wide] = [base + FLOOR, base + STOREY + 1.8, x1 - x0];
  const every = (feet: number): number => Math.round(wide / feet);
  const lampXs = columns.slice(1).map((x, index) => (x + (columns[index] ?? x)) / 2).filter((x) => x > x0);
  const lamps: Lamps = {
    at: TUBE_ZS.flatMap((z) => lampXs.flatMap((x) => [-2.4, 2.4].map((dx): Point => [x + dx, ceiling - 1.75, z]))),
    power: options.lampsLit ? 4.6 : 0,
    fill: 0.07,
    tint: [0.97, 1, 1.02],
  };
  /** 白天從開口透進來的天光：靠外面的一截比較亮。 */
  const day = (piece: BufferGeometry, more: number): BufferGeometry => tinge(underLamps(piece, lamps), (_x, _y, z) => 1 + more * Math.exp(z / 4.5));
  const structure = [
    grid([x0, ceiling, -DEPTH], [wide, 0, 0], [0, 0, DEPTH - 1], every(low ? 12.7 : 4.75), low ? 1 : 3, SOFFIT),
    grid([x0, floor, -DEPTH], [wide, 0, 0], [0, ceiling - floor, 0], every(low ? 19 : 7.6), 1, 0x8b877d),
    grid([x0, floor, -1], [0, 0, 1 - DEPTH], [0, ceiling - floor, 0], 3, 1, SOFFIT),
    grid([x1, floor, -DEPTH], [0, 0, DEPTH - 1], [0, ceiling - floor, 0], 3, 1, SOFFIT),
  ];
  // 雙 T 樑：一道一道往裡走的肋，底面與兩側。
  const [ribs, cells, half, deep, long] = [every(low ? 9.5 : 4.75), low ? 1 : level < 2 ? 3 : 2, 0.24, 1.55, DEPTH - 1.2];
  for (let rib = 0; rib < ribs; rib += 1) {
    const x = x0 + ((rib + 0.5) * wide) / ribs;
    structure.push(
      grid([x - half, ceiling - deep, -DEPTH], [2 * half, 0, 0], [0, 0, long], 1, cells, SOFFIT),
      grid([x - half, ceiling - deep, -DEPTH], [0, 0, long], [0, deep, 0], cells, 1, shade(SOFFIT, 0.94)),
      grid([x + half, ceiling - deep, -1.2], [0, 0, -long], [0, deep, 0], cells, 1, shade(SOFFIT, 0.94)),
    );
  }
  // 裡面的一排柱子，漆一截藍。
  for (const x of columns.slice(1, -1)) {
    for (const [y0, y1, color] of [[floor, floor + 3.7, BLUE], [floor + 3.7, ceiling, INSIDE]] as const) {
      structure.push(only(block(x - 0.9, x + 0.9, y0, y1, -15.4, -13.6, color), 'front', 'left', 'right'));
    }
  }
  roof.inside.push(
    ...structure.map((piece) => day(piece, 1.1)),
    ...TUBE_ZS.flatMap((z) => lampXs.map((x) => glowing(only(block(x - 3.9, x + 3.9, ceiling - 1.85, ceiling - 1.68, z - 0.2, z + 0.2, 0), 'front', 'down', ...(low ? [] : (['left', 'right'] as const))), options.lampsLit ? [2.3, 2.45, 2.55] : [0.4, 0.41, 0.42]))),
  );
  for (const [, x, shape, paint] of deck.cars.slice(0, low ? 3 : undefined).filter(([at]) => at === level)) {
    const car = parkedCar(shape, paint, { ...options, detail: deck === STREET && level === 0 ? options.detail : 'low' }, false);
    const parked = (pieces: readonly BufferGeometry[]): BufferGeometry[] => pieces.flatMap((piece) => seen(piece.translate(x, floor, -1.9), base + HIGH, deck.eyes));
    roof.inside.push(...parked(car.gloss).map((piece) => day(piece, 0.8)), ...parked(car.glow));
  }
}

/** 開口裡的柱子與鋼索。 */
function openings(roof: AlleyParts, base: number, seed: number, low: boolean): void {
  const rng = createRng(seed);
  for (const x of COLUMN_XS) {
    const tone = 0.86 + 0.1 * rng();
    roof.stone.push(panel(x - 0.95, x + 0.95, base + HIGH, base + STOREY, -0.35, shade(PRECAST, tone)), only(block(x - 0.95, x + 0.95, base + HIGH, base + STOREY, -2.1, -0.35, shade(PRECAST, 0.84 * tone)), 'left', 'right'));
  }
  for (const up of CABLES[low ? 'low' : 'high']) {
    roof.rust.push(only(block(LEFT + 1, TOWER.x0 - 1, base + HIGH + up - 0.028, base + HIGH + up + 0.028, -0.86, -0.8, 0x6f7473), 'front', 'up'));
  }
}

export function upperStoreys(roof: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  place(roof, 0, 0, FRONT, (front) => {
    for (const [level, base] of [...STOREYS, TOP - HIGH].entries()) {
      for (const [bay, x1] of COLUMN_XS.slice(1).entries()) {
        spandrel(front, bay === 0 ? LEFT : (COLUMN_XS[bay] ?? LEFT), bay === COLUMN_XS.length - 2 ? TOWER.x0 : x1, base, 700 + level * 10 + bay, low ? 4 : 18);
      }
      front.trim.push(...grooves(LEFT, TOWER.x0, base));
      if (base < TOP - HIGH) {
        openings(front, base, 900 + level, low);
        storey(front, STREET, level, base, options);
      }
    }
  });
  place(roof, EAST, RIGHT, 0, (side) => { alleySide(side, options); });
  roof.stone.push(only(block(LEFT, RIGHT, BEAM, TOP, BACK, FRONT - 1.2, shade(PRECAST, 0.9)), 'left', 'back'), only(block(LEFT, RIGHT, TOP - 1, TOP - 0.8, BACK, FRONT - 1, 0x9b968b), 'up'));
  // 屋頂那一層的燈桿：從街上看得到桿子的上半截。
  for (const x of [-46, -22, 4]) {
    roof.trim.push(tube(0.16, 0.22, 15, x, TOP - 0.8, 82, 0x4a4e50, low ? 4 : 8), only(block(x - 2.3, x + 2.3, TOP + 14.1, TOP + 14.4, 81.5, 82.5, 0x4a4e50), ...AROUND, 'up', 'down'));
  }
}
