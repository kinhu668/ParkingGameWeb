// 4-3 停車場北邊的砂岩山壁：街從中間切過去，東邊在停車場後面、西邊往沙灘延伸，兩邊在街的盡頭接起來。
// 一條腳線配一個斷面：腳線的每一點往山裡走出一排點，由下往上是崩積的土坡、一層一層的砂岩、紅褐色的階地土、長草的崖頂；
// 沖蝕溝把那一排往裡推。崖頂是平的（濱海階地），房子蓋在上面。座標是關卡的英尺，高度從柏油算起。
import { BufferAttribute, CatmullRomCurve3, ShapeUtils, Vector2, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleDetail } from '../render/quality';
import { sheet } from './beachKit';
import { WALK_WEST, noise, ramp, sandHeight } from './beachProfile';
import { SAND } from './beachSand';
import { lerp, mixed, shade } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { meshOf } from './tubes';

/** 崖頂多高。 */
export const PLATEAU = 37.8;

/** 圓角上的點：0 度朝東、90 度朝南。 */
const corner = ([x, z]: Spot, radius: number, from: number, to: number): Spot[] =>
  spread(from, to, 6).map((degrees): Spot => [x + radius * Math.cos((degrees * Math.PI) / 180), z + radius * Math.sin((degrees * Math.PI) / 180)]);

/** 街口兩個轉角的圓心與腳線的半徑，與街的盡頭（山壁繞過去）。 */
const WEST_TURN = { center: [-163.6, -60.5], radius: 41.5 } as const;
const EAST_TURN = { center: [-22.5, -86.6], radius: 43.7 } as const;
const STREET_HEAD = { center: [-94.15, -385], radius: 27.95 } as const;

/** 崖頂往北做到霧裡看不見的地方。 */
const NORTH = -1300;

/** 腳線：從西邊的海灘走到東邊的岬角，山都在左手邊。 */
const TOES: readonly Spot[] = [
  [-1300, 64], [-950, 50], [-700, 34], [-540, 18], [-420, 7], [-340, -1], [-280, -7], [-230, -13], [-188, -17.8],
  ...corner(WEST_TURN.center, WEST_TURN.radius, 90, 0),
  [-122.1, -90], [-122.1, -140], [-122.1, -200], [-122.1, -290], [-122.1, -360],
  ...corner(STREET_HEAD.center, STREET_HEAD.radius, 180, 360),
  [-66.2, -360], [-66.2, -290], [-66.2, -200], [-66.2, -150], [-66.2, -110],
  ...corner(EAST_TURN.center, EAST_TURN.radius, 180, 90),
  [10, -42.9], [45, -42.9], [80, -42.9], [118, -42.9], [150, -40], [185, -33], [222, -22], [262, -11], [300, -2], [345, 9], [390, 23], [440, 45], [480, 70], [530, 104],
];

/** 擋土牆從哪裡到哪裡（沿著東邊那一塊的腳線）；牆後面是一條平台，水溝在上面。兩頭各兩格，土與牆一起矮下去。 */
export const WALL = { from: [-61, -66], to: [121, -42.9] } as const;

/**
 * 斷面，由山腳往上：離腳線多遠、多高（有擋土牆的那一段另一個高度）、多像岩石、沖蝕溝推它多少、硬岩層往外突出多少。
 * 三道硬的岩層各兩排：下緣往外突，上緣退回來。
 */
