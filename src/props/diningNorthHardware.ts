// 4-5 餐廳街北排：五金行（HARDWARE），東北街角最寬的一棟。紅磚牆上一顆一顆固定樓板的鐵星、四扇弧頂窗，最上面是一整圈有山頭的鐵皮大簷口；
// 兩頂藍灰的雨棚下面擺著掃把、洋鐵桶、獨輪車與陶盆。單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { archCasing, awning, blade, COMMON_BRICK, cornice, dentils, display, entry, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, transom, type Home, type House } from './diningKit';
import { chunk, counter, pendantRow, shelving, stacked } from './diningRoomKit';
import { archHead, cutout, facet, hollowed, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, post, quad, sheet, slab, spread, type Room } from './nightSouthKit';
import { bracket } from './northKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { downspout, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [100, 138, 27.8];
const BRICK = 0x8f5642;
const PAINT = 0x2f3f4f;
const TIN = 0x54646f;
const STONE = 0xb8ab92;
const INK = 0xf1ead8;
const LEFT: Spot = [101.8, 113.2];
const MOUTH: Spot = [114.4, 121.4];
const RIGHT: Spot = [122.6, 136.2];
const HEAD = 8.8;
const mass = massOf(X0, X1, TOP);

/** 洞洞板上的工具：鎚子、鋸子、扳手、剪刀，一排一排輪著掛。 */
function pegboard({ solid, low, rng }: Room, [x0, x1]: Spot, [y0, y1]: Spot, z: number): void {
  solid.push(sheet(x0, x1, y0, y1, z, 0xb89a6c));
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const add = (face: Vector3[], color: number): void => {
    faces.push(face);
    colors.push(color);
  };
  const [steel, grip] = [0x9a9c98, [0xb8402a, 0x2f5a7a, 0xd8a02c, 0x3a3632] as const];
  const front = z + 0.03;
  for (const y of spread(y0 + 0.3, y1 - 1.5, low ? 1 : 2)) {
    for (const [index, x] of spread(x0 + 0.6, x1 - 0.8, Math.round((x1 - x0) / (low ? 2.2 : 0.85))).entries()) {
      const color = grip[Math.floor(rng() * 4)] ?? 0xb8402a;
      const long = 0.9 + 0.35 * rng();
      if (index % 4 === 0) {
        add(quad(x - 0.05, x + 0.05, y, y + long, front), color);
        add(quad(x - 0.28, x + 0.2, y + long - 0.06, y + long + 0.14, front), steel);
      } else if (index % 4 === 1) {
        add([new Vector3(x - 0.3, y + 0.2, front), new Vector3(x - 0.04, y + 0.2, front), new Vector3(x + 0.1, y + 1.3, front), new Vector3(x - 0.02, y + 1.3, front)], steel);
        add(quad(x - 0.34, x + 0.02, y - 0.1, y + 0.24, front), color);
      } else if (index % 4 === 2) {
        add(quad(x - 0.04, x + 0.04, y + 0.1, y + long, front), steel);
        add(quad(x - 0.13, x + 0.13, y + long, y + long + 0.18, front), steel);
        add(quad(x - 0.11, x + 0.11, y, y + 0.14, front), steel);
      } else {
        add([new Vector3(x - 0.16, y, front), new Vector3(x - 0.05, y, front), new Vector3(x + 0.08, y + 0.7, front), new Vector3(x, y + 0.74, front)], color);
        add([new Vector3(x + 0.05, y, front), new Vector3(x + 0.16, y, front), new Vector3(x + 0.02, y + 0.74, front), new Vector3(x - 0.07, y + 0.7, front)], color);
        add(quad(x - 0.05, x + 0.05, y + 0.72, y + 1.16, front), steel);
      }
    }
  }
  solid.push(polygons(faces, colors));
}

