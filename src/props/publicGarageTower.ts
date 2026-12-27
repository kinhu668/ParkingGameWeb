// 3-1 街角的樓梯間與直立的 PARK 招牌（在會看穿的那一組）：預鑄的牆板、整條的玻璃，玻璃後面一折一折的樓梯。
// 這一組不能用透明的玻璃，所以玻璃是會反射街景的光亮面，樓梯與樓梯間的燈畫在它外面一點點。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { EAST, place, WEST, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { grid } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { block, only, polygons, shade } from './partShapes';
import { AROUND, BLADE, BLUE, FRONT, STOREY, STOREYS, TOWER, type Words } from './publicGarageKit';
import { lettering } from './signLetters';
import { panel, wall, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const PRECAST = 0xc9c2b2;
const MULLION = 0x33383b;
/** 玻璃：偏灰的，映出來的天才不會藍過頭。 */
const PANE = 0x7d8890;
/** 玻璃那一條：x 與高度。 */
const GLASS = { x0: 21, x1: 29, y0: 13.4, y1: 56.6 } as const;

/** 一面預鑄的牆（朝 +Z）：每層樓一道橫縫，中間一道直縫；壓頂流下來的水痕一條深一條淺。 */
function face(side: AlleyParts, x0: number, x1: number, seed: number, low: boolean): void {
  const rng = createRng(seed);
  const [base, top] = [TOWER.base ?? 0, TOWER.top];
  const cells = Math.ceil((x1 - x0) / (low ? 4 : 1.3));
  const tones = Array.from({ length: cells + 1 }, () => rng());
  const levels = [base, ...STOREYS, 54, top];
  for (const [index, y0] of levels.slice(0, -1).entries()) {
    const y1 = levels[index + 1] ?? top;
    const tone = 0.95 + 0.08 * rng();
    side.stone.push(tinge(grid([x0, y0, 0], [x1 - x0, 0, 0], [0, y1 - y0, 0], cells, 1, PRECAST), (x, y) => tone * (1 - 0.3 * (tones[Math.round(((x - x0) / (x1 - x0)) * cells)] ?? 0) ** 3 * ((y - y0) / (y1 - y0)))));
    side.trim.push(panel(x0, x1, y1 - 0.05, y1 + 0.05, 0.02, 0x47433b));
  }
  if (x1 - x0 > 8) {
    side.trim.push(panel((x0 + x1) / 2 - 0.045, (x0 + x1) / 2 + 0.045, base, top, 0.03, 0x47433b));
  }
}

/** 樓梯的水泥隔著玻璃看，要比玻璃亮一點：靠窗的一段、後面往回折的一段。低細節的玻璃只映得到藍色的天，比較亮也比較藍。 */
const CONCRETE: Readonly<Record<'low' | 'high', { readonly near: Rgb; readonly far: Rgb }>> = {
  low: { near: [0.15, 0.2, 0.25], far: [0.085, 0.135, 0.19] },
  high: { near: [0.115, 0.14, 0.155], far: [0.06, 0.078, 0.09] },
};
const RAIL: Rgb = [0.022, 0.028, 0.032];

type Spot = readonly [x: number, y: number];
/** 平面上的一片沿著水平線 edge 裁開，只留上面（way 1）或下面（−1）。 */
const trimmed = (corners: readonly Spot[], edge: number, way: 1 | -1): Spot[] =>
  corners.flatMap(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length] ?? [x, y];
    const [here, next] = [way * (y - edge), way * (nextY - edge)];
    const crossing: Spot = [x + ((nextX - x) * here) / (here - next), edge];
    return [...(here >= 0 ? [[x, y] as const] : []), ...(here * next < 0 ? [crossing] : [])];
  });

