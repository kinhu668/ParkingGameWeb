// 中置引擎的輕型敞篷車（1990 年代初的日本 K-car）：短短的楔形車頭、門後的進氣口、又高又圓的車尾，軟篷收在座椅後面。
import { MeshStandardMaterial } from 'three';
import type { CarBuilder, CarPaint } from '../carMesh';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { buildKeiroadsterBumpers } from './keiroadsterBumpers';
import { buildKeiroadsterInside } from './keiroadsterInside';
import { buildKeiroadsterLamps } from './keiroadsterLamps';
import { keiroadsterLines } from './keiroadsterLines';
import { createKeiroadsterMirrors } from './keiroadsterMirrors';
import { buildKeiroadsterOpen } from './keiroadsterOpen';
import { buildKeiroadsterBody } from './keiroadsterPanels';
import { keiroadsterField } from './keiroadsterShape';
import { buildKeiroadsterSingles, buildKeiroadsterTrim } from './keiroadsterTrim';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  yellow: { color: 0xe8ad00, roughness: 0.45, metalness: 0 },
  red: { color: 0x900610, roughness: 0.45, metalness: 0 },
  silver: { color: 0x9a9da1, roughness: 0.4, metalness: 0.6 },
};

/** 車門內側上緣的高度：比最低的那一段腰線（後視鏡旁邊）再高一點，藏在黑飾條後面。 */
const SILL_Y_M = 0.75;

export const createKeiroadster: CarBuilder = (car, detail, look) => {
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`keiroadster 沒有這種漆色：${look.paint}`);
  }
  const coats = createHeroMaterials(paint, look.lampsOn);
  // 沒有車頂的頂篷：門頂底下的襯和車艙一樣是黑的。也沒有飾條：accent 是大燈裡銀白的反光面。
  const materials = {
    ...coats,
    headliner: coats.cabinTrim,
    accent: new MeshStandardMaterial({ color: 0xe9ebec, roughness: 0.35, metalness: 0.15 }),
  };
  const skin = new Skin(keiroadsterField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = keiroadsterLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildKeiroadsterBody(skin, lines, body);
    buildKeiroadsterBumpers(skin, lines, body);
    buildKeiroadsterLamps(skin, lines, body);
    buildKeiroadsterTrim(skin, lines, body);
    buildKeiroadsterInside(car, skin, lines, body);
  });
  buildKeiroadsterOpen(skin, lines, body);
  buildKeiroadsterSingles(car, skin, body);
  const ray = new Float64Array(6);
  /** 車身的外皮在這個高度離中線多遠。 */
  const skinAt = (yM: number, zM: number): number => {
    ray.set([0, yM, zM, 1, 0, 0]);
    return cast(keiroadsterField, ray, 0.7);
  };
  return assembleHero(car, detail, paint, materials, body, createKeiroadsterMirrors(coats.paint, skin.fine), {
    rim: 'steelHoles',
    cabin: CABIN_STYLES.keiroadster,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.76, yM: 0.79 },
      header: { zM: -0.115, yM: 1.125 },
      rear: { zM: 0.62, yM: 1.1 },
      sillYM: SILL_Y_M,
      floorYM: 0.21,
      // 門板由窗台幾乎筆直往下，車身在中間鼓出來的那一點不跟。
      halfWidthM: (yM, zM) => Math.min(skinAt(yM, zM) - 0.05, skinAt(SILL_Y_M, zM) - 0.05 + 0.06 * Math.max(SILL_Y_M - yM, 0)),
    },
  });
};
