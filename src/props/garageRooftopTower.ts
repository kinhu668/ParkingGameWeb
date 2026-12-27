// 3-4 的樓梯與電梯間：頂樓最亮的地方，就在空車位旁邊。漆過的水泥牆，轉角一道深紫的色帶與樓層的數字；
// 鋁框玻璃的後面是亮著燈的樓梯間（garageRooftopStairs.ts），門往裡退 3 ft。
// 這裡的 y = 0 是甲板；車開得到牆邊：6 ft 以下不能凸出牆面 0.05 ft 以上。
import { DoubleSide, Shape, ShapeGeometry, type BufferGeometry, type Material } from 'three';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { grime, runs, SIDES } from './cityGarageKit';
import { NORTH, onWall, RISE, TOWER_TOP, VIOLET } from './garageRooftopKit';
import { stairHall } from './garageRooftopStairs';
import { CABINET_HOLE, hoseCabinet } from './garageRooftopThings';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, shade } from './partShapes';
import { lettering } from './signLetters';
import { ALUMINIUM, DARK_STEEL, downspout, electricalBox, glassDoor, glazing, panel, roofVent, wall, type BuildingOptions, type Opening, type Parts } from './storefrontKit';

interface TowerSigns {
  readonly level: string;
  readonly stairs: string;
  readonly elevator: string;
}

const CREAM = 0xbfb8a6;
const LINE = 0xe6e0cf;
const TOP = TOWER_TOP - RISE;
/** 屋簷的鐵皮從多高開始。 */
const EAVE = TOP - 0.5;
/** 門口往裡退的那一塊：左右、裡面的牆、天花板；玻璃門的門洞。 */
const NOOK = { x0: 8, x1: 15, z: -39, soffit: 8.2 } as const;
const DOOR = { x0: 8.8, x1: 14.2, high: 7.4 } as const;
/** 西牆的窗對著空車位，南牆的窗對著走道。 */
const WEST_WINDOW: Opening = [-50, -40, 3, 11.4];
const SOUTH_WINDOW: Opening = [16, 21, 2, 11.4];
/** 西牆上的兩盞壁燈：照亮樓層的數字與空車位；燈在牆外多遠、多高。 */
const PACKS_Z = [-37.7, -51.9] as const;
const PACK = { out: 0.45, y: 11.5 } as const;

const WARM = 0xffcf8c;
export const TOWER_LIGHTS: readonly LightPanel[] = [
  // 門口的崁燈、玻璃門、朝車位與朝走道的窗、西牆的壁燈。
  { at: [11.5, RISE + NOOK.soffit - 0.1, -37.5], facing: 'down', size: [4, 1], color: WARM, strength: 2 },
  { at: [11.5, RISE + 3.8, NOOK.z + 0.2], facing: 180, size: [5.4, 7.4], color: WARM, strength: 2 },
  { at: [4.6, RISE + 7.2, -45], facing: 270, size: [10, 8.4], color: WARM, strength: 2.6 },
  { at: [18.5, RISE + 6.7, -35.8], facing: 180, size: [5, 9.4], color: WARM, strength: 1.8 },
  // 壁燈的光就從燈片的位置往下：移到牆外 1 ft，3 ft 一格的畫質（low、medium）牆上會過曝，2 ft 一格的（high）還是照不到。
  ...PACKS_Z.map((z): LightPanel => ({ at: [4.75 - PACK.out, RISE + PACK.y - 0.05, z], facing: 'down', size: [0.4, 1], color: 0xffd9a0, strength: 2.4 })),
];

/**
 * 漆過的水泥牆：砂粒很淺，壁燈貼著牆往下照也不會變成一片雜點。粗糙度 2 是要蓋過貼圖裡比較滑的斑塊，整面都全霧面：
 * 場地光（render/siteLight.ts）在離地 1 ft 內、法線幾乎水平的牆上，反射會在「地面的光」與「格子的光」之間逐像素跳，有一點光澤就是一片雜點。
 */
