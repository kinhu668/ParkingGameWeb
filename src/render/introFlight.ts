// 開場的空拍鏡頭怎麼飛（docs/web-intro-plan.md）：先停在車位前面，再升高、沿著要開的方向退回去，降到車後面。
// 有自己的第一眼的關（SitePlan.firstLook）：先看整個場景，再飛到車位前面停一下。
// 這裡只算擺位，不碰相機：全部照平地算，坡面由 introCamera.ts 最後才加上去。
import { MathUtils } from 'three';
import { forward, headingDelta, headingFromDirection, type GroundVector } from '../core/heading';
import { ftToM } from '../core/units';
import type { SessionLayout } from '../level/session';
import type { SitePlan } from '../sites/sitePlan';
import { blockerTopM, clearFraction } from './cameraBlockers';
import { pointInBox, type SightBox } from './occlusionFade';
import { INTRO_FLIGHT_CONFIG as CONFIG } from './renderConfig';

/** 空拍機某一刻的擺位：看著 (x, lookYM, z)，人在它後面 backM、離地 heightM。 */
export interface DroneRig extends GroundVector {
  readonly lookYM: number;
  /** 鏡頭朝哪裡（弧度，連續的角度，不折回 0–2π）。 */
  readonly yawRad: number;
  readonly backM: number;
  readonly heightM: number;
}

type FirstLook = NonNullable<SitePlan['firstLook']>;
type SiteViews = Pick<SitePlan, 'firstLook' | 'lowView'>;

export interface IntroFlight {
  /** 從頭到尾幾秒。 */
  readonly seconds: number;
  /** 第幾秒的擺位；0 = 第一眼，seconds = 飛到 arrival。 */
  at(seconds: number): DroneRig;
}

/** 空拍機在地面上的位置。 */
export function droneGround({ x, z, yawRad, backM }: DroneRig): GroundVector {
  const ahead = forward(yawRad);
  return { x: x - ahead.x * backM, z: z - ahead.z * backM };
}

/** 鏡頭底下的東西（差一點點的也算）。 */
function below(rig: DroneRig, blockers: readonly SightBox[]): SightBox[] {
  const eye = droneGround(rig);
  return blockers.filter((box) => pointInBox({ ...eye, y: box.center.y }, box, CONFIG.clearanceM));
}

/**
 * 開場第一眼：從開口的那一邊看進車位。路邊的車位從車道斜斜看向路緣，前後的車才不會擋住。
 * 底下停著廂型車或貨車就往前挪到它前面，車頂才不會佔掉半個畫面。indoors：車位在停車塔裡，壓低了從門口看進去。
 */
function openingRig({ goal, spot }: SessionLayout, blockers: readonly SightBox[], indoors: boolean): DroneRig {
  const yawRad =
    goal === 'exit'
      ? spot.headingRad
      : (spot.headInHeadingRad ?? spot.headingRad + CONFIG.curbsideTurnRad);
  const tall = blockers.filter((box) => blockerTopM(box) > CONFIG.openingOverM);
  let rig: DroneRig = { x: spot.x, z: spot.z, yawRad, ...CONFIG.opening, ...(indoors ? { heightM: CONFIG.openingIndoorsM } : {}) };
  while (rig.backM > CONFIG.openingNearestM && below(rig, tall).length > 0) {
    rig = { ...rig, backM: rig.backM - ftToM(1) };
  }
  return rig;
}

/** 從車到車位要經過哪裡：矮的東西（停著的車、圍牆）從上面飛過去，只有樓房要繞。頭尾是車與車位。 */
function waypointsAround(route: readonly GroundVector[], tall: readonly SightBox[]): GroundVector[] {
  const clear = (from: GroundVector, to: GroundVector): boolean =>
    clearFraction(
      { ...from, y: CONFIG.sightHeightM },
      { ...to, y: CONFIG.sightHeightM },
      tall,
      CONFIG.clearanceM,
    ) === 1;
  const kept: GroundVector[] = [];
  let rest = route;
  for (let from = rest[0]; from !== undefined; from = rest[0]) {
    const here = from;
    kept.push(here);
    // 從這裡直直飛得到的最遠的一點；一個都飛不到就走到下一點。
    rest = rest.slice(1);
    const farthest = rest.map((to) => clear(here, to)).lastIndexOf(true);
    rest = rest.slice(Math.max(farthest, 0));
  }
  return kept;
}

