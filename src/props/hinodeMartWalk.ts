// 「ひのでマート」店前走道上的東西：黃色的防撞欄與「前向き駐車」牌、四個分類垃圾桶、腳踏墊、傘架、咖啡立牌、送貨用的塑膠箱、菸灰缸、一台媽媽車。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arc, bent, turned } from './alleyKit';
import { createRng } from '../core/rng';
import { solid } from './furnitureShapes';
import { bicycle } from './japanBicycle';
import { flat, type SignFace } from './japanSigns';
import { evenly, patch } from './hinodeMartKit';
import { BIN_LABELS, coffeeBoard, noseIn, welcomeMat } from './hinodeMartSigns';
import { bar, block, only, rod, shade, type Point } from './partShapes';
import { disc, panel, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe, meshOf } from './tubes';

type Detail = BuildingOptions['detail'];
const [YELLOW, STEEL, DARK] = [0xdda51c, 0xb9bdbd, 0x2a2d2e];

/** 防撞欄的中心（obstacleOutlines.ts 有同一組位置）；牌子掛在其中四座的框裡面。 */
const HOOPS = [-26.25, -18.05, -9.85, -1.65, 18.05, 26.25] as const;
const HOOP_Z = 6.3;

/** 黃色的門形鋼管：腳套、磨掉漆的地方；牌子鎖在兩根柱子中間，不會凸到車的那一邊。 */
function hoops(parts: Parts, faces: SignFace[], detail: Detail): void {
  const [half, high, radius] = [1.35, 2.6, 0.115];
  const sides = detail === 'low' ? 7 : 14;
  for (const [index, x] of HOOPS.entries()) {
    const at = (dx: number, y: number): Point => [x + dx, y, HOOP_Z];
    const tone = shade(YELLOW, 0.93 + 0.035 * (index % 4));
    parts.metal.push(pipe(bent([at(-half, 0), at(-half, high - radius), at(half, high - radius), at(half, 0)], 0.62, detail === 'low' ? 3 : 8), radius, tone, sides, 'open'));
    for (const side of [-1, 1]) {
      parts.steel.push(tube(0.123, 0.123, 0.34, x + side * half, 0, HOOP_Z, STEEL, sides));
      // 保險桿常碰到的高度，漆磨得發黑。
      parts.metal.push(tube(0.1175, 0.1175, 0.2 + 0.05 * (index % 3), x + side * half, 1.35 + 0.06 * ((index * 3) % 4), HOOP_Z, shade(YELLOW, 0.62), sides));
    }
    if (index !== 1 && index !== 5) {
      parts.trim.push(block(x - 1.17, x + 1.17, 0.92, 2.02, HOOP_Z - 0.03, HOOP_Z + 0.03, 0xe4e3dc));
      parts.steel.push(...[-1.2, 1.2].flatMap((dx) => [1.14, 1.8].map((y) => only(
        block(x + dx - 0.06, x + dx + 0.06, y - 0.05, y + 0.05, HOOP_Z - 0.05, HOOP_Z + 0.05, STEEL), 'front', 'back', 'up', 'down',
      ))));
      faces.push({ size: [2.28, 1.05], shape: flat([2.28, 1.05], [x, 1.47, HOOP_Z + 0.055]), paint: noseIn, px: 84 });
    }
  }
}

/** 每個桶子投入口的顏色與形狀。 */
const BINS = [
  { x: 15.25, color: 0x3b6ea8, mouth: 'flap' },
  { x: 17.35, color: 0x2f7a4a, mouth: 'round' },
  { x: 19.45, color: 0x8f979b, mouth: 'pair' },
  { x: 21.55, color: 0x4a4d52, mouth: 'flap' },
] as const;

/** 朝 +Z 的投入口：黑洞、外面一圈亮的邊。 */
function mouth(parts: Parts, x: number, y: number, z: number, radius: number, sides: number): void {
  const turn = <T extends ReturnType<typeof disc>>(piece: T): T => piece.rotateX(Math.PI / 2).translate(x, y, z);
  parts.matte.push(turn(disc(radius, 0, 0.012, 0, 0x0d0e0f, sides)));
  parts.steel.push(pipe(arc(x, y, z + 0.015, radius, 0, 360 - 360 / sides, sides - 1), 0.03, 0xd3d6d6, 4, 'joined'));
}

