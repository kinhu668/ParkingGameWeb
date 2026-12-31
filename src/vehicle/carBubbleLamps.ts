// 圓頂小車的燈：頭燈座（嵌在葉子板上的另外一片，圍著黑膠條，捲出一圈鑲著圓燈的唇），以及圓鼓鼓的方向燈與尾燈。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { smoothPoints, frame, type Loops } from './carBubbleKit';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import { mix, offsetPath, sheet, softened, type Uv } from './carSurferKit';
import type { Outward, Point3 } from './facetBuilder';
import { createDecal, type Bodywork, type Outline, type Pieces } from './vanSheet';

/** 右邊頭燈座的外框（車頭那一片的座標）。 */
const LAMP_PANEL: Outline = [
  [0.46, -0.197], [0.516, -0.208], [0.558, -0.244], [0.58, -0.3], [0.572, -0.37], [0.536, -0.445], [0.482, -0.498], [0.43, -0.51], [0.38, -0.483], [0.354, -0.42], [0.349, -0.345], [0.364, -0.277], [0.405, -0.22],
];
/**
 * 頭燈：燈面直立、朝正前方。葉子板是往後斜的，所以燈座的上緣像帽簷往前伸、下緣像碟子往裡凹。
 * at 是燈面的中心，rimM 是燈座捲起來的唇，bulgeM 是唇與外框之間鼓出來多少。
 */
const HEADLAMP = { at: [0.465, 0.642, -1.285], rimM: 0.101, bulgeM: 0.007 } as const;
const SEGMENTS = { high: 28, low: 16 } as const satisfies Record<VehicleDetail, number>;

/** 右邊頭燈座的外框，照燈的圓心等分：燈座從外框到圓唇，點才能一一對應。 */
export function lampPanel(place: Place, detail: VehicleDetail): Outline {
  const [xM, yM] = HEADLAMP.at;
  const dense = smoothPoints(LAMP_PANEL).map(([u, v]) => {
    const [x, y] = place(u, v, 0);
    return { u, v, turn: new Vector3(x - xM, y - yM, 0).normalize() };
  });
  return steps(0, 2 * Math.PI, SEGMENTS[detail]).slice(1).map((angleRad) => {
    const toward = new Vector3(Math.cos(angleRad), Math.sin(angleRad), 0);
    const { u, v } = dense.reduce((best, point) => (point.turn.dot(toward) > best.turn.dot(toward) ? point : best));
    return [u, v];
  });
}

/**
 * 繞著朝正前方的燈一圈一圈地做：at 是燈面的中心，turnsRad 是一圈上的點各在哪個角度。
 * ring 是燈面前面 aheadM、半徑 radiusM 的一圈；closed 把幾圈接成一片。
 */
export function aroundLamp([xM, yM, zM]: Point3, turnsRad: readonly number[]) {
  const ahead: Outward = [0, 0, -1];
  const away: Outward = ({ x, y }) => [x - xM, y - yM, 0];
  const inward: Outward = ({ x, y }) => [xM - x, yM - y, 0];
  return {
    ahead,
    away,
    inward,
    ring: (radiusM: number, aheadM: number): Point3[] => turnsRad.map((turnRad) => [xM + radiusM * Math.cos(turnRad), yM + radiusM * Math.sin(turnRad), zM - aheadM]),
    closed: (rings: readonly (readonly Point3[])[], outward: Outward, creaseDeg: number): BufferGeometry =>
      softened(sheet(rings.map((own) => [...own, own[0] ?? [0, 0, 0]]), outward), creaseDeg),
  };
}

/** 右邊的頭燈；outline 是 lampPanel，鈑金上已經照著它切了一個洞。 */
export function createHeadlamp(place: Place, outline: Outline, detail: VehicleDetail): Pieces {
  const turnsRad = steps(0, 2 * Math.PI, SEGMENTS[detail]).slice(1);
  const { ahead, away, inward, ring, closed } = aroundLamp(HEADLAMP.at, turnsRad);
  const foot = outline.map(([u, v]) => place(u, v, 0));
  const lip = ring(HEADLAMP.rimM, 0.012);
  /** 從外框（0）到圓唇（1）。 */
  const pod = (share: number): Point3[] =>
    foot.map((from, index) => {
      const [to, turnRad] = [lip[index] ?? from, turnsRad[index] ?? 0];
      const outM = HEADLAMP.bulgeM * Math.sin(Math.PI * share);
      return [mix(from[0], to[0], share) + outM * Math.cos(turnRad), mix(from[1], to[1], share) + outM * Math.sin(turnRad), mix(from[2], to[2], share)];
    });
  const high = detail === 'high';
  const dome: readonly Uv[] = high ? [[0.0785, 0.003], [0.069, 0.0155], [0.039, 0.0245], [0, 0.027]] : [[0.0785, 0.003], [0.052, 0.022], [0, 0.027]];
  // 圍著燈座的黑膠條：[往外, 凸出]。low 只有平平的一圈，浮得高才跨得過鈑金的稜。
  const bead: readonly Uv[] = high ? [[-0.0065, -0.002], [0, 0.0075], [0.0065, -0.002]] : [[-0.0065, 0.014], [0.0065, 0.012]];
  const [innerM, aheadM] = [HEADLAMP.rimM - 0.006, 0.0125];
  return [
    ['trim', closed(bead.map(([asideM, outM]) => offsetPath(outline, asideM, true).map(([u, v]) => place(u, v, outM))), high ? away : ahead, 90)],
    ['paint', closed([pod(0), ...(high ? [pod(0.4), pod(0.82), lip] : []), ring(innerM, aheadM)], away, 60)],
    ['trim', closed([ring(innerM, aheadM), ring(0.086, -0.004)], inward, 50)],
    ['chrome', closed([ring(0.0875, high ? -0.006 : 0.004), ...(high ? [ring(0.085, 0.006)] : []), ring(0.0775, 0.003)], high ? away : ahead, 50)],
    ['headlight', closed(dome.map(([radiusM, outM]) => ring(radiusM, outM)), ahead, 60)],
  ];
}

/**
 * 圓鼓鼓的燈罩：底座一圈 baseM 寬的亮邊，燈罩由外往內鼓起來。
 * @param reachM 從輪廓往裡多遠到中間（短邊的一半）
 */
export function lens(body: Bodywork, loopAt: Loops, reachM: number, base: CarModelPart, look: CarModelPart, baseM: number, domeM: number): void {
  const high = body.detail === 'high';
  const at = (share: number): number => baseM + share * (reachM - baseM);
  frame(body, loopAt, [0, -0.002], [...(high ? [[0.25 * baseM, 0.45 * domeM, base]] as const : []), [baseM, 0.45 * domeM, base]]);
  frame(body, loopAt, [baseM, 0.4 * domeM], [...(high ? [[at(0.14), 0.76 * domeM, look]] as const : []), [at(0.45), 0.97 * domeM, look]]);
  body.add(look, createDecal(body.place, loopAt(at(0.45)), 0.97 * domeM));
}