const SECTION = [
  { away: 0.1, y: 0.95, bench: 3.3, rock: 0, push: 0, lip: 0 },
  { away: 1.9, y: 1.7, bench: 2.7, rock: 0, push: 0, lip: 0 },
  { away: 4.4, y: 3.2, bench: 3.5, rock: 0, push: -0.05, lip: 0 },
  { away: 7.6, y: 5.6, bench: 5.6, rock: 0, push: -0.15, lip: 0 },
  { away: 11, y: 8.5, bench: 8.5, rock: 0.1, push: 0.1, lip: 0 },
  { away: 13.6, y: 11, bench: 11, rock: 0.75, push: 0.35, lip: 0 },
  { away: 14.6, y: 12.8, bench: 12.8, rock: 1, push: 0.5, lip: 0 },
  { away: 15.3, y: 15.4, bench: 15.4, rock: 1, push: 0.58, lip: 0 },
  { away: 15, y: 15.9, bench: 15.9, rock: 1, push: 0.58, lip: 1.3 },
  { away: 16.2, y: 16.7, bench: 16.7, rock: 1, push: 0.62, lip: 0.8 },
  { away: 16.9, y: 19.6, bench: 19.6, rock: 1, push: 0.7, lip: 0 },
  { away: 16.7, y: 20.1, bench: 20.1, rock: 1, push: 0.7, lip: 1 },
  { away: 17.9, y: 20.8, bench: 20.8, rock: 1, push: 0.74, lip: 0.5 },
  { away: 18.8, y: 23.8, bench: 23.8, rock: 1, push: 0.82, lip: 0 },
  { away: 18.6, y: 24.4, bench: 24.4, rock: 1, push: 0.82, lip: 1.6 },
  { away: 20.4, y: 25.3, bench: 25.3, rock: 1, push: 0.86, lip: 0.9 },
  { away: 21.8, y: 28, bench: 28, rock: 0.85, push: 0.95, lip: 0 },
  { away: 23.3, y: 30.6, bench: 30.6, rock: 0.7, push: 1, lip: 0 },
  { away: 24.7, y: 33.4, bench: 33.4, rock: 0.65, push: 1, lip: 0 },
  { away: 25.8, y: 35.8, bench: 35.8, rock: 0.55, push: 1, lip: 0.3 },
  { away: 26.6, y: 36.9, bench: 36.9, rock: 0.1, push: 1, lip: 0.9 },
  { away: 28.8, y: 37.5, bench: 37.5, rock: 0, push: 1, lip: 0.5 },
  { away: 35, y: PLATEAU, bench: PLATEAU, rock: 0, push: 0.65, lip: 0 },
] as const;

/** 腳線上的一點：沿著走了多遠、在哪裡、往山裡的方向。 */
interface Station {
  readonly u: number;
  readonly toe: Spot;
  readonly inward: Spot;
  /** 那一排點，由外（鋪面的邊）往上到崖頂；離腳線多遠與多高。 */
  readonly column: readonly ColumnPoint[];
}

interface ColumnPoint {
  readonly away: number;
  readonly y: number;
  /** 多像岩石：0 是土，1 是裸露的砂岩。 */
  readonly rock: number;
  /** 太陽照得到多少（0 到 1）。 */
  readonly sun: number;
  readonly color: number;
}

export interface Cliff {
  /** 山壁與崖頂的網格；貼圖座標給 beachBluffRock.ts 用。 */
  readonly surface: BufferGeometry;
  readonly length: number;
  /** 沿著腳線走了 u 的那一點，往山裡 away 英尺。 */
  readonly spot: (u: number, away: number) => Spot;
  /** 平面上的這一點離腳線的起點多遠。 */
  readonly along: (x: number, z: number) => number;
  /** 山壁的面在平面上這一點多高。 */
  readonly heightAt: (x: number, z: number) => number;
  /** 斷面上的一點（level 是第幾排，可以在兩排中間）、那裡的法線、多像岩石與太陽：種東西用。 */
  readonly on: (u: number, level: number) => CliffSpot;
}

export interface CliffSpot {
  readonly at: Vector3;
  readonly normal: Vector3;
  readonly rock: number;
  readonly sun: number;
}

/** 土、砂岩、階地土、崖頂的草、冰花底下。 */
const [TALUS, BUFF, PALE, OCHRE, TERRACE, TURF, ICE_BED] = [0x8d7450, 0xb99c70, 0xc9b48c, 0xa98352, 0x9a6c45, 0x7e7a4a, 0x666541];

/** 冰花長不長在這裡（0 到 1）：土坡上一大片一大片的，還有從崖頂垂下來的。山壁的底色與植物（beachBluffPlants.ts）看同一份。 */
export const iceCover = (u: number, y: number): number => ramp(0.47, 0.56, 0.72 * noise(u / 27, y / 13, 301) + 0.28 * noise(u / 6, y / 4, 302));

/** 尖尖的一道一道，1 是溝底。 */
const ridge = (at: number, seed: number): number => 1 - Math.abs(2 * noise(at, 0.5, seed) - 1);

/** 從山腳往外走多遠會碰到一條直線；碰不到是無限遠。 */
function reachTo(line: number, toe: number, inward: number): number {
  const far = (toe - line) / inward;
  return far > 0 ? far : Infinity;
}

/** 太陽在西邊偏南：水平的方向，與仰角的正切。 */
const SUN = { x: -0.99, z: 0.14, rise: 0.727 } as const;

