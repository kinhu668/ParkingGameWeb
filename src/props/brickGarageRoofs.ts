// 3-2 四周隔壁的房子：只看得到屋頂（鏡頭高過木樑、從上面看的時候）。女兒牆、防水層的接縫、冷氣、天窗、通風帽，一棟一個樣子。
// 單位是英尺；屋頂最高 8.5 ft，比車庫剖開的牆頂低一點。
import { Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { at, CUT_FACE } from './brickGarageKit';
import { CUT, WALLS } from './brickGarageLayout';
import { tinted } from './lotProps';
import { bar, block, only, polygons, shade } from './partShapes';
import { airConditioner, createParts, roofVent, shell, skylight, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const TOP = 8.5;

interface Roof {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  readonly front: number;
  readonly deck: number;
  /** 防水層與女兒牆的壓頂；沒有壓頂的是後面那一排平屋頂。 */
  readonly color: number;
  readonly coping?: number;
  /** 朝街的那面牆；只有沿街的幾棟有。 */
  readonly wall?: number;
  /** 接縫隔多寬、哪個方向。 */
  readonly seam: number;
  readonly along: 'x' | 'z';
  readonly things: readonly (readonly ['ac' | 'skylight' | 'vent' | 'hatch' | 'duct' | 'tank', number, number, number])[];
}

/**
 * 貼著車庫的那一邊從車庫牆的外緣開始。東西兩邊在 x = 75 與 −80 換成另一排房子：太陽影子的範圍到那裡為止，
 * 後面那一排沒有女兒牆，影子斷在房子的邊上才不奇怪。
 */
const ROOFS: readonly Roof[] = [
  { x0: 45, x1: 75, back: -110, front: -42, deck: 7.1, color: 0x6f6b66, coping: 0x8a6f58, seam: 10, along: 'x', things: [['ac', 66, -78, 7], ['vent', 54, -60, 0.4], ['vent', 58, -94, 0.5], ['duct', 65, -58, 12], ['hatch', 50, -48, 0]] },
  { x0: 45, x1: 75, back: -42, front: 16, deck: 7.5, color: 0xb0aa9c, coping: 0x6d5a4c, seam: 6, along: 'z', things: [['skylight', 58, -28, 0], ['skylight', 58, -12, 0], ['skylight', 58, 4, 0], ['ac', 69, -34, 6], ['vent', 70, 8, 0.45], ['vent', 51, -20, 0.35]] },
  { x0: 45, x1: 75, back: 16, front: 69, deck: 6.9, color: 0x7d5c4e, coping: 0x86705a, wall: 0x9d968a, seam: 3, along: 'x', things: [['tank', 62, 34, 0], ['hatch', 53, 56, 0], ['vent', 70, 46, 0.5], ['vent', 50, 26, 0.4], ['duct', 67, 58, 10]] },
  { x0: 75, x1: 140, back: -110, front: -6, deck: 8.4, color: 0x8d877b, seam: 12, along: 'z', things: [] },
  { x0: 75, x1: 140, back: -6, front: 69, deck: 8.1, color: 0x67625d, wall: 0x847d72, seam: 9, along: 'x', things: [] },
  { x0: -80, x1: -50, back: -110, front: -34, deck: 7.3, color: 0x9c978b, coping: 0x6e5f52, seam: 8, along: 'z', things: [['ac', -66, -56, 8], ['ac', -68, -72, 6], ['vent', -56, -46, 0.4], ['duct', -70, -44, 11], ['vent', -58, -90, 0.5]] },
  { x0: -80, x1: -50, back: -34, front: 24, deck: 7, color: 0x5f5c59, coping: 0x9b8f7e, seam: 3, along: 'x', things: [['skylight', -64, -14, 0], ['skylight', -64, -26, 0], ['hatch', -55, 12, 0], ['vent', -62, 8, 0.4], ['vent', -54, -24, 0.35]] },
  { x0: -80, x1: -50, back: 24, front: 69, deck: 7.4, color: 0x8a7f70, coping: 0x74675b, wall: 0x8c8373, seam: 9, along: 'z', things: [['ac', -66, 46, 7], ['vent', -56, 34, 0.45], ['vent', -57, 60, 0.4]] },
  { x0: -140, x1: -80, back: -110, front: 4, deck: 8.1, color: 0x7b6a5f, seam: 10, along: 'x', things: [] },
  { x0: -140, x1: -80, back: 4, front: 69, deck: 8.4, color: 0xa29c8f, wall: 0xa49d8f, seam: 11, along: 'z', things: [] },
  { x0: -50, x1: -4, back: -110, front: -69, deck: 7.2, color: 0x77726b, coping: 0x8f5f4c, seam: 3, along: 'z', things: [['skylight', -34, -88, 0], ['vent', -18, -80, 0.4], ['vent', -44, -76, 0.35], ['hatch', -12, -98, 0]] },
  { x0: -4, x1: 45, back: -110, front: -69, deck: 7.6, color: 0xa79f8f, coping: 0x565c5e, seam: 7, along: 'x', things: [['ac', 22, -90, 7], ['vent', 6, -78, 0.4], ['vent', 36, -76, 0.45], ['duct', 4, -98, 10]] },
];

/** 屋頂上的水塔：木板圍的桶、尖頂、四隻腳。 */
function waterTank(parts: AlleyParts, x: number, y: number, z: number, sides: number): void {
  parts.matte.push(tube(3, 3.1, 5.2, x, y + 1.6, z, 0x7a6248, sides), tube(0.1, 3.3, 1.6, x, y + 6.8, z, 0x4d4a45, sides));
  parts.metal.push(...[0.6, 2.2, 3.8].map((up) => tube(3.14, 3.14, 0.12, x, y + 1.6 + up, z, 0x3a3531, sides)), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => bar([x + sx * 1.9, y, z + sz * 1.9], [x + sx * 1.9, y + 1.6, z + sz * 1.9], 0.35, 0x4a4744))));
}

