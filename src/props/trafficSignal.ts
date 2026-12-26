// 美式路口的紅綠燈：懸臂桿（signal）與近端的單柱（signalPost）；燈頭、行人號誌、按鈕與桿腳共用。
// 單位是英尺，原點在桿腳，燈都朝 +Z；懸臂往 −X 伸到車道上面，桿子的 +X 側是人行道。紅燈亮、行人號誌是手掌，其餘的燈都暗著。
import { CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { around, eased, type FurnitureParts, GALVANISED, lampLight, type LampLight, oval, plate, skin, solid, tapered } from './furnitureShapes';
import { dot, glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, cylinder, only, polygons, rod, shade, type Point } from './partShapes';
import { disc, panel, tube, type BuildingOptions } from './storefrontKit';
import { meshOf, pipe } from './tubes';

const BLACK = 0x202223;
/** 由下往上三顆燈：沒亮的綠、沒亮的黃、亮著的紅（null）。 */
const LENSES = [0x0f3a2e, 0x5a3f0c, null] as const;
const RED: LampLight = { day: [2.4, 0.09, 0.04], night: [9, 0.35, 0.15], nightLow: [1.5, 0.03, 0.015] };
const HAND: LampLight = { day: [1.7, 0.42, 0.03], night: [3, 0.74, 0.05], nightLow: [1.15, 0.27, 0.015] };

/** 燈頭：三節各 14 吋，燈箱半寬、深，燈面的半徑，背板比燈箱大多少。 */
const HEAD = { height: 3.5, half: 0.57, deep: 0.5, lens: 0.465, border: 0.42 } as const;
/** 懸臂多長；上面的燈頭離桿子多遠（第二個在車道正中間）、底有多高（背板的下緣在 15.2 ft）。 */
const ARM_FT = 26.4;
const ARM_HEADS = [-17.6, -25.5] as const;
const HEAD_Y = 15.62;

/** 懸臂的中心線：從桿子往外先陡後平。 */
const armPoint = (x: number): Point => [x, 16.35 + 1.05 * (1 - (1 - Math.min(1, -x / ARM_FT)) ** 2.4), 0];

/** 燈前面的遮光罩：下面開口的圓筒，前緣上長下短，微微低頭；裡外兩面都看得到。 */
function visor(x: number, y: number, z: number, steps: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const [radius, sign] of [[0.54, 1], [0.52, -1]] as const) {
    const first = positions.length / 3;
    for (let step = 0; step <= steps; step += 1) {
      const angle = ((-52 + (284 * step) / steps) * Math.PI) / 180;
      const [across, up] = [Math.cos(angle), Math.sin(angle)];
      const reach = 0.32 + 0.29 * (up + 0.79);
      positions.push(x + radius * across, y + radius * up, z, x + radius * across, y + radius * up - 0.08 * reach, z + reach);
      normals.push(sign * across, sign * up, 0, sign * across, sign * up, 0);
      if (step > 0) {
        const at = first + 2 * step - 2;
        indices.push(at, sign > 0 ? at + 2 : at + 3, sign > 0 ? at + 3 : at + 2, at, sign > 0 ? at + 3 : at + 1, sign > 0 ? at + 1 : at + 3);
      }
    }
  }
  return meshOf(positions, normals, indices, BLACK);
}

/** 一顆燈的燈面：微微凸出來；low 是平的。 */
function lens(x: number, y: number, z: number, low: boolean): BufferGeometry {
  if (low) {
    return dot(x, y, z + 0.03, HEAD.lens, 0xffffff, 8);
  }
  const [bulge, curve] = [0.07, 1.6];
  const cap = new SphereGeometry(curve, 14, 2, 0, Math.PI * 2, 0, Math.asin(HEAD.lens / curve)).rotateX(Math.PI / 2);
  return tinted(cap.translate(x, y, z + bulge - curve), 0xffffff);
}

/** 三顆 12 吋燈的燈頭：中線在 x、底在 y，燈箱的背面在 z；plated 有四周的黑色背板。 */
function signalHead(parts: FurnitureParts, x: number, y: number, z: number, plated: boolean, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const { height, half, deep, border } = HEAD;
  const front = z + deep;
  if (low) {
    parts.matte.push(block(x - half, x + half, y, y + height, z, front, BLACK));
  }
  if (plated) {
    const [w, y0, y1, cut] = [half + border, y - border, y + height + border, 0.2];
    const outline = [[-w + cut, y0], [w - cut, y0], [w, y0 + cut], [w, y1 - cut], [w - cut, y1], [-w + cut, y1], [-w, y1 - cut], [-w, y0 + cut]] as const;
    const side = (at: number): Vector3[] => outline.map(([dx, up]) => new Vector3(x + dx, up, at));
    parts.matte.push(polygons([side(z + 0.3), side(z + 0.27).reverse()], shade(BLACK, 1.12)));
  }
  for (const [index, unlit] of LENSES.entries()) {
    const base = y + (index * height) / 3;
    const middle = base + height / 6;
    if (!low) {
      parts.matte.push(eased(x - half, x + half, base + 0.012, base + height / 3 - 0.012, z, front, 0.06, BLACK));
    }
    parts.matte.push(visor(x, middle, front - 0.01, low ? 5 : 12));
    const glass = lens(x, middle, front, low);
    if (unlit === null) {
      // 中間最亮，靠邊暗一點。
      const lit = glowing(glass, lampLight(RED, options));
      parts.inside.push(tinge(lit, (px, py) => 1.08 - 0.42 * (((px - x) ** 2 + (py - middle) ** 2) / HEAD.lens ** 2)));
    } else {
      parts.enamel.push(tinted(glass, unlit));
    }
  }
}

