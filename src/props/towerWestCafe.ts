// 5-6 巷子西側、神社與停車塔之間的兩間（towerWest.ts）：文具店與喫茶店。車從神社旁邊出發，左手邊一路貼著它們的門口開。
// 文具店朝南的整片側牆對著神社的空地，從起點就看得到；喫茶店朝北的側牆對著停車塔前面的空地。座標見 towerLaneKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { face, fluorescent, item, turned as lathe, type Room } from './interiorKit';
import { flat } from './japanSigns';
import { clothAwning, type Span } from './mainSouthKit';
import { duct } from './neonKit';
import { wallSign } from './neonSigns';
import { only, polygons, roller, shade } from './partShapes';
import { facedBook, pendant, person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import { aluWindow, blade, interior, picture, plaque, sashes, storey, turned, type Shop } from './riverShopsKit';
import { cups, drapes, frosted, lace, parlour, washTowels } from './riverShopsPanes';
import { stain, type Opening, wall } from './storefrontKit';
import { beanSack, foodModels, schoolBag } from './towerLaneGoods';
import {
  ALU, armLight, crack, DARK, grille, groundWall, hood, meter, plinth, recess, serviceEntry, slidingDoors, sticker, umbrellaStand, vent, wallPipe, wallUnit,
  weathered, windowRail, type Lot,
} from './towerLaneKit';
import { notebooks } from './towerLanePanes';
import { hull, roofThings } from './towerLaneRoofs';
import { boxed, litRoom } from './towerLaneRooms';
import { shelfWall } from './towerLaneShops';
import { BOARDS, capsules, chalkMenu, FINS, inspected, notice, painted, stickers } from './towerLaneSigns';
import { cartons, leaded, office, pebbled } from './towerLaneWindows';

// ── 文具 ─────────────────────────────────────────────────────────────────

const [PLASTER, GREY_TILE, UP] = [0xcdc8ba, 0x74868e, 10.7];
/** 窗台、台階的前緣。 */
const LIP = 0.17;
const BAGS = [0xa3211d, 0x25272b, 0x26375c, 0x8a4a26, 0xc9718a] as const;
const MACHINES = [capsules('#d9443a', '#f0d23a', 51), capsules('#3f7fb8', '#e8e4da', 52), capsules('#e6e2d6', '#d879a8', 53), capsules('#4f9a5e', '#e9c23a', 54)] as const;

/** 櫥窗裡：書包、筆記本、筆筒與地球儀；裡面一整排文具的架子、一台影印機。 */
function stationeryInside(shop: Shop, [a0, a1]: Span, [b0, b1]: Span): void {
  const { options: { detail }, low } = shop;
  const rng = createRng(0x5ba0);
  const room: Room = { x0: a0 - 0.3, x1: b1 + 0.2, frontZ: -0.6, backZ: -12, ceiling: 8.3, floorColor: 0x9a978c, wallColor: 0xd9d3c2, ceilingColor: 0xdedbd0 };
  const goods: BufferGeometry[] = [
    item(a0, a1, 0, 2.15, -2.5, -0.62, 0xc3ad86), item(a0, a1, 4.15, 4.26, -2.3, -0.95, 0xe2ded2), item(b0, b1, 0, 2.15, -1.7, -0.62, 0xc3ad86),
    // 影印機與它亮著的面板。
    item(b0 + 0.4, b0 + 3, 0, 3.5, -5.4, -3.2, 0xdadcd8), item(b0 + 0.3, b0 + 3.1, 3.5, 3.95, -5.5, -3.1, 0xc4c8c6), face(b0 + 1.9, b0 + 2.9, 3.62, 3.86, -3.08, 0x6fc3c0),
    ...person(b0 + 4.6, -6.4, { coat: 0x5d7a68, apron: 0x2f4a6a }, detail), ...boxed([a1 + 0.75, b0 - 0.75], 3.2, room.ceiling, 0xd9d3c2),
  ];
  BAGS.forEach((color, index) => {
    goods.push(...schoolBag(a0 + 0.8 + index * 1.52, 4.26, -1.5, color, low));
  });
  for (const [from, to] of [[a0, a1], [b0, b1]] as const) {
    for (let x = from + 0.45; x < to - 0.3; x += low ? 1.5 : 0.74) {
      goods.push(facedBook(x, 2.15, -1.15, 0.82, rng));
    }
  }
  for (const [index, x] of (low ? [] : [a0 + 1.2, a0 + 3.4, b0 + 2.3, b0 + 5.4]).entries()) {
    goods.push(lathe([[0.17, 2.15], [0.17, 2.62]], x, -0.85, BAGS[index] ?? BAGS[0], 8));
    for (let pen = 0; pen < 5; pen += 1) {
      goods.push(item(x - 0.13 + 0.055 * pen, x - 0.1 + 0.055 * pen, 2.6, 2.86 + 0.12 * rng(), -0.87, -0.84, [0x24427a, 0xb8302a, 0x2a2c2e, 0x2f7f56, 0xe0b63a][pen] ?? 0x2a2c2e));
    }
  }
  const lamps = (low ? [6, 18] : [3.6, 8.4, 13.2, 18, 21.4]).map((x) => fluorescent(x, 8.12, -4.4, 3.6, [2.3, 2.4, 2.35]));
  litRoom(shop, room, [1.02, 1, 0.92], goods, lamps);
  shelfWall(shop, [room.x0, room.x1, 0.4, 7.7], -11.88, notebooks, [11, 7.3], 40);
  turned(shop, 270, [room.x1 - 0.05, 0, 0], (side) => {
    shelfWall(side, [-11.6, -0.9, 0.4, 7.7], 0, notebooks, [11, 7.3], 40);
  });
  picture(shop, [b0 + 3.6, b0 + 5, 4.4, 6.3], -0.62, notice('コピー10円', '#1f4a8a'), { size: [1.4, 1.9], px: 60 });
}

/** 對著神社的側牆：褪色的大字、兩層小窗、排水管、接來接去的冷氣與電線。 */
function shrineSide(shop: Shop, { deep, top }: Lot): void {
  turned(shop, 270, [0, 0, 0], (side) => {
    const { parts } = side;
    const steel = 0x8d9490;
    parts.stucco.push(rail(-deep, 0, 0, 1.5, -0.1, 0.09, shade(PLASTER, 0.72)));
    side.faces.push({
      size: [14, 6.2], shape: flat([14, 6.2], [-11.4, 15.5, 0.045]), paint: painted([['文具', 0.06, 0.56, '#4a628c'], ['学用品・事務用品', 0.68, 0.2, '#94523f']], 61), cloth: true, px: 40,
    });
    for (const [x0, x1, y0, y1, frost] of [
      [-24.6, -21.4, 12.6, 16.2, 0], [-35, -30.6, 12.4, 16.6, 1], [-42.6, -40.2, 13.4, 16, 2], [-20.4, -18, 5, 7.1, 2], [-32.4, -29.2, 4.7, 7.3, 2],
    ] as const) {
      aluWindow(side, { hole: [x0, x1, y0, y1], pane: [lace, drapes('#8d9a8a'), pebbled][frost] ?? lace }, ALU, true);
      hood(side, [x0 - 0.25, x1 + 0.25], y1 + 0.55, 0.95, steel);
      if (y0 < 8) {
        grille(side, [x0 - 0.05, x1 + 0.05, y0 - 0.1, y1 + 0.1], 0x9aa09c, 0.24);
      } else if (x1 - x0 > 4) {
        windowRail(side, [x0 - 0.1, x1 + 0.1], y0 + 0.3, 1.2, 0x7d8480);
      }
    }
    wallUnit(side, -26.2, 8.2, 3.4);
    wallUnit(side, -3.2, 7.4, 2.6);
    wallPipe(side, -0.5, [0.1, top - 0.3], 0x8e897c);
    wallPipe(side, -28, [0.1, top - 0.3], 0x8e897c);
    wallPipe(side, -17.2, [1.2, 11.4], 0xb7b2a2, 0.06);
    for (const [x, y] of [[-15.6, 9.4], [-16.6, 9.4], [-37.6, 9.8]] as const) {
      vent(side, x, y, Math.round(-x * 10));
    }
    weathered(side, [-deep + 0.4, -0.4], top - 0.18, 7, 62);
    crack(side, -7.4, 11.4, 6.6, 0.25, 63);
    crack(side, -27, 20.6, 8, -0.2, 64);
    crack(side, -13.4, 6.8, 4.6, 0.4, 65);
  });
}

export function stationery(shop: Shop, lot: Lot): void {
  const { parts, faces, low } = shop;
  const { wide, top } = lot;
  const [left, door, right]: readonly [Opening, Opening, Opening] = [[0.85, 8.95, 2, 7.9], [9.7, 15.3, 0, 7.9], [16.05, 22.9, 2, 7.9]];
  const deck = hull(shop, lot, { skin: 'stucco', color: PLASTER, deck: 0x7c8f82 });
  groundWall(shop, 'stucco', [0, wide, UP], PLASTER, [left, door, right], 0.5);
  plinth(shop, [0, door[0]], 2, 'brick', GREY_TILE);
  plinth(shop, [door[1], wide], 2, 'brick', GREY_TILE);
  for (const [x0, x1, y0, y1] of [left, right]) {
    const middle = (x0 + x1) / 2;
    sashes(shop, -0.28, low ? [x0, middle, x1] : [x0 + 0.06, x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3, x1 - 0.06], [y0 + 0.08, 6.6, y1 - 0.08], ALU, 0.17, 0.2);
    parts.trim.push(slab(x0 - 0.1, x1 + 0.1, y0, y0 + 0.07, -0.3, LIP, 0x9a9f9c));
  }
  stationeryInside(shop, [left[0], left[1]], [right[0], right[1]]);

  // 凹進去的門口：靠北的牆邊疊著扭蛋機，門邊是傘架。
  recess(shop, [door[0], door[1]], { deep: 3.2, head: door[3], skin: 'stucco', color: 0xc3bfb1 });
  shelfWall(shop, [door[0] + 0.1, door[1] - 0.1, 0.6, 7.3], -3.15, notebooks, [11, 7.3], 40);
  turned(shop, 180, [door[0], 0.56, -2.92], (side) => {
    slidingDoors(side, [0, door[1] - door[0], 6.8], { leaves: 2, color: ALU, kick: 0.8, mid: 3.1 });
    sticker(side, [0.9, 0.62], flat([0.9, 0.62], [4.5, 4.5, 0.11]), stickers);
  });
  turned(shop, 270, [door[1], 0.56, 0], (side) => {
    [[-1.36, 0.05], [-2.4, 0.05], [-1.36, 1.78], [-2.4, 1.78]].forEach(([x = 0, y = 0], index) => {
      side.parts.matte.push(crate(x, x + 0.98, y, y + 1.68, 0.02, 0.84, 0xb9b5a8));
      sticker(side, [0.92, 1.6], flat([0.92, 1.6], [x + 0.49, y + 0.84, 0.86]), MACHINES[index] ?? MACHINES[0], 70);
    });
  });
  umbrellaStand(shop, [10.5, 0.56, -2.2]);

  wallSign(shop, [0.3, wide - 0.3, 8.35, 10.75], [0, 0.88], BOARDS.stationery, { glow: 0.95, px: 48, frame: 0x8f9694 });
  parts.trim.push(slab(0.2, wide - 0.2, 10.75, 10.87, 0, 0.98, 0x9aa09d));

  const windows = [{ hole: [1.9, 7.4, 13.3, 17.8], pane: lace }, { hole: [9.7, 14.3, 13.3, 17.8], pane: cartons }, { hole: [16.6, 21.6, 13.3, 17.8], pane: office }] as const;
  storey(shop, 'stucco', [0, wide, UP, top - 0.12], PLASTER, ALU, windows);
  for (const { hole: [x0, x1, , y1] } of windows) {
    hood(shop, [x0 - 0.3, x1 + 0.3], y1 + 0.6, 1.05, 0x87908c);
  }
  windowRail(shop, [1.8, 7.5], 13.6, 1.3, 0x6f7773);
  wallUnit(shop, 7.9, 11.1, 4.2);
  serviceEntry(shop, 22.6, 19.4, 11.2);
  meter(shop, 23.32, 6.15, 8.3);
  wallPipe(shop, 0.32, [0.1, top - 0.3], 0x8e897c);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 4.4, 66);
  crack(shop, 15.4, 20.8, 4.4, -0.3, 67);
  faces.push({ size: [0.62, 0.72], shape: flat([0.62, 0.72], [9.35, 5.4, 0.03]), paint: inspected, glow: 0.4, px: 60 });
  roofThings(shop, deck, { rack: [3, 11, -7], hang: washTowels, garden: [13, -12], mast: [20, -22, 7], units: [5, -24, 2], shed: [14, -28, 0xb9b8a6] });
  shrineSide(shop, lot);
}

