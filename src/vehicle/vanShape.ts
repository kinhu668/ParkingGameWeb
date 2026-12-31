// 高頂廂型車的外形（快遞車與露營車共用）：側面在每一站、每個高度有多寬，頂面（引擎蓋、前擋、車頂）在每一點有多高，
// 俯視時車頭與車尾怎麼收圓。全部是算得出來的曲面，鈑金（vanBody.ts）與貼在上面的東西都從這裡取點，法線才會一路接得起來。
import type { VehicleDetail } from '../render/quality';
import { steps } from './carFittings';
import { alongNormal, type Place } from './carModelKit';
import { carModelDimsM } from './carModels';
import { smoothstep, spline } from './carShell';
import type { Point3 } from './facetBuilder';

/** 曲面上貼東西：凸出量朝車外，也就是遠離車身裡的一根軸。 */
const onSkin = (point: (u: number, v: number) => Point3): Place =>
  alongNormal(point, (at) => [0, 0.6, Math.min(Math.max(at[2], -2), 2.2)]);

/** 兩款的長、寬、軸距相同。 */
const DIMS = carModelDimsM('van');
export const HALF_LENGTH_M = DIMS.lengthM / 2;
export const HALF_WIDTH_M = DIMS.widthM / 2;
export const AXLES_Z = DIMS.axlesZM;
/** 輪拱：圓心的高度與半徑；門檻的下緣。 */
export const ARCH = { yM: 0.37, radiusM: 0.445 } as const;
export const SILL_Y = 0.33;
/** 車頂（不含凸肋）最高的地方。 */
const ROOF_Y = 2.7312;
/** 側面從哪一站開始（前面是收圓的車頭）。 */
export const SIDE_FRONT_Z = -2.5;
/** 車尾兩側直立的圓角。 */
const TAIL_CORNER_M = 0.115;
/** 車頭俯視是超橢圓：指數越大越方。 */
const NOSE_EXPONENT = 2.7;

/** 車頭正面從下到上的 z：保險桿後面、水箱罩、引擎蓋的前緣。 */
const noseZ = spline([[0.25, -2.945], [0.66, -2.965], [0.88, -2.957], [1, -2.94], [1.1, -2.91]]);
/** 引擎蓋中線的高度，後段在前擋下面放平。 */
const hoodAt = spline([[-3, 1.025], [-2.92, 1.072], [-2.8, 1.14], [-2.6, 1.24], [-2.4, 1.325], [-2.2, 1.375], [-2, 1.4]]);
/** 車頂中線：前擋上緣再往上鼓起來的額頭，過了駕駛座才放平。 */
const roofAt = spline([[-1.47, 2.2], [-1.25, 2.352], [-1, 2.49], [-0.7, 2.61], [-0.35, 2.69], [0.1, 2.724], [0.8, ROOF_Y], [1.8, ROOF_Y], [2.95, 2.706]]);

/** 側面在這一站、這個高度的半寬：門檻往內收，防擦條與腰線之間一道淺凹，腰線以上往內倒，輪拱外圍鼓起來。 */
export function sideXM(zM: number, yM: number): number {
  const plan = 0.99 - 0.036 * smoothstep((-0.8 - zM) / 1.7) - 0.016 * smoothstep((zM - 1) / 1.75);
  const tuck = 0.045 * Math.max(0, (0.55 - yM) / 0.25) ** 2;
  const scoop =
    0.012 * smoothstep((yM - 0.74) / 0.1) * (1 - smoothstep((yM - 1.05) / 0.04)) * smoothstep((zM + 2.45) / 0.35) * (1 - smoothstep((zM - 2.3) / 0.35));
  const above = Math.max(0, yM - 1.25);
  const flare = AXLES_Z.reduce((widest, axleZM) => {
    const outsideM = Math.hypot(zM - axleZM, yM - ARCH.yM) - ARCH.radiusM;
    return Math.max(widest, 0.02 * (1 - smoothstep(outsideM / 0.08)));
  }, 0);
  return plan - tuck - scoop - 0.055 * above - 0.0085 * above ** 2 + flare;
}

/** 前擋的下緣與上緣：俯視是往前鼓的弧。 */
export const cowlZM = (xM: number): number => -2.4 + 0.35 * xM * xM;
export const headerZM = (xM: number): number => -1.47 + 0.31 * xM * xM;

const hoodYM = (xM: number, zM: number): number => hoodAt(zM) - 0.09 * Math.abs(xM) ** 2.2;
/** 引擎蓋：u = x、v = z；往後延伸到前擋底下。 */
export const onHood: Place = onSkin((xM, zM) => [xM, hoodYM(xM, zM), zM]);

/** 頂面：引擎蓋、前擋（兩側延伸成 A 柱的正面）、車頂。 */
export function topYM(xM: number, zM: number): number {
  const [cowlM, headerM] = [cowlZM(xM), headerZM(xM)];
  if (zM < cowlM) {
    return hoodYM(xM, zM);
  }
  const crownM = 0.062 * xM * xM;
  if (zM < headerM) {
    const t = (zM - cowlM) / (headerM - cowlM);
    return hoodYM(xM, cowlM) * (1 - t) + (2.2 - crownM) * t + 0.12 * t * (1 - t);
  }
  const sweepM = 0.31 * xM * xM * (1 - smoothstep((zM + 1.2) / 0.9));
  return roofAt(zM - sweepM) - crownM;
}