const CANS = [0xb8402a, 0xd8cdb4, 0x2f5a7a, 0xd8a02c, 0x4a7a4a, 0xa9a69c] as const;

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x4a2d);
  const { solid, low, sides } = room;
  const [back, ceiling, wood] = [-15, 11.4, 0x7a5636];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x7a5f44, 0xb09c78, 0xc8bda0);
  pegboard(room, [101.6, 118], [3.8, 9], back + 0.06);
  shelving(room, [119, 137], [1, 2.8, 4.6, 6.4], 8.4, [back, back + 1.4], wood);
  for (const y of low ? [2.8, 4.6] : [1, 2.8, 4.6, 6.4]) {
    stacked(room, [119.2, 136.8], y, 1.5, back + 1.2, 0.78, CANS);
  }
  // 東牆到頂的油漆架：從西邊開過來看得到。
  const wall = emptyRoom(options, 21);
  shelving(wall, [-5.6, 5.6], [1, 2.8, 4.6, 6.4], 8.4, [0, 1.3], wood);
  for (const y of low ? [2.8, 4.6] : [1, 2.8, 4.6, 6.4]) {
    stacked(wall, [-5.4, 5.4], y, 1.4, 1.1, 0.72, CANS);
  }
  solid.push(...wall.solid.map((piece) => piece.rotateY(-Math.PI / 2).translate(X1 - 0.75, 0, -7.4)));
  counter(room, [103, 113], [back + 2.6, back + 4.2], 3.3, 0x6a4a30, 0xa9824f);
  // 中間兩座矮架，一格一格的釘子與螺絲；天花板下掛著提燈與水桶。
  for (const [x, z] of [[108, -5.6], [129, -5.4]] as const) {
    solid.push(chunk(x - 3.6, x + 3.6, 0, 3.6, z - 0.9, z + 0.6, 0x8a6a44));
    for (const y of [1.2, 2.4]) {
      stacked(room, [x - 3.5, x + 3.5], y, 1, z + 0.63, 0.66, [0x8f8b82, 0xb8402a, 0xc8a46a, 0x55626a]);
    }
    stacked(room, [x - 3.4, x + 3.4], 3.6, 1.1, z, 0.9, CANS);
  }
  for (const x of low ? [106] : [104, 106.2, 124.4, 126.6, 132.4, 134.6]) {
    solid.push(turned([[0.34, 0], [0.46, 0.7], [0.48, 0.74]], x, 8.4, -2.4, 0xb4b6b0, sides), chunk(x - 0.02, x + 0.02, 9.1, ceiling, -2.42, -2.38, 0x2a2826));
  }
  const lamps = [104.6, 111.4, 117.9, 125.4, 132.4];
  pendantRow(room, lamps, 8.8, -7, 0.68, ceiling, 0x35514a, [3.3, 2.1, 0.95]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 8.3, -7] as const, light: [1.8, 1.16, 0.56] as const, reach: 5 })),
    { at: [110, 7, back + 2.6], light: [1.3, 0.84, 0.4], reach: 5.4 },
    { at: [128, 7, back + 2.8], light: [1.3, 0.84, 0.4], reach: 5.4 },
  ]);
}

