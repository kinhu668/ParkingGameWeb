// 高車身的日本車（軽的高頂旅行車、計程車、中型廂型車）共用的外形：車身一圈的俯視輪廓（略帶弧度的正面、收圓的車角、側面）、
// 引擎蓋、前擋、車頂，各是一張算得出來的曲面。鈑金（tallCarBody.ts）與貼在上面的東西都從這裡取點，法線才會一路接得起來。
import { Vector3 } from 'three';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import type { Point3 } from './facetBuilder';

/** 車頭或車尾那一端的俯視輪廓。 */
export interface TallCarEnd {
  /** 中線在每個高度的 z。 */
  readonly faceZM: (yM: number) => number;
  /** 正面從中線到兩側往車中間退多少。 */
  readonly bowM: number;
  /** 車角橫向佔多寬：保險桿的角比燈那個高度方得多，所以隨高度變；車長方向佔多深。 */
  readonly cornerXM: (yM: number) => number;
  readonly cornerZM: number;
}

export interface TallCarSpec {
  readonly front: TallCarEnd;
  readonly rear: TallCarEnd;
  /** 側面在這一站、這個高度的半寬；車角另外算。 */
  readonly flankXM: (zM: number, yM: number) => number;
  readonly hoodYM: (xM: number, zM: number) => number;
  readonly roofYM: (xM: number, zM: number) => number;
  /** 前擋的下緣與上緣：俯視是往前鼓的弧。 */
  readonly cowlZM: (xM: number) => number;
  readonly headerZM: (xM: number) => number;
  /** 前擋往外鼓多少。 */
  readonly screenBulgeM: number;
}

export interface TallCarShape extends TallCarSpec {
  /** 車頭加兩側：u = 俯視從車頭正中沿著車身外緣走多遠（右正左負），v = 高度。 */
  readonly onHull: Place;
  /** 右側 z 那一站、車頭 x 那一點在 onHull 的 u；側面上 u 每多 1 公尺 z 也多 1 公尺。 */
  readonly hullAtZ: (zM: number, yM: number) => number;
  readonly hullAtX: (xM: number, yM: number) => number;
  /** 車角收到哪一站，後面就是側面。 */
  readonly shoulderZM: number;
  /** 車尾：u = 從車尾正中往外走多遠（右正左負），v = 高度。 */
  readonly onTail: Place;
  readonly tailAtZ: (zM: number, yM: number) => number;
  readonly tailAtX: (xM: number, yM: number) => number;
  /** 從正中到側面取樣的 u：正面分 faces 段，車角分 turns 段、每一段轉的角度差不多。 */
  readonly noseStations: (faces: number, turns: number) => readonly number[];
  readonly tailStations: (faces: number, turns: number) => readonly number[];
  /** 頂面（引擎蓋、前擋、車頂）：u = x、v = z。 */
  readonly topYM: (xM: number, zM: number) => number;
  readonly onTop: Place;
  /** 引擎蓋：往後延伸到前擋底下。 */
  readonly onHood: Place;
  /** 前擋：u = x、v = 沿著玻璃從下緣往上走多遠；正中一共 screenM。 */
  readonly onScreen: Place;
  readonly screenM: number;
}

/** 曲面做成貼東西用的 Place：凸出量沿曲面的法線，朝車外（遠離車身裡面）。 */
function alongNormal(point: (u: number, v: number) => Point3, stepV = 0.004): Place {
  const stepU = 0.004;
  const minus = (a: Point3, b: Point3): Vector3 => new Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return (u, v, proudM) => {
    const at = point(u, v);
    if (proudM === 0) {
      return at;
    }
    const normal = minus(point(u + stepU, v), point(u - stepU, v)).cross(minus(point(u, v + stepV), point(u, v - stepV))).normalize();
    normal.multiplyScalar(normal.dot(minus(at, [0, 0.7, 0.75 * at[2]])) < 0 ? -proudM : proudM);
    return [at[0] + normal.x, at[1] + normal.y, at[2] + normal.z];
  };
}

/** 車角是超橢圓的四分之一圈：比圓弧方一點，兩端的彎度是 0，接到平的面上時反光不會斷。 */
const CORNER_EXPONENT = 2.6;
/** u 在這個高度（燈的高度）剛好是弧長。 */
const REFERENCE_Y = 0.85;
const BUMPER_Y = 0.4;
const unit = (value: number): number => Math.min(Math.max(value, 0), 1);
/** 轉到 angleRad 時離起點那一邊、離終點那一邊各剩幾成。 */
const sinShare = (angleRad: number): number => Math.sin(angleRad) ** (2 / CORNER_EXPONENT);
const cosShare = (angleRad: number): number => Math.max(Math.cos(angleRad), 0) ** (2 / CORNER_EXPONENT);

