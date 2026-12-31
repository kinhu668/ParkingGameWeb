// 5-2 七間店（riverShops.ts）的外殼與屋頂：兩側與背面的牆、平屋頂、瓦屋頂與一樓的披簷、水塔、電視天線、太陽能熱水器。
// 從街上只看得到屋簷與水塔的頂；開場的空拍與俯視看得到全部。單位是英尺。
import { BufferAttribute, Vector3, type BufferGeometry } from 'three';
import { ftToM } from '../core/units';
import type { Span } from './mainSouthKit';
import { block, cable, only, polygons, roller, shade } from './partShapes';
import { post, slab } from './plazaStores';
import { BACK, type Lot, type Shop } from './riverShopsKit';
import { disc, tube } from './storefrontKit';
import { tiled } from './teaRoofs';
import { TILE_SHEET } from './teaTextures';

type Skin = 'stucco' | 'brick' | 'stone';
const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 兩側與背面的牆；正面有門窗，各間自己做。 */
export function sides({ parts }: Shop, { x0, x1 }: Lot, top: number, skin: Skin, color: number): void {
  parts[skin].push(only(block(x0, x1, 0, top, BACK, -0.02, color), 'left', 'right', 'back'));
}

/** 平屋頂：防水層往上翻到女兒牆的內側，牆頂一圈鋁壓條。回傳屋面多高。 */
export function flatRoof({ parts, low }: Shop, { x0, x1, top }: Lot, deckColor: number, parapet: number): number {
  const [deck, under, thick, lip] = [top - parapet, top - 0.16, 0.55, 0.08];
  const [left, right, far, near] = [x0 + thick, x1 - thick, BACK + thick, -thick];
  const lining = shade(deckColor, 0.86);
  parts.stone.push(
    only(block(left, right, deck - 0.1, deck, far, near, deckColor), 'up'),
    only(block(left - 0.1, left, deck, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, deck, under, far, near, lining), 'left'),
    only(block(left, right, deck, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, deck, under, near, near + 0.1, lining), 'back'),
  );
  const cap = 0x9a9d99;
  parts.trim.push(
    block(x0 - 0.05, x1 + 0.05, under, top, near - lip, 0.1, cap),
    block(x0 - 0.05, x1 + 0.05, under, top, BACK - 0.05, far + lip, cap),
    block(x0 - 0.05, left + lip, under, top, far + lip, near - lip, cap),
    block(right - lip, x1 + 0.05, under, top, far + lip, near - lip, cap),
  );
  // 通風帽與沿著屋面走的管子。
  const [from, to, z] = [x0 + 0.24 * (x1 - x0), x0 + 0.7 * (x1 - x0), BACK * 0.62];
  parts.metal.push(only(block(from, to, deck + 0.14, deck + 0.34, z - 0.1, z + 0.1, 0x8f9492), 'up', 'front', 'back'));
  for (const [x, near] of [[from, z], [to, z], [(from + to) / 2, z + 9]] as const) {
    const round = low ? 4 : 9;
    parts.metal.push(tube(0.2, 0.2, 1.3, x, deck, near, 0x9da2a0, round), tube(0.1, 0.44, 0.36, x, deck + 1.3, near, 0xaeb3b1, round));
  }
  return deck;
}

/** 屋頂的水塔：奶油色的圓筒站在角鋼架上，旁邊一支上水管。 */
export function tank({ parts, low }: Shop, x: number, z: number, deck: number): void {
  const [base, radius, tall, round, steel] = [deck + 2.2, 1.7, 3.7, low ? 8 : 16, 0x737879];
  parts.enamel.push(
    tube(radius, radius, tall, x, base, z, 0xc9c3a8, round),
    tube(0.45, radius, 0.45, x, base + tall, z, 0xbfb99e, round),
    disc(0.45, x, base + tall + 0.45, z, 0xbfb99e, low ? 6 : 10),
  );
  parts.metal.push(only(block(x - 1.6, x + 1.6, base - 0.24, base, z - 1.6, z + 1.6, steel), 'front', 'back', 'left', 'right', 'up'));
  for (const [dx, dz] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]] as const) {
    parts.metal.push(only(block(x + dx - 0.1, x + dx + 0.1, deck, base - 0.24, z + dz - 0.1, z + dz + 0.1, steel), 'front', 'back', 'left', 'right'));
  }
  parts.metal.push(tube(0.09, 0.09, tall + 2, x + radius + 0.2, deck, z, 0x9da2a0, low ? 4 : 6));
}

