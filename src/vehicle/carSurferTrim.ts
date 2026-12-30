// 衝浪客老休旅車的外裝：水箱罩與圓頭燈、鍍鉻保險桿、木紋板與它的淺色木框、直立的尾燈、後視鏡、門把、雨刷、車底。
import { Color, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { box, createBeamGeometry, merged, steps } from './carFittings';
import { bothSides, createQuadPatch, type Place } from './carModelKit';
import { carModelDimsM } from './carModels';
import {
  archHalfM,
  archPath,
  B_PILLAR_Z,
  BELT_Y,
  C_PILLAR_Z,
  FRONT_DOOR_Z,
  GRILLE,
  NOSE_Z,
  onSide,
  onTail,
  TAIL_Z,
  WHEEL,
  WOOD,
  type Piece,
} from './carSurferBody';
import { blockOf, boss, dyed, moulding, outwardAt, seam, sheet, softened, tube, type Quad, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';

const DIMS = carModelDimsM('surfer');
const FRONT_Z = -DIMS.lengthM / 2;
/** 後保險桿的後緣。 */
const REAR_BUMPER_Z = 2.042;
/** 兩塊車牌：前面鎖在保險桿上（字剛好在碰撞盒的車頭），後面在尾門的木紋板中間。 */
export const PLATES = { front: { yM: 0.555, zM: FRONT_Z + 0.001 }, rear: { yM: 0.735, zM: TAIL_Z + 0.016 } };

/** 立在 z 平面上的一圈：中心 (x, y)、半徑、往外（車頭是 −Z）多少。 */
function ring([x, y]: Uv, radiusM: number, outM: number, segments: number): Point3[] {
  return steps(0, 2 * Math.PI, segments).map((angleRad): Point3 => [
    x + radiusM * Math.cos(angleRad),
    y + radiusM * Math.sin(angleRad),
    NOSE_Z - outM,
  ]);
}

/** 圓頭燈：鍍鉻的燈圈，鼓出來的玻璃。 */
function createHeadlamp(center: Uv, detail: VehicleDetail): Piece[] {
  const segments = detail === 'high' ? 20 : 8;
  const radiusM = 0.09;
  const dome = [[1, 0], [0.72, 0.012], [0.36, 0.019]].map(([share = 0, outM = 0]) => ring(center, share * radiusM, outM, segments));
  const lens = sheet([...dome, ring(center, 0, 0.021, segments)], [0, 0, -1]);
  const rim = [[0.02, -0.03], [0.012, 0.012], [-0.003, 0.002]].map(([widerM = 0, outM = 0]) => ring(center, radiusM + widerM, outM, segments));
  const bezel = sheet(rim, [0, 0, -1]);
  return [['headlight', bothSides(softened(lens, 60))], ['chrome', bothSides(bezel)]];
}

/** 車頭：鍍鉻框裡面黑色的凹槽，細格子的水箱罩夾在兩顆圓頭燈中間，頭燈底下是長方形的方向燈。 */
function createFace(detail: VehicleDetail): Piece[] {
  const { halfWidthM, bottomYM, topYM, depthM } = GRILLE;
  const flat: Place = (xM, yM, proudM) => [xM, yM, NOSE_Z - proudM];
  /** 開口四周的鈑金微微後仰；框跟著這個斜面，不跟著上面收圓的肩部。 */
  const onRim: Place = (xM, yM, proudM) => [xM, yM, NOSE_Z + 0.002 + (0.009 * (yM - bottomYM)) / (topYM - bottomYM) - proudM];
  const rightHalf: Uv[] = [
    [halfWidthM - 0.02, bottomYM], [halfWidthM, bottomYM + 0.02], [halfWidthM, topYM - 0.02], [halfWidthM - 0.02, topYM],
  ];
  const frame: Uv[] = [...rightHalf, ...[...rightHalf].reverse().map(([xM, yM]): Uv => [-xM, yM])];
  const grilleM = 0.5;
  const [lowYM, highYM] = [bottomYM + 0.02, topYM - 0.02];
  const middleYM = (bottomYM + topYM) / 2;
  const bars = detail === 'high' ? 7 : 4;
  const horizontal = steps(lowYM + 0.02, highYM - 0.02, bars - 1).map((yM) =>
    moulding(detail, flat, [[-grilleM, yM], [grilleM, yM]], 0.014, 0.004),
  );
  const upright = steps(-grilleM, grilleM, detail === 'high' ? 14 : 2).map((xM, index, all) => {
    const edge = index === 0 || index === all.length - 1;
    const place: Place = (u, v, proudM) => flat(u, v, edge ? proudM : proudM - 0.014);
    return moulding(detail, place, [[xM, lowYM - 0.02], [xM, highYM + 0.02]], edge ? 0.022 : 0.01, 0.006);
  });
  const edgeAt = (yM: number, zM: number): Point3[] => [-halfWidthM, halfWidthM].map((xM): Point3 => [xM, yM, zM]);
  return [
    ['trim', merged([
      box([2 * halfWidthM + 0.04, topYM - bottomYM + 0.04, 0.02], [0, middleYM, NOSE_Z + depthM]),
      ...[bottomYM, topYM].map((yM) => sheet([edgeAt(yM, NOSE_Z), edgeAt(yM, NOSE_Z + depthM)], [0, middleYM - yM, 0])),
      // 側壁的上下兩端讓出外框切掉的角，前緣退到後仰的鈑金後面。
      bothSides(box([0.01, topYM - bottomYM - 0.04, depthM - 0.012], [halfWidthM, middleYM, NOSE_Z + depthM / 2 + 0.006])),
    ])],
    ['chrome', merged([moulding(detail, onRim, frame, 0.03, 0.012, true), ...horizontal, ...upright])],
    ...createHeadlamp([0.652, 0.89], detail),
    ['indicator', bothSides(createQuadPatch(flat, [[0.555, 0.69], [0.75, 0.69], [0.75, 0.75], [0.555, 0.75]], 0.004))],
    ['chrome', bothSides(moulding(detail, flat, [[0.548, 0.683], [0.757, 0.683], [0.757, 0.757], [0.548, 0.757]], 0.014, 0.008, true))],
  ];
}

/**
 * 鍍鉻保險桿：一根沖壓的鋼樑，兩端繞過車角；中間一條黑色的膠條、兩根直立的護角。
 * @param faceZM 正面的 z；out：往車外的方向（車頭 −1、車尾 1）
 */
function createBumper(faceZM: number, out: 1 | -1, detail: VehicleDetail): Piece[] {
  const cornerM = 0.1;
  const halfM = 0.937;
  const turn = steps(Math.PI / 2, 0, detail === 'high' ? 3 : 2).map((angleRad) => [Math.cos(angleRad), Math.sin(angleRad)] as const);
  /** 俯視的路徑：[x, 從正面往車裡退多少, 朝外的方向]。 */
  const path = [
    [0, 0, 0, 1] as const,
    [0.4, 0.002, 0, 1] as const,
    ...turn.map(([across, ahead]) => [halfM - cornerM + cornerM * across, 0.012 + cornerM * (1 - ahead), across, ahead] as const),
    [halfM, 0.36, 1, 0] as const,
  ];
  const sweep = (profile: readonly Uv[], stations: typeof path): Point3[][] =>
    stations.map(([xM, backM, across, ahead]) =>
      profile.map(([outM, yM]): Point3 => [xM + across * outM, yM, faceZM + out * (ahead * outM - backM)]),
    );
  const high = detail === 'high';
  const beam: Uv[] = high
    ? [[-0.06, 0.47], [-0.014, 0.474], [0, 0.496], [0, 0.614], [-0.014, 0.636], [-0.06, 0.64]]
    : [[-0.06, 0.47], [0, 0.485], [0, 0.625], [-0.06, 0.64]];
  const strip: Uv[] = high ? [[-0.002, 0.53], [0.007, 0.537], [0.007, 0.573], [-0.002, 0.58]] : [[0.006, 0.532], [0.006, 0.578]];
  const end = sweep(beam, path).at(-1) ?? [];
  const cap = new FacetBuilder().fan(end, [end[1]?.[0] ?? 0, 0.555, end[1]?.[2] ?? 0], [0, 0, -out]).build();
  /** 正面的平面：u = x、v = 高度。 */
  const onFace: Place = (xM, yM, proudM) => [xM, yM, faceZM + out * proudM];
  return [
    ['chrome', bothSides(merged([sheet(sweep(beam, path), [0, 0, out]), cap]))],
    ['trim', bothSides(sheet(sweep(strip, path.slice(0, -1)), [0, 0, out]))],
    ['chrome', bothSides(boss(onFace, [0.305, 0.455], [0.355, 0.655], 0.0105, 0.01))],
  ];
}

/** 木紋板：一條一條深淺不同的木紋，碰到輪拱的地方照弧形切掉；四周一圈淺色的木框。 */
const GRAIN_COLOR = 0x6b4326;
const FRAME_COLOR = 0xb39a70;
/** 木框離輪拱多遠。 */
const ARCH_GAP_M = 0.05;

/** 在某個高度有木紋的範圍：一段一段的 [u 的起點, 終點, 分幾格]。 */
type SpansAt = (yM: number) => readonly (readonly [number, number, number])[];

/** 一片木紋。 */
function createGrain(place: Place, bottomYM: number, strips: number, seed: number, spansAt: SpansAt): BufferGeometry {
  const rng = createRng(seed);
  const stripM = (WOOD.topYM - bottomYM) / strips;
  // 木紋寬窄不一：每一條的分界在平均的位置附近上下挪。
  const levels = steps(bottomYM, WOOD.topYM, strips).map((yM, index) =>
    index === 0 || index === strips ? yM : yM + (rng() - 0.5) * 0.7 * stripM,
  );
  // 最靠近輪拱頂端的那一條分界就放在頂端：再往上的木紋才連得起來，不會露出一塊三角形的鈑金。
  const archTopYM = archPath(0, 2, ARCH_GAP_M)[1]?.[1] ?? 0;
  const offM = levels.map((yM) => Math.abs(yM - archTopYM));
  levels[offM.indexOf(Math.min(...offM))] = archTopYM;
  const base = new Color(GRAIN_COLOR);
  const pieces = levels.slice(1).flatMap((highYM, strip) => {
    const lowYM = levels[strip] ?? 0;
    const tone = 0.7 + 0.55 * rng();
    const phase = 6 * rng();
    const upper = spansAt(highYM);
    return spansAt(lowYM).map(([from, to, cells], span) => {
      const [upperFrom, upperTo] = upper[span] ?? [from, to];
      const row = (fromU: number, toU: number, yM: number): Point3[] => steps(fromU, toU, cells).map((u) => place(u, yM, WOOD.proudM));
      return dyed(sheet([row(from, to, lowYM), row(upperFrom, upperTo, highYM)], outwardAt(place, [from, lowYM])), ({ x, z }) =>
        base.clone().multiplyScalar(tone * (1 + 0.16 * Math.sin(3 * (x + z) + phase))),
      );
    });
  });
  return merged(pieces);
}

function createWood(detail: VehicleDetail): BufferGeometry {
  const strips = detail === 'high' ? 11 : 4;
  const { bottomYM, topYM } = WOOD;
  const frame = (place: Place, path: readonly Uv[]): BufferGeometry =>
    dyed(moulding(detail, place, path, 2 * WOOD.frameM, WOOD.frameProudM, true), FRAME_COLOR);
  const [frontZM, rearZM] = [NOSE_Z + 0.16, TAIL_Z - 0.13];
  const [frontAxle, rearAxle] = DIMS.axlesZM;
  const flank = createGrain(onSide, bottomYM, strips, 81, (yM) => {
    const gapM = archHalfM(yM, ARCH_GAP_M);
    return [[frontZM, frontAxle - gapM, 1], [frontAxle + gapM, rearAxle - gapM, 3], [rearAxle + gapM, rearZM, 2]];
  });
  /** 木框一圈：上緣跟著車身的弧度走，下緣碰到輪拱就沿著弧形往上讓。 */
  const around: Uv[] = [
    ...steps(rearZM, frontZM, detail === 'high' ? 8 : 4).map((zM): Uv => [zM, topYM]),
    [frontZM, bottomYM],
    ...DIMS.axlesZM.flatMap((axleZM) => {
      const gapM = archHalfM(bottomYM, ARCH_GAP_M);
      const over = archPath(axleZM, detail === 'high' ? 14 : 6, ARCH_GAP_M).filter(([, yM]) => yM > bottomYM + 0.03);
      return [[axleZM - gapM, bottomYM] as const, ...over, [axleZM + gapM, bottomYM] as const];
    }),
    [rearZM, bottomYM],
  ];
  const gate = { halfM: 0.6, bottomYM: bottomYM + 0.06 };
  return merged([
    bothSides(merged([flank, frame(onSide, around)])),
    createGrain(onTail, gate.bottomYM, strips - 1, 17, () => [[-gate.halfM, gate.halfM, 2]]),
    frame(onTail, [[-gate.halfM, gate.bottomYM], [gate.halfM, gate.bottomYM], [gate.halfM, topYM], [-gate.halfM, topYM]]),
  ]);
}

/** 車尾：車角上直立的尾燈（紅、方向燈、倒車燈疊成一條）、尾門的縫與把手、車牌燈。 */
function createTail(detail: VehicleDetail): Piece[] {
  const lampFrame: Quad = [[0.69, 0.665], [0.81, 0.665], [0.81, 1.005], [0.69, 1.005]];
  const lens = (bottomYM: number, topYM: number): BufferGeometry =>
    bothSides(createQuadPatch(onTail, [[0.7, bottomYM], [0.8, bottomYM], [0.8, topYM], [0.7, topYM]], 0.012));
  /** 車側的小側燈，從 fromZM 往車頭長 9.5 cm。 */
  const marker = (fromZM: number): BufferGeometry =>
    bothSides(createQuadPatch(onSide, [[fromZM, 0.985], [fromZM, 1.02], [fromZM - 0.095, 1.02], [fromZM - 0.095, 0.985]], 0.01));
  return [
    ['trim', bothSides(createQuadPatch(onTail, lampFrame, 0.004))],
    ['taillight', merged([lens(0.8, 0.995), marker(TAIL_Z - 0.115)])],
    ['indicator', merged([lens(0.735, 0.793), marker(NOSE_Z + 0.24)])],
    ['reverseLight', lens(0.675, 0.728)],
    ['chrome', merged([
      bothSides(moulding(detail, onTail, lampFrame, 0.014, 0.014, true)),
      boss(onTail, [-0.1, 0.983], [0.1, 1.017], 0.028, 0.008),
    ])],
    ['trim', merged([
      box([0.14, 0.022, 0.035], [0, PLATES.rear.yM + 0.075, TAIL_Z + 0.018]),
      bothSides(seam(onTail, [[0.655, BELT_Y - 0.004], [0.655, 1.07], [0.655, 1.035], [0.655, 0.8], [0.655, 0.66]])),
      seam(onTail, [[-0.655, 0.66], [0.655, 0.66]]),
    ])],
  ];
}

/** 車側的零件：門把、鑰匙孔、方形的鍍鉻後視鏡（外緣剛好在車寬的一半）、前葉子板的天線、雨刷。 */
function createSideFittings(detail: VehicleDetail): Piece[] {
  const handles = [B_PILLAR_Z - 0.15, C_PILLAR_Z - 0.15].flatMap((zM) => [
    boss(onSide, [zM - 0.095, 0.977], [zM + 0.095, 1.025], 0.007, 0.004),
    boss(onSide, [zM - 0.075, 0.988], [zM + 0.075, 1.014], 0.03, 0.007),
  ]);
  const mirror = { x: 0.13, y: 0.17, z: 0.05 };
  const at: Point3 = [DIMS.widthM / 2 - mirror.x / 2, 1.27, FRONT_DOOR_Z + 0.16];
  const foot: Point3 = [0.845, BELT_Y + 0.02, at[2] + 0.03];
  const head = blockOf(detail, [mirror.x, mirror.y, mirror.z], at, 0.016);
  const onLeftWood: Place = (zM, yM, proudM) => {
    const [x, y, z] = onSide(zM, yM, proudM + WOOD.proudM);
    return [-x, y, z];
  };
  const pieces: Piece[] = [
    ['chrome', bothSides(merged([
      ...handles,
      head,
      createBeamGeometry(foot, [at[0], at[1] - 0.075, at[2]], 0.014),
      createBeamGeometry([foot[0], foot[1], foot[2] + 0.07], [at[0] - 0.05, at[1] - 0.05, at[2]], 0.012),
    ]))],
    ['trim', bothSides(box([mirror.x - 0.022, mirror.y - 0.022, 0.004], [at[0], at[1], at[2] + mirror.z / 2]))],
    // 左後葉子板上的加油口。
    ['trim', seam(onLeftWood, [[1.5, 0.66], [1.5, 0.84], [1.66, 0.84], [1.66, 0.66], [1.496, 0.66]])],
  ];
  if (detail === 'high') {
    const wiper = (fromXM: number): BufferGeometry =>
      createBeamGeometry([fromXM, BELT_Y + 0.025, -1.2], [fromXM + 0.5, BELT_Y + 0.115, -1.105], 0.012);
    pieces.push(
      ['chrome', createBeamGeometry([-0.8, BELT_Y, NOSE_Z + 0.95], [-0.8, BELT_Y + 0.78, NOSE_Z + 1.13], 0.006)],
      ['trim', merged([-0.62, 0.08].map(wiper))],
    );
  }
  return pieces;
}

/** 車底：看不穿的底板、大樑、前後軸與差速器、油箱、擋泥板、排氣管。 */
function createUnderbody(): BufferGeometry {
  const flapZM = DIMS.axlesZM.map((zM) => zM + 0.47);
  return merged([
    box([1.7, 0.06, 1.98], [0, 0.45, -0.55]),
    box([1.66, 0.1, 0.3], [0, 0.47, NOSE_Z + 0.17]),
    box([1.66, 0.1, 0.5], [0, 0.47, TAIL_Z - 0.27]),
    box([0.7, 0.14, 0.46], [-0.1, 0.4, TAIL_Z - 0.32]),
    bothSides(box([0.07, 0.12, 4.5], [0.44, 0.4, (NOSE_Z + TAIL_Z) / 2])),
    ...DIMS.axlesZM.flatMap((zM) => [box([1.4, 0.075, 0.075], [0, WHEEL.radiusM, zM]), box([0.24, 0.23, 0.24], [0.12, WHEEL.radiusM, zM])]),
    ...flapZM.map((zM) => bothSides(box([0.27, 0.3, 0.012], [0.775, 0.3, zM]))),
    tube([[0.62, 0.38, TAIL_Z - 0.4], [0.64, 0.375, TAIL_Z - 0.2], [0.66, 0.35, TAIL_Z + 0.06]], 0.028, 7),
  ]);
}

export function createSurferTrim(detail: VehicleDetail): Piece[] {
  return [
    ...createFace(detail),
    ...createBumper(FRONT_Z + 0.012, -1, detail),
    ...createBumper(REAR_BUMPER_Z, 1, detail),
    ['cargo', createWood(detail)],
    ...createTail(detail),
    ...createSideFittings(detail),
    ['trim', createUnderbody()],
  ];
}
