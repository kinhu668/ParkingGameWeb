// 5-4 投幣停車場的四邊與地上：後面兩皮空心磚的矮牆與看得穿的鋼網、朝人行道的圍籬、五格的鎖板與感應器。
// 位置是關卡的座標（英尺）。後牆與鋼網不登記成會淡掉的東西：停好以後兩個鏡頭都從它上面看過去。
import { BufferAttribute, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { LOCK_PLATE_UP_RAD } from '../effects/lockPlate';
import { notice, stallNumber, stallPlate, usage } from './coinLotSigns';
import { glowing, turned } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { block, only, polygons, rod, shade, type BoxFace, type Point } from './partShapes';
import { clip } from './paving';
import { disc, stain, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const BOTH: readonly BoxFace[] = ['front', 'back'];
const AROUND: readonly BoxFace[] = ['front', 'back', 'left', 'right', 'up'];
const [GALVANISED, YELLOW, BLACK] = [0x9ba1a1, 0xc6951a, 0x1f1f1d];

/** 五格的中線，由北往南；鎖板掀起來的是停著車的四格。 */
export const STALLS = [
  { z: -22.9, stall: 5 }, { z: -14.7, stall: 4 }, { z: -6.5, stall: 3 }, { z: 1.7, stall: 2 }, { z: 9.9, stall: 1 },
] as const;
export const OPEN_STALL = 2;

// ── 鋼網 ─────────────────────────────────────────────────────────────────

/** 鋼網的一根線：遠了比一個像素還細，wires 的材質會把它撐寬再淡掉。 */
function strand(from: Point, to: Point, radius: number): BufferGeometry {
  const piece = pipe([from, to], radius, 0xffffff, 3, 'open').deleteAttribute('uv').deleteAttribute('color');
  return piece.setAttribute('radiusM', new BufferAttribute(new Float32Array(piece.getAttribute('position').count).fill(ftToM(radius)), 1));
}

/** 點焊的鋼網圍籬，沿著 x：柱子在 posts，從 foot 立到網子上面一點。 */
function meshFence({ parts, low }: Build, posts: readonly number[], foot: number, [y0, y1]: readonly [number, number]): void {
  const [first, last] = [Math.min(...posts), Math.max(...posts)];
  for (const x of posts) {
    parts.metal.push(only(block(x - 0.08, x + 0.08, foot, y1 + 0.05, -0.11, 0.03, GALVANISED), ...AROUND));
    if (!low) {
      parts.trim.push(only(block(x - 0.095, x + 0.095, y1 + 0.05, y1 + 0.09, -0.125, 0.045, 0x3a3e40), ...AROUND));
      for (const y of [y0 + 0.35, y1 - 0.3]) {
        parts.trim.push(only(block(x - 0.05, x + 0.05, y, y + 0.09, 0.03, 0.085, 0x6d7375), 'front', 'left', 'right', 'up', 'down'));
      }
    }
  }
  const count = Math.round((last - first) / (low ? 0.42 : 0.18));
  for (let index = 0; index <= count; index += 1) {
    const x = first + ((last - first) * index) / count;
    parts.wires.push(strand([x, y0, 0.05], [x, y1, 0.05], 0.0072));
  }
  // 橫的每隔半呎一根，上下兩處是兩根一組的加強肋。
  const levels = low ? [y0 + 0.04, y1 - 0.04] : [y0 + 0.04, y0 + 0.4, y0 + 0.5, (y0 + y1) / 2 - 0.25, (y0 + y1) / 2 + 0.25, y1 - 0.5, y1 - 0.4, y1 - 0.04];
  for (const y of levels) {
    parts.wires.push(strand([first, y, 0.064], [last, y, 0.064], 0.0085));
  }
}

// ── 後面的矮牆 ───────────────────────────────────────────────────────────

/** 磚一塊 40 × 20 cm，直縫對直縫砌；頂上一排壓頂。沿著 x 從 z0 到 z1（關卡的 z），朝西。 */
function backWall(build: Build): void {
  const { parts, low } = build;
  const [z0, z1, course] = [-27, 32, 0.56];
  const rng = createRng(31);
  const long = low ? 5.244 : 1.311;
  parts.stone.push(only(block(z0, z1, 0, course * 2, -0.21, 0.21, 0x5f5c56), ...BOTH));
  for (const row of [0, 1]) {
    for (let x = z0; x < z1 - 0.1; x += long) {
      // 底下那一皮吸了雨水，比較深。
      const tone = shade(0x9d988d, (row === 0 ? 0.74 : 0.94) * (0.9 + 0.18 * rng()));
      parts.stone.push(only(block(x + 0.014, Math.min(x + long, z1) - 0.014, row * course + 0.014, (row + 1) * course - 0.014, -0.25, 0.25, tone), ...BOTH));
    }
  }
  const cap = low ? 11.8 : 1.967;
  for (let x = z0; x < z1 - 0.1; x += cap) {
    parts.stone.push(only(block(x + 0.012, Math.min(x + cap, z1) - 0.012, course * 2, 1.3, -0.29, 0.29, shade(0xaaa59a, 0.9 + 0.16 * rng())), ...AROUND));
  }
  if (!low) {
    for (let x = z0 + 3; x < z1; x += 5.9) {
      parts.stains.push(stain(x, 5, 1.12, 5, 0.9, 0.25, 500 + Math.round(x)), stain(x, 5, 1.12, 5, 0.9, 0.25, 700 + Math.round(x)).rotateY(Math.PI).translate(2 * x, 0, 0));
    }
  }
  // 柱子立在車格線上：停好的車尾後面沒有柱子。
  meshFence(build, [-26.8, -18.8, -10.6, -2.4, 5.8, 14, 22.6, 31.8], 1.28, [1.36, 4]);
}

// ── 圍籬上的牌子 ─────────────────────────────────────────────────────────

/** 一塊鐵皮牌子，用束帶綁在網子上：朝 +Z，背面是沒上漆的鐵皮。 */
function hung({ parts, faces, low }: Build, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, px = 60): void {
  const size = [x1 - x0, y1 - y0] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.035]), paint, px });
  parts.trim.push(only(block(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, z - 0.02, z + 0.012, 0x8f9596), ...AROUND, 'down'));
  for (const x of low ? [] : [x0 + 0.12, x1 - 0.12]) {
    for (const y of [y0 + 0.1, y1 - 0.1]) {
      parts.trim.push(only(block(x - 0.03, x + 0.03, y - 0.03, y + 0.03, z + 0.03, z + 0.055, 0x44484a), 'front', 'up', 'left', 'right'));
    }
  }
}