export const createTowerPaint = (): Material =>
  createScenerySurface('pavement', { color: 0xffffff, roughness: 2, normalScale: 0.04, overlays: { dirt: 0.4, streaks: 0.45, oil: 0, tireMarks: 0 }, parameters: { vertexColors: true, shadowSide: DoubleSide } });

/** 牆腳的灰、紫色的寬帶、白線、紫色的細線：從甲板往上。 */
const BANDS = [[0, 0.35, 0x5f5b55], [0.35, 1.45, VIOLET], [1.45, 1.62, LINE], [1.62, 1.8, VIOLET]] as const;

/** x0 到 x1 的一面牆，下面是色帶，上面是奶油色；窗開在 openings。 */
function painted(parts: Parts, x0: number, x1: number, openings: readonly Opening[] = [], top = EAVE): void {
  parts.stucco.push(...BANDS.map(([low, high, color]) => panel(x0, x1, low, high, 0, color)), wall([x0, x1, 1.8, top], 0, CREAM, openings, 0.6));
}

/** 牆上 3 ft 高的 5，中心在 x、底在 y。招牌的字母（signLetters.ts）半圈只有十段，這麼大看得出折角，所以自己畫。 */
function bigFive(x: number, y: number, height: number): BufferGeometry {
  const [centerX, centerY, turn] = [0.28, 0.325, Math.PI / 180];
  const outline = new Shape()
    .moveTo(0.55, 1)
    .lineTo(0.08, 1)
    .lineTo(0.04, 0.44)
    .absarc(centerX, centerY, 0.145, 140 * turn, -150 * turn, true)
    .absarc(centerX, centerY, 0.325, 205 * turn, 98 * turn, false)
    .lineTo(0.25, 0.82)
    .lineTo(0.55, 0.82);
  return tinted(new ShapeGeometry(outline, 24).translate(-0.295, 0, 0).scale(height, height, 1).translate(x, y, 0.03), LINE);
}

/** 朝西：色帶到了轉角往上轉，變成一整條紫色，上面是樓層的數字。 */
function westWall(parts: Parts, level: string, options: BuildingOptions): void {
  const { detail, lampsLit } = options;
  const [word = ''] = level.split(' ');
  const [violet, line, thin] = [-39.4, -39.57, -39.75];
  onWall(parts, 'west', 4.75, 0, (west) => {
    const [base, wide, white, narrow] = BANDS;
    west.stucco.push(
      panel(NORTH, -36, base[0], base[1], 0, base[2]),
      panel(NORTH, -36, wide[0], wide[1], 0, wide[2]),
      panel(violet, -36, wide[1], EAVE, 0, VIOLET),
      panel(NORTH, violet, white[0], white[1], 0, LINE),
      panel(line, violet, white[1], EAVE, 0, LINE),
      panel(NORTH, line, narrow[0], narrow[1], 0, VIOLET),
      panel(thin, line, narrow[1], EAVE, 0, VIOLET),
      wall([NORTH, thin, narrow[1], EAVE], 0, CREAM, [WEST_WINDOW], 0.6),
    );
    west.matte.push(
      bigFive(-37.7, 5.7, 3.3),
      lettering(word, { x: -37.7, y: 9.5, z: 0.03, height: 0.7, depth: 0, color: LINE }, 'high'),
    );
    const [left, right, low, high] = WEST_WINDOW;
    glazing(west, -0.3, [left + 0.1, left + 3.4, right - 3.4, right - 0.1], [low + 0.1, 8.5, high - 0.1], ALUMINIUM);
    for (const z of PACKS_Z) {
      wallPack(west, z, lampsLit);
    }
    west.stains.push(runs([NORTH + 0.3, violet - 0.4], EAVE, detail === 'low' ? 5 : 11, 4.5, 0.03, 411), runs([left, right], low, detail === 'low' ? 4 : 8, 1.6, 0.03, 412), grime([NORTH, -36], 0, 0.9, 0.03, 0.45));
  });
}

