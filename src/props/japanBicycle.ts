// 媽媽車（ママチャリ）：26 吋、低跨的彎管車架、前面的鋼絲籃、後面的貨架、全包的鏈蓋、前後擋泥板、單腳架。日本世界的各關共用。
// 單位是英尺。車自己的座標：往 +Z 走，y 往上，左手邊是 +X；後輪軸在 z = 0。
import { BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { arc, bent, turned } from './alleyKit';
import { cloth, skin, tapered } from './furnitureShapes';
import { block, cable, only, rod, shade, type Point } from './partShapes';
import { addParts, createParts, type Parts } from './storefrontKit';
import { pipe } from './tubes';

/** 輪子的半徑（到胎面）、前後輪軸的距離；五通（踏板的軸）的高與前後位置。 */
const [RADIUS, WHEELBASE] = [1.067, 3.64];
const [CRANK_Y, CRANK_Z] = [0.9, 1.5];
/** 轉向軸：通過車頭管的底，往後仰 22 度。 */
const STEERING = { through: new Vector3(0, 2.35, 2.94), along: new Vector3(0, 0.927, -0.375) } as const;
/** 靠單腳架停著：往左歪，龍頭跟著往左偏。 */
const [LEAN, STEER] = [degToRad(8), degToRad(13)];
const [RUBBER, BLACK, CHROME] = [0x24221f, 0x1b1c1d, 0xc9cccd];

/** 一根直的細鋼絲（輻條、車籃、煞車線）：wires 的材質會把遠處太細的撐到一個多像素寬再淡掉，不會斷成虛線。 */
function thread(from: Point, to: Point, radius: number): BufferGeometry {
  const along = new Vector3(...to).sub(new Vector3(...from));
  const piece = cable(new Vector3(), new Vector3(along.length(), 0, 0), radius, 0, 1)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), along.normalize()))
    .translate(...from);
  return piece.setAttribute('radiusM', new BufferAttribute(new Float32Array(piece.getAttribute('position').count).fill(ftToM(radius)), 1));
}

/** 一個輪子：外胎、鋼圈、花鼓、交叉的輻條與琥珀色的反光片。 */
function wheel(parts: Parts, z: number, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 14 : 30;
  const ring = (radius: number, thick: number, color: number, sides: number): BufferGeometry =>
    pipe(arc(0, 0, 0, radius, 0, 360 - 360 / steps, steps - 1), thick, color, sides, 'joined').rotateY(Math.PI / 2).translate(0, RADIUS, z);
  parts.matte.push(ring(RADIUS - 0.055, 0.055, RUBBER, detail === 'low' ? 4 : 7));
  parts.steel.push(ring(RADIUS - 0.135, 0.04, CHROME, detail === 'low' ? 3 : 4), rod([-0.17, RADIUS, z], [0.17, RADIUS, z], 0.065, 0.065, CHROME, detail === 'low' ? 5 : 8));
  const count = detail === 'low' ? 10 : 28;
  for (let index = 0; index < count; index += 1) {
    const [side, angle] = [index % 2 === 0 ? 1 : -1, (index / count) * Math.PI * 2];
    const hub = angle + (index % 4 < 2 ? 0.9 : -0.9);
    parts.wires.push(thread(
      [0.1 * side, RADIUS + 0.07 * Math.sin(hub), z + 0.07 * Math.cos(hub)], [0.01 * side, RADIUS + 0.92 * Math.sin(angle), z + 0.92 * Math.cos(angle)], 0.0042,
    ));
  }
  for (const turn of detail === 'low' ? [] : [0.7, 0.7 + Math.PI]) {
    parts.enamel.push(block(-0.035, 0.035, -0.045, 0.045, 0.5, 0.75, 0xd8791c).rotateX(-turn).translate(0, RADIUS, z));
  }
}

/** 擋泥板：彎成一道溝的薄鋼板，順著輪子從 from 度到 to 度（0 = 前、90 = 上）。 */
const mudguard = (z: number, from: number, to: number, color: number, detail: VehicleDetail): BufferGeometry =>
  cloth(detail === 'low' ? 2 : 4, detail === 'low' ? 7 : 16, (u, v) => {
    const [across, angle] = [(u - 0.5) * 2.7, degToRad(from + (to - from) * v)];
    const out = RADIUS + 0.03 + 0.07 * Math.cos(across);
    return new Vector3(-0.115 * Math.sin(across), RADIUS + out * Math.sin(angle), z + out * Math.cos(angle));
  }, color);

