// 走道上剛卸下來的二十一棧板：一棧板一種貨，五袋一層、上下層交錯，有的拆了一半、有的還包著膠膜。
// 玩家貼著南邊那一排開過去：三角形都花在朝南的那一面與最上面一層；兩排中間的窄縫只要看得到有東西。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { timber } from './backyardHouses';
import { cloth } from './furnitureShapes';
import { bagPanel, bagShape, printOn, type Bag, type Grid } from './nurseryBags';
import { BLACK_PLASTIC, pickOne, sheer, stakeCard, toned, vary, type Look, type NurseryParts } from './nurseryKit';
import type { Design } from './nurseryMaterials';
import { block, only, polygons, rod, shade } from './partShapes';
import { lettering } from './signLetters';

/** 袋子上印得出來的字；字串由 nurseryYard.ts 從招牌表拿。 */
export type BagWords = Readonly<Record<'brand' | 'soil' | 'bark' | 'compost' | 'pebbles', string>>;

interface Product {
  readonly film: number;
  readonly ink: number;
  readonly thick: number;
}
const PRODUCTS: Readonly<Record<Design, Product>> = {
  soil: { film: 0x2a6133, ink: 0xcfc294, thick: 0.45 },
  bark: { film: 0x664330, ink: 0xc9b88e, thick: 0.44 },
  compost: { film: 0x25282a, ink: 0x76853c, thick: 0.43 },
  pebbles: { film: 0xf0ece2, ink: 0x2c587c, thick: 0.34 },
  raisedBed: { film: 0xbfb9a8, ink: 0x84305a, thick: 0.45 },
};

interface Load {
  readonly x: number;
  readonly design: Design;
  readonly layers: number;
  /** 最上面一層還剩幾袋。 */
  readonly left?: number;
  readonly extra?: 'wrap' | 'card' | 'sheet' | 'spill' | 'askew';
  /** 哪一層、左邊或右邊的那一袋印著字：雙數層才是長邊朝外。 */
  readonly words?: readonly (readonly [layer: number, side: -1 | 1, word: keyof BagWords])[];
}

/** 南邊一排的中心在 z = 14.05、北邊一排在 10.15；x 是關卡 JSON 的碰撞盒。 */
const SOUTH_Z = 14.05;
const NORTH_Z = 10.15;
const SOUTH: readonly Load[] = [
  { x: 24, design: 'pebbles', layers: 7, words: [[2, 1, 'pebbles'], [4, -1, 'brand']] },
  { x: 19.4, design: 'pebbles', layers: 8, left: 3, words: [[4, 1, 'pebbles']] },
  { x: 14.8, design: 'bark', layers: 7, words: [[2, 1, 'bark'], [4, -1, 'brand']] },
  { x: 10.2, design: 'bark', layers: 8, left: 2, words: [[4, -1, 'bark']] },
  { x: 5.6, design: 'soil', layers: 7, extra: 'wrap', words: [[2, -1, 'brand'], [4, 1, 'soil']] },
  { x: 1, design: 'soil', layers: 6, left: 3, extra: 'card', words: [[2, 1, 'brand'], [4, -1, 'soil']] },
  { x: -3.6, design: 'raisedBed', layers: 7, left: 4 },
  { x: -8.2, design: 'compost', layers: 8, words: [[2, 1, 'compost'], [4, -1, 'brand'], [6, 1, 'compost']] },
  { x: -12.8, design: 'compost', layers: 6, extra: 'sheet', words: [[2, -1, 'compost'], [4, 1, 'brand']] },
  { x: -17.4, design: 'soil', layers: 9, extra: 'wrap', words: [[2, 1, 'soil'], [6, -1, 'brand']] },
  { x: -22, design: 'bark', layers: 5, left: 3, extra: 'spill', words: [[2, -1, 'bark']] },
];
const NORTH: readonly Load[] = [
  { x: 24, design: 'soil', layers: 8 },
  { x: 19.4, design: 'raisedBed', layers: 8, left: 4 },
  { x: 14.8, design: 'compost', layers: 9 },
  { x: 10.2, design: 'soil', layers: 9, left: 2, extra: 'askew' },
  { x: 5.6, design: 'pebbles', layers: 9 },
  { x: 1, design: 'compost', layers: 8, extra: 'sheet' },
  { x: -3.6, design: 'soil', layers: 9, extra: 'wrap' },
  { x: -8.2, design: 'bark', layers: 9, left: 4 },
  { x: -12.8, design: 'raisedBed', layers: 8 },
  { x: -17.4, design: 'pebbles', layers: 7, left: 2, extra: 'askew' },
];

