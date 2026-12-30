// 造景公司的貨車載的東西：樹苗（landscaperTrees.ts）、立在架上的鏟子與耙子、倒扣在土袋上的獨輪車、草皮捲、水管、汽油桶、飲水桶。
// 單位是公尺，車頭朝 −Z；全部是帶頂點顏色的貨物（cargo），不透明、只畫單面。
import { CircleGeometry, LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { cloth, eased, skin } from '../props/furnitureShapes';
import { tinted } from '../props/lotProps';
import { bar, block, only, polygons, rod, shade, type Point } from '../props/partShapes';
import { pipe } from '../props/tubes';
import { merged, normalized, steps } from './carFittings';
import { between, createSapling, type Sapling } from './landscaperTrees';
import { createBag, type Bag } from './truckBags';
import { DECK_Y } from './truckBed';

/** 繞一圈的點。 */
const circle = (sides: number, at: (cos: number, sin: number) => Vector3): Vector3[] =>
  Array.from({ length: sides }, (_, side) => at(Math.cos((side / sides) * Math.PI * 2), Math.sin((side / sides) * Math.PI * 2)));

const GREEN = [0x6f8f3a, 0x5d8034, 0x7f9a45, 0x527530] as const;
const DARK_GREEN = [0x4c7040, 0x3f6336, 0x5a7e48, 0x476a3c] as const;
const PLUM = [0x6a303a, 0x7a3a3c, 0x582834, 0x824842] as const;

/** 最高的一棵剛好是車高；兩棵靠著前面的木欄，紅葉的那棵在左後方。 */
const saplings = (topYM: number): readonly Sapling[] => [
  { x: 0.46, z: -0.56, topYM, crownM: 1.15, radiusM: 0.42, leafM: 0.09, leaves: GREEN },
  { x: -0.5, z: -0.38, topYM: topYM - 0.12, crownM: 1.05, radiusM: 0.41, leafM: 0.09, leaves: DARK_GREEN },
  { x: -0.56, z: 1.08, topYM: topYM - 0.24, crownM: 0.95, radiusM: 0.41, leafM: 0.085, leaves: PLUM },
];

// ── 工具 ─────────────────────────────────────────────────────────────────

const ASH_WOOD = 0xa9854f;
const TOOL_STEEL = 0x62676a;

/** 木柄：柄在下、工具頭在上，從 0 到 longM。 */
const handle = (longM: number, high: boolean): BufferGeometry => rod([0, 0, 0], [0, longM, 0], 0.017, 0.015, ASH_WOOD, high ? 6 : 3, 0.002);

/** 尖頭或方頭的鏟子，鏟面微微凹。 */
function createShovel(longM: number, wideM: number, pointed: boolean, steel: number, high: boolean): BufferGeometry[] {
  const cells = high ? 3 : 2;
  return [
    // 木柄與鏟面之間是一截鐵套筒；low 沒有套筒，木柄直接接到鏟面。
    ...(high ? [handle(longM, high), rod([0, longM - 0.02, 0], [0, longM + 0.12, 0.004], 0.021, 0.027, steel, 6, 0.002)] : [handle(longM + 0.12, high)]),
    cloth(
      cells,
      cells,
      (u, v) => {
        const side = 2 * u - 1;
        // 越靠近尖端越窄；方頭的到底都一樣寬。
        const half = (wideM / 2) * (pointed ? Math.sqrt(Math.max(0.03, 1 - Math.max(0, (v - 0.4) / 0.6) ** 2)) : 0.92 + 0.08 * v);
        return new Vector3(side * half, longM + 0.09 + 0.29 * v - (pointed ? 0.05 * side * side * v : 0), 0.012 + 0.035 * side * side - 0.03 * v * v);
      },
      steel,
    ),
  ];
}

/** 竹葉耙：一把扇形的長齒，齒尖往前彎成勾。 */
function createLeafRake(longM: number, color: number, high: boolean): BufferGeometry[] {
  const teeth = high ? 11 : 7;
  const half = high ? 0.009 : 0.015;
  const faces = Array.from({ length: teeth }, (_, tooth) => {
    const angle = (tooth / (teeth - 1) - 0.5) * 1.05;
    const at = (radius: number, wide: number, out: number): Vector3 => new Vector3(radius * Math.sin(angle) + wide * Math.cos(angle), longM + radius * Math.cos(angle), out);
    const [a, b, c, d] = [at(0.02, -0.004, 0), at(0.02, 0.004, 0), at(0.42, half, 0.012), at(0.42, -half, 0.012)];
    return [[a, b, c, d], [d, c, b, a], ...(high ? [[d, c, at(0.41, half, 0.055), at(0.41, -half, 0.055)]] : [])];
  }).flat();
  return [handle(longM + 0.05, high), polygons(faces, color), only(bar([-0.112, longM + 0.26, 0.01], [0.112, longM + 0.26, 0.01], 0.014, shade(color, 0.8)), 'up', 'down', 'left', 'right')];
}

/** 鐵耙：一根橫樑、一排短齒、兩根弓形的拉桿。 */
function createBowRake(longM: number, steel: number, high: boolean): BufferGeometry[] {
  const y = longM + 0.2;
  return [
    handle(longM + 0.02, high),
    bar([-0.2, y, 0], [0.2, y, 0], 0.02, steel),
    ...(high ? steps(-0.19, 0.19, 8).map((x) => only(block(x - 0.006, x + 0.006, y - 0.008, y + 0.008, 0, 0.065, steel), 'left', 'right', 'up', 'down')) : [only(block(-0.19, 0.19, y - 0.004, y + 0.004, 0, 0.06, steel), 'up', 'down', 'front')]),
    ...[-1, 1].map((side) => pipe([[0, longM - 0.01, 0], [side * 0.12, longM + 0.06, 0], [side * 0.19, y, 0]], 0.007, steel, 3, 'open')),
  ];
}

/** 掃帚：寬的木頭、一束一束的硬毛。 */
const createBroom = (longM: number, high: boolean): BufferGeometry[] => [
  handle(longM, high),
  block(-0.21, 0.21, longM - 0.005, longM + 0.045, -0.03, 0.03, 0x8a6a3e),
  ...(high ? steps(-0.168, 0.168, 4) : [0]).map((x, index) => {
    const half = high ? 0.04 : 0.2;
    return only(block(x - half, x + half, longM + 0.04, longM + 0.135 + 0.008 * (index % 3), -0.034, 0.034, shade(0x54402b, 0.85 + 0.12 * (index % 3))), 'front', 'back', 'left', 'right', 'up');
  }),
];

/** 右後方的工具架：木欄內側焊兩層方管、中間隔開，工具頭朝上立在裡面，往車斗裡倒、靠在上層的方管上。 */
function createToolRack(high: boolean): BufferGeometry[] {
  const [steel, railX, upper] = [0x3b3d3d, 0.755, 0.9];
  // 柄腳離方管越遠就倒得越斜；slide 是往前後滑了多少。
  const stand = (tool: BufferGeometry[], footX: number, z: number, turn: number, slide: number): BufferGeometry[] =>
    tool.map((piece) => normalized(piece).rotateY(turn).rotateX(slide).rotateZ(Math.atan((footX - railX - 0.042) / upper)).translate(footX, DECK_Y, z));
  return [
    ...stand(createLeafRake(1.12, 0x3f7f55, high), 0.86, 2.58, -0.28, 0.03),
    ...stand(createShovel(1.1, 0.23, true, TOOL_STEEL, high), 0.91, 2.36, 0.35, -0.02),
    ...stand(createBowRake(1.2, 0x8c3a2a, high), 0.88, 2.07, 0.9, 0.025),
    ...stand(createShovel(1, 0.25, false, 0x5c6062, high), 0.93, 1.8, -0.5, 0.035),
    ...(high ? [...stand(createBroom(1.14, high), 0.87, 1.5, 0.95, -0.02), ...stand(createShovel(1.18, 0.22, true, 0x5f5a55, high), 0.94, 1.22, 0.15, 0.04)] : []),
    ...[0.6, upper].flatMap((up) => {
      const [low, top] = [DECK_Y + up, DECK_Y + up + 0.025];
      return [
        only(block(railX, railX + 0.025, low, top, 1.1, 2.75, steel), 'left', 'right', 'up', 'front', ...(high ? ['down' as const] : [])),
        ...(high ? [1.1, 1.93, 2.725] : [1.1, 2.725]).map((z) => only(block(railX + 0.025, 0.982, low, top, z, z + 0.025, steel), 'up', 'front', ...(high ? ['back' as const] : []))),
      ];
    }),
  ];
}

// ── 獨輪車 ───────────────────────────────────────────────────────────────

/** 倒扣的獨輪車：斗口朝下、輪子朝天，把手朝車尾。原點在斗口的中心。 */
function createWheelbarrow(high: boolean): BufferGeometry[] {
  const [tray, steel, sides] = [0x34495a, 0x44494b, high ? 14 : 8];
  /** 圓角的長方形，一圈。 */
  const ring = (y: number, halfX: number, halfZ: number, z: number): Vector3[] =>
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sideX = 0, sideZ = 0], quarter) =>
      (high ? [0, 0.5, 1] : [0, 1]).map((part) => {
        const [angle, corner] = [((quarter + part) * Math.PI) / 2, 0.3 * halfX];
        return new Vector3(sideX * (halfX - corner) + corner * Math.cos(angle), y, z + sideZ * (halfZ - corner) + corner * Math.sin(angle));
      }),
    );
  const tread = (high ? [[0.13, -0.045], [0.188, -0.04], [0.205, 0], [0.188, 0.04], [0.13, 0.045]] : [[0.14, -0.045], [0.205, 0], [0.14, 0.045]]).map(([radius = 0, out = 0]) => new Vector2(radius, out));
  const onAxle = (piece: BufferGeometry, x: number): BufferGeometry => piece.translate(x, 0.47, -0.66);
  return [
    // 斗：翻出來的一圈邊、斜的四面、一道斜角、平的底（磨得比較舊），分開做才有稜線。
    skin([ring(0, 0.355, 0.47, 0.02), ring(0.022, 0.35, 0.465, 0.02)], shade(tray, 0.8), 'open'),
    skin([ring(0.02, 0.332, 0.448, 0.02), ring(0.235, 0.21, 0.295, 0.06)], tray, 'open'),
    skin([ring(0.235, 0.21, 0.295, 0.06), ring(0.255, 0.185, 0.268, 0.063)], shade(tray, 1.25), 'open'),
    polygons([ring(0.255, 0.185, 0.268, 0.063)], 0x505a5e, new Vector3(0, 0, 0.06)),
    onAxle(tinted(new LatheGeometry(tread, sides).rotateZ(-Math.PI / 2), 0x222323), 0),
    ...[-1, 1].flatMap((side) => [
      onAxle(tinted(new CircleGeometry(0.142, sides).rotateY((side * Math.PI) / 2), 0x9d998f), 0.03 * side),
      bar([side * 0.075, 0.47, -0.72], [side * 0.29, 0.075, 0.8], 0.036, 0x927343),
      ...(high ? [rod([side * 0.271, 0.11, 0.66], [side * 0.293, 0.07, 0.82], 0.024, 0.024, 0x1d1e1e, 6)] : []),
      // 腳：現在朝天。
      pipe([[side * 0.15, 0.27, 0.1], [side * 0.235, 0.62, 0.2], [side * 0.235, 0.62, 0.32], [side * 0.225, 0.2, 0.36]], 0.012, steel, high ? 4 : 3, 'open'),
    ]),
    bar([-0.235, 0.6, 0.26], [0.235, 0.6, 0.26], 0.016, steel),
  ];
}

