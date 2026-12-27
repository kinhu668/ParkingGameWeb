// 3-3 牆邊零零碎碎的東西：嵌在牆裡的滅火器箱、轉角的凸面鏡、水龍頭、配電箱、摺起來的買菜車、立著的搬家板車。
// 車碰得到的牆上只放不凸出來的（滅火器箱）與 7 ft 高的（鏡子）；其他都塞在停著的車後面與兩格之間。
import { CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { createAlleyParts, EAST, indoors, place, WEST, type AlleyParts } from './alleyKit';
import { FIRE_CABINET } from './apartmentBasementKit';
import { timber } from './backyardHouses';
import { SIDES } from './cityGarageKit';
import { extinguisher } from './garageThings';
import { tinted } from './lotProps';
import { block, only, polygons, rod } from './partShapes';
import { addParts, electricalBox, hoseBib, panel } from './storefrontKit';
import { pipe } from './tubes';

/** 嵌在牆裡的滅火器箱：紅框、白底、一片玻璃。 */
function fireCabinet(wall: AlleyParts, detail: VehicleDetail): void {
  const { x0, x1, y0, y1 } = FIRE_CABINET;
  const [deep, rim, red] = [-0.29, 0.1, 0xa62a20];
  wall.trim.push(
    panel(x0, x1, y0, y1, deep, 0xd6d3c8),
    only(block(x0 - 0.01, x0, y0, y1, deep, 0, 0xb9b6ab), 'right'),
    only(block(x1, x1 + 0.01, y0, y1, deep, 0, 0xb9b6ab), 'left'),
    only(block(x0, x1, y0 - 0.01, y0, deep, 0, 0xb9b6ab), 'up'),
    only(block(x0, x1, y1, y1 + 0.01, deep, 0, 0xb9b6ab), 'down'),
    ...[[x0 - rim, x0, y0 - rim, y1 + rim], [x1, x1 + rim, y0 - rim, y1 + rim], [x0, x1, y0 - rim, y0], [x0, x1, y1, y1 + rim]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(a, b, c, d, 0, 0.04, red), ...SIDES)),
  );
  // 小支的那一種：箱子只有 0.29 ft 深，標準的放進去會頂到玻璃。
  const small = createAlleyParts();
  extinguisher(small, 0, 0, 0, detail);
  addParts(wall, small, (piece) => piece.scale(0.8, 0.8, 0.8).translate((x0 + x1) / 2, y0 + 0.4, -0.14));
  wall.glass.push(panel(x0, x1, y0, y1, 0.02, 0xffffff));
}

/** 死角的凸面鏡：圓頂映著整個車庫，灰色的背殼、紅邊，一支架子鎖在轉角。朝 +Z，中心在原點。 */
export function convexMirror(detail: VehicleDetail): { readonly glass: BufferGeometry; readonly shell: readonly BufferGeometry[] } {
  const segments = detail === 'low' ? 12 : 28;
  const [radius, bulge] = [0.54, 0.17];
  const ball = (radius ** 2 + bulge ** 2) / (2 * bulge);
  const ring = Array.from({ length: segments }, (_, index) => {
    const at = (step: number, out: number): Vector3 => new Vector3(Math.cos((step / segments) * 2 * Math.PI) * out, Math.sin((step / segments) * 2 * Math.PI) * out, 0.01);
    return [at(index, radius - 0.02), at(index, radius + 0.05), at(index + 1, radius + 0.05), at(index + 1, radius - 0.02)];
  });
  return {
    glass: tinted(new SphereGeometry(ball, segments, detail === 'low' ? 3 : 7, 0, 2 * Math.PI, 0, Math.asin(radius / ball)).translate(0, bulge - ball, 0).rotateX(Math.PI / 2), 0xe4e8ea),
    shell: [polygons(ring, 0xb5331f), tinted(new CylinderGeometry(radius + 0.05, radius * 0.6, 0.12, segments, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.06), 0x55585a), pipe([[0, 0, -0.1], [0, 0, -0.62]], 0.045, 0x55585a, 5)],
  };
}

