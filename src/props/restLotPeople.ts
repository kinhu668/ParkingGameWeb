// 5-7 半夜來看車的人，十四個：分隔島上矮樹後面拍照的、聊天的、蹲著看輪胎的，店前面走道上買咖啡的；還有他們帶來的三腳架、摺疊椅與罐裝咖啡。
// 都站著不動，車碰不到。原點是關卡的原點，y = 0 是柏油的頂面。單位是英尺。
import type { BufferGeometry } from 'three';
import { eased, solid } from './furnitureShapes';
import { glowing } from './interiorKit';
import { createBuild, placed, type Build } from './neonKit';
import { flat } from './japanSigns';
import { block, cylinder, only, rod, shade, type Point } from './partShapes';
import { guestBody, type Arm, type Guest } from './restLotBody';
import { nightDrive, serviceBack, viewfinder } from './restLotSigns';
import type { BuildingOptions } from './storefrontKit';
import { contact, settle } from './umbrellaPeople';

const [FAIR, TAN, WARM] = [0xd9ab88, 0xc99672, 0xcfa07c];
const [BLACK_HAIR, BROWN_HAIR, DYED, GREYING] = [0x1b1512, 0x33211a, 0x5a3c26, 0x4b4845];
/** 腳踩的地方：分隔島的木屑、店前面的走道。 */
const [MULCH, WALK] = [0.575, 0.5];

// ── 手怎麼擺 ─────────────────────────────────────────────────────────────

const mirrored = (make: (side: -1 | 1) => Arm): readonly [Arm, Arm] => [make(-1), make(1)];
/** 兩隻手橫拿著手機，舉在臉前面；up 是再舉高多少。 */
const shooting = (up = 0): readonly [Arm, Arm] =>
  mirrored((side) => ({
    wrist: [side * 0.31, 4.6 + up, 0.94], bend: [side * 0.7, -1, -0.1], hand: { along: [-side * 0.08, 0.93, 0.36], palm: [-side, -0.09, 0], curl: [0.2, 0.32, 0.45] },
  }));
/** 抱著手臂：一隻手搭在另一邊的上臂，另一隻夾在底下。 */
const FOLDED: readonly [Arm, Arm] = [
  { wrist: [0.06, 3.68, 0.57], bend: [-1, -0.97, 0], hand: { along: [0.95, 0.06, -0.3], palm: [-0.3, 0, -0.95], curl: [0.3] } },
  { wrist: [-0.16, 3.96, 0.62], bend: [0.9, -1, 0.1], hand: { along: [-0.81, 0.06, -0.58], palm: [0.58, 0, -0.81], curl: [0.35, 0.4, 0.45] } },
];
const pocket = (side: -1 | 1): Arm => ({ wrist: [side * 0.58, 3.08, 0.22], bend: [side * 0.8, -0.6, -0.7] });
/** 帽T前面的大口袋。 */
const POUCH = mirrored((side) => ({ wrist: [side * 0.36, 3.22, 0.42], bend: [side, -0.7, -0.4] }));
const reading = (side: -1 | 1): Arm => ({ wrist: [side * 0.2, 3.7, 0.66], hand: { along: [-side * 0.12, 0.94, 0.32], palm: [0, 0.32, -0.95], curl: [0.35, 0.45] } });
const holding = (side: -1 | 1): Arm => ({ wrist: [side * 0.3, 3.62, 0.6], hand: 'fist' });
const hanging = (side: -1 | 1): Arm => ({ wrist: [side * 0.74, 2.8, 0.12], hand: { along: [0, -0.99, 0.12], palm: [-side, 0, 0], curl: [0.3, 0.4, 0.5] } });
/** 伸出去指著車。 */
const pointing = (side: -1 | 1): Arm => ({
  wrist: [side * 0.42, 4.02, 1.52], bend: [side * 0.5, -1, 0], hand: { along: [-side * 0.1, 0.02, 0.99], palm: [-side * 0.42, -0.9, -0.02], curl: [0.02, 1.45, 1.55] },
});
/** 蹲著，前臂擱在膝蓋上。 */
const RESTING = mirrored((side) => ({
  wrist: [side * 0.2, 1.74 + side * 0.03, 1.2], bend: [side * 0.8, -1, 0], hand: { along: [-side * 0.5, -0.34, 0.8], palm: [-side * 0.62, -0.5, -0.6], curl: [0.5, 0.6] },
}));

// ── 手上的東西（站在原點的人的座標） ─────────────────────────────────────

type Held = (build: Build) => void;

