// 快遞公司的高頂廂型車（停放用，只由關卡指定）：共用的車身加上沖壓的凹板、公司的彩繪（斜帶、名字、電話、車號）與用出來的刮痕。
import type { BufferGeometry } from 'three';
import { lettering } from '../props/signLetters';
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { assembleVan, createVanShell, type VanShell } from './vanBody';
import { fitFront } from './vanFront';
import { createRearBumper, fitRear } from './vanRear';
import { cornerOn, roundedBox, type Bodywork, type Outline } from './vanSheet';
import { fitSides } from './vanSides';

const REAR_Z = 2.935;
/** 銀灰色的鋼圈。 */
const WHEEL = { radiusM: 0.37, widthM: 0.235, rimRadiusM: 0.218, rimColor: 0xa4a7aa, holes: 8, holeM: 0.085, xM: 0.862 };
/** 側面沖壓的凹板，窗戶本來的位置：滑門（左側是鈑金）一塊，後葉子板一長塊放公司名。 */
const PANELS = { zs: [[-0.66, 0.43], [0.66, 2.62]], y: [1.4, 2.24], depthM: 0.012, lipM: 0.024 } as const;

/** 一行乙烯膜的字：中心在 u、字底在 v；reads：讀的方向是 u 增加（1）還是減少（−1）。 */
interface Print {
  readonly u: number;
  readonly v: number;
  readonly heightM: number;
  readonly reads: 1 | -1;
  readonly tracking?: number;
  /** 貼在凹板裡的跟著陷下去。 */
  readonly sunkM?: number;
}

function print(work: Bodywork, text: string, { u, v, heightM, reads, tracking = 0.13, sunkM = 0 }: Print): void {
  const letters: BufferGeometry = lettering(text, { x: 0, y: 0, z: 0, height: heightM, depth: 0, color: 0xffffff, tracking }, work.detail);
  letters.deleteAttribute('color');
  const [at, normals] = [letters.getAttribute('position'), letters.getAttribute('normal')];
  for (let index = 0; index < at.count; index += 1) {
    const { at: point, normal } = cornerOn(work.place, u + reads * at.getX(index), v + at.getY(index));
    point.addScaledVector(normal, 0.004 - sunkM);
    at.setXYZ(index, point.x, point.y, point.z);
    normals.setXYZ(index, normal.x, normal.y, normal.z);
  }
  work.add('accent', letters);
}

/** 往車頭斜的一條帶子，從門檻一直到車頂的圓角：下緣從 z 開始、寬 widthM。 */
const slanted = (zM: number, widthM: number): Outline => [[zM, 0.3], [zM + widthM, 0.3], [zM + widthM - 1.2, 3.2], [zM - 1.2, 3.2]];

function paintSide(work: Bodywork, reads: 1 | -1): void {
  const high = work.detail === 'high';
  const { zs, y, lipM, depthM } = PANELS;
  for (const [z0, z1] of zs) {
    work.press(roundedBox(z0, z1, y[0], y[1], 0.06, high ? 2 : 0), lipM, -depthM);
  }
  work.dye(slanted(0.06, 0.4), 'accent').dye(slanted(0.53, 0.07), 'accent');
  const sunkM = high ? depthM : 0;
  print(work, 'PIPPIN', { u: 1.64, v: 1.8, heightM: 0.36, reads, sunkM });
  print(work, 'COURIER', { u: 1.64, v: 1.48, heightM: 0.25, reads, tracking: 0.2, sunkM });
  if (high) {
    print(work, 'UNIT 27', { u: -1.42, v: 1.15, heightM: 0.055, reads });
  }
}

/** 後門：兩塊凹板上左右各一個字，下面一條往右上斜的帶子，電話與車號在右門。 */
function paintRear({ rear, tail }: VanShell): void {
  const high = rear.detail === 'high';
  const { faceM } = tail;
  const middle = 0.5 * (faceM - 0.02);
  for (const side of [-1, 1]) {
    rear.press(roundedBox(side * middle - 0.345, side * middle + 0.345, 1.56, 2.3, 0.05, high ? 2 : 0), PANELS.lipM, -PANELS.depthM);
  }
  const edge = faceM - 0.004;
  rear.dye([[-edge, 0.95], [edge, 1.12], [edge, 1.42], [-edge, 1.25]], 'accent').dye([[-edge, 0.87], [edge, 1.04], [edge, 1.08], [-edge, 0.91]], 'accent');
  const word = { v: 1.86, heightM: 0.13, reads: 1, sunkM: high ? PANELS.depthM : 0 } as const;
  print(rear, 'PIPPIN', { ...word, u: -middle });
  print(rear, 'COURIER', { ...word, u: middle });
  if (high) {
    print(rear, '555 0142', { u: middle, v: 0.86, heightM: 0.06, reads: 1 });
    print(rear, 'UNIT 27', { u: middle, v: 0.75, heightM: 0.06, reads: 1 });
  }
}

export function createVanParts(detail: VehicleDetail): CarModelParts {
  const shell = createVanShell(REAR_Z, detail);
  const extras = [...fitSides(shell, detail), ...fitFront(shell, detail), ...fitRear(shell, detail), ...createRearBumper(shell.tail, detail)];
  paintSide(shell.right, -1);
  paintSide(shell.left, 1);
  paintRear(shell);
  return assembleVan(shell, extras, WHEEL, [-0.44, 0.78, REAR_Z + 0.01], detail);
}
