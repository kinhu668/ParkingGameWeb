// 儀表板與座椅以外的內裝：地板、中央通道、門板、排檔桿與手煞車、踏板、安全帶、遮陽板。
import { Matrix4 } from 'three';
import type { Point3 } from '../facetBuilder';
import { lathe, onSurface, type DashParts } from './cabinDash';
import { UNDER_FRAME_M, isTwoSeater, type Bay } from './cabinTypes';
import { GRAIN, PartMesh, look } from './partMesh';
import { bevelBox, outline, pillow, place, tile, tube, type Surface } from './partShapes';

const DARK = look(0x1b1c1e, 0.7, 0, GRAIN.plastic);
const HOLE = look(0x08090a, 0.95);
const FELT = look(0x0c0c0d, 0.95);
const METAL = look(0xa9acb0, 0.28, 1);

/** 地板、腳踏的斜面、防火牆、座椅後面（後座椅墊底下）的立面、中央通道。 */
export function addFloor(mesh: PartMesh, { shape, style, high, rearZ, arch }: Bay): void {
  const { carpet, tunnel, mat = carpet } = style.trim;
  const { floorYM: floor, cowl } = shape;
  const wall = cowl.zM + 0.07;
  const end = isTwoSeater(style) ? rearZ : rearZ - 0.37;
  const top = isTwoSeater(style) ? shape.sillYM - 0.01 : floor + 0.14;
  const profile = [
    [cowl.yM - 0.06, wall],
    [floor + 0.32, wall],
    [floor + 0.1, wall + 0.14],
    [floor, wall + 0.3],
    ...[arch.zM - 0.02, arch.zM].filter((z) => z < end).map((z) => [floor, z] as const),
    [floor, end],
    [Math.min(arch.yM, top), end + 0.03],
    [Math.min(arch.yM + 0.03, top), end + 0.03],
    [top, end + 0.05],
  ] as const;
  const sides = [-1, -0.5, 0, 0.5, 1];
  mesh.grid(
    profile.map(([y, z]) => {
      // 後輪拱的旁邊要讓開。
      const half = z >= arch.zM && y <= arch.yM ? arch.halfM : shape.halfWidthM(y, z);
      return sides.map((side): Point3 => [side * half, y, z]);
    }),
    carpet,
    { outward: [0, 0.7, 0.3], open: (row) => (row < 2 ? 0.4 : 0.8) },
  );
  // 通道：梯形的斷面，前面高一點接到儀表板底下。
  const section = [[-0.155, 0], [-0.125, 0.72], [-0.1, 1], [0.1, 1], [0.125, 0.72], [0.155, 0]] as const;
  mesh.grid(
    [wall, wall + 0.35, end + 0.02].map((z) => section.map(([x, share]): Point3 => [x, floor + share * tunnel, z])),
    carpet,
    { outward: [0, 1, 0], open: (_row, column) => (column === 0 || column === 5 ? 0.45 : 0.9) },
  );
  if (!high) {
    return;
  }
  // 腳踏墊：略高的一塊，邊緣一圈滾邊。
  const ground: Surface = (x, along) => [x, floor, -along];
  for (const side of [-1, 1]) {
    // 窄的車往中間靠，才不會插進門檻。
    const x = side * Math.min(0.4, shape.halfWidthM(floor, wall + 0.33) - 0.225);
    const [near, far] = [-(wall + 0.75), -(wall + 0.33)];
    tile(mesh, ground, [x - 0.2, x + 0.2, near, far], look(0x111214, 0.95), { raise: 0.008, bevel: 0.003 });
    tile(mesh, ground, [x - 0.19, x + 0.19, near + 0.01, far - 0.01], mat, { raise: 0.0095, bevel: 0.002 });
  }
}