/** 柏油的高度；棧板的面。 */
const FLOOR = -0.5;
const DECK = FLOOR + 0.46;
/** 棧板 48 × 40 in 的一半。 */
const [HALF_X, HALF_Z] = [1.96, 1.63];

// ── 棧板 ─────────────────────────────────────────────────────────────────

/** 三根縱樑（外面那根看得到兩個叉車的缺口）、上面七塊板、下面五塊。front 是朝外的那一面：1 朝南、−1 朝北。 */
function pallet(parts: NurseryParts, x: number, z: number, front: 1 | -1, { detail, rng }: Look): void {
  const color = pickOne(rng, [0x7d6a52, 0x6b6052, 0x8a7355, 0x5c5247]);
  const outer = front === 1 ? 'front' : 'back';
  const [low, high] = [FLOOR + 0.055, DECK - 0.055];
  const board = (cx: number, wide: number, y0: number, y1: number, ...faces: readonly ('up' | 'left' | 'right')[]): void => {
    const [near, far] = [HALF_Z - 0.05 * rng(), HALF_Z - 0.05 * rng()];
    parts.wood.push(timber([x + cx - wide / 2, x + cx + wide / 2], [y0, y1], [z - far, z + near], shade(color, vary(rng, 0.16)), rng, outer, ...faces));
  };
  const top = detail === 'low' ? [-1.5, -0.5, 0.5, 1.5] : [-1.73, -1.16, -0.58, 0, 0.58, 1.16, 1.73];
  for (const [index, cx] of top.entries()) {
    const end = index === 0 || index === top.length - 1;
    board(cx, detail === 'low' ? 0.86 : end ? 0.46 : 0.3 + 0.08 * rng(), high, DECK, 'up', ...(detail === 'low' ? [] : (['left', 'right'] as const)));
  }
  for (const cx of detail === 'low' ? [] : [-1.73, -0.9, 0, 0.9, 1.73]) {
    board(cx, Math.abs(cx) > 1.5 ? 0.46 : 0.3, FLOOR, low, 'left', 'right');
  }
  const face = z + front * (HALF_Z - 0.03);
  const [z0, z1] = [Math.min(face, face - front * 0.125), Math.max(face, face - front * 0.125)];
  if (detail === 'low') {
    parts.wood.push(timber([x - HALF_X, x + HALF_X], [FLOOR, high], [z0, z1], shade(color, 0.8), rng, outer, 'left', 'right'));
    return;
  }
  for (const [x0, x1, from] of [[-HALF_X, -1.5, low], [-1.5, -0.75, low + 0.14], [-0.75, 0.75, low], [0.75, 1.5, low + 0.14], [1.5, HALF_X, low]] as const) {
    parts.wood.push(timber([x + x0, x + x1], [from, high], [z0, z1], color, rng, outer, 'left', 'right', ...(from > low ? (['down'] as const) : [])));
  }
  for (const cz of [z, z - front * (HALF_Z - 0.1)]) {
    parts.wood.push(timber([x - HALF_X, x + HALF_X], [low, high], [cz - 0.06, cz + 0.06], shade(color, 0.85), rng, outer, 'left', 'right'));
  }
}

// ── 袋子 ─────────────────────────────────────────────────────────────────

