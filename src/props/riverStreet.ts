// 5-2 櫻花街路邊的東西：限時停車的標誌、停車券的機器、單行道標誌、掛著紙燈籠的柱子與繩子。
// 座標與關卡相同（英尺，北是 −Z，y = 0 是柏油）；站在哪裡照 src/level/obstacleOutlines.ts。
import { CircleGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { circle, fade, pill, shape } from './hinodeMartSigns';
import { lanternPaint } from './japanKit';
import { createSigns, fillBox, flat, write, type Pen, type SignFace, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { occluderBox, registerOccluders } from './occluders';
import { block, only, shade } from './partShapes';
import { assembleBuilding, createParts, disc, tube, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { wire } from './wires';

const WALK = CURB_HEIGHT_FT;
const [BLUE, GALVANISED] = ['#1b54a4', 0xb4b8b8];

// ── 標誌 ─────────────────────────────────────────────────────────────────

/** 時間限制停車：藍底、白邊，P 與一次最多停幾分鐘。 */
const hourly: SignPainter = (pen, w, h) => {
  circle(pen, '#f6f6f2', w / 2, h / 2, w / 2);
  circle(pen, BLUE, w / 2, h / 2, w * 0.462);
  write(pen, 'P', [w * 0.29, h * 0.09, w * 0.42, h * 0.46]);
  write(pen, '60分', [w * 0.1, h * 0.52, w * 0.8, h * 0.33]);
};
/** 補助標誌：幾點到幾點。 */
const hours: SignPainter = (pen, w, h) => {
  fillBox(pen, BLUE, 0, 0, w, h);
  pill(pen, '#f6f6f2', w * 0.03, h * 0.07, w * 0.94, h * 0.86, h * 0.1);
  write(pen, '8-20', [w * 0.08, h * 0.07, w * 0.84, h * 0.88], { color: '#123c80', outline: '#123c80', outlineWidth: 0.05 });
};
/** 單行道：往上的白箭頭，字直寫在箭身裡。 */
const oneWay: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f6f6f2', 0, 0, w, h);
  fillBox(pen, BLUE, w * 0.045, h * 0.024, w * 0.91, h * 0.952);
  const arrow = [[0.5, 0.055], [0.93, 0.285], [0.735, 0.285], [0.735, 0.95], [0.265, 0.95], [0.265, 0.285], [0.07, 0.285]] as const;
  shape(pen, '#f6f6f2', arrow.map(([x, y]) => [w * x, h * y] as const));
  write(pen, '一方通行', [w * 0.29, h * 0.27, w * 0.42, h * 0.665], { color: BLUE, vertical: true });
};

/** 路邊的標誌柱：鍍鋅鋼管、頂蓋、柱腳。 */
function signPost(parts: Parts, x: number, z: number, radius: number, top: number, low: boolean): void {
  const sides = low ? 6 : 12;
  parts.metal.push(tube(radius, radius, top - WALK, x, WALK, z, GALVANISED, sides), disc(radius, x, top, z, GALVANISED, sides));
  if (!low) {
    parts.metal.push(tube(radius * 1.5, radius * 1.9, 0.12, x, WALK, z, shade(GALVANISED, 0.8), sides));
  }
}

const HOURLY = { radius: 1.3, y: 10.05, plate: [2.3, 0.98], plateY: 8.16 } as const;

/** 圓牌與底下的小牌：都朝南，背面是鋁板。 */
function hourlySign(parts: Parts, faces: SignFace[], x: number, z: number, low: boolean): BuildingBlock {
  const { radius, y, plate, plateY } = HOURLY;
  const [front, sides] = [z + 0.2, low ? 18 : 40];
  signPost(parts, x, z, 0.1, y + radius + 0.1, low);
  const back = new CircleGeometry(radius, sides).rotateY(Math.PI).translate(x, y, front - 0.05);
  parts.metal.push(tinted(back, 0xa9adac), tube(radius, radius, 0.05, 0, 0, 0, 0xa9adac, sides).rotateX(Math.PI / 2).translate(x, y, front - 0.05));
  const [half, up] = [plate[0] / 2, plate[1] / 2];
  parts.metal.push(only(block(x - half, x + half, plateY - up, plateY + up, front - 0.05, front, 0xa9adac), 'back', 'left', 'right', 'up', 'down'));
  for (const at of low ? [] : [y + 0.5, y - 0.5, plateY]) {
    parts.metal.push(only(block(x - 0.3, x + 0.3, at - 0.06, at + 0.06, z - 0.12, front - 0.05, 0x8c9090), 'back', 'left', 'right', 'up', 'down'));
  }
  faces.push(
    { size: [2 * radius, 2 * radius], shape: new CircleGeometry(radius, sides).translate(x, y, front + 0.005), paint: hourly, px: 128 },
    { size: plate, shape: flat(plate, [x, plateY, front + 0.005]), paint: hours, px: 128 },
  );
  return { x0: x - radius, x1: x + radius, base: plateY - 0.4, top: y + radius, back: z - 0.1, front };
}

/** 牌子站得比燈籠低：從起點看過去，字才不會被燈籠擋住。 */
function oneWaySign(parts: Parts, faces: SignFace[], x: number, z: number, low: boolean): BuildingBlock {
  const [wide, high, y0] = [1.95, 3.6, 4.5];
  const front = z + 0.22;
  signPost(parts, x, z, 0.125, y0 + high + 0.15, low);
  parts.metal.push(only(block(x - wide / 2, x + wide / 2, y0, y0 + high, front - 0.05, front, 0xa9adac), 'back', 'left', 'right', 'up', 'down'));
  for (const at of low ? [] : [y0 + 0.6, y0 + high - 0.6]) {
    parts.metal.push(only(block(x - 0.5, x + 0.5, at - 0.07, at + 0.07, z - 0.14, front - 0.05, 0x8c9090), 'back', 'left', 'right', 'up', 'down'));
  }
  faces.push({ size: [wide, high], shape: flat([wide, high], [x, y0 + high / 2, front + 0.005]), paint: oneWay, px: 128 });
  return { x0: x - wide / 2, x1: x + wide / 2, base: y0, top: y0 + high, back: z - 0.1, front };
}

// ── 停車券的機器 ─────────────────────────────────────────────────────────

const header = (pen: Pen, w: number, h: number, tall: number): void => {
  fillBox(pen, BLUE, 0, 0, w, h * tall);
  write(pen, 'P', [w * 0.06, h * tall * 0.06, w * 0.34, h * tall * 0.9]);
  write(pen, 'パーキング', [w * 0.4, h * tall * 0.14, w * 0.55, h * tall * 0.34]);
  write(pen, 'チケット', [w * 0.4, h * tall * 0.52, w * 0.55, h * tall * 0.34]);
};
/** 側面：遠遠就看得到的 P 與「パーキング・チケット」，底下是使用時間。 */
const machineSide: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c3c7c5', 0, 0, w, h);
  header(pen, w, h, 0.26);
  pill(pen, '#f4f4ee', w * 0.1, h * 0.32, w * 0.8, h * 0.24, w * 0.03);
  write(pen, '8時-20時', [w * 0.14, h * 0.34, w * 0.72, h * 0.09], { color: BLUE });
  write(pen, '60分以内', [w * 0.14, h * 0.45, w * 0.72, h * 0.09], { color: '#c02a22' });
};
/** 操作的那一面：螢幕、投幣口、按鈕、取券口、說明。 */
const machineFront: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c3c7c5', 0, 0, w, h);
  header(pen, w, h, 0.2);
  pill(pen, '#22282a', w * 0.12, h * 0.23, w * 0.5, h * 0.13, w * 0.02);
  pill(pen, '#9fb8a0', w * 0.16, h * 0.245, w * 0.42, h * 0.1, w * 0.01);
  write(pen, '300円', [w * 0.18, h * 0.25, w * 0.38, h * 0.085], { color: '#1f2b22', weight: 600 });
  pill(pen, '#2c3032', w * 0.7, h * 0.24, w * 0.18, h * 0.1, w * 0.02);
  fillBox(pen, '#0c0d0e', w * 0.78, h * 0.255, w * 0.025, h * 0.07);
  circle(pen, '#2f8a4a', w * 0.24, h * 0.42, w * 0.075);
  circle(pen, '#c02a22', w * 0.48, h * 0.42, w * 0.075);
  pill(pen, '#f4f4ee', w * 0.1, h * 0.49, w * 0.8, h * 0.2, w * 0.02);
  ['1 硬貨を入れる', '2 緑のボタンを押す', '3 券を窓に貼る'].forEach((line, index) => {
    write(pen, line, [w * 0.13, h * (0.5 + 0.062 * index), w * 0.74, h * 0.052], { color: '#2a2c2e', weight: 700 });
  });
  pill(pen, '#2c3032', w * 0.2, h * 0.73, w * 0.6, h * 0.1, w * 0.03);
  fade(pen, [[0, 'rgba(0,0,0,.8)'], [1, 'rgba(120,124,124,.5)']], w * 0.24, h * 0.745, w * 0.52, h * 0.07);
};

