// 5-6 停車塔的外殼：角波鋼板、每一層的水切、識別色的一圈、大招牌、百葉、屋頂；還有門廳上面黑黑的升降路。單位是公尺，正面朝 +Z。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { flat } from './japanSigns';
import { placed, type Build } from './neonKit';
import { bar, block, cylinder, only, polygons, rod, shade } from './partShapes';
import { BAND, FACE_TOP, PAINT, ROOM, SHAFT, drip, folded, framing } from './parkingTowerKit';
import { hourly, nameBoard } from './parkingTowerSigns';
import { panel, tube } from './storefrontKit';

const [MID, DEEP] = [(SHAFT.front + SHAFT.back) / 2, (SHAFT.front - SHAFT.back) / 2];

/** 角波：一個波大約多寬、多深；水切的高度（正面第一條是平鋼板的上緣）。 */
const [PITCH, WAVE] = [0.2, 0.025];
const SEAMS = [FACE_TOP, 7.465, 11.765, 16.065, 20.365] as const;
/** 牆腳的水泥高多少。 */
const PLINTH = 0.3;

/** 一面牆的角波鋼板：斜面比較暗，四個波一張、每張深淺差一點。z = 0 是凸的那一面。 */
function cladding(half: number, y0: number, y1: number, seed: number, low: boolean): BufferGeometry {
  const rng = createRng(seed);
  const count = Math.round((2 * half) / PITCH);
  const wide = (2 * half) / count;
  const [points, tones]: [[number, number][], number[]] = [[], []];
  let sheet = 1;
  for (let wave = 0; wave < count; wave += 1) {
    const x = -half + wave * wide;
    if (wave % 4 === 0) {
      sheet = 0.965 + 0.06 * rng();
    }
    if (low) {
      points.push([x, 0], [x + 0.62 * wide, 0]);
      tones.push(sheet, 0.86 * sheet);
    } else {
      points.push([x, -WAVE], [x + 0.5 * wide, -WAVE], [x + 0.62 * wide, 0], [x + 0.88 * wide, 0]);
      tones.push(0.97 * sheet, 0.84 * sheet, 1.02 * sheet, 0.84 * sheet);
    }
  }
  points.push([half, low ? 0 : -WAVE]);
  return folded(points, y0, y1, PAINT.ivory, tones);
}

/** 塔的四面，各自朝 +Z 做；half 是那一面的半寬，index 0 是正面、1 北、2 背面、3 南。 */
function around(build: Build, make: (side: Build, half: number, index: number) => void): void {
  const { half: out, back, front } = SHAFT;
  ([[180, 0, front, out], [90, out, MID, DEEP], [0, 0, back, out], [270, -out, MID, DEEP]] as const).forEach(([facing, x, z, half], index) => {
    placed(build, facing, [x, 0, z], (side) => {
      make(side, half, index);
    });
  });
}

/** 一面牆上橫的一條（水切、線腳、壓頂）：凸出 out，兩端跟隔壁那一面接起來。 */
const course = (half: number, y0: number, y1: number, out: number, color: number): BufferGeometry =>
  only(block(-half - out, half + out, y0, y1, -0.03, out, color), 'front', 'up', 'down', 'left', 'right');

function walls(build: Build): void {
  const { low } = build;
  around(build, ({ parts, faces }, half, index) => {
    const seen = index === 0 || index === 3;
    const foot = index === 0 ? FACE_TOP : PLINTH;
    const cuts = seen && !low ? [foot, ...SEAMS.filter((y) => y > foot), BAND.y0] : [foot, BAND.y0];
    parts.trim.push(
      ...cuts.slice(1).map((top, step) => cladding(half, cuts[step] ?? 0, top, 40 + 10 * index + step, low)),
      cladding(half, BAND.y1, SHAFT.top - 0.2, 90 + index, low),
      // 每一層的水切、色帶底下的橘線、壓頂。
      ...SEAMS.map((y) => course(half, y, y + 0.085, 0.03, shade(PAINT.ivory, 0.9))),
      course(half, BAND.y0 - 0.22, BAND.y0 - 0.02, 0.05, PAINT.orange),
      course(half, BAND.y0, BAND.y1, BAND.out - 0.01, PAINT.band),
      course(half, SHAFT.top - 0.2, SHAFT.top, 0.06, shade(PAINT.ivory, 0.94)),
      // 轉角的包角。
      ...[-1, 1].map((end) => {
        const [x0, x1] = end > 0 ? [half - 0.1, half + 0.01] : [-half - 0.01, -half + 0.1];
        return only(block(x0, x1, foot, SHAFT.top - 0.2, -0.03, 0.01, shade(PAINT.ivory, 1.03)), 'front', end > 0 ? 'left' : 'right');
      }),
    );
    if (index !== 0) {
      parts.trim.push(
        only(block(-half - 0.04, half + 0.04, 0, PLINTH, -0.1, 0.04, 0x9a968c), 'front', 'up', 'left', 'right'),
        course(half, PLINTH, PLINTH + 0.05, 0.055, shade(PAINT.ivory, 0.86)),
      );
    }
    if (index !== 2) {
      const size = [2 * (half + BAND.out), BAND.y1 - BAND.y0] as const;
      faces.push({ size, shape: flat(size, [0, (BAND.y0 + BAND.y1) / 2, BAND.out]), paint: nameBoard, px: 14 });
    }
    if (seen) {
      parts.stains.push(
        drip([-half + 0.1, half - 0.1], BAND.y0 - 0.24, low ? 5 : 16, 3.4, 0.006, 500 + index),
        ...SEAMS.slice(1).map((y, step) => drip([-half + 0.1, half - 0.1], y, low ? 2 : 8, 1.7, 0.006, 510 + index * 10 + step)),
      );
    }
  });
}