/** 右側的門板與後面的側板；左側是它的鏡射。 */
function createSide({ eye, shape, style, high, rearZ, arch }: Bay): PartMesh {
  const mesh = new PartMesh();
  const { door, insert, doors, doorEndM: doorEnd, carpet } = style.trim;
  const { sillYM: sill, floorYM: floor } = shape;
  // 前端插過防火牆一點點，牆角才沒有縫。
  const start = shape.cowl.zM + 0.05;
  const backZ = isTwoSeater(style) ? rearZ : rearZ + 0.2;
  /** 站在車裡看右邊：u 往車尾（Z）、v 往上。比地板與儀表板的兩端靠裡面一點，牆角才沒有縫。 */
  const skin: Surface = (z, y) => [shape.halfWidthM(y, z) - 0.005, y, z];
  // 由地板往上，到窗台時往外圓過去；[高度, 往車裡多少]。
  const profile = [
    [floor - 0.01, 0.017],
    [floor + 0.09, 0.017],
    [floor + 0.12, 0.005],
    [arch.yM - 0.03, 0.005],
    [arch.yM, 0.005],
    [arch.yM + 0.012, 0.005],
    [sill - 0.11, 0.01],
    [sill - 0.035, 0.024],
    [sill - 0.012, 0.021],
    [sill - 0.002, 0.012],
    [sill - 0.002, 0.018 - UNDER_FRAME_M],
  ] as const;
  // 玻璃內側的黑絨條：伸到窗框底下，門板和玻璃之間才沒有縫；前端接到前擋底下的溝。
  const felt = [
    [sill - 0.002, 0.018 - UNDER_FRAME_M],
    [sill + 0.003, 0.016 - UNDER_FRAME_M],
    [sill + 0.006, -UNDER_FRAME_M],
  ] as const;
  const even = high ? 9 : 4;
  const columns = [...Array.from({ length: even }, (_, column) => start + ((backZ - start) * column) / (even - 1)), arch.zM - 0.03, arch.zM]
    .filter((z) => z <= backZ)
    .sort((a, b) => a - b);
  mesh.grid(
    profile.map(([y, inset]) =>
      columns.map((z): Point3 => {
        const wall = shape.halfWidthM(y, z) - inset;
        return [z >= arch.zM && y <= arch.yM ? Math.min(wall, arch.halfM + (y < arch.yM ? 0 : 0.02)) : wall, y, z];
      }),
    ),
    door,
    { outward: [-1, 0.5, 0], open: (row) => [0.4, 0.6, 0.75, 0.9][row] ?? 1 },
  );
  mesh.grid(
    felt.map(([y, inset]) => [start - 0.03, ...columns].map((z): Point3 => [shape.halfWidthM(y, z) - inset, y, z])),
    FELT,
    { outward: [-1, 1, 0] },
  );
  // 門檻：外側貼著車身，車身往前收窄時跟著往裡；最後一列收到牆邊，把後端封起來。
  const sillEnd = doorEnd - 0.05;
  const step = [[0.005, 0.085], [0.083, 0.085], [0.095, 0.073], [0.095, -0.005]] as const;
  mesh.grid(
    [start + 0.08, (start + sillEnd) / 2, sillEnd, sillEnd, sillEnd].map((z, row) =>
      step.map(([inset, up]): Point3 => [shape.halfWidthM(floor + up, z) - (row === 4 ? 0.005 : inset), floor + up, z]),
    ),
    carpet,
    { outward: [-1, 1, 0], open: 0.8 },
  );

  /** 一扇門的裝飾：中間一塊布、扶手、把手、置物格。 */
  const trimDoor = (front: number, end: number, elbow: number): void => {
    const [low, top] = [sill - 0.33, sill - 0.115];
    tile(mesh, skin, [front + 0.05, end - 0.05, low, top], insert, { raise: 0.008, bevel: 0.007, steps: [high ? 5 : 2, 2] });
    // 扶手：由前往後漸寬，後端圓。
    const length = Math.min(0.46, end - front - 0.14);
    const y = low + 0.075;
    // 照最窄的那一端擺，才不會插進門板後面的鐵皮。
    const x = Math.min(shape.halfWidthM(y, elbow + 0.05), shape.halfWidthM(y, elbow + 0.05 - length)) - 0.039;
    mesh.append(pillow([0.075, 0.05, length], 0.02, door, { steps: high ? [14, 3] : [8, 1], power: 4 }), place([x, y, elbow - length / 2 + 0.05]));
    if (!high) {
      return;
    }
    tile(mesh, skin, [elbow - length + 0.1, elbow - length + 0.24, y + 0.035, y + 0.05], HOLE, { raise: 0.0088, bevel: 0.0005, open: 0.4 });
    // 開門的把手：暗的凹槽裡一片金屬。
    const pull = Math.max(elbow - 0.4, front + 0.12);
    tile(mesh, skin, [pull - 0.05, pull + 0.05, top - 0.012, top + 0.032], DARK, { raise: 0.014, bevel: 0.004 });
    tile(mesh, skin, [pull - 0.042, pull + 0.042, top - 0.006, top + 0.026], HOLE, { raise: 0.0145, bevel: 0.0005, open: 0.35 });
    tile(mesh, skin, [pull - 0.036, pull + 0.03, top + 0.004, top + 0.018], METAL, { raise: 0.02, bevel: 0.003 });
    // 下面的置物格。
    tile(mesh, skin, [front + 0.26, end - 0.08, floor + 0.13, floor + 0.24], DARK, { raise: 0.022, bevel: 0.006, steps: [3, 1], open: 0.8 });
  };
  trimDoor(start + 0.19, doorEnd, eye[2] - 0.02);
  if (high) {
    // 喇叭：前門下緣。
    const at = onSurface(skin, start + 0.31, floor + 0.21, 0.004);
    mesh.append(
      lathe([[0, 0.078, DARK], [0.008, 0.075, DARK], [0.01, 0.07, DARK], [0.008, 0.066, HOLE, 0.5], [0.012, 0.03, HOLE, 0.6], [0.013, 0, HOLE, 0.6]], 24),
      at,
    );
  }
  // 車門後緣的縫。
  tile(mesh, skin, [doorEnd - 0.003, doorEnd + 0.003, floor + 0.1, sill - 0.04], HOLE, { raise: 0.0012, bevel: 0.0005, steps: [1, 3] });
  if (doors === 4) {
    trimDoor(doorEnd + 0.06, arch.zM + 0.02, arch.zM - 0.1);
  } else if (!isTwoSeater(style)) {
    tile(mesh, skin, [doorEnd + 0.08, backZ - 0.05, arch.yM + 0.03, sill - 0.09], insert, { raise: 0.008, bevel: 0.007, steps: [high ? 4 : 2, 1] });
  }
  if (high) {
    // 安全帶：從柱子上的扣環垂到門檻；敞篷車沒有柱子，從窗台高度的隔板上出來。
    const belt = look(0x2a2b2e, 0.8, 0, GRAIN.cloth);
    const z = doorEnd + 0.03;
    const loop = style.open ? sill + 0.03 : eye[1] - 0.03;
    const down = [loop, (loop + sill) / 2, sill, floor + 0.1].map((y): Point3 => [shape.halfWidthM(y, z) - (y > sill ? 0.015 : 0.016), y, z]);
    tube(mesh, down, 0.023, 6, belt, { across: [0, 0, 1], thin: 0.06 });
    const [x = 0, y = 0] = down[0] ?? [];
    mesh.append(bevelBox([0.012, 0.03, 0.07], 0.004, DARK), place([x, y + 0.006, z]));
    mesh.append(bevelBox([0.01, 0.075, 0.045], 0.002, METAL), place([x - 0.004, sill - 0.12, z]));
  }
  return mesh;
}

