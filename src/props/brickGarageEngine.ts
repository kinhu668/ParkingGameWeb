// 3-2 改裝店裡的機器與零件：引擎與引擎架、吊引擎的吊車、空壓機、鋁圈、桶形賽車椅、排氣管、臥式千斤頂、頂車架。
// 每一樣以自己的地面中心為原點（英尺）；正面朝 +Z。沒有任何廠牌。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import type { AlleyParts } from './alleyKit';
import { roundel, SIDES } from './brickGarageKit';
import { tyre } from './brickGarageTyres';
import { tinted } from './lotProps';
import { bar, block, only, polygons, rod, shade, type Point } from './partShapes';
import { tube } from './storefrontKit';
import { pipe } from './tubes';

const IRON = 0x2b2d30;
const ALLOY = 0x9da1a3;
const RED = 0xa3231c;

/** 直列四缸雙凸輪引擎：缸體、缸頭、紅色的汽門蓋、進氣歧管、渦輪與皮帶輪。長邊沿 X，中心在缸體中間。 */
export function engine(parts: AlleyParts, low: boolean): void {
  const sides = low ? 6 : 12;
  parts.metal.push(
    block(-0.92, 0.92, -0.62, 0.3, -0.42, 0.42, 0x4a4d50),
    block(-0.86, 0.86, -0.98, -0.62, -0.34, 0.34, 0x33363a),
    block(-0.95, 0.95, 0.3, 0.78, -0.46, 0.46, 0x8a8e90),
    // 變速箱那一頭的接盤。
    block(0.92, 1.02, -0.8, 0.55, -0.55, 0.55, 0x777b7e),
  );
  parts.enamel.push(
    only(block(-0.9, 0.9, 0.78, 1.02, 0.08, 0.42, RED), ...SIDES, 'up'),
    only(block(-0.9, 0.9, 0.78, 1.02, -0.42, -0.08, RED), ...SIDES, 'up'),
  );
  parts.matte.push(only(block(-0.84, 0.84, 0.78, 0.92, -0.08, 0.08, 0x1b1c1e), 'up', 'left', 'right'));
  // 皮帶輪與皮帶。
  if (!low) {
    for (const [y, z, r] of [[-0.6, 0, 0.3], [0.05, 0.38, 0.17], [0.5, -0.3, 0.2], [0.62, 0.22, 0.2]] as const) {
      parts.metal.push(rod([-0.95, y, z], [-1.1, y, z], r, r, 0x5a5e61, sides));
    }
    parts.matte.push(pipe([[-1.06, -0.9, 0.06], [-1.06, -0.2, 0.52], [-1.06, 0.3, 0.48], [-1.06, 0.8, 0.28], [-1.06, 0.72, -0.4], [-1.06, 0.3, -0.42], [-1.06, -0.6, -0.31]], 0.03, 0x161616, 4, 'joined'));
  }
  // 進氣歧管：一支集氣管接四支彎管。
  const runner = (x: number): Point[] => [[x, 0.5, 0.44], [x, 0.62, 0.72], [x, 0.4, 0.98]];
  for (const x of [-0.66, -0.22, 0.22, 0.66]) {
    parts.metal.push(pipe(runner(x), 0.1, ALLOY, low ? 4 : 8, 'open'));
    // 排氣歧管：四支併成一支進渦輪。
    parts.metal.push(pipe([[x, 0.42, -0.44], [x * 0.75, 0.32, -0.72], [x * 0.3 - 0.1, 0.02, -0.84]], 0.075, 0x6d5848, low ? 3 : 8, 'open'));
  }
  parts.metal.push(rod([-0.9, 0.38, 1.02], [0.95, 0.38, 1.02], 0.17, 0.17, ALLOY, sides), rod([0.95, 0.38, 1.02], [1.12, 0.38, 1.02], 0.13, 0.13, 0x3a3d40, sides));
  // 渦輪：兩個蝸殼。
  parts.metal.push(
    rod([-0.42, -0.06, -0.92], [-0.18, -0.06, -0.92], 0.27, 0.27, 0x6b5242, sides),
    rod([0.05, -0.06, -0.92], [0.27, -0.06, -0.92], 0.29, 0.29, ALLOY, sides),
    rod([-0.18, -0.06, -0.92], [0.05, -0.06, -0.92], 0.12, 0.12, 0x4a4d50, sides),
    pipe([[0.27, -0.06, -0.92], [0.42, -0.06, -0.92], [0.5, 0.1, -0.98]], 0.13, ALLOY, sides, 'capped'),
  );
}