/** 四個並排的不鏽鋼垃圾桶：上半是有顏色的投入口，下半的門貼著標示。 */
function bins(parts: Parts, faces: SignFace[], detail: Detail): void {
  const rounded = solid(detail);
  const [back, front, top] = [-0.4, 1.5, 3.42];
  const sides = detail === 'low' ? 10 : 22;
  for (const [index, { x, color, mouth: kind }] of BINS.entries()) {
    const body = shade(0xc9cccb, 1 - 0.025 * (index % 3));
    const [x0, x1] = [x - 0.98, x + 0.98];
    parts.matte.push(only(block(x0 + 0.06, x1 - 0.06, 0.02, 0.24, back + 0.1, front - 0.1, DARK), 'front', 'left', 'right'));
    parts.trim.push(
      rounded(x0, x1, 0.22, top - 0.1, back, front, 0.05, body),
      // 頂蓋：前緣多出一點，往前斜一點點。
      rounded(x0 - 0.02, x1 + 0.02, top - 0.1, top, back, front + 0.05, 0.04, shade(body, 1.05)),
      // 門：四周的縫與把手。
      ...[
        [x0 + 0.1, x1 - 0.1, 2.16, 2.185], [x0 + 0.1, x1 - 0.1, 0.34, 0.365], [x0 + 0.1, x0 + 0.125, 0.34, 2.185], [x1 - 0.125, x1 - 0.1, 0.34, 2.185],
      ].map(([a = 0, b = 0, c = 0, d = 0]) => panel(a, b, c, d, front + 0.012, 0x55595a)),
    );
    parts.enamel.push(only(block(x0 + 0.13, x1 - 0.13, 2.3, 3.22, front, front + 0.05, color), 'front', 'left', 'right', 'up', 'down'));
    parts.steel.push(only(block(x1 - 0.34, x1 - 0.2, 1.84, 2.06, front, front + 0.06, STEEL), 'front', 'left', 'right', 'up', 'down'));
    const z = front + 0.05;
    if (kind === 'flap') {
      // 往裡推的蓋板：上緣有軸，下緣縮進去一道黑影。
      parts.matte.push(panel(x - 0.68, x + 0.68, 2.42, 3.1, z + 0.012, 0x101112));
      parts.enamel.push(patchOf([[x - 0.64, 2.5, z + 0.02], [x + 0.64, 2.5, z + 0.02], [x + 0.64, 3.07, z + 0.09], [x - 0.64, 3.07, z + 0.09]], shade(color, 1.25)));
      parts.steel.push(only(block(x - 0.68, x + 0.68, 3.06, 3.12, z, z + 0.1, 0xc9cccd), 'front', 'up', 'down', 'left', 'right'));
    } else if (kind === 'round') {
      mouth(parts, x, 2.76, z, 0.34, sides);
    } else {
      mouth(parts, x - 0.4, 2.76, z, 0.27, sides);
      mouth(parts, x + 0.4, 2.76, z, 0.27, sides);
    }
    faces.push({ size: [1.5, 1.15], shape: flat([1.5, 1.15], [x - 0.02, 1.34, front + 0.035]), paint: BIN_LABELS[index] ?? noseIn, px: 72 });
  }
}

/** 一片有顏色的四邊形（四個角從左下逆時針）。 */
function patchOf(corners: Parameters<typeof patch>[0], color: number): ReturnType<typeof meshOf> {
  const plain = patch(corners);
  return meshOf([...plain.getAttribute('position').array], [...plain.getAttribute('normal').array], [0, 1, 2, 0, 2, 3], color);
}

/** 門前的地墊：三塊拼起來的，印著「いらっしゃいませ」。 */
function doorMat(parts: Parts, faces: SignFace[]): void {
  const [left, wide, north, south] = [6.6, 1.5, 0.15, 3.05];
  const pieces = [0, 1, 2].map((index) => {
    const [x0, x1] = [left + index * wide + 0.015, left + (index + 1) * wide - 0.015];
    parts.matte.push(only(block(x0, x1, 0, 0.045, north, south, 0x2c2d2f), 'front', 'left', 'right', 'back'));
    return patch([[x0, 0.045, south], [x1, 0.045, south], [x1, 0.045, north], [x0, 0.045, north]], [index / 3, (index + 1) / 3]);
  });
  faces.push({ size: [3 * wide, south - north], shape: mergeGeometries(pieces), paint: welcomeMat, px: 56 });
}

