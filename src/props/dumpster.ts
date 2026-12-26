// 商用的垃圾子母車（後巷的 dumpster）：往內縮的正面、直的補強肋、厚的上緣、兩側的叉槽、兩片有稜的黑色塑膠蓋（一片被袋子頂開）、活動輪。
// 本地座標：長邊沿 X、正面朝 −Z；外框剛好是碰撞盒 6 × 3.5 ft，底在 y 0。單位是英尺，交出去之前換成公尺。
// 老舊全在頂點顏色裡：漆褪成灰綠，鏽是深褐色，只在底邊、肋的兩旁、叉槽四周與上緣底下，一條一條往下流。
import { BufferAttribute, BufferGeometry, Color, SphereGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { tinted } from './lotProps';
import { assemble, bar, block, lerp, only, rod, type Point } from './partShapes';
import { polygons, shade } from './victorianHouse';

const [PAINT, FADED, GRIME] = [new Color(0x426350), new Color(0x6c7b67), new Color(0x2c332b)];
/** 鏽：薄的一層、厚的一層。 */
const [RUST, SCALE] = [new Color(0x4d3423), new Color(0x271a11)];
const PLASTIC = 0x4b4d4f;
const IRON = 0x33302d;
const RUBBER = 0x191a1b;
const HOLLOW = 0x070808;

/** 箱體的半寬；底、正面折彎的地方。 */
const HALF = 2.7;
const [FOOT, BEND] = [0.52, 1.42];
/** 側面的輪廓 [z, y]：正面由下往上三點，背面兩點。 */
const FRONT = [[-1.08, FOOT], [-1.46, BEND], [-1.56, 3.62]] as const;
const BACK = [[1.5, FOOT], [1.58, 4.16]] as const;
const RIBS = [-1.45, 0, 1.45] as const;
/** 叉槽：上下、前後。 */
const SLEEVE = { y0: 1.72, y1: 2.42, z0: -1.34, z1: 1.32 } as const;

/** 高度 y 的地方，正面、背面在哪個 z。 */
function frontZ(y: number): number {
  const [[z0, y0], [z1, y1], [z2, y2]] = FRONT;
  return y < y1 ? lerp(z0, z1, (y - y0) / (y1 - y0)) : lerp(z1, z2, (y - y1) / (y2 - y1));
}
const backZ = (y: number): number => lerp(BACK[0][0], BACK[1][0], (y - FOOT) / (BACK[1][1] - FOOT));
/** 上緣（斜的，後面高）在 z 的高度。 */
const topY = (z: number): number => lerp(FRONT[2][1], BACK[1][1], (z - FRONT[2][0]) / (BACK[1][0] - FRONT[2][0]));

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** 一維的雜訊：每 step 一個亂數，中間滑順地接起來。 */
function noise(seed: number, step: number): (at: number) => number {
  const rng = createRng(seed);
  const list = Array.from({ length: 97 }, () => rng());
  return (at) => {
    const place = at / step + 40;
    const index = Math.floor(place);
    const t = place - index;
    return lerp(list[index % 97] ?? 0, list[(index + 1) % 97] ?? 0, t * t * (3 - 2 * t));
  };
}
const [DRIP, RUN, CHALK, SPOT] = [noise(0xd1, 0.17), noise(0xd2, 0.24), noise(0xd3, 0.9), noise(0xd4, 0.11)];

/** 褪色的漆：along 是沿著這一面橫走的距離，top 是上緣的高度，extra 是這個地方另外多鏽多少（0–1）。 */
function aged(along: number, y: number, top: number, extra = 0): Color {
  const color = PAINT.clone().lerp(FADED, 0.75 * CHALK(along + y * 0.6) * clamp((y - 0.9) / 1.6));
  color.lerp(GRIME, 0.75 * clamp(1 - (y - FOOT) / (0.7 + 0.9 * RUN(along))));
  // 底邊爛得最兇；上緣底下流下來幾條細的。
  const foot = 1.05 * clamp(1 - (y - FOOT) / (0.16 + 0.8 * DRIP(along) ** 2));
  const lip = 0.75 * RUN(along + 7) * clamp(1 - (top - y) / (0.1 + 1.5 * SPOT(along) ** 3));
  const amount = clamp(Math.max(foot, lip, extra));
  return amount < 0.55 ? color.lerp(RUST, amount / 0.55) : color.copy(RUST).lerp(SCALE, (amount - 0.55) / 0.45);
}

/** 肋的兩旁積水：靠著肋的一窄條，越往下越鏽。 */
const besideRibs = (x: number, y: number): number =>
  Math.max(0, ...RIBS.map((rib) => clamp(1 - Math.abs(Math.abs(x - rib) - 0.2) / 0.16))) * (0.25 + 0.6 * RUN(x * 3 + y * 0.35)) * clamp(1.25 - y / 3.4);

/** 叉槽四周：上面的焊道一條線，底下一條一條往下流。 */
function aroundSleeve(z: number, y: number): number {
  if (z < SLEEVE.z0 - 0.1 || z > SLEEVE.z1 + 0.1) {
    return 0;
  }
  return y > SLEEVE.y1 ? 0.75 * clamp(1 - (y - SLEEVE.y1 - 0.24) / 0.16) : 0.9 * clamp(1 - (SLEEVE.y0 - y) / (0.18 + 1.3 * SPOT(z + 3) ** 2));
}

/** 撞凹的地方：[橫, 高, 半徑, 深]。 */
type Dent = readonly [along: number, y: number, radius: number, deep: number];
const FRONT_DENTS: readonly Dent[] = [[0.72, 1.95, 0.62, 0.1], [-2.15, 1.62, 0.5, 0.11], [2.2, 2.75, 0.42, 0.06]];
const SIDE_DENTS: readonly Dent[] = [[-0.55, 1.12, 0.46, 0.08], [0.85, 3.05, 0.4, 0.05]];
const dented = (dents: readonly Dent[], along: number, y: number): number =>
  dents.reduce((sum, [a, b, radius, deep]) => sum + deep * clamp(1 - Math.hypot(along - a, (y - b) * 1.25) / radius) ** 1.5, 0);

/** 一片切成小格的鐵皮：us 由左到右、vs 由下到上（從外面看），法線照凹凸算。 */
function skin(us: readonly number[], vs: readonly number[], at: (u: number, v: number) => Point, color: (u: number, v: number) => Color): BufferGeometry {
  const geometry = new BufferGeometry();
  const cells = vs.flatMap((v) => us.map((u) => [u, v] as const));
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(cells.flatMap(([u, v]) => at(u, v))), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(cells.length * 2), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(cells.flatMap(([u, v]) => color(u, v).toArray())), 3));
  const wide = us.length;
  geometry.setIndex(
    vs.slice(1).flatMap((_, row) =>
      us.slice(1).flatMap((__, column) => {
        const corner = row * wide + column;
        return [corner, corner + 1, corner + wide + 1, corner, corner + wide + 1, corner + wide];
      }),
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

const stops = (from: number, to: number, step: number): number[] => {
  const count = Math.round(Math.abs(to - from) / step);
  return Array.from({ length: count + 1 }, (_, index) => lerp(from, to, index / count));
};

/** 每個頂點照自己的位置變舊。 */
function weather(geometry: BufferGeometry, extra: (x: number, y: number, z: number) => number, alongZ = false): BufferGeometry {
  const [position, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < position.count; index += 1) {
    const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)];
    aged(alongZ ? z : x, y, 4.4, extra(x, y, z)).toArray(colors.array, index * 3);
  }
  return geometry;
}

