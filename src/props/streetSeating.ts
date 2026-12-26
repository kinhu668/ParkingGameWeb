// 人行道上坐的地方：鑄鐵腳的木條長椅，與咖啡店門口的小圓桌、折疊椅（有的插著收起來的陽傘）。
// 單位是英尺，正面朝 +Z，y = 0 是人行道的頂面。
import { Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { turned } from './alleyKit';
import { grain } from './backyardHouses';
import { createFurnitureParts, profile, skin, strap, type FurnitureParts } from './furnitureShapes';
import { bar, block, only, rod } from './partShapes';
import { addParts, disc, tube, type BuildingOptions } from './storefrontKit';
import { shade } from './victorianHouse';

type Path = readonly (readonly [z: number, y: number])[];

const IRON = 0x232728;

// ── 長椅 ─────────────────────────────────────────────────────────────────

/** 椅面到椅背的曲線（側面 [z, y]，從前緣到椅背頂）；鑄鐵的托架走這條線，木條鋪在上面。 */
const SEAT_CURVE: Path = [[0.93, 1.3], [0.8, 1.39], [0.35, 1.36], [-0.1, 1.29], [-0.36, 1.36], [-0.5, 1.6], [-0.62, 2.05], [-0.76, 2.5], [-0.9, 2.74]];
/** 鑄鐵的一邊：前腳、後腳、往前捲的扶手、扶手的撐柱、兩腳之間的弧形拉條。 */
const BENCH_END: readonly Path[] = [
  [[0.8, 1.36], [0.72, 1.05], [0.66, 0.65], [0.72, 0.28], [0.9, 0.03]],
  [[-0.36, 1.33], [-0.46, 0.95], [-0.6, 0.5], [-0.78, 0.16], [-0.94, 0.03]],
  [[-0.61, 2.02], [-0.2, 2.09], [0.4, 2.08], [0.74, 2.02], [0.9, 1.88], [0.84, 1.74], [0.7, 1.76]],
  [[0.66, 2.03], [0.55, 1.8], [0.62, 1.58], [0.8, 1.36]],
  [[0.67, 0.6], [0.4, 0.83], [0, 0.92], [-0.35, 0.8], [-0.56, 0.55]],
];

/** 曲線上走到 reach 那麼遠的地方，與那裡的方向。 */
function along(path: Path, reach: number): { readonly z: number; readonly y: number; readonly tilt: number } {
  let left = reach;
  for (const [index, [z, y]] of path.entries()) {
    const next = path[index + 1];
    if (next === undefined) {
      break;
    }
    const [dz, dy] = [next[0] - z, next[1] - y];
    const length = Math.hypot(dz, dy);
    if (left <= length) {
      return { z: z + (dz * left) / length, y: y + (dy * left) / length, tilt: Math.atan2(dy, -dz) };
    }
    left -= length;
  }
  return { z: 0, y: 0, tilt: 0 };
}

export function bench(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 17);
  const thin = (path: Path): Path => (low ? path.filter((_, index) => index % 2 === 0 || index === path.length - 1) : path);
  const length = SEAT_CURVE.reduce((sum, [z, y], index) => sum + Math.hypot(z - (SEAT_CURVE[index - 1]?.[0] ?? z), y - (SEAT_CURVE[index - 1]?.[1] ?? y)), 0);
  const slats = low ? 6 : 11;
  const pitch = length / slats;
  const [wide, thick] = [pitch * 0.8, 0.095];
  for (let slat = 0; slat < slats; slat += 1) {
    const { z, y, tilt } = along(SEAT_CURVE, (slat + 0.5) * pitch);
    // 椅面的木條被坐得比較亮，椅背淋到雨的比較灰。
    const color = shade(slat < slats * 0.55 ? 0x7c5c42 : 0x71604f, 0.84 + 0.24 * rng());
    const [h, t] = [wide / 2, thick / 2];
    const piece = low
      ? only(block(-2.96, 2.96, 0, thick, -h, h, color), 'up', 'down', 'front', 'back')
      : profile([[-h, 0], [h, 0], [h, t * 1.3], [h - 0.025, thick], [-h + 0.025, thick], [-h, t * 1.3]], -2.96, 2.96, color);
    parts.wood.push(grain(piece.rotateX(tilt).translate(0, y + 0.03 * Math.cos(tilt), z + 0.03 * Math.sin(tilt)), 0, rng));
  }
  for (const x of low ? [-2.62, 2.62] : [-2.62, 0, 2.62]) {
    const [x0, x1] = [x - 0.075, x + 0.075];
    // 中間那一支只有托架與腳，沒有扶手。
    const pieces = x === 0 ? BENCH_END.slice(0, 2) : low ? BENCH_END.slice(0, 3) : BENCH_END;
    parts.trim.push(strap(thin(SEAT_CURVE), 0.075, x0, x1, IRON), ...pieces.map((path) => strap(thin(path), 0.085, x0, x1, IRON)));
    if (!low) {
      // 腳底的鐵掌與椅背頂端的螺栓。
      for (const z of [0.86, -0.88]) {
        parts.trim.push(only(block(x - 0.13, x + 0.13, 0, 0.05, z - 0.1, z + 0.1, IRON), 'up', 'front', 'back', 'left', 'right'));
      }
    }
  }
}

