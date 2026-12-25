// 三門掀背車的車尾：亮黑的飾條與面板、包到側面的燈組、凹進去的車牌。右半邊。
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { lamp } from './fittings';
import { GAP_M, TAIL_WALL, type LiftbackLines } from './liftbackPanels';
import type { FlatKnot, Skin } from './panels';
import { blob, boxField } from './parts';

/** 燈組：從中線右邊 0.287 m 繞過車角；琥珀色的方向燈從 0.612 m 開始。 */
const LAMP_X_M = 0.287;
const AMBER_X_M = 0.612;
const LAMP_Y: FlatKnot = [0.652, 0.751];
/** 燈罩的下半是燻黑的；裡面嵌一格倒車燈。 */
const SMOKE_TOP_M = 0.704;
const REVERSE_X: FlatKnot = [0.437, 0.505];
const REVERSE_Y: FlatKnot = [0.658, 0.706];
/** 車牌的凹槽，以及兩側的車牌燈。 */
const RECESS_X_M = 0.263;
const RECESS_Y: FlatKnot = [0.575, 0.751];
export const RECESS_DEPTH_M = 0.026;

export function buildLiftbackTail(skin: Skin, lines: LiftbackLines, body: Buckets<HeroPart>): void {
  const gloss = body.of('gloss');
  const dark = body.of('dark');
  // 燈組的外端：離側面板縫一點點。
  const [sideU] = TAIL_WALL.flat(lines.tailCorner.x, lines.tailCorner.y, lines.tailCorner.z);
  const lampX: FlatKnot = [LAMP_X_M, sideU - 0.012];
  const opening = skin.rect(TAIL_WALL, lampX, LAMP_Y, 0.006);
  const recess = skin.rect(TAIL_WALL, [0, RECESS_X_M], RECESS_Y, 0.012);
  for (const loop of lines.garnish) {
    skin.panel(gloss, dark, TAIL_WALL, loop, [], 0.003);
  }
  skin.panel(gloss, dark, TAIL_WALL, lines.lampPanel, [{ loop: opening, edge: 0.003 }], 0.003);
  skin.panel(gloss, dark, TAIL_WALL, lines.underLamp, [], 0.003);
  skin.panel(gloss, dark, TAIL_WALL, lines.platePanel, [{ loop: recess, edge: 0.005 }], GAP_M);
  skin.recess(body.of('trim'), TAIL_WALL, recess, 0.004, RECESS_DEPTH_M);

  const red: FlatKnot = [lampX[0], AMBER_X_M - 0.002];
  lamp(skin, body, TAIL_WALL, opening, [
    { part: 'taillight', across: red, up: [REVERSE_Y[1], LAMP_Y[1]] },
    { part: 'taillight', across: [red[0], REVERSE_X[0]], up: [LAMP_Y[0], REVERSE_Y[1]] },
    { part: 'taillight', across: [REVERSE_X[1], red[1]], up: [LAMP_Y[0], REVERSE_Y[1]] },
    { part: 'reverseLight', across: REVERSE_X, up: REVERSE_Y },
    { part: 'indicator', across: [AMBER_X_M + 0.002, lampX[1]], up: LAMP_Y },
  ]);
  const smoked = skin.rect(TAIL_WALL, lampX, [LAMP_Y[0], SMOKE_TOP_M], 0);
  skin.fill(body.of('smoke'), TAIL_WALL, smoked, [], 0.0015, 0.003);

  if (skin.fine) {
    const { y, z } = skin.spot(TAIL_WALL, 0.21, 0.668);
    const half = [0.018, 0.024, 0.014] as const;
    const at = [0.21, y, z - RECESS_DEPTH_M + 0.01] as const;
    blob(body.of('trim'), boxField(at, half, 0.008), at, half, 4);
  }
}