/** 手機：螢幕朝著臉。wide 是橫著拍照，背面的補光燈亮著；picture 是畫得出眼前那台車的那一支。 */
const phone = ([x, y, z]: Point, tilt: number, { color = 0x3a4049, wide = false, picture = false } = {}): Held => ({ parts, faces, options, low }) => {
  const put = (piece: BufferGeometry): BufferGeometry => (wide ? piece.rotateZ(Math.PI / 2) : piece).rotateX(tilt).translate(x, y, z);
  parts.enamel.push(put(solid(low ? 'low' : 'high')(-0.122, 0.122, -0.255, 0.255, 0, 0.032, 0.01, color)));
  if (wide) {
    parts.inside.push(put(glowing(only(block(-0.075, -0.02, 0.02, 0.075, 0.03, 0.04, 0xffffff), 'front'), options.lampsLit ? [22, 22.5, 23.5] : [0.8, 0.8, 0.8])));
  }
  if (!low) {
    // 背面的鏡頭。
    const lens = (at: number): BufferGeometry => cylinder(0.026, 0.026, 0.012, 0, 0, 0, 0x5d6a78, 10).rotateX(Math.PI / 2).translate(-0.045, at, 0.052);
    parts.enamel.push(put(eased(-0.1, 0.015, 0.09, 0.235, 0.03, 0.046, 0.01, 0x23262c)), put(lens(0.13)), put(lens(0.195)));
  }
  if (picture && !low) {
    const screen = flat([0.49, 0.22], [0, 0, -0.006], 0).rotateX(tilt).translate(x, y, z);
    faces.push({ size: [0.49, 0.22], shape: screen, paint: viewfinder, glow: options.lampsLit ? 1.5 : 1, always: true, px: 420 });
    return;
  }
  parts.inside.push(put(glowing(only(block(-0.108, 0.108, -0.24, 0.24, -0.022, 0, 0xffffff), 'back'), options.lampsLit ? [1.5, 1.9, 2.5] : [0.5, 0.56, 0.66])));
};
/** 紙杯的熱咖啡：白蓋子、咖啡色的隔熱套。 */
const cup = (side: -1 | 1): Held => ({ parts, low }) => {
  const [x, z, sides] = [side * 0.24, 0.73, low ? 6 : 12];
  parts.trim.push(
    cylinder(0.125, 0.098, 0.4, x, 3.54, z, 0xd8d4c8, sides), cylinder(0.132, 0.117, 0.18, x, 3.64, z, 0x7a4c2c, sides), cylinder(0.12, 0.137, 0.05, x, 3.94, z, 0xe0dfd8, sides),
  );
};
/** 自動販賣機買的罐裝咖啡。 */
const canAt = ({ parts, low }: Build, x: number, y: number, z: number, color: number): void => {
  parts.trim.push(cylinder(0.088, 0.088, 0.3, x, y + 0.01, z, color, low ? 6 : 12));
  if (!low) {
    parts.trim.push(cylinder(0.074, 0.088, 0.03, x, y + 0.31, z, 0xb4b7b5, 12));
  }
};
const can = (side: -1 | 1, color: number): Held => (build) => canAt(build, side * 0.25, 3.62, 0.72, color);

// ── 人 ───────────────────────────────────────────────────────────────────

interface Spot {
  readonly at: readonly [x: number, z: number];
  /** 臉朝哪裡：0 是北、90 是東。 */
  readonly facing: number;
  readonly person: Guest;
  readonly held?: readonly Held[];
}

/** 正在拍目標車格的那個人：遠距離跟車倒車的時候，他就在畫面的右下角，看得到背後與手機的畫面。 */
const HERO: Spot = {
  at: [-32.05, 12.9], facing: 50,
  person: {
    tall: 5.75, woman: false, skin: FAIR, hair: 0x38281e, cut: 'crop', sway: 0.09, nod: -0.03, look: 0, near: true, lit: true,
    wear: { kind: 'hoodie', color: 0x46627e, under: 0xc9c6bc, print: { paint: nightDrive, size: [0.84, 0.62], y: 3.56 } },
    legs: { color: 0x2c3444, bare: false }, shoes: { color: 0xb9b6ae, sole: 0xd8d6d0 }, arms: shooting(0.26),
  },
  held: [phone([0, 5.24, 1.12], 0.04, { color: 0xc3c8cc, wide: true, picture: true })],
};

