// 5-7 深夜休息站的天邊：海埔新生地上的港口夜景。北邊是海灣與跨海大橋（restSkylineBridge.ts），西北是貨櫃碼頭（restSkylinePort.ts），
// 東邊是工廠（restSkylineWorks.ts），南邊與西邊是城市（restSkylineCity.ts）。單位是公尺，關卡的座標：不用換算。
// 全部在場地光的範圍與關卡的霧外面，亮度與霧自己算（materials/harbourNight.ts）；燈與光暈跟機場用同一種（airfieldNight.ts）。
import { Group, Mesh, MeshNormalMaterial, NoBlending, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createHarbourMaterial, HARBOUR, harboured } from '../materials/harbourNight';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import { few, VEIL, veil } from './airfieldKit';
import { createVeilMaterial } from './airfieldNight';
import type { Rgb } from './interiorKit';
import { LAMP, lampAt, pierGlow, pierLightAt } from './restRampLight';
import { RAMPS } from './restRampLines';
import { bridge } from './restSkylineBridge';
import { town } from './restSkylineCity';
import { facing, lamp, pool, sheet, times, toward, wall, WARM, WHITE, type Skyline } from './restSkylineKit';
import { port } from './restSkylinePort';
import { trucks } from './restSkylineTrucks';
import { works } from './restSkylineWorks';
import type { BuildingOptions } from './storefrontKit';

/** 天邊多遠：鏡頭最遠看到 457 公尺，鏡頭自己會離中心 40 公尺。 */
const EDGE = 410;
/** 城市的燈把天邊照亮：方位、多寬（度）、多高（公尺）、顏色。 */
const SKY_GLOW: readonly (readonly [bearing: number, wide: number, high: number, color: Rgb])[] = [
  [232, 74, 95, [0.05, 0.034, 0.024]], [196, 70, 70, [0.034, 0.025, 0.02]], [268, 60, 70, [0.034, 0.025, 0.02]],
  [310, 60, 62, [0.036, 0.028, 0.02]], [348, 60, 42, [0.016, 0.016, 0.018]], [24, 62, 44, [0.018, 0.019, 0.022]],
  [66, 64, 66, [0.044, 0.026, 0.013]], [104, 60, 52, [0.028, 0.02, 0.015]], [150, 70, 58, [0.026, 0.02, 0.017]],
];

function bay(city: Skyline): void {
  const { solid, lights } = city;
  // 水面：從匝道後面的岸邊一直到對岸。
  const [west, east] = [[-128, -205], [-62, -142]] as const;
  for (const [near, far] of [
    [[west, east], [toward(326, EDGE), toward(352, EDGE)]],
    [[east, [70, -142]], [toward(352, EDGE), toward(10, EDGE)]],
    [[[70, -142], [196, -228]], [toward(10, EDGE), toward(41, EDGE)]],
  ] as const) {
    const [[ax, az], [bx, bz], [cx, cz], [dx, dz]] = [near[0], near[1], far[1], far[0]];
    solid.push(harboured(sheet([[ax, 0.3, az], [bx, 0.3, bz], [cx, 0.3, cz], [dx, 0.3, dz]], 0xffffff, 1), HARBOUR.water));
  }
  // 對岸與外港：低低的一排倉庫與廠房，襯著天邊的光；零零星星的燈。
  const [sheds, shoreLamps] = [few(city.detail, 15, 30), few(city.detail, 28, 40)];
  for (let index = 0; index < sheds; index += 1) {
    const [from, wide] = [286 + (index * 117) / sheds, (88 + 78 * Math.abs(Math.sin(index * 5.3))) / sheds];
    const ends = [toward(from, EDGE - 6), toward(from + wide, EDGE - 6)] as const;
    solid.push(harboured(wall(...ends, 0, 3.5 + 11 * Math.sin(index * 7.9) ** 4 + 3 * Math.abs(Math.sin(index * 3.1)), 0x0a0c10), HARBOUR.paint));
  }
  for (let index = 0; index < shoreLamps; index += 1) {
    const [x, z] = toward(320 + (index * 84) / shoreLamps + Math.sin(index * 9.7) * 0.9, EDGE - 8);
    lamp(city, [x, 2.5 + 5 * Math.abs(Math.sin(index * 4.1)), z], 0.5, times(index % 3 === 0 ? WHITE : WARM, 1.2 + Math.abs(Math.sin(index * 2.3))));
  }
  for (const [bearing, wide, high, color] of SKY_GLOW) {
    const [[ax, az], [bx, bz]] = [toward(bearing - wide / 2, EDGE), toward(bearing + wide / 2, EDGE)];
    lights.push(veil([[ax, 0, az], [bx, 0, bz], [bx, high, bz], [ax, high, az]], [[-1, 0], [1, 0], [1, 1], [-1, 1]], color, VEIL.glow));
  }
}

/** 匝道底下的地：橋墩上的燈（restRampLight.ts）照下來的一圈一圈。手機上沒有光暈的後製，匝道的路燈也補一點。 */
function underRamps(city: Skyline): void {
  for (const ramp of Object.values(RAMPS)) {
    for (const s of ramp.piers) {
      const at = pierLightAt(ramp, s);
      pool(city, [at.x, at.z], 5 + at.y, times(pierGlow(at), 1.1 / (at.y + 2)), 0.06);
    }
    for (const s of city.detail === 'low' ? ramp.lamps : []) {
      lamp(city, lampAt(ramp, s).toArray(), 0.38, times(LAMP.color, 1.9));
    }
  }
}

export function createRestSkyline({ detail, lampsLit }: BuildingOptions): Group {
  const city: Skyline = { solid: [], lights: [], detail };
  bay(city);
  bridge(city);
  port(city);
  works(city);
  town(city);
  trucks(city);
  underRamps(city);

  const mesh = (kind: string, pieces: readonly BufferGeometry[], material: Material): Mesh => {
    const made = new Mesh(mergeGeometries([...pieces]), material);
    made.name = `restSkyline:${kind}`;
    // 被車、店與匝道擋住的像素不要算。
    made.renderOrder = DRAW_ORDER.backdrop;
    return made;
  };
  const body = mesh('inside', city.solid, createHarbourMaterial(lampsLit));
  facing(body.geometry);
  body.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  const lights = mesh('glow', city.lights, createVeilMaterial(lampsLit));
  lights.userData[SKIP_AMBIENT_OCCLUSION] = true;

  const group = new Group();
  group.name = 'restSkyline';
  return group.add(body, lights);
}