export function addDoors(mesh: PartMesh, bay: Bay): void {
  const side = createSide(bay);
  mesh.append(side);
  mesh.append(side, new Matrix4().makeScale(-1, 1, 1));
}

/** 排檔桿、手煞車、點菸器與中央扶手，都在中控台後面那一段平的上面。 */
export function addConsole(mesh: PartMesh, { eye, shape, style, high }: Bay, { console: surface, consoleV }: DashParts): void {
  const { lever, tunnel } = style.trim;
  const top = shape.floorYM + tunnel + 0.03;
  const leverZ = eye[2] - 0.3;
  const footZ = surface(0, consoleV)[2];
  /** 扶手上 z 的位置換成曲面的 v。 */
  const along = (z: number): number => consoleV - (z - footZ);
  tile(mesh, surface, [-0.062, 0.062, along(leverZ + 0.08), along(leverZ - 0.075)], style.dash.accent, { raise: 0.004, bevel: 0.0025 });
  // 防塵套：一圈一圈的皺褶往上收。
  const folds = high ? 7 : 3;
  const rings = Array.from({ length: folds + 1 }, (_, index) => {
    const share = index / folds;
    const size = 0.052 * (1 - share) ** 1.3 + 0.009 + (index % 2 === 1 && index < folds ? 0.004 : 0);
    return outline(size, size, 2 + 2 * (1 - share), high ? 16 : 8).map(([x, z]): Point3 => [x, top + 0.004 + 0.07 * share, leverZ + z]);
  });
  mesh.grid(rings, lever.boot, { closed: true });
  const lean = 0.06;
  const knobY = top + 0.075 + lever.length;
  tube(mesh, [[0, top + 0.05, leverZ], [0, knobY, leverZ + lean * lever.length]], 0.0055, high ? 10 : 6, METAL);
  const r = lever.radius;
  mesh.append(
    lathe(
      [
        [-0.95 * r, 0.42 * r, lever.knob],
        [-0.6 * r, 0.78 * r, lever.knob],
        [0, r, lever.knob],
        [0.5 * r, 0.88 * r, lever.knob],
        [0.85 * r, 0.52 * r, lever.knob],
        [1 * r, 0, lever.knob],
      ],
      high ? 20 : 8,
    ),
    place([0, knobY + 0.6 * r, leverZ + lean * lever.length], -Math.PI / 2 + lean),
  );
  // 手煞車：中央偏駕駛，皮的握把、金屬按鈕。
  const brakeX = 0.035 * Math.sign(eye[0]);
  const [pivot, tip] = [eye[2] + 0.02, eye[2] - 0.2];
  mesh.append(bevelBox([0.05, 0.02, 0.16], 0.006, lever.boot), place([brakeX, top + 0.008, pivot - 0.03]));
  tube(
    mesh,
    [0, 0.3, 0.42, 0.55, 0.96, 1].map((share): Point3 => [brakeX, top + 0.02 + 0.05 * share, pivot + (tip - pivot) * share]),
    (step) => [0.007, 0.008, 0.013, 0.0155, 0.014, 0.01][step] ?? 0.01,
    high ? 10 : 6,
    look(0x232427, 0.5, 0, GRAIN.leather),
  );
  if (!high) {
    return;
  }
  tube(mesh, [[brakeX, top + 0.07, tip], [brakeX, top + 0.0725, tip - 0.012]], 0.006, 10, METAL);
  // 中央扶手的蓋子。
  mesh.append(pillow([0.17, 0.06, 0.24], 0.022, style.trim.door, { steps: [14, 3], power: 5 }), place([0, top + 0.012, eye[2] + 0.19]));
}