interface Outline {
  readonly lengthM: number;
  /** 沿著輪廓走到 u：半寬的幾成、車角的深度還剩幾成。 */
  readonly at: (u: number, yM: number) => readonly [xShare: number, depthShare: number];
  readonly fromX: (xShare: number, yM: number) => number;
  readonly fromDepth: (depthShare: number, yM: number) => number;
  readonly stations: (faces: number, turns: number) => readonly number[];
}

/** 從正中到側面的半圈：正面一段直的，再接車角。cornerShare：車角佔半寬的幾成。 */
function createOutline(halfM: number, cornerShare: (yM: number) => number, depthM: number): Outline {
  const quarter = Math.PI / 2;
  const cornerM = cornerShare(REFERENCE_Y) * halfM;
  const faceM = halfM - cornerM;
  const angles = steps(0, quarter, 200);
  let lengthM = 0;
  const lengths = angles.map((angleRad, index) => {
    const before = angles[index - 1] ?? 0;
    lengthM += Math.hypot(cornerM * (sinShare(angleRad) - sinShare(before)), depthM * (cosShare(angleRad) - cosShare(before)));
    return lengthM;
  });
  /** 遞增的表 from 裡 value 的位置，換到表 to 的同一個位置。 */
  const convert = (value: number, from: readonly number[], to: readonly number[]): number => {
    const next = from.findIndex((entry) => entry > value);
    const [low = 0, high = 0, start = 0, end = 0] = [from[next - 1], from[next], to[next - 1], to[next]];
    return next < 0 ? (to.at(-1) ?? 0) : next === 0 ? (to[0] ?? 0) : start + ((end - start) * (value - low)) / (high - low);
  };
  /** 正面那一段 u 就是離中線多遠；車角在別的高度比較窄或比較寬，剩下的 u 平均分給它。 */
  const flatM = (yM: number): number => (1 - cornerShare(yM)) * halfM;
  const fromAngle = (angleRad: number, yM: number): number => flatM(yM) + (convert(angleRad, angles, lengths) * (faceM + lengthM - flatM(yM))) / lengthM;
  return {
    lengthM: faceM + lengthM,
    at: (u, yM) => {
      const straightM = flatM(yM);
      if (u < straightM) {
        return [u / halfM, 1];
      }
      const angleRad = convert(((u - straightM) * lengthM) / (faceM + lengthM - straightM), lengths, angles);
      return [1 - cornerShare(yM) * (1 - sinShare(angleRad)), cosShare(angleRad)];
    },
    fromX: (xShare, yM) => {
      const pastFlat = (xShare * halfM - flatM(yM)) / (halfM - flatM(yM));
      return pastFlat < 0 ? xShare * halfM : fromAngle(Math.asin(unit(pastFlat) ** (CORNER_EXPONENT / 2)), yM);
    },
    fromDepth: (depthShare, yM) => fromAngle(Math.acos(unit(depthShare) ** (CORNER_EXPONENT / 2)), yM),
    // 車角每一段轉的角度差不多；保險桿的角窄得多，那個高度自己再算一組。
    stations: (faces, turns) =>
      [
        ...(faceM > 0.01 ? steps(0, faceM, faces) : [0]),
        ...([[REFERENCE_Y, turns], [BUMPER_Y, Math.max(turns - 2, 2)]] as const).flatMap(([yM, count]) =>
          steps(0, quarter, count)
            .slice(1, -1)
            .map((turnRad) => fromAngle(Math.atan(((Math.tan(turnRad) * (halfM - flatM(yM))) / depthM) ** (1 / (2 - 2 / CORNER_EXPONENT))), yM)),
        ),
        faceM + lengthM,
      ]
        .sort((a, b) => a - b)
        .filter((u, index, all) => index === 0 || u - (all[index - 1] ?? 0) > 0.014),
  };
}

