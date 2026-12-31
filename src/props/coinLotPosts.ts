// 5-4 投幣停車場裡立著的東西：入口的價目牌、場內唯一的一盞燈、出口的反光鏡、のぼり旗、繳費機前面的護欄。
// 位置是關卡的座標（英尺）。
import { CircleGeometry, PlaneGeometry, type BufferGeometry } from 'three';
import { bent } from './alleyKit';
import { banner, cameraStrip, letterP, mirrored, prices, vacancy } from './coinLotSigns';
import { solid } from './furnitureShapes';
import { dot, glowing } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import type { Build } from './neonKit';
import { bar, block, only, rod, type BoxFace, type Point } from './partShapes';
import { disc, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const AROUND: readonly BoxFace[] = ['front', 'back', 'left', 'right', 'up'];
const [YELLOW, BLACK, IRON, FRAME, GALVANISED] = [0xc6951a, 0x1c1c1b, 0x33373a, 0x6d7274, 0x9ba1a1];

/** 立在這裡的柱子；obstacleOutlines.ts 照著同一個位置。 */
export const LAMP = { x: -18.4, z: -10.6, y: 16.5 } as const;
export const BOARD = { x: 18.4, z: 11.2 } as const;
/** 價目牌佔的地方：牌子與底下的柱子。 */
export const BOARD_BLOCKS: readonly BuildingBlock[] = [
  { x0: BOARD.x - 2.7, x1: BOARD.x + 2.7, back: BOARD.z - 0.36, front: BOARD.z + 0.36, base: 3.3, top: 17.95 },
  { x0: BOARD.x - 0.3, x1: BOARD.x + 0.3, back: BOARD.z - 0.3, front: BOARD.z + 0.3, top: 3.3 },
];

/** 兩面都亮的燈箱，中心在 x = 0、z = 0：鐵皮的框比壓克力的牌面凸出一點。paints 依序是朝 +Z 與 −Z 的那一面。 */
function lightBox({ parts, faces }: Build, [x0, x1, y0, y1]: Opening, paints: readonly [SignPainter, SignPainter], frame: number, glow: number, px: number): void {
  const [half, lip, set] = [0.36, 0.13, 0.05];
  parts.trim.push(only(block(x0, x1, y0, y1, -half, half, frame), 'left', 'right', 'up', 'down'));
  const size = [x1 - x0 - 2 * lip, y1 - y0 - 2 * lip] as const;
  paints.forEach((paint, index) => {
    const face = wall([x0, x1, y0, y1], half, frame, [[x0 + lip, x1 - lip, y0 + lip, y1 - lip]], set);
    parts.trim.push(index === 0 ? face : face.rotateY(Math.PI));
    faces.push({ size, shape: flat(size, [0, (y0 + y1) / 2, (half - set) * (index === 0 ? 1 : -1)], index === 0 ? 180 : 0), paint, glow, px });
  });
}

/** 入口的價目牌：整條街上最亮的一塊，原點是柱子，朝南。人行道的頂面是 y = 0.5。實心的零件全用 trim，淡掉的時候只有一個網格。 */
export function priceBoard(build: Build): void {
  const { parts, low } = build;
  const sides = low ? 8 : 16;
  parts.trim.push(tube(0.27, 0.3, 17.4, 0, 0.5, 0, YELLOW, sides), disc(0.27, 0, 17.9, 0, YELLOW, sides));
  parts.trim.push(only(block(-0.62, 0.62, 0.5, 0.6, -0.62, 0.62, 0x7b8082), ...AROUND));
  for (const [x, z] of low ? [] : ([[-0.46, -0.46], [0.46, -0.46], [0.46, 0.46], [-0.46, 0.46]] as const)) {
    parts.trim.push(tube(0.07, 0.07, 0.16, x, 0.6, z, 0xa9adae, 6), disc(0.07, x, 0.76, z, 0xa9adae, 6));
    parts.trim.push(only(bar([x * 0.5, 1.35, z * 0.5], [x * 0.95, 0.6, z * 0.95], 0.07, 0x7b8082), 'left', 'right', 'up', 'down'));
  }
  lightBox(build, [-2.7, 2.7, 12.55, 17.95], [letterP, letterP], FRAME, 1.9, 44);
  lightBox(build, [-2.7, 2.7, 9.95, 12.4], [vacancy, vacancy], 0x23262a, 2.2, 60);
  lightBox(build, [-2.5, 2.5, 3.3, 9.8], [prices('← 入口'), prices('入口 →')], FRAME, 1.5, 60);
  // 桿子上的電源箱與接上去的電線管。
  parts.trim.push(only(block(-0.24, 0.24, 1.5, 2.5, 0.27, 0.56, 0xa3a59f), 'front', 'left', 'right', 'up', 'down'));
  parts.trim.push(only(block(-0.08, 0.08, 1.92, 2.04, 0.56, 0.58, BLACK), 'front'));
  parts.trim.push(pipe([[0, 2.5, 0.38], [0, 3.32, 0.33]], 0.05, 0xa3a59f, 6, 'open'));
}

/** 場內唯一的一盞燈：後牆前面的一根鋼管桿、往車道伸的一條 LED，下面掛著攝影機與牌子。 */
function lotLamp({ parts, faces, options, low }: Build): void {
  const { x, z, y } = LAMP;
  const sides = low ? 6 : 12;
  parts.metal.push(tube(0.15, 0.22, y + 0.2, x, 0, z, GALVANISED, sides), disc(0.15, x, y + 0.2, z, GALVANISED, sides));
  parts.stone.push(tube(0.36, 0.42, 0.34, x, 0, z, 0x9b968b, sides), disc(0.36, x, 0.34, z, 0x9b968b, sides));
  // 燈臂與燈：略往上翹。
  const lean = (geometry: BufferGeometry): BufferGeometry => geometry.rotateZ(0.07).translate(x, y, z);
  parts.metal.push(lean(only(block(0, 1.3, -0.09, 0.09, -0.09, 0.09, GALVANISED), 'front', 'back', 'up', 'down')));
  parts.trim.push(lean(only(block(0.9, 4.1, -0.04, 0.16, -0.42, 0.42, IRON), ...AROUND)));
  for (let fin = 1.2; !low && fin < 3.9; fin += 0.3) {
    parts.trim.push(lean(only(block(fin, fin + 0.05, 0.16, 0.26, -0.36, 0.36, IRON), 'left', 'right', 'up', 'front', 'back')));
  }
  const lens = only(block(1, 4, -0.09, -0.045, -0.34, 0.34, 0xffffff), 'down', 'front', 'back', 'left', 'right');
  parts.inside.push(lean(glowing(lens, options.lampsLit ? [6.2, 6.4, 6.6] : [0.62, 0.64, 0.66])));
  // 攝影機朝入口；牌子朝停車場。
  const eye: Point = [x + 0.62, 10.5, z + 0.2];
  parts.trim.push(only(bar([x, 10.7, z], [x + 0.4, 10.62, z + 0.12], 0.08, 0xc4c6c2), 'left', 'right', 'up', 'down'));
  parts.enamel.push(rod([x + 0.25, 10.66, z + 0.06], [x + 0.98, 10.4, z + 0.32], 0.13, 0.13, 0xcfd0cb, low ? 6 : 12));
  parts.matte.push(rod([eye[0] + 0.35, 10.405, eye[2] + 0.115], [eye[0] + 0.385, 10.39, eye[2] + 0.13], 0.1, 0.1, BLACK, low ? 6 : 12));
  parts.trim.push(only(block(x + 0.2, x + 0.24, 5.2, 8.7, z - 0.27, z + 0.27, 0x8f9596), ...AROUND, 'down'));
  faces.push({ size: [0.5, 3.4], shape: flat([0.5, 3.4], [x + 0.265, 6.95, z], 90), paint: cameraStrip, px: 60 });
}

/** 出口的反光鏡：貼著南牆的橘桿子，鏡面朝駕駛轉過來一點。離牆不到 1 ft。 */
function roadMirror({ parts, faces, low }: Build): void {
  const [x, z, y, sides] = [13.4, 31.78, 8.2, low ? 12 : 28];
  const orange = 0xc05a18;
  parts.enamel.push(tube(0.125, 0.125, 9.1, x, 0, z, orange, low ? 6 : 12), disc(0.125, x, 9.1, z, orange, 8));
  const aim = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(0.12).rotateY(Math.PI + 0.24).translate(x, y, z - 0.3);
  parts.enamel.push(aim(pipe(Array.from({ length: sides }, (_, index): Point => {
    const angle = (index / sides) * Math.PI * 2;
    return [1.03 * Math.cos(angle), 1.03 * Math.sin(angle), 0];
  }), 0.06, orange, low ? 4 : 7, 'joined')));
  parts.trim.push(aim(dot(0, 0, 0, 1.03, 0xb5b8b4, sides).rotateY(Math.PI)));
  faces.push({ size: [2, 2], shape: aim(new CircleGeometry(1, sides).translate(0, 0, 0.03)), paint: mirrored, px: 80, glow: 0.75, always: true });
}

/** のぼり旗：注水的底座、細桿子、濕了往下垂的布。布跟馬路垂直，開過來的人才看得到。 */
function flag({ parts, faces, low }: Build, x: number, z: number, sway: number): void {
  const ground = 0.5;
  parts.matte.push(solid(low ? 'low' : 'high')(x - 0.62, x + 0.62, ground, ground + 0.36, z - 0.62, z + 0.62, 0.08, 0x2a3f7a));
  parts.enamel.push(tube(0.045, 0.045, 7.9, x, ground + 0.3, z, 0xd2d3cd, 6));
  parts.trim.push(rod([x - 0.05, 8.32, z], [x + 1.98, 8.32, z], 0.03, 0.03, 0xd2d3cd, 5));
  const [wide, tall, columns, rows] = [1.9, 5.7, low ? 3 : 8, low ? 4 : 14];
  const cloth = new PlaneGeometry(wide, tall, columns, rows);
  const positions = cloth.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    const [across, down] = [positions.getX(index) / wide + 0.5, 0.5 - positions.getY(index) / tall];
    // 上緣綁在橫桿上是直的；越往下越往桿子收、皺得越深。
    positions.setXYZ(
      index, across * wide * (1 - 0.16 * down * down), -down * tall - 0.12 * across * down,
      (0.03 + 0.17 * down) * Math.sin(across * 5.2 + down * 2.4 + sway) * across + 0.2 * sway * down * across,
    );
  }
  cloth.computeVertexNormals();
  faces.push({ size: [wide, tall], shape: cloth.translate(x + 0.06, 8.28, z), paint: banner, cloth: true, px: 44 });
}