/** 朝人行道的圍籬：水泥的底座、鋼網、上面一根扶手；x 往北，朝東。 */
function streetFence(build: Build): void {
  const { parts, low } = build;
  const [south, north] = [-14.9, 27];
  const rng = createRng(47);
  const step = low ? 14 : 3.49;
  for (let x = south; x < north - 0.1; x += step) {
    const [left, right] = [x + 0.012, Math.min(x + step, north) - 0.012];
    parts.stone.push(only(block(left, right, -0.1, 0.94, -0.23, 0.23, shade(0xa39e93, 0.88 + 0.18 * rng())), ...AROUND));
  }
  const posts = [-14.6, -8.2, -1.6, 5, 11.6, 18.2, 26.8];
  meshFence(build, posts, 0.9, [1.05, 3.45]);
  parts.metal.push(pipe([[south + 0.1, 3.6, -0.04], [north, 3.6, -0.04]], 0.085, GALVANISED, low ? 5 : 9));
}

/** 牌子：一面給走過去的人，一面給停車場裡的人。 */
function boards(build: Build): void {
  const fence = 14.65;
  placed(build, 90, [fence + 0.12, 0, 0], (side) => {
    hung(side, [-10.6, -7.6, 1.5, 3.2], 0, notice(['← 入口', '#ffd21a', '#17171a'], ['コインパーキング', '24時間営業'], '#17171a', '#ffd21a'));
    hung(side, [0.6, 3.2, 1.6, 3.1], 0, notice(['貸会議室', '#1f3a8a', '#ffffff'], ['1時間から', '隣のビル 6階'], '#eef0ea', '#1f3a8a'));
    hung(side, [13, 15.4, 1.55, 3.15], 0, notice(['月極駐車場', '#1f7a4a', '#ffffff'], ['空きあり'], '#f2f3ec', '#1f7a4a'));
  });
  placed(build, 270, [fence - 0.15, 0, 0], (side) => {
    hung(side, [10.6, 12.6, 1.5, 3.2], 0, notice(['徐行', '#d81f1a', '#ffffff'], ['歩行者に', 'ご注意'], '#f4f2ea', '#17171a'));
    hung(side, [2, 4.8, 1.55, 3.1], 0, notice(['アイドリングストップ', '#1f7a4a', '#ffffff'], ['エンジンを', '切りましょう'], '#eef3ea', '#1f7a4a'));
    hung(side, [-21.4, -18.8, 1.6, 3.1], 0, notice(['時計・鍵', '#7a1f24', '#fff1d8'], ['修理いたします', '隣のビル 1階'], '#f4ecd8', '#5a1a1e'));
  });
  // 後面的網子上：使用方法。下緣高過矮牆，底下兩根角鐵。
  placed(build, 90, [-18.98, 0, 0], (side) => {
    hung(side, [-23.2, -20.2, 1.62, 4.62], 0, usage, 80);
    for (const x of [-22.9, -20.5]) {
      side.parts.metal.push(only(block(x - 0.05, x + 0.05, 1.28, 4.55, -0.12, -0.03, 0x7d8385), ...AROUND));
    }
    for (const { z, stall } of STALLS) {
      const paint = stallPlate[stall - 1];
      if (paint !== undefined) {
        side.faces.push({ size: [0.95, 0.72], shape: flat([0.95, 0.72], [-z, 0.66, 0.115]), paint, px: 60 });
      }
    }
  });
}

