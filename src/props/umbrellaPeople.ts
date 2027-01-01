// 5-4 夜街人行道上撐傘的人：等著過馬路的、站著聊天的、看手機的，十一個。都站著不動，車開不到。
// 原點是關卡的原點，y = 0 是人行道的頂面。單位是英尺。
import { BufferAttribute, BufferGeometry, MathUtils, Mesh, type Group } from 'three';
import { createBuild, placed } from './neonKit';
import { lerp } from './partShapes';
import { assembleBuilding, resurface, type BuildingOptions } from './storefrontKit';
import { body, type Figure, type Person } from './umbrellaPeopleBody';
import { belongings, createVinyl } from './umbrellaPeopleThings';
import { createWireMaterial } from './wires';

const { smoothstep } = MathUtils;
const [FAIR, TAN] = [0xd9ab88, 0xc99672];
const [BLACK_HAIR, BROWN_HAIR] = [0x1b1512, 0x33211a];

const PEOPLE: readonly Person[] = [
  // 路口：剛下班的人，黑傘、公事包。
  {
    at: [23.6, -62], facing: 14, tall: 5.75, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'short', sway: 0.09, nod: 0.05, look: 0.2,
    top: { cut: 'suit', color: 0x28324c, hem: 2.62, loose: 0.15, flare: 0, under: 0xd4d4cf, tie: 0x7a2430 },
    legs: { color: 0x252e45, bare: false }, shoes: { color: 0x17130f },
    umbrella: 0x23262d, holds: -1, tilt: [0.07, -0.16], other: 'bag', bag: 'briefcase', bagColor: 0x3a2618,
  },
  // 風衣、馬尾、口罩。
  {
    at: [20.7, -57], facing: 38, tall: 5.3, woman: true, skin: FAIR, hair: BROWN_HAIR, cut: 'tied', mask: true, sway: -0.08, nod: 0.08, look: -0.25,
    top: { cut: 'trench', color: 0xb99c74, hem: 1.62, loose: 0.1, flare: 0.1, under: 0x3a3d45 },
    legs: { color: 0x1d1c20, bare: true }, shoes: { color: 0x17151a },
    umbrella: 'clear', holds: 1, tilt: [-0.1, -0.22], other: 'pocket', bag: 'shoulder', bagColor: 0x6b3a28,
  },
  // 停車場門口北邊：等人的上班族，旁邊兩個人看著對方說話。
  {
    at: [18.9, -4.5], facing: 118, tall: 5.6, woman: false, skin: FAIR, hair: BLACK_HAIR, cut: 'short', sway: -0.09, nod: 0.36, look: 0.1,
    top: { cut: 'suit', color: 0x3c3f47, hem: 2.62, loose: 0.18, flare: 0, under: 0xd2d6dc, tie: 0x2c4a6a },
    legs: { color: 0x33363d, bare: false }, shoes: { color: 0x15120f },
    umbrella: 0x1c2a4c, holds: 1, tilt: [-0.08, -0.17], other: 'phone', bag: 'shoulder', bagColor: 0x2a2320,
  },
  {
    at: [25.6, -13.6], facing: 196, tall: 5.25, woman: true, skin: FAIR, hair: BROWN_HAIR, cut: 'long', sway: 0.09, nod: 0, look: -0.14,
    top: { cut: 'coat', color: 0xd9cfbd, hem: 2, loose: 0.4, flare: 0.06, under: 0x6a4a52 }, skirt: { hem: 0.9, color: 0x5a3a3c, pleats: true },
    legs: { color: 0x1f1c20, bare: true }, shoes: { color: 0x2a1a18 },
    umbrella: 0xa83440, holds: -1, tilt: [0.1, -0.2], other: 'talk', bag: 'shoulder', bagColor: 0x4a2e22,
  },
  {
    at: [24.6, -10], facing: 14, tall: 5.75, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'short', sway: -0.1, nod: 0.1, look: 0.12,
    top: { cut: 'parka', color: 0x3f4a3a, hem: 2.4, loose: 0.7, flare: 0.02, under: 0xb8b2a4 },
    legs: { color: 0x2a3040, bare: false }, shoes: { color: 0x3a3a3c, sole: 0xc8c6c0 },
    umbrella: 'clear', holds: 1, tilt: [-0.1, -0.2], other: 'pocket',
  },
  // 停車場南邊聊天的兩個人。
  {
    at: [24, 43.4], facing: 224, tall: 5.2, woman: true, skin: FAIR, hair: BROWN_HAIR, cut: 'bob', sway: 0.1, nod: -0.02, look: 0.12, near: true,
    top: { cut: 'coat', color: 0xb8848a, hem: 2.1, loose: 0.55, flare: 0.05, under: 0xd8d2c4 }, skirt: { hem: 1.02, color: 0x34363f, pleats: true },
    legs: { color: 0x201f24, bare: true }, shoes: { color: 0xc9c6bf, sole: 0xdad8d2 },
    umbrella: 'clear', holds: -1, tilt: [0.12, -0.24], other: 'talk', bag: 'shoulder', bagColor: 0x3d4a3c,
  },
  {
    at: [20.9, 46.3], facing: 44, tall: 5.7, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'short', sway: -0.1, nod: 0.13, look: -0.1, near: true,
    top: { cut: 'parka', color: 0x2c4f8a, hem: 2.42, loose: 0.8, flare: 0.02, under: 0x9a9a96 },
    legs: { color: 0x36445c, bare: false }, shoes: { color: 0xc4c4bf, sole: 0xdedcd6 },
    umbrella: 'clear', holds: 1, tilt: [-0.1, -0.2], other: 'pocket',
  },
  // 等人的學生，低頭看手機。
  {
    at: [24.4, 58], facing: 146, tall: 5.45, woman: false, skin: FAIR, hair: BLACK_HAIR, cut: 'short', sway: 0.08, nod: 0.42, look: 0.06, near: true,
    top: { cut: 'suit', color: 0x232c4a, hem: 2.6, loose: 0.3, flare: 0.01, under: 0xdadad6, tie: 0x8a2a34 },
    legs: { color: 0x5d6066, bare: false }, shoes: { color: 0x1d1613 },
    umbrella: 'clear', holds: 1, tilt: [-0.12, -0.2], other: 'phone', bag: 'backpack', bagColor: 0x1f2a44,
  },
  // 對面：長大衣、圍巾、口罩。
  {
    at: [83, -58], facing: 268, tall: 5.8, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'short', mask: true, sway: -0.08, nod: 0.02, look: 0.3,
    top: { cut: 'coat', color: 0x4a4b50, hem: 1.7, loose: 0.45, flare: 0.05, under: 0x20242c },
    legs: { color: 0x202228, bare: false }, shoes: { color: 0x15120f }, scarf: 0x7c2f33,
    umbrella: 'clear', holds: -1, tilt: [0.1, -0.18], other: 'pocket',
  },
  // 長裙、駝色大衣、百貨公司的紙袋，深藍的傘。
  {
    at: [86, 6], facing: 256, tall: 5.15, woman: true, skin: FAIR, hair: BLACK_HAIR, cut: 'long', sway: 0.09, nod: 0.04, look: -0.18,
    top: { cut: 'coat', color: 0xa9804f, hem: 2, loose: 0.4, flare: 0.06, under: 0xd6cdbb }, skirt: { hem: 0.72, color: 0x4c3a44, pleats: false },
    legs: { color: 0x1f1c1e, bare: true }, shoes: { color: 0x2a1c17 },
    umbrella: 0x27406e, holds: 1, tilt: [-0.08, -0.2], other: 'bag', bag: 'paper', bagColor: 0xd6d1c4,
  },
  // 淺灰套裝的上班族，看手機。
  {
    at: [82.4, 40], facing: 240, tall: 5.25, woman: true, skin: FAIR, hair: BLACK_HAIR, cut: 'long', sway: -0.09, nod: 0.38, look: -0.08,
    top: { cut: 'suit', color: 0x8d9097, hem: 2.66, loose: 0.1, flare: 0.02, under: 0xdcdad4 }, skirt: { hem: 1.62, color: 0x858890, pleats: false },
    legs: { color: 0x9c7a66, bare: true }, shoes: { color: 0x1b181a },
    umbrella: 'clear', holds: -1, tilt: [0.1, -0.2], other: 'phone', bag: 'shoulder', bagColor: 0x1f1f24,
  },
];