/** 灰色的鐵箱：水泥座、往後斜的頂上是太陽能板；操作面朝車道，南面也看得到字。 */
function ticketMachine(parts: Parts, faces: SignFace[], x: number, z: number, low: boolean): BuildingBlock {
  const [half, deep, top] = [0.75, 0.8, 5];
  const [x0, x1, z0, z1] = [x - half, x + half, z - deep, z + deep];
  const sides = ['front', 'back', 'left', 'right'] as const;
  parts.stone.push(only(block(x0, x1, WALK, WALK + 0.35, z0, z1, 0x9c988c), ...sides, 'up'));
  parts.metal.push(
    only(block(x0 + 0.06, x1 - 0.06, WALK + 0.35, top, z0 + 0.06, z1 - 0.06, 0xb9bdbb), ...sides, 'up'),
    only(block(x0, x1, top, top + 0.16, z0, z1, 0x8f9594), ...sides, 'up', 'down'),
  );
  if (!low) {
    // 太陽能板微微往南傾；檢修門的縫與鎖。
    parts.enamel.push(block(-0.6, 0.6, 0, 0.05, -0.62, 0.62, 0x16202e).rotateX(0.16).translate(x, top + 0.28, z));
    parts.trim.push(only(block(x - 0.08, x + 0.08, top + 0.16, top + 0.3, z - 0.08, z + 0.08, 0x6d7274), ...sides));
    parts.steel.push(only(block(x1 - 0.06, x1 - 0.02, 1.35, 1.55, z + 0.38, z + 0.5, 0xc4c8c8), 'right', 'front', 'back', 'up'));
  }
  const tall = top - WALK - 0.45;
  const middle = WALK + 0.4 + tall / 2;
  faces.push(
    { size: [1.46, tall], shape: flat([1.46, tall], [x1 - 0.035, middle, z], 90), paint: machineFront, px: 96 },
    { size: [1.36, tall], shape: flat([1.36, tall], [x, middle, z1 - 0.035]), paint: machineSide, px: 96 },
  );
  return { x0, x1, base: WALK, top: top + 0.4, back: z0, front: z1 };
}