/** 舉起的手掌（號誌的「不要走」），框在寬 0.72、高 0.92 的格子裡：手掌、四根手指、拇指。 */
function hand(x: number, y: number, z: number): BufferGeometry {
  const finger = (left: number, top: number): readonly (readonly [number, number])[] => [[left, 0.46], [left + 0.125, 0.46], [left + 0.125, top - 0.04], [left + 0.08, top], [left + 0.03, top], [left, top - 0.04]];
  const outlines = [
    [[0.3, 0], [0.62, 0], [0.72, 0.2], [0.72, 0.5], [0.16, 0.5], [0.16, 0.24]],
    finger(0.16, 0.8),
    finger(0.305, 0.94),
    finger(0.45, 1),
    finger(0.595, 0.9),
    [[0.72, 0.2], [0.93, 0.5], [0.98, 0.62], [0.88, 0.66], [0.72, 0.46]],
  ] as const;
  return polygons(outlines.map((outline) => outline.map(([u, v]) => new Vector3(x + (u - 0.55) * 0.8, y + v * 0.92, z))), 0xffffff);
}

/** 行人號誌：箱子掛在桿子的 +X 側（桿子在那裡半徑是 radius），底在 y；上面與兩側有遮光罩。 */
function pedestrianHead(parts: FurnitureParts, radius: number, y: number, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const [x0, x1, y1, back, front] = [radius + 0.24, radius + 1.68, y + 1.5, -0.3, 0.28];
  const middle = (x0 + x1) / 2;
  parts.matte.push(solid(detail)(x0, x1, y, y1, back, front, 0.07, BLACK));
  for (const up of low ? [y + 0.75] : [y + 0.25, y + 1.25]) {
    parts.matte.push(rod([radius - 0.1, up, 0], [x0 + 0.05, up, 0], 0.07, 0.07, 0x2b2e2f, low ? 4 : 7));
  }
  parts.enamel.push(panel(x0 + 0.09, x1 - 0.09, y + 0.09, y1 - 0.09, front + 0.006, 0x0b0c0d));
  parts.inside.push(glowing(hand(middle, y + 0.28, front + 0.012), lampLight(HAND, options)));
  // 遮光罩：上面一片、兩側各一片，下緣往後斜。
  const [near, far, rim] = [front - 0.02, front + 0.52, y1 - 0.02];
  const cheek = (x: number): Vector3[] => [new Vector3(x, y + 0.1, near), new Vector3(x, y + 0.42, far), new Vector3(x, rim, far), new Vector3(x, rim, near)];
  const [left, right] = [cheek(x0 + 0.03), cheek(x1 - 0.03)];
  const top = [new Vector3(x0 + 0.03, rim, near), new Vector3(x0 + 0.03, rim, far), new Vector3(x1 - 0.03, rim, far), new Vector3(x1 - 0.03, rim, near)];
  parts.matte.push(polygons([left, [...left].reverse(), right, [...right].reverse(), top, [...top].reverse()], BLACK));
}

/** 行人按鈕：桿子的正面，桿子在那裡半徑是 radius；按鈕離地 3.5 ft，上面一面白底的說明牌（圖形與箭頭，沒有字）。 */
function pushButton(parts: FurnitureParts, radius: number, detail: BuildingOptions['detail']): void {
  const z = radius + 0.05;
  parts.trim.push(solid(detail)(-0.17, 0.17, 3.18, 3.78, radius - 0.1, radius + 0.2, 0.05, 0xc4951d));
  parts.enamel.push(dot(0, 3.44, radius + 0.206, 0.1, 0xb9bdbb, detail === 'low' ? 6 : 12), plate(-0.375, 0.375, 3.92, 4.92, z - 0.03, z, 0xd8d8d0));
  const [ink, at] = [0x1f2122, z + 0.006];
  parts.enamel.push(
    ...[[3.96, 3.985], [4.37, 4.395], [4.855, 4.88]].map(([low = 0, high = 0]) => panel(-0.335, 0.335, low, high, at, ink)),
    // 往右的箭頭；上面一格是手掌。
    polygons([[new Vector3(-0.2, 4.15, at), new Vector3(0.06, 4.15, at), new Vector3(0.06, 4.21, at), new Vector3(-0.2, 4.21, at)], [new Vector3(0.05, 4.08, at), new Vector3(0.22, 4.18, at), new Vector3(0.05, 4.28, at)]], ink),
    ...(detail === 'low' ? [] : [hand(0, 0, 0).scale(0.42, 0.42, 1).translate(0, 4.44, at)].map((piece) => tinted(piece, 0xb5481d))),
  );
}

