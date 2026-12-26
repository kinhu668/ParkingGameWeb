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
  const upstairs = (length: number): BufferGeometry[] => {
    const count = Math.floor(length / 8);
    const floors = Array.from({ length: Math.floor((height - 9) / 9.5) }, (_, floor) => 15.5 + 9.5 * floor);
    return floors.flatMap((y) =>
      Array.from({ length: count }, (_, index) => ((index + 0.5) / count - 0.5) * length)
        .filter(() => rng() < 0.36)
        .map((along) => pane(3, 4.6, along, y, pick(rng, [[1.5, 0.98, 0.46], [1.15, 0.86, 0.5], [0.8, 0.52, 0.26], [0.42, 0.55, 0.75]], [1, 0.7, 0.4]))),
    );
  };
  const bays = Math.max(2, Math.round(width / 15));
  const shops = Array.from({ length: bays }, (_, bay) => ((bay + 0.5) / bays - 0.5) * width).filter(() => rng() < 0.4);
  const parts = [
    ...upstairs(width),
    ...[-1, 1].flatMap((side) => upstairs(depth).map((piece) => piece.rotateY((side * Math.PI) / 2).translate((side * width) / 2, 0, -depth / 2))),
    ...shops.map((along) => pane((width / bays) * 0.72, 7.2, along, 5.8, [0.5, 0.36, 0.2]).translate(0, 0, 0.09)),
  ];
  return parts.map((piece) => piece.rotateY(Math.atan2(facingX, facingZ)).translate(x, 0, z));
}