// ── 喫茶 ─────────────────────────────────────────────────────────────────

const [TILE, MORTAR, WALNUT, FLOOR] = [0x7d4a35, 0xb8aa92, 0x4a2c1a, 12.5];
const AMBER = [2.7, 1.5, 0.55] as const;

/** 圓拱窗：把方的窗洞上面兩個角補起來。 */
function archTop({ parts, low }: Shop, [x0, x1]: Span, [y0, y1]: Span, z: number, color: number): void {
  const [half, middle, steps] = [(x1 - x0) / 2, (x0 + x1) / 2, low ? 3 : 8];
  const arc = Array.from({ length: steps + 1 }, (_, step) => {
    const turn = (step / steps) * (Math.PI / 2);
    return [half * Math.cos(turn), y0 + (y1 - y0) * Math.sin(turn)] as const;
  });
  parts.brick.push(
    polygons([
      [new Vector3(x0, y1, z), ...arc.map(([dx, y]) => new Vector3(middle - dx, y, z))],
      [new Vector3(x1, y1, z), ...arc.map(([dx, y]) => new Vector3(middle + dx, y, z)).reverse()],
    ], color),
  );
}

/** 店裡：靠窗的紅絨沙發、低低垂在桌上的彩色玻璃燈、後面的吧台與虹吸壺、窗台上的咖啡豆。 */
function coffeeInside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: 8.6, x1: 26.1, frontZ: -0.62, backZ: -13.5, ceiling: 8.9, floorColor: 0x5d4632, wallColor: 0xb89a70, ceilingColor: 0xa38a64 };
  const velvet = 0x7a1f22;
  const goods: BufferGeometry[] = [
    item(room.x0, room.x1, 0, 3.4, -13.5, -13.35, WALNUT), item(9.4, 19.6, 0, 3.5, -10.6, -9, WALNUT), item(9.3, 19.7, 3.5, 3.68, -10.8, -8.8, 0x7a4c2c),
    ...person(11.6, -12, { coat: 0xe6e0d2, apron: 0x2a2320 }, detail), ...person(13.2, -7.6, { coat: 0x3f4a5a, seat: 2.5, away: true }, detail),
    ...person(19.4, -3.6, { coat: 0x7d6a52, hair: 0x8f8a84, seat: 1.5 }, detail),
    // 攤開的報紙。
    face(18.85, 19.95, 2.75, 3.6, -3.05, 0xd9d6cb), face(18.95, 19.85, 3.3, 3.5, -3.03, 0x55524c),
    item(24.2, 25.9, 0, 2.36, -2, -0.7, WALNUT), ...beanSack(24.7, 2.36, -1.3, 0.95, low), ...(low ? [] : beanSack(25.55, 2.36, -1.4, 0.8, low)),
  ];
  for (const x of low ? [15.8] : [14.6, 15.7, 16.8]) {
    // 虹吸壺：下面一顆玻璃球，咖啡剛落下來，上面一個玻璃杯；旁邊是黑的架子。
    goods.push(lathe([[0.25, 4.08], [0.05, 4.36], [0.19, 4.56], [0.2, 5]], x, -9.4, 0xbcc8c4, low ? 5 : 9));
    if (!low) {
      goods.push(
        lathe([[0.05, 3.84], [0.2, 3.92], [0.25, 4.08]], x, -9.4, 0x3d2214, 9), item(x + 0.28, x + 0.34, 3.68, 4.5, -9.43, -9.37, 0x1f1c1a),
        item(x - 0.2, x + 0.34, 3.68, 3.74, -9.6, -9.2, 0x1f1c1a),
      );
    }
  }
  for (const x of [10.9, 16.2, 21.5]) {
    goods.push(item(x - 1.2, x + 1.2, 2.2, 2.34, -4, -1.6, 0x6e4327), item(x - 0.12, x + 0.12, 0, 2.2, -2.9, -2.7, 0x2b2420));
    for (const side of [-1, 1]) {
      const seat = x + side * 1.95;
      goods.push(item(seat - 0.64, seat + 0.64, 0, 1.4, -4.2, -1.2, velvet), item(seat + side * 0.4 - 0.23, seat + side * 0.4 + 0.23, 1.4, 3.3, -4.2, -1.2, shade(velvet, 0.85)));
    }
    if (!low) {
      goods.push(...foodModels(['coffee'], [x - 0.6, x + 0.3], 2.34, -2.2, true));
    }
  }
  const lamps: BufferGeometry[] = [];
  for (const [x, z] of ([[10.9, -2.7], [16.2, -2.7], [21.5, -2.7], [12, -9.8], [17.6, -9.8]] as const).slice(0, low ? 3 : 5)) {
    const { solid, light } = pendant(x, z < -5 ? 6.4 : 4.9, z, 0.72, room.ceiling, z < -5 ? 0x3a4a3c : 0xc0702a, AMBER, detail);
    goods.push(...solid);
    lamps.push(light);
    if (!low && z > -5) {
      // 燈罩是彩色玻璃：一圈紅、一圈綠。
      lamps.push(lathe([[0.7, 4.93], [0.55, 5.1]], x, z, 0xc8361e, 9), lathe([[0.42, 5.2], [0.3, 5.32]], x, z, 0x3f8a5a, 9));
    }
  }
  litRoom(shop, room, [1.12, 0.84, 0.56], goods, lamps);
  shelfWall(shop, [9.4, 19.4, 4.2, 8.2], -13.3, cups, [10, 4], 40);
  picture(shop, [20.4, 23, 4.2, 7.8], -13.3, chalkMenu('本日の珈琲', ['ブレンド 420円', 'ナポリタン 850円', 'プリン 450円']), { size: [2.2, 3], px: 56 });
  turned(shop, 270, [room.x1 - 0.05, 0, 0], (side) => {
    picture(side, [-13.4, -0.8, 0, room.ceiling], 0, parlour('#b08a58', '#4a2c1a', '#2e1a10'), { px: 40, glow: 0.56 });
  });
}

