// 三門掀背車（1990 年代的日系小鋼砲）：矮而寬的四方車尾、車頂尾翼、整片無框的後擋。
import type { CarBuilder, CarPaint } from '../carMesh';
import { PLAYER_CARS } from '../playerCars';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { buildHothatchInside } from './hothatchInside';
import { buildHothatchNose } from './hothatchNose';
import { buildHothatchBody, buildHothatchShells, hothatchLines } from './hothatchPanels';
import { hothatchField } from './hothatchShape';
import { buildHothatchTail } from './hothatchTail';
import { buildHothatchSingles, buildHothatchTrim, createHothatchMirrors } from './hothatchTrim';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  white: { color: 0xeceae4, roughness: 0.5, metalness: 0 },
  yellow: { color: 0xe0a90c, roughness: 0.45, metalness: 0 },
  black: { color: 0x0b0c0e, roughness: 0.45, metalness: 0 },
};

export const createHothatch: CarBuilder = (detail, look) => {
  const car = PLAYER_CARS.hothatch;
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`hothatch 沒有這種漆色：${look.paint}`);
  }
  const materials = createHeroMaterials(paint, look.lampsOn);
  const skin = new Skin(hothatchField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = hothatchLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildHothatchBody(skin, lines, body);
    buildHothatchNose(skin, lines, body, look.lampsOn);
    buildHothatchTail(skin, lines, body);
    buildHothatchTrim(skin, lines, body);
    buildHothatchInside(car, skin, lines, body);
  });
  buildHothatchShells(skin, lines, body);
  buildHothatchSingles(skin, body);
  const mirrors = createHothatchMirrors(car, skin, lines, body, materials.accent);
  const ray = new Float64Array(6);
  const mesh = assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'sevenSpoke',
    cabin: CABIN_STYLES.hothatch,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.933, yM: 0.881 },
      header: { zM: -0.131, yM: 1.263 },
      rear: { zM: 1.249, yM: 1.316 },
      sillYM: 0.859,
      floorYM: 0.2,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM, zM, 1, 0, 0]);
        return cast(hothatchField, ray, 0.7) - 0.05;
      },
    },
  });
  // 深色的那一層先畫，玻璃上的倒影才不會跟著變暗。
  mesh.root.getObjectByName('body:smoke')!.renderOrder = -1;
  return mesh;
};