/** 壁燈：掛在牆上的小鐵盒，燈片朝下。 */
function wallPack(parts: Parts, x: number, lampsLit: boolean): void {
  const { out, y } = PACK;
  parts.trim.push(
    only(block(x - 0.6, x + 0.6, y, y + 0.55, 0, out + 0.3, DARK_STEEL), 'front', 'left', 'right', 'up', 'down'),
    // 電管沿著牆往上，穿進屋簷。
    only(block(x - 0.05, x + 0.05, y + 0.55, EAVE, 0, 0.1, 0x8b8c88), 'front', 'left', 'right'),
  );
  // 燈片凸出來 1.7 in，亮度是光暈門檻的三倍：遠遠看過去只有兩三個像素高，太薄、太暗的話光暈會一閃一閃。
  parts.inside.push(glowing(only(block(x - 0.5, x + 0.5, y - 0.14, y, out - 0.2, out + 0.2, 0), 'down', 'front', 'left', 'right'), lampsLit ? [6.6, 5.5, 3.7] : [0.5, 0.5, 0.48]));
}

/** 朝南：門左邊的牆是紫色的，嵌著消防箱；右邊開著窗；門口上面是燈箱。 */
function southWall(parts: Parts, { stairs, elevator }: TowerSigns, options: BuildingOptions): void {
  const { detail, lampsLit } = options;
  onWall(parts, 'south', -36, 0, (south) => {
    const [base] = BANDS;
    south.stucco.push(panel(4.75, NOOK.x0, base[0], base[1], 0, base[2]), wall([4.75, NOOK.x0, base[1], EAVE], 0, VIOLET, [CABINET_HOLE], 0.1), panel(NOOK.x0, NOOK.x1, NOOK.soffit, EAVE, 0, CREAM));
    hoseCabinet(south, detail === 'low');
    painted(south, NOOK.x1, 23, [SOUTH_WINDOW]);
    const [left, right, low, high] = SOUTH_WINDOW;
    glazing(south, -0.3, [left + 0.1, (left + right) / 2, right - 0.1], [low + 0.1, 8.5, high - 0.1], ALUMINIUM);
    // 燈箱：深紫的底、白字，兩行。
    const [x0, x1, y0, y1, deep] = [9.1, 13.9, 8.95, 10.95, 0.42];
    const on = lampsLit ? 1 : 0.25;
    south.trim.push(only(block(x0, x1, y0, y1, 0, deep, DARK_STEEL), ...SIDES));
    south.inside.push(
      glowing(panel(x0 + 0.08, x1 - 0.08, y0 + 0.08, y1 - 0.08, deep + 0.02, 0), [0.06 * on, 0.036 * on, 0.2 * on]),
      ...[stairs, elevator].map((text, row) => glowing(lettering(text, { x: (x0 + x1) / 2, y: y1 - 0.88 - 0.9 * row, z: deep + 0.05, height: 0.6, depth: 0, color: 0xffffff }, detail), [1.9 * on, 1.85 * on, 1.75 * on])),
    );
    south.stains.push(runs([NOOK.x1 + 0.2, 22.8], EAVE, detail === 'low' ? 3 : 7, 3.6, 0.03, 421), runs([NOOK.x0, NOOK.x1], EAVE, detail === 'low' ? 2 : 5, 1.5, 0.03, 422), grime([NOOK.x1, 23], 0, 0.9, 0.03, 0.45));
  });
}

