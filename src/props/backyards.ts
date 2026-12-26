// 1-3 先出來南邊與東邊的木籬笆，與籬笆後面隔壁的兩棟房子（backyardHouses.ts，看到的是背面）。是佈景，玩家開不過去。
// 單位是英尺，最後整組換成公尺。這裡的座標照「從停車場看過去」：x 往右（西）、+Z 朝停車場，南邊籬笆的外緣是 z = 0、y = 0 是花圃的高度；
// 東邊的籬笆在 x = −57.5、往 +Z。場景裡停車場在 −Z 那一側，所以最後整組繞 Y 轉 180 度。
import { Box3, BufferAttribute, BufferGeometry, Color, Mesh, Vector3, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createWoodMaterial, createYardParts, grain, HOUSE_WALLS, houses, mount, timber, tinge, type YardParts } from './backyardHouses';
import { createLeafMaterial, createLeafOcclusionMaterial, createShrubCluster, FINE_LEAVES } from './foliage';
import { bar, block, only } from './partShapes';
import { assembleBuilding, disc, panel, tube, type BuildingOptions } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const HALF_FT = 57.5;
const EAST_FT = 138;
/** 埋進土裡的東西到這個深度為止。 */
const BURIED = -0.15;

// ── 籬笆 ─────────────────────────────────────────────────────────────────

/** 加州常見的「好鄰居」籬笆：4x4 的柱子，每一格的木板輪流釘在橫木的這一面與那一面，兩邊的人看到的一樣。 */
const FENCE = { top: 6, thick: 0.42, board: 0.0625, post: 0.29, rails: [1.05, 3.05, 5.1], kick: 0.86 };
/** 新的紅杉木是蜜褐色，曬久了變成銀灰；處理過的柱子與踢腳板偏綠褐。 */
const HONEY = new Color(0x9c7650);
const SILVER = new Color(0x8c8577);
const POST_COLOR = 0x6f6248;
const RAIL_COLOR = 0x84705a;

const cedar = (age: number, light: number): number => HONEY.clone().lerp(SILVER, age).multiplyScalar(light).getHex();

/** 木板往下流的污漬：位置、寬的一半、上緣、往下多長、多深。 */
type Smear = readonly [x: number, half: number, y: number, reach: number, z: number, strength: number];

