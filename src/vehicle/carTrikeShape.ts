// 三輪貨車（1960 年前後的三輪小貨車）駕駛室的曲面：圓圓的船頭（左右的牆往前慢慢收、引擎蓋往前彎下去、底下一圈裙板）、
// 從門縫往前長出來的兩條燈臂，以及上面四四方方、邊都磨圓的車艙。每一塊是一個函數：外面是正的、裡面是負的，鈑金上是 0。
// 輪廓的控制點是照實車的照片量的。座標：公尺、車頭朝 −Z、右側 +X、地面 y = 0；左右對稱，函數只管 x ≥ 0。
import { MathUtils, Vector3 } from 'three';
import { flowing, melt, type Skin } from './carBubbleNet';
import { mix } from './carSurferKit';
import { smoothMax } from './facetBuilder';

type Field = (x: number, y: number, z: number) => number;

/** 俯視：從 straightZM 往前收，到 noseZM 是鼻尖。 */
const PLAN = { straightZM: 0.1, noseZM: -1.449, power: 2.13 } as const;

/** 這一站剩幾成寬；鼻尖前面是負的。 */
function taperAt(z: number): number {
  const ahead = Math.max(PLAN.straightZM - z, 0) / (PLAN.straightZM - PLAN.noseZM);
  return ahead < 1 ? (1 - ahead ** PLAN.power) ** (1 / PLAN.power) : 1 - ahead;
}

/** 側壁離中線多遠，沿高度（還沒往前收的地方）：腰最寬，往下往裡兜、往上傾。 */
const wallAt = flowing([[0.27, 0.556], [0.34, 0.575], [0.44, 0.595], [0.55, 0.604], [0.68, 0.611], [0.82, 0.615], [0.9, 0.6125], [0.97, 0.605], [1.05, 0.593], [1.15, 0.576], [1.33, 0.545], [1.43, 0.535]]);
export const sideXM = (y: number, z: number): number => wallAt(y) * taperAt(z);

/** 引擎蓋中線：從後面平平地往前，再順著四分之一個橢圓彎下去變成鼻子；肚子（bellyYM）以下是直的。 */
const HOOD = { bellyYM: 0.55, riseM: 0.37, flatZM: -0.6, lengthM: 0.852 } as const;
const hoodRiseM = (z: number): number => HOOD.riseM * Math.sqrt(Math.max(1 - (Math.max(HOOD.flatZM - z, 0) / HOOD.lengthM) ** 2, 1e-6));
/** 船頭橫斷面的圓方程度，沿車長：靠車艙是方肩膀，往前圓得像蛋。 */
const squareAt = flowing([[-1.45, 2], [-1.3, 1.9], [-1.15, 2.1], [-1, 2.7], [-0.85, 3.8], [-0.65, 8]]);

/** 船頭的下緣（前輪上面翹起來），以及裙板上緣那道亮亮的稜離地多高，沿車長。 */
export const lipYM = flowing([[-1.46, 0.49], [-1.41, 0.463], [-1.324, 0.423], [-1.241, 0.388], [-1.109, 0.343], [-1, 0.311], [-0.893, 0.292], [-0.75, 0.287], [-0.6, 0.29]]);
const skirtYM = flowing([[-1.45, 0.557], [-1.36, 0.518], [-1.26, 0.479], [-1.13, 0.443], [-0.98, 0.416], [-0.82, 0.405], [-0.6, 0.4]]);
const SKIRT_M = 0.013;

const hull: Field = (x, y, z) => {
  // 裙板比上面寬一點，從車門前面慢慢長出來；船頭的牆不像車門那樣往下兜。
  const wide = MathUtils.smoothstep(-z, 0.76, 1.02);
  const outM = SKIRT_M * wide * MathUtils.smoothstep(skirtYM(z) - y, -0.005, 0.005);
  const [ownX, ownZ] = [x - outM * Math.min(x / 0.3, 1), z + outM];
  const lowX = mix(wallAt(Math.min(y, HOOD.bellyYM)), wallAt(HOOD.bellyYM), 0.7 * wide);
  const halfM = wallAt(0.75) * taperAt(ownZ);
  const across = (ownX * wallAt(0.75)) / (y < HOOD.bellyYM ? lowX + wallAt(0.75) - wallAt(HOOD.bellyYM) : wallAt(0.75));
  const rise = Math.max(y - HOOD.bellyYM, 0) / hoodRiseM(ownZ);
  const power = squareAt(ownZ);
  return (across ** power + Math.abs(rise * halfM) ** power) ** (1 / power) - halfM;
};