/** 黃黑相間的ㄇ字護欄：擋在繳費機前面。 */
export function hoop({ parts, low }: Build, from: readonly [x: number, z: number], to: readonly [x: number, z: number], height: number): void {
  const [[ax, az], [bx, bz]] = [from, to];
  const [radius, sides, turn] = [0.12, low ? 5 : 10, 0.32];
  const bands = 4;
  for (const [x, z] of [from, to]) {
    for (let band = 0; band < bands; band += 1) {
      const [y0, y1] = [((height - turn) * band) / bands, ((height - turn) * (band + 1)) / bands];
      parts.enamel.push(tube(radius, radius, y1 - y0, x, y0, z, band % 2 === 0 ? BLACK : YELLOW, sides));
    }
    parts.metal.push(tube(0.2, 0.22, 0.06, x, 0, z, 0x6b7072, sides), disc(0.2, x, 0.06, z, 0x6b7072, sides));
  }
  parts.enamel.push(pipe(bent([[ax, height - turn, az], [ax, height, az], [bx, height, bz], [bx, height - turn, bz]], turn, low ? 2 : 5), radius, BLACK, sides, 'open'));
  const middle = (share: number): Point => [ax + (bx - ax) * share, height, az + (bz - az) * share];
  parts.enamel.push(pipe([middle(0.32), middle(0.68)], radius + 0.006, YELLOW, sides, 'open'));
}

export function lotPosts(build: Build): void {
  lotLamp(build);
  roadMirror(build);
  flag(build, 15.7, -3.4, 0.5);
  flag(build, 15.7, -16.8, -0.3);
}
