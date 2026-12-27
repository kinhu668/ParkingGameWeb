// 遠處的樓（SitePlan.backdrops）：路口對面與街廓後面，一棟十幾個方塊；白天可以加樓上的窗，晚上另外有亮著的窗。單位是英尺。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { BackdropPlan } from '../sites/sitePlan';
import { glowing, pick, type Rgb } from './interiorKit';
import { block as solid, box, only } from './partShapes';

/** 樓上每一層窗的中心高度；正面每一格的中心與一格多寬。 */
const upperFloors = (height: number): number[] => Array.from({ length: Math.floor((height - 9) / 9.5) }, (_, floor) => 15.5 + 9.5 * floor);
const facadeBays = (width: number): { readonly bays: readonly number[]; readonly bayWidth: number } => {
  const count = Math.max(2, Math.round(width / 15));
  return { bays: Array.from({ length: count }, (_, bay) => ((bay + 0.5) / count - 0.5) * width), bayWidth: width / count };
};
/** 一格櫥窗上面兩扇窗，避開格與格之間的壁柱。 */
const windowColumns = (width: number): number[] => {
  const { bays, bayWidth } = facadeBays(width);
  return bays.flatMap((along) => [along - bayWidth * 0.21, along + bayWidth * 0.21]);
};

/** 樓上白天的窗：窗框、上下兩扇玻璃、窗台；玻璃有深有淺（映著天），有的拉下一截窗簾。 */
function dayWindows({ x, z, facingX, facingZ, width, height }: BackdropPlan): BufferGeometry[] {
  const rng = createRng(Math.round(Math.abs(x) * 11 + Math.abs(z) * 5));
  const flat = (along: number, half: number, y0: number, y1: number, out: number, color: number): BufferGeometry => only(solid(along - half, along + half, y0, y1, 0, out, color), 'front');
  return upperFloors(height)
    .flatMap((y) =>
      windowColumns(width).flatMap((along) => {
        const blind = rng() < 0.45 ? 0.8 + rng() * 3.4 : 0;
        return [
          flat(along, 1.95, y - 2.85, y + 2.85, 0.04, 0xb9b3a6),
          flat(along, 1.65, y - 2.55, y + 2.55 - blind, 0.08, pick(rng, [0x222c32, 0x2b373f, 0x3a4a54, 0x5a6f7c], 0x2b373f)),
          ...(blind > 0 ? [flat(along, 1.65, y + 2.55 - blind, y + 2.55, 0.08, 0xa8a08e)] : []),
          flat(along, 1.65, y - 0.1, y + 0.1, 0.12, 0xb9b3a6),
          only(solid(along - 2.2, along + 2.2, y - 3.2, y - 2.85, 0, 0.45, 0xa9a294), 'front', 'up', 'down'),
        ];
      }),
    )
    .map((piece) => piece.rotateY(Math.atan2(facingX, facingZ)).translate(x, 0, z));
}

/** 遠處的樓：素牆、女兒牆的壓頂、一排深色的窗或櫥窗、雨棚。 */
export function backdropBuilding(plan: BackdropPlan): BufferGeometry[] {
  const { x, z, facingX, facingZ, width, depth, height, wall, accent, windows } = plan;
  // 正面沿 (facingZ, −facingX) 方向展開；全部與座標軸平行。
  const acrossX = facingZ !== 0;
  const block = (along: number, wide: number, out0: number, out1: number, y0: number, y1: number, color: number): BufferGeometry => {
    const middle = (out0 + out1) / 2;
    const thick = Math.abs(out1 - out0);
    return box(
      acrossX ? wide : thick,
      y1 - y0,
      acrossX ? thick : wide,
      x + (acrossX ? along : facingX * middle),
      y0,
      z + (acrossX ? facingZ * middle : along),
      color,
    );
  };
  const parts = [
    block(0, width, -depth, 0, 0, height, wall),
    block(0, width + 1, -depth - 0.5, 0.5, height, height + 0.9, 0x8d8376),
    block(0, width - 4, 0, 4, 10, 10.8, accent),
    block(0, width, 0, 0.3, 0, 2.2, 0x776c60),
  ];
  const { bays, bayWidth } = facadeBays(width);
  for (const along of bays) {
    parts.push(block(along, bayWidth * 0.72, 0, 0.15, 2.2, 9.4, 0x1c2529));
    parts.push(block(along, 0.3, 0, 0.35, 2.2, 9.4, 0xb9b3a6));
    parts.push(block(along + bayWidth / 2, 1.4, 0, 0.6, 0, height, wall));
  }
  return windows ? [...parts, ...dayWindows(plan)] : parts;
}

/** 遠處的樓晚上亮著的窗：樓上正面與兩側，大約三扇裡有一扇；樓下幾格打烊了還留著燈的櫥窗。 */
export function backdropLights({ x, z, facingX, facingZ, width, depth, height }: BackdropPlan): BufferGeometry[] {
  const rng = createRng(Math.round(Math.abs(x) * 7 + Math.abs(z) * 13));
  const pane = (wide: number, tall: number, along: number, y: number, light: Rgb): BufferGeometry => glowing(new PlaneGeometry(wide, tall).translate(along, y, 0.08), light);
  // 推拉窗：上下兩扇，下面那扇的窗簾放下來一點，暗一些。
  const sash = (along: number, y: number, light: Rgb): BufferGeometry[] => [pane(3, 2.15, along, y + 1.2, light), pane(3, 2.15, along, y - 1.2, [light[0] * 0.72, light[1] * 0.7, light[2] * 0.66])];
  const upstairs = (columns: readonly number[]): BufferGeometry[] =>
    upperFloors(height).flatMap((y) =>
      columns
        .filter(() => rng() < 0.36)
        .flatMap((along) => sash(along, y, pick(rng, [[0.44, 0.26, 0.11], [0.3, 0.2, 0.1], [0.16, 0.1, 0.045], [0.09, 0.12, 0.17]], [0.3, 0.2, 0.1]))),
    );
  const { bays, bayWidth } = facadeBays(width);
  const sides = Array.from({ length: Math.floor(depth / 9) }, (_, index) => 4.5 + 9 * index - depth / 2);
  const parts = [
    ...upstairs(windowColumns(width)),
    ...[-1, 1].flatMap((side) => upstairs(sides).map((piece) => piece.rotateY((side * Math.PI) / 2).translate((side * width) / 2, 0, -depth / 2))),
    // 店裡深處的一盞燈：上半面牆亮、下半是櫃檯的影子。
    ...bays.filter(() => rng() < 0.4).flatMap((along) =>
      ([[7.6, 3.6, [0.034, 0.021, 0.01]], [4, 3.6, [0.011, 0.008, 0.006]]] as const).map(([y, tall, light]) => pane(bayWidth * 0.72, tall, along, y, light).translate(0, 0, 0.09)),
    ),
  ];
  return parts.map((piece) => piece.rotateY(Math.atan2(facingX, facingZ)).translate(x, 0, z));
}
