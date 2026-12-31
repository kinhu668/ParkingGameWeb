// 5-4 夜街兩側人行道邊上的東西：白鋼管的護欄、兩頭都有燈的路燈與商店街的旗子、地上的變電箱、綁在護欄上的腳踏車。
// 原點是關卡的原點，y = 0 是路面，人行道的頂面高 0.5 ft。單位是英尺。
import type { BufferGeometry, Group } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { bent, turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { solid, tapered } from './furnitureShapes';
import { glowing } from './interiorKit';
import { bicycle } from './japanBicycle';
import { createSigns, fillBox, flat, write, type SignPainter } from './japanSigns';
import { createBuild, placed, type Build } from './neonKit';
import { bar, block, only, shade, type BoxFace, type Point } from './partShapes';
import { assembleBuilding, louver, panel, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const AROUND: readonly BoxFace[] = ['front', 'back', 'left', 'right', 'up'];
const [WHITE_STEEL, DARK] = [0xb9bcba, 0x34383b];
/** 光只算到這裡；再過去的護欄與路燈在霧裡，做簡單的。 */
const FAR_Z = 108;

// ── 護欄 ─────────────────────────────────────────────────────────────────

/** 兩側的護欄：在 x 的哪裡、哪一邊是馬路、從哪裡到哪裡（關卡的 z）；停車場的車道口是空的。 */
const RAILS = [
  { x: 28.7, facing: 90, spans: [[-74, 11], [36, 200]] },
  { x: 77.2, facing: 270, spans: [[-74, 200]] },
] as const;
/** 三根橫管的高度與柱子的間隔（2 m）。 */
const [PIPES, POST_GAP] = [[1.36, 2.2, 3.05], 6.56] as const;

/** 沿著 x 的一段護欄：每 2 m 一根柱子、三根管子穿過去，兩頭彎下來接成一圈。 */
function rail({ parts, low }: Build, from: number, to: number, seed: number, postSides: number): void {
  const [radius, sides, end] = [0.082, low ? 4 : 7, 0.62];
  const rng = createRng(seed);
  const [first, last] = [from + end, to - end];
  for (const y of PIPES) {
    parts.trim.push(pipe([[first, y, 0], [last, y, 0]], radius, WHITE_STEEL, sides, 'open'));
  }
  const [bottom, , top] = PIPES;
  for (const [at, out] of [[first, -1], [last, 1]] as const) {
    const loop: Point[] = [[at, top, 0], [at + out * (end - radius), top, 0], [at + out * (end - radius), bottom, 0], [at, bottom, 0]];
    parts.trim.push(pipe(bent(loop, 0.42, low ? 2 : 6), radius, WHITE_STEEL, sides, 'open'));
  }
  const count = Math.round((last - first) / POST_GAP);
  for (let index = 0; index <= count; index += 1) {
    const x = first + ((last - first) * index) / count;
    const tone = shade(WHITE_STEEL, 0.9 + 0.14 * rng());
    if (low) {
      parts.trim.push(only(block(x - 0.15, x + 0.15, CURB_HEIGHT_FT, 3.24, -0.15, 0.15, tone), ...AROUND));
      continue;
    }
    // 柱子：底下的鋼板、管子、圓頂；濺起來的泥水把下面染深。
    const post = turned([[0.3, 0.02], [0.18, 0.06], [0.175, 0.5], [0.175, 2.68], [0.12, 2.79], [0.001, 2.83]], 0, 0, 0, tone, postSides)
      .rotateZ(0.012 * (rng() - 0.5)).translate(x, CURB_HEIGHT_FT, 0);
    parts.trim.push(tinge(post, (_x, y) => (y < 0.7 ? 0.52 : 1)));
    // 朝馬路的反光片，一根隔一根。
    if (index % 2 === 0) {
      parts.enamel.push(only(block(x - 0.06, x + 0.06, 2.52, 2.78, 0.17, 0.2, 0xc8641a), 'front', 'left', 'right', 'up', 'down'));
    }
  }
}

/** 掛在護欄上的牌子，兩面都是同一張。 */
const noParking: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f2d02a', 0, 0, w, h);
  fillBox(pen, '#c8201a', 0, 0, w, h * 0.3);
  write(pen, '自転車放置禁止', [w * 0.05, h * 0.05, w * 0.9, h * 0.21], { color: '#ffffff' });
  write(pen, 'この付近に止めた自転車は', [w * 0.05, h * 0.38, w * 0.9, h * 0.17], { color: '#1a1a1a', weight: 700 });
  write(pen, '撤去します', [w * 0.12, h * 0.6, w * 0.76, h * 0.3], { color: '#c8201a' });
};
function railPlate({ parts, faces }: Build, x: number): void {
  const [y, size] = [2.24, [2.3, 1.2]] as const;
  parts.trim.push(only(block(x - 1.17, x + 1.17, y - 0.62, y + 0.62, 0.09, 0.115, 0x9ba0a1), ...AROUND, 'down'));
  faces.push({ size, shape: flat(size, [x, y, 0.135]), paint: noParking, px: 56 }, { size, shape: flat(size, [x, y, 0.07], 0), paint: noParking, px: 56 });
}

// ── 路燈 ─────────────────────────────────────────────────────────────────

interface Lamp {
  readonly x: number;
  readonly z: number;
  /** 馬路在哪一邊。 */
  readonly facing: 90 | 270;
  readonly strength: number;
}
/** 起點旁邊的那一支（z = 80）要暗一點：目標車位得比起點亮。 */
const LAMPS: readonly Lamp[] = [
  { x: 27.6, z: -40, facing: 90, strength: 4.6 }, { x: 27.6, z: 5, facing: 90, strength: 4.4 },
  { x: 27.6, z: 80, facing: 90, strength: 3 }, { x: 27.6, z: 140, facing: 90, strength: 0 },
  { x: 78.3, z: -40, facing: 270, strength: 4.6 }, { x: 78.3, z: 20, facing: 270, strength: 4.6 },
  { x: 78.3, z: 80, facing: 270, strength: 3.8 }, { x: 78.3, z: 140, facing: 270, strength: 0 },
];
/** 燈頭的中間離桿子多遠、多高：馬路那一頭與人行道那一頭。 */
const [ROAD_HEAD, WALK_HEAD] = [{ out: 6.7, y: 26.9 }, { out: -2.7, y: 22.6 }] as const;

export const NEON_STREETSIDE_SOLIDS: readonly BuildingBlock[] = [];
export const NEON_STREETSIDE_LIGHTS: readonly LightPanel[] = LAMPS.filter(({ z }) => z < FAR_Z).flatMap(({ x, z, facing, strength }): LightPanel[] => {
  const road = facing === 90 ? 1 : -1;
  return [
    { at: [x + road * ROAD_HEAD.out, ROAD_HEAD.y - 0.4, z], facing: 'down', size: [2.4, 0.8], color: 0xffeed4, strength },
    { at: [x + road * WALK_HEAD.out, WALK_HEAD.y - 0.4, z], facing: 'down', size: [2.1, 0.7], color: 0xffeed4, strength: strength * 0.32 },
  ];
});

/** 商店街的旗子：深藍到桃紅，直的街名。 */
const streetFlag: SignPainter = (pen, w, h) => {
  const dusk = pen.createLinearGradient(0, 0, 0, h);
  dusk.addColorStop(0, '#16285e');
  dusk.addColorStop(0.62, '#7a2a72');
  dusk.addColorStop(1, '#e0644a');
  pen.fillStyle = dusk;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#ffe9a8';
  pen.beginPath();
  pen.arc(w * 0.62, h * 0.12, w * 0.2, 0, Math.PI * 2);
  pen.fill();
  write(pen, '駅前通り', [w * 0.2, h * 0.27, w * 0.6, h * 0.56], { color: '#ffffff', vertical: true });
  fillBox(pen, 'rgba(255,255,255,.85)', w * 0.14, h * 0.87, w * 0.72, h * 0.008);
  write(pen, '商店会', [w * 0.18, h * 0.89, w * 0.64, h * 0.075], { color: '#ffffff', weight: 700 });
};
const streetName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1a4a9c', 0, 0, w, h);
  [pen.strokeStyle, pen.lineWidth] = ['#ffffff', h * 0.05];
  pen.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  write(pen, '駅前通り', [w * 0.08, h * 0.13, w * 0.84, h * 0.5], { color: '#ffffff' });
  write(pen, 'Ekimae-dori St.', [w * 0.12, h * 0.64, w * 0.76, h * 0.24], { color: '#ffffff', weight: 600 });
};

