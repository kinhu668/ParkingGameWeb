// 5-6 巷子西側的稻荷小神社（towerWest.ts）：車一開始就停在它旁邊。石頭的玉垣、三座朱紅的鳥居、兩排旗子、一對圍著紅巾的石狐。
// 後面的社殿、樹與手水在 towerWestHall.ts。座標：原點是空地正面的中間，x 往北，朝 +Z 是巷子，y = 0 是柏油，地面高 GROUND。單位是英尺。
import { PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { fade } from './hinodeMartSigns';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { flowerBush, type Span } from './mainSouthKit';
import { block, only, polygons, rod, shade, type Point } from './partShapes';
import { crate, post, slab } from './plazaStores';
import type { Shop } from './riverShopsKit';
import { disc, tube } from './storefrontKit';
import { sticker } from './towerLaneKit';
import { weather } from './towerLaneSigns';

export const [GROUND, HALF, BACK] = [0.49, 14.7, -29.5];
const [VERMILION, INK_BLACK, GRANITE, STRAW] = [0xc23a22, 0x211d1c, 0xaaa79c, 0xc9b27c];

// ── 地面與玉垣 ───────────────────────────────────────────────────────────

/** 踩實的砂地、花崗石的邊、一條三塊石板寬的參道；靠邊有一點青苔。 */
function yardGround({ parts, low }: Shop): void {
  const rng = createRng(0x1a41);
  parts.stone.push(only(block(-HALF, HALF, 0, GROUND, BACK, -0.6, 0xb5a78c), 'up', 'left', 'right'));
  for (let x = -HALF; x < HALF - 0.1; x += low ? 2 * HALF : 3.27) {
    parts.stone.push(only(block(x + 0.01, Math.min(HALF, x + (low ? 2 * HALF : 3.27)) - 0.01, 0, GROUND + 0.02, -0.66, -0.03, shade(GRANITE, 0.9 + 0.16 * rng())), 'front', 'up'));
  }
  const [path, long] = [2.62, 1.95];
  for (let z = -0.72; z > -19; z -= long) {
    for (const [from, to] of low ? [[-path, path]] as const : [[-path, -path / 3], [-path / 3, path / 3], [path / 3, path]] as const) {
      const depth = low ? long : long - 0.04;
      parts.stone.push(only(block(from + 0.02, to - 0.02, GROUND, GROUND + 0.05, z - depth, z, shade(0xa8a598, 0.88 + 0.2 * rng())), 'up', 'front', 'left', 'right'));
    }
  }
  if (!low) {
    for (let patch = 0; patch < 34; patch += 1) {
      const side = rng() < 0.5 ? -1 : 1;
      const [x, z, r] = [side * (path + 0.2 + (rng() < 0.4 ? 0.5 * rng() : 10.5 * rng())), -1.2 - 27 * rng(), 0.18 + 0.5 * rng()];
      parts.stone.push(disc(r, 0, 0, 0, rng() < 0.6 ? 0x7d8453 : 0x9a8d70, 7).scale(1.4, 1, 0.8).rotateY(3 * rng()).translate(x, GROUND + 0.012 + 0.002 * patch, z));
    }
  }
}

const carved = (text: string): SignPainter => (pen, w, h) => {
  fillBox(pen, '#a5a298', 0, 0, w, h);
  write(pen, text, [w * 0.12, h * 0.04, w * 0.76, h * 0.92], { color: '#8c2c20', font: 'mincho', vertical: true });
  weather(pen, w, h, text.length * 7, 0.9);
};
/** 玉垣的每一根石柱都是人家捐的，刻著誰捐的。 */
const DONORS = ['奉納', '町会', '氏子中', '世話人', '商店会'].map(carved);
const GATE_POSTS = ['奉献稲荷神社', '家内安全'].map(carved);

/** 一段玉垣：石頭的底座、一根一根的方柱、穿過去的兩道橫桿；靠門口的那根比較高。 */
function stoneFence(shop: Shop, [from, to]: Span, gateAt: number): void {
  const { parts, low } = shop;
  const [middle, half, top] = [-0.62, 0.25, 3.72];
  const rng = createRng(Math.round(from * 10) + 90);
  parts.stone.push(crate(from, to, 0, 0.86, middle - 0.29, middle + 0.29, shade(GRANITE, 0.92)));
  for (const y of [1.45, 2.75]) {
    parts.stone.push(only(block(from + 0.2, to - 0.2, y, y + 0.32, middle - 0.11, middle + 0.11, shade(GRANITE, 0.95)), 'front', 'back', 'up', 'down'));
  }
  const count = Math.round((to - from) / 0.94);
  for (let index = 0; index <= count; index += 1) {
    const at = from + half + ((to - from - 2 * half) * index) / count;
    const gate = Math.abs(at - gateAt) < 0.5;
    const [wide, high, tone] = [gate ? 0.29 : 0.235, gate ? 4.5 : top, shade(GRANITE, 0.88 + 0.2 * rng())];
    const x = gate ? at + Math.sign(from + to) * 0.04 : at;
    parts.stone.push(only(block(x - wide, x + wide, 0.86, high, middle - wide, middle + wide, tone), 'front', 'left', 'right', ...(low ? [] : (['back'] as const))));
    // 頂上磨成淺淺的四面錐。
    const apex = new Vector3(x, high + 0.12, middle);
    const corner = (dx: number, dz: number): Vector3 => new Vector3(x + dx * wide, high, middle + dz * wide);
    parts.stone.push(polygons(
      [[corner(-1, 1), corner(1, 1), apex], [corner(1, 1), corner(1, -1), apex], [corner(1, -1), corner(-1, -1), apex], [corner(-1, -1), corner(-1, 1), apex]], shade(tone, 1.05),
    ));
    if (gate) {
      sticker(shop, [0.42, 2.9], flat([0.42, 2.9], [x, 2.75, middle + wide + 0.02]), GATE_POSTS[from < 0 ? 0 : 1] ?? carved('奉納'), 80);
    } else if (!low || index % 2 === 0) {
      sticker(shop, [0.32, 1.5], flat([0.32, 1.5], [x, 2.62, middle + wide + 0.02]), DONORS[(index * 3 + (from < 0 ? 0 : 2)) % 5] ?? carved('奉納'), 64);
    }
  }
}

// ── 鳥居 ─────────────────────────────────────────────────────────────────

/** 兩端往上翹的橫樑：斷面 [z, y] 從前面的下緣開始往上繞一圈，順著 x 拉過去；兩端的切口上寬下窄。 */
function curvedBeam(half: number, y: number, section: readonly Span[], rise: number, color: number, low: boolean): BufferGeometry {
  const steps = low ? 4 : 14;
  const ring = (step: number): Vector3[] => {
    const x = half * ((2 * step) / steps - 1);
    const end = step === 0 ? -1 : step === steps ? 1 : 0;
    return section.map(([z, dy]) => new Vector3(x + end * dy * 0.42, y + dy + rise * Math.abs(x / half) ** 2.6, z));
  };
  const faces: Vector3[][] = [ring(0), ring(steps).reverse()];
  for (let step = 0; step < steps; step += 1) {
    const [near, far] = [ring(step), ring(step + 1)];
    near.forEach((corner, index) => {
      const next = (index + 1) % near.length;
      faces.push([corner, far[index] ?? corner, far[next] ?? corner, near[next] ?? corner]);
    });
  }
  return polygons(faces, color);
}

/** 折成閃電形的白紙：一折壓一折，中間那一折往後退，在陰影裡。 */
export function paperStreamer(x: number, y: number, z: number, size: number): BufferGeometry {
  const fold = (index: number): Vector3[] => {
    const [left, top, back] = [x + (index % 2 === 0 ? 0 : 0.27) * size - 0.3 * size, y - index * 0.4 * size, z - 0.03 * (index % 2)];
    return [
      new Vector3(left, top - 0.62 * size, back), new Vector3(left + 0.46 * size, top - 0.44 * size, back), new Vector3(left + 0.46 * size, top, back),
      new Vector3(left, top - 0.18 * size, back),
    ];
  };
  return polygons([0, 1, 2].flatMap((index) => [fold(index), [...fold(index)].reverse()]), [0xe9e6dc, 0xe9e6dc, 0xc9c5ba, 0xc9c5ba, 0xe4e0d5, 0xe4e0d5]);
}

const plaqueText: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1d1a19', 0, 0, w, h);
  [pen.strokeStyle, pen.lineWidth] = ['#c9a24a', w * 0.05];
  pen.strokeRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
  write(pen, '稲荷神社', [w * 0.2, h * 0.08, w * 0.6, h * 0.84], { color: '#e8c56a', font: 'mincho', vertical: true });
};