/** 三個踏板（離合器、煞車、油門）與踏腳板。 */
export function addPedals(mesh: PartMesh, { eye, shape }: Bay): void {
  const z = shape.cowl.zM + 0.2;
  const y = shape.floorYM + 0.17;
  const rubber = look(0x18191b, 0.8);
  const pads = [
    [-0.13, 0.06, 0.055],
    [-0.015, 0.065, 0.055],
    [0.095, 0.045, 0.13],
  ] as const;
  for (const [x, width, height] of pads) {
    mesh.append(bevelBox([width, height, 0.012], 0.004, rubber), place([eye[0] + x, y, z], -0.5));
    mesh.append(bevelBox([0.014, 0.24, 0.02], 0.003, DARK, 0.6), place([eye[0] + x, y + 0.13, z - 0.05], 0.25));
  }
}

/** 收在車頂前緣後面的兩片遮陽板，後緣跟著車頂略高，外側跟著前擋的弧度略往後：邊緣一圈滾邊，外側前角一根轉軸往上插進頂篷。 */
export function addVisors(mesh: PartMesh, { eye, shape, style }: Bay): void {
  const y = shape.header.yM - 0.004;
  const z = shape.header.zM + 0.105;
  // 在頭的正前方；車頂窄的車往中間靠，外側的角才不會跑到前擋的玻璃底下。
  const x = Math.min(Math.abs(eye[0]), shape.halfWidthM(y, z) - 0.245);
  // 轉軸那裡的頂篷有多高：再往上，車身的半寬就不夠了。
  let rise = 0.04;
  while (rise > 0.012 && shape.halfWidthM(y + rise, z - 0.012) < x + 0.215) {
    rise -= 0.004;
  }
  const fabric = style.trim.visor ?? look(0x9b9a94, 0.9, 0, GRAIN.plastic);
  const piping = style.trim.visor ?? look(0x7d7c77, 0.85);
  const visor = new PartMesh();
  visor.append(pillow([0.38, 0.016, 0.13], 0.0075, fabric, { steps: [12, 2], power: 4 }));
  visor.append(pillow([0.384, 0.004, 0.134], 0.0018, piping, { steps: [12, 1], power: 7 }));
  tube(visor, [[0.18, 0.002, -0.058], [0.196, 0.003, -0.056], [0.2, 0.011, -0.05], [0.2, rise, -0.04]], 0.005, 8, piping);
  // 貼著頂篷，照到的光比遠離頂篷的東西少一點。
  visor.shade(() => 0.82);
  for (const sign of [-1, 1]) {
    mesh.append(visor, place([sign * x, y, z], -0.1, -0.14 * sign).multiply(new Matrix4().makeScale(sign, 1, 1)));
  }
}
