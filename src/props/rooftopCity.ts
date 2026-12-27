// 頂樓四周的城市（3-4）：街面在樓板下面 48 ft；近的一圈樓比矮牆高一點，後面的一棟比一棟高、一棟比一棟淡。單位是英尺。
// 取景：起點往東看，走道盡頭是一條橫街，水塔的剪影在中間的天空裡；從坡道往北看，樓梯間後面是旅館與它的紅字。
import { Mesh, MeshNormalMaterial, NoBlending, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { degToRad, ftToM } from '../core/units';
import { createCityMaterial, CURB, shining, type Skin, type Windows } from '../materials/cityWindows';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { directionToSun } from '../render/sky';
import { sunAzimuthDeg, WEATHER_PRESETS } from '../render/weatherPresets';
import { EAST, NORTH, RISE, SOUTH, WEST } from './garageRooftopKit';
import { POLES_X } from './garageRooftopLamps';
import { glowing, pick } from './interiorKit';
import { shade, type BoxFace } from './partShapes';
import { balcony, belt, cornice, fireEscape, windowUnits } from './rooftopCityFronts';
import { flatRoof, lump, mass, STREET, UPRIGHT, type Front, type Rect, type Side } from './rooftopCityKit';
import { antenna, bulkhead, chimney, coolers, duct, litSkylight, vents, waterTank } from './rooftopCityRoofs';
import { hotel, HOTEL_NEON } from './rooftopHotel';
import type { BuildingOptions } from './storefrontKit';

/** 幾種樓的窗。 */
const WINDOWS = {
  /** 1920 年代的磚樓：一扇一扇上下拉的窗。 */
  sash: { kind: 'home', cell: [6.4, 10.4], pane: [3.2, 6], sill: 2.3, reveal: 0.55, split: [1, 2], room: 2, lit: 0.42 },
  /** 磚造公寓：兩扇橫拉的窗。 */
  flat: { kind: 'home', cell: [10.5, 9.6], pane: [6, 4.8], sill: 2.7, reveal: 0.4, split: [2, 1], room: 1, lit: 0.46 },
  /** 1960 年代的帷幕牆：一整條一整條的窗。 */
  ribbon: { kind: 'office', cell: [5, 12.2], pane: [5, 6], sill: 3, reveal: 0.35, split: [1, 1], room: 4, lit: 0.36 },
  /** 1970 年代的水泥辦公樓：深深的方窗。 */
  punched: { kind: 'office', cell: [9, 12], pane: [6.6, 7], sill: 2.4, reveal: 1.7, split: [1, 1], room: 2, lit: 0.42 },
  /** 細高的玻璃公寓。 */
  glass: { kind: 'home', cell: [5.5, 10.6], pane: [5.5, 9], sill: 0.7, reveal: 0.12, split: [1, 1], room: 3, lit: 0.4 },
  /** 一樓的店面。 */
  shop: { kind: 'office', cell: [15, 13], pane: [12, 9], sill: 1.6, reveal: 0.8, split: [3, 1], room: 1, lit: 1 },
  /** 車庫自己的樓下幾層：胸牆上面一整條開口，裡面的燈亮著。 */
  decks: { kind: 'office', cell: [18, 10.25], pane: [18, 5.4], sill: 3.7, reveal: 1.2, split: [1, 1], room: 3, lit: 1 },
} as const satisfies Record<string, Windows>;
type Style = keyof typeof WINDOWS;

interface Tower {
  readonly rect: Rect;
  readonly top: number;
  readonly style: Style;
  readonly paint: number;
  readonly sides: readonly Side[];
  /** 往後退的上面一截：四邊各退多少、多高。 */
  readonly step?: readonly [inset: number, high: number];
  /** 天線多高；頂端亮著紅燈。 */
  readonly mast?: number;
}

/** 中間的樓：看得到輪廓與窗。 */
const TOWERS: readonly Tower[] = [
  // 東。
  { rect: [190, -112, 262, -52], top: 86, style: 'ribbon', paint: 0x7a7772, sides: ['west', 'south', 'north'] },
  { rect: [200, 22, 284, 96], top: 58, style: 'sash', paint: 0x8a7764, sides: ['west', 'south', 'north'], step: [12, 22] },
  { rect: [330, 96, 380, 150], top: 176, style: 'glass', paint: 0x39444e, sides: ['west', 'north'] },
  { rect: [430, -60, 500, 4], top: 66, style: 'punched', paint: 0x70695f, sides: ['west', 'south', 'north'], step: [14, 30] },
  { rect: [300, -260, 356, -200], top: 178, style: 'punched', paint: 0x6a6b70, sides: ['west', 'south'] },
  { rect: [150, 160, 220, 230], top: 84, style: 'flat', paint: 0x6f5a50, sides: ['west', 'north'] },
  // 北。
  { rect: [-156, -420, -92, -356], top: 176, style: 'ribbon', paint: 0x5a5f66, sides: ['south', 'east', 'west'], step: [13, 26], mast: 52 },
  { rect: [66, -390, 128, -330], top: 118, style: 'sash', paint: 0x8b7a64, sides: ['south', 'west', 'east'], step: [11, 34] },
  { rect: [-60, -300, 4, -240], top: 64, style: 'flat', paint: 0x6b5a50, sides: ['south', 'west', 'east'] },
  // 西。
  { rect: [-340, 20, -276, 84], top: 124, style: 'ribbon', paint: 0x63605c, sides: ['east', 'north', 'south'] },
  { rect: [-360, -200, -270, -110], top: 128, style: 'punched', paint: 0x67686c, sides: ['east', 'south'], step: [16, 24] },
  // 南。
  { rect: [-120, 230, -50, 290], top: 90, style: 'sash', paint: 0x76604c, sides: ['north', 'west', 'east'] },
  { rect: [40, 240, 110, 310], top: 140, style: 'ribbon', paint: 0x5c6066, sides: ['north', 'west'] },
];

/** 最遠的一圈：高高低低，把天邊補滿。 */
function horizon(city: BufferGeometry[]): void {
  const rng = createRng(3404);
  const count = 34;
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + 0.7 * rng()) / count) * Math.PI * 2;
    const [reach, half] = [470 + 70 * rng(), 24 + 22 * rng()];
    const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    mass(city, {
      rect: [x - half, z - half, x + half, z + half],
      base: STREET,
      top: 14 + 92 * rng() ** 1.7,
      paint: pick(rng, [0x6a6560, 0x7a6a5a, 0x5d6268], 0x6a6560),
      sides: [x > 0 ? 'west' : 'east', z > 0 ? 'north' : 'south'],
      windows: WINDOWS[pick(rng, ['sash', 'ribbon', 'punched', 'flat'] as const, 'sash')],
      seed: 700 + 9 * index,
    });
  }
}

