// 輕型卡車的駕駛室：一圈鈑金（車頭、兩側、車頂、後壁）與車門、後視鏡、輪拱裡面。車頭的細節在 carKeitruckFace.ts。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { box, merged, steps } from './carFittings';
import { fitFace } from './carKeitruckFace';
import { ARCH, BACK_Z, CAB, FLARE_M, joinU, joinZ, LEDGE_V, onBack, onRoof, rearZ, TOP_V } from './carKeitruckShape';
import { createVisor } from './carKeitruckShell';
import { bothSides, createLoft, type Place } from './carModelKit';
import { createSweep } from './carPanels';
import { blockOf, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { Bodywork, cornerOn, createDecal, createPad, disc, mirroredSheet, PLASTIC, rounded, sheetGeometry, tab, weave, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 鈑金的橫排（高度 v）、車頭的直行（從中線到分界線的比例）、側面的直行（從分界線到後緣的比例）。 */
const ROWS = {
  high: [0.335, 0.35, 0.39, 0.5, 0.584, 0.602, 0.648, 0.656, 0.668, 0.74, 0.8, LEDGE_V, 0.928, 0.934, 0.967, 1.04, 1.06, 1.075, 1.09, 1.1, 1.185, 1.394, 1.535, 1.585, 1.613, 1.635, 1.652, 1.664, 1.671, TOP_V],
  low: [0.335, 0.39, 0.586, 0.604, 0.648, 0.668, 0.8, LEDGE_V, 0.934, 1.06, 1.1, 1.394, 1.613, 1.652, TOP_V],
} as const;
const NOSE = { high: [0, 0.37, 0.56, 0.68, 0.77, 0.84, 0.9, 0.95, 1], low: [0, 0.5, 0.74, 0.88, 1] } as const;
const SIDE = { high: [0, 0.08, 0.2, 0.4, 0.53, 0.66, 0.84, 1], low: [0, 0.2, 0.53, 0.8, 1] } as const;

const sideAt = (share: number, v: number): Corner => cornerOn(CAB.side, joinZ(v) + (rearZ(v) - joinZ(v)) * share, v);

function createNose(detail: VehicleDetail): Sheet {
  const shares = [...NOSE[detail].slice(1).map((share) => -share).reverse(), ...NOSE[detail]];
  return weave(
    ROWS[detail].map((v) =>
      shares.map((share) => {
        // 分界線上的角借側面的：側面的台階到這裡才收掉，兩片鈑金不會裂開。
        const own = cornerOn(CAB.nose, share * joinU(v), v);
        const { at, normal } = Math.abs(share) === 1 ? sideAt(0, v) : own;
        const side = Math.abs(share) === 1 ? share : 1;
        return { ...own, at: at.setX(side * at.x), normal: normal.setX(side * normal.x) };
      }),
    ),
  );
}

/** 右側的鈑金：台階以下從輪拱往四周放射（保險桿那一段轉成水平，唇與斜邊才是直的），台階以上一排一排疊到車頂。 */
function createSide(detail: VehicleDetail): Sheet {
  const high = detail === 'high';
  /** 水平走到喇叭口外緣的那一點，從正前方往上的角度。 */
  const level = (v: number): number => Math.asin((v - ARCH.y) / FLARE_M);
  const front = ROWS[detail].filter((v) => v < LEDGE_V);
  const over = [...front.filter((v) => v > 0.7).map((v): Uv => [joinZ(v), v]), ...SIDE[detail].map((share): Uv => [joinZ(LEDGE_V) + (rearZ(LEDGE_V) - joinZ(LEDGE_V)) * share, LEDGE_V])];
  /** 輪拱外的一點與它在喇叭口上的角度。 */
  const rim: (readonly [turn: number, to: Uv])[] = [
    ...front.filter((v) => v < 0.7).map((v) => [level(v), [joinZ(v), v]] as const),
    ...over.map((to, index) => [1.05 + (1.05 * (index + 1)) / over.length, to] as const),
    ...(high ? [0.6, 0.52, 0.442, 0.43, 0.3] : [0.5, 0.3]).map((v) => [Math.PI - level(v), [rearZ(v), v]] as const),
  ];
  const rays = rim.map(([turn, [toZ, toV]]) => {
    const on = (radiusM: number): Uv => [ARCH.z - radiusM * Math.cos(turn), ARCH.y + radiusM * Math.sin(turn)];
    const [z, v] = on(FLARE_M);
    return [...(high ? [ARCH.radiusM, 0.308, 0.402, 0.413] : [ARCH.radiusM, 0.402]).map(on), [z, v], ...(high ? [[0.5 * (z + toZ), 0.5 * (v + toV)] as const] : []), [toZ, toV]].map(([atZ = 0, atV = 0]) => cornerOn(CAB.side, atZ, atV));
  });
  return [...weave(rays), ...weave(ROWS[detail].filter((v) => v >= LEDGE_V).map((v) => SIDE[detail].map((share) => sideAt(share, v))))];
}

/** 車頂的右半：從圓角的邊一排一排接到中線。 */
function createRoof(detail: VehicleDetail): Sheet {
  const edge = [...NOSE[detail].map((share) => cornerOn(CAB.nose, share * joinU(TOP_V), TOP_V)), ...SIDE[detail].slice(1).map((share) => sideAt(share, TOP_V))];
  return weave(edge.map((corner) => [corner, ...(detail === 'high' ? [0.9, 0.5, 0] : [0]).map((share) => cornerOn(onRoof, corner.at.x * share, corner.at.z))]));
}

/** 四周的鈑金往後包的那一圈：翻邊、朝後的一面、折進去接到後壁。 */
function createRearFlange(detail: VehicleDetail): BufferGeometry {
  const high = detail === 'high';
  const edge = [...(high ? [0.934, 1, 1.06, 1.394, 1.585, 1.635, 1.664, TOP_V] : [0.934, 1.06, 1.394, 1.613, 1.652, TOP_V]).map((v) => sideAt(1, v)), ...(high ? [0.3, 0] : [0]).map((x) => cornerOn(onRoof, x, rearZ(TOP_V)))];
  /** 往裡縮 inM、往後 backM 的一圈。 */
  const ring = (inM: number, backM: number): Point3[] =>
    edge.map(({ at, normal }) => {
      const size = Math.hypot(normal.x, normal.y);
      return [at.x - (inM * normal.x) / size, at.y - (inM * normal.y) / size, at.z + backM];
    });
  const [crest, inner] = [ring(0.005, 0.006), ring(0.026, 0.006)];
  const builder = new FacetBuilder().grid([crest, inner], [0, 0, 1]).grid([inner, ring(0.03, BACK_Z + 0.26)], [-1, -0.3, 0]).grid([ring(0, 0), crest], [0.6, 0.6, 1]);
  return bothSides(builder.build());
}

/** 後壁：上半是後窗，下半沖出一排直的浪板。 */
function createBackWall(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const edgeX = (v: number): number => sideAt(1, v).at.x - 0.02;
  const rows = high ? [1.17, 1.394, 1.535, 1.613, 1.652, 1.671] : [0.9, 1.394, 1.613, 1.665];
  const wall = new Bodywork(onBack, weave(rows.map((v) => [-1, 0, 1].map((share) => cornerOn(onBack, share * edgeX(v), v)))), detail);
  if (high) {
    // 六道浪，頂端斜斜收平。
    const xs = steps(-0.6, 0.6, 6).flatMap((x) => [x - 0.075, x - 0.055, x + 0.055, x + 0.075]);
    const wave = ([[0.9, 0.007], [1.125, 0.007], [1.17, 0]] as const).map(([v, proudM]) => [-edgeX(v), ...xs, edgeX(v)].map((x, index) => onBack(x, v, index % 4 === 2 || index % 4 === 3 ? proudM : 0)));
    wall.add('paint', new FacetBuilder().grid(wave, [0, 0, 1]).build());
  }
  return wall.glaze([[-0.46, 1.336, 0.09], [0.46, 1.336, 0.09], [0.46, 1.562, 0.09], [-0.46, 1.562, 0.09]], 0.026, 0.006).finish();
}

// ── 車門 ─────────────────────────────────────────────────────────────────

/** 車門的門縫：下緣順著保險桿的線走到輪拱，繞過喇叭口，後下角是大圓角。 */
function doorOutline(high: boolean): Outline {
  const reachM = 0.433;
  const around = steps(Math.asin(0.368 / reachM), Math.PI - Math.asin(0.275 / reachM), high ? 8 : 3).map((turn): Uv => [ARCH.z - reachM * Math.cos(turn), ARCH.y + reachM * Math.sin(turn)]);
  const corner: Uv[] = high ? [[-0.452, 0.575], [-0.405, 0.585], [-0.368, 0.618]] : [[-0.452, 0.575]];
  const pillar = (high ? [1.6, 1.394, 1.1, 1.06, 1, 0.94] : [1.6, 1.394, 1.1, 1]).map((v): Uv => [joinZ(v) + 0.003, v]);
  return [[-1.442, 0.656], ...around, ...corner, [-0.353, 0.665], [-0.352, 1.585], [-0.385, 1.622], [-0.985, 1.624], ...pillar];
}

function fitDoor(work: Bodywork): void {
  const { place, detail } = work;
  const high = detail === 'high';
  work.gap(doorOutline(high), high ? 0.0065 : 0.009).glaze([[-1.255, 1.112, 0.03], [-0.46, 1.186, 0.035], [-0.415, 1.568, 0.05], [-0.99, 1.572, 0.05]], 0.022, 0.008);
  // 晴雨窗的前端順著 A 柱往下收尖。
  const [frame, brim]: [Uv[], Uv[]] = high
    ? [[[-0.43, 1.584], [-0.75, 1.588], [-1.0, 1.592], [-1.045, 1.555], [-1.146, 1.37]], [[-0.43, 1.514], [-0.75, 1.524], [-0.985, 1.53], [-1.02, 1.51], [-1.13, 1.362]]]
    : [[[-0.43, 1.584], [-1.0, 1.592], [-1.09, 1.475]], [[-0.43, 1.514], [-0.985, 1.53], [-1.08, 1.47]]];
  work.add('trim', createVisor(place, frame, brim));
  if (high) {
    // 門把：黑色的拉柄，下面是手伸進去的凹槽；鑰匙孔。
    work.press(tab(-0.432, 1.034, 0.056, 0.03, 0.014, detail), 0.01, -0.012);
    work.add('trim', createPad(place, tab(-0.432, 1.055, 0.054, 0.018, 0.01, detail), 0, 0.016, 0.006), createDecal(place, disc(-0.405, 0.888, 0.009, 0.009, 8), 0.004));
  } else {
    work.lay(tab(-0.432, 1.05, 0.054, 0.02, 0, detail), 'trim');
  }
}

/** 後視鏡：前面鼓起來的黑殼、朝後的鏡面，外緣剛好在車寬的一半；底座在門窗的前下角。 */
function createMirror(outerX: number, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const [innerX, z] = [0.728, -1.105];
  /** 直立的一圈：往前 aheadM、四周縮小 inM；圓角跟著變小，輪廓才不會打結。 */
  const ring = (aheadM: number, inM: number): Point3[] => {
    const share = 1 - inM / 0.056;
    return rounded([[innerX + inM, 1.108 + inM, 0.03 * share], [outerX - inM, 1.116 + inM, 0.035 * share], [outerX - inM, 1.29 - inM, 0.045 * share], [innerX + 0.006 + inM, 1.302 - inM, 0.03 * share]], high ? 2 : 1).map(([x, y]): Point3 => [x, y, z - aheadM]);
  };
  const shell = high ? [ring(-0.012, 0.003), ring(0.07, 0), ring(0.12, 0.009), ring(0.15, 0.027), ring(0.164, 0.052)] : [ring(-0.012, 0), ring(0.09, 0.002), ring(0.162, 0.034)];
  return [
    ['cargo', tinted(createLoft(shell), PLASTIC)],
    ['chrome', new FacetBuilder().fan(ring(-0.0135, 0.011), [0.5 * (innerX + outerX), 1.2, z + 0.0135], [0, 0, 1]).build()],
    ['cargo', tinted(merged([sheetGeometry(createPad(CAB.side, [[-1.325, 1.088], [-1.17, 1.098], [-1.12, 1.24], [-1.135, 1.38], [-1.165, 1.38]], 0, 0.01, 0.008)), blockOf(detail, [0.08, 0.044, 0.1], [0.748, 1.1, z - 0.05], 0.014)]), PLASTIC)],
  ];
}

// ── 底下 ─────────────────────────────────────────────────────────────────

/** 輪拱往內折的唇、輪拱裡面、駕駛室的底：從任何角度都看不穿。 */
function createUnderside(detail: VehicleDetail): Pieces {
  const arcs = steps(0.05, Math.PI, detail === 'high' ? 12 : 6);
  const arc = (radiusM: number, x: (z: number, y: number) => number): Point3[] =>
    arcs.map((turn): Point3 => {
      const [z, y] = [ARCH.z - radiusM * Math.cos(turn), ARCH.y + radiusM * Math.sin(turn)];
      return [x(z, y), y, z];
    });
  const inward = (center: { y: number; z: number }): Point3 => [0, ARCH.y - center.y, ARCH.z - center.z];
  const edge = arc(ARCH.radiusM, (z, y) => CAB.side(z, y, 0)[0]);
  const deepX = 0.44;
  const deep = arc(ARCH.radiusM + 0.008, () => deepX);
  const floor = (x0: number, x1: number, y: number, z0: number, z1: number): BufferGeometry => new FacetBuilder().grid([[[x0, y, z0], [x1, y, z0]], [[x0, y, z1], [x1, y, z1]]], [0, -1, 0]).build();
  // 車頭下緣往後收的底板順著保險桿的弧。
  const lip = steps(-1, 1, detail === 'high' ? 12 : 6).map((share) => CAB.nose(share * joinU(0.335), 0.335, -0.004));
  // 後緣翻邊的高度跟側面那片鈑金的後緣一樣，中間才不會漏一條縫。
  const rear = [0.3, 0.43, 0.442, 0.6, LEDGE_V, 0.95].map((v) => CAB.side(rearZ(v), v, 0));
  return [
    ['paint', bothSides(new FacetBuilder().grid([edge, edge.map(([x, y, z]): Point3 => [x - 0.026, y, z])], inward).grid([rear, rear.map(([x, y, z]): Point3 => [x - 0.03, y, z])], [0, 0, 1]).build())],
    ['trim', bothSides(new FacetBuilder().grid([arc(ARCH.radiusM + 0.008, () => 0.708), deep], inward).fan([...deep, [deepX, 0.24, -0.55], [deepX, 0.24, -1.15]], [deepX, 0.36, ARCH.z], [1, 0, 0]).build())],
    ['trim', merged([
      new FacetBuilder().grid([lip, lip.map(([x, y]): Point3 => [x, y, -1.15])], [0, -1, 0]).build(),
      floor(-deepX, deepX, 0.335, -1.16, -0.33),
      bothSides(floor(deepX, 0.712, 0.304, -0.545, -0.35)),
      // 駕駛室後面、貨斗前面那道縫裡的黑底。
      box([1.38, 0.68, 0.012], [0, 0.645, -0.345]),
    ])],
  ];
}

/** 右邊保險桿角塊下緣的唇：從接縫斜斜長出來，上面一道朝天的斜邊，繞過車角，鑽進輪拱的喇叭口。 */
function createBumperLip(detail: VehicleDetail): BufferGeometry {
  type Station = (v: number, proudM: number) => Point3;
  const onNose = (u: number): Station => (v, proudM) => CAB.nose(u, v, proudM);
  const onSide = (z: number, toZ = z): Station => (v, proudM) => {
    const [x, y] = CAB.side(z, v, proudM);
    return [x, y, toZ];
  };
  const [fromU, noseU, flareZ] = [CAB.uAtX(0.452, 0.36), joinU(0.39), ARCH.z - 0.414];
  // 跟鈑金的直行對齊：兩片的折面平行，斜邊的上緣才不會一段浮起來、一段沉下去。
  const along = [fromU + 0.042, ...NOSE[detail].map((share) => share * noseU).filter((u) => u > fromU + 0.07)].map(onNose).concat(onSide(0.5 * (joinZ(0.39) + flareZ)), onSide(flareZ), onSide(flareZ, flareZ + 0.016));
  /** 一站的斷面：斜邊上緣與下緣的高度、凸出多少。 */
  const stations: (readonly [Station, topV: number, edgeV: number, proudM: number])[] = [
    [onNose(fromU), 0.338, 0.336, 0],
    [onNose(fromU + 0.028), 0.376, 0.336, 0.011],
    ...along.map((at, index) => [at, 0.394 + 0.0015 * index, 0.367 + 0.0015 * index, 0.011] as const),
  ];
  const rows = stations.map(([at, topV, edgeV, proudM]) => [at(0.335, -0.003), at(0.3355, proudM), at(edgeV, proudM), at(topV, Math.min(proudM, 0.0015))]);
  const strip = (column: number): Point3[][] => rows.map((row) => row.slice(column, column + 2));
  return new FacetBuilder().grid(strip(0), [0, -1, 0]).grid(strip(1), [0, 0, -1]).grid(strip(2), [0, 1, -1]).build();
}

/** 整個駕駛室。 @param mirrorX 後視鏡外緣的 x */
export function createCab(detail: VehicleDetail, mirrorX: number): Pieces {
  const nose = new Bodywork(CAB.nose, createNose(detail), detail);
  fitFace(nose);
  const side = new Bodywork(CAB.side, createSide(detail), detail);
  fitDoor(side);
  const roof = createRoof(detail);
  /** 車頂的縱向凸筋：頭尾收進車頂。 */
  const alongRoof: Place = (z, x, proudM) => onRoof(x, z, proudM);
  const bead = (x: number): BufferGeometry =>
    createSweep(alongRoof, [-0.98, -0.9, -0.36, -0.3], (z) => {
      const upM = z === -0.98 || z === -0.3 ? -0.001 : 0.005;
      return [[x - 0.055, -0.001], [x - 0.03, upM], [x + 0.03, upM], [x + 0.055, -0.001]];
    });
  return [
    ...nose.finish(),
    ...[...side.finish(), ...createMirror(mirrorX, detail)].map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]),
    ['paint', merged([roof, mirroredSheet(roof)].map(sheetGeometry))],
    ...(detail === 'high' ? ([['paint', bothSides(merged([0.12, 0.36].map(bead)))]] satisfies Pieces) : []),
    ['paint', bothSides(createBumperLip(detail))],
    ['paint', createRearFlange(detail)],
    ...createBackWall(detail),
    ...createUnderside(detail),
  ];
}