/** 玻璃後面的樓梯：每層兩段、來回折，一階一階的；兩頭的平台、扶手，平台上一盞燈。低細節只有斜的板子。 */
function stairs(side: AlleyParts, z: number, low: boolean, lampsLit: boolean): void {
  const [x0, x1, half] = [GLASS.x0 + 0.2, GLASS.x1 - 0.2, STOREY / 2];
  const [left, right] = [x0 + 1.5, x1 - 1.5];
  const steps = low ? 1 : 9;
  const { near, far } = CONCRETE[low ? 'low' : 'high'];
  const add = (light: Rgb, out: number, corners: readonly Spot[]): void => {
    const shown = trimmed(trimmed(corners, GLASS.y0, 1), GLASS.y1, -1);
    if (shown.length > 2) {
      side.inside.push(glowing(polygons([shown.map(([x, y]) => new Vector3(x, y, z + out))], 0), light));
    }
  };
  const level = (light: Rgb, out: number, a: number, b: number, top: number, thick: number): void => { add(light, out, [[a, top - thick], [b, top - thick], [b, top], [a, top]]); };
  /** 一段：從 xa 爬到 xb；底是斜的板子，上緣是一階一階的。 */
  const flight = (light: Rgb, out: number, xa: number, ya: number, xb: number, yb: number): void => {
    const [run, rise] = [(xb - xa) / steps, (yb - ya) / steps];
    for (let step = 0; step < steps; step += 1) {
      const [from, to, y] = [xa + step * run, xa + (step + 1) * run, ya + step * rise];
      const corners: Spot[] = [[from, y - 0.95], [to, y + rise - 0.95], [to, y + rise], [from, low ? y : y + rise]];
      add(light, out, run > 0 ? corners : corners.reverse());
    }
    if (!low) {
      const rail: Spot[] = [[xa, ya + 2.9], [xb, yb + 2.9], [xb, yb + 3.05], [xa, ya + 3.05]];
      add(RAIL, out + 0.01, run > 0 ? rail : rail.reverse());
    }
  };
  for (const floor of [13 + 3 - STOREY, ...STOREYS.map((base) => base + 3)]) {
    const middle = floor + half;
    flight(far, 0, right, middle, left, floor + STOREY);
    flight(near, 0.02, left, floor, right, middle);
    // 樓板從一頭到另一頭；中間的平台只在右邊。
    level(near, 0.05, x0, left + 0.3, floor, 0.8);
    level(near, 0.05, right - 0.3, x1, middle, 0.8);
    if (middle + 3.2 < GLASS.y1) {
      side.inside.push(...[[right - 0.2, middle + 3.9], [x0 + 0.3, floor + 4]].filter(([, y = 0]) => y > GLASS.y0 + 1).map(([x = 0, y = 0]) => glowing(panel(x, x + 1.2, y, y + 0.16, z + 0.05, 0), lampsLit ? [0.95, 1, 1.02] : [0.1, 0.1, 0.1])));
    }
  }
}

/** 整條的玻璃：一片一片微微歪向不同的方向，反射的街景才會斷開。 */
function glass(side: AlleyParts, low: boolean, lampsLit: boolean): void {
  const rng = createRng(0x61);
  const { x0, x1, y0, y1 } = GLASS;
  const rows = low ? 6 : 12;
  const tall = (y1 - y0) / rows;
  const z = -0.42;
  for (let row = 0; row < rows; row += 1) {
    for (const x of [x0, x0 + 4]) {
      const pane = grid([x, y0 + row * tall, z], [4, 0, 0], [0, tall, 0], 1, 1, shade(PANE, 0.9 + 0.2 * rng()));
      const normal = new Vector3(0.03 * (rng() - 0.5), 0.03 * (rng() - 0.5), 1).normalize();
      const normals = pane.getAttribute('normal');
      for (let index = 0; index < normals.count; index += 1) {
        normals.setXYZ(index, normal.x, normal.y, normal.z);
      }
      side.steel.push(pane);
    }
  }
  stairs(side, z + 0.04, low, lampsLit);
  const bar = (left: number, right: number, bottom: number, high: number): BufferGeometry => only(block(left, right, bottom, high, z, -0.2, MULLION), 'front', 'left', 'right', 'up', 'down');
  side.trim.push(
    ...[x0 + 0.1, (x0 + x1) / 2, x1 - 0.1].map((x) => bar(x - 0.1, x + 0.1, y0, y1)),
    ...Array.from({ length: rows + 1 }, (_, row) => bar(x0, x1, y0 + row * tall - 0.08, y0 + row * tall + 0.08)),
  );
}

