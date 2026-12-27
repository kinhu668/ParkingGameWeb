// 4-1 超市的外殼：一捲一捲順著弧鋪的屋面、白色的封板、挑出去的屋簷底下的木板、檁條與膠合木拱、屋頂上的機器，
// 以及只有空拍才看得到的側牆與後面平屋頂的進貨區。尺寸與弧形的形狀在 otterbyMarketKit.ts。
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { createAlleyParts, EAST, WEST, type AlleyParts } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { arcBand, arcSheet, arcWall, arcY, COLORS, DEPTH, EAVE, eaveCap, eaveCut, GLASS_Z, MULLIONS, purlin, ROOF, seep, type Span } from './otterbyMarketKit';
import { block, mixed, only, shade } from './partShapes';
import { addParts, airConditioner, downspout, electricalBox, gooseneck, louver, panel, roofVent, shell, skylight, type BuildingOptions } from './storefrontKit';

const COATING = 0xc9c5b8;
const GALVANIZED = 0xa7aba8;
/** 側牆的外面，與後面進貨區的範圍。 */
const WALL_X = 59.9;
const SERVICE = { x0: -38, x1: 44, back: -104.4, top: 13.2, deck: 11.9 } as const;
/** 側面與背面是柏油，比店前走道低半呎：那裡的東西都站在柏油上。 */
const YARD_Y = -0.5;

/** 側牆與背面的東西：朝 +Z 做好（牆面 z = 0、地面 y = 0），轉過去、搬到定位。 */
function behind(parts: AlleyParts, turn: number, x: number, z: number, build: (side: AlleyParts) => void): void {
  const side = createAlleyParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, YARD_Y, z));
}

/** 屋面：一捲 3 ft 多，順著弧從這邊的屋簷鋪到那邊；雨水把灰塵帶到低的地方，每一捲髒得不一樣。 */
function roofing(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const [rolls, steps] = detail === 'low' ? [8, 20] : [22, 32];
  const wide = (ROOF.front - 0.3 - ROOF.back) / rolls;
  for (let roll = 0; roll < rolls; roll += 1) {
    const z = ROOF.back + roll * wide;
    const [tone, phase] = [0.91 + 0.13 * rng(), 40 * rng()];
    const grime = (x: number): number => Math.min(1, Math.max(0, Math.abs(x) - 30) / 28) ** 1.6 * (0.2 + 0.08 * Math.sin(phase + x * 0.4));
    parts.gravel.push(tinge(arcSheet([-EAVE, EAVE], [z, z + wide], 0, 'up', steps, COATING), (x) => tone * (1 - grime(x))));
  }
}

/** 屋簷正面：鐵皮收邊、封板、往裡縮的滴水板；雨水從接縫滲出來，底下幾條水痕。 */
function fascia(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const steps = detail === 'low' ? 26 : 56;
  const [lip, face, drip] = [ROOF.front, ROOF.front - 0.08, ROOF.front - 0.2];
  const { white } = COLORS;
  parts.trim.push(
    arcBand(eaveCut(-0.16), [-0.16, 0.18], lip, steps, shade(white, 0.86)),
    arcSheet(eaveCut(-0.16), [lip - 0.5, lip], -0.16, 'up', steps, shade(white, 0.92)),
    arcSheet(eaveCut(0.18), [face, lip], 0.18, 'down', steps, shade(white, 0.7)),
    arcBand(eaveCut(0.18), [0.18, detail === 'low' ? 2 : 1.6], face, steps, white),
    arcSheet(eaveCut(2), [drip - 0.2, detail === 'low' ? face : drip], 2, 'down', steps, white),
  );
  if (detail === 'high') {
    parts.trim.push(arcSheet(eaveCut(1.6), [face - 0.3, face], 1.6, 'down', steps, white), arcBand(eaveCut(1.6), [1.6, 2], drip, steps, shade(white, 0.9)));
  }
  for (let x = -50; x <= 50; x += 10) {
    parts.trim.push(arcBand([x - 0.025, x + 0.025], [0.2, 1.6], face + 0.02, 1, shade(white, 0.45)));
    for (let drip = 0; drip < (detail === 'low' ? 1 : 3); drip += 1) {
      const at = x + 1.1 * (rng() - 0.5);
      parts.stains.push(seep(at, arcY(at, 0.2), 1.35, face - 0.005, Math.round(at * 97) + 9000));
    }
  }
  // 兩端：封板的斷面，與往後一直到牆的封簷板（蓋住木板的斷面，天溝掛在它外面）。
  const under = arcY(EAVE, 0) - 0.05;
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * (WALL_X - 0.1), side * (EAVE - 0.1)];
    parts.trim.push(
      eaveCap(side, [-0.16, 2], [lip - 0.6, lip], shade(white, 0.92)),
      only(block(Math.min(inner, outer), Math.max(inner, outer), under - 1, under, -1.6, lip - 0.4, shade(white, 0.9)), 'front', 'left', 'right', 'down'),
    );
  }
}