// ── 咖啡座 ───────────────────────────────────────────────────────────────

/** 一張折疊椅：坐的人朝 +Z。兩邊的椅腳交叉，椅面與椅背是木條。 */
function foldingChair(paint: number, low: boolean, rng: Rng): FurnitureParts {
  const chair = createFurnitureParts();
  const sides = ['left', 'right', 'up', 'down'] as const;
  for (const x of [-0.62, 0.62]) {
    const inner = x * 0.92;
    chair.trim.push(
      only(bar([x, 2.86, -0.74], [x, 0, 0.6], 0.062, paint), ...sides),
      only(bar([inner, 1.46, 0.56], [inner, 0, -0.68], 0.062, paint), ...sides),
    );
    if (!low) {
      chair.trim.push(only(bar([x, 1.47, -0.12], [x, 1.47, 0.6], 0.055, paint), ...sides));
    }
  }
  const slat = (y: number, z: number, wide: number, tilt: number, half: number): void => {
    chair.wood.push(grain(only(block(-half, half, -0.022, 0.022, -wide / 2, wide / 2, shade(0x8c6a4a, 0.85 + 0.25 * rng())), 'up', 'down', 'front', 'back', ...(low ? [] : (['left', 'right'] as const))).rotateX(tilt).translate(0, y, z), 0, rng));
  };
  if (low) {
    slat(1.5, 0.05, 1.08, 0.02, 0.6);
    slat(2.55, -0.63, 0.42, -1.13, 0.64);
    return chair;
  }
  for (let index = 0; index < 6; index += 1) {
    slat(1.505 - 0.006 * index, 0.54 - index * 0.2, 0.155, 0.03, 0.6);
  }
  for (const [y, z] of [[2.72, -0.68], [2.42, -0.54]] as const) {
    slat(y, z, 0.2, -1.13, 0.66);
  }
  for (const [y, z] of [[0.3, 0.46], [0.3, -0.43]] as const) {
    chair.trim.push(only(bar([-0.6, y, z], [0.6, y, z], 0.045, paint), 'left', 'right', 'up', 'down'));
  }
  return chair;
}

/** 收起來綁著的陽傘：從桌子中間穿出來的桿子、八片傘布折成一束、一條綁帶。 */
function closedUmbrella(parts: FurnitureParts, color: number, low: boolean): void {
  const folds = low ? 8 : 16;
  const rows = low ? ([[4.5, 0.42], [6.4, 0.24], [8, 0.05]] as const) : ([[4.42, 0.4], [4.6, 0.43], [5.4, 0.36], [5.62, 0.25], [5.8, 0.3], [7, 0.19], [8, 0.05]] as const);
  const rings = rows.map(([y, radius]) =>
    Array.from({ length: folds }, (_, fold) => {
      const angle = (fold / folds) * Math.PI * 2 + (y - 4.4) * 0.12;
      const out = radius * (fold % 2 === 0 ? 1 : 0.62);
      return new Vector3(Math.sin(angle) * out, y + (fold % 2 === 0 && y < 4.55 ? -0.12 : 0), Math.cos(angle) * out);
    }),
  );
  parts.matte.push(skin(rings, color));
  parts.wood.push(grain(tube(0.062, 0.062, 5.8, 0, 2.4, 0, 0x9b7a55, low ? 4 : 7), Math.PI / 2, createRng(3)));
  if (!low) {
    parts.matte.push(tube(0.27, 0.27, 0.1, 0, 5.57, 0, shade(color, 0.7), 12));
    parts.trim.push(turned([[0.07, 0], [0.04, 0.12], [0.01, 0.2]], 0, 8, 0, 0x9b7a55, 6));
  }
}