function tower(roof: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const { x0, x1, back, front, top } = TOWER;
  const base = TOWER.base ?? 0;
  place(roof, 0, 0, front, (side) => {
    face(side, x0, GLASS.x0, 81, low);
    face(side, GLASS.x1, x1, 82, low);
    side.stone.push(wall([GLASS.x0, GLASS.x1, base, top], 0, PRECAST, [[GLASS.x0, GLASS.x1, GLASS.y0, GLASS.y1]], 0.42));
    glass(side, low, lampsLit);
  });
  place(roof, EAST, x1, 0, (side) => { face(side, -front, -back, 83, low); });
  // 西面只有高過停車樓層的一段與凸出街面的一條看得到。
  roof.stone.push(only(block(x0, x1, base, top, back, front, PRECAST), 'back', 'left', 'up', 'down'));
  roof.trim.push(only(block(x0 - 0.08, x1 + 0.08, top - 0.35, top + 0.1, back - 0.08, front + 0.08, shade(PRECAST, 0.8)), ...AROUND, 'up', 'down'));
}

/** 直立的招牌：藍色的箱子、鋁框、兩面由上往下的字、三根撐到牆上的鋼管。 */
function blade(roof: AlleyParts, words: Words, low: boolean): void {
  const [x0, x1, y0, y1, z0, z1] = [BLADE.x0, BLADE.x1, BLADE.base ?? 0, BLADE.top, 91.5, BLADE.front - 0.1];
  const middle = (x0 + x1) / 2;
  roof.trim.push(
    only(block(x0, x1, y0, y1, z0, z1, BLUE), 'left', 'right'),
    ...[[y0 - 0.12, y0 + 0.12, z0 - 0.1, z1 + 0.1], [y1 - 0.12, y1 + 0.12, z0 - 0.1, z1 + 0.1], [y0, y1, z0 - 0.1, z0 + 0.12], [y0, y1, z1 - 0.12, z1 + 0.1]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(x0 - 0.06, x1 + 0.06, a, b, c, d, 0xc9ccca), ...AROUND, 'up', 'down')),
  );
  const letters = [...words.blade];
  const [high, step] = [4.7, (y1 - y0 - 1.6) / letters.length];
  for (const [turn, x] of [[EAST, x1], [WEST, x0]] as const) {
    place(roof, turn, x, (z0 + z1) / 2, (side) => {
      side.trim.push(...letters.map((letter, index) => lettering(letter, { x: 0, y: 0, z: 0, height: high, depth: 0, color: 0xece9e0 }, low ? 'low' : 'high').scale(1.45, 1, 1).translate(0, y1 - 0.8 - step * (index + 1) + (step - high) / 2, 0.05)));
      // 面板的接縫。
      side.trim.push(...[1, 2, 3].map((index) => panel((z0 - z1) / 2, (z1 - z0) / 2, y0 + ((y1 - y0) * index) / 4 - 0.02, y0 + ((y1 - y0) * index) / 4 + 0.02, 0.012, 0x123256)));
    });
  }
  for (const y of [y0 + 2, (y0 + y1) / 2, y1 - 2]) {
    roof.rust.push(pipe([[middle, y, FRONT - 0.3], [middle, y, z0]], 0.17, 0x7d8280, low ? 5 : 8, 'open'), only(block(middle - 0.42, middle + 0.42, y - 0.42, y + 0.42, FRONT, FRONT + 0.06, 0x7d8280), ...AROUND, 'up', 'down'));
  }
}

export function streetTower(roof: AlleyParts, words: Words, options: BuildingOptions): void {
  tower(roof, options);
  blade(roof, words, options.detail === 'low');
}