/** 屋簷底下：板子一片一片順著弧釘，每 10 幾 ft 接一次；檁條從拱上挑出來。 */
function overhang(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [back, front, reach] = [GLASS_Z - 0.2, ROOF.front - 0.45, WALL_X];
  const boards = low ? 6 : 19;
  const wide = (front - back) / boards;
  const { wood } = COLORS;
  // 板縫後面是暗的。
  parts.matte.push(arcSheet([-reach, reach], [back, front], DEPTH.plank - 0.05, 'down', low ? 20 : 32, 0x24170c));
  for (let board = 0; board < boards; board += 1) {
    const z = back + board * wide;
    for (let from = -reach; from < reach - 0.1; ) {
      const next = low ? reach : from + 12 + 16 * rng();
      const to = reach - next < 5 ? reach : next;
      const tone = 0.86 + 0.26 * rng();
      parts.wood.push(
        grain(arcSheet([from, to], [z, z + wide - 0.035], DEPTH.plank, 'down', Math.ceil((to - from) / (low ? 3.4 : 2.6)), shade(wood, tone)), 0, rng),
      );
      from = to;
    }
  }
  parts.matte.push(...MULLIONS.map((x) => purlin(x, [DEPTH.plank, DEPTH.purlin], 0.45, [back, front], shade(0xd08a4a, 0.68 + 0.12 * rng()))));
}

/** 玻璃外面那一道膠合木拱：薄板一層一層疊起來，每一層又是幾段接成的，深淺都不同；檁條之間用板子封起來。 */
function frontArch(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const reach = 55;
  const [back, front] = [GLASS_Z - 0.35, GLASS_Z + 0.55];
  const layers = low ? 3 : 9;
  const thick = (DEPTH.arch - DEPTH.purlin) / layers;
  const { timber } = COLORS;
  const steps = low ? 26 : 40;
  parts.matte.push(
    arcBand([-reach, reach], [DEPTH.plank, DEPTH.purlin], GLASS_Z, steps, shade(timber, 0.5)),
    arcSheet([-reach, reach], [GLASS_Z, front], DEPTH.purlin, 'up', steps, shade(timber, 0.7)),
    arcSheet([-reach, reach], [back, front], DEPTH.arch, 'down', steps, shade(COLORS.wood, 0.9)),
  );
  for (let layer = 0; layer < layers; layer += 1) {
    const top = DEPTH.purlin + layer * thick;
    for (let from = -reach; from < reach - 0.1; ) {
      const next = low ? reach : from + 10 + 14 * rng();
      const to = reach - next < 6 ? reach : next;
      const color = shade(mixed(timber, 0xd68e4c, rng()), 0.78 + 0.26 * rng());
      // 每一層底下留一道暗的膠縫。
      parts.matte.push(arcBand([from, to], [top, top + thick - (low ? 0 : 0.03)], front, Math.ceil((to - from) / (low ? 4.2 : 3)), color));
      from = to;
    }
  }
  parts.matte.push(arcBand([-reach, reach], [DEPTH.purlin, DEPTH.arch], front - 0.03, steps, shade(timber, 0.34)));
}