// ── 草皮、水管、桶子 ─────────────────────────────────────────────────────

/** 捲起來的草皮，草在外面，軸朝車尾：後端看得到土與草一圈一圈的螺旋（coils = 切成幾段，0 = 被擋住的）。 */
function createSodRoll(x: number, y: number, rng: Rng, sides: number, coils: number): BufferGeometry[] {
  const [radius, front, rear] = [between(rng, 0.106, 0.116), 2.24 + 0.03 * rng(), 2.83 + 0.03 * rng()];
  const [soil, grass] = [0x4a3524, 0x5f7f35];
  const phase = 6 * rng();
  const at = (turn: number, r: number, z: number): Vector3 => new Vector3(x + r * Math.cos(turn), y + r * Math.sin(turn), z);
  const rim = steps(phase, phase + Math.PI * 2, sides);
  const around = rim.slice(1).map((turn, side) => [at(rim[side] ?? 0, radius, rear), at(rim[side] ?? 0, radius, front), at(turn, radius, front), at(turn, radius, rear)]);
  // 草的那一層一路往中心捲，一段轉的角度跟外面的一格一樣。
  const coil = coils === 0 ? [] : steps(0, 1, coils).map((t) => [phase + (t * coils * Math.PI * 2) / sides, radius * (0.98 - 0.8 * t)] as const);
  const spiral = coil.slice(1).map(([turn, out], index) => {
    const [fromTurn, fromOut] = coil[index] ?? [turn, out];
    const thick = 0.2 * radius;
    return [at(fromTurn, fromOut - thick, rear + 0.006), at(fromTurn, fromOut, rear + 0.006), at(turn, out, rear + 0.006), at(turn, out - thick, rear + 0.006)];
  });
  return [
    // 一格是捲到最後露出來的土邊。
    polygons(around, around.map((_, side) => (side === 2 ? soil : shade(grass, between(rng, 0.78, 1.12))))),
    polygons([rim.slice(1).map((turn) => at(turn, radius, rear))], shade(soil, 0.75)),
    ...(spiral.length > 0 ? [polygons(spiral, spiral.map(() => shade(grass, between(rng, 0.95, 1.3))))] : []),
  ];
}