// ── 鎖板 ─────────────────────────────────────────────────────────────────

/** 鉸鏈在 x 的哪裡；掀的那一片往東多長、半寬。 */
export const FLAP = { hinge: -11.5, y: 0.012, long: 1.95, half: 1.2 } as const;

/** 一塊 [x0, x1] × [−half, half] 的黃黑斜紋，躺在 y = 0 朝上。先轉 45 度切成一條一條，再轉回來。 */
function stripes([x0, x1]: readonly [number, number], half: number, pitch: number): BufferGeometry {
  const [middle, turn] = [new Vector2(), Math.PI / 4];
  const outline = [[x0, -half], [x0, half], [x1, half], [x1, -half]].map(([x = 0, z = 0]) => new Vector2(x, z).rotateAround(middle, turn));
  const far = Math.max(...outline.map(({ x }) => x));
  const bands: Vector3[][] = [];
  // 起點錯開一點：切線正好通過角落的話，會多出一條沒有面積的邊。
  for (let at = Math.min(...outline.map(({ x }) => x)) - 0.13 * pitch; at < far; at += pitch) {
    const band = clip(clip(outline, 'x', at, 1), 'x', at + pitch, -1);
    bands.push(band.map((point) => point.clone().rotateAround(middle, -turn)).map(({ x, y }) => new Vector3(x, 0, y)));
  }
  return polygons(bands, bands.map((_, index) => (index % 2 === 0 ? YELLOW : BLACK)), new Vector3((x0 + x1) / 2, -9, 0));
}

/**
 * 會掀的那一片：原點是鉸鏈，平躺時往 +X。前緣與兩側往下折的板子平躺時藏在路面底下，掀起來才看得到。
 * 前緣一條斜紋，後面是刷黃漆的鐵板。
 */
