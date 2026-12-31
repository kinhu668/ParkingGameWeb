// 三門掀背車（1980 年代的日系小跑車）：白／紅色的上半、黑色的下半、跳燈。
import type { CarBuilder, CarPaint } from '../carMesh';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { buildLiftbackBumpers } from './liftbackBumpers';
import { buildLiftbackInside } from './liftbackInside';
import { buildLiftbackNose } from './liftbackNose';
import {
  buildLiftbackBody,
  buildLiftbackQuarters,
  liftbackLines,
  STRIPE,
} from './liftbackPanels';
import { liftbackField } from './liftbackShape';
import { buildLiftbackTail } from './liftbackTail';
import { buildLiftbackSingles, buildLiftbackTrim, createLiftbackLettering, createLiftbackMirrors } from './liftbackTrim';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  panda: { color: 0xeceae4, roughness: 0.5, metalness: 0 },
  red: { color: 0x900610, roughness: 0.45, metalness: 0 },
};
const LOWER_COLOR = 0x0c0d0f;

export const createLiftback: CarBuilder = (car, detail, look) => {
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`liftback 沒有這種漆色：${look.paint}`);
  }
  const materials = createHeroMaterials(paint, look.lampsOn, { color: LOWER_COLOR, ...STRIPE });
  const skin = new Skin(liftbackField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = liftbackLines(skin, car);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildLiftbackBody(skin, lines, body);
    buildLiftbackNose(car, skin, lines, body, look.lampsOn);
    buildLiftbackTail(skin, lines, body);
    buildLiftbackBumpers(car, skin, body);
    buildLiftbackTrim(car, skin, lines, body);
    buildLiftbackInside(car, skin, lines, body);
  });
  buildLiftbackQuarters(skin, lines, body);
  buildLiftbackSingles(car, skin, body);
  const mirrors = createLiftbackMirrors(car, skin, body, materials.trim);
  const ray = new Float64Array(6);
  const mesh = assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'eightSpoke',
    cabin: CABIN_STYLES.liftback,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.766, yM: 0.911 },
      header: { zM: -0.212, yM: 1.233 },
      rear: { zM: 1.003, yM: 1.241 },
      sillYM: 0.86,
      floorYM: 0.24,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM, zM, 1, 0, 0]);
        return cast(liftbackField, ray, 0.7) - 0.05;
      },
    },
  });
  if (car.japan !== undefined && look.paint === 'panda') {
    mesh.root.add(createLiftbackLettering(skin));
  }
  return mesh;
};
