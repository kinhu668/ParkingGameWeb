// 4-5 餐廳街每一間店裡會用到的家具：桌椅、吧台、高腳凳、酒瓶、層架、畫框與壁燈。都由店裡的燈照亮（nightSouthKit.ts 的 Room、furnish）。
// 單位是英尺；朝 +Z 做，後牆在 −Z、街在 +Z。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { glowing, pick, type Rgb } from './interiorKit';
import { crate, pendant, quad, round, sheet, slab, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';

/** 立著的一塊：四周與頂面。 */
export const chunk = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'left', 'right', 'up');

/** 朝上的一片，可以是任意的凸多邊形（從上面看逆時針）。 */
export const flatTop = (outline: readonly Spot[], y: number, color: number): BufferGeometry => polygons([outline.map(([x, z]) => new Vector3(x, y, z))], color, new Vector3(0, -99, 0));

/** 餐椅：turn 是坐的人面向哪裡（弧度，0 = +Z）。 */
export function chair({ solid, low }: Room, [x, z]: Spot, turn: number, color: number): void {
  const pieces = [
    chunk(-0.7, 0.7, 1.42, 1.56, -0.68, 0.66, shade(color, 1.15)),
    only(block(-0.7, 0.7, 2.35, 3.05, -0.78, -0.68, color), 'front', 'back', 'up', 'left', 'right'),
    ...(low ? [] : [[-0.62, -0.72], [0.62, -0.72], [-0.6, 0.58], [0.6, 0.58]].map(([dx = 0, dz = 0]) => only(block(dx - 0.05, dx + 0.05, 0, dz < 0 ? 2.4 : 1.42, dz - 0.05, dz + 0.05, shade(color, 0.8)), 'front', 'back', 'left', 'right'))),
  ];
  solid.push(...pieces.map((piece) => piece.rotateY(turn).translate(x, 0, z)));
}

/** 桌上的小蠟燭。 */
export function tableCandle({ lights, power, sides }: Room, x: number, y: number, z: number): void {
  lights.push(glowing(turned([[0.13, 0], [0.13, 0.3]], x, y, z, 0, sides), dim([2.1, 1.05, 0.3], power)));
}

/** 一杯紅酒：杯腳、半杯酒、杯口的一道反光。 */
function stemware({ lights, power, low }: Room, x: number, y: number, z: number): void {
  if (low) {
    return;
  }
  const at = (u: number, v: number): Vector3 => new Vector3(x + u, y + v, z);
  lights.push(
    glowing(polygons([[at(-0.05, 0.36), at(0.05, 0.36), at(0.1, 0.5), at(-0.1, 0.5)]], 0), dim([0.3, 0.035, 0.03], power)),
    glowing(polygons([quad(x - 0.012, x + 0.012, y, y + 0.36, z), quad(x - 0.075, x + 0.075, y + 0.69, y + 0.71, z), quad(x - 0.1, x - 0.085, y + 0.5, y + 0.69, z)], 0), dim([0.85, 0.66, 0.44], power)),
  );
}

/** 鋪著桌巾的方桌：布垂到一半、四角的褶子往外撇；兩張面對面的椅子。 */
export function clothTable(room: Room, x: number, z: number, cloth: number, wood: number): void {
  const { solid } = room;
  const [half, top, hem, flare] = [1.25, 2.5, 1.35, 0.13];
  const corners = (spread_: number, y: number): Vector3[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx = 0, sz = 0]) => new Vector3(x + sx * (half + spread_), y, z + sz * (half + spread_)));
  const [over, under] = [corners(0, top), corners(flare, hem)];
  const skirt = [0, 1, 2].map((side) => {
    const next = (side + 1) % 4;
    return [under[side], under[next], over[next], over[side]] as Vector3[];
  });
  solid.push(polygons([over, ...skirt, [under[3], under[0], over[0], over[3]] as Vector3[]], cloth, new Vector3(x, 1.5, z)), chunk(x - 0.12, x + 0.12, 0, hem, z - 0.12, z + 0.12, 0x2c231d));
  for (const side of [-1, 1]) {
    chair(room, [x + side * 1.95, z], (-side * Math.PI) / 2, wood);
    solid.push(round(0, 0, 0, 0.36, 0xe6e2d8, room.low ? 6 : 12).rotateX(-Math.PI / 2).translate(x + side * 0.72, top + 0.02, z));
    stemware(room, x + side * 0.5, top, z + 0.55);
  }
  tableCandle(room, x, top, z);
}