const PEOPLE: readonly Spot[] = [
  // 西邊的島：拍照的，與旁邊戴帽子抱著手臂的。
  {
    at: [-31.7, -20.2], facing: 74,
    person: {
      tall: 5.6, woman: false, skin: TAN, hair: BROWN_HAIR, cut: 'crop', sway: -0.08, nod: 0.03, look: 0, lit: true,
      wear: { kind: 'bomber', color: 0x36425e, under: 0x9da0a2 }, legs: { color: 0x2b2d33, bare: false }, shoes: { color: 0x3a3c40, sole: 0xc4c2ba }, arms: shooting(),
    },
    held: [phone([0, 4.98, 1.12], -0.05, { color: 0x8d99a8, wide: true })],
  },
  {
    at: [-32.1, -17.2], facing: 98,
    person: {
      tall: 5.8, woman: false, skin: WARM, hair: BLACK_HAIR, cut: 'crop', sway: 0.1, nod: 0.08, look: -0.2,
      wear: { kind: 'bomber', color: 0x8a2a28, under: 0xc4c1b8, sleeves: 0xbdb5a2 }, legs: { color: 0x323a4c, bare: false }, shoes: { color: 0xa8a59c, sole: 0xd2d0c8 },
      arms: FOLDED,
      hat: { kind: 'cap', color: 0x22252c },
    },
  },
  {
    at: [-31.9, 37.4], facing: 82,
    person: {
      tall: 5.7, woman: false, skin: TAN, hair: GREYING, cut: 'crop', sway: -0.09, nod: 0.04, look: 0.22,
      wear: { kind: 'jacket', color: 0x61717f, under: 0x34383e }, legs: { color: 0x35332f, bare: false }, shoes: { color: 0x5a4632, sole: 0x9a9284 }, arms: mirrored(pocket),
    },
  },
  // 蹲在白色休旅車的車角旁邊，看它的前輪。島的兩端沒有矮樹，車開得上去，人只能站在矮樹後面。
  {
    at: [-32.7, 0.3], facing: 290,
    person: {
      tall: 5.65, woman: false, skin: FAIR, hair: DYED, cut: 'crop', sway: 0, nod: -0.2, look: 0.05, crouch: 0.5,
      wear: { kind: 'hoodie', color: 0x7d7f80, under: 0x26282c }, legs: { color: 0x3b4356, bare: false }, shoes: { color: 0xa33a30, sole: 0xd8d6d0 }, arms: RESTING,
    },
  },
  // 東邊的島：兩個人在聊車，一個伸手指著引擎蓋。
  {
    at: [31.9, 4.3], facing: 276,
    person: {
      tall: 5.7, woman: false, skin: WARM, hair: BLACK_HAIR, cut: 'crop', sway: -0.09, nod: 0.05, look: 0.3,
      wear: { kind: 'jacket', color: 0xb4ac98, under: 0x2c3340 }, legs: { color: 0x2f3746, bare: false }, shoes: { color: 0x2a2622, sole: 0x8d887c },
      arms: [pointing(-1), pocket(1)],
    },
  },
  {
    at: [31.8, 7.1], facing: 302,
    person: {
      tall: 5.3, woman: true, skin: FAIR, hair: BROWN_HAIR, cut: 'bob', sway: 0.09, nod: 0.02, look: -0.34,
      wear: { kind: 'puffer', color: 0x33373f, under: 0xb9b4a8 }, legs: { color: 0x4a5670, bare: false }, shoes: { color: 0xb9b6ae, sole: 0xd8d6d0 },
      arms: [pocket(-1), holding(1)],
    },
    held: [can(1, 0x8c2f28)],
  },
  {
    at: [32, 28.2], facing: 262,
    person: {
      tall: 5.65, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'crop', sway: 0.1, nod: 0.06, look: 0.2,
      wear: { kind: 'hoodie', color: 0x2f6350, under: 0xb8b4a8 }, legs: { color: 0x2c2f36, bare: false }, shoes: { color: 0x34363a, sole: 0xc8c6be }, arms: FOLDED,
      hat: { kind: 'beanie', color: 0x3a3a3e },
    },
  },
  {
    at: [31.8, -30.8], facing: 282,
    person: {
      tall: 5.25, woman: true, skin: FAIR, hair: BLACK_HAIR, cut: 'long', sway: -0.08, nod: 0.06, look: -0.12,
      wear: { kind: 'hoodie', color: 0xc6bfae, under: 0x8a8f96 }, legs: { color: 0x2b2d33, bare: false }, shoes: { color: 0xb4b0a6, sole: 0xd8d6d0 },
      arms: [holding(-1), hanging(1)],
    },
    held: [cup(-1)],
  },
  // 店前面的走道：剛下工的技師與朋友在販賣機前面，餐廳門口三個。
  {
    at: [-34.2, -92.6], facing: 14,
    person: {
      tall: 5.75, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'crop', sway: 0.1, nod: 0.1, look: 0.15,
      wear: { kind: 'overall', color: 0x45608a, under: 0x3a3c40, print: { paint: serviceBack, size: [0.82, 0.21], y: 3.98 } },
      legs: { color: 0x435d86, bare: false }, shoes: { color: 0x2a2622, sole: 0x4a463e }, arms: [pocket(-1), holding(1)], hat: { kind: 'cap', color: 0x3c5274 },
    },
    held: [can(1, 0x2f4f86)],
  },
  {
    at: [-31.4, -93.3], facing: 334,
    person: {
      tall: 5.55, woman: false, skin: FAIR, hair: DYED, cut: 'crop', sway: -0.09, nod: 0.04, look: -0.3,
      wear: { kind: 'puffer', color: 0xa1502c, under: 0x2c2e34 }, legs: { color: 0x3b465c, bare: false }, shoes: { color: 0xb4b0a6, sole: 0xd8d6d0 }, arms: mirrored(pocket),
    },
  },
  {
    at: [-12.4, -90.2], facing: 152,
    person: {
      tall: 5.8, woman: false, skin: WARM, hair: BLACK_HAIR, cut: 'crop', sway: -0.1, nod: 0.03, look: 0.24,
      wear: { kind: 'jacket', color: 0x3a3e46, under: 0xb9b6ac }, legs: { color: 0x4a5264, bare: false }, shoes: { color: 0x3a2e24, sole: 0x7a7468 }, arms: FOLDED,
    },
  },
  {
    at: [-9.6, -89.5], facing: 206,
    person: {
      tall: 5.2, woman: true, skin: FAIR, hair: BROWN_HAIR, cut: 'tied', sway: 0.09, nod: 0.34, look: 0.1, lit: true,
      wear: { kind: 'puffer', color: 0xc3bba8, under: 0x5a3a3c }, legs: { color: 0x2a2c32, bare: false }, shoes: { color: 0x55402e, sole: 0x9a9284 },
      arms: [reading(-1), pocket(1)],
    },
    held: [phone([-0.14, 4.06, 0.76], 1.05)],
  },
  {
    at: [9.7, -91.1], facing: 142,
    person: {
      tall: 5.6, woman: false, skin: TAN, hair: BLACK_HAIR, cut: 'crop', sway: 0.08, nod: 0.05, look: -0.28,
      wear: { kind: 'hoodie', color: 0x5a466e, under: 0x9a9a96 }, legs: { color: 0x2b2d33, bare: false }, shoes: { color: 0xa8a59c, sole: 0xd8d6d0 }, arms: POUCH,
    },
  },
];