/** 車頭的弧長對照表：從中線沿著保險桿上方走多遠，轉了多少角度。 */
const NOSE_ARC = (() => {
  const count = 200;
  const depthM = SIDE_FRONT_Z - noseZ(0.9);
  let [x, z, lengthM] = [0, 0, 0];
  return steps(0, Math.PI / 2, count).map((angleRad) => {
    const [toX, toZ] = [sideXM(SIDE_FRONT_Z, 0.9) * Math.sin(angleRad) ** (2 / NOSE_EXPONENT), depthM * (1 - Math.max(Math.cos(angleRad), 0) ** (2 / NOSE_EXPONENT))];
    lengthM += Math.hypot(toX - x, toZ - z);
    [x, z] = [toX, toZ];
    return { angleRad, lengthM };
  });
})();
/** 車頭的弧從中線到側面有多長。 */
export const NOSE_END_M = NOSE_ARC.at(-1)?.lengthM ?? 0;
/** 車頭的弧在哪裡取樣（從中線算起）：正面是平的，車角才密；鈑金與保險桿用同一組，交界的線才乾淨。 */
export const noseStations = (detail: VehicleDetail): readonly number[] =>
  detail === 'high' ? [0, 0.3, 0.52, 0.68, 0.81, 0.92, 1.02, 1.11, NOSE_END_M] : [0, 0.45, 0.72, 0.92, 1.07, NOSE_END_M];

function noseAngle(alongM: number): number {
  const next = NOSE_ARC.findIndex(({ lengthM }) => lengthM > alongM);
  const [from, to] = [NOSE_ARC[next - 1], NOSE_ARC[next]];
  return from === undefined || to === undefined
    ? Math.PI / 2
    : from.angleRad + ((to.angleRad - from.angleRad) * (alongM - from.lengthM)) / (to.lengthM - from.lengthM);
}

/** 右側面：u = z、v = 高度。 */
export const onSide: Place = onSkin((zM, yM) => [sideXM(zM, yM), yM, zM]);
/** 左側面。 */
export const onLeft: Place = (zM, yM, proudM) => {
  const [x, y, z] = onSide(zM, yM, proudM);
  return [-x, y, z];
};

/** 車頭：u = 俯視從中線沿車頭的弧走多遠（右正左負，過了車角就在側面上）、v = 高度。 */
export const onNose: Place = onSkin((alongM, yM) => {
  const pastM = Math.abs(alongM) - NOSE_END_M;
  const side = Math.sign(alongM);
  if (pastM >= 0) {
    return [side * sideXM(SIDE_FRONT_Z + pastM, yM), yM, SIDE_FRONT_Z + pastM];
  }
  const angleRad = noseAngle(Math.abs(alongM));
  const frontM = noseZ(yM);
  return [
    side * sideXM(SIDE_FRONT_Z, yM) * Math.sin(angleRad) ** (2 / NOSE_EXPONENT),
    yM,
    frontM + (SIDE_FRONT_Z - frontM) * (1 - Math.cos(angleRad) ** (2 / NOSE_EXPONENT)),
  ];
});

/** 前車牌：中心的高度、牌面的 z（字再凸出 1 mm，剛好是車長的一端）。 */
export const FRONT_PLATE = { yM: 0.45, zM: 0.001 - HALF_LENGTH_M } as const;
/** 前保險桿在中段凸出鈑金多少：剛好頂到車牌的背面。 */
export const BUMPER_PROUD_M = onNose(0, FRONT_PLATE.yM, 0)[2] - FRONT_PLATE.zM - 0.008;

/** 頂面：u = x、v = z。 */
export const onTop: Place = onSkin((xM, zM) => [xM, topYM(xM, zM), zM]);

/** 前擋：u = x、v = 沿玻璃往上走多遠（下緣 0、上緣 SCREEN_M）；兩側延伸成 A 柱的正面。 */
export const SCREEN_M = 1.27;
export const onScreen: Place = onSkin((xM, upM) => {
  const zM = cowlZM(xM) + ((headerZM(xM) - cowlZM(xM)) * upM) / SCREEN_M;
  return [xM, topYM(xM, zM), zM];
});

/** 車尾那一端：後門最外面在 rearZM（快遞車頂著保險桿，露營車讓出備胎與梯子）。 */
export interface VanTail {
  /** 側面到哪一站為止。 */
  readonly sideEndZM: number;
  /** 後門的半寬（車尾平的那一段），以及繞過車角走到側面的長度。 */
  readonly faceM: number;
  readonly endM: number;
  /** u = 從中線沿車尾的弧走多遠（右正左負）、v = 高度。 */
  readonly place: Place;
}

export function createVanTail(rearZM: number): VanTail {
  const sideEndZM = rearZM - TAIL_CORNER_M;
  const halfFaceM = (yM: number): number => sideXM(sideEndZM, yM) - TAIL_CORNER_M;
  const faceM = halfFaceM(1.2);
  const endM = faceM + (TAIL_CORNER_M * Math.PI) / 2;
  /** 後門幾乎是直的，上半段略往前倒。 */
  const doorZM = (yM: number): number => rearZM - 0.03 * smoothstep((yM - 0.9) / 2.2);
  return {
    sideEndZM,
    faceM,
    endM,
    place: onSkin((alongM, yM) => {
      const [side, awayM] = [Math.sign(alongM), Math.abs(alongM)];
      if (awayM >= endM) {
        const zM = sideEndZM - (awayM - endM);
        return [side * sideXM(zM, yM), yM, zM];
      }
      if (awayM <= faceM) {
        return [(alongM * halfFaceM(yM)) / faceM, yM, doorZM(yM) + 0.012 * (1 - (awayM / faceM) ** 2) - 0.012];
      }
      const angleRad = (awayM - faceM) / TAIL_CORNER_M;
      return [
        side * (halfFaceM(yM) + TAIL_CORNER_M * Math.sin(angleRad)),
        yM,
        doorZM(yM) - 0.012 - (doorZM(yM) - 0.012 - sideEndZM) * (1 - Math.cos(angleRad)),
      ];
    }),
  };
}
