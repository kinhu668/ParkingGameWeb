// 街上的設備（SitePlan.furniture）：咪錶、消防栓、郵筒、長椅、垃圾桶、報箱、腳踏車架、紅綠燈。
// 單位是英尺，每一件的本地座標同 storefrontKit.ts：正面朝 +Z、y = 0 是人行道的頂面；擺到定位之後依材質合成一組。
import type { Group } from 'three';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import type { FurnitureItem } from '../sites/sitePlan';
import { createFireHydrantGeometry } from './fireHydrant';
import { glowing } from './interiorKit';
import { block, box, cylinder } from './partShapes';
import { addParts, assembleBuilding, createParts, litterBin, type BuildingOptions, type Parts } from './storefrontKit';

export type FurnitureKind = 'meter' | 'hydrant' | 'mailbox' | 'bench' | 'litterBin' | 'newsBoxes' | 'bikeRack' | 'signal';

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
  signal(parts, { lampsLit }) {
    parts.metal.push(cylinder(0.3, 0.42, 19, 0, 0, 0, STEEL, 12), box(0.35, 0.35, 15, 0, 18.2, 7.5, STEEL));
    for (const z of [9, 14.4]) {
      parts.metal.push(box(1.3, 3.8, 1, 0, 14.6, z, 0x1b1d1e));
      parts.inside.push(glowing(box(0.02, 0.9, 0.8, 0.52, 17.2, z, 0xffffff), lampsLit ? [9, 0.6, 0.3] : [2.4, 0.2, 0.1]));
    }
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
