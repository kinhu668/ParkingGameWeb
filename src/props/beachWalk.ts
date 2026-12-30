// 4-3 木棧道靠沙灘的那一邊：收邊的厚木板、一段一段的木欄杆、下到沙灘的步道（木條串的、藍色的無障礙墊、往山壁樓梯的一條）、風吹上來的沙。
// 木棧道的板面是遊戲畫的（beach.ts 的場地）。座標是關卡的英尺；高度問 ground（沙面網格的高度）。
import { BufferAttribute, CatmullRomCurve3, Color, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { grain, timber } from './backyardHouses';
import { crisp, sheet, type BeachParts } from './beachKit';
import { BOARDWALK, PATHS_X, noise, ramp } from './beachProfile';
import { SAND } from './beachSand';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { block, cylinder, mixed, only, shade } from './partShapes';
import { spread } from './plazaStores';
import { panel } from './storefrontKit';

type Ground = (x: number, z: number) => number;

const TIMBER = 0x86745c;
/** 套件的水痕材質（storefrontKit.ts 的 stains）的顏色。 */
const STAIN = 0x2e281f;
const { west, east, south } = BOARDWALK;
/** 欄杆的三段（圖上的）；中間的兩個缺口是步道，西邊是救生車下沙灘的路。 */
const FENCES = [[-66, -16], [0, 48], [60, 117.4]] as const;
/** 步道的中心：木條的、藍色墊子的。 */
const [SLATS_X, MAT_X] = PATHS_X;
/** 從木棧道的西端到山壁樓梯（beachBluffStair.ts）腳下的步道。 */
const TO_STAIR = [[-126.4, 24.4], [-135, 21], [-144, 9], [-148.6, -7], [-145.4, -19.6]] as const;

export function boardwalkEdge(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  const rng = createRng(0x5eed);
  edging(parts, detail, rng);
  FENCES.forEach((span) => fence(parts, span, ground, detail, rng));
  slatPath(parts, [[SLATS_X, south + 0.3], [SLATS_X, 48], [SLATS_X, 64.5]], ground, detail, rng);
  slatPath(parts, TO_STAIR, ground, detail, rng);
  accessMat(parts, ground, detail);
  for (const [x, half, deep] of [[SLATS_X, 9.5, 6.4], [MAT_X, 8.5, 6.8], [-41, 10, 2.6], [23, 8, 2.2], [88, 13, 2.8], [-96, 19, 6]] as const) {
    parts.stains.push(drift(x, half, deep, detail));
  }
}

/** 收邊：板面上順著邊的一條寬木板、外面的封邊板；一根一根接，長短不一。 */
function edging(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const top = CURB_HEIGHT_FT + 0.035;
  for (let x: number = west; x < east - 0.1; ) {
    const next = x + (detail === 'high' ? 9 + 6 * rng() : 40);
    const to = east - next < 4 ? east : next;
    parts.wood.push(
      timber([x + 0.02, to - 0.02], [CURB_HEIGHT_FT - 0.05, top], [south - 0.62, south + 0.02], TIMBER, rng, 'up', 'back', 'left', 'right'),
      timber([x + 0.01, to - 0.01], [-0.4, top - 0.01], [south + 0.03, south + 0.2], shade(TIMBER, 0.86), rng, 'front', 'up'),
    );
    x = to;
  }
  // 兩端：板子的端面收在一根橫木裡。
  for (const [x, from] of [[west - 0.2, 17.4], [east + 0.02, 17.85]] as const) {
    parts.wood.push(timber([x, x + 0.18], [-0.4, top], [from, south + 0.2], shade(TIMBER, 0.9), rng, 'up', 'left', 'right', 'front', 'back'));
  }
}

/** 一段欄杆：六吋見方的柱子（頂上削成斜的）、兩道橫木用螺栓鎖在柱子朝路的這一面。 */
function fence(parts: BeachParts, [from, to]: readonly [number, number], ground: Ground, detail: VehicleDetail, rng: Rng): void {
  const posts = spread(from + 0.25, to - 0.25, Math.round((to - from) / 8.2));
  const z = south + 0.48;
  const high = detail === 'high';
  for (const x of posts) {
    const color = shade(TIMBER, 0.86 + 0.22 * rng());
    const top = 2.96 + 0.05 * rng();
    const lean = (rng() - 0.5) * 0.03;
    const post = only(block(-0.23, 0.23, ground(x, z) - 0.5, top, -0.23, 0.23, color), 'front', 'back', 'left', 'right');
    const cap = cylinder(0.05, 0.326, 0.1, 0, 0, 0, shade(color, 1.08), 4).rotateY(Math.PI / 4).translate(0, top, 0);
    parts.wood.push(...[post, cap].map((piece) => grain(piece, Math.PI / 2, rng).rotateZ(lean).translate(x, 0, z)));
  }
  posts.slice(1).forEach((right, index) => {
    const left = posts[index] ?? right;
    for (const y of [1.42, 2.4]) {
      // 每一根都不完全水平，也不完全一樣長。
      const [tip, jog] = [(rng() - 0.5) * 0.008, (rng() - 0.5) * 0.04];
      const middle = (left + right) / 2;
      const half = (right - left) / 2 - 0.015;
      const rail = timber([-half, half], [0, 0.46], [-0.07, 0.07], shade(TIMBER, 1.04), rng);
      parts.wood.push(rail.rotateZ(tip).translate(middle, y + jog, z - 0.31));
      if (high) {
        for (const x of [left + 0.12, right - 0.12]) {
          parts.metal.push(...[0.13, 0.33].map((up) => panel(-0.035, 0.035, 0, 0.07, 0, 0x5a4a3e).rotateY(Math.PI).translate(x, y + jog + up - 0.035, z - 0.385)));
        }
      }
    }
  });
}

/** 木條串成的步道，沿著 route 彎：一條一條鋪在沙上，歪歪的，有幾處被沙蓋掉一半。 */
function slatPath(parts: BeachParts, route: readonly (readonly [number, number])[], ground: Ground, detail: VehicleDetail, rng: Rng): void {
  const [step, wide] = detail === 'high' ? [0.47, 0.37] : [1.4, 1.2];
  const curve = new CatmullRomCurve3(route.map(([x, z]) => new Vector3(x, 0, z)));
  const long = curve.getLength();
  const height = ({ x, z }: Vector3): number => ground(x, z);
  for (let along = 0; along < long; along += step) {
    const [middle, ahead] = [curve.getPointAt(along / long), curve.getTangentAt(along / long)];
    const rise = height(middle.clone().addScaledVector(ahead, 0.4)) - height(middle.clone().addScaledVector(ahead, -0.4));
    const buried = 0.13 * ramp(0.62, 0.8, noise((along + middle.x) / 3.1, 7.5, 33)) + 0.09 * ramp(long - 7, long, along);
    const slat = timber([-2.3, 2.3], [-0.06, 0.05], [-wide / 2, wide / 2], 0x94805f, rng, 'up', 'left', 'right', 'back', 'front');
    parts.wood.push(slat.rotateX(-Math.atan2(rise, 0.8)).rotateY(Math.atan2(ahead.x, ahead.z) + (rng() - 0.5) * 0.03).translate(middle.x + (rng() - 0.5) * 0.12, height(middle) + 0.045 - buried, middle.z));
  }
}

/** 藍色的無障礙墊：貼著沙起伏，深色的邊；被踩上來的沙一片一片的，邊上與尾端最多。 */
function accessMat(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  const [half, end, hem] = [3.25, 69, 0.34];
  const rows = spread(south + 0.12, end, detail === 'high' ? 60 : 14);
  const columns = crisp(detail === 'high' ? spread(-half, half, 12) : [-half, -1, 1, half], [-half + hem, half - hem]);
  const lift = detail === 'high' ? 0.05 : 0.09;
  const points = rows.map((z) => columns.map(({ at: x }) => new Vector3(MAT_X + x + 0.18 * Math.sin(z / 9), ground(MAT_X + x, z) + lift, z)));
  const dust = (x: number, z: number): number =>
    ramp(0.62, 0.92, 0.65 * noise(x / 1.9, z / 2.3, 34) + 0.35 * noise(x / 0.8, z / 0.9, 39) + 0.4 * Math.abs(x / half) ** 4 * noise(x / 3, z / 2.6, 35) + 0.6 * ramp(60, 69, z) + 0.42 * ramp(36, 31, z));
  parts.matte.push(
    sheet(points, (row, column) => {
      const [x, z] = [columns[column]?.tone ?? 0, rows[row] ?? 0];
      return mixed(shade(Math.abs(x) > half - hem ? 0x1f4468 : 0x346f9f, 0.94 + 0.1 * noise(z / 5, 3, 36)), SAND, 0.14 + 0.8 * dust(x, z));
    }),
  );
}

/** 風吹上木棧道的沙：靠沙灘的那一邊濃，往板面上一條一條淡掉，看得到底下的板縫。水痕的材質很暗，頂點顏色要大於 1 才是沙的顏色。 */
function drift(x: number, half: number, deep: number, detail: VehicleDetail): BufferGeometry {
  const [columns, rows] = detail === 'high' ? [Math.round(half * 3), Math.round(deep * 2)] : [12, 4];
  // u 往東、v 從板面上（0）到收邊的木板（1）。
  const [us, vs] = [spread(-1, 1, columns), spread(0, 1, rows)];
  const at = (u: number, v: number): Vector3 => new Vector3(x + u * half, CURB_HEIGHT_FT + 0.06, south + 0.1 - (1 - v) * deep);
  const film = sheet(vs.map((v) => us.map((u) => at(u, v))), 0xffffff);
  const [sand, stain] = [new Color(SAND), new Color(STAIN)];
  const tints = vs.flatMap((v) =>
    us.flatMap((u) => {
      const { x: px, z: pz } = at(u, v);
      const streaks = 0.6 * noise(px * 0.45, pz * 0.9, 37) + 0.4 * noise(px * 1.3, pz * 1.9, 38);
      const thick = ramp(0.42, 0.95, streaks + 0.7 * v ** 2 - 0.5 * u ** 4) * ramp(0, 0.3, v) * ramp(1, 0.75, Math.abs(u));
      return [sand.r / stain.r, sand.g / stain.g, sand.b / stain.b, 0.95 * thick];
    }),
  );
  return film.setAttribute('color', new BufferAttribute(new Float32Array(tints), 4)).deleteAttribute('uv');
}