/** 一層五袋：兩袋沿著棧板的長邊、三袋橫過來。long 那兩袋在外側（1）或裡側（−1）；座標是棧板的，z 的正向朝外。 */
const layerOf = (long: 1 | -1): readonly { readonly x: number; readonly z: number; readonly across: boolean }[] => [
  { x: -0.985, z: 0.985 * long, across: false },
  { x: 0.985, z: 0.985 * long, across: false },
  { x: -1.3, z: -0.655 * long, across: true },
  { x: 1.3, z: -0.655 * long, across: true },
  { x: 0, z: -0.655 * long, across: true },
];

/** 疊好一棧板；回傳每一層的底在哪裡，最後一個是最上面。 */
function stack(parts: NurseryParts, z: number, front: 1 | -1, { x, design, layers, left = 5, words = [], extra }: Load, texts: BagWords, { detail, rng }: Look): number[] {
  const low = detail === 'low';
  const { film, ink, thick } = PRODUCTS[design];
  const printed = design === 'bark' ? ink : shade(design === 'pebbles' ? ink : film, 0.55);
  // 包著膠膜的疊得整齊一點，膜才包得住。
  const [snug, loose] = extra === 'wrap' ? [0.975, 0.35] : [1, 1];
  // 這一排的兩頭沒有別的棧板擋著，側面看得到。
  const alone = x === 24 || x < -17;
  let y = DECK - 0.02;
  const seams = [y];
  const lean = [0.012 * (rng() - 0.5), 0.008 * (rng() - 0.5)] as const;
  for (let layer = 0; layer < layers; layer += 1) {
    const long = layer % 2 === 0 ? 1 : -1;
    const last = layer === layers - 1;
    const tall = thick * vary(rng, 0.05);
    for (const [index, spot] of layerOf(long).entries()) {
      if (last && index >= left) {
        continue;
      }
      // 上面沒有東西壓著：最上層，與最上層沒擺滿時的下一層。
      const open = last || (layer === layers - 2 && left < 5);
      const outside = spot.z > 0;
      const word = (low ? words.slice(0, 1) : words).find(([at, side]) => at === layer && long === 1 && index === (side < 0 ? 0 : 1));
      const flip = word === undefined && rng() < 0.4 ? Math.PI : 0;
      const bag: Bag = {
        design,
        film: shade(film, vary(rng, 0.07)),
        ink,
        seed: rng(),
        at: new Vector3(x + snug * spot.x + layer * lean[0] + 0.035 * loose * (rng() - 0.5), y + (open ? 0.02 * rng() : 0), z + front * snug * spot.z + layer * lean[1] + 0.035 * loose * (rng() - 0.5)),
        turn: (spot.across ? Math.PI / 2 : front === 1 ? 0 : Math.PI) + flip + 0.05 * loose * (rng() - 0.5),
        // 比一層厚：上下兩袋互相壓進去，中間只剩一道縫。
        size: [0.985 * snug, 0.665 * snug, tall * 1.2],
        droop: [0.05 * rng(), 0.05 * rng()],
      };
      const grid: Grid = low ? 'rough' : outside && front === 1 ? 'fine' : open ? (front === 1 ? 'fine' : 'plain') : 'rough';
      const shape = bagShape(bag, grid, (center, out) => {
        if (open && out.y > (low ? 0.2 : -0.3)) {
          return true;
        }
        const [side, ahead] = [center.x - x, (center.z - z) * front];
        const facing = out.z * front;
        const sideways = Math.abs(side) > 1.62 && out.x * Math.sign(side) > 0.12;
        const forward = ahead > 1.3 && facing > 0.12;
        // 北邊那排的背面朝著車道，高出來的幾層看得到；兩頭的從後面也看得到。
        const behind = ahead < -1.3 && facing < -0.12 && (alone || (front === -1 && layer >= layers - 4));
        return forward || (sideways && (alone || (!low && ahead > 0))) || (behind && !low);
      });
      if (shape !== undefined) {
        parts.bags.push(shape);
      }
      if (word !== undefined) {
        const [, , text] = word;
        const letters = lettering(texts[text], { x: 0, y: -0.09, z: 0, height: 0.165, depth: 0, color: printed }, 'low');
        parts.enamel.push(printOn(bag, letters));
      }
    }
    // 沒有做袋子的那幾面，一層貼一片：low 的整個側面，high 的側面只有裡面那一半。沒擺滿的最上層不必擋。
    if (!last || left === 5) {
      const print = { design, film: shade(film, 0.8 * vary(rng, 0.1)), ink, seed: rng() };
      const [middle, wide] = low ? [0.1, 1.46] : [-0.78, 0.8];
      for (const side of alone ? [] : [-1, 1]) {
        parts.bags.push(bagPanel(print, new Vector3(x + 1.88 * side, y, z + middle * front), new Vector3(side, 0, 0), wide, 0.9 * tall));
      }
      if (low || (front === 1 && !alone)) {
        parts.bags.push(bagPanel(print, new Vector3(x, y, z - 1.55 * front), new Vector3(0, 0, -front), 1.88, 0.9 * tall));
      }
    }
    y += tall * (last ? 1.15 : 0.9);
    seams.push(y);
  }
  // 袋子中間看不到的地方：一塊深色的，不會從縫裡看穿。
  const core = block(x - 1.66, x + 1.66, DECK, y - thick * (left < 5 ? 1.6 : 0.7), z - 1.36, z + 1.36, low ? shade(film, design === 'pebbles' ? 0.1 : 0.3) : 0x15120f);
  parts.matte.push(only(core, 'left', 'right', 'front', 'back', 'up'));
  return seams;
}

