// 雙座轉子跑車（1990 年代日系斜背跑車的最後一版）：沒有一條直線的低車身、藏在引擎蓋裡的頭燈、整條亮黑的尾燈。
import { DoubleSide, Matrix4, MeshStandardMaterial } from 'three';
import type { CarBuilder, CarPaint } from '../carMesh';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, createLamp, INDICATOR_COLOR, type HeroPart } from './finish';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { buildRotaryInside } from './rotaryInside';
import { rotaryLines } from './rotaryLines';
import { buildRotaryLip, buildRotaryNose } from './rotaryNose';
import { buildRotaryBody, buildRotaryQuarters } from './rotaryPanels';
import { buildRotaryPopups } from './rotaryPopups';
import { RIDE_M, rotaryField } from './rotaryShape';
import { buildRotaryLock, buildRotaryTail } from './rotaryTail';
import { buildRotarySingles, buildRotaryTrim, createRotaryMirrors } from './rotaryTrim';
import { buildRotaryWing } from './rotaryWing';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  yellow: { color: 0xddb405, roughness: 0.45, metalness: 0 },
  red: { color: 0x9c0710, roughness: 0.45, metalness: 0 },
  white: { color: 0xeceae4, roughness: 0.5, metalness: 0 },
};

/** 保險桿上的反光片：沒有燻黑的罩子，比尾燈鮮紅。 */
const REFLECTOR_COLOR = 0xa80d12;

export const createRotary: CarBuilder = (car, detail, look) => {
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`rotary 沒有這種漆色：${look.paint}`);
  }
  const coats = createHeroMaterials(paint, look.lampsOn);
  const materials = {
    ...coats,
    // 車頂與窗柱的襯是深灰色的，和門板一樣。
    headliner: coats.cabinTrim,
    // 下巴是半亮的黑漆：一般的黑塑膠在路燈下是灰的，和柏油分不開。
    accent: new MeshStandardMaterial({ color: 0x050607, roughness: 0.3, shadowSide: DoubleSide }),
    // 反光片與沒打的方向燈都不亮：晚上車尾只有四顆紅的圓燈亮著。
    fog: createLamp(REFLECTOR_COLOR, 0, 0),
    indicator: createLamp(INDICATOR_COLOR, 0, 0),
  };
  const skin = new Skin(rotaryField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = rotaryLines(skin);
  const body = new Buckets<HeroPart>();
  body.moved(new Matrix4().makeTranslation(0, RIDE_M, 0), () => {
    body.mirrored(() => {
      buildRotaryBody(skin, lines, body);
      buildRotaryNose(skin, lines, body, look.lampsOn);
      buildRotaryPopups(skin, lines, body, look.lampsOn);
      buildRotaryTail(skin, lines, body);
      buildRotaryWing(body.of('paint'), skin.fine);
      buildRotaryTrim(skin, body);
      buildRotaryInside(skin, lines, body);
    });
    buildRotaryQuarters(skin, lines, body);
    buildRotaryLip(skin, lines, body);
    buildRotaryLock(skin, body);
    buildRotarySingles(car, skin, body);
  });
  const ray = new Float64Array(6);
  return assembleHero(car, detail, paint, materials, body, createRotaryMirrors(car, skin, materials.paint), {
    rim: 'fiveSpoke',
    cabin: CABIN_STYLES.rotary,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.745, yM: 0.845 },
      header: { zM: -0.074, yM: 1.157 },
      rear: { zM: 0.815, yM: 1.167 },
      sillYM: 0.838,
      floorYM: 0.225,
      halfWidthM: (yM, zM) => {
        ray.set([0, yM - RIDE_M, zM, 1, 0, 0]);
        return cast(rotaryField, ray, 0.75) - 0.05;
      },
    },
  });
};
