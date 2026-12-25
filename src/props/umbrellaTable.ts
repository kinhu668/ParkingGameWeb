// 餐車前面的傘桌：圓桌、四張鐵椅、八片布的遮陽傘（與餐車的遮陽棚同一組顏色），桌上有幾份餐點。
// 傘面的八個角就是外框：底面要剛好等於 obstacleTypes.ts 的預設碰撞盒（6 × 6 英尺）。
import { Vector3, type BufferGeometry } from 'three';
import { assemble, bar, block, box, cylinder, only } from './partShapes';
import { polygons, shade } from './victorianHouse';

const CORAL = 0xe8674f;
const CREAM = 0xf3e7cb;
const CHAIR = 0x2c7f7b;
const STEEL = 0x8f9496;
const TOP = 0xd9d6cc;

const PANELS = 8;
/** 傘面的三圈：外緣、中段（布在傘骨之間繃出來的弧度）、傘頂。 */
const RIM = { radius: 3, y: 6.5 };
const MIDDLE = { radius: 1.6, y: 7.2 };
const PEAK = { radius: 0, y: 7.55 };
const VALANCE = 0.42;

const around = (radius: number, y: number, panel: number): Vector3 => {
  const angle = (panel / PANELS) * Math.PI * 2;
  return new Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
};

/** 傘：八片布兩色相間（底下看得到布的背面與傘骨）、垂邊、傘桿、水泥座。 */
function umbrella(): BufferGeometry[] {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const parts = [
    cylinder(0.075, 0.075, 7.5, 0, 0.2, 0, STEEL, 8),
    cylinder(0.03, 0.13, 0.3, 0, 7.5, 0, STEEL, 8),
    cylinder(0.8, 0.9, 0.3, 0, 0, 0, 0x6d6c67, 16),
  ];
  for (let panel = 0; panel < PANELS; panel += 1) {
    const cloth = panel % 2 === 0 ? CORAL : CREAM;
    const [rimA, rimB] = [around(RIM.radius, RIM.y, panel), around(RIM.radius, RIM.y, panel + 1)];
    const [midA, midB] = [around(MIDDLE.radius, MIDDLE.y, panel), around(MIDDLE.radius, MIDDLE.y, panel + 1)];
    const [hemA, hemB] = [around(RIM.radius, RIM.y - VALANCE, panel), around(RIM.radius, RIM.y - VALANCE, panel + 1)];
    const cover = [
      [rimA, rimB, midB, midA],
      [midA, midB, around(PEAK.radius, PEAK.y, panel)],
      [hemA, hemB, rimB, rimA],
    ];
    faces.push(...cover, ...cover.map((face) => [...face].reverse()));
    colors.push(cloth, cloth, shade(cloth, 0.92), ...cover.map(() => shade(cloth, 0.55)));
    const rib = around(1, 0, panel);
    parts.push(bar([0, 7.05, 0], [rib.x * 2.9, RIM.y - 0.05, rib.z * 2.9], 0.05, STEEL));
  }
  return [...parts, polygons(faces, colors)];
}

/** 一張鐵椅：座面中心在 (0, 0)，椅背在 +Z。 */
function chair(): BufferGeometry[] {
  const legs = [-0.55, 0.55].flatMap((x) => [
    bar([x, 1.45, -0.5], [x * 1.1, 0, -0.62], 0.07, CHAIR),
    bar([x * 1.1, 0, 0.72], [x, 1.5, 0.58], 0.07, CHAIR),
    bar([x, 1.5, 0.58], [x, 2.9, 0.8], 0.07, CHAIR),
  ]);
  const slats = [1.95, 2.3, 2.65].map((y) => {
    const z = 0.58 + (y - 1.4) * 0.157;
    return only(block(-0.55, 0.55, y, y + 0.2, z - 0.03, z + 0.03, CHAIR), 'front', 'back', 'up', 'down');
  });
  return [box(1.25, 0.07, 1.2, 0, 1.45, 0, CHAIR), ...legs, ...slats];
}

/** 四張椅子各自拉開一點、轉一點：離桌子中心多遠、繞桌子的角度、自己轉多少（弧度）。 */
const CHAIRS = [
  { out: 1.95, around: 0.72, twist: 0.12 },
  { out: 2.12, around: 2.38, twist: -0.2 },
  { out: 1.9, around: 3.9, twist: 0.05 },
  { out: 2.15, around: 5.55, twist: 0.26 },
];

/** 圓桌：桌面、四隻腳，桌上兩籃餐點、兩個杯子、餐巾盒。 */
function table(): BufferGeometry[] {
  const parts = [
    cylinder(1.5, 1.5, 0.09, 0, 2.36, 0, TOP, 24),
    cylinder(1.42, 1.42, 0.06, 0, 2.3, 0, STEEL, 24),
    box(0.62, 0.12, 0.42, -0.62, 2.45, 0.5, CORAL),
    box(0.5, 0.1, 0.32, -0.62, 2.54, 0.5, 0xc98f45),
    box(0.62, 0.12, 0.42, 0.6, 2.45, -0.55, CORAL),
    box(0.5, 0.12, 0.32, 0.6, 2.54, -0.55, 0x7fa04a),
    cylinder(0.14, 0.11, 0.42, -0.05, 2.45, 0.95, CREAM, 10),
    cylinder(0.14, 0.11, 0.42, 0.95, 2.45, 0.25, CREAM, 10),
    box(0.3, 0.34, 0.22, -0.4, 2.45, -0.45, STEEL),
  ];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    parts.push(bar([x * 0.72, 2.3, z * 0.72], [x * 0.86, 0, z * 0.86], 0.08, STEEL));
  }
  return parts;
}

/** 傘桌的幾何（公尺，底面在 y = 0，帶頂點顏色）。 */
export function createUmbrellaTableGeometry(): BufferGeometry {
  const chairs = CHAIRS.flatMap(({ out, around: angle, twist }) =>
    chair().map((part) => part.rotateY(twist).translate(0, 0, out).rotateY(angle)),
  );
  return assemble([...umbrella(), ...table(), ...chairs]);
}
