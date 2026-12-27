// 頂樓四周的城市（3-4）：街面在樓板下面 48 ft，近的樓比矮牆高一點，遠的一棟比一棟高。單位是英尺。
import { PlaneGeometry } from 'three';
import { createRng } from '../core/rng';
import { glowing, pick, type Rgb } from './interiorKit';
import { block, only } from './partShapes';
import type { Parts } from './storefrontKit';

const STREET = -48;
const WINDOWS: readonly Rgb[] = [[0.9, 0.62, 0.3], [0.7, 0.52, 0.3], [0.45, 0.32, 0.17], [0.4, 0.5, 0.62]];
/** 西、北、東、南，樓頂多高，牆的顏色，幾成的窗亮著。 */
const TOWERS: readonly (readonly [x0: number, z0: number, x1: number, z1: number, top: number, wall: number, lit: number])[] = [
  [-170, -150, -96, -84, 14, 0x4a3e42, 0.42],
  [-92, -170, -30, -88, 40, 0x3c4252, 0.42],
  [-24, -150, 34, -86, 22, 0x54473f, 0.42],
  [40, -190, 100, -92, 74, 0x343a4c, 0.42],
  [64, -80, 150, -20, 30, 0x4d4a50, 0.42],
  [58, -8, 130, 60, 6, 0x463c3a, 0.42],
  [-190, -70, -104, -6, 34, 0x3a4050, 0.42],
  [-180, 6, -100, 80, 10, 0x4a4244, 0.42],
  [-90, 90, -20, 150, 18, 0x3e3a44, 0.42],
  [-8, 92, 60, 160, 48, 0x373d4e, 0.42],
  [110, -300, 190, -200, 130, 0x2c3246, 0.5],
  [-60, -330, 10, -230, 150, 0x2a3044, 0.5],
  [-190, -320, -110, -220, 96, 0x303648, 0.5],
  [170, -140, 250, -60, 90, 0x2e3448, 0.5],
  [20, -420, 90, -330, 200, 0x262c40, 0.5],
  [-330, -200, -230, -90, 120, 0x2a3044, 0.5],
  [200, 0, 300, 90, 100, 0x2c3246, 0.5],
];

export function cityBuildings(parts: Parts): void {
  parts.matte.push(only(block(-600, 600, STREET - 1, STREET, -600, 600, 0x15161c), 'up'));
  TOWERS.forEach(([x0, z0, x1, z1, top, wall, lit], index) => {
    const rng = createRng(index + 11);
    parts.matte.push(only(block(x0, x1, STREET, top, z0, z1, wall), 'front', 'back', 'left', 'right', 'up'));
    // 朝著車庫的那兩面有窗。
    const face = (wide: number, turn: number, x: number, z: number): void => {
      for (let y = top - 6; y > -30; y -= 10) {
        for (let along = 3.1 - wide / 2; along < wide / 2 - 3; along += 6.2) {
          if (rng() < lit) {
            parts.inside.push(glowing(new PlaneGeometry(3.4, 5).translate(along, y - 2.5, 0.1).rotateY(turn).translate(x, 0, z), pick(rng, WINDOWS, [0.7, 0.52, 0.3])));
          }
        }
      }
    };
    face(x1 - x0, z1 < 0 ? 0 : Math.PI, (x0 + x1) / 2, z1 < 0 ? z1 : z0);
    face(z1 - z0, x1 < 0 ? Math.PI / 2 : -Math.PI / 2, x1 < 0 ? x1 : x0, (z0 + z1) / 2);
  });
}