/** 箱體的四面、折彎處的肋與底下的槽鋼。 */
function body(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const levels = [FOOT, 0.63, 0.82, 1.1, BEND, 1.75, 2.15, 2.6, 3.05, 3.4, FRONT[2][1]] as const;
  const bend = levels.indexOf(BEND);
  // 正面：從外面看，左邊是 +X。折彎的地方分成兩片，邊才是利的。
  for (const rows of [levels.slice(0, bend + 1), levels.slice(bend)]) {
    parts.push(
      skin(
        stops(HALF, -HALF, 0.18),
        rows,
        (x, y) => [x, y, frontZ(y) + dented(FRONT_DENTS, x, y)],
        (x, y) => aged(x, y, FRONT[2][1], Math.max(besideRibs(x, y), 0.7 * clamp(1 - (HALF - Math.abs(x)) / 0.1) * RUN(y * 2 + x))),
      ),
    );
  }
  // 兩側：高的比例 v 在前後兩個邊之間拉平，上緣才會跟著斜。
  const heights = [0, 0.035, 0.1, 0.2, 0.31, 0.39, 0.6, 0.72, 0.88, 1];
  for (const side of [1, -1]) {
    const from = (v: number): Vector3 => new Vector3(0, lerp(FOOT, FRONT[2][1], v), frontZ(lerp(FOOT, FRONT[2][1], v)));
    const to = (v: number): Vector3 => new Vector3(0, lerp(FOOT, BACK[1][1], v), backZ(lerp(FOOT, BACK[1][1], v)));
    const spot = (u: number, v: number): Vector3 => from(v).lerp(to(v), u);
    parts.push(
      skin(
        side > 0 ? stops(1, 0, 1 / 15) : stops(0, 1, 1 / 15),
        heights,
        (u, v) => {
          const { y, z } = spot(u, v);
          return [side * (HALF - dented(SIDE_DENTS, z * side, y)), y, z];
        },
        (u, v) => {
          const { y, z } = spot(u, v);
          return aged(z + side * 11, y, topY(z), Math.max(aroundSleeve(z, y), 0.6 * clamp(1 - Math.min(u, 1 - u) / 0.05) * RUN(y * 2)));
        },
      ),
    );
  }
  parts.push(skin([-HALF, 0, HALF], [FOOT, 1.2, BACK[1][1]], (x, y) => [x, y, backZ(y)], (x, y) => aged(x, y, BACK[1][1], 0.3)));

  // 正面的肋：斜邊、平頂；照箱體的折線走。
  for (const x of RIBS) {
    const rows = [FOOT + 0.03, 0.85, BEND, 2.3, 3.5];
    for (const [index, low] of rows.slice(0, -1).entries()) {
      const high = rows[index + 1] ?? low;
      const at = (dx: number, y: number, out: number): Vector3 => new Vector3(x + dx, y, frontZ(y) - out);
      const [foot, flat, out] = [0.17, 0.09, 0.11];
      parts.push(
        weather(
          polygons(
            [
              [at(flat, low, out), at(-flat, low, out), at(-flat, high, out), at(flat, high, out)],
              [at(foot, low, -0.01), at(flat, low, out), at(flat, high, out), at(foot, high, -0.01)],
              [at(-flat, low, out), at(-foot, low, -0.01), at(-foot, high, -0.01), at(-flat, high, out)],
            ],
            0xffffff,
          ),
          (px, y) => 0.35 * RUN(px * 5 + y),
        ),
      );
    }
  }
  // 底下的槽鋼。
  for (const z of [-0.95, 0.12, 1.3]) {
    parts.push(only(block(-HALF, HALF, FOOT - 0.12, FOOT + 0.01, z - 0.09, z + 0.09, 0x2b1d16), 'front', 'back', 'left', 'right', 'down'));
  }
  return parts;
}