/** 一批污漬（朝 +Z）：上緣最深，往下淡掉。 */
function smears(list: readonly Smear[]): BufferGeometry {
  const positions = list.flatMap(([x, half, y, reach, z]) => [x - half * 0.4, y - reach, z, x + half * 0.4, y - reach, z, x + half, y, z, x - half, y, z]);
  const colors = list.flatMap(([, , , , , strength]) => [0, 0, strength, strength].flatMap((alpha) => [1, 1, 1, alpha]));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(list.flatMap(() => [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(list.flatMap((_, index) => [0, 1, 2, 0, 2, 3].map((corner) => index * 4 + corner)));
  return geometry;
}

/** 木板畫得多細：flat 連上緣的切角都省掉（只在低畫質、離停車場遠的籬笆用）。 */
type Boards = VehicleDetail | 'flat';

/** 一塊直立的木板：正面、背面與頂端。上緣兩角切掉；靠地面的一截吸了水，顏色深、偏綠。 */
function picket(x: number, z: number, half: number, top: number, lean: number, color: number, boards: Boards, rng: Rng): BufferGeometry {
  const wet = 1.3 + 1.5 * rng() ** 2;
  const foot = 0.42 + 0.2 * rng();
  const rows = { flat: [0.72, top], low: [0.72, top - 0.13, top], high: [0.72, wet, top - 1.1, top - 0.13, top] }[boards];
  const cut = boards === 'flat' ? 0 : 0.11;
  const at = (y: number, side: number, back = 0): Vector3 => new Vector3(x + side * (y === top ? half - cut : half) + lean * y, y, z - back);
  const faces = rows.slice(1).map((high, index) => {
    const low = rows[index] ?? high;
    return [at(low, -1), at(low, 1), at(high, 1), at(high, -1)];
  });
  if (boards === 'high') {
    const thick = FENCE.board;
    const ear = top - 0.13;
    faces.push(
      [at(top, -1), at(top, 1), at(top, 1, thick), at(top, -1, thick)],
      [at(0.72, 1, thick), at(0.72, -1, thick), at(ear, -1, thick), at(top, -1, thick), at(top, 1, thick), at(ear, 1, thick)],
    );
  }
  const board = tinge(polygons(faces, color), (_x, y) => {
    const dry = Math.min(1, (y - 0.72) / (wet - 0.72));
    const light = (foot + (1 - foot) * dry) * (y > top - 1 ? 1.07 : 1);
    return [light, light * (1.05 - 0.05 * dry), light * (0.94 + 0.06 * dry)];
  });
  return grain(board, Math.PI / 2, rng);
}

/** 籬笆的一段：沿著 X 從 x0 到 x1，外緣在 z = 0、朝 +Z；gate 是門的左右兩邊。 */
interface Run {
  readonly x0: number;
  readonly x1: number;
  readonly bays: number;
  readonly gate?: readonly [number, number];
}

function fence(parts: YardParts, { x0, x1, bays, gate }: Run, boards: Boards, rng: Rng): void {
  const { top, thick, board, post, rails, kick } = FENCE;
  const full = boards === 'high';
  const bay = (x1 - x0) / bays;
  const drips: Smear[] = [];
  for (let index = 0; index < bays; index += 1) {
    const [left, right] = [x0 + index * bay, x0 + (index + 1) * bay];
    // 木板釘在這一面的格子只看得到木板；釘在另一面的，看得到橫木與柱子。
    const near = index % 2 === 0;
    const face = near ? 0 : -(board + post) + 0.015;
    const settle = 0.11 * (rng() - 0.5);
    const age = 0.35 + 0.6 * rng();
    const count = 17;
    const pitch = bay / count;
    for (let slot = 0; slot < count; slot += 1) {
      const x = left + (slot + 0.5) * pitch;
      if (gate !== undefined && x > gate[0] && x < gate[1]) {
        continue;
      }
      // 少數幾塊是後來換的新木板；偶爾一塊沒釘好，歪了。
      const fresh = rng() < 0.03;
      const crooked = rng() < 0.02 && slot > 0 && slot < count - 1;
      const color = fresh ? 0xa88a6a : cedar(Math.min(1, Math.max(0, age + 0.7 * (rng() - 0.5))), 0.74 + 0.4 * rng());
      const lean = crooked ? 0.012 : 0.0025 * (rng() - 0.5);
      const height = top + settle - 0.05 * rng() - (crooked ? 0.12 : 0);
      const proud = 0.012 * rng();
      parts.wood.push(picket(x, face - proud, pitch / 2 - 0.013 - 0.014 * rng(), height, lean, color, boards, rng));
      if (full && !fresh) {
        // 釘子鏽了，雨水從每一根橫木的高度往下流出一道黑痕。
        for (const y of rails) {
          if (rng() < 0.5) {
            drips.push([x + (rng() - 0.5) * pitch * 0.5 + lean * y, 0.02 + 0.025 * rng(), y + 0.2, 0.25 + 0.9 * rng() ** 2, face + 0.022, 0.25 + 0.4 * rng()]);
          }
        }
      }
    }
    const open = gate !== undefined && gate[0] < right && gate[1] > left;
    const solid = open ? [[left, gate[0] - post], [gate[1], right]] as const : [[left, right]] as const;
    for (const [from, to] of solid) {
      if (to - from < 0.2) {
        continue;
      }
      // 板縫後面看得到的暗處。
      parts.matte.push(panel(from, to, kick, top - 0.2, Math.max(face - board - 0.022, -thick), 0x15100b));
      const kickboard = timber([from, to], [BURIED, kick], near ? [-0.2, -0.03] : [face - 0.03, face + 0.1], POST_COLOR, rng, 'front', 'up');
      parts.wood.push(tinge(kickboard, (_x, y) => (y < 0.2 ? 0.55 : 0.95)));
      // 橫木：釘在另一面的格子看得到正面；這一面的只有從後面才看得到，省的做法不畫。
      const [back, front] = near ? [-thick + 0.12, -board - 0.05] : [-board - post, -board - post + 0.13];
      const seen = near ? ['back', 'up'] as const : full ? ['front', 'up', 'down'] as const : ['front', 'up'] as const;
      if (!near || full) {
        parts.wood.push(...rails.map((y) => timber([from, to], [y, y + 0.29], [back, front], RAIL_COLOR, rng, ...seen)));
      }
      parts.wood.push(
        full
          ? timber([from, to], [BURIED, kick], [-thick, -thick + 0.1], POST_COLOR, rng, 'back')
          // 省的做法木板沒有背面：整格補一片。
          : grain(only(block(from, to, BURIED, top - 0.1, -thick, -thick + 0.02, 0x85735c), 'back'), Math.PI / 2, rng),
      );
    }
  }
  // 柱子在兩格之間，兩端的那兩根退進來一點。
  for (let index = 0; index <= bays; index += 1) {
    const x = Math.min(Math.max(x0 + index * bay, x0 + post / 2), x1 - post / 2);
    const faces = ['front', 'left', 'right', 'up', ...(full ? ['back'] as const : [])] as const;
    const pole = timber([x - post / 2, x + post / 2], [BURIED, top - 0.1 - 0.06 * rng()], [-board - post, -board], POST_COLOR, rng, ...faces);
    parts.wood.push(tinge(pole, (_x, y) => (y < 0.5 ? 0.55 : 1)));
  }
  if (drips.length > 0) {
    parts.stains.push(smears(drips));
  }
}

/** 籬笆上的一扇小門：兩根有柱帽的粗柱子，門板前面是 Z 字形的框，左邊兩片黑鐵鉸鏈、右邊門閂。 */
function gateDoor(parts: YardParts, x0: number, x1: number, detail: VehicleDetail, rng: Rng): void {
  const iron = 0x191a1a;
  const wood = (xs: readonly [number, number], ys: readonly [number, number], zs: readonly [number, number], color: number): void => {
    parts.wood.push(timber(xs, ys, zs, color, rng, 'front', 'left', 'right', 'up', 'down'));
  };
  for (const x of [x0 - 0.34, x1]) {
    wood([x, x + 0.34], [BURIED, 6.32], [-0.38, 0.06], POST_COLOR);
    parts.wood.push(timber([x - 0.07, x + 0.41], [6.32, 6.44], [-0.45, 0.13], POST_COLOR, rng));
  }
  const [left, right] = [x0 + 0.07, x1 - 0.07];
  const count = Math.round((right - left) / 0.48);
  const pitch = (right - left) / count;
  for (let slot = 0; slot < count; slot += 1) {
    parts.wood.push(picket(left + (slot + 0.5) * pitch, -0.26, pitch / 2 - 0.018, 5.95, 0, cedar(0.15 + 0.35 * rng(), 0.82 + 0.3 * rng()), detail, rng));
  }
  parts.matte.push(panel(x0 - 0.1, x1 + 0.1, 0.2, 5.8, -0.345, 0x15100b));
  // 框：上下兩根橫木、兩側的立木，與從鉸鏈那一側的下角撐到對角的斜撐。
  const rail = 0x8d7452;
  wood([left, right], [0.62, 0.92], [-0.25, -0.12], rail);
  wood([left, right], [5.02, 5.32], [-0.25, -0.12], rail);
  wood([left, left + 0.29], [0.92, 5.02], [-0.25, -0.125], rail);
  wood([right - 0.29, right], [0.92, 5.02], [-0.25, -0.125], rail);
  const [span, rise] = [right - left - 0.58, 4.1];
  const [tilt, half] = [Math.atan2(rise, span), Math.hypot(span, rise) / 2 - 0.12];
  const brace = only(block(-half, half, -0.145, 0.145, -0.25, -0.13, shade(rail, 0.95)), 'front', 'up', 'down');
  // 整組最後會轉 180 度，木紋的斜向在場景裡是反過來的。
  parts.wood.push(grain(brace, Math.PI - tilt, rng).rotateZ(tilt).translate((left + right) / 2, 2.97, 0));
  for (const y of [0.77, 5.17]) {
    parts.metal.push(
      only(block(x0 - 0.2, x0 + 1.15, y - 0.06, y + 0.06, -0.12, -0.085, iron), 'front', 'up', 'down', 'right'),
      block(x0 - 0.24, x0 + 0.06, y - 0.17, y + 0.17, -0.08, 0.1, iron),
    );
  }
  parts.metal.push(
    only(block(right - 0.24, right - 0.06, 3.35, 3.95, -0.13, -0.09, iron), 'front', 'left', 'right', 'up', 'down'),
    bar([right - 0.15, 3.45, 0], [right - 0.15, 3.85, 0], 0.07, iron),
    only(block(right - 0.06, x1 + 0.16, 3.72, 3.8, -0.1, 0.09, iron), 'front', 'up', 'down', 'right'),
  );
}

// ── 院子裡，從籬笆上面露出來的東西 ───────────────────────────────────────

/** 小孩的遊戲架：木板屋頂的小塔、圍欄，旁邊伸出一根鞦韆的橫樑與 A 字腳。 */
function playset(parts: YardParts, detail: VehicleDetail, rng: Rng): void {
  const [x0, x1, z0, z1] = [-3.4, 0.8, -8.8, -4.8];
  const middle = (z0 + z1) / 2;
  const stain = 0x96704a;
  const [deck, eave, ridge] = [4.9, 7.9, 9.9];
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      parts.wood.push(timber([x - 0.15, x + 0.15], [-0.15, eave], [z - 0.15, z + 0.15], stain, rng, 'front', 'back', 'left', 'right'));
    }
  }
  parts.wood.push(timber([x0, x1], [deck - 0.4, deck], [z0, z1], stain, rng));
  // 圍欄：前後兩面，上下橫木之間一根一根的木條。
  for (const z of [z0 - 0.2, z1 + 0.2]) {
    for (const y of [deck + 0.05, deck + 1.75, eave - 0.4]) {
      parts.wood.push(timber([x0 - 0.2, x1 + 0.2], [y, y + 0.36], [z - 0.06, z + 0.06], stain, rng));
    }
    for (let x = x0 + 0.5; x < x1 - 0.2; x += detail === 'low' ? 1.1 : 0.55) {
      parts.wood.push(timber([x - 0.11, x + 0.11], [deck + 0.4, deck + 1.76], [z - 0.04, z + 0.04], stain, rng, 'front', 'back'));
    }
  }
  // 屋頂：兩邊各一片一片搭著的木板，兩端的山牆封起來。
  const boards = detail === 'low' ? 2 : 5;
  const [out, rise] = [2.7, ridge - eave + 0.35];
  for (const side of [1, -1]) {
    for (let board = 0; board < boards; board += 1) {
      const at = (t: number, lift: number): Vector3 => new Vector3(0, ridge - rise * t + lift, middle + side * out * t);
      const [high, low] = [at(board / boards, 0), at((board + 1) / boards + 0.02, 0.07)];
      const [left, right] = side > 0 ? [x0 - 0.55, x1 + 0.55] : [x1 + 0.55, x0 - 0.55];
      const top = [low.clone().setX(left), low.clone().setX(right), high.clone().setX(right), high.clone().setX(left)];
      const under = [...top].reverse().map((corner) => corner.clone().setY(corner.y - 0.09));
      const lip = [under[3], under[2], top[1], top[0]].flatMap((corner) => (corner === undefined ? [] : [corner]));
      parts.wood.push(grain(polygons([top, under, lip], [shade(stain, 0.86 + 0.3 * rng()), shade(stain, 0.6), shade(stain, 0.7)]), 0, rng));
    }
  }
  for (const [x, outward] of [[x0, -1], [x1, 1]] as const) {
    const [near, far] = [new Vector3(x, eave - 0.1, middle + 2.3), new Vector3(x, eave - 0.1, middle - 2.3)];
    const gable = outward > 0 ? [near, far] : [far, near];
    parts.wood.push(grain(polygons([[...gable, new Vector3(x, ridge - 0.1, middle)]], shade(stain, 0.9)), Math.PI / 2, rng));
  }
  // 鞦韆：橫樑從塔往左伸，盡頭一組 A 字腳；鏈子掛著座墊。
  const end = -12.6;
  parts.wood.push(timber([end, x0], [7.35, 7.85], [middle - 0.14, middle + 0.14], stain, rng));
  for (const way of [-1, 1]) {
    parts.wood.push(grain(bar([end + 0.3, 7.7, middle], [end - 0.1, -0.1, middle + way * 2.9], 0.29, stain), Math.PI / 2, rng));
  }
  for (const x of [-10.4, -6.6]) {
    parts.matte.push(block(x - 0.8, x + 0.8, 1.5, 1.6, middle - 0.3, middle + 0.3, 0x2f4f6a));
    for (const chain of [x - 0.75, x + 0.75]) {
      parts.metal.push(only(bar([chain, 7.4, middle], [chain, 1.6, middle], 0.05, 0x77797a), 'left', 'right', 'up', 'down'));
    }
  }
}

/** 陽傘：傘面一片一片，外圍垂一圈邊，中間一根桿子。 */
function umbrella(parts: YardParts, x: number, z: number, color: number): void {
  const [sides, radius, low, high] = [8, 4.3, 7.1, 8.7];
  const at = (index: number, y: number): Vector3 => {
    const angle = ((index + 0.5) / sides) * Math.PI * 2;
    return new Vector3(x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius);
  };
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  for (let index = 0; index < sides; index += 1) {
    const [a, b, top] = [at(index + 1, low), at(index, low), new Vector3(x, high, z)];
    const hem = [at(index + 1, low - 0.45), at(index, low - 0.45), b, a];
    faces.push([a, b, top], [b, a, top], hem, [...hem].reverse());
    paints.push(shade(color, 0.94 + 0.12 * (index % 2)), shade(color, 0.6), shade(color, 0.86), shade(color, 0.55));
  }
  parts.matte.push(polygons(faces, paints));
  parts.trim.push(tube(0.09, 0.09, high + 0.35, x, 0, z, 0xb9b2a2, 6), tube(1.9, 1.9, 0.12, x, 2.35, z, 0x4b4038, 10), disc(1.9, x, 2.47, z, 0x5b4d42, 10));
}

/** 三個有輪子的垃圾桶（回收、廚餘與樹葉、垃圾）。 */
function carts(parts: YardParts, x: number, z: number): void {
  for (const [index, color] of [0x35506e, 0x3f5b3c, 0x3a3c3e].entries()) {
    const front = z + index * 2.5;
    const [near, far] = [front + 0.95, front - 0.95];
    const at = (px: number, y: number, pz: number): Vector3 => new Vector3(px, y, pz);
    const body = [
      [at(x - 0.75, 0, near - 0.2), at(x + 0.75, 0, near - 0.2), at(x + 0.95, 3.3, near), at(x - 0.95, 3.3, near)],
      [at(x + 0.75, 0, near - 0.2), at(x + 0.75, 0, far + 0.2), at(x + 0.95, 3.3, far), at(x + 0.95, 3.3, near)],
    ];
    parts.matte.push(polygons(body, color), block(x - 1, x + 1.05, 3.3, 3.45, far - 0.05, near + 0.05, shade(color, 1.12)));
  }
}

/** 放在地上的冷氣室外機：水泥墊、機身、百葉、頂上的風扇罩。 */
function condenser(parts: YardParts, x: number, z: number, detail: VehicleDetail): void {
  const sides = ['front', 'back', 'left', 'right'] as const;
  parts.stone.push(only(block(x - 1.7, x + 1.7, -0.15, 0.2, z - 1.7, z + 1.7, 0xa7a297), ...sides, 'up'));
  parts.metal.push(only(block(x - 1.3, x + 1.3, 0.2, 2.9, z - 1.3, z + 1.3, 0xa9a596), ...sides, 'up'), disc(1.05, x, 2.93, z, 0x2a2c2c, detail === 'low' ? 8 : 14));
  for (let y = 0.5; detail === 'high' && y < 2.6; y += 0.3) {
    parts.metal.push(only(block(x - 1.34, x + 1.34, y, y + 0.14, z - 1.34, z + 1.34, 0x7d7a6e), ...sides));
  }
}

/** 一叢灌木：中心、往三個方向長到多遠、葉色；開花的另給花色，花開在朝外朝上的地方。 */
interface Plant {
  readonly at: readonly [x: number, y: number, z: number];
  readonly reach: readonly [x: number, y: number, z: number];
  readonly leaf: number;
  readonly flower?: number;
}

const PLANTS: readonly Plant[] = [
  { at: [53.8, 4.2, -3.6], reach: [3.5, 3.5, 3.1], leaf: 0x55703a },
  { at: [54.4, 5.4, -8], reach: [3, 3.2, 3.2], leaf: 0x66803a },
  { at: [48.6, 4.4, -2.9], reach: [2.9, 2.5, 2.4], leaf: 0x4a602c },
  // 九重葛長過籬笆頂，垂到停車場這一面。
  { at: [31.3, 5.8, -1.3], reach: [1.5, 1.2, 1.3], leaf: 0x4a602c, flower: 0xb23a72 },
  { at: [33.3, 6.2, -1.4], reach: [1.7, 1.5, 1.5], leaf: 0x55703a, flower: 0xa8326a },
  { at: [35.3, 6.6, -1.5], reach: [1.8, 1.7, 1.6], leaf: 0x55703a, flower: 0xb23a72 },
  { at: [37.3, 5.9, -1.4], reach: [1.6, 1.4, 1.5], leaf: 0x4a602c, flower: 0xbb4a7c },
  { at: [34, 5.3, -0.6], reach: [1.2, 1.2, 0.9], leaf: 0x4a602c, flower: 0xa8326a },
  { at: [-24.8, 4.6, -2.9], reach: [2.9, 2.6, 2.5], leaf: 0x5a6b32 },
  { at: [-28.6, 5, -3.3], reach: [3, 3.1, 2.9], leaf: 0x4a602c },
  { at: [-44.4, 4.9, -3.4], reach: [3.2, 3.1, 3], leaf: 0x66803a },
  { at: [-49, 5.6, -3.7], reach: [3.4, 3.6, 3.2], leaf: 0x55703a },
  { at: [-53.4, 4.9, -3.6], reach: [3.4, 3.2, 3.1], leaf: 0x4a602c },
  { at: [6.2, 5.6, -5.6], reach: [2.9, 3, 2.9], leaf: 0x66803a },
];

function plant(parts: YardParts, { at, reach, leaf, flower }: Plant, detail: VehicleDetail, rng: Rng): void {
  // 大叢的葉片多、小叢的少，每一片葉子一樣大。
  const [cards, card] = detail === 'low' ? [8, 2] : [66, 1.15];
  const cluster = createShrubCluster(rng, Math.round(cards * reach[0]), card / reach[0]);
  const [green, bloom] = [new Color(leaf), new Color(flower ?? leaf)];
  let paint = green;
  tinge(cluster, (_x, y, z, index) => {
    // 每四個頂點是一小枝，整枝同一個顏色。
    if (index % 4 === 0) {
      paint = y + 0.5 * z + 0.9 * rng() > 0.35 ? bloom : green;
    }
    return [paint.r, paint.g, paint.b];
  });
  // 照葉子真正長到的地方縮放：兩種畫質的葉片大小不同，也都不會超出範圍。
  const { min, max } = new Box3().setFromBufferAttribute(cluster.getAttribute('position') as BufferAttribute);
  const [x, y, z] = [Math.max(max.x, -min.x), Math.max(max.y, -min.y), Math.max(max.z, -min.z)];
  parts.leaves.push(cluster.scale(reach[0] / x, reach[1] / y, reach[2] / z).translate(...at));
}

function yard(parts: YardParts, detail: VehicleDetail): void {
  const rng = createRng(0x71d3);
  // 兩家之間的籬笆，與連到房子的兩小段；離得遠，用省的做法。
  const boards = detail === 'low' ? 'flat' : 'low';
  mount(parts, Math.PI / 2, 2.6, 0, (side) => fence(side, { x0: 0.46, x1: 44, bays: 5 }, boards, rng));
  mount(parts, 0, 0, -18.4, (side) => {
    fence(side, { x0: -5.9, x1: 2.1, bays: 1 }, boards, rng);
    fence(side, { x0: 2.7, x1: 9.9, bays: 1 }, boards, rng);
  });
  playset(parts, detail, rng);
  umbrella(parts, -33.4, -7.6, 0xb8a27e);
  carts(parts, 5, -28);
  condenser(parts, 7.6, -22.4, detail);
  condenser(parts, -49, -24, detail);
  for (const shrub of PLANTS) {
    plant(parts, shrub, detail, rng);
  }
}

// ── 合起來 ───────────────────────────────────────────────────────────────

export function createBackyards({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createYardParts();
  const gate = [12.62, 16.28] as const;
  fence(parts, { x0: -HALF_FT, x1: HALF_FT, bays: 14, gate }, detail, createRng(0x5e4a));
  gateDoor(parts, gate[0], gate[1], detail, createRng(0x6a7e));
  mount(parts, Math.PI / 2, FENCE.thick - HALF_FT, 0, (side) => {
    fence(side, { x0: -EAST_FT, x1: 0, bays: 17 }, detail === 'low' ? 'flat' : 'high', createRng(0x2b17));
  });
  yard(parts, detail);
  houses(parts, { detail, lampsLit });
  for (const piece of Object.values(parts).flat()) {
    piece.rotateY(Math.PI);
  }
  const { wood, leaves, ...rest } = parts;
  const group = assembleBuilding('backyards', { ...rest, leaves: [] }, {
    detail,
    lampsLit,
    blocks: [
      ...HOUSE_WALLS.map(({ x0, x1, near, far, top }) => ({ x0: -x1, x1: -x0, front: -far, back: -near, top })),
      { x0: -HALF_FT, x1: HALF_FT, front: FENCE.thick, back: 0, top: FENCE.top },
      { x0: HALF_FT - FENCE.thick, x1: HALF_FT, front: 0, back: -EAST_FT, top: FENCE.top },
    ],
  });
  // 套件沒有木紋，葉子也比停車場的灌木大：這兩種用自己的材質。
  const scale = ftToM(1);
  for (const [kind, pieces, material] of [['wood', wood, createWoodMaterial()], ['leaves', leaves, createLeafMaterial(FINE_LEAVES)]] as const) {
    const mesh = new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), material);
    mesh.name = `backyards:${kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (kind === 'leaves') {
      mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(material);
    }
    group.add(mesh);
  }
  return group;
}
