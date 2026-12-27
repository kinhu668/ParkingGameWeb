// 水泥墊上的變壓器（clubSide.ts）：前面是上鎖的接線箱（朝西、朝著車道），後面是油箱與一片一片的散熱片；旁邊一個電表箱。
// 四根黃柱子是關卡的障礙，由遊戲畫。單位是英尺，用關卡的座標；水泥墊的頂在 y = 0.5。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { knob } from './clubFront';
import { plate } from './clubSideFittings';
import { AROUND, EAST, fixed, place, standing, type SideParts, type Words } from './clubSideKit';
import { block, only, polygons, shade } from './partShapes';
import { flatNumber } from './signLetters';
import { panel, type BuildingBlock } from './storefrontKit';
import { pipe } from './tubes';

/** 電力公司的橄欖綠。 */
const GREEN = 0x55684a;
const PAD = 0.5;
/** 接線箱與油箱：x 往東，z 往南；機身站在一塊高起來的水泥座上。 */
const BOX = { x0: 29.7, middle: 32.5, x1: 36.6, z0: -13.3, z1: -8.1, low: PAD + 0.45, eave: 5.7, ridge: 6.1 } as const;
/** 擋鏡頭的方塊，連散熱片。 */
export const TRANSFORMER_BLOCK: BuildingBlock = { x0: BOX.x0, x1: BOX.x1 + 0.7, front: BOX.z1, back: BOX.z0, top: BOX.ridge };

/** 底下一圈雨水濺上來的泥，頂上被太陽曬白。 */
const weathered = (piece: BufferGeometry): BufferGeometry => tinge(piece, (_, y) => (y < 1.4 ? 0.74 : y > 5.6 ? 1.1 : 1));

/** 接線箱：斜一點的蓋子、兩扇門、門縫、鉸鏈、把手與掛鎖、警告的牌子、漆上去的編號。 */
function cabinet(parts: SideParts, words: Words, detail: VehicleDetail): void {
  const { x0, middle, z0, z1, low, eave, ridge } = BOX;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  parts.trim.push(
    weathered(only(block(x0, middle, low, eave, z0, z1, GREEN), 'left', 'front', 'back')),
    weathered(
      polygons(
        [
          [at(x0 - 0.12, eave, z1 + 0.12), at(middle, ridge, z1 + 0.12), at(middle, ridge, z0 - 0.12), at(x0 - 0.12, eave, z0 - 0.12)],
          [at(x0 - 0.12, eave - 0.2, z1 + 0.12), at(middle, eave - 0.2, z1 + 0.12), at(middle, ridge, z1 + 0.12), at(x0 - 0.12, eave, z1 + 0.12)],
          [at(middle, eave - 0.2, z0 - 0.12), at(x0 - 0.12, eave - 0.2, z0 - 0.12), at(x0 - 0.12, eave, z0 - 0.12), at(middle, ridge, z0 - 0.12)],
          [at(x0 - 0.12, eave - 0.2, z0 - 0.12), at(x0 - 0.12, eave - 0.2, z1 + 0.12), at(x0 - 0.12, eave, z1 + 0.12), at(x0 - 0.12, eave, z0 - 0.12)],
        ],
        [shade(GREEN, 1.08), shade(GREEN, 1.02), shade(GREEN, 0.98), shade(GREEN, 1.02)],
      ),
    ),
  );
  // 門面朝西：本地 +Z 是西、x 往南。
  place(parts, -EAST, [x0, 0, (z0 + z1) / 2], (side) => {
    const half = (z1 - z0) / 2;
    const [bottom, top] = [low + 0.12, eave - 0.24];
    for (const [a, b] of [[-half + 0.1, -0.12], [-0.08, half - 0.1]] as const) {
      side.trim.push(weathered(fixed(a, b, bottom, top, 0, 0.07, shade(GREEN, 1.04))));
      for (const y of [bottom + 0.5, top - 0.9]) {
        side.trim.push(fixed(a < -1 ? a - 0.02 : b - 0.1, a < -1 ? a + 0.1 : b + 0.02, y, y + 0.4, 0.06, 0.13, shade(GREEN, 0.7)));
      }
    }
    side.metal.push(
      fixed(0.02, 0.3, 2.9, 3.6, 0.07, 0.12, 0x3f4a3a),
      pipe([[0.16, 3.42, 0.12], [0.16, 3.42, 0.26], [0.16, 2.95, 0.26]], 0.035, 0x8b8e87, 5),
      fixed(0.08, 0.26, 2.62, 2.86, 0.12, 0.22, 0xa08a45),
    );
    plate(side, words.voltage, -1.3, 4.05, 0.08, [1.7, 0.42], 0.19, [0xddd9cd, 0x26282a], detail);
    // 這塊就在玩家要停的車位旁邊，low 也把字寫出來。
    plate(side, words.danger, -1.3, 4.47, 0.08, [1.7, 0.5], 0.33, [0xa62b22, 0xe0dcd0], 'high');
    side.trim.push(flatNumber(4471, 1.35, 4.6, 0.12, 0.42, 0xd2c258));
    if (detail === 'high') {
      // 反光貼紙與舊的標籤撕掉的痕。
      side.trim.push(panel(0.85, 1.75, 3.3, 3.46, 0.12, 0xc9a02e), panel(1.05, 1.55, 2.3, 2.62, 0.12, shade(GREEN, 1.3)));
    }
  });
}