/** 叉槽：上下兩片板、外面一片，前後的口是黑的；上面一片斜板讓雨水流掉。側面的肋、鉤吊用的圓樁。 */
function sleeves(side: number): BufferGeometry[] {
  const { y0, y1, z0, z1 } = SLEEVE;
  const plate = (x0: number, x1: number, a: number, b: number, c: number, d: number): BufferGeometry =>
    block(Math.min(side * x0, side * x1), Math.max(side * x0, side * x1), a, b, c, d, 0xffffff);
  const outer = side > 0 ? 'right' : 'left';
  // 上下兩條邊與前後的口鏽得多，中間還看得到漆；一條一條直的往下流。
  const rusty = (_x: number, y: number, z: number): number =>
    0.75 * SPOT(z * 1.2 + side * 5) ** 2 + 0.4 * clamp((y0 + 0.3 - y) / 0.33) + (y > y1 ? 0.22 : 0) + 0.45 * clamp(1 - Math.min(z - z0, z1 - z) / 0.32);
  // 外板切成幾格，邊上的鏽才漸漸淡掉；前後的口留出一截看得到裡面。
  const outside = [
    skin(side > 0 ? stops(z1 - 0.1, z0 + 0.16, 0.27) : stops(z0 + 0.16, z1 - 0.1, 0.27), [y0 - 0.03, y0 + 0.14, y1 - 0.18, y1 + 0.03], (z, y) => [side * 3, y, z], () => PAINT),
    only(plate(2.94, 2.999, y0 + 0.03, y1 - 0.03, z0 + 0.16, z1 - 0.1), 'front', 'back'),
  ];
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(side * x, y, z);
  const slope = [at(3, y1 + 0.03, z1 - 0.1), at(3, y1 + 0.03, z0 + 0.1), at(HALF, y1 + 0.24, z0 + 0.1), at(HALF, y1 + 0.24, z1 - 0.1)];
  const parts = [
    ...[...outside, only(plate(HALF, 3, y0 - 0.03, y0 + 0.03, z0, z1), 'up', 'down', 'front', 'back', outer), only(plate(HALF, 3, y1 - 0.03, y1 + 0.03, z0, z1), 'up', 'down', 'front', 'back', outer), polygons([side > 0 ? slope : [...slope].reverse()], 0xffffff)].map((piece) => weather(piece, rusty, true)),
    // 口的裡面。
    only(plate(HALF, HALF + 0.012, y0, y1, z0, z1), outer),
    only(plate(HALF, 2.94, y0, y1, 0.1, 0.14), 'front', 'back'),
  ];
  for (const hollow of parts.slice(-2)) {
    const colors = hollow.getAttribute('color');
    for (let index = 0; index < colors.count; index += 1) {
      new Color(HOLLOW).toArray(colors.array, index * 3);
    }
  }
  // 側面中間的肋：叉槽上下各一段。
  for (const [low, high] of [[FOOT + 0.05, y0 - 0.03], [y1 + 0.2, topY(0.1) - 0.1]] as const) {
    parts.push(weather(only(plate(HALF, HALF + 0.09, low, high, -0.06, 0.26), outer, 'front', 'back', 'up'), (_x, y, z) => 0.3 * RUN(z * 4 + y), true));
  }
  // 圓樁與它後面的補強板。
  parts.push(
    weather(only(plate(HALF, HALF + 0.05, 3, 3.46, -1.42, -0.92), outer, 'up', 'down', 'front', 'back'), (_x, y) => 0.5 * SPOT(y * 2), true),
    rod([side * HALF, 3.24, -1.18], [side * 2.97, 3.24, -1.18], 0.09, 0.09, 0x5d574f, 10),
  );
  return parts;
}

