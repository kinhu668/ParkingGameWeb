// 3-1 對街的 TIN ACORN TOYS：三層的奶油色磚樓。二、三樓兩座往外凸的窗，簷口一個一個的托架；
// 一樓是深藍綠的木造店面，中間凹進去的門、兩塊紅白的扇貝邊雨棚，轉角掛著一顆錫做的大橡實。
// 座標見 publicStreetKit.ts；這一棟在 x −66…−24。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { EAST, place, streaks, turned, WEST, type AlleyParts } from './alleyKit';
import { clothAwning, signArm } from './mainSouthKit';
import { solid, spout, type Shop } from './nightNorthKit';
import { bracket, molding, shopWindow, type ShopWindow } from './northKit';
import { along } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { spread, timberDoor, type Spot } from './plazaStores';
import { darkRooms, DEPTH, facade, inset, plate, roof, sashWindow } from './publicStreetKit';
import { lettering } from './signLetters';
import { addressPlate, panel, tube, type Opening } from './storefrontKit';

export const TOYS = { x0: -66, x1: -24, top: 38 } as const;
const [BRICK, COMMON, TEAL, SLATE, CREAM, GOLD, RED] = [0xe2cba0, 0xa8755a, 0x36505a, 0x50666c, 0xefe3c6, 0xd8ab4c, 0xa93626];
/** 店面：兩端的磚墩、斜斜退進去的門口。 */
export const TOY_SHOP = { left: -64.4, right: -25.6, mouth: [-48.4, -41.6], door: [-46.7, -43.3], doorZ: -4.4 } as const;
const JOINERY: ShopWindow = { paint: TEAL, sill: 1.9, bar: 8.1, top: 10.1, panes: 3, lights: 9 };
export const TOY_COVERS = [{ x0: -64.6, x1: -48, y: 10 }, { x0: -42, x1: -25.4, y: 10 }] as const;

/** 平面圖上兩條折線之間的一圈斜面：下面那條在 y0、上面那條在 y1。 */
function flare(under: readonly Spot[], y0: number, over: readonly Spot[], y1: number, color: number): BufferGeometry {
  const faces = under.slice(0, -1).map((from, index) => {
    const [to, next, above] = [under[index + 1] ?? from, over[index + 1] ?? from, over[index] ?? from];
    return [new Vector3(from[0], y0, from[1]), new Vector3(to[0], y0, to[1]), new Vector3(next[0], y1, next[1]), new Vector3(above[0], y1, above[1])];
  });
  return polygons(faces, faces.map((_, index) => shade(color, index === 1 ? 1 : 0.92)));
}