/** 百葉：深色的底、一片一片斜的葉片、四周的框。 */
function gills({ parts, low }: Build, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number): void {
  const [rim, pitch] = [0.05, low ? 0.28 : 0.11];
  const slats = Math.floor((y1 - y0 - 2 * rim) / pitch);
  parts.trim.push(
    panel(x0 + rim, x1 - rim, y0 + rim, y1 - rim, z + 0.01, 0x23282a),
    ...framing([x0, x1, y0, y1], rim, z, z + 0.07, 0x9a9c97),
    polygons(
      Array.from({ length: slats }, (_, slat) => {
        const [left, right, foot] = [x0 + rim, x1 - rim, y0 + rim + slat * pitch];
        const top = foot + 0.75 * pitch;
        return [new Vector3(left, foot, z + 0.06), new Vector3(right, foot, z + 0.06), new Vector3(right, top, z + 0.02), new Vector3(left, top, z + 0.02)];
      }),
      0x8d908b,
    ),
  );
  parts.stains.push(drip([x0, x1], y0, low ? 2 : 5, 1.5, z + 0.008, Math.round(x0 * 70 + y0 * 9) + 900));
}

/** 牆上的燈箱：底板、四周的框、牌面。 */
function boxed({ parts, faces }: Build, [width, height]: readonly [number, number], [x, y]: readonly [number, number], thick: number, paint: typeof hourly, px: number): void {
  const [halfX, halfY] = [width / 2 + 0.03, height / 2 + 0.03];
  parts.trim.push(only(block(x - halfX, x + halfX, y - halfY, y + halfY, 0, thick, 0xb9bebd), 'front', 'left', 'right', 'up', 'down'));
  faces.push({ size: [width, height], shape: flat([width, height], [x, y, thick + 0.012]), paint, px });
}

/** 正面與南面掛的東西：直的大招牌、南面的小招牌、百葉、電纜槽、維修的吊環。 */
function hangings(build: Build): void {
  const { low } = build;
  placed(build, 180, [0, 0, SHAFT.front], (front) => {
    boxed(front, [1.5, 11], [-2.1, 16.2], 0.12, hourly, 18);
    gills(front, [-0.6, 2.6], [20.42, 21.8], 0);
    gills(front, [-2.4, -2], [5.75, 6.2], 0);
    gills(front, [1.9, 2.3], [4.45, 4.9], 0);
    front.parts.trim.push(
      only(block(2.78, 2.96, FACE_TOP + 0.09, BAND.y0 - 0.22, 0, 0.09, 0xb4b3a8), 'front', 'left', 'right', 'down'),
      ...(low ? [] : [5.6, 9.4, 13.7, 18].map((y) => only(block(2.74, 3, y, y + 0.05, 0, 0.1, 0x8f918b), 'front', 'left', 'right', 'up', 'down'))),
      // 電纜槽接到大招牌、百葉的管子。
      only(block(-1.32, 2.78, 10.86, 10.9, 0, 0.05, 0x9c9c93), 'front', 'up', 'down'),
      ...[-2.75, 2.75].map((x) => only(block(x - 0.05, x + 0.05, 27.35, 27.62, 0, 0.16, 0x80847f), 'front', 'left', 'right', 'up', 'down')),
    );
  });
  placed(build, 270, [-SHAFT.half, 0, MID], (south) => {
    boxed(south, [6.4, 2.6], [0, 13.4], 0.13, nameBoard, 16);
  });
}

