// 高頂廂型車改裝的露營車（停放用，只由關卡指定）：共用的車身，後門往前縮一截讓出梯子與備胎；
// 拉上窗簾的窗、復古的雙色腰帶、貼紙、外接水電的蓋子，還有一路開回來的泥巴。
import { BufferAttribute, Color, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { createCamperGear } from './camperGear';
import { steps } from './carFittings';
import type { CarModelParts } from './carModelParts';
import { FacetBuilder } from './facetBuilder';
import { assembleVan, createVanShell, type VanShell } from './vanBody';
import { fitFront } from './vanFront';
import { fitRear } from './vanRear';
import { HALF_LENGTH_M } from './vanShape';
import { cornerOn, createDecal, createPad, createSheet, disc, lifted, PLASTIC, roundedBox, sheetGeometry, tab, weave, type Bodywork, type Corner, type Outline } from './vanSheet';
import { fitSides } from './vanSides';

/** 後門的外面。 */
const REAR_Z = 2.7;
/** 大一號的胎，奶油色的鋼圈。 */
const WHEEL = { radiusM: 0.385, widthM: 0.245, rimRadiusM: 0.214, rimColor: 0xcbc3b0, holes: 8, holeM: 0.07, xM: 0.86 };
/** 腰帶的第二個暖色、窗簾、泥巴。 */
const MUSTARD = 0xcf9434;
const CURTAIN = 0x39424f;
const MUD = [0x6b573f, 0x7c684c, 0x8d7a5c] as const;

/** 曲面上的一塊長方形：u 的範圍、v 的範圍。 */
type Span = readonly [u0: number, u1: number, v0: number, v1: number];
const SIDE_WINDOW: Span = [-0.63, 0.4, 1.44, 2.08];
const BUNK_WINDOW: Span = [1.52, 2.42, 1.7, 2.1];

/** 深色的窗簾：一褶一褶垂下來，凸的亮、凹的暗；兩片在中間沒拉攏，縫是黑的。 */
function createCurtain({ place, detail }: Bodywork, [u0, u1, v0, v1]: Span): BufferGeometry {
  const high = detail === 'high';
  const folds = 2 * Math.round((u1 - u0) / (high ? 0.18 : 0.4)) + 1;
  // 褶子寬窄不一。
  const us = steps(u0, u1, 2 * folds).map((u, index) => u + (index % (2 * folds) === 0 ? 0 : 0.3 * ((u1 - u0) / (2 * folds)) * Math.sin(2.7 * index)));
  const sheet = createSheet(place, us, () => [v0, v1]);
  const cloth = new Color(CURTAIN);
  const colors = sheet.flatMap(({ u, v }) => {
    const index = us.indexOf(u);
    const shade = index === folds ? 0.12 : index % 2 === 0 ? 0.36 : 0.8 + 0.2 * Math.sin(1.9 * index);
    return cloth.clone().multiplyScalar(shade * (v === v1 ? 0.55 : 1)).toArray();
  });
  const geometry = sheetGeometry(lifted(sheet, high ? -0.014 : 0.006));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

/** 一扇拉上窗簾的窗：黑色的膠框斜著陷進去，裡面是窗簾。 */
function fitWindow(work: Bodywork, [u0, u1, v0, v1]: Span): void {
  const high = work.detail === 'high';
  const frameM = 0.03;
  // 窗簾比整扇窗大一圈、墊在膠框後面：斜斜地看過去，框的四周才不會有看穿的縫。
  const clothM = high ? -0.01 : frameM;
  work
    .press(roundedBox(u0, u1, v0, v1, high ? 0.07 : 0.055, high ? 3 : 1), frameM, -0.012, 'trim', null)
    .add('cargo', createCurtain(work, [u0 + clothM, u1 - clothM, v0 + clothM, v1 - clothM]));
  if (high) {
    // 鈑金上是一個洞：窗簾後面襯一片朝車裡的布，比洞大一圈，陽光才不會斜斜地穿過車身、漏在另一邊的影子裡。
    const lining = [v0 - 0.08, v1 + 0.08].map((v) => [u0 - 0.08, u1 + 0.08].map((u) => work.place(u, v, -0.03)));
    const { normal } = cornerOn(work.place, u0, v0);
    work.add(CURTAIN, new FacetBuilder().grid(lining, [-normal.x, -normal.y, -normal.z]).build());
  }
}

/** 腰帶：從頭燈往後走，過了滑門往上拐到車頂；s 是離中線多遠（往上、往前是正的）。 */
function stripe(s0: number, s1: number): Outline[] {
  const [fromZM, bendZM, yM, turnRad] = [-2.49, 0.66, 0.95, 1.05];
  const bend = (s: number): readonly [number, number] => [bendZM - s * Math.tan(turnRad / 2), yM + s];
  const top = (s: number): readonly [number, number] => [bend(s)[0] + 2.2 * Math.cos(turnRad), bend(s)[1] + 2.2 * Math.sin(turnRad)];
  return [
    [[fromZM, yM + s0], bend(s0), bend(s1), [fromZM, yM + s1]],
    [bend(s0), top(s0), top(s1), bend(s1)],
  ];
}

/** 輪子甩上來的泥點：越靠近 fromU 越密，越高越少越小；一點只是一個隨便轉、四角長短不一的四邊形。 */
function splash(work: Bodywork, fromU: number, toU: number, bottomV: number, rng: Rng): void {
  const high = work.detail === 'high';
  for (let index = 0; index < (high ? 60 : 6); index += 1) {
    const up = rng() ** 2;
    const [u, v, turn] = [fromU + (toU - fromU) * rng() ** 1.5, bottomV + 0.44 * up, 6 * rng()];
    const sizeM = (0.013 - 0.008 * up) * (0.35 + rng() ** 2) * (high ? 1 : 1.6);
    const at = (quarter: number): Corner => {
      const [angleRad, reachM] = [turn + (quarter + 0.7 * rng()) * (Math.PI / 2), sizeM * (0.5 + rng())];
      return cornerOn(work.place, u + reachM * Math.cos(angleRad), v + reachM * Math.sin(angleRad));
    };
    const [a, b, c, d] = [at(0), at(1), at(2), at(3)];
    work.add(MUD[index % 3] ?? MUD[0], lifted(weave([[a, b], [d, c]]), 0.005));
  }
}

/** 沿著下緣一條乾掉的泥，上緣高高低低。 */
function crust(work: Bodywork, fromU: number, toU: number, bottomV: number, rng: Rng): void {
  const us = steps(fromU, toU, Math.max(2, Math.round((toU - fromU) / (work.detail === 'high' ? 0.2 : 0.5))));
  const tops = us.map(() => bottomV + 0.022 + 0.026 * rng());
  us.slice(1).forEach((u, index) => {
    const from = us[index] ?? u;
    work.lay([[from, bottomV], [u, bottomV], [u, tops[index + 1] ?? 0], [from, tops[index] ?? 0]], MUD[1]);
  });
}

function dirty(shell: VanShell): void {
  const rng = createRng(0x4c61);
  for (const work of [shell.right, shell.left]) {
    crust(work, -1.55, 1.12, 0.332, rng);
    crust(work, 2.11, 2.5, 0.332, rng);
    splash(work, -1.54, -0.7, 0.37, rng);
    splash(work, 2.12, 2.56, 0.37, rng);
  }
  splash(shell.rear, 0.8, -0.2, 0.6, rng);
  splash(shell.rear, -0.8, 0.2, 0.6, rng);
}

/** 左側的外接水電：冰箱的散熱口、市電插座與加水口的蓋子。 */
function fitHookups(left: Bodywork): void {
  const { place, detail } = left;
  const white = 0xc9c5b8;
  left
    .add(white, createPad(place, tab(1.94, 1.4, 0.21, 0.105, 0.02, detail), 0, 0.012, 0.006))
    .add(PLASTIC, ...(detail === 'high' ? [-0.054, -0.018, 0.018, 0.054] : [-0.04, 0.04]).map((upM) => createDecal(place, tab(1.94, 1.4 + upM, 0.18, 0.009, 0, detail), 0.0135)))
    .add(white, createPad(place, tab(2.38, 1.24, 0.065, 0.075, 0.02, detail), 0, 0.016, 0.008))
    .add(PLASTIC, createDecal(place, disc(2.38, 0.98, 0.05, 0.05, detail === 'high' ? 14 : 8), 0.01));
}

export function createCamperParts(detail: VehicleDetail): CarModelParts {
  const shell = createVanShell(REAR_Z, detail);
  const { right, left, rear, tail } = shell;
  const extras = [...fitSides(shell, detail), ...fitFront(shell, detail), ...fitRear(shell, detail), ...createCamperGear(REAR_Z, detail)];
  for (const work of [right, left]) {
    fitWindow(work, SIDE_WINDOW);
    fitWindow(work, BUNK_WINDOW);
  }
  for (const side of [-1, 1]) {
    fitWindow(rear, [side * 0.4 - 0.3, side * 0.4 + 0.3, 1.62, 2.28]);
  }
  fitHookups(left);
  dirty(shell);
  // 後門左扇的兩張素面貼紙，在梯子與門縫之間。
  const round = detail === 'high' ? 14 : 8;
  rear
    .add(0x2f6668, createDecal(rear.place, disc(-0.155, 1.16, 0.06, 0.06, round), 0.005))
    .add(0xd9d2bd, createDecal(rear.place, disc(-0.155, 1.16, 0.036, 0.036, round), 0.0065))
    .add(0xc9b25e, createDecal(rear.place, [[-0.225, 0.93], [-0.1, 0.92], [-0.096, 0.99], [-0.221, 1]], 0.005));
  // 彩繪最後才裁：窗洞、車門的細線都已經在鈑金上了。
  const edge = tail.faceM - 0.004;
  for (const [look, s0, s1] of [['accent', -0.075, 0.01], [MUSTARD, 0.03, 0.075]] as const) {
    for (const work of [right, left]) {
      stripe(s0, s1).forEach((outline) => work.dye(outline, look));
    }
    rear.dye([[-edge, 1.44 + s0], [edge, 1.44 + s0], [edge, 1.44 + s1], [-edge, 1.44 + s1]], look);
  }
  return assembleVan(shell, extras, WHEEL, [-0.3, 0.465, HALF_LENGTH_M - 0.001], detail);
}