interface Gate {
  readonly z: number;
  /** 柱心離中間多遠、柱子的半徑、柱頂多高。 */
  readonly half: number;
  readonly radius: number;
  readonly high: number;
}
/** 明神鳥居：微微內傾的柱子踩在黑色的根上，貫穿過柱子、兩頭打著楔子，最上面是黑的笠木。 */
function torii(shop: Shop, { z, half, radius, high }: Gate): void {
  const { parts, low } = shop;
  const [sides, scale] = [low ? 7 : 20, high / 9.75];
  const [lean, tie] = [0.16 * scale, high - 1.75 * scale];
  for (const side of [-1, 1]) {
    const at = (y: number): number => side * (half - (lean * y) / high);
    parts.trim.push(rod([at(0), GROUND, z], [at(high), high, z], radius, radius * 0.86, VERMILION, sides));
    parts.trim.push(rod([at(0), GROUND, z], [at(0.95), GROUND + 0.95 * scale, z], radius * 1.09, radius * 1.07, INK_BLACK, sides));
    parts.trim.push(tube(radius * 1.12, radius * 1.02, 0.16 * scale, at(high), high - 0.16 * scale, z, VERMILION, sides));
    // 楔子：貫在柱子的兩側。
    for (const dx of [-1, 1]) {
      parts.trim.push(slab(
        at(tie) + dx * (radius + 0.13) - 0.12, at(tie) + dx * (radius + 0.13) + 0.12, tie + 0.28 * scale, tie + 0.42 * scale, z - 0.24 * scale, z + 0.24 * scale,
        shade(VERMILION, 0.86),
      ));
    }
  }
  const thick = 0.19 * scale;
  parts.trim.push(block(-half - 1.02 * scale, half + 1.02 * scale, tie - 0.27 * scale, tie + 0.28 * scale, z - thick, z + thick, VERMILION));
  const span = half + 1.72 * scale;
  const [d, e] = [0.42 * scale, 0.56 * scale];
  parts.trim.push(curvedBeam(span - 0.18, high, [[d, 0], [d, 0.5 * scale], [-d, 0.5 * scale], [-d, 0]], 0.36 * scale, VERMILION, low).translate(0, 0, z));
  parts.trim.push(curvedBeam(
    span, high + 0.5 * scale, [[e, 0], [e, 0.26 * scale], [0, 0.46 * scale], [-e, 0.26 * scale], [-e, 0]], 0.38 * scale, INK_BLACK, low,
  ).translate(0, 0, z));
  parts.trim.push(slab(-0.24 * scale, 0.24 * scale, tie + 0.28 * scale, high, z - 0.14, z + 0.14, VERMILION));
  if (scale > 0.95) {
    parts.trim.push(crate(-0.46, 0.46, tie + 0.42, high - 0.02, z + 0.2, z + 0.3, 0x3a2a1c));
    sticker(shop, [0.8, 1.18], flat([0.8, 1.18], [0, tie + 1.08, z + 0.32]), plaqueText, 80);
    rope(shop, half - 0.3, tie - 0.42, z + 0.05, 5);
  }
}