const groundAt = ([x, z]: Spot['at']): number => (Math.abs(x) > 26 && z > -61 ? MULCH : WALK);

function stand(build: Build, { at, facing, person, held = [] }: Spot, seed: number): void {
  placed(build, facing, [at[0], groundAt(at), at[1]], (side) => {
    guestBody(side, person, seed);
    held.forEach((add) => add(side));
    for (const pieces of Object.values(side.parts)) {
      pieces.forEach((piece) => settle(piece, person));
    }
    side.faces.forEach(({ shape }) => settle(shape, person));
  });
}

// ── 帶來的東西 ───────────────────────────────────────────────────────────

/** 三腳架上的相機，朝 +Z 拍。 */
function tripod({ parts, options, low }: Build): void {
  const [black, sides, top] = [0x24262a, low ? 4 : 8, 3.95];
  for (const turn of [0.35, 0.35 + (Math.PI * 2) / 3, 0.35 + (Math.PI * 4) / 3]) {
    const leg = (out: number, y: number): Point => [out * Math.sin(turn), y, out * Math.cos(turn)];
    parts.trim.push(rod(leg(0.86, 0.02), leg(0.46, 2), 0.028, 0.034, 0x3a3d42, sides), rod(leg(0.47, 1.94), leg(0.09, top - 0.1), 0.045, 0.045, black, sides));
    if (!low) {
      parts.trim.push(rod(leg(0.02, 2.5), leg(0.36, 2.5), 0.015, 0.015, black, 4), rod(leg(0.48, 1.88), leg(0.445, 2.06), 0.056, 0.056, 0x8e2f28, 6));
    }
  }
  const box = solid(low ? 'low' : 'high');
  parts.trim.push(rod([0, 2.42, 0], [0, top + 0.2, 0], 0.034, 0.034, 0x3a3d42, sides), rod([0, top - 0.14, 0], [0, top + 0.02, 0], 0.11, 0.1, black, sides));
  parts.trim.push(box(-0.1, 0.1, top + 0.16, top + 0.34, -0.12, 0.12, 0.02, black));
  parts.trim.push(rod([0.06, top + 0.2, -0.05], [0.2, top - 0.12, -0.66], 0.018, 0.026, black, sides));
  parts.trim.push(box(-0.23, 0.23, top + 0.36, top + 0.68, -0.1, 0.1, 0.03, 0x1d1f23), box(-0.09, 0.09, top + 0.66, top + 0.78, -0.09, 0.1, 0.03, 0x1d1f23));
  parts.trim.push(rod([0.02, top + 0.51, 0.08], [0.02, top + 0.51, 0.46], 0.125, 0.135, 0x222428, low ? 6 : 14));
  if (!low) {
    parts.trim.push(rod([0.02, top + 0.51, 0.24], [0.02, top + 0.51, 0.32], 0.142, 0.142, 0x35383d, 14), eased(-0.27, -0.2, top + 0.38, top + 0.62, -0.02, 0.14, 0.02, 0x1d1f23));
    parts.enamel.push(rod([0.02, top + 0.51, 0.44], [0.02, top + 0.51, 0.468], 0.108, 0.108, 0x101a26, 14));
  }
  parts.inside.push(glowing(only(block(-0.15, 0.15, top + 0.42, top + 0.62, -0.106, -0.1, 0xffffff), 'back'), options.lampsLit ? [0.9, 1.05, 1.3] : [0.35, 0.38, 0.42]));
}