/** 引擎架：工字形的底、四個輪子、一根斜撐的立柱，引擎用四支爪子鎖在轉盤上。引擎在離地 2.6 ft。 */
export function engineStand(parts: AlleyParts, low: boolean): void {
  const engineParts: AlleyParts = { ...parts, metal: [], enamel: [], matte: [] };
  engine(engineParts, low);
  for (const kind of ['metal', 'enamel', 'matte'] as const) {
    parts[kind].push(...engineParts[kind].map((piece) => piece.translate(0, 2.75, 0)));
  }
  const paint = 0x9c2a20;
  parts.trim.push(
    bar([-1.35, 0.32, 0], [1.75, 0.32, 0], 0.22, paint),
    bar([-1.3, 0.3, -0.95], [-1.3, 0.3, 0.95], 0.2, paint),
    bar([1.75, 0.3, -1.15], [1.75, 0.3, 1.15], 0.2, paint),
    bar([1.7, 0.4, 0], [1.7, 3, 0], 0.24, paint),
    bar([0.75, 0.42, 0], [1.6, 1.75, 0], 0.14, paint),
    rod([1.3, 2.75, 0], [1.95, 2.75, 0], 0.18, 0.18, IRON, low ? 6 : 12),
    ...[[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.42], [0.42, 0.42]].map(([z = 0, y = 0]) => bar([1.06, 2.75 + y, z], [1.36, 2.75 + y * 0.3, z * 0.3], 0.09, IRON)),
  );
  for (const [x, z] of [[-1.3, -0.95], [-1.3, 0.95], [1.75, -1.15], [1.75, 1.15]] as const) {
    parts.matte.push(rod([x - 0.05, 0.13, z], [x + 0.05, 0.13, z], 0.13, 0.13, 0x1c1c1c, low ? 6 : 10));
  }
}

/** 吊引擎的油壓吊車：兩隻腳往前伸、立柱、吊臂、油壓缸、一條鏈子。腳朝 +Z。 */
export function engineHoist(parts: AlleyParts, low: boolean): void {
  const orange = 0xc4641c;
  parts.trim.push(
    ...[-1, 1].map((side) => bar([side * 0.5, 0.36, -1.4], [side * 1.45, 0.36, 2.6], 0.22, orange)),
    bar([-0.75, 0.38, -1.4], [0.75, 0.38, -1.4], 0.24, orange),
    bar([0, 0.4, -1.4], [0, 4.7, -1.4], 0.3, orange),
    bar([0, 4.62, -1.55], [0, 6.5, 2], 0.26, orange),
    bar([0, 6.4, 1.8], [0, 7, 2.95], 0.18, shade(orange, 0.8)),
    ...[-1, 1].map((side) => bar([side * 0.62, 0.45, -1.4], [side * 0.12, 2.7, -1.4], 0.12, orange)),
  );
  parts.metal.push(rod([0, 2.1, -1.2], [0, 3.6, -0.75], 0.17, 0.17, 0x23262a, low ? 6 : 12), rod([0, 3.6, -0.75], [0, 5.35, -0.18], 0.08, 0.08, 0xb9bcbd, low ? 5 : 8));
  // 鏈子一節一節：遠看是一條帶刻痕的細桿。
  for (let link = 0; link < (low ? 3 : 9); link += 1) {
    const step = 1.5 / (low ? 3 : 9);
    parts.metal.push(rod([0, 6.95 - link * step, 2.9], [0, 6.95 - (link + 0.8) * step, 2.9], 0.035, 0.035, 0x55595c, 4));
  }
  parts.metal.push(pipe([[0, 5.45, 2.9], [0, 5.28, 2.98], [0, 5.13, 2.9], [0, 5.2, 2.78], [0, 5.3, 2.76]], 0.04, 0x9a7a20, low ? 4 : 6, 'capped'));
  for (const [x, z] of [[-0.5, -1.4], [0.5, -1.4], [-1.45, 2.6], [1.45, 2.6]] as const) {
    parts.matte.push(rod([x - 0.06, 0.15, z], [x + 0.06, 0.15, z], 0.15, 0.15, 0x1c1c1c, low ? 6 : 10));
  }
}