/** 燈臂是一條橫躺的管子：門縫（0）到燈口（1）的斷面中心、半寬、半高、上半與下半的圓方程度（下緣是一道稜）。燈口在引擎蓋那道橫縫的平面上。 */
export const LAMP_ZM = -1;
export const DOOR_ZM = -0.65;
const ARM = { x: [0.42, 0.403], y: [0.785, 0.7665], halfX: [0.125, 0.107], halfY: [0.115, 0.1055], power: [2.7, 2], lowPower: [5, 2.1] } as const;

function armAt(z: number): Record<keyof typeof ARM, number> {
  const share = MathUtils.clamp((z - DOOR_ZM) / (LAMP_ZM - DOOR_ZM), 0, 1);
  const at = ([door, lamp]: readonly [number, number]): number => mix(door, lamp, share);
  return { x: at(ARM.x), y: at(ARM.y), halfX: at(ARM.halfX), halfY: at(ARM.halfY), power: at(ARM.power), lowPower: at(ARM.lowPower) };
}

const arm: Field = (x, y, z) => {
  const own = armAt(z);
  const power = y < own.y ? own.lowPower : own.power;
  return ((Math.abs((x - own.x) / own.halfX) ** power + Math.abs((y - own.y) / own.halfY) ** power) ** (1 / power) - 1) * own.halfY;
};

/** 燈臂上面越往後越順地化進引擎蓋，下緣是一道銳利的稜。 */
const blendM = (y: number, z: number): number => (y > armAt(z).y ? mix(0.012, 0.07, MathUtils.smoothstep(z, LAMP_ZM, LAMP_ZM + 0.16)) : 0.012);
const nose: Field = (x, y, z) => melt(hull(x, y, z), arm(x, y, z), blendM(y, z));

/** 擋風玻璃連著底下的前圍是一片往後倒的平面，兩側往後彎。 */
const SCREEN = { zM: -0.677, atYM: 0.9135, lean: 0.488, bowM: 0.07 } as const;
export const screenZM = (x: number, y: number): number => SCREEN.zM + (y - SCREEN.atYM) * SCREEN.lean + SCREEN.bowM * (x / 0.5) ** 2;
const REAR_ZM = 0.19;
/** 車頂中線的高度，往前慢慢低下去；兩側往下垂。 */
const ridgeAt = flowing([[-0.55, 1.345], [-0.46, 1.371], [-0.36, 1.394], [-0.2, 1.4225], [0, 1.4465], [0.1, 1.4545], [0.2, 1.458]]);
export const roofYM = (x: number, z: number): number => ridgeAt(z) - 0.14 * x ** 2;

const cabin: Field = (x, y, z) => {
  const side = x - sideXM(y, z);
  const ends = Math.max((screenZM(x, y) - z) * 0.9, z - REAR_ZM);
  return smoothMax(smoothMax(side, ends, 0.065), y - roofYM(x, z), 0.05);
};

const PROBE_M = 0.0015;

/** 從車身裡的 from 往 toward 走 reachM 以內，走到鈑金上（對半逼近）；一直在裡面就停在最遠處。 */
function surfaced(field: Field, from: Vector3, toward: Vector3, reachM: number): Skin {
  let [near, far] = [0, reachM];
  const at = new Vector3();
  for (let step = 0; step < 17; step += 1) {
    const middle = (near + far) / 2;
    at.copy(from).addScaledVector(toward, middle);
    [near, far] = field(Math.abs(at.x), at.y, at.z) < 0 ? [middle, far] : [near, middle];
  }
  const { x, y, z } = at;
  const slope = (dx: number, dy: number, dz: number): number => field(Math.abs(x + dx), y + dy, z + dz) - field(Math.abs(x - dx), y - dy, z - dz);
  return { at, normal: new Vector3(slope(PROBE_M, 0, 0), slope(0, PROBE_M, 0), slope(0, 0, PROBE_M)).normalize() };
}