/** 往外凸的窗：斜的兩側與正面，兩層；底下收成斗形，上面一塊斜頂。捲簾每一扇不一樣高。 */
function bayWindow(shop: Shop, center: number, blinds: readonly number[], curtain: number): void {
  const { parts, low } = shop;
  const outline = (half: number, front: number, out: number): Spot[] => [[center - half, 0], [center - front, out], [center + front, out], [center + half, 0]];
  const path = outline(4.9, 2.95, 2.5);
  const floors = [[17.2, 22.9], [26.3, 31.6]] as const;
  for (const [face, from] of path.slice(0, -1).entries()) {
    along(parts, from, path[face + 1] ?? from, (side, length) => {
      const lights = face === 1 ? [[0.42, 2.78], [length - 2.78, length - 0.42]] : [[0.5, length - 0.5]];
      const holes = floors.flatMap(([y0, y1]) => lights.map(([a = 0, b = 0]): Opening => [a, b, y0, y1]));
      side.trim.push(facade(shop, [0, length, 15.6, 32.2], SLATE, holes, 0.42));
      for (const [index, [x0, x1, y0, y1]] of holes.entries()) {
        const blind = blinds[(index * 2 + face) % blinds.length] ?? 0;
        sashWindow({ ...shop, parts: side }, { x0, x1, y0, y1, frame: CREAM, deep: inset(shop, 0.36), blind, open: blind === 0 ? 0.9 : 0, ...(index % 2 === face % 2 ? { curtain } : {}) });
        if (!low) {
          // 窗的外圈一道白邊、窗下一塊凸起的嵌板。
          side.trim.push(solid(x0 - 0.16, x1 + 0.16, y1, y1 + 0.2, 0, 0.09, CREAM), solid(x0 + 0.1, x1 - 0.1, y0 - 1.55, y0 - 0.5, 0, 0.07, shade(SLATE, 1.14)));
        }
      }
    });
  }
  const band = (y0: number, y1: number, out: number): BufferGeometry => molding(path, low ? [[0, y0], [out, y0 + 0.06], [out, y1]] : [[0, y0], [out, y0 + 0.06], [out, y1 - 0.05], [0, y1]], CREAM);
  parts.trim.push(
    flare(outline(3.6, 2, 0.5), 13.9, path, 15.3, shade(SLATE, 0.9)),
    plate(outline(3.6, 2, 0.5), 13.9, shade(SLATE, 0.8), 'down'),
    band(15.2, 15.7, 0.16),
    band(16.75, 17.2, 0.2),
    band(23.5, 24.1, 0.18),
    band(25.85, 26.3, 0.2),
    // 頂上的小簷口與鐵皮斜頂。
    molding(path, low ? [[0, 32.1], [0.12, 32.9], [0.42, 33.2], [0.42, 33.5]] : [[0, 32.1], [0.12, 32.2], [0.12, 32.9], [0.42, 33.2], [0.42, 33.5], [0, 33.55]], CREAM),
  );
  parts.metal.push(flare(outline(5, 3.05, 2.6), 33.5, outline(4, 2.1, 0.1), 34.5, 0x4f5a58));
  if (low) {
    return;
  }
  // 從斜面看進去會看到對面那一片的背後：裡面補一圈暗的。
  darkRooms({ ...shop, parts }, [center - 4.8, center + 4.8, 15.4, 32.2], -1.8);
  const inner = outline(4.6, 2.5, 1.7);
  parts.inside.push(...[[0, 1], [2, 3]].map(([a = 0, b = 0]) => {
    const [[ax, az], [bx, bz]] = [inner[a] ?? [0, 0], inner[b] ?? [0, 0]];
    return polygons([[new Vector3(bx, 15.4, bz), new Vector3(ax, 15.4, az), new Vector3(ax, 32.2, az), new Vector3(bx, 32.2, bz)]], 0x38332a);
  }));
}

/** 樓上：磚牆、兩座凸窗、中間一對一對的窗；簷口。 */
function upperFloors(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const { x0, x1 } = TOYS;
  const pairs = [[17, 23.2], [26.1, 31.9]].flatMap(([y0 = 0, y1 = 0]): Opening[] => [[-48.7, -45.6, y0, y1], [-44.4, -41.3, y0, y1]]);
  const bays = [-56.9, -33.1];
  parts.brick.push(facade(shop, [x0, x1, 13.9, 34.6], BRICK, [...pairs, ...bays.map((x): Opening => [x - 4.6, x + 4.6, 15.4, 33.6])], 0.62));
  bayWindow(shop, -56.9, [0.3, 0, 0.55, 0.2, 0.42], 0xbfa27a);
  bayWindow(shop, -33.1, [0.24, 0.5, 0, 0.36, 0.15], 0xd8cfb8);
  for (const [index, [a, b, c, d]] of pairs.entries()) {
    sashWindow(shop, { x0: a, x1: b, y0: c, y1: d, frame: CREAM, deep: inset(shop, 0.6), blind: [0.35, 0.35, 0.12, 0.6][index] ?? 0, ...(index === 2 ? { curtain: 0xc9a08a } : {}) });
    parts.stone.push(solid(a - 0.3, b + 0.3, c - 0.4, c, -0.6, 0.26, 0xb9ab8c));
    // 窗楣：石頭的平拱，中間一塊楔石。
    parts.stone.push(solid(a - 0.35, b + 0.35, d, d + 0.72, 0, 0.09, 0xb9ab8c), ...(low ? [] : [solid((a + b) / 2 - 0.26, (a + b) / 2 + 0.26, d - 0.06, d + 0.95, 0, 0.17, 0xc6b999)]));
    parts.stains.push(streaks(detail)((a + b) / 2, b - a, c - 0.42, 4, 2.2, 0, 300 + index));
  }
  darkRooms(shop, [-51, -39, 15.6, 33], -1.8);
  // 簷口：線腳往兩側折回去，成對的托架對著凸窗，中間小的。
  const around = (z: number): Spot[] => [[x0, z], [x0, 0], [x1, 0], [x1, z]];
  parts.trim.push(
    molding(around(-0.6), [[0, 34.5], [0.24, 34.55], [0.24, 34.95], [0.14, 35], [0.14, 36.1], [0.4, 36.25]], CREAM),
    molding(around(-3), [[0.3, 36.25], [2.1, 36.3], [2.1, 36.75], [2.42, 37.1], [2.5, 37.5], [0, 37.75]], CREAM),
    ...spread(x0 + 1.4, x1 - 1.4, low ? 8 : 17).map((x, index) => {
      const [half, reach] = index % 4 === 0 ? [0.34, 1.9] : [0.2, 1.5];
      return bracket(x - half, x + half, 0.12, low ? [[0.3, 34.95], [reach, 36.05], [reach, 36.3]] : [[0.3, 34.95], [0.42, 35.35], [reach * 0.55, 35.75], [reach, 36.05], [reach, 36.3]], index % 4 === 0 ? SLATE : CREAM);
    }),
  );
}

