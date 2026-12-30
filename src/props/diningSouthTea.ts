// 4-5 餐廳街南排：茶館（TEA HOUSE），整排最高的一棟之一。石板藍的灰泥牆、奶油色的線腳，樓上兩個往外凸的八角窗，屋簷下一排成對的托座。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { awning, blade, COMMON_BRICK, cornice, display, entry, fascia, flat, LAMP_OUT, LAMP_UP, lamplit, massOf, powerOf, sill, transom, type House } from './diningKit';
import { chunk, counter, shelving, stacked, stool } from './diningRoomKit';
import type { Rgb } from './interiorKit';
import { cutout, facet, hollowed, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, post, rail, sash, slab, spread, type Room } from './nightSouthKit';
import { bracket } from './northKit';
import { polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, plate, roof } from './publicStreetKit';
import { downspout } from './storefrontKit';

const [X0, X1, TOP] = [76, 110, 29.8];
const WALL = 0x5b6872;
const CREAM = 0xd6cfbd;
const INK = 0x39454d;
const FRONT: Spot = [78.6, 107.4];
const MOUTH: Spot = [89.6, 96.4];
const HEAD = 8.8;
const BAYS = [84.6, 101.4] as const;
const mass = massOf(X0, X1, TOP);

/** 紙燈籠：一圈一圈竹骨的圓球，裡面亮著。 */
function lantern({ solid, lights, low, power }: Room, x: number, y: number, z: number, radius: number, ceiling: number): void {
  const rings = low ? 4 : 9;
  const profile = spread(-78, 78, rings).map((angle): Spot => [radius * Math.cos((angle * Math.PI) / 180), radius * Math.sin((angle * Math.PI) / 180)]);
  const ribs = low ? [] : profile.slice(1, -1).map(([r, up]) => turned([[r + 0.012, up - 0.012], [r + 0.012, up + 0.012]], x, y, z, 0xb08a5a, 14));
  lights.push(lamplit(turned(profile, x, y, z, 0xfff2dc, low ? 7 : 14), dim([1.7, 1.12, 0.55], power)), ...ribs.map((rib) => lamplit(rib, dim([1.1, 0.8, 0.5], power))));
  solid.push(chunk(x - 0.02, x + 0.02, y + radius, ceiling, z - 0.02, z + 0.02, 0x2a2724));
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x7ea0);
  const { solid, low, sides } = room;
  const [back, ceiling, wood] = [-13, 11.4, 0x6a4a32];
  chamber(room, [X0 + 0.6, X1 - 0.6, 0, ceiling], [back, -0.75], 0x7a5c42, 0xa8a080, 0xc8bd9f);
  const shelves = [3.4, 4.7, 6, 7.3];
  // 後牆到頂的茶罐架，兩段之間是掛著卷軸的牆。
  for (const [from, to] of [[77.4, 90], [96, 108.6]] as const) {
    shelving(room, [from, to], shelves, 8.9, [back, back + 1.1], wood);
    for (const y of low ? shelves.slice(1, 3) : shelves) {
      stacked(room, [from + 0.2, to - 0.2], y, 1.2, back + 0.9, 0.62, [0x3f5a48, 0x8a2f26, 0xb08a3a, 0x2f4454, 0x5a3a28, 0xc8bd9a]);
    }
  }
  solid.push(slab(91.6, 94.4, 2.8, 8.6, back, back + 0.08, 0xe0d8c2), slab(92.2, 93.8, 4, 7.6, back + 0.08, back + 0.12, 0x6f7f6a));
  counter(room, [79, 88.6], [-9.6, -8], 3.3, 0x54402f, 0xb89a6c);
  for (const [x, z] of low ? [[99, -7]] as const : [[81.4, -3.6], [86, -3.4], [99.4, -3.6], [104.4, -3.4]] as const) {
    solid.push(turned([[0.7, 0], [0.09, 0.12], [0.09, 2.2], [1.25, 2.22], [1.25, 2.34], [0.01, 2.34]], x, 0, z, 0x7a573a, sides));
    // 桌上的茶壺與兩個杯子。
    solid.push(turned([[0.16, 0], [0.28, 0.14], [0.26, 0.32], [0.1, 0.42], [0.05, 0.5]], x, 2.34, z, 0x4a5a52, sides), ...[-0.55, 0.6].map((dx) => turned([[0.07, 0], [0.12, 0.17]], x + dx, 2.34, z + 0.3, 0xe0d8c8, 6)));
    stool(room, x - 1.6, z - 0.2, 0x6a7a5a, 0x5a4230);
    stool(room, x + 1.5, z - 0.4, 0x6a7a5a, 0x5a4230);
  }
  const lamps = [[82.6, 8.2, 0.72], [87, 9, 0.52], [98.6, 9, 0.52], [103.4, 8.2, 0.72]] as const;
  for (const [x, y, radius] of lamps) {
    lantern(room, x, y, -5.4, radius, ceiling);
  }
  furnish(parts, room, [
    ...lamps.map(([x, y]) => ({ at: [x, y - 0.4, -5.4] as const, light: [1.55, 1, 0.48] as const, reach: 5 })),
    { at: [84, 7, back + 2.2], light: [1.2, 0.74, 0.32], reach: 5 },
    { at: [102, 7, back + 2.2], light: [1.2, 0.74, 0.32], reach: 5 },
  ]);
}