/** 上緣：一圈厚的方管，被蓋子與垃圾車磨得露出底色。 */
function rim(): BufferGeometry[] {
  const worn = (x: number, _y: number, z: number): number => 0.12 + 0.5 * SPOT(x * 1.1 + z) ** 2;
  const [frontY, rearY] = [FRONT[2][1], BACK[1][1]];
  const lengths = stops(-2.86, 2.86, 0.44);
  const parts = lengths.slice(0, -1).map((x, index) => weather(only(block(x, lengths[index + 1] ?? x, frontY - 0.16, frontY + 0.09, -1.75, -1.5, 0xffffff), 'up', 'down', 'back', 'front', 'left', 'right'), worn));
  parts.push(weather(only(block(-2.86, 2.86, rearY - 0.16, rearY + 0.09, 1.5, 1.72, 0xffffff), 'up', 'down', 'back', 'front', 'left', 'right'), worn));
  for (const side of [1, -1]) {
    const [a, b] = [side * 2.62, side * 2.86];
    const at = (x: number, z: number, up: number): Vector3 => new Vector3(x, topY(z) + up, z);
    for (const [index, z] of stops(-1.6, 1.6, 0.4).slice(0, -1).entries()) {
      const next = -1.6 + 0.4 * (index + 1);
      const faces = [
        [at(b, next, -0.16), at(b, z, -0.16), at(b, z, 0.09), at(b, next, 0.09)],
        [at(b, next, 0.09), at(b, z, 0.09), at(a, z, 0.09), at(a, next, 0.09)],
        [at(a, next, -0.16), at(a, z, -0.16), at(b, z, -0.16), at(b, next, -0.16)],
      ];
      parts.push(weather(polygons(side > 0 ? faces : faces.map((face) => [...face].reverse()), 0xffffff), worn, true));
    }
  }
  // 蓋子底下是黑的。
  const hole = ([[-2.66, -1.52], [2.66, -1.52], [2.66, 1.52], [-2.66, 1.52]] as const).map(([x, z]) => new Vector3(x, topY(z) - 0.12, z));
  parts.push(polygons([hole.reverse()], HOLLOW));
  return parts;
}

