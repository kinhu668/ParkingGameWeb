// 高頂廂型車的車頭（快遞車與露營車共用）：水箱罩、頭燈、保險桿與霧燈、引擎蓋、前擋與雨刷。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { merged, steps } from './carFittings';
import { bothSides, createQuadPatch, type Place } from './carModelKit';
import { createBand, createSweep, raised } from './carPanels';
import { smoothstep } from './carShell';
import type { VanShell } from './vanBody';
import { BUMPER_PROUD_M, cowlZM, NOSE_END_M, noseStations, onHood, onNose, onScreen, SCREEN_M } from './vanShape';
import { createDecal, createLip, createPad, createScuffs, disc, inset, PLASTIC, rounded, roundedBox, sheetGeometry, type Bodywork, type Outline, type Pieces } from './vanSheet';

/** 頭燈的外緣沿著車頭走到哪裡：剛好在車頭與葉子板接起來的那條縫（NOSE_END_M）前面。 */
const LAMP_END_M = 1.182;

/** 水箱罩：陷下去的黑色開口，三片橫的灰色葉片（low 沒有真的陷下去，葉片就貼在外面）。 */
function fitGrille(nose: Bodywork): void {
  const high = nose.detail === 'high';
  nose.press(roundedBox(-0.51, 0.51, 0.695, 0.965, 0.04, high ? 3 : 1), 0.02, -0.045, 'trim');
  const [backM, faceM] = high ? [-0.038, -0.004] : [0.003, 0.014];
  const blades = [0.735, 0.803, 0.871].map((yM) =>
    createSweep(onNose, steps(-0.482, 0.482, high ? 8 : 3), () => [[yM + 0.03, backM], [yM + 0.024, faceM + 0.002], [yM, faceM], [yM, backM]]),
  );
  nose.add(0x6a6d70, ...blades);
}

/** 頭燈：陷進葉子板的黑色燈殼，裡面兩個圓的燈（鍍鉻圈）、沿著下緣往上彎的日行燈、外側的方向燈。 */
function fitHeadlamp(nose: Bodywork, side: 1 | -1): void {
  const own = (outline: Outline): Outline => outline.map(([u, v]) => [side * u, v]);
  const high = nose.detail === 'high';
  const housing = rounded([[0.56, 0.772, 0.035], [1, 0.772, 0.06], [LAMP_END_M, 0.87, 0.04], [LAMP_END_M, 1.045, 0.035], [0.98, 1.03, 0.08], [0.56, 0.96, 0.035]], high ? 3 : 0);
  const amber: Outline = [[1.05, 0.925], [LAMP_END_M - 0.018, 0.935], [LAMP_END_M - 0.018, 1.022], [1.05, 1.014]];
  nose.press(own(housing), 0.012, -0.034, 'trim');
  const rings = [0.675, 0.845].map((u) => own(disc(u, 0.882, 0.062, 0.062, high ? 12 : 8)));
  if (!high) {
    nose
      .add('headlight', ...rings.map((ring) => createDecal(onNose, inset(ring, 0.008), 0.008)))
      .lay(own([[0.585, 0.786], [1, 0.786], [1, 0.802], [0.585, 0.802]]), 'headlight', 0.006)
      .lay(own(amber), 'indicator', 0.006);
    return;
  }
  for (const ring of rings) {
    nose
      .add('chrome', createLip(onNose, ring, inset(ring, 0.012), -0.01, -0.022))
      .add('headlight', createPad(onNose, inset(ring, 0.011), -0.024, -0.012, 0.012));
  }
  const drl = [[0.585, 0.788], [0.86, 0.788], [1.02, 0.8], [LAMP_END_M - 0.02, 0.888]] as const;
  nose
    .add('headlight', createBand((u, v, proudM) => onNose(side * u, v, proudM), drl, raised(drl, 0.014), -0.01, 8))
    .add('indicator', createPad(onNose, own(amber), -0.026, -0.01, 0.006))
    // 葉子板與車頭接起來的那條縫，在燈的外下角。
    .lay(own([[NOSE_END_M - 0.008, 0.66], [NOSE_END_M, 0.66], [NOSE_END_M, 0.875], [NOSE_END_M - 0.008, 0.875]]), 'trim');
}