/** 樓上往外凸的八角窗：底下往牆收的斗形、三面的窗下板與大窗、裡面一個亮著的房間。 */
function bayWindow(shop: Shop, x: number, lit: boolean): void {
  const { parts, low } = shop;
  const [y0, y1, out] = [15.2, 24.4, 2.2];
  const plan: readonly Spot[] = [[x - 4.3, 0], [x - 2.8, out], [x + 2.8, out], [x + 4.3, 0]];
  const under: readonly Spot[] = [[x - 2.6, 0], [x - 1.9, 0.5], [x + 1.9, 0.5], [x + 2.6, 0]];
  const power = powerOf(shop) * (lit ? 1 : 0.16);
  const tone = (by: number): Rgb => dim(lit ? [1.5, 0.86, 0.34] : [0.6, 0.72, 1], by * power);
  parts.trim.push(polygons(plan.slice(0, -1).map(([ax, az], index) => {
    const [[bx, bz], [cx, cz], [dx, dz]] = [plan[index + 1] ?? [ax, az], under[index + 1] ?? [ax, az], under[index] ?? [ax, az]];
    return [new Vector3(dx, y0 - 1.3, dz), new Vector3(cx, y0 - 1.3, cz), new Vector3(bx, y0, bz), new Vector3(ax, y0, az)];
  }), shade(CREAM, 0.9)));
  for (const [index, from] of plan.slice(0, -1).entries()) {
    facet(shop, from, plan[index + 1] ?? from, (face, width) => {
      const half = width / 2;
      const [sillY, headY] = [17.9, 23.1];
      face.parts.trim.push(
        rail(-half, half, y0, sillY, -0.1, 0.02, CREAM),
        slab(-half + 0.34, half - 0.34, y0 + 0.5, sillY - 0.6, 0.02, 0.1, shade(CREAM, 1.05)),
        rail(-half - 0.06, half + 0.06, sillY - 0.16, sillY + 0.06, 0, 0.2, shade(CREAM, 1.04)),
        rail(-half, half, headY, y1, -0.1, 0.02, CREAM),
        rail(-half - 0.05, half + 0.05, y0 - 0.02, y0 + 0.2, 0, 0.14, shade(CREAM, 0.96)),
        ...[[-half, -half + 0.3], [half - 0.3, half]].map(([a = 0, b = 0]) => post(a, b, sillY, headY, -0.1, 0.02, CREAM)),
      );
      const cells = index === 1 ? [-half + 0.32, 0, half - 0.32] : [-half + 0.32, half - 0.32];
      sash(face.parts, -0.06, cells, [sillY + 0.08, 20.5, headY - 0.06], INK, 0.15, 0.2, low);
      if (low) {
        face.parts.inside.push(glowPanel(-half + 0.3, half - 0.3, sillY, headY, -0.12, tone(0.5), tone(0.9)));
      } else if (lit) {
        // 兩旁收起來的紗簾。
        face.parts.inside.push(...[-1, 1].map((side) => glowPanel(Math.min(side * (half - 0.3), side * (half - 0.3 - width * 0.16)), Math.max(side * (half - 0.3), side * (half - 0.3 - width * 0.16)), sillY, headY, -0.3, tone(0.62), tone(0.8))));
      }
    });
  }
  if (!low) {
    // 房間在牆後面，天花板跟著八角窗往外伸。
    const [left, right, back, wall] = [x - 5.2, x + 5.2, -5, -0.06];
    parts.inside.push(
      glowPanel(left, right, 14.8, 24.2, back, tone(0.32), tone(0.95)),
      lamplit(plate([[left, back], [left, wall], [x - 3.9, wall], [x - 2.7, out - 0.14], [x + 2.7, out - 0.14], [x + 3.9, wall], [right, wall], [right, back]], 23.9, 0xffffff, 'down'), tone(0.9)),
      ...[left, right].map((at, side) => glowPanel(back / 2, -back / 2, 14.8, 24.2, 0, tone(0.3), tone(0.72)).rotateY(side === 0 ? Math.PI / 2 : -Math.PI / 2).translate(at, 0, back / 2 + wall)),
      lamplit(turned([[0.55, 0], [0.32, 0.8], [0.02, 0.8]], x + 1.2, 19.6, -1.8, 0xffffff, 10), dim([2.6, 1.7, 0.85], powerOf(shop) * (lit ? 1 : 0.05))),
    );
  }
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  parts.stucco.push(facade(shop, [X0, X1, 13.6, 24.9], WALL, [...BAYS.map((x) => [x - 3.9, x + 3.9, 15.4, 24.2] as const), [91.5, 94.5, 16.6, 22.2]], 0.42));
  BAYS.forEach((x, index) => bayWindow(shop, x, index === 0));
  flat(shop, { hole: [91.5, 94.5, 16.6, 22.2], life: 'blind', frame: INK, tint: [1, 0.95, 0.86] });
  parts.stone.push(sill(shop, [91.5, 94.5], 16.6, CREAM), slab(91.1, 94.9, 22.2, 22.7, 0, 0.14, CREAM), cornice([90.8, 95.2], [[0.02, 22.7], [0.16, 22.74], [0.44, 23.02], [0.44, 23.16], [0, 23.2]], CREAM));
  // 深屋簷：蓋過八角窗，底下是成對的托座。
  parts.trim.push(
    slab(X0, X1, 24.4, 25.5, 0, 0.16, CREAM),
    cornice([X0, X1], [[0.16, 25.5], [2.6, 25.5], [2.6, 25.8], [2.9, 26.2], [2.9, 26.4], [0, 26.8]], [shade(CREAM, 0.74), CREAM, shade(CREAM, 1.03), shade(CREAM, 0.94), 0x8f8a7c]),
  );
  for (const x of low ? [90, 96] : [76.9, 78.6, 90, 90.8, 95.2, 96, 107.4, 109.1]) {
    parts.trim.push(bracket(x - 0.18, x + 0.18, 0.02, [[0.02, 23.6], [0.3, 23.7], [0.42, 24.2], [0.8, 24.7], [1.7, 24.95], [1.8, 25.5]], shade(CREAM, 0.95)));
  }
  parts.stucco.push(facade(shop, [X0, X1, 26.6, 29.4], WALL, [], 0));
  parts.stone.push(slab(X0, X1, 28.3, 28.5, 0, 0.12, CREAM), ...[X0 + 1, 88, 98, X1 - 1].map((x) => slab(x - 0.8, x + 0.8, 26.6, 29.4, 0, 0.2, shade(WALL, 1.12))));
}