/** 擺在門口賣的東西，全部靠在離牆三英尺以內。 */
function goods(shop: Shop): void {
  const { parts, low, rng } = shop;
  const sides = low ? 7 : 16;
  // 洋鐵桶裡插著掃把、鏟子與耙子。
  for (const [index, x] of [103, 105.4].entries()) {
    parts.metal.push(turned([[0.62, 0], [0.8, 1.3], [0.84, 1.36], [0.78, 1.38], [0.76, 1.3]], x, 0, 1.3, 0xa6a9a4, sides));
    parts.matte.push(turned([[0.76, 1.12], [0.01, 1.14]], x, 0, 1.3, 0x2b2621, sides));
    for (let tool = 0; tool < (low ? 3 : 6); tool += 1) {
      const angle = tool * 1.05 + index;
      const foot: readonly [number, number, number] = [x + 0.3 * Math.cos(angle), 0.4, 1.3 + 0.3 * Math.sin(angle)];
      const tip: readonly [number, number, number] = [x + 0.72 * Math.cos(angle), 4.3 + 0.7 * rng(), 1.3 + 0.62 * Math.sin(angle)];
      parts.trim.push(only(bar(foot, tip, 0.09, [0xb98a52, 0xa8763f, 0xc79c66][tool % 3] ?? 0xb98a52), 'front', 'left', 'right', 'back'));
      const [tx, ty, tz] = tip;
      if (tool % 2 === 0) {
        // 掃把：一束高粱稈，綁線的地方細、往上散開。
        const straw = [0xb8934c, 0xa8803e, 0xc09a54][tool % 3] ?? 0xb8934c;
        parts.matte.push(turned([[0.09, -0.1], [0.13, 0.12], [0.24, 0.4], [0.34, 1.05], [0.3, 1.1], [0.01, 1.08]], 0, 0, 0, straw, low ? 5 : 9).scale(1, 1, 0.45).translate(tx, ty, tz), turned([[0.13, 0.06], [0.15, 0.09], [0.15, 0.17], [0.13, 0.2]], 0, 0, 0, 0x8a2f24, low ? 5 : 9).scale(1, 1, 0.6).translate(tx, ty, tz));
      } else {
        const blade_: readonly Spot[] = [[-0.3, 0], [0.3, 0], [0.34, 0.7], [0, 1.1], [-0.34, 0.7]];
        parts.metal.push(cutout(blade_, tz + 0.05, 0x7d827f).translate(tx, ty - 0.06, 0), cutout(blade_, 0.05 - tz, 0x6d726f).rotateY(Math.PI).translate(tx, ty - 0.06, 0));
      }
    }
  }
  // 一疊一疊的陶盆，與三個灑水壺。
  for (const [x, z, count, radius] of [[124.2, 1.1, 4, 0.62], [125.8, 1.3, 3, 0.74], [127.4, 1, 5, 0.52]] as const) {
    for (let pot = 0; pot < (low ? 1 : count); pot += 1) {
      const y = pot * radius * 0.42;
      parts.matte.push(turned([[radius * 0.68, 0], [radius * 0.94, radius * 1.1], [radius * 1.06, radius * 1.12], [radius * 1.06, radius * 1.42], [radius * 0.9, radius * 1.42], [radius * 0.82, radius * 1.1]], x, y, z, shade(0xb26a45, 0.88 + 0.2 * rng()), sides));
    }
  }
  for (const [index, x] of (low ? [] : [129.3, 130.9]).entries()) {
    const paint = [0x3f6a5c, 0xb4b6b0][index] ?? 0x3f6a5c;
    parts.metal.push(turned([[0.42, 0], [0.46, 0.9], [0.4, 0.98], [0.3, 1]], x, 0, 1.1, paint, 14), only(bar([x + 0.4, 0.3, 1.1], [x + 0.98, 1.16, 1.3], 0.12, paint), 'front', 'back', 'up', 'down', 'left', 'right'), turned([[0.05, 0], [0.18, 0.16]], x + 0.98, 1.12, 1.3, paint, 10), only(bar([x - 0.42, 0.3, 1.1], [x - 0.62, 0.95, 1.1], 0.08, paint), 'front', 'back', 'left', 'right'), only(bar([x - 0.62, 0.95, 1.1], [x - 0.1, 1.42, 1.1], 0.08, paint), 'front', 'back', 'up', 'down'), only(bar([x - 0.1, 1.42, 1.1], [x + 0.32, 0.98, 1.1], 0.08, paint), 'front', 'back', 'up', 'down'));
  }
  wheelbarrow(shop, 134, 1.7);
}