/** 空壓機：臥式的紅桶、上面的馬達與兩缸的幫浦、皮帶護網、壓力錶。 */
export function airCompressor(parts: AlleyParts, low: boolean): void {
  const sides = low ? 8 : 16;
  const [radius, y] = [0.78, 1.35];
  parts.trim.push(rod([-1.7, y, 0], [1.7, y, 0], radius, radius, RED, sides));
  for (const side of [-1, 1]) {
    // 桶的兩頭鼓起來。
    parts.trim.push(tinted(new SphereGeometry(radius, sides, low ? 2 : 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2).translate(side * 1.7, y, 0), shade(RED, 0.9)));
    parts.trim.push(...[-0.45, 0.45].map((z) => bar([side * 1.2, 0.7, z], [side * 1.3, 0, z * 1.25], 0.1, IRON)));
  }
  parts.trim.push(block(-1.3, 1.2, y + radius - 0.06, y + radius + 0.06, -0.5, 0.5, IRON));
  const deck = y + radius + 0.06;
  parts.metal.push(
    rod([-1.1, deck + 0.42, 0], [-0.1, deck + 0.42, 0], 0.4, 0.4, 0x54616a, sides),
    block(0.35, 0.95, deck, deck + 0.6, -0.28, 0.28, 0x3a3d40),
    ...[-0.16, 0.16].map((z) => rod([0.65, deck + 0.55, z * 1.2], [0.65, deck + 1.05, z * 2.2], 0.17, 0.15, 0x8b8f91, sides)),
    pipe([[0.65, deck + 1.05, 0.35], [0.2, deck + 1.1, 0.4], [0.1, deck + 0.4, 0.45], [0.1, deck - 0.05, 0.4]], 0.04, 0xa06a3a, low ? 4 : 6, 'open'),
  );
  // 皮帶護網在後面。
  parts.trim.push(block(-0.9, 1.05, deck + 0.05, deck + 0.95, -0.66, -0.56, 0x2a2c2f));
  parts.metal.push(rod([1.35, deck + 0.02, 0.2], [1.35, deck + 0.3, 0.2], 0.03, 0.03, 0xb08d3a, 5));
  parts.enamel.push(roundel(0.11, 1.35, deck + 0.36, 0.26, 0xe6e3d8, low ? 8 : 14));
}

/** 一個鋁圈加輪胎：軸沿 X，外側朝 +X；count 根輪輻。 */
export function alloyWheel(parts: AlleyParts, move: (piece: BufferGeometry) => BufferGeometry, color: number, count: number, low: boolean): void {
  const [radius, rim, half] = [1.02, 0.72, 0.36];
  const steps = low ? 9 : 18;
  const outline = (r: number, angle: number, x: number): Vector3 => new Vector3(x, r * Math.cos(angle), r * Math.sin(angle));
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let spoke = 0; spoke < count; spoke += 1) {
    const angle = (spoke / count) * Math.PI * 2;
    const [thin, wide] = [0.34 / count, 0.62 / count];
    faces.push([outline(0.13, angle - thin * 4, 0.2), outline(0.13, angle + thin * 4, 0.2), outline(rim - 0.05, angle + wide, 0.3), outline(rim - 0.05, angle - wide, 0.3)]);
    colors.push(color);
  }
  parts.metal.push(
    move(polygons(faces, colors)),
    move(rod([0.1, 0, 0], [0.23, 0, 0], 0.17, 0.13, shade(color, 0.85), low ? 6 : 10)),
    // 圈唇。
    move(pipe(Array.from({ length: steps }, (_, index): Point => [0.33, (rim - 0.02) * Math.cos((index / steps) * Math.PI * 2), (rim - 0.02) * Math.sin((index / steps) * Math.PI * 2)]), 0.035, shade(color, 1.1), low ? 3 : 4, 'joined')),
  );
  // 輪胎與裡面深色的桶底。
  parts.matte.push(move(tyre(radius, rim, 2 * half, 0x1d1d1d, low)), move(rod([-0.1, 0, 0], [0, 0, 0], rim, rim, 0x101010, low ? 8 : 16)));
}

/** 上下寬度不一樣的一片厚板：rows 是 [高度, 半寬]，前後 thick 厚。 */
function slab(rows: readonly (readonly [y: number, half: number])[], thick: number, color: number): BufferGeometry {
  const half = thick / 2;
  const point = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const faces = rows.slice(0, -1).flatMap(([y0, a], index) => {
    const [y1, b] = rows[index + 1] ?? [y0, a];
    return [
      [point(-a, y0, half), point(a, y0, half), point(b, y1, half), point(-b, y1, half)],
      [point(a, y0, -half), point(-a, y0, -half), point(-b, y1, -half), point(b, y1, -half)],
      [point(a, y0, half), point(a, y0, -half), point(b, y1, -half), point(b, y1, half)],
      [point(-a, y0, -half), point(-a, y0, half), point(-b, y1, half), point(-b, y1, -half)],
    ];
  });
  const [top, wide] = rows[rows.length - 1] ?? [0, 0];
  return polygons([...faces, [point(-wide, top, half), point(wide, top, half), point(wide, top, -half), point(-wide, top, -half)]], color);
}

