// 水平對臥四門房車（2000 年代中期的日系拉力車）：引擎蓋上的大進氣口、水滴形的大燈、箱形的高尾翼、金色輪圈。
import { MeshLambertMaterial, MeshStandardMaterial } from 'three';
import type { CarBuilder, CarPaint } from '../carMesh';
import { PLAYER_CARS } from '../playerCars';
import { assembleHero } from './assemble';
import { buildFrontBumper, buildRearBumper, buildSkirt } from './boxersedanBumpers';
import { buildBoxersedanInside } from './boxersedanInside';
import { boxersedanLines } from './boxersedanLines';
import { buildMirrorArm, createBoxersedanMirrors } from './boxersedanMirrors';
import { buildBoxersedanNose } from './boxersedanNose';
import { buildBoxersedanBody, buildQuarters } from './boxersedanPanels';
import { boxersedanField } from './boxersedanShape';
import { buildBoxersedanTail } from './boxersedanTail';
import { buildBoxersedanSingles, buildBoxersedanTrim } from './boxersedanTrim';
import { buildBoxersedanWing } from './boxersedanWing';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { COARSE_GRAIN, FINE_GRAIN, Skin, type Grain } from './panels';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  blue: { color: 0x0b2f9e, roughness: 0.42, metalness: 0.35 },
  white: { color: 0xeceae4, roughness: 0.5, metalness: 0 },
  black: { color: 0x0b0c0e, roughness: 0.4, metalness: 0.2 },
};

/** 頭燈的燈殼：霧面的銀，不像鍍鉻那樣照出整片黑的車庫。 */
const LAMP_SHELL = { color: 0xa9aba6, roughness: 0.36, metalness: 0.7 } as const;
/** 前下唇的黑沒有高光：太陽下只要有一點光澤，整條唇就變成灰的。 */
const LIP_BLACK = { color: 0x0b0c0d } as const;
/** 這台車的面都很圓：比共用的切粗一點點，看不出差別，三角形少三成。 */
const GRAIN: Grain = { ...FINE_GRAIN, edgeM: 0.07, turnRad: 0.12, finestM: 0.007 };

export const createBoxersedan: CarBuilder = (detail, look) => {
  const car = PLAYER_CARS.boxersedan;
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`boxersedan 沒有這種漆色：${look.paint}`);
  }
  // 這台車沒有第二種漆：那個材質拿來做頭燈裡銀色的燈殼。
  const materials = {
    ...createHeroMaterials(paint, look.lampsOn),
    accent: new MeshStandardMaterial(LAMP_SHELL),
    gloss: new MeshLambertMaterial(LIP_BLACK),
  };
  const skin = new Skin(boxersedanField, detail === 'high' ? GRAIN : COARSE_GRAIN);
  const lines = boxersedanLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildBoxersedanBody(skin, lines, body);
    const openings = buildFrontBumper(skin, lines, body);
    buildBoxersedanNose(skin, lines, openings, body, look.lampsOn);
    buildBoxersedanTail(skin, lines, body);
    buildRearBumper(skin, lines, body);
    buildSkirt(skin, body);
    buildBoxersedanTrim(skin, lines, body);
    buildMirrorArm(body.of('trim'), skin.fine);
    buildBoxersedanInside(car, skin, lines, body);
  });
  buildQuarters(skin, lines, body);
  buildBoxersedanWing(body, skin.fine);
  buildBoxersedanSingles(skin, body);
  const mirrors = createBoxersedanMirrors(car, materials.paint, skin.fine);
  const ray = new Float64Array(6);
  return assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'meshTen',
    cabin: CABIN_STYLES.boxersedan,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.873, yM: 0.916 },
      header: { zM: -0.216, yM: 1.289 },
      rear: { zM: 1.144, yM: 1.307 },
      sillYM: 0.93,
      floorYM: 0.235,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM, zM, 1, 0, 0]);
        return cast(boxersedanField, ray, 0.7) - 0.05;
      },
    },
  });
};