/** 掛在左邊木欄內側勾子上的一捆綠水管，垂下來一截。 */
function createHose(z: number, high: boolean): BufferGeometry[] {
  const [hookY, green] = [1.89, 0x2f7a45];
  const loop = (radius: number, x: number): BufferGeometry =>
    pipe(circle(high ? 13 : 8, (cos, sin) => new Vector3(x, hookY - 1.12 * radius * (1 - sin), z + radius * cos)).map((point): Point => [point.x, point.y, point.z]), 0.016, green, 3, 'joined');
  return [
    loop(0.185, -0.955),
    loop(0.17, -0.925),
    rod([-0.985, hookY - 0.02, z], [-0.89, hookY - 0.012, z], 0.008, 0.008, 0x8d8f8e, 3, 0.002),
    ...(high ? [pipe([[-0.925, 1.72, z + 0.17], [-0.91, 1.6, z + 0.2], [-0.92, 1.44, z + 0.19]], 0.016, green, 4, 'open'), rod([-0.92, 1.45, z + 0.19], [-0.92, 1.4, z + 0.188], 0.02, 0.02, 0xb8924a, 5)] : []),
  ];
}

/** 紅色的塑膠汽油桶：提把、黃色的嘴；底下墊著一只工具箱。 */
function createFuelCan(x: number, y: number, z: number, high: boolean): BufferGeometry[] {
  const red = 0xa8241a;
  const [x0, x1, z0, z1] = [x - 0.13, x + 0.13, z - 0.085, z + 0.085];
  return [
    high ? eased(x0, x1, y, y + 0.25, z0, z1, 0.022, red) : only(block(x0, x1, y, y + 0.25, z0, z1, red), 'front', 'left', 'right', 'up', 'back'),
    pipe([[x - 0.1, y + 0.24, z], [x - 0.09, y + 0.315, z], [x + 0.03, y + 0.315, z], [x + 0.045, y + 0.24, z]], 0.014, shade(red, 0.85), high ? 5 : 3, 'open'),
    rod([x + 0.09, y + 0.24, z], [x + 0.115, y + 0.34, z], 0.024, 0.012, 0xc9a227, high ? 6 : 3),
    only(block(x - 0.2, x + 0.2, DECK_Y, y - 0.05, z - 0.18, z + 0.18, 0x4b5054), 'front', 'left', 'right', 'back'),
    only(block(x - 0.21, x + 0.21, y - 0.05, y, z - 0.19, z + 0.19, 0x33373a), 'front', 'left', 'right', 'back', 'up'),
  ];
}