/** 高腳凳：皮面、一根管子、踏腳圈。 */
export function stool({ solid, low, sides }: Room, x: number, z: number, color: number, leg = 0x8d8a82): void {
  solid.push(turned([[0.55, 0], [0.55, 0.2], [0.42, 0.28], [0.01, 0.28]], x, 2.35, z, color, sides), chunk(x - 0.06, x + 0.06, 0, 2.35, z - 0.06, z + 0.06, leg));
  if (!low) {
    solid.push(turned([[0.62, 0], [0.5, 0.06], [0.06, 0.1]], x, 0, z, leg, sides), turned([[0.4, 0.85], [0.43, 0.9], [0.4, 0.95]], x, 0, z, leg, sides));
  }
}

/** 吧台或櫃台：身體一格一格的嵌板、往前伸的檯面。 */
export function counter({ solid, low }: Room, [x0, x1]: Spot, [z0, z1]: Spot, high: number, body: number, top: number): void {
  solid.push(chunk(x0, x1, 0, high - 0.16, z0, z1, body), only(block(x0 - 0.12, x1 + 0.12, high - 0.16, high, z0 - 0.1, z1 + 0.3, top), 'front', 'left', 'right', 'up', 'down'));
  const bays = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / 2.2)));
  for (const [index, x] of (low ? [] : bays.slice(0, -1)).entries()) {
    solid.push(sheet(x + 0.22, (bays[index + 1] ?? x) - 0.22, 0.6, high - 0.6, z1 + 0.03, shade(body, index % 2 === 0 ? 1.28 : 1.18)));
  }
}

const GLASS_TONES: readonly Rgb[] = [[0.035, 0.075, 0.03], [0.05, 0.1, 0.035], [0.26, 0.1, 0.02], [0.5, 0.33, 0.13], [0.09, 0.02, 0.014], [0.03, 0.045, 0.03], [0.32, 0.19, 0.06]];

/** 一面酒瓶：層板與後面透出來的光，瓶子一支一支粗細高矮不同；ys 是每一層的高度。 */
export function bottleWall({ solid, lights, low, power, rng }: Room, [x0, x1]: Spot, ys: readonly number[], z: number, wood: number, backlight: Rgb): void {
  const pitch = (ys[1] ?? 1.2) - (ys[0] ?? 0);
  for (const y of ys) {
    lights.push(glowing(polygons([quad(x0, x1, y, y + pitch - 0.1, z - 0.42)], 0), dim(backlight, power * (0.8 + 0.4 * rng()))));
    solid.push(slab(x0, x1, y - 0.1, y, z - 0.42, z, wood));
    for (let x = x0 + 0.3; x < x1 - 0.2; x += low ? 1.2 : 0.36 + 0.16 * rng()) {
      const [half, tall, tone] = [(low ? 0.24 : 0.11) + 0.04 * rng(), pitch * (0.58 + 0.24 * rng()), dim(pick(rng, GLASS_TONES, [0.3, 0.2, 0.1]), power * (0.7 + 0.6 * rng()))];
      const neck = low ? [] : [quad(x - half * 0.36, x + half * 0.36, y + tall * 0.68, y + tall, z - 0.16)];
      lights.push(glowing(polygons([quad(x - half, x + half, y, y + tall * 0.68, z - 0.16), ...neck], 0), tone));
    }
  }
}

