// 雙門四驅跑車（1990 年代末的日系高性能轎跑）：四顆圓尾燈、大尾翼、鼓起來的後輪拱。
import type { CarBuilder, CarPaint } from '../carMesh';
import { PLAYER_CARS } from '../playerCars';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { buildGtcoupeInside } from './gtcoupeInside';
import { gtcoupeLines } from './gtcoupeLines';
import { buildGtcoupeNose } from './gtcoupeNose';
import { buildGtcoupeBody, buildGtcoupeQuarters } from './gtcoupePanels';
import { gtcoupeField } from './gtcoupeShape';
import { buildGtcoupeTail, buildGtcoupeTailSides } from './gtcoupeTail';
import { buildGtcoupeSingles, buildGtcoupeTrim, createGtcoupeMirrors } from './gtcoupeTrim';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  blue: { color: 0x0a2f8c, roughness: 0.42, metalness: 0.35 },
  purple: { color: 0x2a1238, roughness: 0.4, metalness: 0.5 },
  silver: { color: 0xb5b9bb, roughness: 0.4, metalness: 0.6 },
};

export const createGtcoupe: CarBuilder = (detail, look) => {
  const car = PLAYER_CARS.gtcoupe;
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`gtcoupe 沒有這種漆色：${look.paint}`);
  }
  const materials = createHeroMaterials(paint, look.lampsOn);
  const skin = new Skin(gtcoupeField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = gtcoupeLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildGtcoupeBody(skin, lines, body);
    buildGtcoupeNose(skin, lines, body, look.lampsOn);
    buildGtcoupeTail(skin, lines, body);
    buildGtcoupeTrim(skin, body);
    buildGtcoupeInside(skin, lines, body);
  });
  buildGtcoupeQuarters(skin, lines, body);
  buildGtcoupeTailSides(skin, body);
  buildGtcoupeSingles(skin, body);
  const mirrors = createGtcoupeMirrors(car, skin, lines, body, materials.paint);
  const ray = new Float64Array(6);
  return assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'sixSpoke',
    cabin: CABIN_STYLES.gtcoupe,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.85, yM: 0.97 },
      header: { zM: -0.259, yM: 1.278 },
      rear: { zM: 0.893, yM: 1.276 },
      sillYM: 0.926,
      floorYM: 0.235,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM, zM, 1, 0, 0]);
        return cast(gtcoupeField, ray, 0.75) - 0.05;
      },
    },
  });
};