// ── 棧板上另外的東西 ─────────────────────────────────────────────────────

/** 圓角的方框上的一圈點。 */
function outline(halfX: number, halfZ: number, radius: number, steps: number): readonly (readonly [number, number])[] {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx = 1, sz = 1], corner) =>
    Array.from({ length: steps + 1 }, (_, step) => {
      const angle = ((corner + step / steps) * Math.PI) / 2;
      return [sx * (halfX - radius) + radius * Math.cos(angle), sz * (halfZ - radius) + radius * Math.sin(angle)] as const;
    }),
  );
}

/** 膠膜：從棧板的面一圈一圈包到頂，繃在袋子鼓出來的地方上、縫那裡凹進去一點；上緣收到最上面一層的上面。 */
function wrapped(parts: NurseryParts, x: number, z: number, seams: readonly number[], { detail, rng }: Look): void {
  const low = detail === 'low';
  const rim = outline(1.99, 1.69, 0.3, low ? 1 : 3);
  const top = seams[seams.length - 1] ?? 0;
  const heights = [
    [FLOOR + 0.3, 0.985],
    ...seams.slice(0, -1).flatMap((from, index) => {
      const to = seams[index + 1] ?? from;
      return low && index % 3 !== 0 ? [] : [[from, 0.97], [(from + to) / 2, 1]];
    }),
    [top - 0.06, 0.95],
    [top + 0.03, 0.8],
  ] as const;
  const at = (u: number, v: number): Vector3 => {
    // 倒著繞，正面才朝外。
    const index = Math.round((1 - u) * rim.length) % rim.length;
    const [[px, pz], [y, out]] = [rim[index] ?? [0, 0], heights[Math.round(v * (heights.length - 1))] ?? [0, 1]];
    return new Vector3(x + px * out, y + 0.02 * Math.sin(index * 1.7), z + pz * out);
  };
  const skin = cloth(rim.length, heights.length - 1, at, 0xccd2d2, false);
  parts.sheer.push(sheer(skin, 'wrap', 0.16, (px, _py, pz) => Math.atan2(pz - z, px - x) * 1.9));
  if (!low) {
    // 沒黏好的那一頭：一條扭在一起的膜垂在轉角。
    const [ex, ez] = [x - 1.9, z + 1.62];
    const strand = [0, 0.25, 0.55, 0.9, 1.2].map((down, index): readonly [Vector3, Vector3] => {
      const [turn, wide] = [index * 1.1 + rng(), 0.05 + 0.03 * index];
      const middle = new Vector3(ex + 0.03 * index, top - 1.1 - down, ez + 0.03);
      const across = new Vector3(Math.cos(turn) * wide, 0, 0.03 * Math.sin(turn));
      return [middle.clone().sub(across), middle.clone().add(across)];
    });
    const ribbon = strand.slice(1).map(([a, b], index) => {
      const [c, d] = strand[index] ?? [a, b];
      return [a, b, d, c];
    });
    parts.sheer.push(sheer(polygons(ribbon, 0xdfe4e2), 'wrap', 0.7));
  }
}