/** 一根直的細桿，照電線的畫法：遠處也不會斷成虛線。不能是正上正下的。 */
function needle(from: Vector3, to: Vector3, radius: number): BufferGeometry {
  const piece = cable(from, to, radius, 0, 1);
  return piece.setAttribute('radiusM', new BufferAttribute(new Float32Array(piece.getAttribute('position').count).fill(ftToM(radius)), 1));
}

/** 魚骨電視天線：桿子、橫樑、一排短桿、三條拉線。 */
export function antenna({ parts, low }: Shop, x: number, y: number, z: number, tall: number): void {
  const boom = y + tall - 0.4;
  parts.metal.push(tube(0.06, 0.07, tall, x, y, z, 0x8f9494, low ? 4 : 6));
  parts.wires.push(needle(at(x - 1.2, boom, z), at(x + 2.6, boom, z), 0.035));
  for (let reach = -1.1; reach < 2.6; reach += low ? 1.2 : 0.52) {
    const half = 0.78 - 0.13 * reach;
    parts.wires.push(needle(at(x + reach, boom + 0.05, z - half), at(x + reach, boom + 0.05, z + half), 0.018));
  }
  for (const [dx, dz] of [[-3, 0.6], [2, 2.6], [1.6, -2.8]] as const) {
    parts.wires.push(needle(at(x, y + tall * 0.72, z), at(x + dx, y + 0.1, z + dz), 0.01));
  }
}

/** 一皮一皮橫著疊的瓦（屋脊、簷口的邊）：借瓦的貼圖，只留橫的縫。 */
function courses(geometry: BufferGeometry, rows: number): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, 0.78 / TILE_SHEET.count, (uv.getY(index) * rows) / TILE_SHEET.count);
  }
  return geometry;
}

/** 屋簷的邊：一個一個圓的瓦當、封簷板、簷溝。 */
function eaves({ parts, low }: Shop, [x0, x1]: Span, y: number, z: number, color: number, board: number): void {
  parts.matte.push(slab(x0, x1, y - 0.42, y - 0.04, z - 0.16, z - 0.04, board));
  parts.tiles.push(courses(slab(x0, x1, y - 0.1, y + 0.07, z - 0.1, z + 0.02, shade(color, 0.7)), 1));
  parts.metal.push(slab(x0 + 0.1, x1 - 0.1, y - 0.44, y - 0.14, z - 0.02, z + 0.3, 0x6b655b));
  const pitch = TILE_SHEET.wide / TILE_SHEET.count;
  for (let x = x0 + pitch / 2; !low && x < x1; x += pitch) {
    const face = Array.from({ length: 7 }, (_, corner) => at(x + 0.16 * Math.cos((corner / 7) * 2 * Math.PI), y + 0.05 + 0.16 * Math.sin((corner / 7) * 2 * Math.PI), z + 0.05));
    parts.matte.push(polygons([face], shade(color, 0.85)));
  }
}

interface Tiles {
  /** 簷口多高、往街上伸多少。 */
  readonly eave: number;
  readonly out: number;
  readonly color: number;
  readonly board: number;
  readonly skin: Skin;
  readonly wall: number;
}