/** 紅色的獨輪車：一個胎、往外斜的斗、兩根木把手與腳架。 */
function wheelbarrow({ parts, low }: Shop, x: number, z: number): void {
  const red = 0xa8362a;
  const at = (dx: number, y: number, dz: number): Vector3 => new Vector3(x + dx, y, z + dz);
  const [foot, lip] = [[at(-0.7, 1.05, 0.5), at(0.95, 1.05, 0.5), at(0.95, 1.05, -0.5), at(-0.7, 1.05, -0.5)], [at(-1.5, 2.1, 0.95), at(1.35, 1.95, 0.95), at(1.35, 1.95, -0.95), at(-1.5, 2.1, -0.95)]] as const;
  const walls = [0, 1, 2, 3].map((side) => [foot[side], foot[(side + 1) % 4], lip[(side + 1) % 4], lip[side]] as Vector3[]);
  parts.metal.push(polygons([...walls, [...foot]], red, new Vector3(x, 1.8, z)), polygons([...walls, [...foot]].map((face) => [...face].reverse()), shade(red, 0.7)));
  parts.matte.push(turned([[0.36, -0.14], [0.6, -0.13], [0.66, 0], [0.6, 0.13], [0.36, 0.14]], 0, 0, 0, 0x1f1e1d, low ? 9 : 20).rotateX(Math.PI / 2).translate(x - 1.75, 0.66, z));
  parts.metal.push(turned([[0.01, -0.1], [0.37, -0.09], [0.37, 0.09], [0.01, 0.1]], 0, 0, 0, 0xc2b89a, low ? 7 : 14).rotateX(Math.PI / 2).translate(x - 1.75, 0.66, z));
  for (const side of [-1, 1]) {
    parts.trim.push(bar([x - 1.75, 0.66, z + side * 0.24], [x + 2.5, 1.75, z + side * 0.75], 0.13, 0xb08450));
    parts.metal.push(bar([x + 0.9, 1.1, z + side * 0.5], [x + 1.1, 0, z + side * 0.62], 0.09, 0x3a3a38));
  }
}