/** 兩側的牆：漆過的水泥磚、每一道拱底下一根壁柱、屋簷的天溝與落水管；後面是一直到弧頂的山牆。 */
function sideWalls(parts: AlleyParts, detail: VehicleDetail): void {
  const { block: masonry, white } = COLORS;
  const top = arcY(WALL_X, DEPTH.plank) + 0.1;
  const high = top - YARD_Y;
  parts.stucco.push(
    only(block(-WALL_X, WALL_X, YARD_Y, top, ROOF.back, -1.4, masonry), 'left', 'right'),
    arcWall([-WALL_X, WALL_X], YARD_Y, 0.3, 0, detail === 'low' ? 24 : 40, shade(masonry, 0.94)).rotateY(Math.PI).translate(0, 0, ROOF.back + 0.3),
  );
  parts.trim.push(arcBand([-EAVE, EAVE], [-0.16, 0.6], 0, detail === 'low' ? 24 : 40, shade(white, 0.86)).rotateY(Math.PI).translate(0, 0, ROOF.back));
  for (const [side, turn] of [[-1, WEST], [1, EAST]] as const) {
    behind(parts, turn, side * WALL_X, 0, (wall) => {
      for (const z of [18.8, 34.8, 50.8, 66.8, 82.8]) {
        wall.stucco.push(only(block(side * z - 0.8, side * z + 0.8, 0, high - 0.2, 0, 0.45, shade(masonry, 0.97)), 'front', 'left', 'right', 'up'));
      }
      for (const y of detail === 'low' ? [] : [2.6, 5.2, 7.8, 10.4]) {
        const [from, to] = side > 0 ? [6.4, 86] : [-86, -6.4];
        wall.stucco.push(panel(from, to, y, y + 0.04, 0.02, shade(masonry, 0.72)));
      }
      const [gutterFrom, gutterTo] = side > 0 ? [-5, 86] : [-86, 5];
      wall.metal.push(
        only(block(gutterFrom, gutterTo, high - 0.35, high + 0.2, 0.3, 1.1, shade(white, 0.88)), 'front', 'left', 'right', 'down'),
        only(block(gutterFrom, gutterTo, high - 0.3, high + 0.1, 0.3, 1.05, 0x5d5a52), 'up'),
      );
      for (const z of detail === 'low' ? [26.8] : [26.8, 58.8, 84.6]) {
        downspout(wall, side * z, 0, high - 0.2, shade(masonry, 0.92), detail);
      }
    });
  }
}

/** 貼著牆的鐵梯，朝 +Z。 */
function ladder(parts: AlleyParts, x: number, y0: number, y1: number, detail: VehicleDetail): void {
  for (const side of [x - 0.75, x + 0.75]) {
    parts.rust.push(only(block(side - 0.06, side + 0.06, y0, y1 + 3.2, 0.7, 0.86, GALVANIZED), 'front', 'left', 'right', 'up'));
    for (const y of detail === 'low' ? [] : [y0 + 1.5, (y0 + y1) / 2, y1 - 0.8]) {
      parts.rust.push(only(block(side - 0.05, side + 0.05, y, y + 0.12, 0, 0.7, GALVANIZED), 'left', 'right', 'up', 'down'));
    }
  }
  for (let y = y0 + 0.6; y < y1 + 0.4; y += detail === 'low' ? 2 : 1) {
    parts.rust.push(only(block(x - 0.7, x + 0.7, y, y + 0.09, 0.73, 0.83, GALVANIZED), 'front', 'up', 'down'));
  }
}

