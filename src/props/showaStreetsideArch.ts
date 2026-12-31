// 5-3 掛在街上面的：拱門「ゆうひ銀座」、牆上的鈴蘭燈與它的旗子、橫過街的三角旗。單位是英尺，y = 0 是柏油。
import {
  CatmullRomCurve3, CircleGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshNormalMaterial, NoBlending, PlaneGeometry, SphereGeometry, Vector3,
  type BufferGeometry, type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { createInteriorMaterial, glowing, type Rgb } from './interiorKit';
import type { SignFace } from './japanSigns';
import { tinted } from './lotProps';
import { occluderBox, registerOccluders } from './occluders';
import { block, lerp, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { ARCH_LETTERS, halfSun, lampFlag, streetName, sunRay } from './showaStreetsideSigns';
import { TRIM_FINISH, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const [IRON, GOLD, WHITE] = [0x33604f, 0xc99a3e, 0xe2d8bd] as const;
/** 牆線離街心多遠。 */
const WALL = 10.2;

// ── 拱門 ─────────────────────────────────────────────────────────────────

/** 拱門在哪裡、兩根柱子離街心多遠。 */
export const ARCH = { x: -62, half: 9.78 } as const;
const bow = (x: number): number => 1 - (x / ARCH.half) ** 2;
/** 桁架的上弦與下弦：中間高起來。 */
const upper = (x: number): number => 17.7 + 1.5 * bow(x);
const lower = (x: number): number => 14.1 + 0.5 * bow(x);
/** 桁架前後兩片各離中間多遠；圓燈箱的半徑、間隔。 */
const [DEEP, DISC, PITCH] = [0.42, 1.64, 3.55] as const;

/** 拱門；自己的座標朝 +Z（x 往看的人的右手邊），最後轉成朝東、搬到 ARCH.x。 */
export function arch({ metal, inside }: Parts, faces: SignFace[], { detail, lampsLit }: BuildingOptions): BuildingBlock[] {
  const low = detail === 'low';
  const { x: at, half } = ARCH;
  const east = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI / 2).translate(at, 0, 0);
  const iron: BufferGeometry[] = [];
  const plates: SignFace[] = [];
  const along = (count: number, height: (x: number) => number, z: number): Point[] =>
    Array.from({ length: count + 1 }, (_, index) => -half + (2 * half * index) / count).map((x) => [x, height(x), z] as const);

  for (const x of [-half, half]) {
    iron.push(
      turned(
        low ? [[0.36, 0], [0.33, 1.2], [0.29, 19.5]] : [
          [0.36, 0], [0.36, 1.1], [0.31, 1.24], [0.29, 13.5], [0.35, 13.6], [0.35, 14.2], [0.29, 14.3], [0.28, 17.3], [0.34, 17.4], [0.34, 18], [0.27, 18.1], [0.26, 19.6],
        ],
        x, 0, 0, IRON, low ? 7 : 14,
      ),
      tinted(new SphereGeometry(0.33, low ? 6 : 12, low ? 3 : 7).translate(x, 19.85, 0), GOLD),
      ...(low ? [] : [3.3, 5.4].map((y) => turned([[0.318, y], [0.318, y + 0.42]], x, 0, 0, WHITE, 14))),
    );
    // 柱子上直的牌子，兩面。
    iron.push(block(x - 0.46, x + 0.46, 7.4, 11.7, -0.34, 0.34, 0x2c4a44));
    for (const turn of [0, Math.PI]) {
      plates.push({ size: [0.86, 4.2], shape: new PlaneGeometry(0.86, 4.2).translate(0, 9.55, 0.37).rotateY(turn).translate(x, 0, 0), paint: streetName, glow: 0.8, px: 56 });
    }
  }
  // 上下弦各兩根，中間斜著撐的是細的。
  const bays = low ? 8 : 14;
  for (const z of [-DEEP, DEEP]) {
    iron.push(...[upper, lower].map((height) => pipe(along(low ? 6 : 14, height, z), 0.085, IRON, low ? 4 : 6, 'open')));
    const [top, foot] = [along(bays, upper, z), along(bays, lower, z)];
    top.slice(1).forEach((next, bay) => {
      const [from, to] = bay % 2 === 0 ? [foot[bay], next] : [top[bay], foot[bay + 1]];
      if (from !== undefined && to !== undefined) {
        iron.push(pipe([from, to], 0.045, shade(IRON, 0.9), low ? 3 : 5, 'open'));
      }
    });
  }
  if (!low) {
    for (const [x, y] of [upper, lower].flatMap((height) => along(bays, height, 0))) {
      iron.push(pipe([[x, y, -DEEP], [x, y, DEEP]], 0.04, IRON, 4, 'open'));
    }
  }

  // 五個圓燈箱：白鐵的圈，兩面都是壓克力的字；背面的字順序反過來，從西邊看才讀得通。
  const sides = low ? 14 : 26;
  ARCH_LETTERS.forEach((paint, index) => {
    const x = (index - 2) * PITCH;
    const y = (upper(x) + lower(x)) / 2;
    iron.push(turned([[DISC - 0.16, -0.62], [DISC, -0.58], [DISC, 0.58], [DISC - 0.16, 0.62]], 0, 0, 0, WHITE, sides).rotateX(Math.PI / 2).translate(x, y, 0));
    // 裡面隔一片板子：夕陽從後面照過來，地上的影子才是實心的圓。
    iron.push(...[0, Math.PI].map((turn) => tinted(new CircleGeometry(1.5, low ? 8 : 14).rotateY(turn).translate(x, y, 0), 0x3a2c20)));
    for (const side of [1, -1]) {
      plates.push(
        { size: [3.02, 3.02], shape: new CircleGeometry(1.51, sides).translate(0, 0, 0.6).rotateY(side > 0 ? 0 : Math.PI).translate(side * x, y, 0), paint, glow: 1.3, px: 60 },
      );
    }
  });

  // 頂上的半個太陽，七道光芒。
  const [middle, radius] = [upper(0) + 0.12, 1.3];
  iron.push(tinted(new CylinderGeometry(radius + 0.06, radius + 0.06, 0.3, low ? 8 : 18, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, middle, 0), 0x8f3a24));
  for (const turn of [0, Math.PI]) {
    plates.push(
      { size: [2 * radius, 2 * radius], shape: new CircleGeometry(radius, low ? 8 : 18, 0, Math.PI).translate(0, middle, 0.17).rotateY(turn), paint: halfSun, glow: 1.25, px: 40 },
    );
    for (let ray = 0; ray < 7; ray += 1) {
      const angle = Math.PI * ((ray + 0.5) / 7 - 0.5);
      plates.push(
        {
          size: [0.3, 0.76],
          shape: new PlaneGeometry(0.3, 0.76).translate(0, radius + 0.62, 0.11).rotateZ(angle).translate(0, middle, 0).rotateY(turn), paint: sunRay,
          glow: 1.2, px: 24,
        },
      );
      if (turn === 0) {
        iron.push(only(block(-0.17, 0.17, radius, radius + 1.03, -0.09, 0.09, 0x7d4a26), 'left', 'right', 'front', 'back', 'up').rotateZ(angle).translate(0, middle, 0));
      }
    }
  }

  // 沿著上下弦的一排燈泡，有兩顆不亮了。
  const bulbs = low ? 9 : 18;
  for (const [row, height] of [(x: number) => upper(x) + 0.26, (x: number) => lower(x) - 0.26].entries()) {
    along(bulbs, height, 0).slice(1, -1).forEach(([x, y, z], index) => {
      if (row === 0 && Math.abs(x) < radius + 0.4) {
        return;
      }
      const light: Rgb = (index * 7 + row * 5) % 19 === 3 ? [0.3, 0.25, 0.2] : index % 2 === 0 ? [2, 1.5, 0.86] : [1.85, 1.1, 0.42];
      inside.push(glowing(new SphereGeometry(0.15, low ? 4 : 6, low ? 3 : 4).translate(x, y, z), lampsLit ? light : [0.7, 0.62, 0.5]));
    });
  }

  metal.push(...iron.map(east));
  inside.splice(0, inside.length, ...inside.map(east));
  faces.push(...plates.map((face) => ({ ...face, shape: east(face.shape) })));
  return [
    { x0: at - 0.7, x1: at + 0.7, front: half + 0.4, back: -half - 0.4, base: 13.8, top: 21.4 },
    ...[-half, half].map((z) => ({ x0: at - 0.4, x1: at + 0.4, front: z + 0.4, back: z - 0.4, top: 13.8 })),
  ];
}

/** 拱門的光：燈泡照著底下的路，圓燈箱照著東西兩邊的街。 */
export const ARCH_LIGHTS: readonly LightPanel[] = [
  { at: [ARCH.x, 13.7, 0], facing: 'down', size: [1.4, 17], color: 0xffc070, strength: 1.5 },
  ...[90, 270].map((facing): LightPanel => ({ at: [ARCH.x + (facing === 90 ? 0.9 : -0.9), 16.6, 0], facing, size: [17, 3], color: 0xffc890, strength: 0.55 })),
];

// ── 鈴蘭燈 ───────────────────────────────────────────────────────────────

/** 掛在哪裡：x、哪一邊的牆（1 = 南）；避開北側樓上的窗，高度讓旗子不蓋住店的招牌。 */
const LAMPS: readonly (readonly [x: number, side: 1 | -1])[] = [
  [46, 1], [36.3, -1], [14, 1], [-16, 1], [-27.7, -1], [-46, 1], [73.7, -1], [92, 1], [-79, -1], [-104, 1], [-126, -1],
];
/** 三顆乳白的玻璃燈，牆在 z = 0、往街上是 +Z。 */
const GLOBES: readonly Point[] = [[0, 14.9, 3], [-0.96, 15.4, 2.15], [0.96, 15.4, 2.15]];
/** 燈下面的旗子：寬、高、中心離牆多遠、多高。 */
const FLAG = { size: [1.5, 3.4], out: 1.76, y: 12.8 } as const;

export const LAMP_LIGHTS: readonly LightPanel[] = LAMPS.filter(([x]) => x > -120).map(
  ([x, side]) => ({ at: [x, 14.9, side * (WALL - 2.4)], facing: 'all', size: [2, 1.6], color: 0xffdca6, strength: 0.85 }),
);

/** 旗子兩面都印，中間隔一點；下襬被風吹得微微彎。 */
export function lampFlags(low: boolean): SignFace[] {
  return [1, -1].map((side): SignFace => {
    const cloth = new PlaneGeometry(...FLAG.size, low ? 1 : 2, low ? 2 : 4);
    const at = cloth.getAttribute('position');
    for (let index = 0; index < at.count; index += 1) {
      const [across, down] = [side * (at.getX(index) / FLAG.size[0]), 0.5 - at.getY(index) / FLAG.size[1]];
      at.setZ(index, 0.02 + side * 0.13 * Math.sin(down * Math.PI) * Math.sin(across * 4 + 1.2));
    }
    cloth.computeVertexNormals();
    return { size: FLAG.size, shape: cloth.rotateY(side * (Math.PI / 2)).translate(0, FLAG.y, FLAG.out), paint: lampFlag, cloth: true, px: 80 };
  });
}

/** 鑄鐵的彎臂：牆上一塊底板、像天鵝脖子的主臂、往兩邊分的小臂、底下的斜撐與漩渦；每顆燈上面一頂小帽子。 */
function bracket(low: boolean): BufferGeometry[] {
  const rodOf = (radius: number, steps: number, points: readonly Point[]): BufferGeometry =>
    pipe(
      low ? points : new CatmullRomCurve3(points.map((point) => new Vector3(...point))).getPoints(steps).map((point): Point => point.toArray()), radius, IRON, low ? 3 : 5, 'open',
    );
  const [top, foot] = [FLAG.y + FLAG.size[1] / 2 + 0.03, FLAG.y - FLAG.size[1] / 2 - 0.03];
  // 漩渦從底板繞過去碰到斜撐，再往裡面捲。
  const curl = Array.from({ length: 18 }, (_, index): Point => {
    const [angle, radius] = [Math.PI - index * 0.565, 0.52 * Math.min(1, 1.36 - 0.065 * index)];
    return [0, 16.12 + Math.sin(angle) * radius, 0.62 + Math.cos(angle) * radius];
  });
  return [
    only(block(-0.19, 0.19, 14.1, 17.3, 0, 0.1, IRON), 'front', 'left', 'right', 'up', 'down'),
    rodOf(0.062, 10, [[0, 16.5, 0.1], [0, 17.12, 0.9], [0, 17.24, 2], [0, 16.76, 2.88], [0, 15.5, 3]]),
    rodOf(0.045, 6, [[0, 14.4, 0.1], [0, 14.82, 0.85], [0, 16.12, 1.16], [0, 17.2, 1.4]]),
    ...[-1, 1].map((side) => rodOf(0.045, 6, [[0, 17.24, 1.75], [side * 0.55, 17.2, 2.08], [side * 0.92, 16.8, 2.15], [side * 0.96, 16, 2.15]])),
    ...(low ? [] : [pipe(curl, 0.035, IRON, 3, 'open')]),
    ...GLOBES.map(([x, y, z]) => turned(low ? [[0.36, 0.34], [0.05, 0.66]] : [[0.4, 0.33], [0.33, 0.47], [0.13, 0.55], [0.05, 0.74]], x, y, z, IRON, low ? 5 : 9)),
    ...[top, foot].map((y) => pipe([[0, y, 0.1], [0, y, FLAG.out + FLAG.size[0] / 2 + 0.08]], 0.028, IRON, low ? 3 : 4, 'open')),
  ];
}

/** 一顆乳白的玻璃燈，中心在原點，從底下畫到帽子的邊：下半邊最亮，靠帽子的地方暗而偏橘；沒點亮時反過來，上面映著天。 */
function globe(low: boolean, lampsLit: boolean): BufferGeometry {
  const rows = low ? 3 : 6;
  const outline = Array.from({ length: rows + 1 }, (_, row) => (row / rows) * 2.34 - Math.PI / 2).map(
    (angle) => [Math.max(0.01, 0.5 * Math.cos(angle)), 0.5 * Math.sin(angle)] as const,
  );
  const [foot, neck]: [Rgb, Rgb] = lampsLit ? [[1.3, 1.06, 0.72], [0.8, 0.55, 0.32]] : [[0.5, 0.48, 0.44], [0.78, 0.76, 0.72]];
  return tinge(glowing(turned(outline, 0, 0, 0, 0xffffff, low ? 8 : 14), [1, 1, 1]), (_x, y): Rgb => {
    const up = Math.min(1, Math.max(0, (y + 0.3) / 0.65));
    return [lerp(foot[0], neck[0], up), lerp(foot[1], neck[1], up), lerp(foot[2], neck[2], up)];
  });
}

/**
 * 十一盞鈴蘭燈：一盞一個實例，擋在鏡頭與車之間的那一盞自己淡掉。
 * @param flag createSigns 做好的旗子（lampFlags 的兩面）：換成一盞一面
 * @param bulbs 電線桿上街燈的燈泡，跟燈合用一個網格
 */
export function suzuranLamps(name: string, flag: Mesh, bulbs: readonly Point[], { detail, lampsLit }: BuildingOptions): Group {
  const low = detail === 'low';
  // low 不畫最遠的一盞。
  const lamps = low ? LAMPS.slice(0, -1) : LAMPS;
  const scale = ftToM(1);
  const group = new Group();
  const stand = ([x, side]: (typeof LAMPS)[number]): Matrix4 => new Matrix4().makeRotationY(side > 0 ? Math.PI : 0).setPosition(ftToM(x), 0, ftToM(side * WALL));
  const spread = (mesh: InstancedMesh, kind: string, at: readonly Matrix4[]): InstancedMesh => {
    mesh.name = `${name}:${kind}`;
    at.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    group.add(mesh);
    return mesh;
  };
  const irons = spread(
    new InstancedMesh(mergeGeometries(bracket(low)).scale(scale, scale, scale), createScenerySurface('plastic', TRIM_FINISH), lamps.length), 'lampArms', lamps.map(stand),
  );
  const flags = spread(new InstancedMesh(flag.geometry, flag.material, lamps.length), 'cloth', lamps.map(stand));
  Object.assign(flags.userData, flag.userData);
  for (const mesh of [irons, flags]) {
    [mesh.castShadow, mesh.receiveShadow] = [true, true];
  }
  const hung = lamps.flatMap((lamp) => GLOBES.map(([x, y, z]) => stand(lamp).multiply(new Matrix4().makeTranslation(ftToM(x), ftToM(y), ftToM(z)))));
  const small = bulbs.map(([x, y, z]) => new Matrix4().makeScale(0.36, 0.44, 0.36).setPosition(ftToM(x), ftToM(y), ftToM(z)));
  const globes = spread(
    new InstancedMesh(globe(low, lampsLit).scale(scale, scale, scale), createInteriorMaterial(detail), hung.length + small.length), 'inside', [...hung, ...small],
  );
  // 自己發光的不吃環境光遮蔽（與 storefrontKit.ts 的 inside 一樣）。
  globes.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  registerOccluders(group, lamps.map(([x, side], index) => ({
    boxes: [occluderBox({ x: ftToM(x), y: ftToM(14.2), z: ftToM(side * (WALL - 1.8)) }, { x: ftToM(2.6), y: ftToM(6.2), z: ftToM(3.4) })],
    parts: [{ mesh: irons, index }, { mesh: flags, index }, ...GLOBES.map((_, globeIndex) => ({ mesh: globes, index: index * GLOBES.length + globeIndex }))],
    passable: true,
  })));
  return group;
}

// ── 三角旗 ───────────────────────────────────────────────────────────────

const ROPES = [-105, -46, -20, 12, 38, 64, 100] as const;
const ROPE = { y: 21, sag: 1.5, along: 5 } as const;
const COLORS = [0xc23c2a, 0xdcae36, 0x2f7146, 0x2f639f, 0xe0d8c4] as const;

/** 七條橫過街的繩子，每條十六面三角旗；兩頭綁在屋簷上的短桿子。 */
export function pennants({ matte }: Parts, detail: VehicleDetail): BuildingBlock[] {
  const low = detail === 'low';
  const rng = createRng(0x5e17);
  const flags: Vector3[][] = [];
  const colors: number[] = [];
  const blocks = ROPES.map((x, rope): BuildingBlock => {
    const on = (t: number): Vector3 => new Vector3(x + ROPE.along * t, ROPE.y - 4 * ROPE.sag * t * (1 - t), (2 * t - 1) * 10.1);
    matte.push(
      pipe(Array.from({ length: low ? 4 : 11 }, (_, index) => on(index / (low ? 3 : 10)).toArray()), 0.03, 0x8d7c5e, 3, 'open'),
      ...[0, 1].map((t) => turned([[0.055, 18.7], [0.045, 21.25]], on(t).x, 0, on(t).z, 0x6d5f4d, low ? 3 : 6)),
    );
    for (let index = 0; index < 16; index += 1) {
      const middle = (index + 0.5) / 16;
      const [from, to] = [on(middle - 0.0205), on(middle + 0.0205)];
      // 風從西邊來：旗尖往東飄，每一面飄得不一樣。
      const tip = on(middle).add(new Vector3(0.12 + 0.34 * rng(), -1.02 + 0.08 * rng(), 0.16 * (rng() - 0.5)));
      flags.push([from, to, tip], [from, tip, to]);
      const color = shade(COLORS[(index + rope * 2) % COLORS.length] ?? WHITE, 0.88 + 0.18 * rng());
      colors.push(color, color);
    }
    return { x0: x, x1: x + ROPE.along, front: 10.1, back: -10.1, base: 18.4, top: 21 };
  });
  matte.push(polygons(flags, colors));
  return blocks;
}

/** 電線桿上的街燈照下來的光；燈泡在 at。 */
export const lampLight = ([x, y, z]: Point): LightPanel => ({ at: [x, y - 0.2, z], facing: 'down', size: [1.2, 1.2] satisfies Spot, color: 0xffc37c, strength: 2.4 });