/** 飛到一段路的中間：退到這一段後面、升高，整段都在畫面裡。turnedAway = 車頭背對要去的方向（0–1）：改成從正上方看。 */
function cruiseRig(from: GroundVector, to: GroundVector, yawRad: number, turnedAway: number): DroneRig {
  const lengthM = Math.hypot(to.x - from.x, to.z - from.z);
  const { behind, above, maxHeightM } = CONFIG.cruise;
  const mix = (a: number, b: number): number => MathUtils.lerp(a, b, turnedAway);
  return {
    x: (from.x + to.x) / 2,
    z: (from.z + to.z) / 2,
    lookYM: 0,
    yawRad,
    backM: mix(behind.backM + lengthM * behind.backPerLength, above.backM),
    heightM: Math.min(
      mix(
        behind.heightM + lengthM * behind.heightPerLength,
        above.heightM + lengthM * above.heightPerLength,
      ),
      maxHeightM,
    ),
  };
}

/** 從擺位 a 到 b 要不要繞著看的點轉：要轉很大的彎，直直飛又會從看著的點旁邊掠過，畫面一甩就轉過去。 */
function circles(a: DroneRig, b: DroneRig): boolean {
  if (Math.abs(b.yawRad - a.yawRad) <= CONFIG.wideTurnRad) {
    return false;
  }
  const [from, to] = [droneGround(a), droneGround(b)];
  const [x, z] = [a.x - from.x, a.z - from.z];
  const [dx, dz] = [b.x - to.x - x, b.z - to.z - z];
  const share = MathUtils.clamp(-(x * dx + z * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x + dx * share, z + dz * share) < CONFIG.whipM;
}

/** 從擺位 a 飛到 b 的途中（amount 0–1）：人走直線，或繞著看的點轉（circles）；看的點與高度各有自己的進度。 */
function between(
  a: DroneRig,
  b: DroneRig,
  amount: number,
  focusAmount: number,
  heightAmount: number,
): DroneRig {
  const mix = (key: keyof DroneRig, share: number): number => MathUtils.lerp(a[key], b[key], share);
  const focus = {
    x: mix('x', focusAmount),
    z: mix('z', focusAmount),
    lookYM: mix('lookYM', focusAmount),
    heightM: mix('heightM', heightAmount),
  };
  if (circles(a, b)) {
    return { ...focus, yawRad: mix('yawRad', amount), backM: mix('backM', focusAmount) };
  }
  const from = droneGround(a);
  const to = droneGround(b);
  const dx = focus.x - MathUtils.lerp(from.x, to.x, amount);
  const dz = focus.z - MathUtils.lerp(from.z, to.z, amount);
  return {
    ...focus,
    yawRad: a.yawRad + headingDelta(a.yawRad, headingFromDirection(dx, dz)),
    backM: Math.hypot(dx, dz),
  };
}

/** 降到車後面之前的那個擺位：在樓房上面、降下去會切過屋簷的話，往車後面靠，靠到能從街上降下去為止（最近是車後面的正上方）。 */
function clearOfEaves(rig: DroneRig, arrival: DroneRig, blockers: readonly SightBox[]): DroneRig {
  const car = { ...droneGround(arrival), y: arrival.heightM };
  const clear = (from: DroneRig, marginM: number): boolean =>
    clearFraction({ ...droneGround(from), y: from.heightM }, car, blockers, marginM) === 1;
  const nearer = [0.75, 0.5, 0.25, 0].map((share) => between(arrival, rig, share, share, 1));
  return clear(rig, 0) ? rig : (nearer.find((each) => clear(each, CONFIG.clearanceM)) ?? rig);
}

/** 從一個擺位飛到下一個要幾秒：照移動的距離與轉的角度，取比較久的。 */
function legSeconds(a: DroneRig, b: DroneRig): number {
  const from = droneGround(a);
  const to = droneGround(b);
  return Math.max(
    Math.hypot(to.x - from.x, b.heightM - a.heightM, to.z - from.z) / CONFIG.speedMps,
    Math.abs(b.yawRad - a.yawRad) / CONFIG.turnRadPerS,
  );
}

/** 均勻三次 B 樣條：曲線留在相鄰四個控制點之間，不會衝過頭；頭尾的控制點各重複三次，就從那裡靜止出發、靜止停下。 */
function splineAt(controls: readonly DroneRig[], along: number): DroneRig {
  const first = Math.min(Math.max(Math.floor(along), 0), controls.length - 4);
  const f = along - first;
  const weights = [
    (1 - f) ** 3 / 6,
    (3 * f ** 3 - 6 * f ** 2 + 4) / 6,
    (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6,
    f ** 3 / 6,
  ];
  const sum = (key: keyof DroneRig): number =>
    weights.reduce((total, weight, index) => total + weight * (controls[first + index]?.[key] ?? 0), 0);
  return {
    x: sum('x'),
    z: sum('z'),
    lookYM: sum('lookYM'),
    yawRad: sum('yawRad'),
    backM: sum('backM'),
    heightM: sum('heightM'),
  };
}

/** 第一眼的擺位：從 eye 看向 lookAt。 */
function firstLookRig({ eye, lookAt }: FirstLook): DroneRig {
  const [fromX, fromUp, fromZ] = eye;
  const [x, up, z] = lookAt;
  return {
    x: ftToM(x),
    z: ftToM(z),
    lookYM: ftToM(up),
    yawRad: headingFromDirection(x - fromX, z - fromZ),
    backM: ftToM(Math.hypot(x - fromX, z - fromZ)),
    heightM: ftToM(fromUp),
  };
}

/** 要經過的幾個擺位，從頭到尾：（這一關自己的第一眼 →）車位前面 → 每一段路的中間 → 車後面。角度一路接續，每次走比較短的那一邊。 */
function keyRigs(
  layout: SessionLayout,
  waypoints: readonly GroundVector[],
  arrival: DroneRig,
  blockers: readonly SightBox[],
  { firstLook, lowView }: SiteViews,
): DroneRig[] {
  const indoors = lowView !== undefined;
  const opening = openingRig(layout, blockers, indoors);
  // 停車塔：街很窄、兩旁的樓很高，看完沿著街退回車後面，不升到屋頂上。
  const legs = indoors ? [] : waypoints.slice(1).map((to, index) => ({ from: waypoints[index] ?? to, to }));
  const directions = legs.map(({ from, to }) => headingFromDirection(to.x - from.x, to.z - from.z));

  const keys: DroneRig[] = [arrival];
  legs.forEach(({ from, to }, index) => {
    const direction = directions[index] ?? arrival.yawRad;
    // 不多轉一圈：這一段的方向不在前後兩個擺位之間，就用比較近的那一個。
    const toLast = headingDelta(direction, directions[index - 1] ?? arrival.yawRad);
    const toNext = headingDelta(direction, directions[index + 1] ?? opening.yawRad);
    const outside = toLast * toNext > 0;
    const yawRad =
      direction + (outside ? (Math.abs(toLast) < Math.abs(toNext) ? toLast : toNext) : 0);
    const { fromRad, toRad } = CONFIG.turnedAway;
    const turned = Math.abs(headingDelta(yawRad, arrival.yawRad));
    const rig = cruiseRig(from, to, yawRad, index === 0 ? MathUtils.smoothstep(turned, fromRad, toRad) : 0);
    keys.push(index === 0 ? clearOfEaves(rig, arrival, blockers) : rig);
  });
  keys.push(opening);
  if (firstLook !== undefined) {
    // 在車位前面停一下：同一個擺位走兩次。
    keys.push(opening, firstLookRig(firstLook));
  }

  let last = arrival.yawRad;
  return keys
    .map((key) => {
      last += headingDelta(last, key.yawRad);
      return { ...key, yawRad: last };
    })
    .reverse();
}

/**
 * 排一關的開場。
 * @param route 參考路線在地面上的點，從起點到車位中心
 * @param arrival 最後要接上的擺位（車後面的遊戲鏡頭）
 * @param blockers 鏡頭不能進去的東西（平地上的世界座標）
 * @param views 這一關自己的第一眼（不給 = 從車位前面開始）；車位在不在停車塔裡
 */
export function planIntroFlight(
  layout: SessionLayout,
  route: readonly GroundVector[],
  arrival: DroneRig,
  blockers: readonly SightBox[],
  views: SiteViews = {},
): IntroFlight {
  const tall = blockers.filter((box) => blockerTopM(box) >= CONFIG.goAroundTopM);
  const keys = keyRigs(layout, waypointsAround(route, tall), arrival, blockers, views);
  const first = keys[0] ?? arrival;
  /** 從第幾段開始離開車位：第一眼 → 車位 → 停一下 → 離開。 */
  const leavingLeg = views.firstLook === undefined ? 0 : 2;

  // 控制點：頭尾各三個，中間照時間平均分。
  const legs = keys.slice(1).map((key, index) => legSeconds(keys[index] ?? key, key) || CONFIG.spotSeconds);
  const totalSeconds = legs.reduce((sum, leg) => sum + leg, 0);
  const maxFlySeconds = CONFIG.maxFlySeconds + (views.firstLook === undefined ? 0 : CONFIG.firstLookSeconds);
  const flySeconds = MathUtils.clamp(totalSeconds, CONFIG.minFlySeconds, maxFlySeconds);
  const steps = Math.round(flySeconds / CONFIG.controlSeconds);
  const controls: DroneRig[] = [first, first, first];
  for (let step = 1; step < steps; step += 1) {
    let left = (totalSeconds * step) / steps;
    let leg = 0;
    while (leg < legs.length - 1 && left > (legs[leg] ?? 0)) {
      left -= legs[leg] ?? 0;
      leg += 1;
    }
    const amount = left / (legs[leg] ?? 1);
    const [from, to] = [keys[leg] ?? arrival, keys[leg + 1] ?? arrival];
    const early = 1 - (1 - amount) ** 2;
    // 從第一眼飛向車位，要繞著看的點轉的話：先靠近再轉，才不會甩到街道兩旁的房子裡。
    const circling = circles(from, to);
    const swinging = leg < leavingLeg && circling;
    // 離開車位時先升高、眼睛留在車位上；快到車的時候才降下來。
    const leaving = leg === leavingLeg;
    const landing = leg === legs.length - 1;
    controls.push(
      between(
        from,
        to,
        swinging ? amount ** 1.5 : amount,
        leaving ? amount ** (circling ? 1.5 : 3) : swinging ? early : amount,
        leaving ? early : landing ? amount ** 2 : amount,
      ),
    );
  }
  controls.push(arrival, arrival, arrival);

  // 飛過的地方底下有東西（樓、招牌、車）就提早升高：曲線不會低於相鄰四個控制點裡最低的那一個。
  const spans = controls.length - 3;
  for (let along = 0; along <= spans; along += CONFIG.checkStep) {
    const under = below(splineAt(controls, along), blockers);
    const needM = Math.max(0, ...under.map((box) => blockerTopM(box) + CONFIG.clearanceM));
    const first = Math.min(Math.floor(along), controls.length - 4);
    for (let index = Math.max(first, 3); index < Math.min(first + 4, controls.length - 3); index += 1) {
      const control = controls[index];
      if (control !== undefined && control.heightM < needM) {
        controls[index] = { ...control, heightM: needM };
      }
    }
  }

  return {
    seconds: CONFIG.holdSeconds + spans * CONFIG.controlSeconds,
    at: (seconds) =>
      splineAt(controls, MathUtils.clamp((seconds - CONFIG.holdSeconds) / CONFIG.controlSeconds, 0, spans)),
  };
}
