// 敞篷雙座跑車（2000 年前後的日系小跑車）：長引擎蓋、短車尾，軟篷收在座椅後面。
import type { CarBuilder, CarPaint } from '../carMesh';
import { PLAYER_CARS } from '../playerCars';
import { assembleHero } from './assemble';
import { Buckets } from './bucket';
import { CABIN_STYLES } from './cabin';
import { createHeroMaterials, type HeroPart } from './finish';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { buildSofttopBumpers } from './softtopBumpers';
import { buildSofttopInside } from './softtopInside';
import { buildSofttopNose } from './softtopNose';
import { buildSofttopOpen } from './softtopOpen';
import { buildSofttopBody, buildSofttopQuarters, softtopLines } from './softtopPanels';
import { softtopField } from './softtopShape';
import { buildSofttopTail } from './softtopTail';
import {
  buildSofttopExhaust,
  buildSofttopSingles,
  buildSofttopTrim,
  createSofttopMirrors,
} from './softtopTrim';
import { cast } from './surface';

const PAINTS: Readonly<Record<string, CarPaint>> = {
  yellow: { color: 0xe0a800, roughness: 0.45, metalness: 0 },
  red: { color: 0x900610, roughness: 0.45, metalness: 0 },
  silver: { color: 0x9a9da1, roughness: 0.4, metalness: 0.6 },
};
/** 車門內側上緣的高度；再往上車身就往裡收了，內裝的寬度都照這個高度算。 */
const SILL_Y_M = 0.836;

export const createSofttop: CarBuilder = (detail, look) => {
  const car = PLAYER_CARS.softtop;
  const paint = PAINTS[look.paint];
  if (!paint) {
    throw new Error(`softtop 沒有這種漆色：${look.paint}`);
  }
  const coats = createHeroMaterials(paint, look.lampsOn);
  // 沒有車頂的頂篷；門頂底下的襯和車艙一樣是黑的。
  const materials = { ...coats, headliner: coats.cabinTrim };
  const skin = new Skin(softtopField, detail === 'high' ? FINE_GRAIN : COARSE_GRAIN);
  const lines = softtopLines(skin);
  const body = new Buckets<HeroPart>();
  body.mirrored(() => {
    buildSofttopBody(skin, lines, body);
    buildSofttopBumpers(skin, lines, body);
    buildSofttopNose(skin, lines, body);
    buildSofttopTail(skin, lines, body);
    buildSofttopTrim(skin, body);
    buildSofttopExhaust(body, skin.fine);
    buildSofttopInside(car, skin, body);
  });
  buildSofttopQuarters(skin, lines, body);
  buildSofttopOpen(skin, body);
  buildSofttopSingles(car, skin, body);
  const mirrors = createSofttopMirrors(car, materials.accent, skin.fine);
  const ray = new Float64Array(6);
  /** 車身的外皮在這個高度離中線多遠。 */
  const skinAt = (yM: number, zM: number): number => {
    ray.set([0, yM, zM, 1, 0, 0]);
    return cast(softtopField, ray, 0.7);
  };
  return assembleHero(car, detail, paint, materials, body, mirrors, {
    rim: 'tenSpoke',
    cabin: CABIN_STYLES.softtop,
    lampsOn: look.lampsOn,
    shape: {
      cowl: { zM: -0.545, yM: 0.875 },
      header: { zM: -0.03, yM: 1.208 },
      rear: { zM: 0.85, yM: 1.2 },
      sillYM: SILL_Y_M,
      floorYM: 0.24,
      // 門板由窗台幾乎筆直往下：車身在中間鼓出五到十公分，照著鼓的話門板會和上面的布、扶手互相穿過。
      // 窗柱的腳往前看真正的高度，儀表板的前角才不會從葉子板穿出來。
      halfWidthM: (yM, zM) => {
        const wall = Math.min(
          skinAt(Math.min(yM, SILL_Y_M + 0.006), zM) - 0.05,
          skinAt(SILL_Y_M, zM) - 0.05 + 0.06 * (SILL_Y_M - yM),
        );
        return zM < -0.42 ? Math.min(wall, skinAt(yM, zM) - 0.06) : wall;
      },
    },
  });
};
