// 消防車道的規定（clubSide.ts）：紅色路緣上每 25 ft 一行白漆的字（字高 3 吋），人行道上每 50 ft 一支牌子（12 × 18 吋，牌底離地 7 ft）。
// 路緣本身是場地畫的。單位是英尺，用關卡的座標。
import type { VehicleDetail } from '../render/quality';
import { createSideParts, EAST, flat, fixed, place, standing, WALK_Y, type SideParts, type Words } from './clubSideKit';
import { shade } from './partShapes';
import { lettering } from './signLetters';
import { addParts, panel } from './storefrontKit';

const RED = 0xa62b22;
const WHITE = 0xddd9cd;
/** 路緣的正面往後斜：每高 1 ft 退 1.5 吋。 */
const LEAN = Math.atan(0.125);
const POST = { x: -1.3, zs: [87, 41, -15, -58] } as const;
/** 漆字的位置：[z, 新舊]，舊的那幾行被輪胎蹭得比較淡。 */
const STENCILS = [[74, 0.8], [49, 1], [24, 0.72], [-1, 0.9], [99, 0.95], [-26, 0.82]] as const;

/** 路緣正面的一行字。朝 +Z 做，由 place 轉到定位。 */
function stencil(parts: SideParts, text: string, worn: number): void {
  parts.matte.push(lettering(text, { x: 0, y: 0.09, z: 0.035, height: 0.25, depth: 0, color: shade(WHITE, worn), tracking: 0.16 }, 'low').rotateX(-LEAN));
}

/** 一支牌子：打了孔的方鋼管、紅框白底的牌面，字分四行。readable：近得看得到字。 */
function sign(parts: SideParts, { noParking, fireLane }: Words, readable: boolean, detail: VehicleDetail): void {
  const [half, bottom, top] = [0.5, 7, 8.5];
  const post = 0x8f9594;
  parts.trim.push(standing(-0.08, 0.08, 0, top + 0.12, -0.16, 0, post), standing(-0.12, 0.12, 0, 1.6, -0.2, 0.04, shade(post, 0.88)));
  parts.trim.push(
    fixed(-half, half, bottom, top, 0, 0.02, RED),
    panel(-half + 0.05, half - 0.05, bottom + 0.05, top - 0.05, 0.06, WHITE),
    // 牌子的背面是沒漆的鋁板。
    panel(-half, half, bottom, top, 0.01, 0x9b9f9c).rotateY(Math.PI),
  );
  if (detail === 'high') {
    for (let y = 1.9; y < 6.9; y += 0.5) {
      parts.trim.push(panel(-0.03, 0.03, y, y + 0.06, 0.03, 0x2a2d2c));
    }
    parts.metal.push(...[bottom + 0.12, top - 0.17].map((y) => panel(-0.025, 0.025, y, y + 0.05, 0.1, 0x7d807d)));
  }
  const lines = [...noParking.split(' '), ...fireLane.split(' ')];
  for (const [index, line] of readable ? lines.entries() : []) {
    const height = index === 1 ? 0.155 : 0.2;
    parts.trim.push(lettering(line, { x: 0, y: top - 0.36 - index * 0.265, z: 0.1, height, depth: 0, color: RED }, 'low'));
  }
  // 最下面的雙向箭頭：整段路邊都不能停。
  const y = bottom + 0.21;
  parts.trim.push(
    panel(-0.24, 0.24, y - 0.025, y + 0.025, 0.1, RED),
    flat([[-0.24, y + 0.075], [-0.38, y], [-0.24, y - 0.075]], 0.1, RED),
    flat([[0.24, y - 0.075], [0.38, y], [0.24, y + 0.075]], 0.1, RED),
  );
}

export function fireLane(parts: SideParts, words: Words, detail: VehicleDetail): void {
  const text = `${words.noParking} ${words.fireLane}`;
  for (const [z, worn] of detail === 'low' ? STENCILS.slice(0, 3) : STENCILS) {
    place(parts, EAST, [0, 0, z], (side) => stencil(side, text, worn));
  }
  if (detail === 'high') {
    // 對面的紅線（變壓器再過去）朝西。
    place(parts, -EAST, [40.2, 0, -31], (side) => stencil(side, text, 0.88));
  }
  for (const [index, z] of POST.zs.entries()) {
    // 斜斜朝著開過來的車；有一支被撞歪了一點。
    const post = createSideParts();
    sign(post, words, detail === 'high' || index < 3, detail);
    place(parts, Math.PI / 4 + (index % 2) * 0.12, [POST.x, WALK_Y, z], (side) => addParts(side, post, (piece) => piece.rotateZ(index === 1 ? 0.035 : 0)));
  }
}