/** 兩坡的瓦屋頂，屋脊沿著街：兩面瓦、山牆、破風板、屋脊、前後的屋簷。 */
export function gableRoof(shop: Shop, { x0, x1, top }: Lot, { eave, out, color, board, skin, wall }: Tiles): void {
  const { parts, low } = shop;
  const [left, right, ridge, peak] = [x0 - 0.12, x1 + 0.12, BACK / 2, top - 0.8];
  const lift = ((peak - eave) / (out - ridge)) * out;
  parts.tiles.push(
    tiled([
      [at(left, eave, out), at(right, eave, out), at(right, peak, ridge), at(left, peak, ridge)],
      [at(right, eave, BACK - out), at(left, eave, BACK - out), at(left, peak, ridge), at(right, peak, ridge)],
    ], color),
    courses(only(block(left, right, peak - 0.25, top, ridge - 0.45, ridge + 0.45, shade(color, 0.92)), 'front', 'back', 'up', 'left', 'right'), 4),
  );
  for (const [x, edge] of [[x0, left], [x1, right]] as const) {
    const flip = (face: Vector3[]): Vector3[] => (x === x0 ? face : [...face].reverse());
    parts[skin].push(polygons([flip([at(x, eave, BACK), at(x, eave, 0), at(x, eave + lift, 0), at(x, peak, ridge), at(x, eave + lift, BACK)])], wall));
    parts.matte.push(polygons([
      flip([at(edge, eave - 0.45, out), at(edge, eave + 0.05, out), at(edge, peak + 0.05, ridge), at(edge, peak - 0.45, ridge)]),
      flip([at(edge, peak - 0.45, ridge), at(edge, peak + 0.05, ridge), at(edge, eave + 0.05, BACK - out), at(edge, eave - 0.45, BACK - out)]),
    ], board));
    if (!low) {
      parts.tiles.push(slab(x === x0 ? edge - 0.05 : edge - 0.75, x === x0 ? edge + 0.75 : edge + 0.05, peak - 0.3, top + 0.35, ridge - 0.55, ridge + 0.55, shade(color, 0.8)));
    }
  }
  eaves(shop, [left, right], eave, out, color, board);
  // 簷底：從街上往上看是封起來的板子。
  parts.matte.push(
    only(block(left, right, eave - 0.3, eave - 0.2, 0, out - 0.05, shade(board, 0.8)), 'down'),
    only(block(left, right, eave - 0.45, eave - 0.05, BACK - out, BACK, board), 'back', 'down'),
  );
}

/** 一樓前面的披簷：靠牆 [y, z] 到簷口 [y, z]，兩端看得到瓦的厚度，底下一根一根的椽子。 */
export function pentRoof(shop: Shop, [x0, x1]: Span, [wallY, wallZ]: Span, [edgeY, edgeZ]: Span, color: number, board: number): void {
  const { parts, low } = shop;
  parts.tiles.push(
    tiled([[at(x0, edgeY, edgeZ), at(x1, edgeY, edgeZ), at(x1, wallY, wallZ), at(x0, wallY, wallZ)]], color),
    courses(slab(x0, x1, wallY - 0.1, wallY + 0.35, wallZ - 0.05, wallZ + 0.34, shade(color, 0.9)), 2),
  );
  const under = 0.3;
  parts.matte.push(polygons([
    [at(x0, edgeY - under, edgeZ - 0.1), at(x0, wallY - under, wallZ), at(x1, wallY - under, wallZ), at(x1, edgeY - under, edgeZ - 0.1)],
    [at(x0, edgeY - under, edgeZ), at(x0, edgeY, edgeZ), at(x0, wallY, wallZ), at(x0, wallY - under, wallZ)],
    [at(x1, edgeY, edgeZ), at(x1, edgeY - under, edgeZ), at(x1, wallY - under, wallZ), at(x1, wallY, wallZ)],
  ], [shade(board, 0.75), board, board]));
  for (let x = x0 + 0.4; !low && x < x1; x += 1.5) {
    const [rise, run] = [wallY - edgeY, edgeZ - 0.25 - wallZ];
    const rafter = post(x - 0.09, x + 0.09, -0.32, -0.02, 0, Math.hypot(rise, run), shade(board, 1.1));
    parts.matte.push(rafter.rotateX(Math.atan2(rise, run)).translate(0, wallY - under - 0.02, wallZ));
  }
  eaves(shop, [x0, x1], edgeY, edgeZ, color, board);
}

/** 瓦屋頂上的太陽能熱水器：兩片深藍的板子，上頭一個銀色的圓筒。slope 是屋面的斜度（弧度）。 */
export function solarHeater({ parts }: Shop, x: number, y: number, z: number, slope: number): void {
  const pieces = [
    only(block(x - 3.2, x - 0.1, 0.15, 0.4, -5.6, 0, 0x1d2b3e), 'front', 'left', 'right', 'up'),
    only(block(x + 0.1, x + 3.2, 0.15, 0.4, -5.6, 0, 0x1d2b3e), 'front', 'left', 'right', 'up'),
    roller(0.72, 6.4, x, 0.75, -6.3, 0xb9bfbe),
  ];
  parts.enamel.push(...pieces.map((piece) => piece.rotateX(slope).translate(0, y, z)));
}
