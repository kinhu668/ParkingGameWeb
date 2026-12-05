// 室內車庫的結構柱：方形水泥柱，從地坪頂到天花板（GARAGE_CONFIG.ceilingFt）。
// 戶外柱列的柱子（pillar.ts）連柱頭約 11 ft，比車庫的天花板還高，不能用在室內。
// 底座、柱身（模板接縫）、黃黑斜紋的警示漆（上緣一道白線，車身高度有蹭痕）、柱身上一圈分區的色帶（沒有字）、
// 四個轉角的橡膠護角（兩道黃色反光帶）、頂端接天花板的托座與收邊；最頂上一片深色的剖面（鏡頭高過天花板時看到的柱頂）。
// 本地 X = 橫向、−Z = 前方；外框的底面（X × Z）要剛好等於 obstacleTypes.ts 的預設碰撞盒（2 × 2 ft）。
import { Shape, ShapeGeometry, Vector2, type BufferGeometry } from 'three';
import { GARAGE_CONFIG } from '../render/renderConfig';
import { tinted } from './lotProps';
import { assemble, box } from './partShapes';

const CONCRETE = 0xb5b1a8;
const CONCRETE_DARK = 0x97938a;
const HAZARD_YELLOW = 0xe6b91e;
const HAZARD_BLACK = 0x1c1c1e;
const RUBBER = 0x242528;
const LINE_WHITE = 0xd8d6cf;
const ZONE_BLUE = 0x3d6c8c;
/** 蹭痕：輪胎與保險桿留下的黑膠、漆被刮掉露出來的水泥。 */
const SCUFF_RUBBER = 0x2b2b2d;
const SCUFF_BARE = 0xa39f96;
/** 剖面的顏色與厚度（英尺）：柱頂最上面這一片，以及外殼蓋在牆頂上的蓋板（garageShell.ts），天花板藏起來時看到的就是它。 */
export const GARAGE_CUT = { color: 0x1b1d20, thicknessFt: 0.06 };

type Point2 = readonly [number, number];

/** 把多邊形（u = 橫向、v = 高度）裁到 0 ≤ v ≤ topFt。 */
function clipToBand(outline: readonly Point2[], topFt: number): Point2[] {
  let points = [...outline];
  for (const [limit, sign] of [[0, 1], [topFt, -1]] as const) {
    const kept: Point2[] = [];
    points.forEach((from, index) => {
      const to = points[(index + 1) % points.length]!;
      const fromInside = (from[1] - limit) * sign >= 0;
      const toInside = (to[1] - limit) * sign >= 0;
      if (fromInside) {
        kept.push(from);
      }
      if (fromInside !== toInside) {
        const t = (limit - from[1]) / (to[1] - from[1]);
        kept.push([from[0] + (to[0] - from[0]) * t, limit]);
      }
    });
    points = kept;
  }
  return points;
}

/** 車庫柱的幾何（公尺，底面在 y = 0、頂面在天花板，帶頂點顏色）。 */
export function createGarageColumnGeometry(): BufferGeometry {
  const topFt = GARAGE_CONFIG.ceilingFt;
  const baseFt = 0.25;
  const capFt = 0.4;
  const parts: BufferGeometry[] = [
    // 底座（最寬的一塊，剛好 2 × 2 ft）、柱身、頂端的托座。
    box(2, baseFt, 2, 0, 0, 0, CONCRETE_DARK),
    box(1.76, topFt - baseFt - capFt, 1.76, 0, baseFt, 0, CONCRETE),
    box(2, capFt - GARAGE_CUT.thicknessFt, 2, 0, topFt - capFt, 0, CONCRETE_DARK),
    // 柱頂的剖面：是柱子模型的一部分，柱子擋到鏡頭淡掉時跟著淡。比托座窄一點：柱子站在主樑的正下方，
    // 托座的側面與樑的側面同一個平面，深色的這一片縮進去才不會和樑的側面搶著畫。
    box(1.96, GARAGE_CUT.thicknessFt, 1.96, 0, topFt - GARAGE_CUT.thicknessFt, 0, GARAGE_CUT.color),
    // 模板接縫。
    box(1.78, 0.05, 1.78, 0, 5.9, 0, CONCRETE_DARK),
    // 托座底下的一圈收邊。
    box(1.88, 0.16, 1.88, 0, topFt - capFt - 0.16, 0, CONCRETE),
    // 分區的色帶：上下各一道白線。
    box(1.78, 0.9, 1.78, 0, 4.5, 0, ZONE_BLUE),
    box(1.79, 0.07, 1.79, 0, 4.43, 0, LINE_WHITE),
    box(1.79, 0.07, 1.79, 0, 5.4, 0, LINE_WHITE),
  ];
  // 警示漆：從底座到 3.45 ft，黃底上四面各一排 45° 的黑色斜紋（貼在漆面上的薄片）。
  const hazardFt = 3.2;
  const stripeFt = 0.4;
  parts.push(box(1.8, hazardFt, 1.8, 0, baseFt, 0, HAZARD_YELLOW));
  for (let face = 0; face < 4; face += 1) {
    for (let start = -1.8; start < hazardFt; start += 2 * stripeFt) {
      const outline = clipToBand(
        [
          [-0.9, start],
          [0.9, start + 1.8],
          [0.9, start + 1.8 + stripeFt],
          [-0.9, start + stripeFt],
        ],
        hazardFt,
      );
      if (outline.length >= 3) {
        parts.push(
          tinted(
            new ShapeGeometry(new Shape(outline.map(([u, v]) => new Vector2(u, v))))
              .translate(0, baseFt, 0.903)
              .rotateY((face * Math.PI) / 2),
            HAZARD_BLACK,
          ),
        );
      }
    }
  }
  // 警示漆上緣的白線。
  parts.push(box(1.8, 0.09, 1.8, 0, baseFt + 8 * stripeFt, 0, LINE_WHITE));
  // 四面的蹭痕（貼在警示漆上的薄片；每一面的位置錯開一點）：一道黑膠、一塊刮掉漆的水泥、一條長刮痕。
  const scuffs = [
    { y: 1.5, height: 0.1, width: 0.7, offset: -0.2, color: SCUFF_RUBBER },
    { y: 1.02, height: 0.15, width: 0.42, offset: 0.28, color: SCUFF_BARE },
    { y: 2.02, height: 0.035, width: 1.0, offset: 0.08, color: SCUFF_RUBBER },
  ];
  for (let face = 0; face < 4; face += 1) {
    const alongX = face % 2 === 0;
    const side = face < 2 ? 1 : -1;
    for (const scuff of scuffs) {
      const y = scuff.y + face * 0.07;
      const along = scuff.offset * (face % 3 === 0 ? 1 : -1);
      parts.push(
        alongX
          ? box(scuff.width, scuff.height, 0.02, along, y, side * 0.912, scuff.color)
          : box(0.02, scuff.height, scuff.width, side * 0.912, y, along, scuff.color),
      );
    }
  }
  // 轉角的橡膠護角：一段一段疊起來，中間兩道黃色反光帶。
  const guard = [
    { height: 0.95, color: RUBBER },
    { height: 0.22, color: HAZARD_YELLOW },
    { height: 0.86, color: RUBBER },
    { height: 0.22, color: HAZARD_YELLOW },
    { height: 0.95, color: RUBBER },
  ];
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      let y = baseFt;
      for (const piece of guard) {
        parts.push(box(0.24, piece.height, 0.24, sideX * 0.88, y, sideZ * 0.88, piece.color));
        y += piece.height;
      }
    }
  }
  return assemble(parts);
}