/** 收起來的透明塑膠傘：白色的柄、鋼骨、垂下來的塑膠布。 */
function umbrella(parts: Parts, x: number, z: number, lean: number, turn: number, tint: number, detail: Detail): void {
  const sides = detail === 'low' ? 5 : 8;
  const move = <T extends ReturnType<typeof rod>>(piece: T): T => piece.rotateZ(lean).rotateY(turn).translate(x, 0.2, z);
  parts.enamel.push(
    move(tube(0.075, 0.11, 0.7, 0, 0.35, 0, tint, sides)),
    move(tube(0.045, 0.075, 0.95, 0, 1.05, 0, shade(tint, 0.95), sides)),
    move(tube(0.11, 0.03, 0.18, 0, 0.17, 0, shade(tint, 0.9), sides)),
    move(pipe([[0, 2.18, 0], [0, 2.62, 0], ...arc(0.09, 2.62, 0, 0.09, 150, 0, detail === 'low' ? 3 : 6), [0.18, 2.52, 0]], 0.032, 0xeeeeea, sides)),
  );
  parts.steel.push(move(rod([0, 0, 0], [0, 2.2, 0], 0.014, 0.018, STEEL, 4)));
}

/** 傘架：鋼管的框、上下兩層格子、接水盤，插著幾把客人的傘。 */
function umbrellaStand(parts: Parts, detail: Detail): void {
  const [x0, x1, z0, z1, high] = [1.2, 3.5, -0.62, 0.22, 1.75];
  const sides = detail === 'low' ? 4 : 7;
  for (const y of [high, 0.42]) {
    parts.steel.push(pipe(
      bent([[x0, y, (z0 + z1) / 2], [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0, y, (z0 + z1) / 2 - 0.02]], 0.1, detail === 'low' ? 1 : 3), 0.035,
      STEEL, sides, 'open',
    ));
  }
  const slots = evenly(x0, x1, detail === 'low' ? 0.76 : 0.38);
  parts.steel.push(
    ...[x0 + 0.06, x1 - 0.06].flatMap((x) => [z0 + 0.06, z1 - 0.06].map((z) => rod([x, 0.03, z], [x, high, z], 0.035, 0.035, STEEL, sides))),
    ...slots.slice(1, -1).map((x) => rod([x, high, z0], [x, high, z1], 0.014, 0.014, STEEL, 4)),
    rod([x0, high, (z0 + z1) / 2], [x1, high, (z0 + z1) / 2], 0.014, 0.014, STEEL, 4),
  );
  parts.metal.push(block(x0 + 0.06, x1 - 0.06, 0.12, 0.22, z0 + 0.06, z1 - 0.06, 0x8d9291));
  for (const [x, z, lean, turn, tint] of [
    [1.42, -0.42, -0.05, 0.4, 0xe3e9ea], [1.8, 0.02, 0.06, 2.1, 0xdde4e6], [2.55, -0.4, 0.04, 1.2, 0x26304e], [3.3, 0.0, -0.05, 2.9, 0xe6ebeb],
  ] as const) {
    umbrella(parts, x, z, lean, turn, tint, detail);
  }
}

/** 折疊的咖啡立牌：兩片板子往上靠在一起，底下一根橫桿。 */
function coffeeStand(parts: Parts, faces: SignFace[]): void {
  const [half, high, foot] = [0.92, 3, 0.62];
  const [turn, x, z] = [0.14, 2.5, 3.05];
  const lean = Math.atan2(foot, high);
  const long = Math.hypot(foot, high);
  const move = <T extends ReturnType<typeof block>>(piece: T): T => piece.rotateY(turn).translate(x, 0.02, z);
  for (const side of [0, Math.PI]) {
    // 板子先直著做，繞著下緣往裡靠，再轉到前面或後面。
    const stand = <T extends ReturnType<typeof block>>(piece: T): T => move(piece.rotateX(-lean).translate(0, 0, foot).rotateY(side));
    parts.trim.push(
      stand(block(0.02 - half, half - 0.02, 0.24, long, -0.06, 0, 0x3a2a20)),
      ...[-half, half - 0.09].map((left) => stand(block(left, left + 0.09, 0, long, -0.07, 0.035, 0x5b4332))),
    );
    faces.push({ size: [1.64, 2.6], shape: stand(flat([1.64, 2.6], [0, 1.68, 0.03])), paint: coffeeBoard, px: 72 });
  }
  parts.trim.push(move(rod([half - 0.04, 0.7, -0.45], [half - 0.04, 0.7, 0.45], 0.02, 0.02, STEEL, 4)));
}