/** 站著的人重心在一隻腳上：骨盆移過去、肩膀往回靠，那一邊的肩膀低一點；同時換成真的身高。 */
export function settle(piece: BufferGeometry, { sway, tall }: Pick<Figure, 'sway' | 'tall'>): BufferGeometry {
  const positions = piece.getAttribute('position');
  const scale = tall / 5.6;
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
    const shift = y < 2.9 ? smoothstep(y, 0, 2.9) : lerp(1, -0.2, smoothstep(y, 2.9, 4.6));
    const drop = 0.7 * sway * x * smoothstep(y, 3.3, 4.4);
    positions.setXYZ(index, (x + sway * shift) * scale, (y - drop) * scale, z * scale);
  }
  return piece;
}

/** 腳底下與傘底下的暗：店裡的光從房子那一邊來，影子往馬路偏一點；濕的地磚上沒有它，人會像浮著。 */
export function contact(x: number, z: number, low: boolean): BufferGeometry {
  const rings = low ? [[0.02, 0.5], [0.6, 0.34], [1.5, 0]] : [[0.02, 0.52], [0.42, 0.46], [0.95, 0.2], [1.7, 0]];
  const sides = low ? 6 : 14;
  const [positions, colors, indices]: [number[], number[], number[]] = [[], [], []];
  rings.forEach(([radius = 0, dark = 0], ring) => {
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      positions.push(x + radius * Math.sin(angle), 0.04, z + radius * Math.cos(angle));
      colors.push(0.5, 0.5, 0.5, dark);
      if (ring > 0) {
        const [a, b] = [(ring - 1) * sides + side, (ring - 1) * sides + ((side + 1) % sides)];
        indices.push(a, a + sides, b + sides, a, b + sides, b);
      }
    }
  });
  const geometry = new BufferGeometry().setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, index) => (index % 3 === 1 ? 1 : 0))), 3));
  return geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
}

export function createUmbrellaPeople(options: BuildingOptions): Group {
  const build = createBuild(options);
  PEOPLE.forEach((person, index) => {
    const [x, z] = person.at;
    placed(build, person.facing, [x, 0, z], (side) => {
      belongings(side, person, body(side, person, index * 1.7));
      for (const pieces of Object.values(side.parts)) {
        pieces.forEach((piece) => settle(piece, person));
      }
    });
    build.parts.stains.push(contact(x + (x < 50 ? 0.3 : -0.3), z, build.low));
  });
  const group = assembleBuilding('umbrellaPeople', build.parts, { ...options, blocks: [] });
  const ribs = createWireMaterial();
  ribs.color.setHex(0xc8ced0);
  resurface(resurface(group, 'wires', ribs), 'glass', createVinyl(options.lampsLit));
  // 傘骨比透明的傘面晚畫，才不會被蓋得灰灰的。
  const bones = group.getObjectByName('umbrellaPeople:wires');
  if (bones instanceof Mesh) {
    bones.renderOrder = 1;
  }
  return group;
}
