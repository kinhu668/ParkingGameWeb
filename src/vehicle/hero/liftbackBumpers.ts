// 三門掀背車的前後保險桿：每一截是自己的曲面，用同一套鈑金工具切出來；兩端跟著輪拱的圓弧收。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { ARCH_RADIUS_M } from './liftbackPanels';
import { liftbackBumpers, REAR_BUMPER_RISE } from './liftbackShape';
import { SATIN_GRAIN, Skin, type FlatKnot } from './panels';
import {
  cornerWay,
  FRONT_VIEW,
  REAR_VIEW,
  SIDE_VIEW,
  wrapChart,
  type Field,
  type SurfacePoint,
} from './surface';

/** 保險桿一截的樣子：材質、曲面、從中線右邊多遠開始、上下緣的高度（車頭、車尾那一面的）。 */
interface Bar {
  readonly part: HeroPart;
  readonly field: Field;
  readonly fromXM: number;
  readonly lowYM: number;
  readonly highYM: number;
  /** 上緣翻過頂面，再往車身裡走多遠；0 是停在正面上。 */
  readonly capM: number;
}

const GAP_M = 0.003;
/** 圖表：離外框 6 cm 深的地方是捲過頂面的軸；正面走到離那道稜 3 cm 的高度為止。 */
const HUB_M = 0.16;
const FOLD_M = 0.05;
const RIDGE_M = 0.03;
const KNOTS = 8;

export function buildLiftbackBumpers(car: PlayerCar, { fine, grain }: Skin, body: Buckets<HeroPart>): void {
  const halfM = car.lengthM / 2;
  const fields = liftbackBumpers(halfM);
  const bar = (towards: 1 | -1, { part, field, fromXM, lowYM, highYM, capM }: Bar): void => {
    const front = towards < 0;
    const skin = new Skin(field, fine && part === 'trim' ? SATIN_GRAIN : grain);
    const way = front
      ? cornerWay(-1, { xM: 0.55, zM: -1.88 }, 0.18)
      : cornerWay(1, { xM: 0.58, zM: 1.88 }, 0.18);
    const foldY = capM > 0 ? highYM - RIDGE_M : highYM;
    const chart = wrapChart(way, HUB_M, foldY, FOLD_M);
    const top = foldY + (FOLD_M * Math.PI) / 2 + capM;
    const axleZ = front ? -car.frontAxleM : car.rearAxleM;
    const arch = (y: number): FlatKnot => [
      axleZ + towards * Math.sqrt(ARCH_RADIUS_M ** 2 - (y - car.tireRadiusM) ** 2),
      y,
    ];
    const rise = front ? 0 : REAR_BUMPER_RISE;
    /** 沿著保險桿的一條線：高度是 y（車尾的往車頭微微下斜），從中線那頭到輪拱。 */
    const along = (y: number): SurfacePoint[] => {
      const start = skin.spot(front ? FRONT_VIEW : REAR_VIEW, fromXM, y);
      const drop = rise * (arch(y)[0] - halfM);
      const end = skin.spot(SIDE_VIEW, ...arch(y + drop));
      const from = chart.flat(start.x, start.y, start.z)[0];
      const to = chart.flat(end.x, end.y, end.z)[0];
      return Array.from({ length: KNOTS + 1 }, (_, i) => {
        if (i === 0 || i === KNOTS) {
          return i === 0 ? start : end;
        }
        const u = from + ((to - from) * i) / KNOTS;
        return skin.spot(chart, u, y + rise * (skin.spot(chart, u, y).z - halfM));
      });
    };
    const low = along(lowYM);
    const lowEnd = low[KNOTS]!;
    const high = along(foldY);
    const highEnd = high[KNOTS]!;
    const middle = (lowEnd.y + highEnd.y) / 2;
    const lines = [
      skin.trace(chart, low),
      skin.trace(SIDE_VIEW, [lowEnd, arch(middle), highEnd]),
    ];
    if (capM > 0) {
      // 翻過頂面，再往車身裡走。
      const from = chart.flat(high[0]!.x, high[0]!.y, high[0]!.z)[0];
      const to = chart.flat(highEnd.x, highEnd.y, highEnd.z)[0];
      const over = skin.spot(chart, to + 0.03, top);
      const start = skin.spot(chart, from, top);
      lines.push(
        skin.trace(chart, [highEnd, over]),
        skin.trace(chart, [over, start]),
        skin.trace(chart, [start, low[0]!]),
      );
    } else {
      lines.push(skin.trace(chart, high), skin.trace(chart, [high[0]!, low[0]!]));
    }
    skin.panel(body.of(part), body.of('dark'), chart, skin.loop(lines, 0.003), [], GAP_M);
  };
  const { frontLedge, frontStrip, frontCover, rearStrip, rearCover } = fields;
  bar(-1, { part: 'trim', field: frontLedge, fromXM: 0, lowYM: 0.531, highYM: 0.572, capM: 0.03 });
  bar(-1, { part: 'accent', field: frontStrip, fromXM: 0.597, lowYM: 0.479, highYM: 0.528, capM: 0 });
  bar(-1, { part: 'trim', field: frontCover, fromXM: 0, lowYM: 0.225, highYM: 0.475, capM: 0 });
  bar(1, { part: 'accent', field: rearStrip, fromXM: 0, lowYM: 0.512, highYM: 0.545, capM: 0.07 });
  bar(1, { part: 'trim', field: rearCover, fromXM: 0, lowYM: 0.3, highYM: 0.508, capM: 0 });
}