/** 對著停車塔前面空地的側牆：廚房的排煙管、室外機、後門、一格毛玻璃。離停好的車只有四公尺。 */
function forecourtSide(shop: Shop, { wide, top, deep }: Lot): void {
  turned(shop, 90, [wide, 0, 0], (side) => {
    const { parts, low } = side;
    const zinc = 0x9aa0a3;
    parts.stucco.push(rail(0, deep, 0, 1.3, -0.1, 0.09, shade(MORTAR, 0.7)));
    // 鐵門：貼平的門片、門框、把手。
    parts.trim.push(slab(9.7, 12.5, 0.12, 6.75, 0, 0.13, 0x5d6b66), rail(9.86, 12.34, 0.2, 6.6, 0.13, 0.16, 0x74847e));
    parts.metal.push(slab(10.05, 10.25, 3.1, 3.3, 0.16, 0.26, 0xb7b9b4));
    aluWindow(side, { hole: [5.4, 8.2, 3.9, 6.3], pane: frosted }, ALU, true);
    grille(side, [5.3, 8.3, 3.8, 6.4], 0x9aa09c, 0.24);
    hood(side, [9.4, 12.8], 7.75, 0.95, 0x87908c);
    aluWindow(side, { hole: [2.6, 6.4, 14.2, 17.8], pane: drapes('#a58a6a') }, ALU, true);
    hood(side, [2.3, 6.7], 18.4, 0.95, 0x87908c);
    aluWindow(side, { hole: [10, 12.2, 14.8, 17.2], pane: pebbled }, ALU, true);
    // 排煙：牆上的罩子接一根方管，一路上屋頂。
    parts.metal.push(slab(7.5, 9, 7.8, 9.2, 0, 0.92, zinc));
    duct(side, 8.25, [9.2, top + 1.6], 0.95, 0.66);
    parts.metal.push(slab(7.6, 8.9, top + 1.6, top + 2.1, 0, 1, shade(zinc, 0.9)));
    parts.stains.push(stain(8.25, 1.5, 7.9, 5, 6, 0, 71));
    wallUnit(side, 2.1, 8, 2.4);
    wallUnit(side, 5.2, 8, 2.4);
    vent(side, 13.4, 9.4, 72);
    // 瓦斯表與它的管子。
    parts.metal.push(crate(0.72, 1.4, 6.1, 7, 0, 0.5, 0xb9b5a4), rail(0.8, 1.32, 6.5, 6.8, 0.5, 0.53, 0x2f3436));
    wallPipe(side, 0.9, [0.1, 6.1], 0xb0a890, 0.06);
    wallPipe(side, 1.22, [0.1, 6.1], 0xb0a890, 0.06);
    wallPipe(side, 13.9, [0.1, top - 0.3], 0x7a5a48);
    sticker(side, [1.5, 0.75], flat([1.5, 0.75], [11.1, 5.4, 0.18]), notice('勝手口', '#3a3a36', '#d9d5c6'));
    weathered(side, [0.3, 14], top - 0.18, 6, 73);
    if (!low) {
      crack(side, 4.2, 12.6, 5, 0.3, 74);
      crack(side, 12.8, 13.6, 4, -0.3, 75);
    }
  });
}