/** 前叉、前輪、龍頭、車籃與車燈：一起繞著轉向軸偏一點。 */
function front(parts: Parts, color: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 4 : 8;
  const steps = detail === 'low' ? 1 : 4;
  wheel(parts, WHEELBASE, detail);
  parts.enamel.push(mudguard(WHEELBASE, 46, 206, color, detail));
  for (const side of [-1, 1]) {
    parts.steel.push(pipe(bent([[0.09 * side, 2.34, 2.95], [0.16 * side, 1.62, 3.24], [0.17 * side, RADIUS, WHEELBASE]], 0.5, steps), 0.042, CHROME, sides));
    // 擋泥板與車籃的支撐桿都從輪軸拉上去。
    parts.wires.push(thread([0.19 * side, RADIUS, WHEELBASE], [0.11 * side, RADIUS - 0.42, WHEELBASE - 1.02], 0.009));
    parts.steel.push(rod([0.21 * side, RADIUS, WHEELBASE + 0.02], [0.24 * side, 2.46, WHEELBASE + 0.02], 0.016, 0.016, CHROME, 4));
  }

  // 立管與往上、往後彎的龍頭；握把、煞車把、鈴。
  parts.steel.push(
    rod([0, 2.94, 2.7], [0, 3.3, 2.56], 0.045, 0.045, CHROME, sides),
    pipe(
      bent([[-0.9, 3.5, 1.98], [-0.8, 3.54, 2.5], [-0.42, 3.42, 2.68], [-0.2, 3.3, 2.6], [0.2, 3.3, 2.6], [0.42, 3.42, 2.68], [0.8, 3.54, 2.5], [0.9, 3.5, 1.98]], 0.2, steps),
      0.037, CHROME, sides,
    ),
  );
  for (const side of [-1, 1]) {
    parts.matte.push(tapered([[0.855 * side, 3.52, 2.24], [0.905 * side, 3.5, 1.93]], 0.055, 0.062, BLACK, sides));
    parts.steel.push(pipe([[0.74 * side, 3.48, 2.52], [0.84 * side, 3.42, 2.36], [0.93 * side, 3.4, 2.04]], 0.02, CHROME, 4));
    // 煞車線從把手繞到車頭前面，再往下。
    const line: Point[] = [[0.72 * side, 3.5, 2.56], [0.5 * side, 3.62, 2.84], [0.2 * side, 3.46, 2.92], [0.05 * side, 2.9, 2.84]];
    parts.wires.push(...line.slice(1).map((to, index) => thread(line[index] ?? to, to, 0.011)));
  }

  // 車籃：上緣一圈粗的，其他是細鋼絲；口大底小。
  const [low, high] = [2.46, 3.26];
  const corner = (across: number, along: number, up: number): Point => {
    const open = (up - low) / (high - low);
    return [across * (0.48 + 0.13 * open), up, 3.06 - 0.06 * open + (0.5 + along / 2) * (0.72 + 0.24 * open)];
  };
  parts.matte.push(pipe(
    bent([corner(-1, 0, high), corner(-1, -1, high), corner(1, -1, high), corner(1, 1, high), corner(-1, 1, high), corner(-1, 0.02, high)], 0.14, detail === 'low' ? 1 : 3),
    0.024, 0x3a3835, 4, 'open',
  ));
  const [columns, rows, levels] = detail === 'low' ? [5, 4, [0, 0.5]] : [13, 9, [0, 0.12, 0.42, 0.72]];
  for (let index = 0; index <= columns; index += 1) {
    const at = (index / columns) * 2 - 1;
    parts.wires.push(
      thread(corner(at, -1, high), corner(at, -1, low), 0.007), thread(corner(at, -1, low), corner(at, 1, low), 0.007),
      thread(corner(at, 1, low), corner(at, 1, high), 0.007),
    );
  }
  for (let index = 1; index < rows; index += 1) {
    const at = (index / rows) * 2 - 1;
    parts.wires.push(
      thread(corner(-1, at, high), corner(-1, at, low), 0.007), thread(corner(-1, at, low), corner(1, at, low), 0.007),
      thread(corner(1, at, low), corner(1, at, high), 0.007),
    );
  }
  for (const level of levels) {
    const up = low + (high - low) * level;
    const loop = [corner(-1, -1, up), corner(1, -1, up), corner(1, 1, up), corner(-1, 1, up)];
    parts.wires.push(...loop.map((from, index) => thread(from, loop[(index + 1) % 4] ?? from, 0.009)));
  }

  // 前叉左邊的發電機燈。
  const lamp = (
    outline: readonly (readonly [number, number])[], tint: number,
  ): BufferGeometry => turned(outline, 0, 0, 0, tint, detail === 'low' ? 6 : 12).rotateX(Math.PI / 2).translate(0.27, 1.9, 3.12);
  parts.steel.push(lamp([[0.005, -0.12], [0.06, -0.09], [0.1, 0.02], [0.105, 0.13]], CHROME));
  parts.enamel.push(lamp([[0.1, 0.12], [0.06, 0.145], [0.005, 0.15]], 0xe9ecea));
  if (detail === 'high') {
    parts.steel.push(turned([[0.075, 0], [0.07, 0.04], [0.04, 0.075], [0.005, 0.085]], -0.5, 3.47, 2.66, CHROME, 10));
  }
}