/** 街燈站在人行道上，兩邊錯開；地上的光在材質裡算（cityWindows.ts）。 */
const LAMPS = [[-66, -59], [-30, -81.5], [8, -59], [39.5, -44], [60.5, -20], [39.5, 4], [54.5, 30], [39.5, 50], [30, 85.5], [-8, 59], [-44, 85.5], [-72, 59], [-83, 30], [-100.5, 2], [-83, -30]] as const;
/** 人行道：車庫這一圈寬 5 ft，對面的到每棟樓的牆腳。 */
const PAVEMENTS: readonly Rect[] = [[-84.5, -60.5, 41, 60.5], [-185, -178, 41, -80], [45, -178, 104, -92], [59, -84.6, 160, -14], [53, 10, 140, 80], [-198, -80, -99, 88], [-100, 84, 66, 166]];
/** 斑馬線：[路的哪一邊起、到哪一邊、從哪裡、到哪裡、跨過哪個方向的路]。 */
const CROSSINGS = [[41, 59, -58, -50, 'x'], [-80, -60.5, 31, 39, 'z'], [41, 53, 48, 56, 'x'], [60.5, 84, 30, 38, 'z'], [-99, -84.5, -58, -50, 'x'], [-80, -60.5, -82, -74, 'z']] as const;