/** 注連繩：中間粗、兩頭細，垂著幾張白紙。 */
export function rope({ parts, low }: Shop, half: number, y: number, z: number, papers: number): void {
  const at = (t: number): Point => [half * t, y - 0.42 * (1 - t * t), z];
  const steps = low ? 4 : 10;
  for (let step = 0; step < steps; step += 1) {
    const [a, b] = [(2 * step) / steps - 1, (2 * (step + 1)) / steps - 1];
    parts.matte.push(rod(at(a), at(b), 0.1 + 0.07 * (1 - a * a), 0.1 + 0.07 * (1 - b * b), shade(STRAW, step % 2 === 0 ? 1 : 0.9), low ? 4 : 6, 0.02));
  }
  for (let paper = 0; paper < papers; paper += 1) {
    const [x, top] = at(((paper + 0.5) / papers) * 1.8 - 0.9);
    parts.matte.push(paperStreamer(x, top - 0.1, z + 0.12, 0.72));
  }
}

// ── 旗子與石狐 ───────────────────────────────────────────────────────────

/** 染的旗子：朱紅的底，白字「稲荷大明神」，曬得有深有淺。 */
const flag: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#b8281c'], [0.6, '#c43422'], [1, '#a92418']], 0, 0, w, h);
  write(pen, '稲荷大明神', [w * 0.18, h * 0.05, w * 0.68, h * 0.74], { color: '#f6efe0', font: 'mincho', vertical: true });
  write(pen, '奉納', [w * 0.3, h * 0.83, w * 0.42, h * 0.13], { color: '#f6efe0', font: 'mincho', vertical: true });
  for (let fold = 0; fold < 5; fold += 1) {
    fillBox(pen, fold % 2 === 0 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.07)', w * 0.2 * fold, 0, w * 0.1, h);
  }
  fillBox(pen, 'rgba(255,255,255,.55)', 0, 0, w * 0.05, h);
};
/** 參道兩旁的旗子：白的竿子插在腳座裡，布往外飄，每一面飄得不一樣。 */
function banners({ parts, faces, low }: Shop): void {
  const rng = createRng(0xf1a6);
  const [wide, tall, high] = [1.4, 5.1, 8.3];
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      const [x, z] = [side * 5.6 + 0.1 * (rng() - 0.5), -5.4 - index * 3.1 + 0.3 * (rng() - 0.5)];
      parts.stone.push(crate(x - 0.24, x + 0.24, GROUND, GROUND + 0.42, z - 0.24, z + 0.24, 0x9b988d));
      parts.trim.push(
        tube(0.045, 0.055, high - GROUND, x, GROUND, z, 0xe4e2d8, low ? 4 : 6),
        only(block(Math.min(x, x + side * wide), Math.max(x, x + side * wide), high - 0.32, high - 0.27, z - 0.025, z + 0.025, 0xe4e2d8), 'front', 'back', 'up', 'down'),
      );
      const shape = new PlaneGeometry(wide, tall, low ? 2 : 5, low ? 2 : 8);
      const position = shape.getAttribute('position');
      const [swing, wave, phase] = [0.16 + 0.24 * rng(), 0.1 + 0.12 * rng(), 6 * rng()];
      for (let point = 0; point < position.count; point += 1) {
        // 越往下、離竿子越遠飄得越厲害。
        const [out, down] = [0.5 + (side * position.getX(point)) / wide, 0.5 - position.getY(point) / tall];
        position.setZ(point, out * (swing * down * down + wave * (0.3 + down) * Math.sin(out * 4 + down * 4 + phase)));
      }
      shape.computeVertexNormals();
      faces.push({ size: [wide, tall], shape: shape.translate(x + (side * wide) / 2, high - 0.34 - tall / 2, z), paint: flag, cloth: true, px: 48 });
    }
  }
}