/** 桶形賽車椅裝在辦公椅的五爪腳上。面朝 +Z。 */
export function bucketChair(parts: AlleyParts, low: boolean): void {
  const cloth = 0x9b1f1a;
  const lean = (piece: BufferGeometry, forward: number): BufferGeometry => piece.translate(0, 0, forward).rotateX(-0.2).translate(0, 1.6, -0.6);
  parts.matte.push(
    lean(slab([[0, 0.66], [0.55, 0.74], [1.05, 0.62], [1.65, 0.82], [1.95, 0.74], [2.15, 0.46], [2.75, 0.36]], 0.16, shade(cloth, 0.72)), 0),
    // 靠墊與兩側往前包的肩翼。
    lean(slab([[0.1, 0.42], [1, 0.4], [2, 0.42], [2.65, 0.28]], 0.14, cloth), 0.12),
    ...[-1, 1].map((side) => lean(slab([[0.15, 0.09], [0.9, 0.07], [1.6, 0.1], [1.9, 0.07]], 0.34, cloth).translate(side * 0.62, 0, 0), 0.2)),
    block(-0.5, 0.5, 1.5, 1.72, -0.55, 0.78, cloth),
    ...[-0.68, 0.5].map((x) => block(x, x + 0.18, 1.46, 1.98, -0.55, 0.62, shade(cloth, 0.82))),
    block(-0.3, 0.3, 1.36, 1.5, -0.3, 0.3, 0x1c1c1c),
  );
  parts.metal.push(rod([0, 0.35, 0], [0, 1.4, 0], 0.07, 0.07, 0x3a3d40, low ? 5 : 8));
  for (let leg = 0; leg < 5; leg += 1) {
    const angle = (leg / 5) * Math.PI * 2 + 0.3;
    const [x, z] = [0.95 * Math.cos(angle), 0.95 * Math.sin(angle)];
    parts.matte.push(bar([0, 0.34, 0], [x, 0.24, z], 0.1, 0x1c1c1c), tube(0.09, 0.09, 0.16, x, 0, z, 0x111111, low ? 5 : 8));
  }
}

/** 拆下來的排氣管躺在地上：中段的消音包、尾段的圓筒與亮亮的尾管。長邊沿 Z。 */
export function exhaust(parts: AlleyParts): void {
  const steel = 0x8b8d8c;
  parts.metal.push(
    pipe([[0, 0.16, -3.6], [0, 0.16, -1.6], [0.5, 0.16, -0.7], [0.5, 0.16, 1.4], [0.1, 0.2, 2.2]], 0.11, steel, 8, 'capped'),
    rod([0, 0.24, -2.9], [0, 0.24, -1.8], 0.22, 0.22, shade(steel, 0.8), 12),
    rod([0.1, 0.34, 2.1], [-0.35, 0.34, 3.6], 0.33, 0.33, shade(steel, 1.1), 12),
    rod([-0.35, 0.34, 3.6], [-0.47, 0.34, 4], 0.2, 0.23, 0xd8d2c4, 12, 0.001),
  );
}

/** 臥式千斤頂：長長的機身、四個輪子、一根斜斜的把手。長邊沿 Z，把手朝 +Z。 */
export function trolleyJack(parts: AlleyParts): void {
  parts.enamel.push(
    ...[-0.32, 0.24].map((x) => only(block(x, x + 0.08, 0.14, 0.48, -1.1, 1.05, RED), ...SIDES, 'up')),
    only(block(-0.24, 0.24, 0.2, 0.34, 0.1, 1.05, shade(RED, 0.8)), ...SIDES, 'up'),
  );
  parts.metal.push(bar([0, 0.3, 0.2], [0, 0.52, -0.95], 0.16, 0x3a3d40), tube(0.17, 0.17, 0.08, 0, 0.54, -0.98, 0x1b1b1b, 12), rod([0, 0.4, 0.95], [0, 3.1, 2.3], 0.055, 0.055, 0xb9bcbd, 8));
  parts.matte.push(rod([0, 2.6, 2.05], [0, 3.15, 2.325], 0.075, 0.075, 0x1c1c1c, 8));
  for (const [z, r] of [[-1, 0.15], [0.95, 0.12]] as const) {
    parts.matte.push(...[-0.43, 0.33].map((x) => rod([x, r, z], [x + 0.1, r, z], r, r, 0x1c1c1c, 10)));
  }
}

/** 頂車架：三角的腳、中間的齒桿，頂到 top。 */
export function jackStand(parts: AlleyParts, x: number, z: number, top: number): void {
  const paint = 0x2f3336;
  const reach = 0.36;
  parts.trim.push(
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx = 0, sz = 0]) => bar([x + sx * reach, 0.02, z + sz * reach], [x + sx * 0.08, top * 0.72, z + sz * 0.08], 0.07, paint)),
    block(x - 0.07, x + 0.07, top * 0.5, top - 0.08, z - 0.07, z + 0.07, 0x9c2a20),
    block(x - 0.2, x + 0.2, top - 0.08, top, z - 0.09, z + 0.09, paint),
  );
}