/** 杯子與碟子；杯裡有咖啡。 */
function cup(parts: FurnitureParts, x: number, y: number, z: number, low: boolean): void {
  const china = 0xdcd8cc;
  const sides = low ? 6 : 10;
  parts.enamel.push(
    turned(low ? [[0.13, 0.01], [0.2, 0.03]] : [[0.1, 0.005], [0.17, 0.02], [0.22, 0.045]], x, y, z, china, sides),
    turned(low ? [[0.09, 0.03], [0.14, 0.23]] : [[0.07, 0.03], [0.12, 0.1], [0.14, 0.23]], x, y, z, china, sides),
    disc(0.13, x, y + 0.2, z, 0x3a2417, sides),
  );
}

export function cafeTable(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 29);
  const paint = [0x3c5a49, 0x3b4a52, 0x7c3a30][seed % 3] ?? 0x3c5a49;
  // 圓桌：石面、金屬包邊、鑄鐵的中柱與三隻腳。
  const round = low ? 11 : 26;
  parts.enamel.push(disc(1, 0, 2.42, 0, 0xc9c4b8, round));
  parts.trim.push(
    turned(low ? [[1.02, 2.33], [1.02, 2.425]] : [[0.94, 2.32], [1.02, 2.34], [1.02, 2.42], [0.99, 2.428]], 0, 0, 0, 0x8d8a80, round),
    turned(low ? [[0.13, 0.1], [0.07, 0.6], [0.07, 2.34]] : [[0.2, 0.14], [0.1, 0.32], [0.065, 0.6], [0.065, 1.9], [0.12, 2.14], [0.42, 2.32]], 0, 0, 0, IRON, low ? 5 : 9),
  );
  for (const angle of [0.4, 0.4 + (Math.PI * 2) / 3, 0.4 + (Math.PI * 4) / 3]) {
    parts.trim.push(strap(low ? [[0.05, 0.2], [0.72, 0.03]] : [[0.05, 0.3], [0.28, 0.22], [0.55, 0.07], [0.74, 0.035]], 0.07, -0.06, 0.06, IRON).rotateY(angle));
  }
  for (const side of [-1, 1]) {
    // 椅子面向桌子，各自拉開一點、轉一點。
    const [out, turn] = [1.6 + 0.1 * rng(), (side < 0 ? Math.PI / 2 : -Math.PI / 2) + (rng() - 0.5) * 0.3];
    const drift = (rng() - 0.5) * 0.2;
    addParts(parts, foldingChair(paint, low, rng), (piece) => piece.rotateY(turn).translate(side * out, 0.02, drift));
  }
  cup(parts, 0.42, 2.42, 0.35, low);
  if (!low) {
    cup(parts, -0.5, 2.42, -0.2, low);
    // 糖罐與夾著的菜單（沒有字）。
    parts.enamel.push(tube(0.075, 0.085, 0.24, -0.12, 2.42, -0.52, 0xd9d6cc, 8));
    parts.trim.push(disc(0.075, -0.12, 2.66, -0.52, 0x9da19f, 8));
    parts.trim.push(rod([-0.1, 2.44, 0.55], [-0.36, 2.44, 0.5], 0.012, 0.012, 0xb9bdbb, 4));
  }
  if (seed % 2 === 0) {
    closedUmbrella(parts, [0x8d8468, 0x4c5b52, 0x7e4035][seed % 3] ?? 0x8d8468, low);
  }
}
