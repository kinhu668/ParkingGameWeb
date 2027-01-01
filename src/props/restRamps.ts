// 5-7 深夜休息站上空的三條高架匝道：一圈一圈繞著停車場，在不同的高度往不同的方向去。
// 路線在 restRampLines.ts，橋面 restRampDeck.ts，橋墩 restRampPiers.ts，燈柱與牌子 restRampThings.ts，車 restRampTraffic.ts，光 restRampLight.ts。
// 單位是公尺，關卡的座標：不用換算。全部在場地光的範圍外，自己帶著亮度（materials/nightConcrete.ts），所以不投影也不受影。
import { Group, Mesh, MeshBasicMaterial, MeshNormalMaterial, NoBlending, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNightConcrete } from '../materials/nightConcrete';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import { createSigns, type SignFace } from './japanSigns';
import { decks } from './restRampDeck';
import type { RampParts } from './restRampKit';
import { rampGlows, shine } from './restRampLight';
import { piers } from './restRampPiers';
import { lampsAndSigns } from './restRampThings';
import { traffic } from './restRampTraffic';
import type { BuildingOptions } from './storefrontKit';

export function createRestRamps(options: BuildingOptions): Group {
  const { detail, lampsLit } = options;
  const parts: RampParts = { under: [], over: [], glow: [], clear: [] };
  const faces: SignFace[] = [];
  decks(parts, detail);
  piers(parts, detail);
  lampsAndSigns(parts, faces, detail);

  const glows = rampGlows(traffic(parts));
  const lit = (pieces: readonly BufferGeometry[], from: typeof glows.over): BufferGeometry[] => pieces.map((piece) => shine(piece, from, lampsLit));
  const mesh = (kind: string, pieces: readonly BufferGeometry[], material: Material): Mesh => {
    const made = new Mesh(mergeGeometries([...pieces]), material);
    made.name = `restRamps:${kind}`;
    // 被車與店擋住的像素不要算。
    made.renderOrder = DRAW_ORDER.backdrop;
    return made;
  };
  const body = mesh('inside', [...lit(parts.under, glows.under), ...lit(parts.over, glows.over), ...parts.glow], createNightConcrete(detail));
  body.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  const clear = mesh('glass', lit(parts.clear, glows.over), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false }));
  clear.userData[SKIP_AMBIENT_OCCLUSION] = true;

  const group = new Group();
  group.name = 'restRamps';
  return group.add(body, clear, ...createSigns('restRamps', faces, options));
}