export function createTallCarShape(spec: TallCarSpec): TallCarShape {
  const { front, rear, flankXM, hoodYM, roofYM, cowlZM, headerZM, screenBulgeM } = spec;
  const shoulderZM = front.faceZM(REFERENCE_Y) + front.cornerZM;
  const rearShoulderZM = (yM: number): number => rear.faceZM(yM) - rear.cornerZM;
  const outlineOf = (end: TallCarEnd, shoulderAt: (yM: number) => number): Outline =>
    createOutline(flankXM(shoulderAt(REFERENCE_Y), REFERENCE_Y), (yM) => unit(end.cornerXM(yM) / flankXM(shoulderAt(yM), yM)), end.cornerZM);
  const nose = outlineOf(front, () => shoulderZM);
  const tail = outlineOf(rear, rearShoulderZM);

  /** 正面離肩線多深；離開中線就少掉弧度的那一點。 */
  const noseDepthM = (xShare: number, yM: number): number => shoulderZM - front.faceZM(yM) - front.bowM * xShare ** 2;
  const tailDepthM = (xShare: number): number => rear.cornerZM - rear.bowM * xShare ** 2;
  /** 由離肩線多遠反推輪廓上的位置：弧度只差一點點，代回去幾次就準。 */
  const solve = (outline: Outline, depthM: (xShare: number) => number, awayM: number, yM: number): number => {
    let u = outline.lengthM;
    for (let pass = 0; pass < 6; pass += 1) {
      u = outline.fromDepth(awayM / depthM(outline.at(u, yM)[0]), yM);
    }
    return u;
  };
  /** 側面往車尾收圓剩下幾成。 */
  const rearShare = (zM: number, yM: number): number => {
    const awayM = zM - rearShoulderZM(yM);
    return awayM <= 0 ? 1 : tail.at(solve(tail, tailDepthM, awayM, yM), yM)[0];
  };

  const topYM = (xM: number, zM: number): number => {
    const [cowlM, headerM] = [cowlZM(xM), headerZM(xM)];
    if (zM < cowlM) {
      return hoodYM(xM, zM);
    }
    if (zM < headerM) {
      const t = (zM - cowlM) / (headerM - cowlM);
      return hoodYM(xM, cowlM) * (1 - t) + roofYM(xM, headerM) * t + 4 * screenBulgeM * t * (1 - t);
    }
    return roofYM(xM, zM);
  };

  const screenM = Math.hypot(headerZM(0) - cowlZM(0), roofYM(0, headerZM(0)) - hoodYM(0, cowlZM(0)));

  return {
    ...spec,
    shoulderZM,
    screenM,
    onHull: alongNormal((u, yM) => {
      const pastM = Math.abs(u) - nose.lengthM;
      if (pastM >= 0) {
        const zM = shoulderZM + pastM;
        return [Math.sign(u) * flankXM(zM, yM) * rearShare(zM, yM), yM, zM];
      }
      const [xShare, depthShare] = nose.at(Math.abs(u), yM);
      const zM = shoulderZM - noseDepthM(xShare, yM) * depthShare;
      return [Math.sign(u) * flankXM(zM, yM) * xShare, yM, zM];
    }),
    hullAtZ: (zM, yM) => (zM >= shoulderZM ? nose.lengthM + zM - shoulderZM : solve(nose, (xShare) => noseDepthM(xShare, yM), shoulderZM - zM, yM)),
    hullAtX: (xM, yM) => Math.sign(xM) * nose.fromX(Math.abs(xM) / flankXM(shoulderZM, yM), yM),
    onTail: alongNormal((u, yM) => {
      const [xShare, depthShare] = tail.at(Math.abs(u), yM);
      const zM = rearShoulderZM(yM) + tailDepthM(xShare) * depthShare - Math.max(Math.abs(u) - tail.lengthM, 0);
      return [Math.sign(u) * flankXM(zM, yM) * xShare, yM, zM];
    }),
    tailAtZ: (zM, yM) => {
      const awayM = zM - rearShoulderZM(yM);
      return awayM < 0 ? tail.lengthM - awayM : solve(tail, tailDepthM, awayM, yM);
    },
    tailAtX: (xM, yM) => Math.sign(xM) * tail.fromX(Math.abs(xM) / flankXM(rearShoulderZM(yM), yM), yM),
    noseStations: nose.stations,
    tailStations: tail.stations,
    topYM,
    onTop: alongNormal((xM, zM) => [xM, topYM(xM, zM), zM]),
    onHood: alongNormal((xM, zM) => [xM, hoodYM(xM, zM), zM]),
    onScreen: alongNormal((xM, upM) => {
      const zM = cowlZM(xM) + ((headerZM(xM) - cowlZM(xM)) * upM) / screenM;
      return [xM, topYM(xM, zM), zM];
    }, 0.01),
  };
}