/** 坐著的石狐，圍著紅色的圍兜；mirror 讓一對的尾巴一左一右。 */
function fox({ parts, low }: Shop, x: number, z: number, mirror: number): void {
  const stone = 0xb9b6aa;
  const base = GROUND + 2.5;
  const lump = (radii: Point, [dx, dy, dz]: Point, tone = 1): BufferGeometry =>
    tinted(new SphereGeometry(1, low ? 5 : 12, low ? 3 : 8).scale(...radii).translate(x + dx * mirror, base + dy, z + dz), shade(stone, tone));
  const limb = (from: Point, to: Point, r0: number, r1: number): BufferGeometry =>
    rod([x + from[0] * mirror, base + from[1], z + from[2]], [x + to[0] * mirror, base + to[1], z + to[2]], r0, r1, stone, low ? 4 : 9);
  parts.stone.push(
    crate(x - 0.92, x + 0.92, GROUND, GROUND + 0.5, z - 1.05, z + 1.05, 0x9f9c91), crate(x - 0.7, x + 0.7, GROUND + 0.5, base - 0.22, z - 0.82, z + 0.82, 0xa9a69b),
    crate(x - 0.84, x + 0.84, base - 0.22, base, z - 0.96, z + 0.96, 0xa19e93),
    lump([0.42, 0.52, 0.58], [0, 0.46, -0.22]), lump([0.32, 0.6, 0.34], [0, 0.98, 0.16]), lump([0.25, 0.25, 0.29], [0, 1.86, 0.34]),
    limb([0, 1.3, 0.2], [0, 1.8, 0.3], 0.24, 0.17), limb([0, 1.82, 0.5], [0, 1.72, 0.88], 0.15, 0.05),
    limb([0.17, 1, 0.34], [0.18, 0, 0.44], 0.12, 0.1), limb([-0.17, 1, 0.34], [-0.18, 0, 0.44], 0.12, 0.1),
    limb([0.15, 2, 0.28], [0.21, 2.46, 0.22], 0.1, 0.01), limb([-0.15, 2, 0.28], [-0.21, 2.46, 0.22], 0.1, 0.01),
    limb([0.12, 0.2, -0.72], [0.34, 1.3, -0.8], 0.15, 0.24), limb([0.34, 1.3, -0.8], [0.3, 1.95, -0.62], 0.24, 0.03),
  );
  parts.matte.push(rod([x, base + 1.16, z + 0.3], [x, base + 1.64, z + 0.24], 0.4, 0.2, 0xb32a20, low ? 6 : 12, 0.01));
  if (!low) {
    parts.matte.push(tube(0.02, 0.02, 0.02, x - 0.1, base + 1.9, z + 0.6, 0x3a3834, 4));
  }
}