/** 桿腳：墊在底下的水泥漿、圓鐵板、一圈螺栓、桿子焊在板上的一圈，與檢修孔的蓋子。 */
function foot(parts: FurnitureParts, radius: number, bolts: number, detail: BuildingOptions['detail']): void {
  const low = detail === 'low';
  const reach = radius + 0.46;
  parts.stone.push(tube(reach - 0.05, reach + 0.03, 0.06, 0, 0, 0, 0x8d8a82, low ? 8 : 18));
  parts.rust.push(cylinder(reach, reach, 0.09, 0, 0.05, 0, shade(GALVANISED, 0.86), low ? 8 : 18));
  if (low) {
    return;
  }
  parts.rust.push(turned([[radius + 0.09, 0.13], [radius + 0.03, 0.26]], 0, 0, 0, shade(GALVANISED, 0.8), 16));
  for (let bolt = 0; bolt < bolts; bolt += 1) {
    const angle = ((bolt + 0.5) / bolts) * Math.PI * 2;
    const [x, z] = [Math.sin(angle) * (reach - 0.17), Math.cos(angle) * (reach - 0.17)];
    parts.rust.push(tube(0.095, 0.095, 0.12, x, 0.14, z, 0x777b79, 6), disc(0.095, x, 0.26, z, 0x8d918f, 6), tube(0.045, 0.045, 0.14, x, 0.26, z, 0x6d6257, 5), disc(0.045, x, 0.4, z, 0x7c7064, 5));
  }
  parts.rust.push(...around(0.9, [eased(-0.2, 0.2, 1.25, 1.95, radius - 0.09, radius + 0.035, 0.03, shade(GALVANISED, 0.93))]));
}

/** 鍍鋅的桿身：[半徑, 高度] 由下往上；越靠近地面越髒，每一段的深淺略有不同。 */
function shaft(outline: readonly (readonly [number, number])[], sides: number): BufferGeometry {
  return tinge(turned(outline, 0, 0, 0, GALVANISED, sides), (x, y, z) => (0.94 + 0.06 * Math.sin(5 * Math.atan2(x, z) + y)) * (0.78 + 0.22 * Math.min(1, y / 3)));
}

/** 懸臂與桿子相接的地方：焊在桿子上的鐵箱、兩片對鎖的鐵板與四顆螺帽。 */
function armFlange(parts: FurnitureParts, detail: BuildingOptions['detail']): void {
  const [y, tone] = [16.42, shade(GALVANISED, 0.92)];
  if (detail === 'low') {
    parts.rust.push(only(block(-0.92, -0.2, y - 0.6, y + 0.6, -0.42, 0.42, tone), 'front', 'back', 'left', 'up', 'down'));
    return;
  }
  parts.rust.push(eased(-0.76, -0.2, y - 0.5, y + 0.5, -0.3, 0.3, 0.05, tone));
  for (const x of [-0.84, -0.94]) {
    parts.rust.push(eased(x, x + 0.08, y - 0.64, y + 0.64, -0.48, 0.48, 0.02, GALVANISED));
  }
  for (const [dy, dz] of [[-0.48, -0.34], [-0.48, 0.34], [0.48, -0.34], [0.48, 0.34]] as const) {
    parts.rust.push(rod([-0.94, y + dy, dz], [-1.08, y + dy, dz], 0.075, 0.075, 0x7d817f, 6));
  }
}