/** 車架、鏈蓋、踏板、後輪與後擋泥板。 */
function frame(parts: Parts, color: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 5 : 9;
  const steps = detail === 'low' ? 2 : 6;
  wheel(parts, 0, detail);
  parts.enamel.push(
    mudguard(0, -14, 200, color, detail),
    rod([0, 2.38, 2.93], [0, 2.97, 2.69], 0.068, 0.068, color, sides),
    // 兩根平行的彎管：低跨，穿裙子也好上車。
    pipe(bent([[0, 2.5, 2.88], [0, 1.45, 2.42], [0, CRANK_Y, CRANK_Z]], 0.8, steps), 0.058, color, sides, 'open'),
    pipe(bent([[0, 2.8, 2.76], [0, 1.72, 2.14], [0, 1.52, 1.27]], 0.8, steps), 0.046, color, sides, 'open'),
    rod([0, CRANK_Y, CRANK_Z], [0, 2.32, 0.98], 0.058, 0.058, color, sides),
    rod([-0.13, CRANK_Y, CRANK_Z], [0.13, CRANK_Y, CRANK_Z], 0.075, 0.075, color, sides),
  );
  for (const side of [-1, 1]) {
    parts.enamel.push(
      rod([0.1 * side, CRANK_Y, CRANK_Z - 0.08], [0.2 * side, RADIUS, 0], 0.032, 0.026, color, 5),
      rod([0.06 * side, 2.12, 1.05], [0.2 * side, RADIUS, 0], 0.028, 0.026, color, 5),
    );
    parts.wires.push(thread([0.21 * side, RADIUS, 0], [0.11 * side, RADIUS - 0.1, -1.1], 0.009));
    // 曲柄與踏板：左右差半圈，踏板兩頭是反光片。
    const [y, z] = [CRANK_Y - 0.4 * side, CRANK_Z - 0.36 * side];
    parts.steel.push(rod([0.27 * side, CRANK_Y, CRANK_Z], [0.33 * side, y, z], 0.035, 0.028, CHROME, 5));
    const [inner, outer] = [Math.min(0.36 * side, 0.68 * side), Math.max(0.36 * side, 0.68 * side)];
    parts.matte.push(block(inner, outer, y - 0.04, y + 0.04, z - 0.12, z + 0.12, BLACK));
    parts.enamel.push(only(block(inner + 0.06, outer - 0.06, y - 0.028, y + 0.028, z - 0.128, z + 0.128, 0xd8791c), 'front', 'back'));
  }

  // 全包的鏈蓋：前大後小，在右邊。
  const half = detail === 'low' ? 4 : 9;
  const outline = (inset: number, x: number): Vector3[] =>
    [[CRANK_Y, CRANK_Z, 0.34, -80], [RADIUS, 0, 0.19, 96]].flatMap(([y = 0, z = 0, radius = 0, from = 0]) =>
      arc(0, 0, 0, radius - inset, from, from + 172, half).map(([forward, up]) => new Vector3(x, y + up, z + forward)),
    );
  parts.enamel.push(skin([outline(0.025, -0.285), outline(0, -0.265), outline(0, -0.2)], shade(color, 0.82)));

  // 坐墊：前窄後寬，底下兩根彈簧。
  const around = detail === 'low' ? 6 : 12;
  const saddle = ([
    [1.2, 0.03, 2.84], [1.16, 0.075, 2.85], [0.98, 0.1, 2.84], [0.8, 0.2, 2.83], [0.62, 0.33, 2.85], [0.46, 0.36, 2.88], [0.36, 0.28, 2.88], [0.33, 0.14, 2.87],
  ] as const).map(([z, wide, y]) =>
    Array.from({ length: around }, (_, index) => {
      const angle = (index / around) * Math.PI * 2;
      return new Vector3(wide * Math.cos(angle), y + Math.sin(angle) * (Math.sin(angle) > 0 ? 0.055 : 0.11), z);
    }),
  );
  parts.matte.push(skin(saddle, 0x2f2723));
  parts.steel.push(rod([0, 2.3, 0.985], [0, 2.8, 0.8], 0.044, 0.044, CHROME, sides), ...[-0.2, 0.2].map((x) => rod([x, 2.6, 0.56], [x, 2.8, 0.52], 0.06, 0.06, 0x9da1a3, 6)));
}