/** 手寫的價錢：粗的麥克筆字，歪歪的。 */
function handwritten(value: string, height: number, color: number, tilt: number): BufferGeometry {
  const digits = lettering(value, { x: 0, y: 0, z: 0, height, depth: 0, color, tracking: 0.06 }, 'low');
  const positions = digits.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    const [px, py] = [positions.getX(index), positions.getY(index)];
    positions.setXYZ(index, px + 0.18 * py + 0.02 * Math.sin(py * 21), py + 0.03 * Math.sin(px * 13), 0);
  }
  return digits.rotateZ(tilt);
}

/** 插在袋子中間的木條與紙板：紅筆寫的價錢，下面一行小的劃掉的原價。 */
function priceCard(parts: NurseryParts, x: number, y: number, z: number, { detail, rng }: Look): void {
  const settle = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-0.12).rotateY(0.16).translate(x, y, z);
  parts.wood.push(settle(timber([-0.05, 0.05], [-0.7, 1.15], [-0.05, -0.01], 0xb89a6c, rng)));
  parts.matte.push(
    settle(only(block(-0.58, 0.58, 0.28, 1.16, -0.01, 0.012, 0xd6cfbb), 'front', 'back', 'left', 'right', 'up', 'down')),
    settle(handwritten('3', 0.52, 0xa3231c, 0.05).translate(-0.18, 0.5, 0.02)),
    settle(handwritten('99', 0.26, 0xa3231c, 0.05).translate(0.2, 0.76, 0.02)),
  );
  if (detail === 'high') {
    parts.matte.push(
      settle(handwritten('4 99', 0.15, 0x2a2d33, 0.03).translate(0.16, 0.36, 0.02)),
      settle(polygons([[new Vector3(-0.1, 0.41, 0.026), new Vector3(0.42, 0.45, 0.026), new Vector3(0.42, 0.475, 0.026), new Vector3(-0.1, 0.435, 0.026)]], 0xa3231c)),
    );
  }
}

/** 蓋在最上面的紙板：角翹起來、中間被雨泡軟了一塊。 */
function slipSheet(parts: NurseryParts, x: number, y: number, z: number, { detail, rng }: Look): void {
  const phase = 6 * rng();
  const sheet = cloth(
    detail === 'low' ? 2 : 12,
    detail === 'low' ? 2 : 9,
    (u, v) => {
      const [px, pz] = [(u - 0.5) * 3.72, (0.5 - v) * 3.05];
      const corner = (Math.abs(u - 0.5) * 2) ** 3 * (Math.abs(v - 0.5) * 2) ** 3;
      return new Vector3(x + px, y + 0.05 + 0.03 * Math.sin(px * 2.3 + phase) * Math.cos(pz * 2.6) + corner * (0.1 + 0.16 * Math.sin(phase + u * 5)), z + pz);
    },
    0x94754e,
  );
  // 水漬：泡過水的地方深一塊，一圈一圈的邊。
  const soaked = (px: number, pz: number): number => Math.sin(px * 1.7 + phase) + Math.sin(pz * 2.1 - phase) + 0.6 * Math.sin(px * 3.9 + pz * 3.1 + 2 * phase);
  parts.matte.push(toned(sheet, (px, _py, pz) => (soaked(px - x, pz - z) > 0.55 ? 0.66 : soaked(px - x, pz - z) > 0.2 ? 0.86 : 1) * vary(rng, 0.05)));
}

