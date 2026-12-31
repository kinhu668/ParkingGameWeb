// 一個基地裡的路緣各走哪裡、多高：街廓的跟著人行道的坡道降，街邊的在車道開口降到平。
// props/ 照著畫，level/siteObstacles.ts 拿同一條算輪胎碰到了沒。單位是英尺，不 import three。
import { CURB_FLUSH_FT, CURB_HEIGHT_FT, drapeCurb, traceCurb, type CurbSample } from './curbPath';
import { DIP_RUN_FT, sectionOf, type CurbRun, type PointFt, type SitePlan, type StreetPlan } from './sitePlan';
import { rampCuts, walkHeight } from './walkRamps';

/** 街道往兩頭畫多遠。 */
export const STREET_HALF_FT = 420;

/** 街廓的一段路緣，高度跟著坡道。 */
export function blockCurb({ ramps }: SitePlan, { points }: CurbRun, jointFt?: number): CurbSample[] {
  const { breaksX, breaksZ } = rampCuts(ramps);
  return drapeCurb(traceCurb(points, jointFt === undefined ? {} : { jointFt }), (x, z) => walkHeight(ramps, x, z), breaksX, breaksZ);
}

/** 街邊的路緣與人行道在沿街的座標 along 這裡多高：開口處降到平，兩側各一段斜坡。 */
export function frontageHeight({ driveways }: StreetPlan, along: number): number {
  const out = Math.min(...driveways.map(([from, to]) => Math.max(from - along, along - to)));
  return Math.min(CURB_HEIGHT_FT, Math.max(CURB_FLUSH_FT, (out / DIP_RUN_FT) * CURB_HEIGHT_FT));
}

/** 街邊的路緣高度轉折的地方（沿街的座標）。 */
export const frontageTurns = ({ driveways }: StreetPlan): number[] => driveways.flatMap(([from, to]) => [from - DIP_RUN_FT, from, to, to + DIP_RUN_FT]);

/** 沿街的座標（沿著街、離原點多遠）換成世界座標：街在南邊的樣子整組轉到街在的那一邊。 */
export const onStreet = ({ side }: StreetPlan, along: number, out: number): PointFt => (side === 'south' ? { x: along, z: out } : { x: -out, z: along });

/** 停車場旁邊那條街的每一條路緣：停車場這一側的、分隔島的兩側、對面的。 */
export function streetCurbs(street: StreetPlan): CurbSample[][] {
  const { farCurb, median = [] } = sectionOf(street);
  const { curb, end = STREET_HALF_FT } = street;
  const line = (out: number, turns: readonly number[], heightAt: (along: number) => number): CurbSample[] =>
    traceCurb([-STREET_HALF_FT, ...turns, end].map((along) => ({ ...onStreet(street, along, out), height: heightAt(along) })));
  return [
    line(curb, frontageTurns(street), (along) => frontageHeight(street, along)),
    ...[...median, farCurb].map((out) => line(curb + out, [], () => CURB_HEIGHT_FT)),
  ];
}
