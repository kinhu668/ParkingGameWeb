// 高頂廂型車的兩側（快遞車與露營車共用）：前門與車窗、右側的滑門與滑軌、防擦條、門把、加油口、折起來的後視鏡、輪拱、車底。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { box, createArchLips, merged, steps } from './carFittings';
import { bothSides, createLoft, type Place } from './carModelKit';
import { createSweep } from './carPanels';
import { smoothstep } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';
import type { VanShell } from './vanBody';
import { ARCH, AXLES_Z, HALF_WIDTH_M, NOSE_END_M, onNose, onSide, sideXM, type VanTail } from './vanShape';
import { createPad, PLASTIC, rounded, roundedBox, tab, type Bodywork, type Outline, type Pieces } from './vanSheet';

const FRONT_WINDOW = [[-1.838, 1.36, 0.05], [-0.92, 1.33, 0.06], [-0.92, 2.02, 0.07], [-1.122, 2.02, 0.09]] as const;
/** 滑門（只有右側）：z 的前後緣、下緣與上緣。 */
const SLIDING_DOOR = { z: [-0.76, 0.53], y: [0.42, 2.3] } as const;
/** 滑軌在滑門後面的葉子板上：z 的頭尾與高度。 */
const RAIL = { z: [0.57, 2.06], y: [1.2, 1.25] } as const;
/** 防擦條的下緣、高度、凸出多少。 */
const RUB_STRIP = { y: 0.6, heightM: 0.1, proudM: 0.016 } as const;

/** 前門的門縫：前緣繞著輪拱走，上緣順著 A 柱。 */
function frontDoor(detail: VehicleDetail): Outline {
  const high = detail === 'high';
  const reachM = ARCH.radiusM + 0.085;
  const around = steps(0.1, 1.28, high ? 5 : 2).map((angleRad) => [AXLES_Z[0] + reachM * Math.cos(angleRad), ARCH.yM + reachM * Math.sin(angleRad), 0] as const);
  return rounded([...around, [-1.975, 1.02, 0.06], [-1.975, 1.34, 0.1], [-1.112, 2.13, 0.07], [-0.83, 2.13, 0.05], [-0.83, 0.423, 0.04]], high ? 2 : 0);
}

/** 一段防擦條：兩端斜著收進鈑金（low 是平切的）。 */
function createRubStrip(place: Place, fromZM: number, toZM: number, detail: VehicleDetail): BufferGeometry {
  const { y, heightM, proudM } = RUB_STRIP;
  const zs = detail === 'high' ? [fromZM, fromZM + 0.02, toZM - 0.02, toZM] : [fromZM, toZM];
  return createSweep(place, zs, (zM) => {
    const outM = detail === 'high' && (zM === fromZM || zM === toZM) ? 0 : proudM;
    return [[y, -0.004], [y + 0.012, outM], [y + heightM - 0.012, outM], [y + heightM, -0.004]];
  });
}

/** 橫的拉柄：黑色的底座上橫著一根握把，中心在 (u, v)。 */
export function fitHandle(work: Bodywork, u: number, v: number): void {
  work
    .lay(tab(u, v, 0.1, 0.034, 0.012, work.detail), 'trim')
    .add(PLASTIC, createPad(work.place, tab(u, v + 0.01, 0.088, 0.013, 0.006, work.detail), 0.004, 0.026, 0.006));
}

/** 折起來的後視鏡：貼著車窗的一片厚殼，外緣剛好在車寬的一半；下面一根粗支臂接到門上。 */
function createFoldedMirror(detail: VehicleDetail): BufferGeometry {
  const [zM, yM, thickM] = [-1.63, 1.57, 0.082];
  const xM = HALF_WIDTH_M - thickM;
  /** 直立的一圈（圓角的梯形）：離窗戶 out、四周縮小 shrink。 */
  const ring = (out: number, shrink: number): Point3[] =>
    rounded(
      ([[-0.105, -0.19, 0.06], [0.1, -0.17, 0.06], [0.115, 0.17, 0.08], [-0.085, 0.19, 0.08]] as const).map(([alongM, upM, radiusM]) => [alongM - Math.sign(alongM) * shrink, upM - Math.sign(upM) * shrink, radiusM - 0.8 * shrink]),
      detail === 'high' ? 2 : 1,
    ).map(([alongM, upM]): Point3 => [xM + out, yM + upM, zM + alongM]);
  const arm = (share: number, sizeM: number): Point3[] => {
    const [x, y, z] = [sideXM(-1.76, 1.4) - 0.01 + share * 0.09, 1.41 + 0.02 * share, -1.755 + 0.07 * share];
    return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([along, up]) => [x, y + up * sizeM, z + along * sizeM]);
  };
  const shell = detail === 'high' ? [ring(0, 0.01), ring(0.02, 0), ring(0.054, 0.005), ring(0.074, 0.024), ring(thickM, 0.056)] : [ring(0.018, 0), ring(0.06, 0.008), ring(thickM, 0.045)];
  return merged([createLoft(shell), createLoft([arm(0, 0.036), arm(1, 0.026)])]);
}