/** 一般的斷面：從腳線往裡走，土有多高；四分之一呎一格。 */
const PROFILE = spread(0, 40, 160).map((away) => {
  const next = SECTION.findIndex((row) => row.away > away);
  const [low, high] = [SECTION[next - 1], SECTION[next]];
  return low === undefined || high === undefined ? (next === 0 ? 0 : PLATEAU) : lerp(low.y, high.y, (away - low.away) / (high.away - low.away));
});

/**
 * 背著太陽的那一面（對街的山壁朝東）整片在自己的影子裡；陰影貼圖只管停車場附近，其他地方靠這個：往太陽的方向走，看光線有沒有碰到土。
 * @param bend 腳線往外彎得多急（1 ÷ 半徑）：轉角上往裡走沒多深就又出來了，山腳照樣曬得到
 */
function sunOn([x, z]: Spot, bend: number, away: number, y: number): number {
  const into = SUN.x * x + SUN.z * z;
  if (into < 0.05) {
    return 1;
  }
  const over = [4, 8, 13, 19, 26, 34, 43].map((far) => {
    const deep = away + into * far - 0.5 * bend * (1 - into * into) * far * far;
    return y + far * SUN.rise - (PROFILE[Math.min(160, Math.max(0, Math.round(deep * 4)))] ?? 0);
  });
  return ramp(-1.5, 1.5, Math.min(...over));
}

function columnAt(u: number, toe: Spot, inward: Spot, gap: number): Station['column'] {
  const seed = 100;
  const east = toe[0] > STREET_HEAD.center[0];
  const turning = Math.max(...[WEST_TURN, EAST_TURN].map(({ center: [x, z], radius }) => ramp(radius + 8, radius + 1, Math.hypot(toe[0] - x, toe[1] - z))));
  // 大的沖蝕溝不開在轉角上：那裡的崖頂已經很窄。
  const gully = (1 - turning) * ridge(u / 47, seed) ** 4;
  const cut = 11 * gully + 3 * ridge(u / 13.5, seed + 1) ** 3;
  // 有的地方整片滑下來了：沒有岩層，是一面長滿植物的土坡。
  const slump = (1 - 0.6 * turning) * ramp(0.52, 0.74, noise(u / 58, 5.5, seed + 15));
  const fine = ramp(7, 3, gap);
  const tall = 2.6 * (noise(u / 95, 2.5, seed + 2) - 0.5);
  const walled = east ? Math.min(ramp(WALL.from[1] + 2, WALL.from[1] + 12, toe[1]), ramp(WALL.to[0] - 2, WALL.to[0] - 15, toe[0])) : 0;
  // 山腳外面的一條地：做到街邊的人行道、停車場的花圃為止；其他地方埋進沙裡。
  const reach = east ? Math.min(reachTo(-67.95, toe[0], inward[0]), reachTo(-42.1, toe[1], inward[1])) : reachTo(WALK_WEST - 0.05, toe[0], inward[0]);
  const paved = east ? toe[0] < 76 : reach < 5;
  const out = paved ? reach : 4;
  const edge = paved ? 0.47 : sandHeight(toe[0] - inward[0] * out, toe[1] - inward[1] * out) - 1.4;
  // 沙灘那一邊，風把沙吹上坡腳：顏色慢慢過去，不是一條線。
  const blown = (y: number): number => (paved ? 0 : 0.9 * ramp(3.4, 0.6, y - edge - 1.4 + 2.2 * (noise(u / 7, 3.5, seed + 17) - 0.5)));
  const bend = turning / WEST_TURN.radius;
  const apron = [0, 0.4, 0.75, 1].map((t) => ({
    // 有擋土牆的地方退到木板後面。
    away: -lerp(out, lerp(0.5, -0.1, walled), t),
    y: lerp(edge, lerp(0.8, 0.55, walled), t) + 0.3 * t * (1 - t) * noise(u / 5, t * 3, seed + 3),
    rock: 0,
    sun: sunOn(inward, bend, 0, 1),
    color: mixed(mixed(mixed(TALUS, TURF, 0.35 + 0.4 * noise(u / 9, t, seed + 4)), ICE_BED, 0.5 * iceCover(u, t)), SAND, blown(1)),
  }));
  return [
    ...apron,
    ...SECTION.map(({ away: nominal, y, bench, rock: bare, push, lip }) => {
      const rock = bare * (1 - 0.85 * slump);
      const away = y > 3.2 && y < 37 ? lerp(nominal, 4.4 + 0.8 * (y - 3.2), slump) : nominal;
      const flutes = rock * (2 * (noise(u / 6.4, y / 26, seed + 5) - 0.5) + 1.1 * fine * (noise(u / 2.7, y / 9, seed + 6) - 0.5));
      const broad = Math.min(1, away / 14) * 5 * (noise(u / 33, y / 50, seed + 7) - 0.5);
      // 岩層一段一段地斷掉，不是一圈完整的蛋糕邊。
      const ledge = lip * (1 - slump) * Math.max(0, 1.9 * noise(u / 12, y, seed + 8) - 0.45) * (0.5 + fine * noise(u / 2.9, y * 3, seed + 16));
      const lumps = 1.1 * (1 - rock) * ramp(2, 5, y) * ramp(37, 33, y) * (noise(u / 7, y / 4, seed + 9) - 0.5);
      const bed = mixed(BUFF, noise(y / 3.1, 0.5, 90) < 0.5 ? PALE : OCHRE, 0.75 * noise(u / 40, y / 3.1, seed + 11));
      const stone = mixed(bed, TERRACE, ramp(26, 31, y));
      const soil = mixed(mixed(TALUS, TURF, y > 34 ? 1 : 0.2 + 0.6 * noise(u / 11, y / 5, seed + 12)), ICE_BED, 0.5 * iceCover(u, y));
      const dirt = mixed(soil, SAND, blown(y));
      // 岩層突出來的下面、沖蝕溝的底比較暗。
      const hollow = 1 - 0.3 * ramp(0.2, 1, gully) * push - (rock > 0.9 && lip === 0 && y > 13 ? 0.14 : 0);
      const back = away + cut * push + flutes + broad - ledge;
      return {
        away: back,
        y: y === PLATEAU ? y : lerp(y, bench, walled) + tall * ramp(24, 34, y) * ramp(PLATEAU, 36, y) + lumps + 1.2 * (noise(u / 60, 1.5, seed + 13) - 0.5) * ramp(8, 13, y) * ramp(36, 30, y),
        rock,
        sun: sunOn(inward, bend, back, y),
        color: shade(mixed(dirt, stone, rock), hollow * (0.92 + 0.16 * noise(u / 4, y / 3, seed + 14))),
      };
    }),
  ];
}

