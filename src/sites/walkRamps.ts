// 人行道的高度：平的地方與路緣一樣高（6 吋），坡道與車道開口（SitePlan.ramps）那裡斜到路面。單位是英尺。
import { RAMP_FLARE_FT, RAMP_FOOT_FT, RAMP_RUN_FT, type RampPlan } from '../sites/sitePlan';
import { CURB_FLUSH_FT, CURB_HEIGHT_FT } from './curbs';

/** 坡道往旁邊斜多寬、往裡面斜多深。 */
const reachOf = ({ parallel, run = RAMP_RUN_FT, flare = RAMP_FLARE_FT }: RampPlan): { readonly side: number; readonly back: number } =>
  parallel === undefined ? { side: flare, back: run } : { side: run, back: Infinity };

export function walkHeight(ramps: readonly RampPlan[], x: number, z: number): number {
  return Math.min(
    CURB_HEIGHT_FT,
    ...ramps.map((ramp) => {
      const { side, back } = reachOf(ramp);
      const inward = ramp.up === undefined ? ramp.z - z : z - ramp.z;
      const across = Math.max(Math.abs(x - ramp.x) - ramp.half, 0);
      // 沒有斜翼（flare 0）的缺口，兩邊直接是人行道的高度。
      const aside = across === 0 ? 0 : across / side;
      return inward < -RAMP_FOOT_FT ? CURB_HEIGHT_FT : CURB_FLUSH_FT + CURB_HEIGHT_FT * (aside + Math.max(inward, 0) / back);
    }),
  );
}

/** 坡道附近的切點：斜翼與坡道面都要落在格線上；斜翼與坡道面交會的斜線用 1 ft 的格子接近。 */
export function rampCuts(ramps: readonly RampPlan[]): { readonly breaksX: number[]; readonly breaksZ: number[] } {
  const steps = (from: number, length: number): number[] => Array.from({ length: Math.floor(length + 1e-9) + 1 }, (_, step) => from + step);
  /** 差一點點的兩個切點會切出沒有寬度的格子。 */
  const exact = (at: number): number => Math.round(at * 1000) / 1000;
  return {
    breaksX: ramps.flatMap((ramp) => {
      const reach = ramp.half + reachOf(ramp).side;
      return [...steps(ramp.x - reach, 2 * reach), ramp.x - ramp.half, ramp.x + ramp.half, ramp.x + reach].map(exact);
    }),
    breaksZ: ramps.flatMap(({ z, up, run = RAMP_RUN_FT }) => [...steps(0, run), run].map((inward) => exact(up === undefined ? z - inward : z + inward))),
  };
}