/** 菱格的酒架：一格一格露出瓶底。 */
export function wineRack({ solid, lights, low, power, rng }: Room, [x0, x1]: Spot, [y0, y1]: Spot, z: number, wood: number): void {
  const [columns, rows] = [Math.round((x1 - x0) / (low ? 1.4 : 0.62)), Math.round((y1 - y0) / (low ? 1.2 : 0.62))];
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  solid.push(sheet(x0, x1, y0, y1, z - 0.4, shade(wood, 0.35)), ...xs.map((x) => slab(x - 0.05, x + 0.05, y0, y1, z - 0.35, z, wood)), ...ys.map((y) => slab(x0, x1, y - 0.05, y + 0.05, z - 0.35, z - 0.01, wood)));
  for (const y of low ? [] : ys.slice(0, -1)) {
    for (const x of xs.slice(0, -1)) {
      if (rng() < 0.82) {
        // 瓶口朝外，看到的是封瓶的錫箔。
        lights.push(glowing(round(x + 0.3, y + 0.25, z - 0.12, 0.13, 0, 5), dim(pick(rng, [[0.3, 0.05, 0.03], [0.34, 0.2, 0.06], [0.05, 0.05, 0.04], [0.06, 0.1, 0.05]] as const, [0.3, 0.05, 0.03]), power * (0.6 + 0.8 * rng()))));
      }
    }
  }
}

/** 掛在牆上的畫：深色的框、米色的邊、裡面幾塊顏色。 */
export function picture({ solid, low, rng }: Room, x: number, y: number, z: number, [wide, high]: Spot, frame: number, inks: readonly number[]): void {
  const layer = (inset: number, out: number, color: number): BufferGeometry => sheet(x - wide / 2 + inset, x + wide / 2 - inset, y - high / 2 + inset, y + high / 2 - inset, z + out, color);
  solid.push(layer(0, 0.06, frame), layer(0.12, 0.08, 0xe4dcc8));
  const [half, tall] = [wide / 2 - 0.3, high / 2 - 0.3];
  for (const [index, ink] of (low ? inks.slice(0, 1) : inks).entries()) {
    const [a, b] = [-half + index * half * 0.5 * rng(), half - index * half * 0.4 * rng()];
    const [c, d] = [-tall + index * tall * 0.5 * rng(), tall - index * tall * 0.7 * rng()];
    solid.push(sheet(x + a, x + b, y + c, y + d, z + 0.09 + index * 0.012, ink));
  }
}

/** 一排吊燈，每一盞都是真的在照亮房間的燈（回傳給 furnish）。 */
export function pendantRow(room: Room, xs: readonly number[], y: number, z: number, radius: number, ceiling: number, shell: number, light: Rgb): void {
  for (const x of xs) {
    pendant(room, x, y, z, radius, ceiling, shell, light);
  }
}

/** 天花板的木樑。 */
export function beams({ solid }: Room, [x0, x1]: Spot, [back, front]: Spot, ceiling: number, pitch: number, color: number): void {
  for (const x of spread(x0, x1, Math.max(1, Math.round((x1 - x0) / pitch))).slice(1, -1)) {
    solid.push(only(block(x - 0.24, x + 0.24, ceiling - 0.55, ceiling, back, front, color), 'left', 'right', 'down', 'front'));
  }
}

/** 掛著的一排東西：outline 是半個側面（半徑、從掛鉤往下多少；由下往上），鍋子、火腿、一串辣椒都用它。 */
export function hanging({ solid, low, rng }: Room, xs: readonly number[], y: number, z: number, outline: readonly Spot[], colors: readonly number[]): void {
  const top = Math.max(...outline.map(([, up]) => up));
  for (const x of xs) {
    const size = 0.8 + 0.35 * rng();
    solid.push(sheet(x - 0.02, x + 0.02, y + top * size, y, z, 0x2a2724), turned(outline.map(([radius, up]) => [radius * size, up * size] as const), x, y, z, pick(rng, colors, 0x8a5a3a), low ? 4 : 7));
  }
}
/** 一個鍋子、一串乾辣椒。 */
export const POT: readonly Spot[] = [[0.02, -1.05], [0.3, -1.03], [0.34, -0.62]];
export const RISTRA: readonly Spot[] = [[0.02, -1.9], [0.16, -1.6], [0.24, -0.8], [0.13, -0.2], [0.02, -0.14]];

