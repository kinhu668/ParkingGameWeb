// 四門渦輪房車（1990 年代末的日系拉力車）：滿是開口的保險桿、外擴的葉子板、立得高高的尾翼。
import type { CarBuilder, CarPaint } from '../carMesh';
import { PLAYER_CARS } from '../playerCars';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { COARSE_GRAIN, FINE_GRAIN, Skin, type Grain } from './panels';
import { cast } from './surface';
import { buildFrontBumper, buildRearBumper, buildRearLip, buildSkirt } from './turbosedanBumpers';
import { buildTurbosedanInside } from './turbosedanInside';
import { turbosedanLines } from './turbosedanLines';
import { buildTurbosedanNose } from './turbosedanNose';
import { buildBonnet, buildQuarters, buildTurbosedanBody } from './turbosedanPanels';
import { turbosedanField } from './turbosedanShape';
import { buildTurbosedanTail } from './turbosedanTail';
import {
  buildTurbosedanSingles,
  buildTurbosedanTrim,
  createTurbosedanMirrors,
} from './turbosedanTrim';
import { buildTurbosedanWing } from './turbosedanWing';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  red: { color: 0x900610, roughness: 0.45, metalness: 0 },
  white: { color: 0xeceae4, roughness: 0.5, metalness: 0 },
  blue: { color: 0x0f3f9e, roughness: 0.42, metalness: 0.3 },
};

/** 這台車的起伏多（輪眉、腰線、燈的缺口）：比共用的切粗一點點，看不出差別，三角形少三成。 */
const GRAIN: Grain = { ...FINE_GRAIN, edgeM: 0.07, turnRad: 0.12, finestM: 0.007 };

export const createTurbosedan: CarBuilder = (detail, look) => {
  const car = PLAYER_CARS.turbosedan;
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`turbosedan 沒有這種漆色：${look.paint}`);
  }
  const materials = createHeroMaterials(paint, look.lampsOn);
  const skin = new Skin(turbosedanField, detail === 'high' ? GRAIN : COARSE_GRAIN);
  const lines = turbosedanLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildTurbosedanBody(skin, lines, body);
    const openings = buildFrontBumper(skin, lines, body);
    buildTurbosedanNose(skin, lines, openings, body, look.lampsOn);
    buildTurbosedanTail(skin, lines, body);
    buildRearBumper(skin, lines, body);
    buildSkirt(skin, lines, body);
    buildTurbosedanTrim(skin, lines, body);
    buildTurbosedanInside(car, skin, lines, body);
  });
  buildBonnet(skin, lines, body);
  buildQuarters(skin, lines, body);
  buildRearLip(skin, body);
  buildTurbosedanWing(body, skin.fine);
  buildTurbosedanSingles(skin, body);
  const mirrors = createTurbosedanMirrors(car, materials.paint, skin.fine);
  const ray = new Float64Array(6);
  return assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'fiveTwin',
    cabin: CABIN_STYLES.turbosedan,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.914, yM: 0.899 },
      header: { zM: -0.245, yM: 1.295 },
      rear: { zM: 1.084, yM: 1.324 },
      sillYM: 0.88,
      floorYM: 0.235,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM, zM, 1, 0, 0]);
        return cast(turbosedanField, ray, 0.7) - 0.05;
      },
    },
  });
};