/** 一片扁的 LED 燈頭，長的那一邊順著燈臂；z 是中間。 */
function lampHead({ parts, options, low }: Build, y: number, z: number, half: number): void {
  const box = solid(low ? 'low' : 'high');
  parts.trim.push(box(-0.46, 0.46, y, y + 0.27, z - half, z + half, 0.09, DARK));
  const lens = only(block(-0.35, 0.35, y - 0.07, y - 0.005, z - half + 0.22, z + half - 0.16, 0xffffff), 'down', 'front', 'back', 'left', 'right');
  parts.inside.push(glowing(lens, options.lampsLit ? [5.4, 5, 4.2] : [0.62, 0.62, 0.58]));
}

/** 一支路燈：馬路在 +Z。near 的才有底座的細節、防貼紙的粗面、旗子與路名牌。 */
function streetLamp(build: Build, near: boolean): void {
  const { parts, faces, low } = build;
  const plain = low || !near;
  const [sides, steps, ground] = [plain ? 6 : 10, plain ? 1 : 5, CURB_HEIGHT_FT];
  const pole = plain
    ? turned([[0.32, 0], [0.3, 3], [0.16, 25.4], [0.001, 25.5]], 0, ground, 0, DARK, sides)
    : turned([[0.42, 0.1], [0.32, 0.13], [0.32, 3], [0.26, 3.2], [0.16, 25.4], [0.001, 25.6]], 0, ground, 0, DARK, sides);
  parts.trim.push(pole);
  const reach = (points: readonly Point[], from: number, to: number): BufferGeometry => tapered(bent(points, 2.4, steps), from, to, DARK, plain ? 4 : 6, 'open');
  parts.trim.push(
    reach([[0, 24, 0.05], [0, 27.05, 0.7], [0, 27.05, ROAD_HEAD.out - 1.1]], 0.13, 0.085),
    reach([[0, 20.6, -0.05], [0, 22.75, -0.3], [0, 22.75, WALK_HEAD.out + 0.9]], 0.1, 0.07),
  );
  lampHead(build, ROAD_HEAD.y, ROAD_HEAD.out, 1.32);
  lampHead(build, WALK_HEAD.y, WALK_HEAD.out, 1.1);
  if (!near) {
    return;
  }

  // 旗子掛在朝馬路的那一邊，與街道垂直：開過來的兩個方向都讀得到。
  const [low0, high0, wide] = [12.6, 17.2, 1.7];
  const middle: Point = [0, (low0 + high0) / 2, 0.42 + wide / 2];
  for (const y of [low0 - 0.02, high0 + 0.02]) {
    parts.trim.push(only(bar([0, y, 0], [0, y, 0.5 + wide], 0.07, 0x9ba1a1), 'left', 'right', 'up', 'down', 'front'));
  }
  const [flag, name] = [[wide, high0 - low0], [3.1, 0.86]] as const;
  for (const side of [-1, 1]) {
    faces.push(
      { size: flag, shape: flat(flag, [side * 0.012, middle[1], middle[2]], side > 0 ? 90 : 270), paint: streetFlag, px: 50 },
      { size: name, shape: flat(name, [side * 0.06, 10.6, -1.96], side > 0 ? 90 : 270), paint: streetName, px: 56, glow: 0.35 },
    );
  }
  parts.trim.push(only(block(-0.045, 0.045, 10.14, 11.06, -3.54, -0.1, 0x8f9596), ...AROUND, 'down'));
  if (low) {
    return;
  }
  // 桿子下段包著一圈防貼紙的粗膠皮；底座有檢修的小門。
  parts.matte.push(turned([[0.25, 0], [0.285, 0.02], [0.275, 3.5], [0.22, 3.53]], 0, 3.85, 0, 0x1e2123, sides));
  parts.trim.push(only(block(-0.13, 0.13, 1.1, 2.3, 0.29, 0.335, shade(DARK, 1.25)), 'front', 'left', 'right', 'up', 'down'));
  parts.steel.push(only(block(-0.03, 0.03, 1.66, 1.74, 0.335, 0.35, 0xb0b4b5), 'front'));
}

