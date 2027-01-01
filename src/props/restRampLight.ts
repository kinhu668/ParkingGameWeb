// 高架匝道的光（restRamps.ts）。離停車場幾十公尺，在場地光（render/lightBake.ts）的範圍外，所以每個頂點自己帶著亮度。
// 路面以下：停車場的燈柱照過來的冷光、店後面的暖光、橋墩上照著樑底的燈；路面以上：匝道自己的路燈與車燈。單位是公尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rgb } from './interiorKit';
import { RAMPS, type Ramp } from './restRampLines';

/** 一盞燈：緊貼著它的地方多亮、離多少公尺剩四分之一。 */
export interface Glow {
  readonly at: Vector3;
  readonly color: Rgb;
  readonly reach: number;
}

/** 夜空：朝上的一面多一點；朝下的是城市的燈從地上反射回來的，暖一點。 */
const SKY: Rgb = [0.03, 0.042, 0.07];
const CITY: Rgb = [0.03, 0.026, 0.022];
const DAY: Rgb = [0.62, 0.62, 0.62];
/** 超過 reach 的幾倍就不算了。 */
const FAR = 5;

const [WARM, COLD]: readonly [Rgb, Rgb] = [[1, 0.8, 0.54], [0.78, 0.9, 1]];
export const scaled = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

/** 停車場的燈柱（restLot）與店（restStop）在匝道的哪一邊、照過來多亮。 */
const GROUND_LIGHTS: readonly Glow[] = [
  ...([[-9, 9, -10], [9, 9, 6], [-24, 9, -4], [24, 9, 6]] as const).map(([x, y, z]): Glow => ({ at: new Vector3(x, y, z), color: scaled(COLD, 0.42), reach: 34 })),
  ...[-20, -6, 8, 20].map((x): Glow => ({ at: new Vector3(x, 2, -44), color: scaled(WARM, 0.5), reach: 9 })),
];

/** 橋墩上照著樑底的燈：在柱頭靠停車場那一端的底下，門形的在大樑底下；離店近的是暖的，其餘是冷的。 */
export const pierLightAt = (ramp: Ramp, s: number): Vector3 => ramp.point(s, 2.9 * (ramp.half / 5.2), -ramp.deep - (ramp.portals?.includes(s) === true ? 2.45 : 1.3));
export const pierGlow = ({ x, z }: Vector3): Rgb => (Math.abs(x) < 50 && z < -34 ? WARM : COLD);
/** 匝道的路燈：燈頭從護欄往路中間伸出來。 */
export const LAMP = { arm: 1.9, high: 8.5, color: [1, 0.82, 0.56] as Rgb } as const;
export const lampAt = (ramp: Ramp, s: number): Vector3 => ramp.point(Math.abs(s), Math.sign(s) * (ramp.half - LAMP.arm), LAMP.high);

/** 每個頂點原來的顏色乘上照到的光。 */
export function shine(geometry: BufferGeometry, glows: readonly Glow[], lampsLit: boolean): BufferGeometry {
  const [positions, normals, colors] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getAttribute('color')];
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere ?? { center: new Vector3(), radius: Infinity };
  const near = glows.filter(({ at, reach }) => at.distanceTo(center) < radius + FAR * reach);
  const [at, way] = [new Vector3(), new Vector3()];
  for (let index = 0; index < positions.count; index += 1) {
    at.fromBufferAttribute(positions, index);
    const [nx, ny, nz] = [normals.getX(index), normals.getY(index), normals.getZ(index)];
    const light = lampsLit ? SKY.map((part, channel) => part * (0.5 + 0.5 * ny) + (CITY[channel] ?? 0) * (0.5 - 0.5 * ny)) : [...DAY];
    for (const { at: lamp, color, reach } of lampsLit ? near : []) {
      const far = way.copy(lamp).sub(at).length();
      if (far < FAR * reach) {
        const facing = Math.max(0, way.x * nx + way.y * ny + way.z * nz) / Math.max(far, 0.01);
        const share = ((0.12 + 0.88 * facing) * (1 - (far / (FAR * reach)) ** 2)) / (1 + 3 * (far / reach) ** 2);
        for (let channel = 0; channel < 3; channel += 1) {
          light[channel] = (light[channel] ?? 0) + (color[channel] ?? 0) * share;
        }
      }
    }
    colors.setXYZ(index, colors.getX(index) * (light[0] ?? 0), colors.getY(index) * (light[1] ?? 0), colors.getZ(index) * (light[2] ?? 0));
  }
  return geometry;
}

export function rampGlows(carLights: readonly Glow[]): { readonly under: readonly Glow[]; readonly over: readonly Glow[] } {
  const ramps = Object.values(RAMPS);
  return {
    under: [
      ...GROUND_LIGHTS,
      ...ramps.flatMap((ramp) => ramp.piers.map((s): Glow => {
        const at = pierLightAt(ramp, s);
        return { at, color: scaled(pierGlow(at), 0.55), reach: 5.5 };
      })),
    ],
    over: [...ramps.flatMap((ramp) => ramp.lamps.map((s): Glow => ({ at: lampAt(ramp, s), color: scaled(LAMP.color, 1.1), reach: 7.5 }))), ...carLights],
  };
}
