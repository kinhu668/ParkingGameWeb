// 敞篷雙座跑車的外部小零件：側燈、門把、鎖孔、噴水嘴、雨刷、天線、排氣管、車牌、後視鏡。
import { Group, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import { DEFAULT_SEED } from '../../core/gameConfig';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import { plateText } from '../carFittings';
import type { PlayerCar } from '../playerCars';
import { Buckets, type Point } from './bucket';
import type { HeroPart } from './finish';
import { shadowMesh } from './assemble';
import { numberPlate, wiper } from './fittings';
import { COARSE_GRAIN, FINE_GRAIN, Skin, type FlatKnot } from './panels';
import { blob, boxField, cap, circle, pathOf, pod, slab, stud, sweep } from './parts';
import { TAIL_WALL } from './softtopPanels';
import { loft, oval } from './softtopParts';
import { windscreenZ } from './softtopShape';
import { REAR_VIEW, SIDE_VIEW, softMax, TOP_VIEW, type Field } from './surface';

/** 右半邊（左邊鏡射）。 */
export function buildSofttopTrim(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  // 前輪後面的側燈。
  const marker = skin.rect(SIDE_VIEW, [-0.842, -0.763], [0.611, 0.649], 0.012);
  skin.plate(body.of('indicator'), SIDE_VIEW, marker, 0.003);

  // 門把和車身齊平，看得到的是外圈的縫、下面伸手指的槽、後面的鑰匙孔。
  const [handleFront, handleRear] = [skin.spot(SIDE_VIEW, 0.434, 0.741), skin.spot(SIDE_VIEW, 0.635, 0.762)];
  const handle = skin.loop(
    [
      skin.trace(SIDE_VIEW, [handleFront, [0.447, 0.725], [0.475, 0.7205], [0.59, 0.722], [0.622, 0.734], handleRear]),
      skin.trace(SIDE_VIEW, [handleRear, [0.626, 0.786], [0.597, 0.8], [0.55, 0.805], [0.5, 0.798], [0.459, 0.776], handleFront]),
    ],
    0,
  );
  skin.border(body.of('dark'), handle, [
    [0.0012, -0.0006, 0],
    [-0.0012, -0.0006, 0],
  ]);
  if (fine) {
    stud(body.of('chrome'), skin.spot(SIDE_VIEW, 0.605, 0.751), 0.008, 0.001, 12);
    const nozzle = skin.spot(TOP_VIEW, 0.253, -0.8);
    const at: Point = [nozzle.x, nozzle.y + 0.002, nozzle.z];
    blob(body.of('trim'), boxField(at, [0.007, 0.005, 0.009], 0.004), at, [0.007, 0.005, 0.009], 2);
  }
}

/** 左右不對稱、或只有一個的零件。 */
export function buildSofttopSingles(car: PlayerCar, skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  const onGlass = (x: number, y: number): Point => [x, y, windscreenZ(x, y)];
  // 雨刷停在玻璃下緣，兩支同一個方向。
  const up: Point = [0, 0.86, -0.51];
  wiper(trim, [[-0.46, 0.87, -0.5], [-0.38, 0.875, -0.535], onGlass(-0.19, 0.886)], [onGlass(-0.42, 0.887), onGlass(0.04, 0.9)], up, fine);
  wiper(trim, [[0.2, 0.882, -0.6], [0.28, 0.885, -0.575], onGlass(0.44, 0.898)], [onGlass(0.27, 0.903), onGlass(0.59, 0.885)], up, fine);
  if (fine) {
    stud(body.of('chrome'), skin.spot(TAIL_WALL, 0.226, 0.7475), 0.009, 0.003, 14);
  }
  // 天線：右後方一支短的。
  const foot = skin.spot(TOP_VIEW, 0.65, 1.453);
  const mast: Point[] = [
    [foot.x, foot.y - 0.005, foot.z],
    [foot.x - 0.012, foot.y + 0.1, foot.z + 0.075],
    [foot.x - 0.024, foot.y + 0.2, foot.z + 0.15],
  ];
  const rings = [0.006, 0.004, 0.003].map((radius) => circle(radius, fine ? 8 : 4));
  sweep(trim, pathOf(mast, [1, 0, 0]), (i) => rings[i]!, true);

  const text = plateText(DEFAULT_SEED);
  numberPlate(body, text, [0, 0.422, -car.lengthM / 2 + 0.0012], -1, 0);
  // 牌子後面一圈薄框，上半段再墊一塊伸進保險桿裡的座：車牌是鎖在車上的，不是浮在前面。
  for (const [halfM, lowM, highM, deepM] of [
    [0.1695, 0.336, 0.508, 0.008],
    [0.15, 0.44, 0.5, 0.0345],
  ] as const) {
    const block = slab(deepM, highM - lowM, 0.003, fine ? 1 : 0);
    const z = deepM / 2 - 2.0663;
    sweep(trim, pathOf([[-halfM, lowM, z], [halfM, lowM, z]], [0, 1, 0]), () => block, true);
  }
  numberPlate(body, text, [0, 0.466, 2.0187], 1, -0.15);
}

/** 排氣管左右各一支：略扁的橢圓，亮的只有口上捲起來的一圈，管身和裡面是黑的。 */
export function buildSofttopExhaust(body: Buckets<HeroPart>, fine: boolean): void {
  const [x, y, startZ, endZ] = [0.449, 0.245, 1.85, 1.985];
  const count = fine ? 24 : 8;
  const ring = ([inM, backM]: FlatKnot): Point[] =>
    oval(0.063 - inM, 0.046 - inM, count).map(({ a, b }) => [x + a, y + b, endZ - backM]);
  const lip: FlatKnot[] = fine
    ? [[0, 0.014], [0, 0.005], [0.0012, 0.0014], [0.004, 0], [0.0068, 0.0014], [0.008, 0.005], [0.008, 0.014]]
    : [[0, 0.014], [0.004, 0], [0.008, 0.014]];
  const rolled = lip.map(ring);
  loft(body.of('chrome'), rolled);
  loft(body.of('gloss'), [ring([0.001, endZ - startZ]), ring([0.001, 0.014])]);
  const deep = ring([0.008, 0.1]);
  loft(body.of('dark'), [rolled.at(-1)!, deep]);
  cap(
    body.of('dark'),
    { at: [0, 0, endZ - 0.1], a: [1, 0, 0], b: [0, 1, 0] },
    deep.map(([a, b]) => ({ a, b, na: 0, nb: 0 })),
    true,
  );
  const pipe = oval(0.043, 0.0335, fine ? 16 : 6);
  sweep(body.of('dark'), pathOf([[x, y + 0.012, 1.55], [x, y, startZ + 0.01]], [0, 1, 0]), () => pipe);
}

/** 後視鏡（三張照片交會量的）：稜線的高度、鏡面的位置、殼的寬、稜線上下各多高、往車頭多長；鏡面比殼小一圈。 */
const MIRROR = { yM: 0.902, zM: -0.03, widthM: 0.155, upM: 0.09, lowM: 0.036, foreM: 0.188, pane: 0.87 } as const;

/** 後視鏡：稜線上面是圓頂，由靠車身的上角往外側和車頭彎下去；下面往外側的尖收掉。粗短的腳立在門的前角。 */
export function createSofttopMirrors(car: PlayerCar, shell: Material, fine: boolean): Group[] {
  const { yM, zM, widthM, upM, lowM, foreM, pane } = MIRROR;
  const inM = 0.45 * widthM;
  const outM = widthM - inM;
  // 外側的尖就是尺寸表的全寬；尖端磨圓少掉 1 公釐多，補回來。
  const middleXM = car.widthM / 2 - outM + 0.0012;
  const field: Field = (x, y, z) => {
    const across = Math.max(x + inM, 0) / widthM;
    const fore = Math.max(-z, 0) / foreM;
    const up = Math.max(y, 0) / upM;
    const face = (across ** 2.5 + up ** 2.5) ** 0.4;
    const low = Math.max(-y, 0) / lowM;
    const round = (face ** 1.6 + fore ** 1.6) ** 0.625 + (0.06 + (0.42 * across) / Math.max(across + fore, 0.01)) * low;
    const dome = softMax((round - 1) * 0.09, -y - lowM, 0.012);
    return softMax(softMax(dome, -x - inM, 0.03), z, 0.01);
  };
  // 圖表只看右半邊（x > 0）：鏡面照車上的位置切，擺的時候再移回鏡子自己的原點。
  const back = new Skin((_x, _y, z) => z, fine ? FINE_GRAIN : COARSE_GRAIN);
  const inset = ([x, y]: FlatKnot): FlatKnot => [middleXM + pane * (x * widthM - inM), pane * y];
  const dome = Array.from({ length: 9 }, (_, i): FlatKnot => {
    const angle = (Math.PI * i) / 16;
    return [Math.cos(angle) ** 0.8, upM * Math.sin(angle) ** 0.8];
  });
  const upper = back.trace(REAR_VIEW, dome.map(inset));
  const inner = back.trace(REAR_VIEW, [upper.at(-1)!, inset([0, -lowM])]);
  const lower = back.trace(REAR_VIEW, [inner.at(-1)!, inset([0.5, -lowM]), upper[0]!]);
  const opening = back.loop([upper, inner, lower], [0.004, 0.014, 0.01]);
  // 腳：一圈一圈的圓角方形往上疊，下面有一半埋在門裡，上面伸進殼裡；兩頭都收圓，駕駛從上面看得到。[高度, 大小]
  const footXM = 0.79 - middleXM;
  const topXM = outM - 0.14;
  const rings = ([[0.781, 0.4], [0.784, 0.68], [0.79, 0.87], [0.8, 0.97], [0.815, 1], [0.845, 0.95], [0.868, 0.88], [0.878, 0.78], [0.884, 0.6], [0.887, 0.35], [0.888, 0.02]] as const)
    .filter((_, i) => fine || i % 2 === 0)
    .map(([ringYM, size]) => {
      const rise = (ringYM - 0.781) / 0.109;
      const [cx, cz] = [footXM + (topXM - footXM) * rise, -0.212 + 0.05 * rise - zM];
      const count = fine ? 20 : 12;
      return Array.from({ length: count + 1 }, (_, i): Point => {
        // 接縫轉到靠車身那一側。
        const angle = Math.PI - (2 * Math.PI * i) / count;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const bulge = size / (Math.abs(cos) ** 3 + Math.abs(sin) ** 3) ** (1 / 3);
        return [cx + 0.041 * bulge * cos, ringYM - yM, cz + 0.044 * bulge * sin];
      });
    });
  const glass = new MeshStandardMaterial({
    color: VISUAL.mirrorGlassColor,
    roughness: VISUAL.minGlossRoughness,
    metalness: 1,
  });
  return [-1, 1].map((side) => {
    const parts = new Buckets<'shell' | 'glass'>();
    parts.moved(new Matrix4().makeScale(side, 1, 1), () => {
      const around = fine
        ? [0.7, 0.9, 1, 1.03, 1.12, 1.25, 1.4, 1.55, 1.7, 1.85, 2]
        : [0.7, 1, 1.1, 1.4, 1.7, 2];
      pod(parts.of('shell'), field, [0, 0, -0.35 * foreM], -0.004, fine ? 48 : 16, around);
      loft(parts.of('shell'), rings);
    });
    parts.moved(new Matrix4().makeScale(side, 1, 1).setPosition(-side * middleXM, 0, 0), () => {
      back.fill(parts.of('glass'), REAR_VIEW, opening, [], 0, -0.0008);
    });
    const built = parts.build();
    const mirror = new Group();
    mirror.name = 'doorMirror';
    mirror.position.set(side * middleXM, yM, zM);
    const frame = shadowMesh(built.get('shell')!, shell);
    frame.name = 'doorMirror:frame';
    const face = new Mesh(built.get('glass')!, glass);
    face.name = 'doorMirror:glass';
    mirror.add(frame, face);
    return mirror;
  });
}