/** 麵包與飲料送來時裝的塑膠箱：收好疊在牆邊，等下一班車收回去。 */
function crates(parts: Parts, detail: Detail): void {
  const rng = createRng(505);
  const stack = (x: number, z: number, half: number, deep: number, high: number, colors: readonly number[]): void => {
    colors.forEach((color, level) => {
      const [y, shift] = [0.03 + level * high, 0.05 * (rng() - 0.5)];
      const [x0, x1, z0, z1] = [x - half + shift, x + half + shift, z - deep, z + deep];
      const paint = shade(color, 0.92 + 0.12 * rng());
      parts.matte.push(
        only(block(x0 + 0.05, x1 - 0.05, y, y + high, z0 + 0.05, z1 - 0.05, shade(paint, 0.72)), 'front', 'left', 'right', 'up'),
        ...[y, y + high - 0.12].map((at) => only(block(x0, x1, at, at + 0.1, z0, z1, paint), 'front', 'left', 'right', 'up', 'down')),
        ...(detail === 'low' ? [] : evenly(x0, x1 - 0.08, 0.36).map((at) => only(
          block(at, at + 0.08, y + 0.08, y + high - 0.1, z1 - 0.05, z1 - 0.01, paint), 'front', 'left', 'right',
        ))),
        ...[x0 + 0.02, x1 - 0.1].map((at) => only(block(at, at + 0.08, y + 0.08, y + high - 0.1, z0, z1 - 0.005, paint), 'left', 'right', 'front')),
      );
    });
    // 最上面那一箱是空的：看得到裡面的底。
    const y = 0.03 + colors.length * high;
    parts.matte.push(only(block(x - half + 0.1, x + half - 0.1, y - 0.03, y + 0.005, z - deep + 0.1, z + deep - 0.1, shade(colors[colors.length - 1] ?? DARK, 0.45)), 'up'));
  };
  stack(25.35, 0.95, 0.78, 0.56, 0.44, [0x2d6aa8, 0x2d6aa8, 0x2d6aa8, 0x2d6aa8, 0x2d6aa8]);
  stack(27.1, 0.98, 0.82, 0.58, 0.44, [0xc98a1e, 0xc98a1e, 0xc98a1e]);
  stack(28.5, 0.75, 0.46, 0.46, 0.8, [0xb5382c, 0xb5382c]);
}

/** 直立的菸灰缸：不鏽鋼圓筒、上面一片濾網。 */
function ashtray(parts: Parts, x: number, z: number, detail: Detail): void {
  const sides = detail === 'low' ? 9 : 20;
  parts.steel.push(turned([[0.44, 0.03], [0.44, 0.1], [0.36, 0.13], [0.36, 2.2], [0.42, 2.24], [0.42, 2.36], [0.37, 2.38], [0.33, 2.3]], x, 0, z, 0xc3c7c8, sides));
  parts.metal.push(disc(0.35, x, 2.31, z, 0x3a3c3c, sides));
  parts.matte.push(...evenly(-0.24, 0.24, 0.12).map((dx) => bar([x + dx, 2.325, z - 0.24], [x + dx, 2.325, z + 0.24], 0.02, 0x9a9d9d)));
}

export function storeWalk(parts: Parts, faces: SignFace[], { detail }: BuildingOptions): void {
  hoops(parts, faces, detail);
  bins(parts, faces, detail);
  doorMat(parts, faces);
  umbrellaStand(parts, detail);
  coffeeStand(parts, faces);
  crates(parts, detail);
  ashtray(parts, -28.4, 0.75, detail);
  bicycle(parts, [-24.1, 0, 2.3], 82, 0x7c2f35, detail);
}