export function bluffTerrain(detail: VehicleDetail): Cliff {
  const curve = new CatmullRomCurve3(TOES.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 1500;
  const length = curve.getLength();
  const stationAt = (u: number, gap: number): Station => {
    const [point, tangent] = [curve.getPointAt(u / length), curve.getTangentAt(u / length)];
    const [toe, inward]: [Spot, Spot] = [[point.x, point.z], [tangent.z, -tangent.x]];
    return { u, toe, inward, column: columnAt(u, toe, inward, gap) };
  };
  const stations: Station[] = [];
  // 停車場附近切得密，越遠越疏。
  const step = detail === 'high' ? 2.8 : 6.5;
  for (let u = 0; u < length - step; ) {
    const { x, z } = curve.getPointAt(u / length);
    // 街的盡頭轉得急，不能太疏。
    const gap = Math.min(z < -340 ? 15 : 60, step * (1 + Math.max(0, Math.hypot(x + 40, z + 40) - 165) / 36));
    stations.push(stationAt(u, gap));
    u += gap;
  }
  stations.push(stationAt(length, step));

  const levels = stations[0]?.column.length ?? 0;
  const pointOn = ({ toe, inward, column }: Station, level: number): Vector3 => {
    const { away, y } = column[level] ?? { away: 0, y: 0 };
    return new Vector3(toe[0] + inward[0] * away, y, toe[1] + inward[1] * away);
  };
  // 由崖頂往下排：排往外、欄順著腳線走，面才朝外。
  const order = spread(levels - 1, 0, levels - 1);
  const face = sheet(order.map((level) => stations.map((station) => pointOn(station, level))), (row, index) => stations[index]?.column[order[row] ?? 0]?.color ?? 0);
  const uv = face.getAttribute('uv');
  // 貼圖順著坡面走：從山腳往上量了多遠，陡的地方才不會拉長。
  for (const [index, station] of stations.entries()) {
    let climbed = 0;
    for (let level = 0; level < levels; level += 1) {
      climbed += level === 0 ? 0 : pointOn(station, level).distanceTo(pointOn(station, level - 1));
      uv.setXY((levels - 1 - level) * stations.length + index, station.u, climbed);
    }
  }
  face.setAttribute('bare', new BufferAttribute(new Float32Array(order.flatMap((level) => stations.flatMap(({ column }) => [column[level]?.rock ?? 0, column[level]?.sun ?? 1]))), 2));
  const normals = face.getAttribute('normal');

  /** 平面上的一點落在哪兩排中間，離腳線多遠。 */
  const locate = (x: number, z: number): { readonly index: number; readonly t: number; readonly away: number } => {
    const ahead = ({ toe, inward }: Station): number => -(x - toe[0]) * inward[1] + (z - toe[1]) * inward[0];
    let best = { index: 0, t: 0, away: Infinity };
    for (let index = 0; index + 1 < stations.length; index += 1) {
      const [here, next] = [stations[index], stations[index + 1]];
      if (here === undefined || next === undefined) {
        continue;
      }
      const [a, b] = [ahead(here), ahead(next)];
      if (a >= 0 && b <= 0 && a - b > 0) {
        const t = a / (a - b);
        const depth = ({ toe, inward }: Station): number => (x - toe[0]) * inward[0] + (z - toe[1]) * inward[1];
        const away = lerp(depth(here), depth(next), t);
        if (Math.abs(away) < Math.abs(best.away)) {
          best = { index, t, away };
        }
      }
    }
    return best;
  };
  const heightOn = ({ column }: Station, away: number): number => {
    const next = column.findIndex((point) => point.away > away);
    const [low, high] = [column[next - 1], column[next]];
    return low === undefined || high === undefined ? (next === 0 ? (column[0]?.y ?? 0) : PLATEAU) : lerp(low.y, high.y, (away - low.away) / (high.away - low.away));
  };
  return {
    surface: mergeGeometries([face, plateau(stations.map((station) => pointOn(station, levels - 1)))]),
    length,
    spot: (u, away) => {
      const { toe, inward } = stationAt(Math.min(length, Math.max(0, u)), step);
      return [toe[0] + inward[0] * away, toe[1] + inward[1] * away];
    },
    along: (x, z) => {
      const { index, t } = locate(x, z);
      return lerp(stations[index]?.u ?? 0, stations[index + 1]?.u ?? 0, t);
    },
    heightAt: (x, z) => {
      const { index, t, away } = locate(x, z);
      const [here, next] = [stations[index], stations[index + 1]];
      return here === undefined || next === undefined ? PLATEAU : lerp(heightOn(here, away), heightOn(next, away), t);
    },
    on: (u, level) => {
      const next = Math.max(1, stations.findIndex((station) => station.u >= u));
      const [here, there] = [stations[next - 1], stations[next]];
      const [low, high] = [Math.floor(level), Math.min(levels - 1, Math.floor(level) + 1)];
      if (here === undefined || there === undefined) {
        return { at: new Vector3(), normal: new Vector3(0, 1, 0), rock: 0, sun: 1 };
      }
      const t = (u - here.u) / (there.u - here.u);
      const row = (which: number): Vector3 => pointOn(here, which).lerp(pointOn(there, which), t);
      const vertex = (levels - 1 - low) * stations.length + next - 1;
      return { at: row(low).lerp(row(high), level - low), normal: new Vector3(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex)), rock: here.column[low]?.rock ?? 0, sun: here.column[low]?.sun ?? 1 };
    },
  };
}

/** 崖頂：山壁最上面那一排圍起來的一片，往北到看不見的地方。 */
function plateau(crest: readonly Vector3[]): BufferGeometry {
  const rim = [...crest, new Vector3(640, PLATEAU, NORTH), new Vector3(-1300, PLATEAU, NORTH)];
  const triangles = ShapeUtils.triangulateShape(rim.map(({ x, z }) => new Vector2(x, z)), []);
  // 三角形的方向不一定：統一讓它朝上。
  const indices = triangles.flatMap(([a = 0, b = 0, c = 0]) => {
    const [p, q, r] = [rim[a], rim[b], rim[c]];
    const down = p !== undefined && q !== undefined && r !== undefined && (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x) > 0;
    return down ? [a, c, b] : [a, b, c];
  });
  const top = meshOf(rim.flatMap((point) => point.toArray()), rim.flatMap(() => [0, 1, 0]), indices, shade(TURF, 1.04));
  const uv = top.getAttribute('uv');
  rim.forEach(({ x, z }, index) => uv.setXY(index, x, z));
  return top.setAttribute('bare', new BufferAttribute(new Float32Array(rim.flatMap(() => [0, 1])), 2));
}