/** 摺平了靠著牆的買菜車：圓管的框、鐵絲的籃子、兩個輪子。 */
function shoppingCart(wall: AlleyParts, x: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const sides = low ? 3 : 5;
  // 往牆靠：底離牆 0.6 ft，把手碰著牆。
  const out = (y: number): number => 0.6 - 0.16 * y;
  const wire = (x0: number, y0: number, x1: number, y1: number, thick: number, color: number, lift = 0): BufferGeometry => rod([x0, y0, out(y0) + lift], [x1, y1, out(y1) + lift], thick, thick, color, sides);
  const [left, right, chrome] = [x - 0.48, x + 0.48, 0x9ea4a6];
  wall.metal.push(wire(left, 0.35, left, 3.3, 0.03, chrome), wire(right, 0.35, right, 3.3, 0.03, chrome), wire(left, 3.3, right, 3.3, 0.045, 0x26282a), wire(left, 0.5, right, 0.5, 0.03, chrome));
  const [columns, rows] = low ? [2, 2] : [6, 5];
  for (let index = 1; index <= columns; index += 1) {
    const at = left + (0.96 * index) / (columns + 1);
    wall.metal.push(wire(at, 0.5, at, 2.3, 0.011, chrome, 0.05));
  }
  for (let index = 0; index < rows; index += 1) {
    const y = 0.72 + (1.58 * index) / (rows - 1);
    wall.metal.push(wire(left, y, right, y, 0.014, chrome, 0.05));
  }
  for (const at of [left - 0.06, right + 0.06]) {
    wall.matte.push(tinted(new CylinderGeometry(0.31, 0.31, 0.09, low ? 8 : 18).rotateZ(Math.PI / 2).translate(at, 0.31, out(0.31)), 0x1c1d1f));
  }
}

/** 立起來靠著牆的搬家板車：兩根長木、三根橫木、四個輪子朝外。 */
function dolly(wall: AlleyParts, x: number, detail: VehicleDetail): void {
  const rng = createRng(77);
  const wood = 0x9a7b52;
  const boards = [
    ...[0.04, 1.14].map((y) => timber([x - 1.25, x + 1.25], [y, y + 0.28], [0.16, 0.28], wood, rng)),
    ...[-1.2, -0.14, 0.92].map((dx) => timber([x + dx, x + dx + 0.28], [0.02, 1.44], [0.04, 0.16], wood, rng)),
  ];
  wall.wood.push(...boards.map(indoors));
  if (detail === 'high') {
    for (const [dx, y] of [[-1.05, 0.18], [1.05, 0.18], [-1.05, 1.28], [1.05, 1.28]] as const) {
      wall.metal.push(only(block(x + dx - 0.12, x + dx + 0.12, y - 0.12, y + 0.12, 0.28, 0.31, 0x8d9294), ...SIDES));
      wall.matte.push(tinted(new CylinderGeometry(0.15, 0.15, 0.09, 12).rotateZ(Math.PI / 2).translate(x + dx, y, 0.47), 0x26282a));
    }
  }
}

export function basementThings(parts: AlleyParts, detail: VehicleDetail): void {
  place(parts, 0, 0, -30, (wall) => { fireCabinet(wall, detail); });
  // 盡頭左邊的轉角，往下看著走道。
  const { glass, shell } = convexMirror(detail);
  const hang = (piece: BufferGeometry): BufferGeometry => piece.rotateX(0.3).rotateY(Math.PI / 4).translate(-26.42, 7.4, -29.42);
  parts.steel.push(hang(glass));
  parts.trim.push(...shell.map(hang));
  place(parts, EAST, -27, 0, (wall) => { shoppingCart(wall, -21.1, detail); });
  place(parts, WEST, 27, 0, (wall) => { dolly(wall, 21, detail); });
  // 兩間房間朝北的外牆：機房的配電箱（管子往上進樓板）、洗衣間的水龍頭。
  place(parts, Math.PI, 0, 50, (wall) => {
    electricalBox(wall, 12.6, 3.9, 0, 8);
    hoseBib(wall, -13.5, 0);
  });
}