function upstairs(shop: Shop): void {
  const { parts, low, options } = shop;
  const [y0, spring, crown, half] = [15.8, 20.4, 21.1, 1.75];
  const xs = [105, 114.6, 123.4, 133];
  parts.brick.push(facade(shop, [X0, X1, 13.6, 23.4], BRICK, xs.map((x): Opening => [x - half, x + half, y0, crown]), 0.42));
  const lives: readonly Home[] = ['blind', 'lamp', 'dark', 'lamp'];
  for (const [index, x] of xs.entries()) {
    const span: Spot = [x - half, x + half];
    flat(shop, { hole: [...span, y0, crown], life: lives[index] ?? 'dark', frame: 0xcfc6b0, columns: 2, tint: [1, 0.95, 0.85], ...(index % 2 === 1 ? { curtain: [0xb8a080, 0x8fa0a4][(index - 1) / 2] ?? 0xb8a080 } : {}) });
    if (!low) {
      parts.brick.push(archHead(...span, spring, crown, 0, 0.42, BRICK, 9));
      parts.trim.push(archCasing([span[0] + 0.12, span[1] - 0.12], [spring - 0.02, crown - 0.04], 0.2, -0.3, 0xcfc6b0, 9));
    }
    parts.brick.push(ring(shop, span, [spring, crown], 0.42, 0.06, [0xa8664c, 0x8a4c38], [13, 5]), ring(shop, [span[0] - 0.42, span[1] + 0.42], [spring, crown + 0.42], 0.3, 0.3, [BRICK, shade(BRICK, 1.1)], [13, 5]));
    parts.stone.push(sill(shop, span, y0, STONE));
  }
  // 固定樓板的鐵星。
  const star = (radius: number): Spot[] => spread(0, Math.PI * 2, 10).slice(0, -1).map((angle, index): Spot => [Math.sin(angle) * radius * (index % 2 === 0 ? 1 : 0.42), Math.cos(angle) * radius * (index % 2 === 0 ? 1 : 0.42)]).reverse();
  for (const x of [101.6, 109.8, 119, 128.2, 136.4]) {
    parts.metal.push(cutout(star(0.62), 0.09, 0x2a2624).translate(x, 14.7, 0), ...(low ? [] : [turned([[0.16, 0], [0.12, 0.07], [0.01, 0.09]], 0, 0, 0, 0x3a3532, 8).rotateX(Math.PI / 2).translate(x, 14.7, 0.09)]));
  }
  // 鐵皮的大簷口。
  parts.metal.push(
    slab(X0, X1, 23.2, 25, -0.2, 0.2, TIN),
    cornice([X0, X1], [[0.2, 23], [0.4, 23.05], [0.46, 23.3], [0.2, 23.4]], shade(TIN, 1.15)),
    dentils(shop, [X0 + 2.2, X1 - 2.2], 0.7, [24.62, 24.98], 0.46, 0.36, shade(TIN, 1.12)),
    cornice([X0, X1], [[0.2, 25], [1.8, 25.04], [1.8, 25.32], [2.1, 25.7], [2.1, 25.88], [0, 26.2]], [shade(TIN, 0.75), shade(TIN, 1.1), shade(TIN, 1.2), shade(TIN, 1.05), shade(TIN, 0.8)]),
  );
  const stations = [X0 + 2.6, 109.8, 119, 128.2, X1 - 2.6];
  for (const [index, x] of stations.entries()) {
    parts.metal.push(bracket(x - 0.32, x + 0.32, 0.2, [[0.02, 22.2], [0.3, 22.3], [0.38, 22.9], [0.7, 23.8], [1.4, 24.4], [1.5, 25.02]], shade(TIN, 1.1)));
    const next = stations[index + 1];
    if (next !== undefined) {
      parts.metal.push(slab(x + 1, next - 1, 23.6, 24.4, 0.2, 0.27, shade(TIN, 1.16)));
    }
  }
  // 中間一塊寫著年份的匾，上面是三角山頭；兩端各一顆寶瓶。
  const [middle, foot, wide, rise] = [119, 28, 5, 1.7];
  parts.metal.push(only(block(middle - 4.5, middle + 4.5, 26, foot, -0.6, 0.5, shade(TIN, 1.08)), 'front', 'back', 'left', 'right'), slab(middle - 3.6, middle + 3.6, 26.75, 27.8, 0.5, 0.56, shade(TIN, 0.85)));
  for (const x of [X0 + 1.7, X1 - 1.7]) {
    parts.metal.push(turned([[0.5, 0], [0.5, 0.3], [0.2, 0.45], [0.46, 1.05], [0.36, 1.4], [0.1, 1.6], [0.02, 2.1]], x, 26, 0.7, shade(TIN, 1.15), low ? 6 : 14));
  }
  const gable = (scale: number): Spot[] => [[middle - wide * scale, foot], [middle + wide * scale, foot], [middle, foot + rise * scale]];
  parts.metal.push(cutout(gable(1), 0.5, shade(TIN, 1.15)), cutout(gable(0.8), 0.54, shade(TIN, 0.92)), polygons([
    [new Vector3(middle + wide, foot, 0.7), new Vector3(middle + wide, foot, -0.7), new Vector3(middle, foot + rise, -0.7), new Vector3(middle, foot + rise, 0.7)],
    [new Vector3(middle - wide, foot, -0.7), new Vector3(middle - wide, foot, 0.7), new Vector3(middle, foot + rise, 0.7), new Vector3(middle, foot + rise, -0.7)],
    [new Vector3(middle + wide, foot, -0.7), new Vector3(middle - wide, foot, -0.7), new Vector3(middle, foot + rise, -0.7)],
  ], [shade(TIN, 1.1), shade(TIN, 1.1), shade(TIN, 0.8)]));
  parts.letters.push(lettering('1896', { x: middle, y: 26.9, z: 0.58, height: 0.76, depth: 0, color: INK, tracking: 0.34 }, options.detail));
}

