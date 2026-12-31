// 5-1 的便利商店「ひのでマート」：玩家在日本看到的第一家店。各部分在 hinodeMart*.ts，這裡合起來、調玻璃。
import { Mesh, MeshPhysicalMaterial, Vector3, type Group } from 'three';
import { ftToM } from '../core/units';
import { storeFront } from './hinodeMartFront';
import { storeInterior } from './hinodeMartInterior';
import { BAND, STORE, TRANSOM } from './hinodeMartKit';
import { storeShell } from './hinodeMartShell';
import { storeWalk } from './hinodeMartWalk';
import { createSigns, type SignFace } from './japanSigns';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 整面都是落地玻璃，店裡要看得清楚：倒影比一般的店面淡，斜著看才亮起來。low 只映得到天空，再淡一點。 */
const GLASS = {
  low: { ior: 1.6, specularIntensity: 0.6, roughness: 0.1, opacity: 0.12 },
  high: { ior: 2.5, specularIntensity: 1, roughness: 0.05, opacity: 0.32 },
} as const;

/** 改玻璃的法線：上面那排氣窗微微仰著，映著天空，看得出有玻璃；底下的大片往下傾，映的是暗的停車場，貨架才看得清楚。 */
function clearGlass(store: Group, detail: BuildingOptions['detail']): Group {
  const glass = store.getObjectByName(`${store.name}:glass`);
  if (glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    glass.material.setValues(GLASS[detail]);
    const [positions, normals] = [glass.geometry.getAttribute('position'), glass.geometry.getAttribute('normal')];
    for (let index = 0; index < normals.count; index += 1) {
      const upper = positions.getY(index) > ftToM(TRANSOM);
      normals.setXYZ(index, ...new Vector3(0, upper ? 0.1 : -0.3, 1).normalize().toArray());
    }
  }
  return store;
}

export function createHinodeMart(options: BuildingOptions): Group {
  const parts = createParts();
  const faces: SignFace[] = [];
  storeFront(parts, faces, options);
  storeInterior(parts, faces, options);
  storeShell(parts, faces, options);
  storeWalk(parts, faces, options);
  const { half, back, top } = STORE;
  const store = assembleBuilding('hinodeMart', parts, {
    ...options,
    blocks: [
      { x0: -half, x1: half, front: 0, back, top },
      { x0: -half - BAND.side, x1: half + BAND.side, front: BAND.front, back: 0, base: BAND.low, top: BAND.high },
    ],
  });
  return clearGlass(store, options.detail).add(...createSigns('hinodeMart', faces, options));
}
