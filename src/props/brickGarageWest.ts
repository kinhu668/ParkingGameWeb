// 3-2 磚造車庫的西牆：比東牆樸素。封起來的舊門洞（正對北邊的走道）、老排風扇、雨水管、一排掛鉤、一台腳踏車。單位是英尺。
// 停車格以外的地方車都到得了：6 ft 以下平平的，掛鉤上的東西都在 6 ft 以上。
import { createRng, type Rng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { timber } from './backyardHouses';
import { BLACK_IRON, brickFace, dado, dadoRows, hang, repaired, roundel, SIDES, type Arch } from './brickGarageKit';
import { BACK, CEILING, CUT } from './brickGarageLayout';
import { brickedUp, cornerPipe, marks, stairCrack, upperWall, WEST_WALL } from './brickGarageWalls';
import { bicycle } from './garageThings';
import { glowing } from './interiorKit';
import { bar, block, only, rod, shade } from './partShapes';
import { stain, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

/** 牆上的老排風扇：方形的鐵板、圓口裡四片葉子、中間橫著架馬達的鐵條；後面的百葉漏進一點天光。朝 +Z，中心在 (0, y)。 */
function exhaustFan(parts: AlleyParts, y: number, low: boolean): void {
  const iron = 0x3a3d3c;
  const sides = low ? 12 : 26;
  parts.trim.push(
    only(block(-1.95, 1.95, y - 1.95, y + 1.95, 0, 0.1, iron), 'front', ...SIDES, 'up', 'down'),
    // 圓口：往外凸的一圈鐵邊，裡面是黑的。
    tube(1.66, 1.66, 0.3, 0, 0, 0, shade(iron, 1.25), sides).rotateX(Math.PI / 2).translate(0, y, 0.24),
    pipe(Array.from({ length: sides }, (_, index) => [1.66 * Math.cos((index / sides) * Math.PI * 2), y + 1.66 * Math.sin((index / sides) * Math.PI * 2), 0.38]), 0.05, shade(iron, 1.4), low ? 3 : 5, 'joined'),
    roundel(1.6, 0, y, 0.12, 0x0c0d0d, sides),
  );
  // 百葉的縫。
  parts.inside.push(...[-1.05, -0.63, -0.21, 0.21, 0.63, 1.05].map((dy) => glowing(only(block(-0.95 * Math.sqrt(1.6 ** 2 - dy ** 2), 0.95 * Math.sqrt(1.6 ** 2 - dy ** 2), y + dy - 0.045, y + dy + 0.045, 0.1, 0.14, 0xffffff), 'front'), [0.3, 0.35, 0.39])));
  for (let blade = 0; blade < 4; blade += 1) {
    const angle = 0.4 + (blade * Math.PI) / 2;
    parts.trim.push(only(block(0.16, 1.45, -0.34, 0.34, -0.015, 0.015, 0x4b4f4e), 'front', 'back', 'up', 'down', 'right').rotateX(0.45).rotateZ(angle).translate(0, y, 0.27));
  }
  parts.trim.push(rod([0, y, 0.2], [0, y, 0.62], 0.24, 0.24, 0x2f4238, low ? 7 : 14), bar([-1.66, y - 0.1, 0.44], [1.66, y - 0.1, 0.44], 0.09, iron));
}

/** 一塊釘在牆上的木板與一排鐵鉤，掛著一圈一圈的水管、延長線、拖車繩、搭電的線（有一支是空的）。朝 +Z，板子在 y。 */
function hooks(parts: AlleyParts, y: number, rng: Rng): void {
  parts.wood.push(timber([-2.7, 2.7], [y, y + 0.42], [0, 0.09], 0x6d5a45, rng, 'front', 'up', 'down', 'left', 'right'));
  const steps = 16;
  for (const [index, [color, wide, tall]] of ([[0x3f6b46, 0.44, 0.7], [0xc4641c, 0.32, 0.56], [0x2c2d2e, 0.3, 0.8], [0, 0, 0], [0x9c2a20, 0.34, 0.62]] as const).entries()) {
    const x = -2.2 + index * 1.1;
    parts.trim.push(pipe([[x, y + 0.24, 0.09], [x, y + 0.2, 0.36], [x, y + 0.3, 0.44]], 0.028, BLACK_IRON, 6));
    // 每一圈從鉤子上垂下來：大小、前後都差一點。
    for (let ring = 0; wide > 0 && ring < 2; ring += 1) {
      const [a, b] = [wide - 0.05 * ring, tall - 0.09 * ring];
      const loop = Array.from({ length: steps }, (_, step): [number, number, number] => {
        const angle = (step / steps) * Math.PI * 2;
        return [x + 0.03 * ring + a * Math.sin(angle) * (0.8 + 0.2 * Math.cos(angle + Math.PI)), y + 0.24 - b + b * Math.cos(angle), 0.24 + 0.07 * ring];
      });
      parts.matte.push(pipe(loop, 0.042, shade(color, 1 - 0.1 * ring), 4, 'joined'));
    }
  }
}

export function westWall(room: AlleyParts, roof: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x3202);
  const door: Arch = { x0: -40.4, x1: -33.6, spring: 7.1, crown: 8.05 };
  const { look, cuts } = repaired([[18, 6.9, 3.6], [-20, 6.2, 3], [36, 6.9, 2.8], [-56, 6.2, 3.6]], dado, options.detail);
  const { hole } = brickedUp(room, WEST_WALL, door, options, look, rng);
  room.brick.push(brickFace(WEST_WALL, [BACK, 50], [0, CUT], look, options.detail, { cuts: [cuts[0], [...cuts[1], ...dadoRows(options.detail)]], holes: [hole] }));
  marks(room, WEST_WALL, [[-45.5, 1.7, 4.6, 0.5, 0x33563f], [-30, 1.9, 4.4, 0.4, 0x26221f], [-14.5, 2, 3, 0.4, 0x8c1f1a], [13, 1.7, 3.6, 0.4, 0x26221f], [22, 2.1, 3, 0.36, 0x8a8f94], [47, 1.6, 3, 0.4, 0x26221f]], options, rng);
  room.matte.push(stairCrack(WEST_WALL, 27, 4.2, 23, -1, rng));
  upperWall(roof, WEST_WALL, 50, [[-18, 12.5, 4], [18, 13.2, 3.6]], options);
  hang(roof, WEST_WALL, -37, (side) => exhaustFan(side, 12.6, low));
  // 雨水管：西北角，與兩格中間（讓開樑頭的托架）；前面都有柱子或停著的車。
  for (const z of [BACK + 0.5, 10.3]) {
    hang(room, WEST_WALL, z, (side) => cornerPipe(side, 0, CUT, low));
    hang(roof, WEST_WALL, z, (side) => cornerPipe(side, CUT, CEILING, low));
  }
  if (!low) {
    hang(room, WEST_WALL, 47.2, (side) => hooks(side, 7.8, rng));
    // 停了好幾年的腳踏車，靠在兩格中間的牆上。
    hang(room, WEST_WALL, -10, (side) => bicycle(side, 0, 1.16, 0.36, 0x2f5a78, 'low'));
    hang(room, WEST_WALL, -37, (side) => side.stains.push(stain(0, 3.2, 8.95, 9, 3.4, 0.004, 95)));
  }
}