/** 飲水桶：綁在駕駛室後面、從車斗前緣伸出來的架子上。 */
function createCooler(x: number, z: number, high: boolean): BufferGeometry[] {
  const [y, sides] = [1.035, high ? 12 : 7];
  const ring = (radius: number, up: number): Vector3[] => circle(sides, (cos, sin) => new Vector3(x + radius * cos, y + up, z + radius * sin));
  return [
    skin([ring(0.14, 0), ring(0.15, 0.36)], 0xc05418, 'open'),
    skin([ring(0.157, 0.355), ring(0.157, 0.4), ring(0.115, 0.435)], 0xcfcabd),
    ...(high ? [skin([ring(0.153, 0.2), ring(0.154, 0.235)], 0x2a2b2b, 'open'), only(block(x + 0.13, x + 0.175, y + 0.05, y + 0.085, z - 0.015, z + 0.015, 0xcfcabd), 'right', 'up', 'down', 'front', 'back')] : []),
    only(block(x - 0.18, x + 0.18, 1.005, y, -1.38, -1.04, 0x3b3d3d), 'up', 'left', 'right', 'down'),
  ];
}

/** 整車的貨；topYM 是最高的葉尖。 */
export function createLandscaperLoad(topYM: number, rng: Rng, high: boolean): BufferGeometry {
  // 草皮疊成一堆：下面幾捲只從木欄的縫裡看得到。
  const sod = [[-0.8, 0.115, 0], [-0.57, 0.115, 0], [-0.34, 0.115, 0], [-0.685, 0.312, 14], [-0.455, 0.312, 14], [-0.57, 0.51, 22]] as const;
  // 獨輪車底下：一層看不到的、上面兩袋露出來。
  const bags: readonly Bag[] = [
    { kind: 'bark', at: new Vector3(0.2, DECK_Y + 0.13, 0.98), turn: 0.06 },
    { kind: 'soil', at: new Vector3(0.22, DECK_Y + 0.13, 1.42), turn: -0.05 },
    { kind: 'bark', at: new Vector3(0.2, DECK_Y + 0.12, 1.83), turn: 0.09 },
  ];
  return merged(
    [
      ...saplings(topYM).map((tree) => createSapling(tree, rng, high)),
      ...createToolRack(high),
      only(block(-0.1, 0.5, DECK_Y, DECK_Y + 0.135, 0.8, 2.02, 0x4b3426), 'left', 'right', 'front', 'back', 'up'),
      ...bags.flatMap((bag) => createBag(bag, rng, high, (_, out) => out.y > -0.35)),
      ...createWheelbarrow(high).map((piece) => normalized(piece).rotateY(0.09).translate(0.2, DECK_Y + 0.262, 1.36)),
      ...sod.slice(high ? 0 : 3).flatMap(([x, up, coils]) => createSodRoll(x, DECK_Y + up, rng, high ? 11 : 7, high ? coils : coils > 14 ? 10 : 0)),
      ...(high ? [] : [only(block(-0.9, -0.24, DECK_Y, DECK_Y + 0.21, 2.26, 2.84, 0x4d6030), 'left', 'right', 'front', 'back', 'up')]),
      ...createHose(1.98, high),
      ...createFuelCan(0.3, DECK_Y + 0.41, 2.6, high),
      ...createCooler(0.6, -1.215, high),
    ].map(normalized),
  );
}