/** 木造的店面：櫥窗斜斜地彎進門口、門楣上的招牌與線腳、兩塊雨棚。 */
function shopFront({ parts, low, options: { detail } }: Shop): void {
  const { left, right, mouth, door, doorZ } = TOY_SHOP;
  const { x0, x1 } = TOYS;
  shopWindow(parts, [left, 0], [mouth[0], 0], JOINERY, detail);
  shopWindow(parts, [mouth[0], 0], [door[0], doorZ], { ...JOINERY, panes: 1, lights: 3 }, detail);
  shopWindow(parts, [door[1], doorZ], [mouth[1], 0], { ...JOINERY, panes: 1, lights: 3 }, detail);
  shopWindow(parts, [mouth[1], 0], [right, 0], JOINERY, detail);
  // 門：紅色的，上面是氣窗與門牌。
  timberDoor(parts, door[0] + 0.1, door[1] - 0.1, 7.5, doorZ, RED, door[1] - 0.55, detail);
  parts.matte.push(solid(door[0], door[1], 7.5, 7.8, doorZ - 0.2, doorZ + 0.08, TEAL), solid(door[0], door[1], 9.9, 10.2, doorZ - 0.2, doorZ + 0.08, TEAL));
  parts.glass.push(panel(door[0], door[1], 7.8, 9.9, doorZ - 0.05, 0xffffff));
  addressPlate(parts, 214, (door[0] + door[1]) / 2, 8.6, doorZ - 0.02);
  const recess: Spot[] = [[door[0], doorZ], [mouth[0], 0], [mouth[1], 0], [door[1], doorZ]];
  parts.stone.push(plate(recess, 0.04, 0xa9a08e, 'up'));
  parts.matte.push(plate(recess, 10.1, 0xcfc4a8, 'down'));
  // 招牌板從這一端到那一端，上面一道線腳；底色深藍綠，邊框是金的。
  parts.matte.push(solid(left - 0.3, right + 0.3, 10.2, 13, -0.4, 0.16, TEAL), solid(-60.4, -29.6, 10.75, 12.75, 0.16, 0.24, shade(TEAL, 0.82)));
  parts.trim.push(
    molding([[x0 + 0.02, 0], [x1 - 0.02, 0]], [[0.16, 13], [0.3, 13.05], [0.34, 13.35], [0.62, 13.55], [0.66, 13.8], [0, 13.95]], shade(TEAL, 1.12)),
    ...[10.75, 12.67].map((y) => solid(-60.4, -29.6, y, y + 0.08, 0.24, 0.29, GOLD)),
  );
  parts.letters.push(lettering(signText('parking_garage', 'TIN ACORN TOYS'), { x: -45, y: 11, z: 0.25, height: 1.45, depth: 0.16, color: 0xdcc28a, tracking: 0.26 }, detail));
  // 兩端的磚墩。
  for (const [a, b] of [[x0, left], [right, x1]] as const) {
    parts.brick.push(only(block(a, b, 1.5, 13.95, -0.9, 0, BRICK), 'front', 'left', 'right'));
    parts.stone.push(solid(a, b, 0, 1.5, -0.9, 0.1, 0xa1957f), solid(a, b, 9.9, 10.3, -0.9, 0.1, 0xb9ab8c));
  }
  for (const { x0: from, x1: to } of TOY_COVERS) {
    clothAwning(parts, { x0: from, x1: to, wall: [10.35, 0.12], edge: [9.1, 3.9], valance: 0.78, stripe: 1, colors: [RED, 0xf0e6d0], scalloped: true }, detail);
    parts.metal.push(...(low ? [] : [from + 0.1, to - 0.2].map((x) => solid(x, x + 0.1, 9, 9.1, 0, 3.8, 0x3a3d3e))));
  }
}

