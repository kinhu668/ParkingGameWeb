// 全尺寸休旅車的車頭：上下兩層蜂巢網的水箱罩、上下疊的頭燈、保險桿裡一整條黑的與霧燈。
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import type { FlatKnot } from '../hero/panels';
import { stud } from '../hero/parts';
import { FRONT_VIEW } from '../hero/surface';
import { chip, lightBar, projector, slats, well } from './lamps';
import { StreetSkin } from './skin';
import { NOSE_WALL, type SuvLines } from './suvLines';
import { suvField } from './suvShape';

const LAMP_DEPTH_M = 0.045;
const GRILLE_DEPTH_M = 0.06;
/** 上面那顆投射燈的位置、半徑；下面那顆方的反射碗的四個角。 */
const PROJECTOR = { at: [0.795, 1.046, -2.31], radiusM: 0.043 } as const;
const REFLECTOR = [[0.69, 0.836, -2.46], [0.838, 0.85, -2.3], [0.845, 0.95, -2.28], [0.705, 0.95, -2.43]] as const;

export function buildSuvNose(skin: StreetSkin, lines: SuvLines, body: Buckets<HeroPart>): void {
  const flat = (p: readonly [number, number, number]): FlatKnot => skin.near(NOSE_WALL, p)[0]!;
  const ring = projector(suvField, skin, body, NOSE_WALL, flat(PROJECTOR.at), PROJECTOR.radiusM, LAMP_DEPTH_M);
  const dish = reflector(skin, body);
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'gloss', 'smoke', [ring, dish]);
  // 上緣是水箱罩的鍍鉻橫條接過來的；下緣一條白的光條；兩層中間也有一條。
  lightBar(skin, body.of('chrome'), lines.lampTop, 0.002, 0.02, LAMP_DEPTH_M);
  lightBar(skin, body.of('headlight'), lines.lampLow, 0.01, 0.011, LAMP_DEPTH_M);
  const shelf = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.69, 0.972, -2.43], [0.86, 0.974, -2.27], [0.9, 1, -2.17], [0.9, 1.01, -2.17], [0.85, 0.987, -2.28], [0.69, 0.985, -2.43]), 0.002);
  chip(skin, body.of('headlight'), NOSE_WALL, shelf, 0.012);
  // 兩個尾端的琥珀色方向燈。
  const ambers = [
    [[0.93, 1.083, -2.03], [0.94, 1.057, -2.045], [0.93, 1.032, -2.1], [0.905, 1.024, -2.16], [0.91, 1.083, -2.12]],
    [[0.936, 0.87, -2.115], [0.925, 0.855, -2.15], [0.885, 0.836, -2.26], [0.878, 0.88, -2.25]],
  ] as const;
  for (const corners of ambers) {
    chip(skin, body.of('indicator'), NOSE_WALL, skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, ...corners), 0.004), 0.01);
  }

  lines.grille.forEach((frame, i) => {
    const opening = lines.grilleOpenings[i]!;
    skin.panel(body.of('chrome'), body.of('dark'), FRONT_VIEW, frame, [{ loop: opening, edge: 0.012 }], 0.004);
    well(skin, body, FRONT_VIEW, opening, GRILLE_DEPTH_M, 'gloss', 'dark');
  });
  well(skin, body, FRONT_VIEW, lines.grilleSlot, 0.03, 'gloss', 'dark');
  honeycomb(skin, body.of('trim'), [0.985, 1.086], 0.57);
  honeycomb(skin, body.of('trim'), [0.732, 0.897], 0.54);

  well(skin, body, NOSE_WALL, lines.intake, 0.03, 'trim', 'trim');
  slats(skin, body.of('gloss'), NOSE_WALL, (skin.fine ? [0.487, 0.52] : [0.504]).map((v) => ({ v, from: 0.2, to: 0.63 })), 0.009, 0.014, 0.014);
  const fog = skin.polygon(NOSE_WALL, [[0.68, 0.475], [0.81, 0.475], [0.81, 0.535], [0.68, 0.535]], 0.012);
  skin.border(body.of('chrome'), fog, [[0, 0.012, 0], [-0.007, 0.012, 0], [-0.008, 0.03, 80]]);
  chip(skin, body.of('headlight'), NOSE_WALL, fog, 0.014);
}