/** 後面的進貨區：平屋頂的一棟，捲門、鐵門與門燈、電表、百葉；兩道梯子一路爬到弧形屋頂上。 */
function serviceWing(parts: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const { block: masonry, white } = COLORS;
  const { x0, x1, back, top, deck } = SERVICE;
  shell(parts, parts.stucco, { x0, x1, back, front: ROOF.back, base: YARD_Y, top, deck, color: shade(masonry, 0.9), cap: { height: 0.35, out: 0, color: shade(white, 0.85) } });
  airConditioner(parts, 24, deck, -95, 8, detail);
  const high = top - YARD_Y;
  behind(parts, Math.PI, 0, back, (wall) => {
    // 捲門：一片一片橫的門片、門框、上面的捲箱與兩旁的護柱。
    const [left, right, head] = [-22, -12, 10];
    const slats = detail === 'low' ? 5 : 20;
    for (let slat = 0; slat < slats; slat += 1) {
      wall.metal.push(panel(left, right, (slat * head) / slats, ((slat + 1) * head) / slats, 0.03, shade(0x9a9d98, slat % 2 === 0 ? 1 : 0.86)));
    }
    wall.metal.push(
      only(block(left - 0.35, left, 0, head, 0, 0.2, 0x6d6f6b), 'front', 'left', 'right'),
      only(block(right, right + 0.35, 0, head, 0, 0.2, 0x6d6f6b), 'front', 'left', 'right'),
      only(block(left - 0.5, right + 0.5, head, head + 1.3, 0, 1.2, 0x7d807b), 'front', 'left', 'right', 'up', 'down'),
      ...[left - 1.2, right + 1.2].map((x) => only(block(x - 0.25, x + 0.25, 0, 3.6, 0.6, 1.1, 0xc99a24), 'front', 'left', 'right', 'up')),
    );
    // 員工的門。
    wall.metal.push(
      only(block(3.9, 7.5, 0, 7.4, 0, 0.12, 0x55524a), 'front', 'left', 'right', 'up'),
      panel(4.15, 7.25, 0.05, 7.15, 0.15, 0x6f7d7c),
      only(block(6.75, 6.95, 3.3, 3.7, 0.15, 0.32, 0xb8bab6), 'front', 'left', 'right', 'up'),
    );
    gooseneck(wall, 5.7, 8.6, 0.1, lampsLit, detail);
    electricalBox(wall, 14, 3.2, 0, 11.4, 'elbow');
    ladder(wall, 21, 1.4, high, detail);
    if (detail === 'high') {
      electricalBox(wall, 16.2, 3.2, 0, 11.4, 'elbow');
      louver(wall, 26, 8, 0, 3.4, 2, 0x8f8d84, detail);
      downspout(wall, -36, 0, high - 0.9, shade(masonry, 0.84), detail);
      downspout(wall, 34, 0, high - 0.9, shade(masonry, 0.84), detail);
    }
  });
  behind(parts, Math.PI, 0, ROOF.back, (wall) => ladder(wall, 27, deck - YARD_Y + 0.2, arcY(27, 0) - YARD_Y, detail));
}

/** 屋頂上的機器：墊平的架子、冷氣與插進屋頂的風管、天窗、通風管、從後面拉過來的瓦斯管。 */
function rooftop(parts: AlleyParts, detail: VehicleDetail): void {
  const gasX = -14;
  const pipeOn = ([from, to]: Span, z: number): void => {
    parts.metal.push(arcBand([from, to], [-0.42, -0.24], z, 5, 0xb39a4c), arcSheet([from, to], [z - 0.18, z], -0.42, 'up', 5, 0xb39a4c));
  };
  parts.metal.push(only(block(gasX - 0.09, gasX + 0.09, arcY(gasX, 0) + 0.24, arcY(gasX, 0) + 0.42, ROOF.back, -39.5, 0xb39a4c), 'left', 'right', 'up'));
  for (const [x, z, length] of [[-24, -40, 9], [20, -60, 9], [4, -78, 8]] as const) {
    const half = length / 2 + 0.4;
    // 機器要擺平：高的那一邊貼著屋頂，低的那一邊墊高。
    const y = arcY(Math.max(0, Math.abs(x) - half), 0) - 0.05;
    const duct = x + length / 2 + 1.1;
    parts.stone.push(only(block(x - half, x + half, y - 2.6, y, z - 2.5, z + 2.5, 0x9d9a90), 'front', 'back', 'left', 'right', 'up'));
    airConditioner(parts, x, y, z, length, detail);
    parts.rust.push(
      only(block(duct - 1.1, duct + 1.1, y + 1.2, y + 3.4, z - 1.3, z + 1.3, GALVANIZED), 'front', 'back', 'left', 'right', 'up'),
      only(block(duct - 0.8, duct + 0.8, y - 3.2, y + 1.2, z - 1.1, z + 1.1, shade(GALVANIZED, 0.9)), 'front', 'back', 'left', 'right'),
    );
    pipeOn(x < gasX ? [x + 1, gasX] : [gasX, x - 1], z - 2.8);
  }
  for (const [x, z] of [[-13, -22], [12, -35], [-12, -64]] as const) {
    skylight(parts, x, arcY(Math.abs(x) + 2.4, 0), z);
  }
  for (const [x, z, radius] of [[-41, -24, 0.4], [-33, -70, 0.3], [35, -28, 0.5], [44, -74, 0.35], [30, -82, 0.7]] as const) {
    roofVent(parts, x, arcY(x, 0) - 0.2, z, radius, detail);
  }
}

/** 超市的外殼：屋頂、屋簷、側牆與後面的進貨區。 */
export function marketShell(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  roofing(parts, detail, rng);
  fascia(parts, detail, rng);
  overhang(parts, detail, rng);
  frontArch(parts, detail, rng);
  sideWalls(parts, detail);
  serviceWing(parts, options);
  rooftop(parts, detail);
}
