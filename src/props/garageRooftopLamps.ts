// 3-4 頂樓的燈。燈柱站在兩個半層中間的牆上，一根兩盞往南北照；牆只有 0.7 ft 厚，所以南邊多一個從牆上長出來的水泥座；
// 北半層的甲板離牆頂只有 3 ft 6 in，北面一點都不能凸出來。連著兩個半層的坡道，牆上另外有一排嵌燈。
import { Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { SIDES } from './cityGarageKit';
import { BETWEEN, HIGH, onWall, rampY } from './garageRooftopKit';
import { glowing } from './interiorKit';
import { bar, block, cylinder, only, polygons, shade } from './partShapes';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

export const POLES_X = [-44, -9, 26] as const;
/** 燈片多高、燈頭離牆多遠；柱子的中心。 */
const LAMP_Y = 25.6;
const LAMP_Z = 4;
const POLE_Z = 0.4;
const PEDESTAL = { half: 0.85, north: -0.35, south: 1.15, top: 10.3 } as const;

export const POLE_LIGHTS: readonly LightPanel[] = POLES_X.flatMap((x) =>
  // 燈頭往下照，另外往外打得遠一點，才照得到最外面那排車。
  [-1, 1].flatMap((side): LightPanel[] => [
    { at: [x, LAMP_Y, side * LAMP_Z], facing: 'down', size: [1.8, 1], color: 0xffe0b4, strength: 7 },
    { at: [x, LAMP_Y, side * (LAMP_Z + 0.6)], facing: side < 0 ? 0 : 180, size: [1.8, 0.4], color: 0xffe0b4, strength: 5, focus: 2, lowBeam: true },
  ]),
);

/** 坡道西邊那道牆上的嵌燈，一片模板的中間一盞，離路面 1 ft 6 in：對面那道牆背著燈柱，靠它們才看得見。 */
const RAMP_LAMPS = BETWEEN.flatMap(([x]) => [-12, -4, 4, 12].map((z) => [x, rampY(z) + 1.5, z] as const));
export const RAMP_LIGHTS: readonly LightPanel[] = RAMP_LAMPS.map(([x, y, z]) => ({ at: [x + 0.04, y, z], facing: 90, size: [0.75, 0.25], color: 0xffd9a0, strength: 0.1 }));

const BRONZE = 0x565049;
const GALVANISED = 0x9a9c99;

/** 水泥座：南邊從牆上 45 度長出來，頂上四邊斜切。 */
function pedestal(x: number): BufferGeometry {
  const { half, north, south, top } = PEDESTAL;
  const [x0, x1, wall, cut] = [x - half, x + half, 0.35, 0.1];
  const side = [[north, HIGH], [wall, HIGH], [wall, 7.05], [south, 7.85], [south, top - cut], [south - cut, top], [north + cut, top], [north, top - cut]] as const;
  const at = (px: number, [z, y]: readonly [number, number]): Vector3 => new Vector3(px, y, z);
  const strips = side.map((point, index) => {
    const next = side[(index + 1) % side.length] ?? point;
    return [at(x0, point), at(x1, point), at(x1, next), at(x0, next)];
  });
  // 兩側的面不是凸的：從牆頂的高度切成上下兩塊。
  const ends = [x0, x1].flatMap((px) => [
    [[north, HIGH], [south, HIGH], [south, top - cut], [south - cut, top], [north + cut, top], [north, top - cut]] as const,
    [[wall, HIGH], [south, HIGH], [south, 7.85], [wall, 7.05]] as const,
  ].map((face) => face.map((point) => at(px, point))));
  return polygons([...strips.slice(2), ...ends], 0x918d84, new Vector3(x, 9.2, 0.45));
}

/** 燈頭：扁平的鋁殼，底下一格一格的 LED；背上是散熱片。燈片的底面在 LAMP_Y。 */
function head(parts: Parts, x: number, side: 1 | -1, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const z = side * LAMP_Z;
  const [halfX, halfZ] = [1.05, 0.68];
  const under = LAMP_Y + 0.04;
  parts.matte.push(only(block(x - halfX, x + halfX, under, under + 0.24, z - halfZ, z + halfZ, BRONZE), ...SIDES, 'back'));
  const on = lampsLit ? 1 : 0.16;
  if (low) {
    parts.inside.push(glowing(only(block(x - 0.9, x + 0.9, LAMP_Y, under + 0.01, z - 0.5, z + 0.5, 0), 'down', 'front', 'back', 'left', 'right'), [3.2 * on, 2.7 * on, 2 * on]));
    return;
  }
  // 殼的底是一片暗的反光板，上面八顆 LED 透鏡。
  parts.inside.push(glowing(only(block(x - 0.94, x + 0.94, under - 0.01, under, z - 0.57, z + 0.57, 0), 'down'), [1.15 * on, 0.95 * on, 0.68 * on]));
  for (const column of [-0.68, -0.23, 0.23, 0.68]) {
    for (const row of [-0.28, 0.28]) {
      parts.inside.push(glowing(only(block(x + column - 0.17, x + column + 0.17, LAMP_Y, under, z + row - 0.19, z + row + 0.19, 0), 'down', 'front', 'back', 'left', 'right'), [7.2 * on, 6 * on, 4.4 * on]));
    }
  }
  parts.matte.push(...[-0.72, -0.36, 0, 0.36, 0.72].map((fin) => only(block(x + fin - 0.03, x + fin + 0.03, under + 0.24, under + 0.4, z - 0.5, z + 0.5, shade(BRONZE, 0.85)), 'up', 'front', 'back', 'left', 'right')));
}

/** 掛在柱子上的槍型攝影機：支架、機身、遮陽罩、黑色的鏡頭。turn 是朝哪裡（弧度，0 = 南）。 */
function camera(parts: Parts, x: number, y: number, z: number, turn: number, lampsLit: boolean): void {
  // 就在燈的正下方：白色的機身會亮得像另一盞燈。
  const shell = 0x7f7e79;
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateX(0.32).translate(0, 0, 0.75).rotateY(turn).translate(x, y, z);
  parts.matte.push(
    bar([x, y - 0.12, z], [x + 0.75 * Math.sin(turn), y - 0.12, z + 0.75 * Math.cos(turn)], 0.1, shell),
    ...[only(block(-0.13, 0.13, -0.13, 0.13, -0.35, 0.45, shell), ...SIDES, 'back'), only(block(-0.17, 0.17, 0.13, 0.17, -0.3, 0.68, shade(shell, 1.1)), ...SIDES, 'back'), only(block(-0.1, 0.1, -0.1, 0.1, 0.45, 0.46, 0x0c0d0f), 'front')].map(place),
  );
  parts.inside.push(place(glowing(only(block(0.05, 0.08, -0.085, -0.055, 0.46, 0.475, 0), 'front'), lampsLit ? [2.2, 0.1, 0.06] : [0.3, 0.02, 0.02])));
}

/** 蹲在燈臂上的鴿子：肚子貼著燈臂，頭朝 +X，尾巴從燈臂的邊上垂下去；(x, y, z) 是燈臂的頂。 */
function pigeon(parts: Parts, [x, y, z]: readonly [number, number, number], turn: number, color: number): void {
  const pieces = [
    cylinder(0.05, 0.17, 0.5, 0, -0.25, 0, color, 8).rotateZ(1.95).translate(-0.12, 0.08, 0),
    cylinder(0.17, 0.08, 0.16, 0, -0.08, 0, shade(color, 1.1), 8).rotateZ(1.95).translate(0.19, 0.2, 0),
    cylinder(0.06, 0.12, 0.16, 0.16, 0.26, 0, shade(color, 0.7), 7),
    cylinder(0.03, 0.075, 0.1, 0.19, 0.41, 0, shade(color, 0.65), 7),
    // 尾羽從身體的尾端往後下方伸。
    only(block(-0.32, 0, -0.015, 0.015, -0.08, 0.08, shade(color, 0.6)), 'up', 'down', 'left', 'front', 'back').rotateZ(0.38).translate(-0.3, 0.01, 0),
  ];
  parts.matte.push(...pieces.map((piece) => piece.rotateY(turn).translate(x, y, z)));
}

/** 嵌在牆裡的磚燈：鑄鋁的框、三片往下斜的遮光片；整個只凸出牆面 0.045 ft，車擦過去碰不到。 */
export function rampLamps(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  const glow = lampsLit ? [1.6, 1.25, 0.8] as const : [0.4, 0.4, 0.38] as const;
  for (const [x, y, z] of RAMP_LAMPS) {
    onWall(parts, 'east', x, y, (wall) => {
      const [middle, half] = [-z, 0.375];
      wall.matte.push(panel(middle - half - 0.09, middle + half + 0.09, -0.23, 0.23, 0.015, GALVANISED));
      wall.inside.push(glowing(panel(middle - half, middle + half, -0.14, 0.14, 0.035, 0), glow));
      if (detail === 'high') {
        wall.matte.push(...[-0.07, 0.01, 0.09].map((up) => only(block(middle - half, middle + half, up, up + 0.03, 0.03, 0.045, shade(GALVANISED, 0.7)), 'front', 'up', 'down')));
      }
    });
  }
}

export function lampPosts(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { top } = PEDESTAL;
  for (const x of POLES_X) {
    const plate = (half: number, y0: number, y1: number, color: number): BufferGeometry => only(block(x - half, x + half, y0, y1, POLE_Z - half, POLE_Z + half, color), ...SIDES, 'back');
    parts.stone.push(pedestal(x));
    parts.matte.push(
      plate(0.5, top, top + 0.1, GALVANISED),
      // 柱子、柱頂的蓋子與兩支燈臂。
      plate(0.21, top + 0.1, LAMP_Y + 0.45, BRONZE),
      plate(0.24, LAMP_Y + 0.45, LAMP_Y + 0.52, shade(BRONZE, 0.8)),
      ...([[POLE_Z + 0.2, LAMP_Z - 0.6], [0.6 - LAMP_Z, POLE_Z - 0.2]] as const).map(([z0, z1]) => only(block(x - 0.12, x + 0.12, LAMP_Y + 0.08, LAMP_Y + 0.33, z0, z1, BRONZE), 'left', 'right', 'up', 'down')),
    );
    for (const side of [-1, 1] as const) {
      head(parts, x, side, options);
    }
    if (!low) {
      parts.matte.push(
        // 地腳螺栓與螺帽、柱腳的手孔蓋。
        ...[-0.37, 0.37].flatMap((dx) => [-0.37, 0.37].flatMap((dz) => [cylinder(0.075, 0.075, 0.07, x + dx, top + 0.1, POLE_Z + dz, 0x77736a, 6), cylinder(0.035, 0.035, 0.2, x + dx, top + 0.1, POLE_Z + dz, 0x77736a, 6)])),
        only(block(x - 0.13, x + 0.13, top + 0.9, top + 1.4, POLE_Z + 0.21, POLE_Z + 0.235, shade(BRONZE, 1.25)), ...SIDES),
      );
    }
  }
  // 中間那一根：接線盒、順著柱子上去的電管、兩支攝影機；上面睡著兩隻鴿子。
  const [middle, box] = [POLES_X[1], 14.6];
  parts.matte.push(only(block(middle + 0.21, middle + 0.5, box, box + 0.7, POLE_Z - 0.22, POLE_Z + 0.22, 0x8d8f8c), ...SIDES, 'back'));
  parts.matte.push(...[[top + 0.1, box], [box + 0.7, 17.4]].map(([y0 = 0, y1 = 0]) => pipe([[middle + 0.28, y0, POLE_Z], [middle + 0.28, y1, POLE_Z]], 0.045, GALVANISED, low ? 4 : 6, 'open')));
  camera(parts, middle, 17.5, POLE_Z, 2.5, options.lampsLit);
  camera(parts, middle, 17.1, POLE_Z, -0.7, options.lampsLit);
  if (!low) {
    pigeon(parts, [middle, LAMP_Y + 0.33, 1.6], 0.3, 0x6d7078);
    pigeon(parts, [middle, LAMP_Y + 0.33, 2.35], -2.7, 0x595c63);
  }
}