/** 後面的貨架、反光片、圈在後輪上的馬蹄鎖。 */
function rear(parts: Parts, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 1 : 4;
  const [top, back, forward] = [2.43, -0.78, 0.66];
  parts.steel.push(
    pipe(
      bent([[-0.06, 2.3, 1], [-0.2, top, forward], [-0.2, top, back], [0.2, top, back], [0.2, top, forward], [0.06, 2.3, 1]], 0.14, steps), 0.03, CHROME,
      detail === 'low' ? 4 : 6,
    ),
    ...(detail === 'low' ? [-0.1] : [-0.5, -0.15, 0.2, 0.52]).map((z) => rod([-0.2, top, z], [0.2, top, z], 0.02, 0.02, CHROME, 4)),
    ...[-1, 1].flatMap((side) => [-0.42, 0.16].map((z) => rod([0.23 * side, RADIUS, 0], [0.2 * side, top, z], 0.022, 0.022, CHROME, 4))),
  );
  // 貨架上夾東西的彈簧夾。
  parts.matte.push(block(-0.13, 0.13, top + 0.03, top + 0.06, -0.55, 0.42, BLACK));
  parts.enamel.push(block(-0.075, 0.075, -0.1, 0.1, -0.03, 0.03, 0xb3221c).rotateX(0.35).translate(0, 1.62, -1.12));
  parts.matte.push(pipe(arc(0, 0, 0, 0.19, -50, 230, detail === 'low' ? 5 : 10), 0.036, 0x33383b, detail === 'low' ? 3 : 6).rotateX(-0.72).translate(0, 1.9, 0.85));
}

/**
 * 停著的一台媽媽車，靠單腳架往左歪。
 * @param at 兩輪著地點的正中間（英尺）
 * @param headingDeg 車頭朝哪裡（0 = 北 −Z、90 = 東）
 * @param color 車架、擋泥板的烤漆
 */
export function bicycle(parts: Parts, at: Point, headingDeg: number, color: number, detail: VehicleDetail): void {
  const [turning, whole] = [createParts(), createParts()];
  front(turning, color, detail);
  const { through, along } = STEERING;
  const steer = new Matrix4()
    .makeTranslation(through)
    .multiply(new Matrix4().makeRotationAxis(along.clone().normalize(), STEER))
    .multiply(new Matrix4().makeTranslation(through.clone().negate()));
  addParts(whole, turning, (piece) => piece.applyMatrix4(steer));
  frame(whole, color, detail);
  rear(whole, detail);

  const parked = createParts();
  addParts(parked, whole, (piece) => piece.rotateZ(-LEAN).translate(0, 0.01, 0));
  // 單腳架撐在地上，不跟著車歪。
  parked.steel.push(rod([0.38, 0.98, 0.02], [0.66, 0.05, -0.2], 0.032, 0.028, 0x9da1a3, 5), block(0.58, 0.8, 0, 0.05, -0.26, -0.14, 0x9da1a3));
  addParts(parts, parked, (piece) => piece.translate(0, 0, -WHEELBASE / 2).rotateY(degToRad(180 - headingDeg)).translate(...at));
}