/** 屋頂：防水的平面、女兒牆的內側、人孔、排氣管、避雷針。 */
function roof(build: Build): void {
  const { parts, low } = build;
  const [deck, thick, top] = [27.62, 0.22, SHAFT.top];
  const [x1, z0, z1] = [SHAFT.half - thick, SHAFT.back + thick, SHAFT.front - thick];
  const lining = 0x8b8d87;
  parts.trim.push(
    only(block(-x1, x1, deck - 0.1, deck, z0, z1, 0x7f837f), 'up'),
    ...[-1, 1].map((side) => only(block(side > 0 ? x1 : -x1 - 0.1, side > 0 ? x1 + 0.1 : -x1, deck, top, z0, z1, lining), side > 0 ? 'left' : 'right')),
    only(block(-x1, x1, deck, top, z0 - 0.1, z0, lining), 'front'),
    only(block(-x1, x1, deck, top, z1, z1 + 0.1, lining), 'back'),
    // 女兒牆的頂。
    ...[-1, 1].map((side) => only(block(side > 0 ? x1 : -SHAFT.half, side > 0 ? SHAFT.half : -x1, top - 0.02, top, SHAFT.back, SHAFT.front, 0xc6c1b0), 'up')),
    only(block(-x1, x1, top - 0.02, top, SHAFT.back, z0, 0xc6c1b0), 'up'),
    only(block(-x1, x1, top - 0.02, top, z1, SHAFT.front, 0xc6c1b0), 'up'),
    // 人孔與它的蓋子。
    block(1.4, 2.3, deck, deck + 0.35, -2.4, -1.5, 0xa9aca6),
    block(1.34, 2.36, deck + 0.35, deck + 0.42, -2.46, -1.44, 0x8f938e),
  );
  parts.metal.push(
    tube(0.16, 0.16, 0.6, -1.6, deck, -1.9, 0x9da19c, low ? 6 : 12),
    cylinder(0.12, 0.26, 0.16, -1.6, deck + 0.6, -1.9, 0xa9ada7, low ? 6 : 12),
    // 避雷針：站在女兒牆轉角上，三支撐腳。
    rod([-2.95, top, 3.55], [-2.95, top + 2, 3.55], 0.03, 0.02, 0xa5a9a8, low ? 4 : 8),
    rod([-2.95, top + 2, 3.55], [-2.95, top + 2.5, 3.55], 0.012, 0.004, 0xb9bdbc, 4),
    ...[[-0.24, 0], [0.14, 0.2], [0.14, -0.2]].map(([dx = 0, dz = 0]) => bar([-2.95 + dx, top, 3.55 + dz], [-2.95, top + 0.6, 3.55], 0.02, 0x8b908e)),
  );
}

export function towerShell(build: Build): void {
  walls(build);
  hangings(build);
  roof(build);
}

// ── 升降路 ───────────────────────────────────────────────────────────────

/** 一層停車架多高；從哪裡到哪裡看得到（正上方的鏡頭在 21 公尺高）。 */
const RACK = { from: 3.5, to: 22, step: 1.61 } as const;

/** 門廳上面：外牆的背面、鋼柱與橫梁。只有正上方的鏡頭看得到，所以又暗又簡單。 */
export function hoistway({ parts, low }: Build): void {
  const [x, dark, steel] = [3.2, 0x474e50, 0x59646a];
  const { from, to, step } = RACK;
  const [z0, z1] = [ROOM.back - 0.06, ROOM.front];
  parts.trim.push(
    ...[-1, 1].map((side) => only(block(side > 0 ? x : -x - 0.02, side > 0 ? x + 0.02 : -x, from, to, z0, z1, dark), side > 0 ? 'left' : 'right')),
    only(block(-x, x, from, to, z0 - 0.02, z0, dark), 'front'),
    only(block(-x, x, from, to, z1, z1 + 0.02, dark), 'back'),
  );
  const levels = Array.from({ length: Math.floor((to - from) / step) }, (_, level) => from + 0.6 + level * step);
  for (const side of [-1, 1]) {
    const face = side > 0 ? 'left' : 'right';
    const [x0, x1] = side > 0 ? [3.05, x] : [-x, -3.05];
    parts.trim.push(
      ...[-3.2, -0.95, 1.25, 3.42].map((z) => only(block(x0, x1, from, to, z - 0.1, z + 0.1, steel), face, 'front', 'back')),
      ...levels.filter((_, level) => !low || level % 3 === 0).map((y) => only(block(x0, x1, y, y + 0.12, z0, z1, shade(steel, 0.85)), face, 'up', 'down')),
    );
  }
}

/** 停在上面的車與鐵板的底：從門廳往上看是一片黑影。擋住正上方的鏡頭時整個看穿。 */
export function parkedAbove({ parts }: Build): void {
  const [iron, under] = [0x23282b, 0x15181a];
  for (const [y, z] of [[4.4, -2.2], [4.4, 2.4], [6.1, -2.2], [6.1, 2.4]] as const) {
    parts.trim.push(
      block(-2.67, 2.67, y, y + 0.09, z - 1.05, z + 1.05, iron),
      ...[-0.72, 0.72].map((dz) => only(block(-2.67, 2.67, y - 0.12, y, z + dz - 0.05, z + dz + 0.05, shade(iron, 1.3)), 'front', 'back', 'down')),
      block(-2.1, 2.1, y + 0.32, y + 0.8, z - 0.82, z + 0.82, under),
      ...[-1.25, 1.25].flatMap((x) => [-0.72, 0.72].map((dz) => block(x - 0.3, x + 0.3, y + 0.09, y + 0.66, z + dz - 0.1, z + dz + 0.1, 0x0d0e0f))),
    );
  }
  // 最上面蓋一片：再上去什麼都看不到。
  parts.trim.push(only(block(-3.2, 3.2, 7.3, 7.32, ROOM.back, ROOM.front, 0x0f1112), 'down', 'up'));
}