// ── 燈籠 ─────────────────────────────────────────────────────────────────

const POLES = { x: 8.9, zs: [-98, -72, -46, -20, 6, 32, 58, 84], radius: 0.2, top: 11.5 } as const;
/** 繩子綁在哪裡、中間垂多少、一段掛幾盞；最低的一盞離地還有 8.2 ft。 */
const ROPE = { y: 11.1, sag: 0.92, lanterns: 5 } as const;
const PAPER = { radius: 0.62, height: 1.46, ring: 0.12 } as const;
const PAPERS = [lanternPaint('桜', '#ffd3df', '#c2415f'), lanternPaint('祭', '#fbf1e8', '#c2415f')] as const;

/** 掛在繩上的紙燈籠：[x, y, z] 是頂端；字朝南北，沿著街開才看得到。 */
function paperLantern(parts: Parts, faces: SignFace[], y: number, z: number, index: number, low: boolean): void {
  const { x } = POLES;
  const { radius, height, ring } = PAPER;
  const [rows, sides, ends] = low ? [4, 8, 6] : [8, 16, 10];
  const bottom = y - ring - height;
  const profile = Array.from({ length: rows + 1 }, (_, row) => new Vector2(radius * (1 - 0.4 * Math.abs((2 * row) / rows - 1) ** 3), bottom + (row / rows) * height));
  const paper = new LatheGeometry(profile, sides).rotateY(-Math.PI / 2).translate(x, 0, z);
  faces.push({ size: [2 * Math.PI * radius, height], shape: paper, paint: PAPERS[index % 2] ?? PAPERS[0], glow: 1.15, px: 64 });
  const end = radius * 0.62;
  parts.enamel.push(
    tube(end, end, ring, x, y - ring, z, 0x17120f, ends),
    tube(end, end, ring, x, bottom - ring, z, 0x17120f, ends),
    // 底下不是空的：從車裡往上看不會看穿。
    tinted(new CircleGeometry(end, ends).rotateX(Math.PI / 2).translate(x, bottom - ring + 0.02, z), 0x2a2019),
  );
}