// ── 人行道邊的變電箱 ─────────────────────────────────────────────────────

const danger: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f4d21e', 0, 0, w, h);
  write(pen, '危険', [w * 0.08, h * 0.06, w * 0.84, h * 0.5], { color: '#17171a' });
  write(pen, 'さわるな', [w * 0.08, h * 0.6, w * 0.84, h * 0.32], { color: '#c8201a' });
};
/** 電線埋到地下以後留在路邊的箱子：朝人行道的那一面有兩扇門與散熱的百葉。 */
function cabinet(build: Build): void {
  const { parts, faces, options, low } = build;
  const box = solid(options.detail);
  const [half, deep, ground, top] = [1.8, 1.45, CURB_HEIGHT_FT, 5.1];
  const paint = 0x8b8d7e;
  parts.stone.push(only(block(-half - 0.12, half + 0.12, ground - 0.1, ground + 0.3, -deep - 0.12, 0.12, 0x8f8b81), ...AROUND));
  const lid = block(-half - 0.07, half + 0.07, top, top + 0.1, -deep - 0.07, 0.07, shade(paint, 0.88));
  parts.trim.push(box(-half, half, ground + 0.3, top, -deep, 0, 0.06, paint), only(lid, ...AROUND, 'down'));
  parts.matte.push(panel(-0.02, 0.02, ground + 0.42, top - 0.1, 0.012, 0x2f302a));
  if (!low) {
    for (const x of [-0.9, 0.9]) {
      louver(parts, x, 3.3, 0, 1.2, 0.5, paint, options.detail);
      parts.steel.push(only(block(x * 0.24 - 0.05, x * 0.24 + 0.05, 2.7, 3.1, 0, 0.09, 0x8f9496), 'front', 'left', 'right', 'up'));
    }
  }
  faces.push({ size: [0.8, 0.62], shape: flat([0.8, 0.62], [0.95, 4.2, 0.02]), paint: danger, px: 60 });
}

