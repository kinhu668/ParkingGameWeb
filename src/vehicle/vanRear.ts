// 高頂廂型車的車尾與車頂（快遞車與露營車共用）：對開的後門、鉸鏈、直立的尾燈、第三煞車燈、踏階保險桿、車頂的凸肋。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { merged, steps } from './carFittings';
import { bothSides, createQuadPatch, type Place } from './carModelKit';
import { createSweep } from './carPanels';
import type { CarModelPart } from './carModelParts';
import { smoothstep } from './carShell';
import type { VanShell } from './vanBody';
import { HALF_LENGTH_M, onTop, type VanTail } from './vanShape';
import { fitHandle } from './vanSides';
import { createDecal, createPad, createScuffs, PLASTIC, roundedBox, sheetGeometry, tab, type Outline, type Pieces } from './vanSheet';

/** 後門的下緣與上緣。 */
const REAR_DOOR_Y = [0.64, 2.5] as const;

/** 對開的後門：門縫、三對鉸鏈、把手；車角上直立的尾燈，門上方的第三煞車燈。 */
function fitDoorsAndLamps({ rear, tail }: VanShell): void {
  const { place, detail } = rear;
  const { faceM, endM } = tail;
  const high = detail === 'high';
  const both = (outline: Outline): Outline[] => [outline, outline.map(([u, v]) => [-u, v])];
  for (const door of both(roundedBox(0.004, faceM - 0.012, ...REAR_DOOR_Y, 0.05, high ? 2 : 0))) {
    rear.gap(door);
  }

  /** 包著車角的一塊：四周比燈座縮小 marginM、下緣與上緣的高度、凸出多少。 */
  const around = (part: CarModelPart, marginM: number, y0: number, y1: number, proudM: number): void => {
    const [u0, u1] = [faceM + 0.02 + marginM, endM - 0.004 - marginM];
    const corners = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]] as const;
    if (high) {
      rear.add(part, bothSides(createQuadPatch(place, corners, proudM, 4)));
    } else {
      both(corners).forEach((outline) => rear.lay(outline, part, 0.5 * proudM));
    }
  };
  around('trim', 0, 0.84, 1.56, 0.012);
  around('taillight', 0.01, 1.27, 1.55, 0.02);
  around('indicator', 0.01, 1.13, 1.255, 0.02);
  around('reverseLight', 0.01, 0.99, 1.115, 0.02);
  around('taillight', 0.01, 0.85, 0.975, 0.02);
  rear
    .add('trim', createPad(place, tab(0, 2.56, 0.16, 0.026, 0.012, detail), 0, 0.012, 0.006))
    .add('taillight', createDecal(place, tab(0, 2.56, 0.142, 0.014, 0, detail), 0.017));

  // 鉸鏈：門上一片臂，跨過門縫鎖在車角；轉軸在門縫的外側。
  for (const yM of [0.76, 1.68, 2.36]) {
    for (const arm of both([[faceM - 0.13, yM - 0.016], [faceM + 0.02, yM - 0.028], [faceM + 0.02, yM + 0.028], [faceM - 0.13, yM + 0.016]])) {
      rear.add('trim', createPad(place, arm, 0, 0.014, 0.005));
    }
    for (const pin of high ? both(tab(faceM + 0.004, yM, 0.013, 0.046, 0, detail)) : []) {
      rear.add('trim', createPad(place, pin, 0, 0.028, 0.005));
    }
  }
  fitHandle(rear, 0.14, 1.32);
}

/** 塑膠的後保險桿：中間是一階踏板，兩端的車角高一點、包到側面；反光片在兩側。 */
export function createRearBumper({ place, faceM, endM }: VanTail, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const reachM = HALF_LENGTH_M - place(0, 0.5, 0)[2];
  const lastM = endM + 0.24;
  const corner = (alongM: number): number => smoothstep((Math.abs(alongM) - faceM + 0.06) / (endM - faceM + 0.06));
  const proudM = (alongM: number): number => reachM - (reachM - 0.03) * corner(alongM);
  const ends = steps(faceM - 0.06, lastM, high ? 7 : 4);
  const us = [...[...ends].reverse().map((u) => -u), 0, ...ends];
  const shell = createSweep(place, us, (alongM) => {
    const outM = Math.abs(alongM) === lastM ? -0.004 : proudM(alongM);
    const topY = 0.606 + 0.09 * corner(alongM);
    const lower = [[0.33, -0.03], [0.342, 0.7 * outM], [0.4, outM], [topY - 0.03, outM]] as const;
    return high ? [...lower, [topY - 0.006, 0.9 * outM], [topY, 0.8 * outM], [topY, -0.01]] : [...lower, [topY, 0.85 * outM], [topY, -0.01]];
  });
  const onBumper: Place = (alongM, yM, outM) => place(alongM, yM, proudM(alongM) + outM);
  /** 踏板面上的 (橫向, 往車外多遠)；凸出量往上。 */
  const onStep: Place = (alongM, outM, upM) => place(alongM, 0.606 + upM, outM);
  const treads = (high ? [0.25, 0.5, 0.75] : [0.5]).map((share) => createDecal(onStep, roundedBox(-0.5, 0.5, share * reachM - 0.007, share * reachM + 0.007, 0, 0)));
  // 踏板的前緣被鞋底與貨箱磨白，兩個車角各蹭過幾次。
  const scuffs = [[-0.2, 0.57, 0.9, 0.012, 6], [0.4, 0.55, 0.4, 0.03, 4], [faceM + 0.1, 0.48, 0.26, 0.14, 12], [-faceM - 0.1, 0.5, 0.22, 0.07, 6]] as const;
  return [
    ['cargo', tinted(shell, PLASTIC)],
    ...(high ? ([['cargo', createScuffs(onBumper, scuffs)]] satisfies Pieces) : []),
    ['trim', merged(treads.map(sheetGeometry))],
    ['taillight', bothSides(sheetGeometry(createPad(onBumper, tab(faceM - 0.14, 0.46, 0.06, 0.02, 0, detail), 0, 0.005, 0.003)))],
  ];
}

/** 車頂的縱向凸肋：頭尾收進車頂；中間的兩條剛好是（沒有加裝東西時的）車高。 */
function createRoofRibs(rearZM: number, detail: VehicleDetail): BufferGeometry {
  const zs = detail === 'high' ? [-0.42, -0.32, 0.1, 0.8, rearZM - 0.4, rearZM - 0.3] : [-0.4, 0.1, 1.8, rearZM - 0.3];
  const along: Place = (zM, xM, outM) => onTop(xM, zM, outM);
  const rib = (xM: number): BufferGeometry =>
    createSweep(along, zs, (zM) => {
      const upM = zM === zs[0] || zM === zs.at(-1) ? -0.002 : 0.012;
      return [[xM - 0.036, -0.004], [xM - 0.02, upM], [xM + 0.02, upM], [xM + 0.036, -0.004]];
    });
  return bothSides(merged((detail === 'high' ? [0.12, 0.35, 0.58] : [0.12, 0.45]).map(rib)));
}

/** 車尾與車頂共用的加工；保險桿兩款不一樣，各自裝。 */
export function fitRear(shell: VanShell, detail: VehicleDetail): Pieces {
  fitDoorsAndLamps(shell);
  return [['paint', createRoofRibs(shell.tail.sideEndZM, detail)]];
}
