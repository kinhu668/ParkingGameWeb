// 街上的設備（SitePlan.furniture）：咪錶、消防栓、郵筒、長椅、垃圾桶、報箱、腳踏車架、紅綠燈、電線桿，
// 還有挖馬路的工地、施工牌、掉下來的樹枝。
// 單位是英尺，每一件的本地座標同 storefrontKit.ts：正面朝 +Z、y = 0 是人行道的頂面；擺到定位之後依材質合成一組。
import { Mesh, MeshBasicMaterial, Vector3, type BufferGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { FurnitureItem } from '../sites/sitePlan';
import { assembleAlley } from './alleyKit';
import { bikeRack } from './bikeRack';
import { fallenBranch } from './fallenBranch';
import { createFireHydrantGeometry } from './fireHydrant';
import { createFurnitureParts, type FurnitureModel } from './furnitureShapes';
import { fullSign, roadWorkSign } from './roadSigns';
import { roadWork } from './roadWork';
import { litterBin, mailbox, meter, newsBoxes } from './sidewalkThings';
import { addParts, type BuildingOptions } from './storefrontKit';
import { bench } from './streetSeating';
import { signal, signalPost } from './trafficSignal';
import { poleWires, serviceHeads, utilityPole, type StandingPole } from './utilityPole';

export const FURNITURE_KINDS = [
  'meter',
  'hydrant',
  'mailbox',
  'bench',
  'litterBin',
  'newsBoxes',
  'bikeRack',
  'signal',
  'signalPost',
  'utilityPole',
  'roadWork',
  'roadWorkSign',
  'fullSign',
  'fallenBranch',
] as const;
export type FurnitureKind = (typeof FURNITURE_KINDS)[number];

const MODELS: Readonly<Record<FurnitureKind, FurnitureModel>> = {
  meter,
  hydrant(parts) {
    const feet = 1 / ftToM(1);
    // 模型的正面朝 −Z。
    parts.metal.push(createFireHydrantGeometry().scale(feet, feet, feet).rotateY(Math.PI));
  },
  mailbox,
  bench,
  litterBin,
  newsBoxes,
  bikeRack,
  signal,
  signalPost,
  utilityPole,
  roadWork,
  roadWorkSign,
  fullSign,
  fallenBranch,
};

/** 路面上的洞口：不上色、只寫深度。比洞裡的東西晚畫、比路面早畫，路面就蓋不住底下的坑。 */
function createOpenings(openings: BufferGeometry[]): Mesh {
  const scale = ftToM(1);
  const mesh = new Mesh(mergeGeometries(openings).scale(scale, scale, scale), new MeshBasicMaterial({ colorWrite: false }));
  mesh.name = 'streetFurniture:openings';
  mesh.renderOrder = DRAW_ORDER.openings;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh;
}

/** @param footFt 每一件腳下的高度 */
export function createStreetFurniture(items: readonly FurnitureItem[], options: BuildingOptions, footFt: (item: FurnitureItem) => number): Group {
  const parts = createFurnitureParts();
  const poles: StandingPole[] = [];
  for (const item of items) {
    const { kind, x, z, headingDeg, drops = [] } = item;
    const model = createFurnitureParts();
    MODELS[kind](model, options, Math.round(Math.abs(x) * 10) * 31 + Math.round(Math.abs(z) * 10));
    const turn = headingToRotationY(degToRad(headingDeg)) + Math.PI;
    const foot = new Vector3(x, footFt(item), z);
    addParts(parts, model, (piece) => piece.rotateY(turn).translate(foot.x, foot.y, foot.z));
    if (kind === 'utilityPole') {
      poles.push({ foot, turn, drops: drops.map(([wallX, up, wallZ]) => new Vector3(wallX, footFt({ ...item, x: wallX, z: wallZ }) + up, wallZ)) });
    }
  }
  serviceHeads(parts, poles, options.detail);
  parts.wires.push(...poleWires(poles, options.detail));
  const { openings, ...pieces } = parts;
  const group = assembleAlley('streetFurniture', pieces, { ...options, blocks: [] });
  if (openings.length > 0) {
    group.add(createOpenings(openings));
  }
  return group;
}
