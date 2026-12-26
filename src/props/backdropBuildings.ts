// 遠處的樓（SitePlan.backdrops）：路口對面與街廓後面，一棟十幾個方塊；晚上另外有亮著的窗。單位是英尺。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { BackdropPlan } from '../sites/sitePlan';
import { glowing, pick, type Rgb } from './interiorKit';
import { box } from './partShapes';

/** 遠處的樓：素牆、女兒牆的壓頂、一排深色的窗或櫥窗、雨棚。 */
export function backdropBuilding({ x, z, facingX, facingZ, width, depth, height, wall, accent }: BackdropPlan): BufferGeometry[] {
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
  const bays = Math.max(2, Math.round(width / 15));
  for (let bay = 0; bay < bays; bay += 1) {
    const along = ((bay + 0.5) / bays - 0.5) * width;
    parts.push(block(along, (width / bays) * 0.72, 0, 0.15, 2.2, 9.4, 0x1c2529));
    parts.push(block(along, 0.3, 0, 0.35, 2.2, 9.4, 0xb9b3a6));
    parts.push(block(along + width / bays / 2, 1.4, 0, 0.6, 0, height, wall));
  }
  return parts;
}

/** 遠處的樓晚上亮著的窗：樓上正面與兩側，大約三扇裡有一扇；樓下幾格打烊了還留著燈的櫥窗。 */
export function backdropLights({ x, z, facingX, facingZ, width, depth, height }: BackdropPlan): BufferGeometry[] {
  const rng = createRng(Math.round(Math.abs(x) * 7 + Math.abs(z) * 13));
  const pane = (wide: number, tall: number, along: number, y: number, light: Rgb): BufferGeometry => glowing(new PlaneGeometry(wide, tall).translate(along, y, 0.08), light);
  // 推拉窗：上下兩扇，下面那扇的窗簾放下來一點，暗一些。
  const sash = (along: number, y: number, light: Rgb): BufferGeometry[] => [pane(3, 2.15, along, y + 1.2, light), pane(3, 2.15, along, y - 1.2, [light[0] * 0.72, light[1] * 0.7, light[2] * 0.66])];
  const floors = Array.from({ length: Math.floor((height - 9) / 9.5) }, (_, floor) => 15.5 + 9.5 * floor);
  const upstairs = (columns: readonly number[]): BufferGeometry[] =>
    floors.flatMap((y) =>
      columns
        .filter(() => rng() < 0.36)
        .flatMap((along) => sash(along, y, pick(rng, [[0.44, 0.26, 0.11], [0.3, 0.2, 0.1], [0.16, 0.1, 0.045], [0.09, 0.12, 0.17]], [0.3, 0.2, 0.1]))),
    );
  // 正面一格櫥窗上面兩扇窗，避開格與格之間的壁柱。
  const count = Math.max(2, Math.round(width / 15));
  const bays = Array.from({ length: count }, (_, bay) => ((bay + 0.5) / count - 0.5) * width);
  const sides = Array.from({ length: Math.floor(depth / 9) }, (_, index) => 4.5 + 9 * index - depth / 2);
  const parts = [
    ...upstairs(bays.flatMap((along) => [along - (width / count) * 0.21, along + (width / count) * 0.21])),
    ...[-1, 1].flatMap((side) => upstairs(sides).map((piece) => piece.rotateY((side * Math.PI) / 2).translate((side * width) / 2, 0, -depth / 2))),
    // 店裡深處的一盞燈：上半面牆亮、下半是櫃檯的影子。
    ...bays.filter(() => rng() < 0.4).flatMap((along) =>
      ([[7.6, 3.6, [0.034, 0.021, 0.01]], [4, 3.6, [0.011, 0.008, 0.006]]] as const).map(([y, tall, light]) => pane((width / count) * 0.72, tall, along, y, light).translate(0, 0, 0.09)),
    ),
  ];
  return parts.map((piece) => piece.rotateY(Math.atan2(facingX, facingZ)).translate(x, 0, z));
}