export function flap(): BufferGeometry[] {
  const { long, half } = FLAP;
  const [top, plain, drop] = [0.024, 1.18, long * Math.tan(LOCK_PLATE_UP_RAD) - 0.02];
  const corner = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  return [
    only(block(0, plain, 0, top, -half, half, YELLOW), 'up', 'left', 'front', 'back'),
    stripes([plain, long], half, 0.36).translate(0, top, 0),
    stripes([-top, drop], half, 0.36).rotateZ(-Math.PI / 2).translate(long, 0, 0),
    polygons([-half, half].map((z) => [corner(0.08, 0, z), corner(long, 0, z), corner(long, -drop, z)]), shade(YELLOW, 0.72), corner(1, 0, 0)),
    // 兩道壓出來的筋。
    ...[-0.5, 0.5].map((z) => only(block(0.2, plain - 0.12, top, top + 0.008, z - 0.09, z + 0.09, shade(YELLOW, 1.12)), 'up', 'front', 'back', 'left', 'right')),
  ];
}

/** 一格的鎖板：釘在地上的鐵框、鉸鏈、感應器與地上的號碼；停著車的那一片是掀起來的。全部比路面高不到半吋。 */
function lockUnit({ parts, faces, options, low }: Build, z: number, stall: number): void {
  const taken = stall !== OPEN_STALL;
  const { hinge, y, long, half } = FLAP;
  const [x0, x1, side, height] = [hinge - 0.28, hinge + long + 0.32, half + 0.15, 0.024];
  const frame = (from: number, to: number, a: number, b: number): BufferGeometry => only(block(from, to, 0, height, z + a, z + b, 0x6b7072), ...AROUND);
  parts.metal.push(
    frame(x0, hinge - 0.02, -side, side), frame(hinge + long + 0.02, x1, -side, side),
    frame(hinge - 0.02, hinge + long + 0.02, -side, -half - 0.01), frame(hinge - 0.02, hinge + long + 0.02, half + 0.01, side),
  );
  parts.matte.push(only(block(hinge - 0.02, hinge + long + 0.02, 0, 0.01, z - half - 0.01, z + half + 0.01, 0x101112), 'up'));
  parts.steel.push(rod([hinge, 0.004, z - half], [hinge, 0.004, z + half], 0.032, 0.032, 0x8f9496, low ? 5 : 8));
  for (const [x, dz] of low ? [] : ([[x0 + 0.13, -1.1], [x0 + 0.13, 0], [x0 + 0.13, 1.1], [x1 - 0.14, -1.1], [x1 - 0.14, 0], [x1 - 0.14, 1.1]] as const)) {
    parts.steel.push(disc(0.055, x, height + 0.006, z + dz, 0xa9adae, 6));
  }
  if (taken) {
    parts.trim.push(...flap().map((piece) => piece.rotateZ(LOCK_PLATE_UP_RAD).translate(hinge, y, z)));
  }

  // 圓的感應器：有車亮紅燈、空著亮綠燈。
  const [px, pz, sides] = [hinge + 1, z + 1.86, low ? 8 : 20];
  parts.trim.push(turned([[0.27, 0], [0.25, 0.022], [0.13, 0.03], [0.001, 0.03]], px, pz, 0x4a4e50, sides));
  parts.inside.push(glowing(disc(0.12, px, 0.037, pz, 0xffffff, sides), !options.lampsLit ? [0.3, 0.3, 0.3] : taken ? [2.6, 0.2, 0.12] : [0.25, 2.8, 0.7]));
  const paint = stallNumber[stall - 1];
  if (paint !== undefined) {
    faces.push({ size: [2.3, 2.3], shape: flat([2.3, 2.3], [-4.1, 0.03, z], 90, -90), paint, cloth: true, px: 48 });
  }
}

export function lotEdges(build: Build): void {
  placed(build, 270, [-19.15, 0, 0], backWall);
  placed(build, 90, [14.65, 0, 0], streetFence);
  boards(build);
  for (const { z, stall } of STALLS) {
    lockUnit(build, z, stall);
  }
}