/** 錫做的大橡實：掛在鐵臂上，一圈一圈的殼斗、尖尖的底。 */
function acorn({ parts, low, options: { detail } }: Shop): void {
  const [x, z, y, sides] = [-26.4, 2.1, 11.3, low ? 6 : 14];
  signArm(parts, x, y + 3.35, 0, 2.5, detail);
  const nut = turned([[0.02, 0], [0.1, 0.14], [0.5, 0.42], [0.8, 0.95], [0.86, 1.5]], x, y, z, 0xc9a45a, sides);
  const cap = turned(low ? [[0.98, 1.42], [1.02, 1.62], [0.72, 2.2], [0.05, 2.5]] : [[0.86, 1.4], [0.99, 1.44], [1.03, 1.6], [0.96, 1.66], [0.97, 1.82], [0.86, 1.88], [0.85, 2.04], [0.68, 2.1], [0.64, 2.26], [0.4, 2.34], [0.08, 2.46]], x, y, z, 0x9b8b76, sides);
  parts.steel.push(nut, cap, tube(0.09, 0.12, 0.8, x, y + 2.42, z, 0x9b8b76, low ? 4 : 6));
}

/** 兩側比隔壁高的山牆：一般的紅磚，兩扇關著的鐵窗板、煙囪的磚柱。side 的 x 是離正面多遠。 */
function gable(shop: Shop, turn: typeof EAST | typeof WEST, x: number, base: number): void {
  const { low, options: { detail } } = shop;
  const flip = turn === EAST ? 1 : -1;
  place(shop.parts, turn, x, 0, (side: AlleyParts) => {
    const span = (from: number, to: number): Spot => (flip > 0 ? [from, to] : [-to, -from]);
    const [u0, u1] = span(0, DEPTH);
    const shutters = [span(12, 14.6), span(27, 29.6)].map(([a, b]): Opening => [a, b, 28.4, 33]);
    side.brick.push(facade(shop, [u0, u1, base, TOYS.top - 1.2], COMMON, shutters, 0.3));
    for (const [a, b, c, d] of shutters) {
      side.metal.push(panel(a, b, c, d, -inset(shop, 0.24), 0x5d6b62), ...(low ? [] : [solid((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, c, d, -0.24, -0.16, 0x434e48), solid(a, b, c + 0.7, c + 0.9, -0.24, -0.14, 0x434e48), solid(a, b, d - 0.9, d - 0.7, -0.24, -0.14, 0x434e48)]));
      side.stone.push(solid(a - 0.25, b + 0.25, c - 0.34, c, -0.2, 0.14, 0xa79a80));
    }
    const [c0, c1] = span(18.6, 23);
    side.brick.push(only(block(c0, c1, base, TOYS.top + 2.6, -1.4, 0.55, shade(COMMON, 0.92)), 'front', 'back', 'left', 'right'));
    side.stone.push(solid(c0 - 0.2, c1 + 0.2, TOYS.top + 2.6, TOYS.top + 3, -1.6, 0.75, 0x9a8f7c));
    side.stains.push(...[span(2, 16), span(24, 46)].map(([a, b], index) => streaks(detail)((a + b) / 2, b - a, TOYS.top - 1.3, 8, 6, 0, 340 + index)));
  });
}

export function toys(shop: Shop): void {
  const { parts } = shop;
  const { x0, x1 } = TOYS;
  shopFront(shop);
  upperFloors(shop);
  acorn(shop);
  gable(shop, EAST, x1, 13);
  gable(shop, WEST, x0, 25);
  spout(shop, x1 - 0.7, 0, 34.4, 0x5d6563);
  spout(shop, x0 + 0.7, 0, 34.4, 0x5d6563);
  roof(shop, parts.brick, { sides: ['back'], x0, x1, back: -DEPTH, front: 0, base: 0, top: 37.1, deck: 34.4, color: COMMON, tone: 0xa8a294, cap: { height: 0.3, out: 0, color: 0xa99c82 }, units: [[-34, -30, 7]], vents: [[-52, -18, 0.5], [-46, -34, 0.45]] });
}