/** 頂上的路燈（沒有亮）：從桿頂彎出去的燈臂、扁的 LED 燈頭與頂上的光感器。 */
function streetLight(parts: FurnitureParts, detail: BuildingOptions['detail']): void {
  const low = detail === 'low';
  const reach = low ? [0, 0.35, 1] : [0, 0.12, 0.28, 0.48, 0.72, 1];
  const path = reach.map((t): Point => [-0.2 - 7.7 * t, 24.35 + 2.72 * (1 - (1 - t) ** 2.3), 0]);
  parts.rust.push(tapered(path, 0.15, 0.085, GALVANISED, low ? 5 : 8, 'open'));
  const lamp = (x: number, halfY: number, halfZ: number, sides: number): Vector3[] => oval(0, 0, 0, halfY, halfZ, 4, sides).map((point) => new Vector3(x, 27.12 + point.x, point.z));
  parts.rust.push(
    skin(
      (low ? [[-7.8, 0.12, 0.2], [-8.7, 0.16, 0.5], [-10.2, 0.1, 0.46]] : [[-7.6, 0.1, 0.13], [-8, 0.12, 0.2], [-8.6, 0.17, 0.5], [-9.9, 0.15, 0.52], [-10.25, 0.07, 0.4]]).map(([x = 0, y = 0, z = 0]) => lamp(x, y, z, low ? 6 : 12)),
      0x8b8f8e,
    ),
  );
  parts.enamel.push(only(block(-9.85, -8.75, 26.94, 27, -0.36, 0.36, 0xb9bdb8), 'down', 'front', 'back', 'left', 'right'));
  if (!low) {
    parts.rust.push(eased(-0.5, -0.1, 24, 24.75, -0.2, 0.2, 0.04, shade(GALVANISED, 0.92)));
    parts.trim.push(cylinder(0.1, 0.1, 0.2, -8.3, 27.26, 0, 0x3a4c66, 8));
  }
}

/** 懸臂上的燈頭：背後一根直的支架夾在懸臂上，上下各一根短管鎖住燈箱；high 還有垂下來的電線。 */
function hungHead(parts: FurnitureParts, x: number, options: BuildingOptions): void {
  const z = 0.42;
  const low = options.detail === 'low';
  const [, arm] = armPoint(x);
  signalHead(parts, x, HEAD_Y, z, true, options);
  const [sides, tone] = [low ? 4 : 6, 0x5d6160];
  parts.rust.push(rod([x, HEAD_Y + 0.3, 0.27], [x, HEAD_Y + 3.2, 0.27], 0.06, 0.06, tone, sides));
  if (low) {
    return;
  }
  for (const up of [0.4, 3.1]) {
    parts.rust.push(rod([x, HEAD_Y + up, 0.27], [x, HEAD_Y + up, z + 0.02], 0.05, 0.05, tone, sides));
  }
  parts.rust.push(rod([x - 0.13, arm, 0], [x + 0.13, arm, 0], 0.235, 0.235, tone, 12));
  parts.matte.push(pipe([[x + 0.3, arm + 0.1, 0.05], [x + 0.38, arm + 0.75, 0.12], [x + 0.2, HEAD_Y + 3.05, 0.3], [x + 0.12, HEAD_Y + 2.9, z + 0.02]], 0.028, 0x17191a, 4, 'open'));
}

export function signal(parts: FurnitureParts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  foot(parts, 0.46, 6, detail);
  parts.rust.push(
    shaft(low ? [[0.47, 0.1], [0.4, 12], [0.33, 25.1], [0.01, 25.3]] : [[0.47, 0.12], [0.455, 1.4], [0.44, 4], [0.415, 9], [0.38, 16.4], [0.335, 25.1], [0.3, 25.24], [0.01, 25.32]], low ? 7 : 16),
    tapered([...(low ? [-0.3, -5, -12] : [-0.9, -2.5, -5, -8, -11.5, -16, -21]), -ARM_FT].map(armPoint), low ? 0.33 : 0.31, 0.15, GALVANISED, low ? 6 : 12),
  );
  armFlange(parts, detail);
  streetLight(parts, detail);
  for (const x of ARM_HEADS) {
    hungHead(parts, x, options);
  }
  if (!low) {
    // 偵測車流的攝影機：立在懸臂上，朝著來車。
    const [x, arm] = [-5.6, armPoint(-5.6)[1]];
    parts.rust.push(rod([x, arm, 0], [x, arm + 1.75, 0], 0.045, 0.045, 0x8b8f8e, 6));
    parts.trim.push(eased(x - 0.13, x + 0.13, 0, 0.27, -0.35, 0.45, 0.04, 0xc9cac4).rotateX(0.16).translate(0, arm + 1.75, 0));
  }
  pedestrianHead(parts, 0.42, 8, options);
  pushButton(parts, 0.44, detail);
}

export function signalPost(parts: FurnitureParts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  foot(parts, 0.27, 4, detail);
  parts.rust.push(shaft(low ? [[0.25, 0.1], [0.19, 9.7]] : [[0.25, 0.12], [0.245, 1.2], [0.23, 4], [0.19, 9.7]], low ? 7 : 14));
  // 桿頂的套筒與接線盒，燈頭坐在上面。
  parts.matte.push(tinted(new CylinderGeometry(0.24, 0.24, 0.5, low ? 6 : 12).translate(0, 9.85, 0), 0x2b2e2f));
  signalHead(parts, 0, 10.08, -0.25, false, options);
  pedestrianHead(parts, 0.2, 7.3, options);
  pushButton(parts, 0.24, detail);
}