/** 一片塑膠蓋：四道從鉸鏈到前緣的稜，前緣與外側往下包住上緣。lift 是每一點被抬高多少（u 由左到右、v 由後到前）。 */
function lid(x0: number, x1: number, lift: (u: number, v: number) => number, seed: number): BufferGeometry {
  const [ridges, high] = [4, 0.085];
  const wide = x1 - x0;
  const across = [0, ...Array.from({ length: ridges }, (_, index) => (index + 0.5) / ridges).flatMap((at) => [-0.1, -0.055, 0.055, 0.1].map((dx) => at + dx / wide)), 1];
  const along = [0, 0.05, 0.12, 0.45, 0.72, 0.89, 0.96, 1];
  const grey = noise(seed, 0.13);
  const at = (index: number, v: number, drop = 0): Vector3 => {
    const u = across[index] ?? 0;
    const top = index % 4 === 2 || index % 4 === 3 ? high * clamp(Math.min(v - 0.05, 0.96 - v) / 0.07) : 0;
    const z = lerp(1.6, -1.72, v);
    return new Vector3(x0 + wide * u, topY(z) + 0.13 + top + lift(u, v) - drop, z);
  };
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  const add = (face: Vector3[], tone: number): void => {
    faces.push(face);
    tones.push(shade(PLASTIC, tone));
  };
  for (const [row, v] of along.slice(0, -1).entries()) {
    const next = along[row + 1] ?? v;
    for (let index = 0; index + 1 < across.length; index += 1) {
      const crest = index % 4 === 2;
      // 稜的頂上磨白；平的地方積著泥水。
      add([at(index, v), at(index + 1, v), at(index + 1, next), at(index, next)], (crest ? 1.5 : 0.82) * (0.84 + 0.3 * grey(index * 0.31 + v * 2.2)));
    }
    // 外側往下的邊。
    add([at(0, next), at(0, next, 0.13), at(0, v, 0.13), at(0, v)], 0.9);
    const last = across.length - 1;
    add([at(last, v), at(last, v, 0.13), at(last, next, 0.13), at(last, next)], 0.9);
  }
  // 前緣：厚一點的唇。
  for (let index = 0; index + 1 < across.length; index += 1) {
    add([at(index + 1, 1, 0.14), at(index, 1, 0.14), at(index, 1), at(index + 1, 1)], 1.25);
  }
  return polygons(faces, tones);
}

/** 兩片蓋子、它們後面的鉸鏈桿，與頂開其中一片的垃圾袋和紙板。 */
function lids(): BufferGeometry[] {
  const parts = [
    // 靠街的那一片被塞太滿的袋子頂起來，角還翹著。
    lid(0.05, 2.9, (u, v) => 0.34 * v ** 1.6 * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 1.15))) + 0.1 * (v * u) ** 6, 0xe1),
    // 另一片曬得塌下去一點。
    lid(-2.9, -0.05, (u, v) => -0.075 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.07 * (v * (1 - u)) ** 5, 0xe2),
    rod([-2.88, 4.33, 1.69], [2.88, 4.33, 1.69], 0.055, 0.055, IRON, 6),
  ];
  for (const x of [-2.7, -1.48, -0.25, 0.25, 1.48, 2.7]) {
    parts.push(only(block(x - 0.07, x + 0.07, 4.08, 4.43, 1.6, 1.75, 0x3d3631), 'front', 'left', 'right', 'up'));
  }
  // 袋子：壓扁的球，表面皺皺的。
  const bag = tinted(new SphereGeometry(1, 11, 6).scale(1.06, 0.36, 0.46).translate(1.62, 3.68, -1.1), 0x2a2b2d);
  const [position, colors] = [bag.getAttribute('position'), bag.getAttribute('color')];
  const wrinkle = noise(0xe5, 0.19);
  for (let index = 0; index < position.count; index += 1) {
    const by = 0.6 + 1.1 * wrinkle(position.getX(index) * 1.7 + position.getZ(index) * 2.3);
    colors.setXYZ(index, colors.getX(index) * by, colors.getY(index) * by, colors.getZ(index) * by);
  }
  const card = (points: readonly Point[], color: number): BufferGeometry => polygons([points.map((point) => new Vector3(...point))], color);
  parts.push(
    bag,
    card([[0.62, 3.9, -1.72], [0.24, 3.83, -1.72], [0.3, 3.95, -1.1], [0.72, 4.02, -1.1]], 0x8d7150),
    card([[0.62, 3.86, -1.72], [0.24, 3.79, -1.72], [0.24, 3.83, -1.72], [0.62, 3.9, -1.72]], 0x6b5338),
  );
  return parts;
}