function lanternRow(options: BuildingOptions, faces: SignFace[]): Group {
  const parts = createParts();
  const low = options.detail === 'low';
  const { x, zs } = POLES;
  zs.slice(1).forEach((to, span) => {
    const from = zs[span] ?? to;
    parts.wires.push(wire(new Vector3(x, ROPE.y, from), new Vector3(x, ROPE.y, to), 0.045, ROPE.sag, options.detail));
    for (let index = 1; index <= ROPE.lanterns; index += 1) {
      const t = index / (ROPE.lanterns + 1);
      paperLantern(parts, faces, ROPE.y - 4 * ROPE.sag * t * (1 - t) - 0.03, from + (to - from) * t, span + index, low);
    }
  });
  return assembleBuilding('riverStreet', parts, { ...options, blocks: [] });
}

/** 八根柱子各自登記：擋到車的時候只淡那一根。 */
function lanternPoles({ detail }: BuildingOptions): InstancedMesh {
  const { x, zs, radius, top } = POLES;
  const sides = detail === 'low' ? 6 : 12;
  const wood = 0x40332a;
  const pole = mergeGeometries([
    tube(radius * 0.8, radius, top - WALK, 0, WALK, 0, wood, sides),
    // 柱腳的鐵箍、頂上的帽子、綁繩子的環。
    tube(radius * 1.12, radius * 1.12, 0.5, 0, WALK, 0, 0x24211e, sides),
    tube(0.02, radius * 1.05, 0.16, 0, top, 0, 0x24211e, sides),
    ...(detail === 'low' ? [] : [tube(radius * 1.02, radius * 1.02, 0.14, 0, ROPE.y - 0.07, 0, 0x8a7a55, sides)]),
  ]);
  const scale = ftToM(1);
  const mesh = new InstancedMesh(pole.scale(scale, scale, scale), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, vertexColors: true }), zs.length);
  mesh.name = 'riverStreet:poles';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  zs.forEach((z, index) => {
    mesh.setMatrixAt(index, new Matrix4().makeTranslation(ftToM(x), 0, ftToM(z)));
  });
  registerOccluders(mesh, zs.map((z, index) => ({
    boxes: [occluderBox({ x: ftToM(x), y: ftToM(top / 2), z: ftToM(z) }, { x: ftToM(2 * radius), y: ftToM(top), z: ftToM(2 * radius) })],
    parts: [{ mesh, index }],
    passable: true,
  })));
  return mesh;
}

export function createRiverStreet(options: BuildingOptions): Group {
  const low = options.detail === 'low';
  const parts = createParts();
  const [boards, papers]: [SignFace[], SignFace[]] = [[], []];
  const blocks = [
    ...[57.4, -13, -73.8].map((z) => hourlySign(parts, boards, -15.3, z, low)),
    ticketMachine(parts, boards, -15.75, 18, low),
    oneWaySign(parts, boards, 8.9, 38, low),
  ];
  const signs = assembleBuilding('riverStreet', parts, { ...options, blocks, thin: true });
  const lanterns = lanternRow(options, papers);
  // 牌面跟著牌子一起淡掉；燈籠掛得比車高，不必。
  for (const mesh of createSigns('riverStreet', [...boards, ...papers], options)) {
    (mesh.name === 'riverStreet:signs' ? signs : lanterns).add(mesh);
  }
  const street = new Group();
  street.name = 'riverStreet';
  return street.add(signs, lanterns, lanternPoles(options));
}