export function createNeonStreetside(options: BuildingOptions): Group {
  const build = createBuild(options);
  RAILS.forEach(({ x, facing, spans }, side) => {
    placed(build, facing, [x, 0, 0], (run) => {
      // 朝東的那一側，自己的 x 往北。
      const along = facing === 90 ? -1 : 1;
      spans.forEach(([from, to], index) => {
        const [near, far] = [Math.min(to, FAR_Z), to];
        // 對面那一側隔著整條馬路，柱子的邊少一點。
        rail(run, Math.min(along * from, along * near), Math.max(along * from, along * near), 11 + side * 7 + index, side === 0 ? 8 : 5);
        if (far > near) {
          rail({ ...run, low: true }, Math.min(along * near, along * far), Math.max(along * near, along * far), 40 + side, 4);
        }
      });
      for (const z of side === 0 ? [-30, 52] : [-14, 44]) {
        railPlate(run, along * z);
      }
    });
  });
  for (const { x, z, facing } of LAMPS) {
    placed(build, facing, [x, 0, z], (lamp) => {
      streetLamp(lamp, z < FAR_Z);
    });
  }
  // 只放在對面：停車場這一側的車會開到護欄旁邊，箱子會擋住鏡頭。
  for (const z of [-28, 56]) {
    placed(build, 90, [79.6, 0, z], cabinet);
  }
  if (!build.low) {
    // 靠著護欄停的兩台；隔著管子看，用低畫質的就夠。
    bicycle(build.parts, [27.3, CURB_HEIGHT_FT, 63.6], 184, 0x5d8f86, 'low');
    bicycle(build.parts, [27.2, CURB_HEIGHT_FT, 68.9], 178, 0x8a2b2e, 'low');
  }
  const group = assembleBuilding('neonStreetside', build.parts, { ...options, blocks: [] });
  group.add(...createSigns('neonStreetside', build.faces, options));
  return group;
}