/** 下層的近光燈：窩底上一個方的鍍鉻碗，底下坐一顆燈泡。回傳窩底要留的洞。 */
function reflector(skin: StreetSkin, body: Buckets<HeroPart>): ReturnType<StreetSkin['polygon']> {
  const floor = StreetSkin.forLamps(suvField, skin.fine ? 'high' : 'low', LAMP_DEPTH_M);
  const rim = floor.polygon(NOSE_WALL, floor.near(NOSE_WALL, ...REFLECTOR), 0.012);
  if (!skin.fine) {
    floor.fill(body.of('headlight'), NOSE_WALL, rim, [], 0.006, -0.004);
    return rim;
  }
  floor.border(body.of('chrome'), rim, [[0.005, 0.002, -60], [0.004, -0.012, 0], [0.001, -0.012, 40], [0, 0, 90]]);
  bowl(body.of('chrome'), rim, 0.001, 0.035);
  const middle = floor.near(NOSE_WALL, [0.828, 0.9, -2.38])[0]!;
  const { x, y, z, nx, ny, nz } = floor.spot(NOSE_WALL, ...middle);
  stud(body.of('headlight'), { x: x - 0.03 * nx, y: y - 0.03 * ny, z: z - 0.03 * nz, nx, ny, nz }, 0.03, 0.026, 10);
  return rim;
}

/**
 * 蜂巢網（扁的六角形）：一排一排的鋸齒，加上連著上下兩排的短邊。網子在開口後面，
 * 超出開口的部分被水箱罩的鍍鉻面擋住，所以不必裁。
 */
function honeycomb(skin: StreetSkin, bucket: Bucket, [low, high]: readonly [number, number], halfM: number): void {
  const rows = Math.round((high - low) / (skin.fine ? 0.045 : 0.09));
  const tall = (high - low) / rows;
  const wide = halfM / Math.round(halfM / (skin.fine ? 0.113 : 0.36));
  const at = (x: number, y: number): Point => {
    const p = skin.spot(FRONT_VIEW, x, y);
    return [x, y, p.z + 0.02];
  };
  // 六角形左右的尖角伸進隔壁兩欄的中間：每半格一個節點，奇偶欄錯開半排。
  const columns = Math.round((2 * halfM) / wide);
  for (let i = 0; i < columns; i += 1) {
    for (let row = 0; row <= rows; row += 1) {
      const y = low + tall * (row + (i % 2 === 0 ? 0 : 0.5));
      if (y > high + 0.01) {
        continue;
      }
      const [from, to] = [(i + 0.18) * (wide / 2), (i + 0.82) * (wide / 2)];
      strut(bucket, at(from, y), at(to, y), skin.fine);
      for (const aside of [-0.5, 0.5]) {
        strut(bucket, at(to, y), at(to + 0.36 * (wide / 2), y + aside * tall), skin.fine);
      }
    }
  }
}

/** 網子的一根：正面與朝上、照得到天光的那一側。low 只有正面。 */
function strut(bucket: Bucket, a: Point, b: Point, fine: boolean): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [(-0.0032 * (b[1] - a[1])) / long, (0.0032 * (b[0] - a[0])) / long];
  const edge = (p: Point, side: number, back: number): Point => [p[0] + side * nx, p[1] + side * ny, p[2] + back];
  bucket.flat(edge(a, -1, 0), edge(a, 1, 0), edge(b, 1, 0), edge(b, -1, 0));
  if (fine) {
    bucket.flat(edge(a, 1, 0), edge(a, 1.5, 0.014), edge(b, 1.5, 0.014), edge(b, 1, 0));
  }
}