/** 門口：兩側的牆、後面的牆與玻璃雙門、天花板的崁燈。 */
function doorway(parts: Parts, { lampsLit }: BuildingOptions): void {
  const { x0, x1, z, soffit } = NOOK;
  onWall(parts, 'east', x0, 0, (side) => {
    painted(side, 36, -z, [], soffit);
  });
  onWall(parts, 'west', x1, 0, (side) => {
    painted(side, z, -36, [], soffit);
  });
  onWall(parts, 'south', z, 0, (back) => {
    back.stucco.push(wall([x0, x1, 0, soffit], 0, CREAM, [[DOOR.x0, DOOR.x1, 0, DOOR.high]], 0.6));
    const middle = (DOOR.x0 + DOOR.x1) / 2;
    const frame = (a: number, b: number, low: number, high: number): BufferGeometry => only(block(a, b, low, high, -0.55, -0.02, shade(ALUMINIUM, 0.8)), 'front', 'left', 'right', 'down');
    back.trim.push(frame(DOOR.x0, DOOR.x0 + 0.14, 0, DOOR.high), frame(DOOR.x1 - 0.14, DOOR.x1, 0, DOOR.high), frame(DOOR.x0, DOOR.x1, DOOR.high - 0.14, DOOR.high));
    for (const side of [-1, 1]) {
      const [near, far] = [middle + side * 0.02, middle + side * 2.55];
      glassDoor(back, Math.min(near, far), Math.max(near, far), DOOR.high - 0.16, -0.32, ALUMINIUM, near + side * 0.13);
    }
    back.steel.push(only(block(DOOR.x0, DOOR.x1, 0, 0.03, -0.5, 0, 0x9c9a92), 'up', 'front'));
  });
  parts.stucco.push(only(block(x0, x1, soffit, soffit + 0.1, z, -36, CREAM), 'down'));
  parts.trim.push(only(block(9.35, 13.65, soffit - 0.06, soffit, -38.15, -36.85, 0xb9b7ae), ...SIDES, 'back'));
  parts.inside.push(glowing(only(block(9.5, 13.5, soffit - 0.18, soffit - 0.06, -38, -37, 0), 'down', 'front', 'back', 'left', 'right'), lampsLit ? [6.4, 5.4, 3.7] : [0.5, 0.5, 0.48]));
}

/** 東牆外面沒有車開得到的地方：落水管、電箱。北牆是大樓的邊。 */
function backSides(parts: Parts, { detail }: BuildingOptions): void {
  onWall(parts, 'east', 23, 0, (east) => {
    painted(east, 36, -NORTH);
    downspout(east, 40.5, 0, EAVE, 0x7a7468, detail);
    electricalBox(east, 46, 3.4, 0, EAVE);
    east.stains.push(grime([36, -NORTH], 0, 0.9, 0.03, 0.5));
  });
  onWall(parts, 'north', NORTH, 0, (north) => {
    north.stucco.push(panel(-23, -4.75, 0, EAVE, 0, CREAM));
  });
}

/** 屋頂：一圈鐵皮的屋簷、防水層，檢修口的掀蓋與兩支通風管。 */
function roof(parts: Parts, { detail }: BuildingOptions): void {
  const [x0, x1, z0, z1, out] = [4.75, 23, NORTH, -36, 0.16];
  const fascia = 0x3b3d40;
  const [low, high, deep] = [EAVE, TOP + 0.1, 0.55];
  parts.metal.push(
    only(block(x0 - out, x1 + out, low, high, z0 - out, z1 + out, fascia), 'front', 'back', 'left', 'right', 'down'),
    ...([[x0 - out, x1 + out, z0 - out, z0 + 0.5, 'front'], [x0 - out, x1 + out, z1 - 0.5, z1 + out, 'back'], [x0 - out, x0 + 0.5, z0 + 0.5, z1 - 0.5, 'right'], [x1 - 0.5, x1 + out, z0 + 0.5, z1 - 0.5, 'left']] as const).map(([a, b, c, d, inner]) =>
      only(block(a, b, high - deep, high, c, d, shade(fascia, 1.25)), 'up', inner),
    ),
  );
  const deck = high - deep;
  parts.matte.push(only(block(x0 + 0.5, x1 - 0.5, deck - 0.1, deck, z0 + 0.5, z1 - 0.5, 0x4d4a46), 'up'));
  parts.trim.push(only(block(10.1, 12.7, deck, deck + 0.8, -53.2, -51, 0x8f9190), 'front', 'back', 'left', 'right', 'up'));
  roofVent(parts, 19, deck, -47, 0.55, detail);
  roofVent(parts, 7.5, deck, -41, 0.35, detail);
}

export function stairTower(parts: Parts, signs: TowerSigns, options: BuildingOptions): void {
  westWall(parts, signs.level, options);
  southWall(parts, signs, options);
  doorway(parts, options);
  backSides(parts, options);
  roof(parts, options);
  stairHall(parts, options);
}
