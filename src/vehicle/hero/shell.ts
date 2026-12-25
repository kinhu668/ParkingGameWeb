// 一整片的保險桿皮：開了好幾個洞、邊往裡折，縫底下另外擋光。
import type { Bucket } from './bucket';
import { around, HALF_GAP_M, type Loop, type Skin, type SurfaceLine } from './panels';
import type { Chart, SurfacePoint } from './surface';

/** 保險桿的邊往裡折多深。 */
const FOLDED_M = 0.012;

/**
 * 一整片的保險桿皮。中線上的開口不只一個時，開口的邊直接走在外框裡（沿著中線一段一段接起來）；
 * holes 是不碰中線的洞。每一條邊都磨圓、往裡折。
 */
export function shell(
  skin: Skin,
  bucket: Bucket,
  chart: Chart,
  outline: Loop,
  holes: readonly Loop[],
  folds: readonly SurfaceLine[],
): void {
  const { bevelM } = skin.grain;
  const soft = bevelM * (1 - Math.SQRT1_2);
  skin.fill(bucket, chart, outline, holes, HALF_GAP_M + bevelM, 0, { folds });
  for (const loop of [outline, ...holes.map(around)]) {
    skin.border(bucket, loop, [
      ...(skin.fine
        ? ([
            [HALF_GAP_M + bevelM, 0, 0],
            [HALF_GAP_M + soft, soft, 45],
          ] as const)
        : []),
      [HALF_GAP_M, bevelM, 90],
      [HALF_GAP_M, FOLDED_M, 90],
    ]);
  }
}

/** 外框裡相連的一段（picked 挑出來的）。 */
export function stretch(outline: Loop, picked: (p: SurfacePoint) => boolean): Loop {
  const first = outline.findIndex(({ at }, i) => picked(at) && !picked(outline.at(i - 1)!.at));
  return [...outline.slice(first), ...outline.slice(0, first)].filter(({ at }) => picked(at));
}

/** 縫底下的擋光片：沿著外框裡相連的一段，伸到隔壁板子底下。 */
export function seam(
  skin: Skin,
  dark: Bucket,
  outline: Loop,
  picked: (p: SurfacePoint) => boolean,
): void {
  const run = stretch(outline, picked);
  // 兩頭的下一點剛好在中線上就一起算，左右兩半才接得起來。
  const centred = (end: Loop[number], step: number): Loop =>
    [outline.at((outline.indexOf(end) + step) % outline.length)!].filter(({ at }) => at.x < 1e-6);
  skin.border(
    dark,
    [...centred(run[0]!, -1), ...run, ...centred(run.at(-1)!, 1)],
    [
      [HALF_GAP_M, FOLDED_M, 0],
      [-0.01, FOLDED_M, 0],
    ],
    true,
  );
}