/** 前保險桿：中段凸出來，到車角貼回鈑金；下面的進氣口與兩側的霧燈。 */
function createFrontBumper(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  // 後緣就是輪拱的前緣（蓋住那裡的拱唇），再往輪拱裡折進去；中間與車頭的鈑金一樣分段，上緣才是一條乾淨的線。
  const endM = NOSE_END_M + 0.012;
  const half = [...noseStations(detail), endM, endM + 0.001];
  const proudM = (alongM: number): number => BUMPER_PROUD_M * (1 - 0.7 * smoothstep((Math.abs(alongM) - 0.6) / 0.5));
  const onBumper: Place = (alongM, yM, outM) => onNose(alongM, yM, proudM(alongM) + outM);
  const shell = createSweep(onNose, [...half.slice(1).reverse().map((alongM) => -alongM), ...half], (alongM) => {
    const outM = Math.abs(alongM) > endM ? -0.04 : proudM(alongM);
    const lower = [[0.235, -0.03], [0.25, 0.6 * outM], [0.37, outM], [0.53, outM]] as const;
    return high ? [...lower, [0.585, 0.88 * outM], [0.605, 0.5 * outM], [0.66, 0.44 * outM], [0.67, -0.01]] : [...lower, [0.6, 0.6 * outM], [0.67, 0.4 * outM], [0.67, -0.01]];
  });
  const [bezel, lens] = [disc(0.8, 0.44, 0.085, 0.07, high ? 12 : 8), disc(0.8, 0.44, 0.052, 0.05, high ? 12 : 8)];
  const columns = high ? 6 : 3;
  // 右前角蹭過牆角，左邊幾道淺的。
  const scuffs = [[1.03, 0.45, 0.26, 0.13, 11], [-1, 0.48, 0.2, 0.05, 5]] as const;
  return [
    ...(high ? ([['cargo', createScuffs(onBumper, scuffs)]] satisfies Pieces) : []),
    ['cargo', tinted(merged([shell, createQuadPatch(onBumper, [[-0.46, 0.322], [0.46, 0.322], [0.46, 0.334], [-0.46, 0.334]], 0.01, columns)]), PLASTIC)],
    ['trim', createQuadPatch(onBumper, [[-0.5, 0.285], [0.5, 0.285], [0.46, 0.372], [-0.46, 0.372]], 0.004, columns)],
    ['trim', bothSides(sheetGeometry(high ? createPad(onBumper, bezel, 0, 0.006, 0.006) : createDecal(onBumper, bezel, 0.006)))],
    ['headlight', bothSides(sheetGeometry(high ? createPad(onBumper, lens, 0.004, 0.014, 0.01) : createDecal(onBumper, lens, 0.012)))],
  ];
}

/** 引擎蓋：前擋下緣的黑色導流板、四周的縫、中間鼓起來的一塊。 */
function fitHood({ hood, hoodOutline }: VanShell): void {
  const high = hood.detail === 'high';
  const cowl = steps(-1, 1, high ? 10 : 6).map((xM) => [xM, cowlZM(xM) - 0.085] as const);
  const edge = inset(hoodOutline, 0.004);
  hood
    .dye([...cowl, [1, -1.8], [-1, -1.8]], 'trim')
    // 縫的每個轉折都在鈑金自己的邊上，直接描一圈就好。
    .add('trim', createLip(onHood, edge, inset(edge, 0.008), 0.004, 0.004));
  if (high) {
    hood.press(rounded([[-0.37, -2.85, 0.1], [0.37, -2.85, 0.1], [0.5, -2.53, 0.08], [-0.5, -2.53, 0.08]], 2), 0.04, 0.009);
  }
}

/** 前擋：黑邊與玻璃、上緣中間的感應器、兩支雨刷（刀片與連到轉軸的臂）。 */
function fitScreen(screen: Bodywork): void {
  const high = screen.detail === 'high';
  screen.glaze([[-0.862, -0.001, 0.09], [0.862, -0.001, 0.09], [0.8, SCREEN_M - 0.045, 0.1], [-0.8, SCREEN_M - 0.045, 0.1]], 0.034, 0);
  const stick = (from: readonly [number, number], to: readonly [number, number], wideM: number, proudM: number): BufferGeometry =>
    createQuadPatch(onScreen, [from, to, [to[0], to[1] + wideM], [from[0], from[1] + wideM]], proudM, high ? 3 : 1);
  screen.add('trim', stick([-0.72, 0.075], [0, 0.115], 0.02, 0.02), stick([0.06, 0.075], [0.68, 0.115], 0.02, 0.02));
  if (high) {
    screen.add(
      'trim',
      createPad(onScreen, roundedBox(-0.08, 0.08, 1.08, 1.2, 0.02, 1), 0, 0.004, 0.004),
      stick([-0.42, 0.02], [-0.34, 0.1], 0.03, 0.03),
      stick([0.3, 0.02], [0.38, 0.1], 0.03, 0.03),
    );
  }
}

/** 車頭共用的加工。 */
export function fitFront(shell: VanShell, detail: VehicleDetail): Pieces {
  fitGrille(shell.nose);
  fitHeadlamp(shell.nose, 1);
  fitHeadlamp(shell.nose, -1);
  fitHood(shell);
  fitScreen(shell.screen);
  return createFrontBumper(detail);
}
