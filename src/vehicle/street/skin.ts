// 路邊車的鈑金：主角車的同一套工具（hero/panels.ts），切得粗一點，板縫的斷面也簡單一點。
import type { VehicleDetail } from '../../render/quality';
import type { Bucket } from '../hero/bucket';
import { around, openEdge, Skin, type FlatKnot, type Grain, type Loop, type SurfaceLine } from '../hero/panels';
import type { Chart, Field, SurfacePoint } from '../hero/surface';

/** 6 到 25 ft 外看的車：大面的格子可以大，轉彎的地方要夠密，亮光才順。low 只留外形。 */
const GRAINS: Readonly<Record<VehicleDetail, Grain>> = {
  high: { edgeM: 0.15, turnRad: 0.155, finestM: 0.014, bevelM: 0.0025 },
  low: { edgeM: 0.3, turnRad: 0.36, finestM: 0.04, bevelM: 0 },
};
/** 燈裡的小片：格子差不多大，窄的地方連線才不會跨過去。 */
const LAMP_GRAINS: Readonly<Record<VehicleDetail, Grain>> = {
  high: { edgeM: 0.045, turnRad: 0.4, finestM: 0.014, bevelM: 0.0025 },
  low: { edgeM: 0.15, turnRad: 1, finestM: 0.05, bevelM: 0 },
};
/** 皮卡：面大而平，多一個貨斗和兩根站在外面的保險桿，格子放大一點才不超過上限。 */
const TRUCK_GRAINS: Readonly<Record<VehicleDetail, Grain>> = {
  high: { edgeM: 0.21, turnRad: 0.215, finestM: 0.02, bevelM: 0.0025 },
  low: { edgeM: 0.36, turnRad: 0.42, finestM: 0.05, bevelM: 0 },
};
/**
 * 縫裡的黑：多深，往隔壁底下伸多少。要夠平：影子只畫背光的那一面，斜過頭的那一片會被當成向光面，
 * 太陽就從縫裡漏到影子上。
 */
const SEAM_DEPTH_M = 0.0065;
const SEAM_REACH_M = 0.01;

export class StreetSkin extends Skin {
  constructor(field: Field, detail: VehicleDetail, grains = GRAINS) {
    super(field, grains[detail]);
  }

  /** 做燈與開口用的：沉在 field 底下 depthM。 */
  static forLamps(field: Field, detail: VehicleDetail, depthM = 0): StreetSkin {
    return new StreetSkin((x, y, z) => field(x, y, z) + depthM, detail, LAMP_GRAINS);
  }

  /** 皮卡的鈑金與保險桿。 */
  static forTruck(field: Field, detail: VehicleDetail): StreetSkin {
    return new StreetSkin(field, detail, TRUCK_GRAINS);
  }

  /** 一塊鈑金。和主角車的一樣用，但邊只有一道圓角、縫底是一片斜的黑：三角形少一半，遠看一樣。 */
  override panel(
    paint: Bucket,
    dark: Bucket,
    chart: Chart,
    outline: Loop,
    openings: readonly { readonly loop: Loop; readonly edge: 'gap' | number }[],
    gapM: number,
    folds: readonly SurfaceLine[] = [],
  ): void {
    const { bevelM } = this.grain;
    const half = gapM / 2;
    this.fill(paint, chart, outline, openings.map(({ loop }) => loop), half + bevelM, 0, { folds });
    for (const { loop, edge } of [{ loop: outline, edge: 'gap' as const }, ...openings.map((opening) => ({ loop: around(opening.loop), edge: opening.edge }))]) {
      if (bevelM > 0) {
        this.border(paint, loop, [[half + bevelM, 0, 0], [half, bevelM, 40]]);
      }
      if (edge === 'gap') {
        this.border(dark, loop, [[half, bevelM, 30], [-SEAM_REACH_M, SEAM_DEPTH_M, 0]]);
      } else if (bevelM > 0) {
        this.border(paint, loop, [[half, bevelM, 90], [half, edge, 90]]);
      }
    }
  }

  /** 圖表上的多邊形；角磨圓 roundM。 */
  polygon(chart: Chart, corners: readonly FlatKnot[], roundM: number | readonly number[]): Loop {
    return this.loop(corners.map((corner, i) => this.trace(chart, [corner, corners[(i + 1) % corners.length]!])), roundM);
  }

  /** 空間中大概的位置落在圖表上的哪裡（照片上量的點）。 */
  near(chart: Chart, ...points: readonly (readonly [x: number, y: number, z: number])[]): FlatKnot[] {
    return points.map((p) => chart.flat(...p) as FlatKnot);
  }

  /** 輪拱的邊：從輪心 [z, y] 算起，角度 0 朝車尾、π / 2 朝上；count 是至少分幾段（短的一截不必分那麼多）。 */
  arch(chart: Chart, [hubZ, hubY]: FlatKnot, radiusM: number, from: number, to: number, count = 8): SurfaceLine {
    return this.trace(chart, Array.from({ length: count + 1 }, (_, i): SurfacePoint => {
      const angle = from + ((to - from) * i) / count;
      return this.spot(chart, hubZ + radiusM * Math.cos(angle), hubY + radiusM * Math.sin(angle));
    }));
  }

  /** 輪拱的折邊：往裡折 2 公分。線要由車尾往車頭走（材料在上面）。 */
  archLip(paint: Bucket, arch: SurfaceLine): void {
    this.border(paint, openEdge(arch), [[0.002, 0.002, 60], [0.002, 0.022, 90]], true);
  }
}