export function coffeeHouse(shop: Shop, lot: Lot): void {
  const { parts, faces, options, low } = shop;
  const { wide, top } = lot;
  const [showcase, entry, first, second]: readonly [Opening, Opening, Opening, Opening] = [[0.9, 4.1, 2.35, 6.9], [4.9, 8.3, 0, 7.5], [9.3, 17, 2.35, 7.7], [18, 25.7, 2.35, 7.7]];
  const deck = hull(shop, lot, { skin: 'stucco', color: MORTAR, deck: 0x8b8a82 });
  parts.brick.push(wall([0, wide, 0, FLOOR], 0, TILE, [showcase, entry, first, second], 0.5));
  plinth(shop, [0, entry[0]], 0.7, 'stone', 0x7f7468);
  plinth(shop, [entry[1], wide], 0.7, 'stone', 0x7f7468);
  for (const [x0, x1, y0] of [showcase, first, second]) {
    parts.trim.push(slab(x0 - 0.12, x1 + 0.12, y0 - 0.16, y0 + 0.02, -0.3, 0.14, WALNUT));
  }
  for (const [x0, x1, y0, y1] of [first, second]) {
    sashes(shop, -0.26, [x0 + 0.08, x0 + 2.6, x1 - 2.6, x1 - 0.08], [y0 + 0.1, 6.3, y1 - 0.08], WALNUT, 0.24, 0.24);
    // 上面一排是琥珀色的彩色玻璃；下面半截的蕾絲。
    picture(shop, [x0 + 0.1, x1 - 0.1, 6.35, y1 - 0.1], -0.36, leaded, { size: [5.4, 1.2], px: 40, glow: 0.85 });
    for (const side of [0.25, 0.75]) {
      faces.push({ size: [3.4, 1.7], shape: flat([(x1 - x0) / 2 - 0.1, 1.7], [x0 + (x1 - x0) * side, y0 + 1, -0.42]), paint: CURTAIN, cloth: true, px: 34 });
    }
  }
  coffeeInside(shop);

  // 食品模型的玻璃櫃：三層玻璃板，頂上一支燈管。
  const [c0, c1, sill, head] = showcase;
  parts.glass.push(only(slab(c0, c1, sill + 0.05, head, -0.2, -0.16, 0xffffff), 'front'));
  const box: Room = { x0: c0 - 0.03, x1: c1 + 0.03, frontZ: -0.1, backZ: -1.25, ceiling: head, floorColor: 0xb0956a, wallColor: 0xe0cfa8, ceilingColor: 0xd8c8a0 };
  interior(shop, box, [1.25, 1.1, 0.86], [
    ...foodModels(['napolitan', 'curry', 'napolitan'], [c0, c1], sill + 0.04, -0.75, low),
    item(c0, c1, 3.92, 3.97, -1.25, -0.4, 0xc7d6d4), ...foodModels(['soda', 'pudding', 'parfait', 'soda'], [c0, c1], 3.97, -0.8, low),
    item(c0, c1, 5.42, 5.47, -1.25, -0.4, 0xc7d6d4), ...foodModels(['coffee', 'pudding', 'coffee'], [c0, c1], 5.47, -0.8, low),
  ], [fluorescent((c0 + c1) / 2, head - 0.15, -0.6, 2.8, [2.5, 2.3, 1.8])]);

  // 胡桃木的門：上半是玻璃，把手是黃銅的，門頂掛一個小銅鈴。
  const back = -1.15;
  parts.brick.push(only(crate(entry[0] - 0.05, entry[0], 0, entry[3], back, 0, TILE), 'right'));
  parts.stone.push(crate(entry[0], entry[1], 0, 0.56, back, LIP, 0x8c7c6c));
  parts.matte.push(rail(entry[0], entry[1], 0.56, 2.6, back - 0.1, back + 0.06, WALNUT), rail(entry[0], entry[1], 6.9, entry[3], back - 0.1, back + 0.06, WALNUT));
  sashes(shop, back, [entry[0] + 0.2, entry[1] - 0.2], [2.7, 6.8], WALNUT, 0.42, 0.24);
  parts.matte.push(rail(entry[0] + 0.7, entry[1] - 0.7, 1, 2.3, back + 0.06, back + 0.1, shade(WALNUT, 1.3)));
  picture(shop, [entry[0] + 0.3, entry[1] - 0.3, 2.7, 6.8], back - 0.12, drapes('#8a5a34'), { px: 40, glow: 0.9 });
  parts.metal.push(slab(7.62, 7.74, 2.9, 4.4, back + 0.14, back + 0.3, 0xc09a4a));
  parts.metal.push(lathe([[0.17, 6.5], [0.12, 6.62], [0.06, 6.78], [0.01, 6.8]], 7.1, back + 0.34, 0xcfa552, low ? 5 : 9));
  plaque(shop, [1.15, 0.55], [6.6, 4.7, back + 0.16], notice('営業中', '#7a2a1e'));

  parts.matte.push(roller(0.1, wide - 5.4, (wide + 4.9) / 2, 9.45, 0.12, 0x6b6460));
  clothAwning(
    parts, { x0: 4.7, x1: wide - 0.4, wall: [9.5, 0.06], edge: [8.15, 1.12], valance: 0.42, stripe: 0.62, colors: [0x9a2a22, 0xe6dcc8], scalloped: true }, options.detail,
  );
  wallSign(shop, [0.5, wide - 0.5, 9.85, 12.1], [0, 0.32], BOARDS.coffee, { glow: 0.95, px: 48, frame: 0x2e1c12 });
  for (const x of low ? [7, 19] : [3.2, 9.8, 16.6, 23.2]) {
    armLight(shop, x, 12.2, 0.02);
  }

  // 二樓：三扇拱窗，磚砌的窗台；招牌立在靠南的牆角。
  const arched = [[3.9, 8.3, 14, 19], [11.1, 15.5, 14, 19], [18.3, 22.7, 14, 19]] as const;
  storey(shop, 'brick', [0, wide, FLOOR, top - 0.12], TILE, DARK, arched.map((hole) => ({ hole, pane: leaded, leaves: 2 })));
  for (const [x0, x1, y0, y1] of arched) {
    archTop(shop, [x0 - 0.02, x1 + 0.02], [y1 - 1.5, y1 + 0.02], low ? 0.19 : 0.05, TILE);
    parts.stone.push(slab(x0 - 0.3, x1 + 0.3, y0 - 0.34, y0, 0, 0.3, 0xa39a8c));
  }
  parts.brick.push(rail(0, wide, FLOOR - 0.05, FLOOR + 0.4, 0, 0.13, shade(TILE, 1.18)), rail(0, wide, top - 1.5, top - 1.1, 0, 0.12, shade(TILE, 1.18)));
  blade(shop, { x: 1.3, y: 14.3, width: 2.3, height: 6.6, paint: FINS.coffee, frame: 0x2e1c12, px: 46 });
  wallPipe(shop, wide - 0.3, [0.1, top - 0.3], 0x4f3a30);
  serviceEntry(shop, 24.4, 20.1, 12.4);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 4, 76);
  roofThings(shop, deck, { house: [15, 24, -32, -23, 8.2, shade(MORTAR, 1.02)], tank: [7, -26], mast: [20, -14, 7.4], units: [5, -9, 2], garden: [14, -10] });
  forecourtSide(shop, lot);
}
/** 窗裡半截的蕾絲：掛在一根銅管上，底邊一排小波浪。 */
const CURTAIN = (pen: Parameters<typeof lace>[0], w: number, h: number): void => {
  pen.clearRect(0, 0, w, h);
  for (let fold = 0; fold < 26; fold += 1) {
    const x = (w * fold) / 26;
    pen.fillStyle = fold % 2 === 0 ? '#e9e0ca' : '#cfc4aa';
    pen.fillRect(x, h * 0.05, w / 26 + 1, h * 0.82);
    pen.beginPath();
    pen.arc(x + w / 52, h * 0.87, w / 52, 0, Math.PI);
    pen.fill();
  }
  pen.fillStyle = '#b08a4a';
  pen.fillRect(0, 0, w, h * 0.06);
};
