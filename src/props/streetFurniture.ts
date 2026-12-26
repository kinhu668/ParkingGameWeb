// 街上的設備（SitePlan.furniture）：咪錶、消防栓、郵筒、長椅、垃圾桶、報箱、腳踏車架、咖啡桌、紅綠燈、電線桿，
// 還有挖馬路的工地、施工牌、掉下來的樹枝。
// 單位是英尺，每一件的本地座標同 storefrontKit.ts：正面朝 +Z、y = 0 是人行道的頂面；擺到定位之後依材質合成一組。
import type { Group } from 'three';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import type { FurnitureItem } from '../sites/sitePlan';
import { createFireHydrantGeometry } from './fireHydrant';
import { glowing } from './interiorKit';
import { block, box, cylinder } from './partShapes';
import { addParts, assembleBuilding, createParts, litterBin, type BuildingOptions, type Parts } from './storefrontKit';

export const FURNITURE_KINDS = [
  'meter',
  'hydrant',
  'mailbox',
  'bench',
  'litterBin',
  'newsBoxes',
  'bikeRack',
  'cafeTable',
  'signal',
  'signalPost',
  'fullSign',
  'utilityPole',
  'roadWork',
  'roadWorkSign',
  'fallenBranch',
] as const;
export type FurnitureKind = (typeof FURNITURE_KINDS)[number];

const STEEL = 0x8b908e;

const MODELS: Readonly<Record<FurnitureKind, (parts: Parts, options: BuildingOptions) => void>> = {
  meter(parts) {
    parts.metal.push(cylinder(0.11, 0.11, 3.9, 0, 0, 0, STEEL, 8), box(0.5, 0.95, 0.42, 0, 3.9, 0, 0x4d5558), cylinder(0.05, 0.25, 0.22, 0, 4.85, 0, 0x4d5558, 8));
  },
  hydrant(parts) {
    const feet = 1 / ftToM(1);
    // 模型的正面朝 −Z。
    parts.metal.push(createFireHydrantGeometry().scale(feet, feet, feet).rotateY(Math.PI));
  },
  mailbox(parts) {
    parts.metal.push(box(1.7, 3.2, 1.9, 0, 0.6, 0, 0x1f3f77), cylinder(0.85, 0.85, 1.9, 0, 3.4, 0, 0x1f3f77, 14));
    for (const [x, z] of [[-0.7, -0.8], [0.7, -0.8], [-0.7, 0.8], [0.7, 0.8]] as const) {
      parts.metal.push(box(0.15, 0.6, 0.15, x, 0, z, 0x1f3f77));
    }
  },
  bench(parts) {
    for (const z of [-0.5, 0, 0.5]) {
      parts.matte.push(block(-3, 3, 1.4, 1.5, z - 0.2, z + 0.2, 0x7a5636));
    }
    parts.matte.push(block(-3, 3, 1.9, 2.2, -0.85, -0.75, 0x7a5636), block(-3, 3, 2.35, 2.65, -0.95, -0.85, 0x7a5636));
    for (const x of [-2.6, 2.6]) {
      parts.metal.push(block(x - 0.1, x + 0.1, 0, 1.4, -0.6, 0.6, 0x24282a), block(x - 0.1, x + 0.1, 1.4, 2.7, -0.95, -0.75, 0x24282a));
    }
  },
  litterBin(parts, { detail }) {
    litterBin(parts, 0, 0, detail);
  },
  newsBoxes(parts) {
    ([[-1.7, 0x9c2f28], [0, 0x2f5a8a], [1.7, 0xc79b2c]] as const).forEach(([x, color]) => {
      parts.metal.push(box(1.45, 2.9, 1.2, x, 0.7, 0, color), box(0.9, 0.7, 0.9, x, 0, 0, 0x2a2d2f));
    });
  },
  bikeRack(parts) {
    parts.steel.push(cylinder(0.09, 0.09, 2.9, -1.1, 0, 0, STEEL, 8), cylinder(0.09, 0.09, 2.9, 1.1, 0, 0, STEEL, 8), box(2.3, 0.18, 0.18, 0, 2.8, 0, STEEL));
  },
  cafeTable(parts) {
    parts.metal.push(cylinder(1.1, 1.1, 0.1, 0, 2.4, 0, STEEL, 16), cylinder(0.08, 0.08, 2.4, 0, 0, 0, STEEL, 8));
    for (const x of [-1.8, 1.8]) {
      parts.metal.push(box(1.3, 0.1, 1.3, x, 1.5, 0, 0x35523f), box(0.1, 1.4, 1.3, x + Math.sign(x) * 0.6, 1.6, 0, 0x35523f));
    }
  },
  signal(parts, { lampsLit }) {
    parts.metal.push(cylinder(0.3, 0.42, 19, 0, 0, 0, STEEL, 12), box(15, 0.35, 0.35, -7.5, 18.2, 0, STEEL));
    for (const x of [-9, -14.4]) {
      parts.metal.push(box(1.3, 3.8, 1, x, 14.6, 0, 0x1b1d1e));
      parts.inside.push(glowing(box(0.9, 0.9, 0.02, x, 17.2, 0.52, 0xffffff), lampsLit ? [9, 0.6, 0.3] : [2.4, 0.2, 0.1]));
    }
  },
  signalPost(parts, { lampsLit }) {
    parts.metal.push(cylinder(0.2, 0.25, 10, 0, 0, 0, STEEL, 12), box(1.3, 3.6, 1, 0, 10, 0, 0x1b1d1e));
    parts.inside.push(glowing(box(0.9, 0.9, 0.02, 0, 12.4, 0.52, 0xffffff), lampsLit ? [9, 0.6, 0.3] : [2.4, 0.2, 0.1]));
  },
  fullSign(parts) {
    parts.metal.push(block(-4.5, 4.5, 1.2, 3, -0.1, 0.1, 0xb8382c), block(-4.4, -4.2, 0, 3.4, -0.4, 0.4, STEEL), block(4.2, 4.4, 0, 3.4, -0.4, 0.4, STEEL));
  },
  utilityPole(parts) {
    parts.matte.push(cylinder(0.4, 0.55, 38, 0, 0, 0, 0x5d4a38, 10), box(0.4, 0.4, 8, 0, 34, 0, 0x5d4a38));
  },
  roadWork(parts) {
    parts.metal.push(block(-4, 1.6, 0, 0.04, -5, 0, 0x5c5f60));
    parts.gravel.push(cylinder(0.3, 2.2, 1.8, 2.6, 0, 1.4, 0x6e5a41, 10));
  },
  roadWorkSign(parts) {
    parts.metal.push(box(0.15, 5, 0.15, 0, 0, 0, STEEL), box(2.8, 2.8, 0.1, 0, 2.6, 0.1, 0xe0761f));
  },
  fallenBranch(parts) {
    parts.matte.push(block(-7.5, 7.5, 0.4, 1.1, -0.4, 0.3, 0x5a4a38), block(-1, 7.5, 0.2, 2.6, -2.4, 2.4, 0x4b5f33));
  },
};

/** @param footAt 每一件腳下的高度 */
export function createStreetFurniture(items: readonly FurnitureItem[], options: BuildingOptions, footAt: (x: number, z: number) => number): Group {
  const parts = createParts();
  for (const { kind, x, z, headingDeg } of items) {
    const model = createParts();
    MODELS[kind](model, options);
    const turn = headingToRotationY(degToRad(headingDeg)) + Math.PI;
    addParts(parts, model, (piece) => piece.rotateY(turn).translate(x, footAt(x, z), z));
  }
  return assembleBuilding('streetFurniture', parts, { ...options, blocks: [] });
}