/** 朝哪裡看：turn 是水平的方位（0 = 正前方、1 = 正右方、2 = 正後方），lift 是抬高幾成（1 = 正上方）。 */
function facing(turn: number, lift: number): Vector3 {
  const [turnRad, liftRad] = [(turn * Math.PI) / 2, (lift * Math.PI) / 2];
  return new Vector3(Math.cos(liftRad) * Math.sin(turnRad), Math.sin(liftRad), -Math.cos(liftRad) * Math.cos(turnRad));
}

/** 船頭低處的一點（右半邊）：across 從中線 0 到門縫 1；高度在下緣（0）到裙板的稜（1）的第幾成，再往上 upM。 */
export function skirtSkin(across: number, share: number, upM: number): Skin {
  const at = (y: number): Skin => surfaced(hull, new Vector3(0.5 * across, y, mix(HOOD.flatZM - 0.7, DOOR_ZM, across)), facing(across, 0), 0.5);
  const { z } = at(0.5).at;
  return at(mix(lipYM(z), skirtYM(z), share) + upM);
}

/** 船頭上半的一點：一排從門縫上的高度到中線上的高度，越高的排越往上看。 */
export function hoodSkin(across: number, doorYM: number, middleYM: number): Skin {
  const share = Math.min((middleYM - HOOD.bellyYM) / HOOD.riseM, 1);
  const middleZM = HOOD.flatZM - HOOD.lengthM * Math.sqrt(1 - share ** 2);
  const lift = Math.asin(share) / (Math.PI / 2);
  return surfaced(hull, new Vector3(0.5 * across, mix(middleYM, doorYM, across) - 0.12 * lift, mix(Math.min(middleZM + 0.12, -0.6), DOOR_ZM, across)), facing(across, lift), 0.6);
}

/** 燈臂上的一點：z 那一圈，turnRad 從正外側往上算。只走到燈臂自己的皮外面一點點：再過去是船頭，那些點留在船頭的鈑金底下。 */
export function armSkin(z: number, turnRad: number): Skin {
  const own = armAt(z);
  const [cos, sin] = [Math.cos(turnRad), Math.sin(turnRad)];
  const power = sin < 0 ? own.lowPower : own.power;
  const ownM = (Math.abs(cos / own.halfX) ** power + Math.abs(sin / own.halfY) ** power) ** (-1 / power);
  return surfaced(nose, new Vector3(own.x, own.y, z), new Vector3(cos, sin, 0), ownM + 0.3 * blendM(own.y + sin, z) + 0.006);
}

/** 引擎蓋上 (x, z) 的正上方那一點；船頭的右側面在高度 y、z 的那一點。 */
export const hoodAt = (x: number, z: number): Skin => surfaced(hull, new Vector3(x, 0.6, z), new Vector3(0, 1, 0), 0.5);
export const cheekAt = (y: number, z: number): Vector3 => surfaced(hull, new Vector3(0.1, y, z), new Vector3(1, 0, 0), 0.6).at;

/** 右邊頭燈的中心；燈面的圈在 zM。 */
export const LAMP = { xM: 0.404, yM: 0.7635, zM: -1.05 } as const;
/** 平行中線、離燈軸 radiusM（從正外側往上轉 turnRad）的直線，往前從船頭的哪裡穿出來。 */
export const boredAt = (radiusM: number, turnRad: number): Vector3 =>
  surfaced(hull, new Vector3(LAMP.xM + radiusM * Math.cos(turnRad), LAMP.yM + radiusM * Math.sin(turnRad), -0.66), new Vector3(0, 0, -1), 0.8).at;

/** 車艙上的一點：從 from（車艙裡面）往 turn、lift 的方向看出去。 */
export const cabinSkin = (from: Vector3, turn: number, lift: number): Skin => surfaced(cabin, from, facing(turn, lift), 0.9);
