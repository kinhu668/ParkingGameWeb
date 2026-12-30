// 高頂廂型車的車身（快遞車與露營車共用）：鈑金一整圈（車頭、兩側、車尾）從門檻長到頂面的邊緣，再接引擎蓋、前擋、車頂。
import { PlaneGeometry, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { createPlate, merged, normalized, steps } from './carFittings';
import { smoothstep, spline } from './carShell';
import type { Place } from './carModelKit';
import type { CarModelPart, CarModelParts } from './carModelParts';
import type { Point3 } from './facetBuilder';
import {
  ARCH,
  AXLES_Z,
  cowlZM,
  createVanTail,
  FRONT_PLATE,
  headerZM,
  noseStations,
  onHood,
  onNose,
  onScreen,
  onSide,
  onLeft,
  onTop,
  SCREEN_M,
  SIDE_FRONT_Z,
  SILL_Y,
  topYM,
  type VanTail,
} from './vanShape';
import { Bodywork, cornerOn, createSheet, mirroredSheet, weave, type Corner, type Outline, type Pieces } from './vanSheet';
import { createVanWheel, type VanWheelStyle } from './vanWheel';

/** 側面的邊緣往頂面捲過去的圓角：引擎蓋邊與 A 柱是小的，車頂兩側又大又圓，到後端收成與車尾的角一樣大（TAIL_ROLL_M）。 */
const sideRollFor = (endZM: number): ((zM: number) => number) =>
  spline([[-2.5, 0.045], [-2, 0.045], [-1.25, 0.05], [-0.8, 0.12], [-0.3, 0.16], [endZM - 0.6, 0.16], [endZM, TAIL_ROLL_M]]);
const TAIL_ROLL_M = 0.1;
/** 輪拱以下與以上分開取樣（輪拱要很多站，上面不必）；接的地方重疊一點，不留縫。 */
const WAIST = { yM: 0.87, overlapM: 0.012 } as const;
/** A 柱的下端與上端：剛好是前擋的下角與上角。 */
const PILLAR_Z = [-2.107, -1.234] as const;

/** 一行鈑金：從下緣往上走到頂面的邊緣，再捲過圓角到頂面上。最後一個角就是頂面從哪裡開始。 */
function createColumn(wall: Place, u: number, levels: readonly number[], rollM: number, rolls: number): Corner[] {
  let crest: Point3 = wall(u, 1.2, 0);
  for (let pass = 0; pass < 8; pass += 1) {
    crest = wall(u, topYM(crest[0], crest[2]), 0);
  }
  const foot = cornerOn(wall, u, crest[1] - rollM);
  const { x, z } = cornerOn(wall, u, crest[1]).normal;
  const inM = rollM / Math.hypot(x, z);
  const brow = cornerOn(onTop, crest[0] - x * inM, crest[2] - z * inM);
  const ridge = foot.at.clone().set(...crest);
  return [
    // 引擎蓋旁邊的側面矮：超過的幾排擠在邊緣底下。
    ...levels.map((yM, index) => cornerOn(wall, u, Math.min(yM, foot.v - 0.006 * (levels.length - index)))),
    foot,
    ...steps(0, 1, rolls).slice(1).map((q): Corner => ({
      at: foot.at.clone().multiplyScalar((1 - q) ** 2).addScaledVector(ridge, 2 * q * (1 - q)).addScaledVector(brow.at, q * q),
      normal: foot.normal.clone().lerp(brow.normal, q).normalize(),
      u,
      v: foot.v + 1.6 * rollM * q,
    })),
  ];
}

/** 側面腰部以下：下緣是門檻，輪拱上方是輪拱的弧。 */
function createLowerSide(endZM: number, archSteps: number, shares: readonly number[]): readonly Corner[] {
  const zs = AXLES_Z.flatMap((axleZM) => [
    axleZM - ARCH.radiusM - 0.004,
    ...steps(0, Math.PI, archSteps).map((angleRad) => axleZM - ARCH.radiusM * Math.cos(angleRad)),
    axleZM + ARCH.radiusM + 0.004,
  ]);
  return createSheet(onSide, [SIDE_FRONT_Z, ...zs, -0.8, 0.2, endZM].sort((a, b) => a - b), (zM) => {
    const reachM = Math.min(...AXLES_Z.map((axleZM) => Math.abs(zM - axleZM)));
    const bottomY = reachM > ARCH.radiusM ? SILL_Y : ARCH.yM + Math.sqrt(ARCH.radiusM ** 2 - reachM ** 2);
    return shares.map((share) => bottomY + share * (WAIST.yM + WAIST.overlapM - bottomY));
  });
}

export interface VanShell {
  readonly tail: VanTail;
  readonly right: Bodywork;
  readonly left: Bodywork;
  readonly nose: Bodywork;
  readonly rear: Bodywork;
  readonly hood: Bodywork;
  /** 引擎蓋的邊緣（x、z），接在兩側葉子板的圓角上。 */
  readonly hoodOutline: Outline;
  readonly screen: Bodywork;
  readonly roof: Bodywork;
}

/** 還沒開門縫、開窗的整個車身。 */
export function createVanShell(rearZM: number, detail: VehicleDetail): VanShell {
  const high = detail === 'high';
  const tail = createVanTail(rearZM);
  const rolls = high ? 4 : 2;
  const across = steps(-1, 1, high ? 6 : 4);
  const xzOf = (column: readonly Corner[]): readonly [number, number] => [column.at(-1)?.at.x ?? 0, column.at(-1)?.at.z ?? 0];

  const sideLevels = high ? [WAIST.yM, 1.05, 1.07, 1.09, 1.25, 1.8] : [WAIST.yM, 1.04, 1.07, 1.1, 1.25];
  const sideZs = high
    ? [SIDE_FRONT_Z, -2.3, PILLAR_Z[0], -1.9, -1.67, -1.45, PILLAR_Z[1], -1, -0.75, -0.45, 0, 1, 1.9, 2.4, tail.sideEndZM]
    : [SIDE_FRONT_Z, PILLAR_Z[0], -1.67, PILLAR_Z[1], -0.8, 0, 1.4, tail.sideEndZM];
  const sideRollM = sideRollFor(tail.sideEndZM);
  const sideColumns = sideZs.map((zM) => ({ zM, column: createColumn(onSide, zM, sideLevels, sideRollM(zM), rolls) }));
  const right = [...(high ? createLowerSide(tail.sideEndZM, 14, [0, 0.2, 0.8, 1]) : createLowerSide(tail.sideEndZM, 7, [0, 0.45, 1])), ...weave(sideColumns.map(({ column }) => column))];

  const noseUs = noseStations(detail);
  // 車頭與車尾的鈑金只到保險桿後面，再往下看不見。
  const noseColumn = (alongM: number): Corner[] => createColumn(onNose, alongM, [0.6, 0.88], 0.045, rolls);
  const noseColumns = [...noseUs.slice(1).reverse().map((alongM) => -alongM), ...noseUs].map(noseColumn);

  const cornerUs = steps(tail.faceM, tail.endM, high ? 4 : 2).slice(1);
  const tailColumn = (alongM: number): Corner[] => {
    const rollM = TAIL_ROLL_M - 0.03 * (1 - smoothstep((Math.abs(alongM) - tail.faceM) / (tail.endM - tail.faceM)));
    // 與側面在同樣的高度分段，車角的接縫才對得起來。
    return createColumn(tail.place, alongM, high ? [0.56, WAIST.yM, 1.25, 1.8] : [0.56, WAIST.yM, 1.25], rollM, rolls);
  };
  const doorColumns = across.map((share) => tailColumn(share * tail.faceM));
  const cornerColumns = cornerUs.map(tailColumn);

  // 頂面：左右兩條邊之間一排一排拉過去，邊緣的點與側面共用。
  const spread = (place: Place, halfM: number, vAt: (xM: number) => number): Corner[] =>
    across.map((share) => cornerOn(place, share * halfM, vAt(share * halfM)));
  const between = (fromZM: number, toZM: number): (readonly [number, number])[] =>
    sideColumns.filter(({ zM }) => zM >= fromZM && zM <= toZM).map(({ column }) => xzOf(column));
  const hoodEdge = [...noseUs.map((alongM) => xzOf(noseColumn(alongM))), ...between(SIDE_FRONT_Z, PILLAR_Z[0]).slice(1)];
  const hoodRows = hoodEdge.map(([xM, zM]) => spread(onHood, xM, () => zM));
  const screenRows = between(...PILLAR_Z).map(([xM, zM]) => {
    const upM = (SCREEN_M * (zM - cowlZM(xM))) / (headerZM(xM) - cowlZM(xM));
    return spread(onScreen, xM, () => upM);
  });
  const roofRows = [...between(PILLAR_Z[1], tail.sideEndZM), ...cornerColumns.slice(0, -1).reverse().map(xzOf)].map(([xM, zM]) => {
    const bow = 1 - smoothstep((zM - PILLAR_Z[1]) / 0.7);
    return spread(onTop, xM, (x) => zM + bow * (headerZM(x) - headerZM(xM)));
  });

  return {
    tail,
    right: new Bodywork(onSide, right, detail),
    left: new Bodywork(onLeft, mirroredSheet(right), detail),
    nose: new Bodywork(onNose, weave(noseColumns), detail),
    rear: new Bodywork(tail.place, weave([...cornerUs.map((u) => tailColumn(-u)).reverse(), ...doorColumns, ...cornerColumns]), detail),
    hood: new Bodywork(onHood, weave(hoodRows), detail),
    hoodOutline: [...hoodEdge, ...hoodEdge.slice(1).reverse().map(([xM, zM]) => [-xM, zM] as const)],
    screen: new Bodywork(onScreen, weave(screenRows), detail),
    roof: new Bodywork(onTop, weave([...roofRows, doorColumns.map((column) => column.at(-1) ?? cornerOn(onTop, 0, 0))]), detail),
  };
}

/** 看不見的一小片玻璃，藏在駕駛座後面：著色器照著全部玻璃的範圍算座椅的位置（cabSeats.ts），這裡是駕駛室的後壁。 */
const createCabinMark = (): BufferGeometry => new PlaneGeometry(0.01, 0.01).translate(0, 1.6, -0.72);

/** 加工完的車身、配件、輪子、車牌（rearPlate：後車牌的牌面中心）依材質分區併起來。 */
export function assembleVan(shell: VanShell, extras: Pieces, wheel: VanWheelStyle, rearPlate: Point3, detail: VehicleDetail): CarModelParts {
  const [plateX, plateY, plateZ] = rearPlate;
  const plates = (text: string): ReturnType<typeof createPlate>[] => {
    const rear = createPlate(text, plateY, plateZ, 1);
    return [createPlate(text, FRONT_PLATE.yM, FRONT_PLATE.zM, -1), { plate: rear.plate.translate(plateX, 0, 0), text: rear.text.translate(plateX, 0, 0) }];
  };
  const { right, left, nose, rear, hood, screen, roof } = shell;
  const byPart = new Map<CarModelPart, BufferGeometry[]>([
    ['plate', plates('').map(({ plate }) => plate)],
    ['glass', [normalized(createCabinMark())]],
  ]);
  for (const [part, geometry] of [...[right, left, nose, rear, hood, screen, roof].flatMap((work) => work.finish()), ...extras]) {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  return {
    body: new Map([...byPart].map(([part, geometries]) => [part, merged(geometries)])),
    wheel: createVanWheel(wheel, detail),
    plateText: (text) => merged(plates(text).map((plate) => plate.text)),
  };
}
