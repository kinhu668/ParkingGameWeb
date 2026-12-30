// 4-4 量販店的側面：1-4 那座倉庫（clubFront.ts）從送貨的那一邊看。230 ft 長的牆、收貨口、消防車道、鐵門後面卸貨的院子、變壓器，
// 還有轉角過去看得到一點邊的店門口。原點是關卡的 (0, 0)，y = 0 是柏油；單位是英尺，最後整組換成公尺。
import { DoubleSide, Mesh, MeshStandardMaterial, type BufferGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createWoodMaterial } from './backyardHouses';
import { band, canopy, CONCRETE, DOORS, frontWall, masonry, portal, siding, TOP } from './clubFront';
import { fittings } from './clubSideFittings';
import { gate, GATE_BLOCK } from './clubSideGate';
import { createSideParts, fixed, NORTH, onWall, place, SOUTH, WALK_Y, WALL_X, type SideParts, type Words } from './clubSideKit';
import { fireLane } from './clubSideLane';
import { lanePallets, PALLET_BLOCKS } from './clubSidePallets';
import { CURTAIN, receiving, slats } from './clubSideReceiving';
import { roof, WEST } from './clubSideRoof';
import { transformer, TRANSFORMER_BLOCK } from './clubSideTransformer';
import { yardTrucks } from './clubSideTrucks';
import { trellis } from './clubSideVines';
import { sideWall } from './clubSideWall';
import { yard, YARD_BLOCKS } from './clubSideYard';
import { assembleBuilding, panel, type BuildingOptions } from './storefrontKit';

const words = (): Words => {
  const sign = (text: string): string => signText('warehouse_club', text);
  return {
    name: sign('BULKWORTH'),
    receiving: sign('RECEIVING'),
    bell: sign('RING BELL'),
    noParking: sign('NO PARKING'),
    fireLane: sign('FIRE LANE'),
    keepClear: sign('KEEP CLEAR'),
    riser: sign('FIRE RISER'),
    connection: sign('FIRE DEPT CONNECTION'),
    danger: sign('DANGER'),
    voltage: sign('HIGH VOLTAGE'),
  };
};

/** 收縮膜：透明、很亮，看得到的主要是反光；濃淡在頂點的 alpha 裡。 */
const createFilm = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ color: 0xe9edee, roughness: 0.22, transparent: true, depthWrite: false, side: DoubleSide, vertexColors: true });

/**
 * 店的正面：在車道上看不到，空拍才看得到一眼，所以只用 1-4 的低細節版；遠的那一頭（輪胎中心）是一塊素的牆。
 * 店裡面不畫，所以一早卸貨、還沒開始營業：兩扇大捲門拉到底，推車的小門裡面是暗的。low 除了門廊全是素的。
 */
function shopFront(front: SideParts, lampsLit: boolean, detail: VehicleDetail): void {
  portal(front, lampsLit, 'low');
  canopy(front, lampsLit, 'low');
  // 拉下來的門片在兩側的滑軌中間，擋在 portal 畫的那一小截捲起來的門前面。
  for (const [x0, x1, , head] of DOORS) {
    const [a, b, z] = [x0 + 0.35, x1 - 0.35, -2.3];
    front.trim.push(...(detail === 'low' ? [panel(a, b, 0, head, z, CURTAIN)] : [slats([a, b, 0.3, head], z, 0.3), fixed(a, b, 0.05, 0.32, z - 0.05, z + 0.07, 0x6d6f6a)]));
  }
  if (detail === 'high') {
    frontWall(front, lampsLit, 'low');
    front.matte.push(panel(3.7, 9.3, 0, 7.8, -3.1, 0x23282a));
    front.stucco.push(fixed(-61, -23, 0, 17.6, -2.5, -0.9, CONCRETE));
    return;
  }
  const [z, rng] = [-2.5, createRng(0x4c1b)];
  for (const [x0, x1] of [[-67.4, 11], [51, 67.1]] as const) {
    masonry(front, [[x0, x1]], z, 'low', rng);
    siding(front, x0, x1, z, 'low');
    band(front, x0, x1 + 0.1, z);
  }
}

export function createClubSide(options: BuildingOptions): Group {
  const { detail, lampsLit } = options;
  const parts = createSideParts();
  const signs = words();
  onWall(parts, (wall) => {
    sideWall(wall, signs.name, detail);
    fittings(wall, signs, lampsLit, detail);
    receiving(wall, signs, lampsLit, detail);
    for (const [index, x] of [-82.4, -73.1, -51.8].entries()) {
      trellis(wall, x, 0x71e + index, detail);
    }
  });
  fireLane(parts, signs, detail);
  lanePallets(parts, detail);
  gate(parts, signs, detail);
  yard(parts, lampsLit, detail);
  yardTrucks(parts, detail);
  transformer(parts, signs, detail);
  roof(parts, detail);
  place(parts, 0, [WALL_X - 66.7, WALK_Y, SOUTH + 2.5], (front) => shopFront(front, lampsLit, detail));

  const { wood, film, ...kit } = parts;
  // low 的水痕只留一半。
  const stains = detail === 'low' ? kit.stains.filter((_, index) => index % 2 === 0) : kit.stains;
  const group = assembleBuilding('clubSide', { ...kit, stains }, {
    detail,
    lampsLit,
    blocks: [
      { x0: WEST, x1: WALL_X, front: SOUTH, back: NORTH, top: TOP + WALK_Y },
      ...YARD_BLOCKS,
      GATE_BLOCK,
      TRANSFORMER_BLOCK,
      ...PALLET_BLOCKS,
    ],
  });
  const add = (kind: string, pieces: BufferGeometry[], material: Material): Mesh => {
    const scale = ftToM(1);
    const mesh = new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), material);
    mesh.name = `clubSide:${kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add('wood', wood, createWoodMaterial());
  add('film', film, createFilm()).userData[SKIP_AMBIENT_OCCLUSION] = true;
  return group;
}