function build(shop: Shop): void {
  const { parts, options: { detail } } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.6], BRICK, [[...LEFT, 0, 10.8], [...MOUTH, 0, 10.8], [...RIGHT, 0, 10.8]], 0.55));
  for (const [a, b] of [[X0, LEFT[0]], [LEFT[1], MOUTH[0]], [MOUTH[1], RIGHT[0]], [RIGHT[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.6], -0.5, 0.08, 0x8f877a));
  }
  display(shop, [LEFT[0], -0.1], [LEFT[1], -0.1], { panes: 3, sill: 1.8, glass: HEAD, paint: PAINT });
  display(shop, [RIGHT[0], -0.1], [RIGHT[1], -0.1], { panes: 4, sill: 1.8, glass: HEAD, paint: PAINT });
  entry(shop, { mouth: MOUTH, door: [116, 119.8], deep: 3.2, head: HEAD, sill: 1.8, paint: PAINT, floor: [0xb0a894, 0x4a4a48] });
  for (const span of [LEFT, MOUTH, RIGHT]) {
    transom(shop, span, [HEAD, 10.8], -0.3, PAINT, Math.round((span[1] - span[0]) / 2.2), false);
  }
  interior(shop);
  for (const [a, b] of [LEFT, RIGHT]) {
    awning(shop, { x0: a - 0.4, x1: b + 0.4, wall: [11.5, 0.06], edge: [9.85, 3.6], valance: 0.6, stripe: 1.3, colors: [0x40566a, 0x3a4f62], scalloped: false });
  }
  fascia(shop, { text: 'HARDWARE', box: [108.4, 129.6, 11.85, 13.9], board: PAINT, ink: INK, height: 1.28, tracking: 0.62, lamps: [111, 116.4, 121.6, 127] });
  goods(shop);
  upstairs(shop);
  // 一把鎚子與一支扳手交叉。
  blade(shop, 100.9, 10.8, 1.95, [[-1.15, -1.15], [1.15, -1.15], [1.15, 1.15], [-1.15, 1.15]], [PAINT, INK], () => [
    ...[sheet(-0.08, 0.08, -0.95, 0.6, 0.03, INK), sheet(-0.42, 0.3, 0.56, 0.88, 0.03, INK)].map((piece) => piece.rotateZ(0.7)),
    ...[sheet(-0.09, 0.09, -0.8, 0.6, 0.045, INK), sheet(-0.26, 0.26, 0.56, 0.92, 0.045, INK), sheet(-0.22, 0.22, -0.98, -0.76, 0.045, INK)].map((piece) => piece.rotateZ(-0.7)),
  ]);
  // 東邊的街角：普通的磚、三扇窗、一扇後門。
  facet(shop, [X1, 0], [X1, -46], (face, width) => {
    face.parts.stone.push(...footing(face, [-width / 2, width / 2, 1.6], 0, 0.08, 0x8f877a));
    for (const [index, x] of [-14, 0, 13].entries()) {
      flat({ ...face, low: true }, { hole: [x - 1.6, x + 1.6, 15.8, 20.6], life: index === 1 ? 'lamp' : 'dark', frame: 0xcfc6b0 });
      face.parts.stone.push(slab(x - 2, x + 2, 15.46, 15.8, 0, 0.24, STONE), slab(x - 2, x + 2, 20.6, 21.2, 0, 0.12, STONE));
    }
    face.parts.trim.push(slab(6, 9.4, 0.1, 7.2, 0, 0.06, shade(PAINT, 1.2)), post(5.7, 6, 0.1, 7.5, 0, 0.14, PAINT), post(9.4, 9.7, 0.1, 7.5, 0, 0.14, PAINT));
  });
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.2, base: 0, top: 26.4, deck: 24.2, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'back'], tone: 0x98928a, units: [[112, -30, 7], [128, -44, 7]], vents: [[106, -14, 0.5], [132, -16, 0.45]] });
  // 街角的這一面也用面磚。
  party.push(only(block(X0, X1, 0, 26.1, mass.back, -0.02, BRICK), 'right'));
  parts.brick.push(...party);
  downspout(parts, X0 + 0.5, 0, 22.8, 0x4a4540, detail);
}

export const hardware: House = {
  build,
  blocks: [mass],
  solids: hollowed(mass, { x0: MOUTH[0], x1: MOUTH[1], top: HEAD, deep: 3.1 }),
  lights: [
    { at: [107.5, 4.85, 0.45], facing: 180, size: [10.6, 7.9], color: 0xffbc7a, strength: 1.17 },
    { at: [129.4, 4.85, 0.45], facing: 180, size: [12.8, 7.9], color: 0xffbc7a, strength: 1.17 },
    { at: [117.9, 7.4, -1.6], facing: 'down', size: [1.6, 1.6], color: 0xffbe78, strength: 0.7 },
    { at: [119, 13.9 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [16.8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [119, 13.9 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [16.8, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