function build(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.6], WALL, [[...FRONT, 0, 11]], 0.55));
  parts.stone.push(...footing(shop, [X0, FRONT[0], 1.6], -0.5, 0.08, 0x8f8a80), ...footing(shop, [FRONT[1], X1, 1.6], -0.5, 0.08, 0x8f8a80));
  const look = { sill: 2, glass: HEAD, paint: CREAM };
  display(shop, [FRONT[0], -0.1], [MOUTH[0], -0.1], { ...look, panes: 3 });
  display(shop, [MOUTH[1], -0.1], [FRONT[1], -0.1], { ...look, panes: 3 });
  entry(shop, { mouth: MOUTH, door: [91.2, 94.8], deep: 3, head: HEAD, sill: 2, paint: CREAM, floor: [0xb8b6a8, 0x46585f] });
  transom(shop, FRONT, [HEAD, 11], -0.3, CREAM, 9, false);
  interior(shop);
  for (const [a, b] of [[FRONT[0], MOUTH[0]], [MOUTH[1], FRONT[1]]] as const) {
    awning(shop, { x0: a - 0.3, x1: b + 0.1, wall: [11.6, 0.06], edge: [9.95, 3.3], valance: 0.6, stripe: 1.2, colors: [0x44545e, 0x3d4b55], scalloped: false });
  }
  fascia(shop, { text: 'TEA HOUSE', box: [84.8, 101.2, 11.85, 13.65], board: CREAM, ink: INK, height: 1.06, tracking: 0.4, lamps: [87.4, 93, 98.6] });
  // 茶壺：壺身、壺嘴、把手、壺蓋。
  blade(shop, 77.3, 10.6, 1.95, [[-1.3, -1.05], [1.3, -1.05], [1.3, 1.05], [-1.3, 1.05]], [CREAM, INK], () => [
    cutout(oval(0, -0.12, 0.66, 0.54, 0, 360, low ? 8 : 18).slice(0, -1), 0.03, INK),
    cutout([[0.5, -0.3], [1.08, 0.26], [0.92, 0.36], [0.46, 0.06]], 0.045, INK),
    cutout(oval(-0.72, -0.08, 0.34, 0.36, 0, 360, low ? 8 : 14).slice(0, -1), 0.06, INK),
    cutout(oval(-0.72, -0.08, 0.2, 0.22, 0, 360, low ? 8 : 12).slice(0, -1), 0.072, CREAM),
    cutout([[-0.34, 0.44], [0.34, 0.44], [0.12, 0.6], [0.1, 0.76], [-0.1, 0.76], [-0.12, 0.6]], 0.045, INK),
  ]);
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: 0, base: 0, top: 29.4, deck: 27, color: COMMON_BRICK, cap: { height: 0.4, out: 0.14, color: CREAM }, sides: ['left', 'right', 'back'], tone: 0x8f8d86, units: [[92, -30, 7]], vents: [[82, -18, 0.5], [104, -44, 0.45]] });
  parts.brick.push(...party);
  downspout(parts, X1 - 0.55, 0, 23, 0x55616a, detail);
}

export const teaHouse: House = {
  build,
  blocks: [mass],
  solids: hollowed(mass, { x0: MOUTH[0], x1: MOUTH[1], top: HEAD, deep: 2.9 }),
  lights: [
    ...[84.1, 101.9].map((x) => ({ at: [x, 4.8, 0.45] as const, facing: 180, size: [10.4, 7.8] as const, color: 0xffbe78, strength: 1.07 })),
    { at: [93, 7.4, -1.5], facing: 'down', size: [1.6, 1.6], color: 0xffbe78, strength: 0.7 },
    { at: [93, 13.65 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [12, 0.8], color: 0xffc27c, strength: 0.6 },
    { at: [93, 13.65 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [12, 0.8], color: 0xffc27c, strength: 0.6 },
  ],
};