/** 油箱：比接線箱窄，三面是散熱片；角上有吊耳，頂上兩片加強的肋。 */
function tank(parts: SideParts, detail: VehicleDetail): void {
  const { middle, x1, z0, z1, low, eave } = BOX;
  const [back, front, top] = [z0 + 0.75, z1 - 0.75, eave - 0.05];
  parts.trim.push(
    weathered(only(block(middle, x1, low, top, back, front, shade(GREEN, 0.96)), 'front', 'back', 'right', 'up')),
    only(block(middle - 0.05, x1 + 0.12, top, top + 0.12, back - 0.12, front + 0.12, shade(GREEN, 1.05)), ...AROUND, 'down'),
  );
  const pitch = detail === 'low' ? 0.62 : 0.3;
  const fin = 0.07;
  for (let x = middle + 0.35; x < x1 - 0.2; x += pitch) {
    for (const [from, to] of [[front, z1], [z0, back]] as const) {
      parts.trim.push(weathered(only(block(x, x + fin, 1.6, 5.1, from, to, shade(GREEN, 1.02)), from === front ? 'front' : 'back', 'left', 'right', 'up')));
    }
  }
  for (let z = back + 0.3; z < front - 0.2; z += pitch) {
    parts.trim.push(weathered(only(block(x1, x1 + 0.7, 1.6, 5.1, z, z + fin, shade(GREEN, 1.02)), 'front', 'back', 'right', 'up')));
  }
  // 上下把散熱片串起來的集油管。
  for (const y of [1.5, 5.1]) {
    parts.trim.push(
      only(block(middle + 0.25, x1 - 0.1, y, y + 0.16, front, z1 - 0.12, shade(GREEN, 0.9)), 'front', 'up', 'down', 'left', 'right'),
      only(block(middle + 0.25, x1 - 0.1, y, y + 0.16, z0 + 0.12, back, shade(GREEN, 0.9)), 'back', 'up', 'down', 'left', 'right'),
    );
  }
  for (const x of [middle + 0.25, x1 - 0.45]) {
    parts.trim.push(only(block(x, x + 0.22, top + 0.1, top + 0.5, front - 0.4, front - 0.32, shade(GREEN, 0.85)), 'front', 'back', 'left', 'right', 'up'));
  }
  parts.metal.push(knob(x1 - 1, 1.35, front, front + 0.22, 0.1, 0x7d6a3a, 6));
}

/** 旁邊的電表箱：兩根管子從水泥墊上來，一個圓的電表；露出來的接地銅線。 */
function meter(parts: SideParts, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 6 : 14;
  place(parts, -EAST, [38.4, PAD, -11.6], (side) => {
    side.trim.push(
      standing(-1, 1, 1.5, 5.2, -0.9, 0, 0x8d938d),
      fixed(-1.08, 1.08, 5.2, 5.3, -0.95, 0.12, 0xa2a7a1),
      ...[-0.8, 0.62].map((x) => standing(x, x + 0.18, 0, 1.5, -0.6, -0.42, 0x747a76)),
      ...[-0.25, 0.25].map((x) => pipe([[x, 0, -0.35], [x, 1.52, -0.35]], 0.12, 0x9aa09f, 6, 'open')),
      knob(0.35, 4.2, 0, 0.32, 0.34, 0xa9ada8, sides),
      knob(0.35, 4.2, 0.32, 0.38, 0.26, 0x2b3032, sides),
      fixed(-0.86, 0.86, 1.8, 3.4, 0, 0.05, 0x9aa09a),
    );
    if (detail === 'high') {
      side.metal.push(pipe([[-1.02, 2.1, -0.4], [-1.12, 1.2, -0.38], [-1.05, 0.02, -0.1]], 0.025, 0x9a6638, 4, 'open'));
    }
  });
}

export function transformer(parts: SideParts, words: Words, detail: VehicleDetail): void {
  const { x0, x1, z0, z1, low } = BOX;
  parts.stone.push(standing(x0 - 0.5, x1 + 1, PAD, low, z0 - 0.45, z1 + 0.45, 0xb9b1a1));
  cabinet(parts, words, detail);
  tank(parts, detail);
  meter(parts, detail);
}