/** 掀蓋的出入口。 */
function hatch(parts: AlleyParts, x: number, y: number, z: number): void {
  parts.trim.push(only(block(x - 1.4, x + 1.4, y, y + 1, z - 1.6, z + 1.6, 0x7c8084), 'front', 'back', 'left', 'right'), only(block(x - 1.55, x + 1.55, y + 1, y + 1.14, z - 1.75, z + 1.75, 0x93989b), 'front', 'back', 'left', 'right', 'up'));
}

/** 風管：從屋頂出來、彎一次再下去。 */
function duct(parts: AlleyParts, x: number, y: number, z: number, long: number): void {
  const color = 0xa3a6a3;
  parts.metal.push(
    only(block(x - long / 2, x + long / 2, y + 0.9, y + 2.5, z - 0.9, z + 0.9, color), 'front', 'back', 'left', 'right', 'up'),
    only(block(x + long / 2 - 1.8, x + long / 2, y + 0.9, y + 2.4, z + 0.9, z + 7, shade(color, 0.95)), 'front', 'left', 'right', 'up'),
    ...Array.from({ length: Math.floor(long / 4) }, (_, index) => only(block(x - long / 2 + 2 + index * 4, x - long / 2 + 2.12 + index * 4, y + 0.86, y + 2.56, z - 0.94, z + 0.94, shade(color, 0.8)), 'front', 'back', 'up')),
  );
  parts.trim.push(...[-0.35, 0.35].map((t) => only(block(x + t * long - 0.12, x + t * long + 0.12, y, y + 0.9, z - 0.8, z + 0.8, 0x4a4d4f), 'front', 'back', 'left', 'right')));
}

/** 防水層：一條一條的接縫、幾塊顏色不同的補丁、落水頭附近髒一圈。 */
function membrane(parts: AlleyParts, roof: Roof, low: boolean, rng: Rng): void {
  const { x0, x1, back, front, deck, color, seam, along } = roof;
  const [left, right, far, near] = [x0 + 0.9, x1 - 0.9, back + 0.9, front - 0.9];
  const flat = (a: number, b: number, c: number, d: number, up: number, tone: number): void =>
    void parts.matte.push(polygons([[new Vector3(a, deck + up, d), new Vector3(b, deck + up, d), new Vector3(b, deck + up, c), new Vector3(a, deck + up, c)]], shade(color, tone)));
  const [from, to] = along === 'x' ? [far, near] : [left, right];
  const step = low ? seam * 2 : seam;
  for (let at = from + step; at < to - 1; at += step) {
    if (along === 'x') {
      flat(left, right, at - 0.09, at + 0.09, 0.05, 0.72);
    } else {
      flat(at - 0.09, at + 0.09, far, near, 0.05, 0.72);
    }
  }
  // 補過的地方：南北向一段一塊，不會疊在一起。
  const patches = low ? 2 : 4;
  for (let index = 0; index < patches; index += 1) {
    const [w, d] = [2.5 + 5 * rng(), 2 + 4 * rng()];
    const z = far + ((near - far) * (index + 0.6 * rng())) / patches;
    const x = left + (right - left - w) * rng();
    flat(x, x + w, z, z + d, 0.1, rng() < 0.6 ? 0.86 : 1.12);
  }
}

export function neighbours(parts: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const rng = createRng(0x32a0);
  for (const roof of ROOFS) {
    const { x0, x1, back, front, deck, color, coping, wall, things } = roof;
    if (coping === undefined) {
      parts.matte.push(only(block(x0, x1, deck - 1, deck, back, front, color), 'up'));
    } else {
      const kit = createParts();
      shell(kit, kit.stucco, { x0, x1, back, front, base: 0, top: TOP, deck, color, cap: { height: 0.28, out: 0, color: coping } });
      // 套件的屋頂是碎石材質；這裡併進素色的，深淺照每一棟自己的防水層，往上翻的那一圈暗一點。
      parts.matte.push(...kit.gravel.map((piece, index) => tinted(piece, shade(color, index === 0 ? 1 : 0.82))));
      parts.trim.push(...kit.trim);
    }
    if (wall !== undefined) {
      parts.stone.push(only(block(x0, x1, 0, coping === undefined ? deck : TOP, front - 1, front, wall), 'front'));
    }
    membrane(parts, roof, low, rng);
    for (const [kind, x, z, size] of things) {
      // 簡化版：小東西不畫；最北邊的從上面看的鏡頭也照不到。
      if (low && (kind === 'vent' || kind === 'duct' || z < -70)) {
        continue;
      }
      if (kind === 'ac') {
        airConditioner(parts, x, deck, z, size, detail);
      } else if (kind === 'skylight') {
        skylight(parts, x, deck, z);
      } else if (kind === 'vent') {
        roofVent(parts, x, deck, z, size, detail);
      } else if (kind === 'hatch') {
        hatch(parts, x, deck, z);
      } else if (kind === 'tank') {
        waterTank(parts, x, deck, z, low ? 8 : 16);
      } else {
        duct(parts, x, deck, z, size);
      }
    }
  }
  // 瓦斯管從一棟的屋頂接到冷氣。
  parts.metal.push(pipe([[48, 7.7, -39], [48, 7.7, -34], [64.5, 7.7, -34]], 0.09, 0xb59a3a, low ? 4 : 6));
  // 車庫剖開的牆頂。
  for (const wall of WALLS) {
    parts.matte.push(at({ ...wall, top: CUT }, CUT_FACE, 'up'));
  }
}