/** 四個活動輪：各自朝不同的方向停著。 */
function casters(): BufferGeometry[] {
  return ([[2.28, -0.72, 0.5], [2.28, 1.14, -0.25], [-2.28, -0.72, -0.8], [-2.28, 1.14, 0.2]] as const).flatMap(([x, z, turn]) =>
    [
      rod([-0.065, 0.21, 0.08], [0.065, 0.21, 0.08], 0.21, 0.21, RUBBER, 9),
      ...[-0.1, 0.1].map((dx) => only(block(dx - 0.015, dx + 0.015, 0.16, 0.43, -0.08, 0.16, 0x3f342b), 'left', 'right', 'front', 'back')),
      only(block(-0.15, 0.15, 0.4, 0.45, -0.15, 0.17, 0x3f342b), 'left', 'right', 'front', 'back', 'down'),
    ].map((piece) => piece.rotateY(turn).translate(x, 0, z)),
  );
}

/** 貼在正面與側面的東西：撕掉一角、褪到看不出字的貼紙，與被車子刮出來的痕跡。 */
function marks(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const rng = createRng(0xf7);
  /** 正面上的一片：四個角 [x, y]（從外面看逆時針）。 */
  const onFront = (points: readonly (readonly [number, number])[], color: number, out = 0.012): void => {
    parts.push(polygons([points.map(([x, y]) => new Vector3(x, y, frontZ(y) + dented(FRONT_DENTS, x, y) - out))], color));
  };
  // 貼紙：褪得一塊深一塊淺，右上角撕掉、下緣捲起來。
  const [pale, dirty] = [new Color(0x8f9184), new Color(0x4c5346)];
  const [left, low] = [-0.42, 2.52];
  parts.push(
    skin(
      [0, 0.12, 0.27, 0.42, 0.56, 0.68],
      [0, 0.1, 0.24, 0.38, 0.48],
      (u, v) => {
        const y = low + Math.min(v, 0.78 - u) + 0.02 * RUN(u * 5);
        const x = left - u + 0.02 * RUN(v * 6);
        return [x, y, frontZ(y) - 0.012];
      },
      (u, v) => pale.clone().lerp(dirty, clamp(0.9 * SPOT(u * 1.3 + v * 3.1) + (v > 0.4 || u > 0.6 ? 0.35 : 0))),
    ),
  );
  // 刮痕：保險桿的高度，斜斜的細線，露出底漆。
  for (const [x, y, length, rise] of [[1.3, 1.78, 1, 0.05], [1.2, 1.7, 0.7, 0.03], [0.55, 1.98, 0.5, -0.04], [-1.75, 1.62, 0.75, 0.06], [-1.95, 1.52, 0.4, 0.02], [2.55, 2.05, 0.55, -0.05]] as const) {
    const thick = 0.014 + 0.016 * rng();
    onFront([[x, y], [x - length, y + rise], [x - length, y + rise + thick * 0.4], [x, y + thick]], rng() < 0.5 ? 0x7f877c : 0x4d3a2b, 0.01);
  }
  // 側面的一張警告貼紙，也褪了。
  for (const side of [1, -1]) {
    const x = side * (HALF + 0.012);
    const at = (z: number, y: number): Vector3 => new Vector3(x, y, z);
    for (const [row, tone] of [0x6d6748, 0x757466, 0x666557].entries()) {
      const y = 2.86 + row * 0.13;
      const face = [at(0.94, y), at(0.56, y), at(row === 2 ? 0.66 : 0.56, y + 0.13), at(0.94, y + 0.13)];
      parts.push(polygons([side > 0 ? face : face.reverse()], shade(tone, 0.85 + 0.2 * rng())));
    }
  }
  // 掛在正面的一小段鎖鍊。
  parts.push(bar([-0.02, 3.44, -1.72], [-0.05, 3.02, -1.7], 0.035, 0x4b4742), only(block(-0.12, 0.03, 2.84, 3.03, -1.73, -1.65, 0x5e5234), 'left', 'right', 'up', 'down', 'back'));
  return parts;
}

/** 子母車的幾何（公尺，底面在 y = 0，帶頂點顏色）。 */
export function createDumpsterGeometry(): BufferGeometry {
  return assemble([...body(), ...sleeves(1), ...sleeves(-1), ...rim(), ...lids(), ...casters(), ...marks()]);
}