/** 門口的木牌：小小的屋頂底下寫著這間神社的來歷，字看不清楚。 */
const legend: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c9b48a', 0, 0, w, h);
  write(pen, '由緒', [w * 0.78, h * 0.08, w * 0.16, h * 0.5], { color: '#231a12', font: 'mincho', vertical: true });
  const rng = createRng(9);
  for (let column = 0; column < 9; column += 1) {
    fillBox(pen, 'rgba(35,26,18,.75)', w * (0.68 - 0.072 * column), h * 0.1, w * 0.018, h * (0.45 + 0.4 * rng()));
  }
  weather(pen, w, h, 5);
};

/** 空地前半的東西；thin 是擋住車的時候會淡掉的那一組：玉垣、鳥居、旗子、木牌。 */
export function shrineYard(shop: Shop, thin: Shop): void {
  yardGround(shop);
  for (const side of [-1, 1]) {
    fox(shop, side * 3.95, -17.4, side);
  }
  stoneFence(thin, [-14.44, -4.94], -5.19);
  stoneFence(thin, [4.94, 14.43], 5.19);
  torii(thin, { z: -2.46, half: 4.13, radius: 0.427, high: 9.75 });
  torii(thin, { z: -10.17, half: 3.2, radius: 0.31, high: 7.3 });
  torii(thin, { z: -13.45, half: 3.2, radius: 0.31, high: 7.3 });
  // 車止め的石柱：頂上磨圓。
  const sides = thin.low ? 8 : 18;
  thin.parts.stone.push(tube(0.37, 0.39, 2.3, 0, 0, -1.148, GRANITE, sides), tube(0.2, 0.37, 0.14, 0, 2.3, -1.148, GRANITE, sides), disc(0.2, 0, 2.44, -1.148, GRANITE, sides));
  banners(thin);
  // 修剪過的杜鵑，沿著玉垣的內側一叢一叢。
  const rng = createRng(0xa2a1);
  for (const [x, z, r] of [[-13.2, -2.6, 1.05], [-6.9, -2.2, 0.85], [6.4, -2, 0.8], [10.2, -2.3, 1.05], [12.6, -2.7, 1.15], [13.2, -5, 0.95]] as const) {
    flowerBush(
      thin.parts,
      {
        at: [x, GROUND + r * 0.5, z], radii: [r, r * 0.86, r * 0.9], leaf: [0x4d6b34, 0x5a7838, 0x466030][Math.floor(rng() * 3)] ?? 0x4d6b34, petals: [], heads: 0, size: 0.1,
        cards: 90,
      },
      thin.options.detail, rng,
    );
  }
  // 木牌：離玉垣遠一點，車頭伸過來才不會碰到它的小屋頂。
  const { parts } = thin;
  parts.matte.push(post(-11.6, -11.35, GROUND, 5.2, -3.5, -3.3, 0x5d4430), post(-8.15, -7.9, GROUND, 5.2, -3.5, -3.3, 0x5d4430), slab(-11.9, -7.6, 5.3, 5.42, -4, -2.85, 0x75634e));
  sticker(thin, [3.1, 1.9], flat([3.1, 1.9], [-9.75, 4.1, -3.32]), legend, 44);
  parts.matte.push(only(block(-11.35, -8.15, 3.1, 5.1, -3.42, -3.34, 0x8a6a48), 'front', 'back', 'up', 'down'));
}