/** 輪拱裡的內襯（朝著輪子）與車底：從任何角度都看不穿。 */
function createUnderbody(tail: VanTail, detail: VehicleDetail): BufferGeometry {
  const [insideM, floorY] = [0.62, 0.335];
  const arcs = detail === 'high' ? 8 : 5;
  // 內襯的弦比鈑金的輪拱粗：半徑放大到弦的中點也藏在鈑金後面。
  const reachM = ARCH.radiusM / Math.cos(Math.PI / (2 * arcs)) + 0.004;
  const builder = new FacetBuilder();
  const angles = steps(0, Math.PI, arcs);
  for (const side of [-1, 1]) {
    for (const axleZM of AXLES_Z) {
      const edge = (xM: number): Point3[] => [
        [side * xM, floorY, axleZM - reachM],
        ...angles.map((angleRad): Point3 => [side * xM, ARCH.yM + reachM * Math.sin(angleRad), axleZM - reachM * Math.cos(angleRad)]),
        [side * xM, floorY, axleZM + reachM],
      ];
      builder
        .grid([edge(sideXM(axleZM, 0.8) - 0.012), edge(insideM)], (center) => [0, ARCH.yM - center.y, axleZM - center.z])
        .fan(edge(insideM), [side * insideM, floorY, axleZM], [side, 0, 0]);
    }
  }
  const [frontZ, backZ] = AXLES_Z;
  // 底板一直鋪到鈑金的內面（車頭車尾順著保險桿的弧），光不會從縫裡漏到影子上。
  const ends = [
    [onNose, NOSE_END_M - 0.04, 0.245, frontZ - reachM],
    [tail.place, tail.endM - 0.04, floorY, backZ + reachM],
  ] as const;
  for (const [place, endM, rimY, toZM] of ends) {
    const rim = steps(-endM, endM, 8).map((alongM) => place(alongM, rimY, -0.004));
    builder.grid([rim, rim.map(([x]): Point3 => [x, floorY, toZM])], [0, -1, 0]);
  }
  const middle = [frontZ - reachM, frontZ + reachM, backZ - reachM, backZ + reachM].map((zM) => [-insideM, insideM].map((xM): Point3 => [xM, floorY, zM]));
  builder.grid(middle, [0, -1, 0]);
  for (const side of [-1, 1]) {
    builder.grid([frontZ + reachM, backZ - reachM].map((zM) => [insideM, sideXM(zM, floorY) - 0.003].map((xM): Point3 => [side * xM, floorY, zM])), [0, -1, 0]);
  }
  return merged([
    builder.build(),
    // 從旁邊低低地看過去，車底要有東西：兩根大樑、油箱、後軸、後輪後面的擋泥板。
    bothSides(merged([box([0.07, 0.1, 4.6], [0.42, 0.27, 0.1]), box([0.22, 0.26, 0.008], [0.86, 0.25, backZ + reachM + 0.02])])),
    box([0.5, 0.16, 0.9], [-0.35, 0.24, -0.35]),
    box([1.4, 0.09, 0.09], [0, ARCH.yM, backZ]),
  ]);
}

/** 兩側共用的加工。 */
export function fitSides({ right, left, tail }: VanShell, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const [frontZ, backZ] = [AXLES_Z[0] + ARCH.radiusM, AXLES_Z[1]];
  const [doorFromZ, doorToZ] = SLIDING_DOOR.z;
  // 防擦條在門縫、輪拱的地方斷開。
  const panels = [[frontZ + 0.055, -0.85], [backZ + ARCH.radiusM + 0.045, tail.sideEndZM - 0.285]] as const;
  const strips = [
    [right, [...panels, [doorFromZ + 0.02, doorToZ - 0.02], [doorToZ + 0.02, backZ - ARCH.radiusM - 0.045]]],
    [left, [...panels, [-0.81, backZ - ARCH.radiusM - 0.045]]],
  ] as const;
  for (const [work, stretches] of strips) {
    work
      .gap(frontDoor(detail))
      .glaze(FRONT_WINDOW, 0.024, 0.008)
      .add(PLASTIC, ...stretches.map(([from, to]) => createRubStrip(work.place, from, to, detail)))
      // 葉子板上的側面方向燈；A 柱根部的黑色三角板，後視鏡就鎖在上面。
      .add('indicator', createPad(work.place, tab(-2.24, 1, 0.04, 0.014, 0.01, detail), 0, 0.012, 0.005))
      .lay([[-1.83, 1.363], [-1.68, 1.358], [-1.68, 1.5]], 'trim', 0.008);
    fitHandle(work, -0.955, 1.18);
  }

  // 滑門與它的滑軌：一條黑色的槽，裡面是導軌。
  right
    .gap(roundedBox(doorFromZ, doorToZ, SLIDING_DOOR.y[0], SLIDING_DOOR.y[1], 0.05, high ? 2 : 0))
    .lay(roundedBox(RAIL.z[0], RAIL.z[1], RAIL.y[0], RAIL.y[1], 0, 0), 'trim');
  fitHandle(right, doorFromZ + 0.13, 1.18);
  if (high) {
    right.add(PLASTIC, createSweep(onSide, [RAIL.z[0] + 0.01, 1.3, RAIL.z[1] - 0.01], () => [[1.237, 0.004], [1.233, 0.012], [1.217, 0.012], [1.213, 0.004]]));
    // 左側的加油口蓋。
    left.gap(roundedBox(-0.74, -0.57, 0.86, 1.02, 0.025, 1), 0.006);
  }

  const lips = createArchLips(high ? 12 : 6, {
    radiusM: ARCH.radiusM,
    axleYM: ARCH.yM,
    axlesZM: AXLES_Z,
    // 最前面那隻腳藏在保險桿的後面。
    sheetHalfWidthM: (zM) => sideXM(zM, 0.6) - 0.05 * smoothstep((-2.42 - zM) / 0.06),
    lip: { proud: 0.008, face: 0.03, chamfer: 0.016, returnDepth: 0.03, legBottom: 0.33 },
  });
  return [
    ['paint', lips],
    ['cargo', tinted(bothSides(createFoldedMirror(detail)), PLASTIC)],
    ['trim', createUnderbody(tail, detail)],
  ];
}