/** 街：柏油、人行道、街燈、路過的車。 */
function streets(city: BufferGeometry[], detail: VehicleDetail): void {
  const [asphalt, paving, line] = [0x38383a, 0x77736b, 0xb9b6ac];
  city.push(lump(-600, 600, STREET - 1, STREET, -600, 600, asphalt, 'up'));
  for (const [x0, z0, x1, z1] of PAVEMENTS) {
    city.push(lump(x0, x1, STREET, STREET + CURB, z0, z1, paving, 'up', ...UPRIGHT));
  }
  for (const [from, to, near, far, way] of CROSSINGS) {
    for (let at = from + 1.4; at < to - 1.5; at += 3) {
      const [x0, x1, z0, z1] = way === 'x' ? [at, at + 1.3, near, far] : [near, far, at, at + 1.3];
      city.push(lump(x0, x1, STREET, STREET + 0.08, z0, z1, line, 'up'));
    }
  }
  for (const [x, z] of LAMPS) {
    city.push(
      lump(x - 0.25, x + 0.25, STREET, STREET + 24, z - 0.25, z + 0.25, 0x34383a, ...UPRIGHT),
      shining(glowing(lump(x - 1.1, x + 1.1, STREET + 24, STREET + 24.5, z - 0.8, z + 0.8, 0xffffff), [2.4, 1.6, 0.8])),
    );
  }
  // 路上的車：往前開的看到紅色的尾燈，對面來的是白色的頭燈。
  const cars = [[-56, -73, 0, 0], [-20, -66, 1, 0], [18, -73, 0, 0], [54, -40, 0, 1], [46.5, 20, 1, 1], [46.5, 40, 1, 1], [-30, 73, 1, 0], [-92, 22, 0, 1]] as const;
  for (const [x, z, way, along] of cars.slice(0, detail === 'low' ? 4 : 8)) {
    const paint = shade(0x6d7074, 0.4 + 0.25 * ((x + 200) % 4));
    // 沿著車身的一塊：從 back 到 front、左右各 wide。
    const part = (back: number, front: number, wide: number, low: number, high: number, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
      along === 1
        ? lump(x - wide, x + wide, STREET + low, STREET + high, z + back, z + front, color, ...faces)
        : lump(x + back, x + front, STREET + low, STREET + high, z - wide, z + wide, color, ...faces);
    city.push(
      part(-6.7, 6.7, 3, 1, 3.1, paint, ...UPRIGHT, 'up'),
      // 車頭車尾窄一點，車頂跟車身同色：俯視鏡頭從矮牆上面看得到它們。
      part(-7.4, 7.4, 2.6, 1.2, 2.9, paint, ...UPRIGHT, 'up'),
      part(-4.4, 4.4, 2.6, 3.1, 4.6, 0x14161a, ...UPRIGHT, 'up'),
      part(-2.7, 2.7, 2.3, 4.6, 4.7, paint, 'up'),
    );
    for (const [end, light] of [[-7.4, [2.6, 2.4, 1.9]], [7.4, [1.9, 0.09, 0.05]]] as const) {
      const at = way === 0 ? end : -end;
      city.push(shining(glowing(part(at - 0.1, at + 0.1, 2.4, 2, 2.7, 0xffffff, ...UPRIGHT, 'up'), light)));
    }
  }
}

/** 近的一圈，每一棟自己的樣子。north、east…是從車庫看過去的方向。 */
function neighbours(city: BufferGeometry[], detail: VehicleDetail): void {
  const build = (rect: Rect, top: number, style: Style, paint: number, skin: Skin, sides: readonly Side[], seed: number, head = 4.4, corner = 2.6): Front[] => {
    mass(city, { rect, base: STREET, top: STREET + 14, paint: shade(paint, 1.2), sides, windows: WINDOWS.shop, corner: 2, seed: seed + 5 });
    return mass(city, { rect, base: STREET + 14, top, paint, skin, sides, windows: WINDOWS[style], corner, head, seed });
  };
  const floors = (front: Front, rows: number): number[] => Array.from({ length: rows }, (_, index) => front.cell(0, front.rows - rows + index)[1]);

  // 北，左邊：1960 年代的辦公樓，屋頂的機房與天線。
  const office: Rect = [-100, -170, -38, -88];
  for (const front of build(office, 40, 'ribbon', 0x8f8c84, 'smooth', ['south', 'east', 'west'], 12, 5)) {
    belt(city, front, 38.6, 1.4, 0.35, 0xa3a098);
  }
  flatRoof(city, office, 40, 3, 0x8f8c84, 0x55524c);
  city.push(lump(-86, -56, 37, 50, -142, -112, 0x6d6f6e, ...UPRIGHT, 'up'));
  coolers(city, [[-50, -104, 10], [-88, -101, 8]], 37, detail);
  antenna(city, -61, 50, -126, 30, 0.5, true, detail);

  // 西北：四層樓的磚造公寓，防火梯與水塔。
  const walkUp: Rect = [-178, -150, -114, -84];
  const [walkUpSouth] = build(walkUp, 14, 'flat', 0x73675d, 'brick', ['south', 'east'], 31);
  flatRoof(city, walkUp, 14, 3, 0x73675d, 0x4b4845);
  if (walkUpSouth !== undefined) {
    cornice(city, walkUpSouth, 14, 1.2, 0x93836c, detail);
    if (detail === 'high') {
      fireEscape(city, walkUpSouth, 11, floors(walkUpSouth, 2), detail);
    }
    windowUnits(city, walkUpSouth, 2.7, [[0, walkUpSouth.rows - 1, 1.4], [2, walkUpSouth.rows - 2, -1.2]]);
  }
  waterTank(city, -132, 11, -106, detail);
  bulkhead(city, -160, 11, -112, 10, 12, 0x73675d);

  // 東北：細高的玻璃公寓，每一層的轉角一個陽台。
  const podium: Rect = [48, -158, 98, -97];
  const slim: Rect = [55, -152, 91, -103];
  build(podium, 9, 'punched', 0x77736b, 'smooth', ['south', 'west'], 47, 3);
  flatRoof(city, podium, 9, 2, 0x77736b, 0x55524c);
  const [slimSouth, slimWest] = mass(city, { rect: slim, base: 7, top: 124, paint: 0x4a545b, sides: ['south', 'west', 'east'], windows: WINDOWS.glass, corner: 1.2, head: 3, seed: 61 });
  for (const front of [slimSouth, slimWest]) {
    for (let row = 1; front !== undefined && row < (detail === 'low' ? 5 : front.rows); row += 1) {
      const [, y] = front.cell(0, row);
      const [from, to] = front === slimSouth ? [-front.wide / 2 + 0.6, -front.wide / 2 + 12] : [-front.wide / 2 + 22, -front.wide / 2 + 33];
      balcony(city, front, from, to, y, 4.6, 0x8b8f90, 0x2c3438);
    }
  }

  // 東，走道的正前方：左邊一棟磚造公寓，右邊一棟漆成米色的老樓，屋頂的水塔是天空裡的剪影。
  const flats: Rect = [64, -84, 150, -52.4];
  const [flatsWest] = build(flats, 41, 'flat', 0x77685d, 'brick', ['west', 'south'], 75);
  flatRoof(city, flats, 41, 3, 0x77685d, 0x4b4845);
  if (flatsWest !== undefined) {
    cornice(city, flatsWest, 41, 1.3, 0x8c7d68, detail);
    fireEscape(city, flatsWest, -5.5, floors(flatsWest, 4), detail);
    windowUnits(city, flatsWest, 2.7, [[2, flatsWest.rows - 1, 1.3], [2, flatsWest.rows - 3, -1.3], [0, flatsWest.rows - 4, 1.2]]);
  }
  chimney(city, 72, 38, -58, 8, 0x77685d);
  antenna(city, 84, 38, -70, 17, 0.3, false, detail);
  const cream: Rect = [64, -52, 150, -20];
  const creamFronts = build(cream, 28.4, 'sash', 0x9d9078, 'brick', ['west', 'south'], 90, 4.8, 3.2);
  flatRoof(city, cream, 28.4, 3, 0x9d9078, 0x4b4845);
  for (const front of creamFronts) {
    cornice(city, front, 28.4, 1.6, 0xb0a48c, detail);
    belt(city, front, 13.4, 0.6, 0.3, 0xb0a48c);
  }
  waterTank(city, 86, 25.4, -37, detail);
  bulkhead(city, 112, 25.4, -34, 11, 12, 0x9d9078);

  // 東南：比車庫矮的老倉庫，低頭看得到屋頂的機組、風管與亮著的天窗。
  const warehouse: Rect = [58, 15, 132, 72];
  const [warehouseWest, warehouseNorth] = build(warehouse, 6, 'sash', 0x82756a, 'brick', ['west', 'north'], 101);
  flatRoof(city, warehouse, 6, 2.6, 0x82756a, 0x5b5852);
  for (const front of [warehouseWest, warehouseNorth]) {
    if (front !== undefined) {
      belt(city, front, 4.6, 0.7, 0.4, 0x9c8e7c);
    }
  }
  const low = 3.4;
  coolers(city, [[72, 24, 9], [72, 33, 9], [116, 60, 10]], low, detail);
  duct(city, [[78, 33], [96, 33], [96, 60], [110, 60]], low, 2.4);
  litSkylight(city, 82, low, 52, 4.5, 11);
  vents(city, [[64, 44], [66, 60], [104, 26], [120, 30]], low, detail);
  bulkhead(city, 118, low, 42, 10, 11, 0x82756a);

  // 南。
  const south: Rect = [-94, 90, -26, 150];
  for (const front of build(south, 18, 'sash', 0x968a72, 'brick', ['north', 'east', 'west'], 113, 5)) {
    cornice(city, front, 18, 1.4, 0xa99d86, detail);
  }
  flatRoof(city, south, 18, 3, 0x968a72, 0x4b4845);
  bulkhead(city, -48, 15, 112, 11, 12, 0x968a72);
  const slabTower: Rect = [-12, 92, 58, 160];
  build(slabTower, 48, 'ribbon', 0x7b7e80, 'smooth', ['north', 'east', 'west'], 131, 4);
  flatRoof(city, slabTower, 48, 3, 0x7b7e80, 0x55524c);

  // 西。
  const concrete: Rect = [-190, -74, -104, -12];
  for (const front of build(concrete, 34, 'punched', 0x8d877c, 'smooth', ['east', 'south', 'north'], 149, 4)) {
    belt(city, front, 32.4, 1.6, 0.6, 0x9b958a);
  }
  flatRoof(city, concrete, 34, 3, 0x8d877c, 0x55524c);
  city.push(lump(-150, -122, 31, 42, -56, -30, 0x76736c, ...UPRIGHT, 'up'));
  const loft: Rect = [-182, 6, -102, 80];
  const [loftEast] = build(loft, 10, 'flat', 0x72645b, 'brick', ['east', 'south', 'north'], 163);
  flatRoof(city, loft, 10, 3, 0x72645b, 0x4b4845);
  if (loftEast !== undefined) {
    cornice(city, loftEast, 10, 1.2, 0x8c7d68, detail);
    if (detail === 'high') {
      fireEscape(city, loftEast, -16, floors(loftEast, 2), detail);
    }
  }
  waterTank(city, -118, 7, 63, detail);
  bulkhead(city, -122, 7, 24, 10, 12, 0x72645b);
  coolers(city, [[-112, 42, 9]], 7, detail);
}

export function createCity({ detail }: BuildingOptions, hotelSign: string): Mesh {
  const city: BufferGeometry[] = [];
  streets(city, detail);
  neighbours(city, detail);
  hotel(city, hotelSign, WINDOWS.sash, WINDOWS.shop, detail);
  TOWERS.forEach(({ rect, top, style, paint, sides, step, mast }, index) => {
    const [windows, seed] = [WINDOWS[style], 300 + 40 * index];
    mass(city, { rect, base: STREET, top, paint, sides, windows, corner: 3, head: 4, seed });
    const [x0, z0, x1, z1] = rect;
    const crown = step === undefined ? top : top + step[1];
    if (step !== undefined) {
      const [inset] = step;
      mass(city, { rect: [x0 + inset, z0 + inset, x1 - inset, z1 - inset], base: top, top: crown, paint, sides, windows, corner: 2, head: 3, seed: seed + 7 });
    }
    if (mast !== undefined) {
      antenna(city, (x0 + x1) / 2, crown, (z0 + z1) / 2, mast, 1.6, true, detail);
    }
  });
  horizon(city);
  // 車庫自己的樓下四層，從外面看的樣子。
  mass(city, { rect: [WEST - 1.5, NORTH - 1.5, EAST + 1.5, 0], base: STREET, top: RISE - 5, paint: 0x8f8d87, sides: ['north', 'east', 'west'], windows: WINDOWS.decks, corner: 1.5, head: 3, seed: 501 });
  mass(city, { rect: [WEST - 1.5, 0, EAST + 1.5, SOUTH + 1.5], base: STREET, top: -5, paint: 0x8f8d87, sides: ['south', 'east', 'west'], windows: WINDOWS.decks, corner: 1.5, head: 1, seed: 521 });

  const scale = ftToM(1);
  const moon = directionToSun(degToRad(sunAzimuthDeg('night', 'w3_l06')), degToRad(WEATHER_PRESETS.night.sun.elevationDeg));
  const mesh = new Mesh(
    mergeGeometries(city).scale(scale, scale, scale),
    createCityMaterial(detail, { moon, neon: HOTEL_NEON, deck: [POLES_X[0], POLES_X[2], 24, 0], street: STREET, lamps: LAMPS }),
  );
  mesh.name = 'rooftopCity:inside';
  // 每個像素都要算窗戶，很貴：被車與矮牆擋住的不要算。
  mesh.renderOrder = DRAW_ORDER.backdrop;
  // 自己算光，不吃環境光遮蔽；深度照寫，景深才對。
  mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  return mesh;
}