/** 書架邊的梯子。 */
export function ladder({ solid, low }: Room, x: number, high: number, [back, front]: Spot, color: number): void {
  const rung = (t: number): Spot => [t * high, front + (back - front) * t];
  for (const side of [-0.65, 0.65]) {
    solid.push(only(bar([x + side, 0, front], [x + side, high, back], 0.14, color), 'left', 'right', 'up', 'down'));
  }
  for (const t of low ? [] : spread(0.08, 0.94, 8)) {
    const [y, z] = rung(t);
    solid.push(crate(x - 0.62, x + 0.62, y - 0.05, y + 0.05, z - 0.06, z + 0.06, shade(color, 1.1)));
  }
}

/** 花瓶裡的一把花或枝葉。 */
export function bouquet({ solid, low, rng }: Room, x: number, y: number, z: number, size: number, vase: number, petals: readonly number[]): void {
  solid.push(turned([[0.16, 0], [0.24, 0.25], [0.15, 0.5], [0.19, 0.58]], x, y, z, vase, low ? 4 : 8));
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let leaf = 0; leaf < (low ? 6 : 26); leaf += 1) {
    const [turn, out, up] = [leaf * 2.4, size * (0.25 + 0.75 * rng()), size * (0.4 + 1.1 * rng())];
    const [px, py, pz] = [x + Math.sin(turn) * out, y + 0.55 + up, z + Math.cos(turn) * out * 0.7];
    const half = size * (low ? 0.36 : 0.16);
    faces.push([new Vector3(px - half, py - half * 0.6, pz), new Vector3(px + half * 0.5, py - half, pz + 0.05), new Vector3(px + half, py + half * 0.5, pz), new Vector3(px - half * 0.4, py + half, pz + 0.04)]);
    colors.push(leaf % 2 === 0 ? shade(0x5c7a3f, 0.7 + 0.6 * rng()) : pick(rng, petals, 0xc8607e));
  }
  solid.push(polygons(faces, colors));
}

/** 一格一格疊著的商品（茶罐、線軸、罐頭、箱子）。 */
export function stacked({ solid, low, rng }: Room, [x0, x1]: Spot, y: number, room: number, z: number, wide: number, colors: readonly number[]): void {
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  const add = (a: number, b: number, c: number, d: number, out: number, color: number): void => {
    faces.push(quad(a, b, c, d, z + out));
    paints.push(color);
  };
  for (let x = x0 + 0.08; x < x1 - wide * 0.8; ) {
    const [span, tall] = [wide * (low ? 2 : 1) * (0.86 + 0.28 * rng()), room * (0.66 + 0.24 * rng())];
    const color = shade(pick(rng, colors, 0x7a5a3a), 0.85 + 0.3 * rng());
    add(x, x + span * 0.94, y, y + tall, 0, color);
    if (!low) {
      add(x + span * 0.14, x + span * 0.8, y + tall * 0.3, y + tall * 0.66, 0.015, rng() < 0.7 ? 0xe5dcc4 : shade(color, 1.5));
      add(x, x + span * 0.94, y + tall * 0.88, y + tall, 0.015, shade(color, 0.7));
    }
    x += span + 0.03;
  }
  solid.push(polygons(faces, paints));
}

/** 靠牆的層架：背板、側板、層板；ys 是每一層的高度。回傳放東西的面離後牆多遠。 */
export function shelving({ solid }: Room, [x0, x1]: Spot, ys: readonly number[], top: number, [back, front]: Spot, wood: number): void {
  solid.push(sheet(x0, x1, 0, top, back + 0.03, shade(wood, 0.42)), ...[x0, x1 - 0.12].map((x) => slab(x, x + 0.12, 0, top, back, front, wood)), slab(x0, x1, top, top + 0.14, back, front + 0.08, wood), ...ys.map((y) => slab(x0 + 0.12, x1 - 0.12, y - 0.09, y, back, front, shade(wood, 1.1))));
}

/** 在 span 裡抖一抖的一排位置。 */
export const scattered = (rng: Rng, from: number, to: number, pitch: number): number[] =>
  spread(from, to, Math.max(1, Math.round((to - from) / pitch))).slice(0, -1).map((x) => x + pitch * (0.5 + 0.3 * (rng() - 0.5)));