/** 露營用的摺疊椅：X 形的鋼管、一片布的座面與椅背，朝 +Z 坐。 */
function campChair({ parts, low }: Build): void {
  const [steel, fabric, sides] = [0x4a4d52, 0x2f5a56, low ? 4 : 7];
  const tube = (from: Point, to: Point): BufferGeometry => rod(from, to, 0.034, 0.034, steel, sides);
  for (const side of [-1, 1]) {
    parts.trim.push(
      tube([side * 0.74, 0.02, 0.62], [side * 0.74, 1.32, -0.42]), tube([side * 0.74, 0.02, -0.6], [side * 0.74, 1.98, 0.5]),
      tube([side * 0.7, 1.2, -0.36], [side * 0.7, 2.72, -0.78]), tube([side * 0.74, 1.96, 0.52], [side * 0.74, 1.96, -0.58]),
    );
    parts.matte.push(solid(low ? 'low' : 'high')(side * 0.74 - 0.09, side * 0.74 + 0.09, 1.97, 2.05, -0.5, 0.5, 0.02, 0x6a4a30));
  }
  parts.trim.push(tube([-0.74, 0.05, 0.6], [0.74, 0.05, 0.6]), tube([-0.74, 0.05, -0.58], [0.74, 0.05, -0.58]));
  const sheet = (back: boolean): BufferGeometry => {
    const piece = block(-0.7, 0.7, 0, 0.05, back ? -0.68 : -0.5, back ? 0.68 : 0.5, shade(fabric, back ? 1.05 : 0.9));
    return back ? piece.rotateX(Math.PI / 2 + 0.26).translate(0, 2.06, -0.6) : piece.rotateX(-0.12).translate(0, 1.22, 0);
  };
  parts.matte.push(sheet(true), sheet(false));
}

/** 除了那個拍照的人以外的全部；他自己一組，跟車鏡頭被他擋住時只有他淡掉。 */
export function lotCrowd(options: BuildingOptions): Build {
  const build = createBuild(options);
  PEOPLE.forEach((spot, index) => stand(build, spot, index * 1.7 + 0.6));
  for (const { at } of [HERO, ...PEOPLE]) {
    build.parts.stains.push(contact(...at, true).translate(0, groundAt(at), 0));
  }
  placed(build, 58, [-32.35, MULCH, -12.6], tripod);
  placed(build, 70, [-32.45, MULCH, 17.6], campChair);
  for (const [x, z, color] of [[-33.3, 14.9, 0x2f4f86], [-33.36, 15.35, 0x8c2f28]] as const) {
    canAt(build, x, 0.5, z, color);
  }
  return build;
}

export function lotHero(options: BuildingOptions): Build {
  const build = createBuild(options);
  stand(build, HERO, 2.2);
  // 只有他一個人，鞋子與手機不必多用一個網格。
  build.parts.matte.push(...build.parts.enamel.splice(0));
  return build;
}
/** 他站的地方：跟車鏡頭會來到旁邊。 */
export const HERO_BLOCK = { x0: HERO.at[0] - 0.8, x1: HERO.at[0] + 0.8, back: HERO.at[1] - 0.8, front: HERO.at[1] + 0.8, top: 6.3 } as const;