/** 破了一袋：樹皮從裂口灑出來，順著袋子的邊往下掉。 */
function spill(parts: NurseryParts, x: number, y: number, z: number, { detail, rng }: Look): void {
  const count = detail === 'low' ? 26 : 120;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let chip = 0; chip < count; chip += 1) {
    const [angle, out] = [rng() * Math.PI * 2, rng() ** 0.7];
    const at = new Vector3(x + 0.85 * out * Math.cos(angle), y + 0.24 * (1 - out) ** 1.3 + 0.02, z + 0.6 * out * Math.sin(angle));
    const [turn, tilt, long, wide] = [rng() * 6.3, 0.9 * (rng() - 0.5), 0.07 + 0.08 * rng(), 0.03 + 0.03 * rng()];
    const corner = (u: number, v: number): Vector3 => new Vector3(u * long, u * tilt * 0.05, v * wide).applyAxisAngle(new Vector3(0, 1, 0), turn).add(at);
    faces.push([corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)]);
    colors.push(shade(pickOne(rng, [0x7a4a2a, 0x5b3520, 0x93623a, 0x46281a]), vary(rng, 0.15)));
  }
  parts.matte.push(polygons(faces, colors));
}

/** 單獨放著的一袋：斜斜丟在最上面、推車上載著的。at 是袋底的中心。 */
export function looseBag(parts: NurseryParts, design: Design, at: Vector3, turn: number, { detail, rng }: Look): void {
  const { film, ink, thick } = PRODUCTS[design];
  const bag: Bag = { design, film, ink, seed: rng(), at, turn, size: [0.97, 0.66, thick], droop: [0.1, 0.06] };
  const shape = bagShape(bag, detail === 'low' ? 'rough' : 'plain', (_center, out) => out.y > -0.4);
  if (shape !== undefined) {
    parts.bags.push(shape);
  }
}

export function pallets(parts: NurseryParts, texts: BagWords, detail: VehicleDetail): void {
  const rng: Rng = createRng(0x4a02);
  const look: Look = { detail, rng };
  for (const [z, front, loads] of [[SOUTH_Z, 1, SOUTH], [NORTH_Z, -1, NORTH]] as const) {
    for (const load of loads) {
      pallet(parts, load.x, z, front, look);
      const seams = stack(parts, z, front, load, texts, look);
      const top = seams[seams.length - 1] ?? 0;
      const { thick } = PRODUCTS[load.design];
      if (load.extra === 'wrap') {
        wrapped(parts, load.x, z, seams, look);
      } else if (load.extra === 'card') {
        priceCard(parts, load.x + 0.95, top - thick, z + 0.35, look);
        stakeCard(parts, [load.x - 1.1, top + 0.2, z - 0.6], [0.5, 0.36], 0x2c6a35, look);
      } else if (load.extra === 'sheet') {
        slipSheet(parts, load.x, top + 0.03, z, look);
      } else if (load.extra === 'spill') {
        spill(parts, load.x + 0.7, top - thick + 0.03, z - 0.5, look);
      } else if (load.extra === 'askew') {
        looseBag(parts, load.design, new Vector3(load.x + 0.35, top - 0.05, z), 0.5 + 0.4 * rng(), look);
      }
    }
  }
  // 北排旁邊的走道上：拆下來的膠膜捲。
  parts.trim.push(rod([26.6, 0.14, 4.4], [27.9, 0.14, 4.7], 0.14, 0.14, 0x9fb0b2, detail === 'low' ? 6 : 10), rod([26.4, 0.14, 4.36], [28.1, 0.14, 4.74], 0.06, 0.06, BLACK_PLASTIC, 6));
}
