// 2-1 大街南側（mainSouth.ts）六間店共用的零件：轉到兩側的牆、拱、木造的櫥窗、布雨棚、樓上的窗、線腳與托架、掛招牌的鐵臂、花草。
// 單位是英尺；每一樣都朝 +Z 做，牆面或玻璃的位置用參數給。
import { Color, Vector3, type BufferGeometry, type Group, type Mesh, type MeshPhysicalMaterial } from 'three';
import type { Rng } from '../core/rng';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { createShrubCluster } from './foliage';
import { face, pick } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { place, post, quad, rail, repaint, sash, slab, spread, thin, type Spot } from './plazaStores';
import { addParts, createParts, panel, stain, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

export type Span = readonly [number, number];

/** 站在街上看，由左往右（由東往西）：左、右、牆頂與屋面多高。 */
export const SHOPS = {
  pharmacy: { x0: -108, x1: -72, top: 20, deck: 17.7 },
  records: { x0: -72, x1: -34, top: 15, deck: 12.7 },
  bakery: { x0: -34, x1: 4, top: 18, deck: 15.2 },
  florist: { x0: 4, x1: 38, top: 16, deck: 13.4 },
  diner: { x0: 38, x1: 72, top: 15, deck: 12.6 },
  books: { x0: 72, x1: 108, top: 20, deck: 17.7 },
} as const;
export const DEPTH_FT = 46;
/** 街角到原點的距離：兩側的牆最外面到這裡。 */
const CORNER_FT = 108;
const IRON = 0x24221f;

/** 朝橫街的那面牆：朝 +Z 做好（最外面在 z = 0），轉到左邊（−1；本地 x 是街道的 z）或右邊（1；本地 x 往後）。 */
export function sideWall(parts: Parts, side: -1 | 1, build: (local: Parts) => void): void {
  const local = createParts();
  build(local);
  addParts(parts, local, (piece) => piece.rotateY((side * Math.PI) / 2).translate(side * CORNER_FT, 0, 0));
}

/**
 * 車沿著街開，玻璃幾乎都是斜著看。共用的玻璃把倒影放大九倍（interiorKit.ts 的 createStorefrontGlass），斜角會變成一整片白：
 * 改成正面反射三成、斜角最多跟鏡子一樣亮；也不那麼光滑，近看才不會看到倒影貼圖的一格一格。
 * 一樓直立的玻璃，法線再往下傾一點：照到的是馬路與對街，不是亮的天空。
 */
export function streetGlass(building: Group, detail: VehicleDetail): void {
  const glass = building.children.find((child): child is Mesh<BufferGeometry, MeshPhysicalMaterial> => child.name === `${building.name}:glass`);
  if (glass === undefined) {
    return;
  }
  if (detail === 'high') {
    glass.material.setValues({ ior: 3.2, specularIntensity: 1, roughness: 0.12 });
  }
  const [positions, normals] = [glass.geometry.getAttribute('position'), glass.geometry.getAttribute('normal')];
  for (let index = 0; index < normals.count; index += 1) {
    if (positions.getY(index) < ftToM(12) && Math.abs(normals.getY(index)) < 0.01) {
      const tilted = new Vector3(normals.getX(index), -0.15, normals.getZ(index)).normalize();
      normals.setXYZ(index, tilted.x, tilted.y, tilted.z);
    }
  }
}

// ── 線條與拱 ─────────────────────────────────────────────────────────────

/** 立面圖上兩點之間一段粗細固定的線。 */
export function stroke([ax, ay]: Spot, [bx, by]: Spot, width: number, z: number): Vector3[] {
  const length = Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [((ay - by) / length) * (width / 2), ((bx - ax) / length) * (width / 2)];
  return [new Vector3(ax - nx, ay - ny, z), new Vector3(bx - nx, by - ny, z), new Vector3(bx + nx, by + ny, z), new Vector3(ax + nx, ay + ny, z)];
}

/** 橢圓的拱，由左到右。 */
export const archPoints = ([x0, x1]: Span, spring: number, rise: number, steps: number): Spot[] =>
  spread(Math.PI, 0, steps).map((angle): Spot => [(x0 + x1 + (x1 - x0) * Math.cos(angle)) / 2, spring + Math.sin(angle) * rise]);

/** 兩條點數相同的曲線之間的一圈：下面那條、上面那條，都由左到右。 */
export const between = (under: readonly Spot[], over: readonly Spot[], z: number): Vector3[][] =>
  under.slice(0, -1).map((from, index) => {
    const [to, next, above] = [under[index + 1] ?? from, over[index + 1] ?? from, over[index] ?? from];
    return [from, to, next, above].map(([x, y]) => new Vector3(x, y, z));
  });

/** 方的牆洞（洞頂在 top）上緣補成拱：兩角的牆面與拱底。 */
export function archHead(bay: Span, spring: number, top: number, z: number, reveal: number, color: number, steps: number): BufferGeometry {
  const curve = archPoints(bay, spring, top - spring - 0.04, steps);
  const under = curve.slice(0, -1).map(([ax, ay], index) => {
    const [bx, by] = curve[index + 1] ?? [ax, ay];
    return [new Vector3(ax, ay, z - reveal), new Vector3(bx, by, z - reveal), new Vector3(bx, by, z), new Vector3(ax, ay, z)];
  });
  return polygons([...between(curve, curve.map(([x]): Spot => [x, top]), z), ...under], color);
}

/** 拱形的氣窗：玻璃、外框、放射的窗格。 */
export function fanlight(parts: Parts, bay: Span, spring: number, rise: number, z: number, color: number, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 6 : 14;
  const [x0, x1] = bay;
  const middle = (x0 + x1) / 2;
  const outer = archPoints(bay, spring, rise, steps);
  const hub = 0.34;
  const inner = archPoints([middle - (x1 - x0) * hub * 0.5, middle + (x1 - x0) * hub * 0.5], spring, rise * hub, steps);
  const rays = spread(0, Math.PI, 6).slice(1, -1).map((angle) => {
    const at = (scale: number): Spot => [middle + (Math.cos(angle) * (x1 - x0) * scale) / 2, spring + Math.sin(angle) * rise * scale];
    return stroke(at(hub), at(0.98), 0.1, z + 0.12);
  });
  parts.glass.push(polygons([[...outer].reverse().map(([x, y]) => new Vector3(x, y, z))], 0xffffff));
  parts.trim.push(
    polygons([...between(archPoints([x0 + 0.2, x1 - 0.2], spring, rise - 0.2, steps), outer, z + 0.16), ...rays, ...between(inner, inner.map(([x, y]): Spot => [middle + (x - middle) * 1.12, spring + (y - spring) * 1.12]), z + 0.12)], color),
    rail(x0, x1, spring - 0.14, spring + 0.12, z - 0.1, z + 0.2, color),
  );
}

// ── 櫥窗與雨棚 ───────────────────────────────────────────────────────────

export interface Joinery {
  /** 窗台、大玻璃的上緣、氣窗的上緣；沒有氣窗就後兩個一樣高。 */
  readonly sill: number;
  readonly head: number;
  readonly top: number;
  readonly panes: number;
  readonly paint: number;
  /** 嵌板的顏色。 */
  readonly inlay: number;
}
/** 玻璃在窗下牆的正面後面多遠。 */
const GLASS_BACK_FT = 0.55;

/** 木造的櫥窗：石腳、嵌板的窗下牆、窗台、大玻璃、一排小格的氣窗。from → to 是窗下牆的正面。 */
export function timberWindow(parts: Parts, from: Spot, to: Spot, { sill, head, top, panes, paint, inlay }: Joinery, detail: VehicleDetail): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const local = createParts();
  local.stone.push(thin(detail, rail, 0, length, 0, 0.36, -0.3, 0.06, 0x5b574f));
  local.matte.push(
    thin(detail, rail, 0, length, 0.36, sill - 0.18, -0.3, -0.12, shade(paint, 0.8)),
    thin(detail, rail, 0, length, 0.36, 0.62, -0.12, 0, paint),
    thin(detail, rail, 0, length, sill - 0.44, sill - 0.18, -0.12, 0, paint),
    rail(0, length, sill - 0.18, sill, -0.62, 0.16, shade(paint, 1.12)),
  );
  const cells = spread(0, length, detail === 'low' ? Math.ceil(panes / 2) : panes);
  for (const [index, x] of cells.entries()) {
    local.matte.push(thin(detail, post, Math.max(0, x - 0.16), Math.min(length, x + 0.16), 0.62, sill - 0.44, -0.12, 0, paint));
    const next = cells[index + 1];
    if (next !== undefined) {
      local.matte.push(thin(detail, slab, x + 0.36, next - 0.36, 0.82, sill - 0.64, -0.12, -0.04, inlay));
    }
  }
  sash(local, -GLASS_BACK_FT, spread(0.08, length - 0.08, panes), [sill + 0.06, head], paint, 0.17, 0.3, detail);
  if (top > head) {
    sash(local, -GLASS_BACK_FT, spread(0.08, length - 0.08, panes * (detail === 'low' ? 2 : 4)), [head + 0.24, top - 0.06], paint, 0.09, 0.2, detail);
    local.matte.push(rail(0, length, head, head + 0.26, -0.7, -0.2, paint));
  }
  place(parts, local, from, to);
}

export interface Cloth {
  readonly x0: number;
  readonly x1: number;
  /** 靠牆的上緣與外緣：高、前後。 */
  readonly wall: Spot;
  readonly edge: Spot;
  readonly valance: number;
  /** 一條布多寬，兩種顏色輪著來；兩端是第一種。 */
  readonly stripe: number;
  readonly colors: readonly [number, number];
  /** 垂邊的下緣是一個一個的半圓。 */
  readonly scalloped: boolean;
}

/** 布雨棚：微微下垂的斜面、垂邊、兩側的三角布；底面看得到布的背面。 */
export function clothAwning(parts: Parts, { x0, x1, wall: [wallY, wallZ], edge: [edgeY, edgeZ], valance, stripe, colors: [first, second], scalloped }: Cloth, detail: VehicleDetail): void {
  const low = detail === 'low';
  const count = Math.max(1, Math.round((x1 - x0) / (stripe * (low ? 4 : 2)))) * 2 + 1;
  const width = (x1 - x0) / count;
  const at = (x: number, t: number, drop = 0): Vector3 => new Vector3(x, wallY + (edgeY - wallY) * t - 0.08 * Math.sin(Math.PI * t) - drop, wallZ + (edgeZ - wallZ) * t);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let index = 0; index < count; index += 1) {
    const [left, right] = [x0 + index * width, x0 + (index + 1) * width];
    const cloth = index % 2 === 0 ? first : second;
    for (const [from, to] of low ? [[0, 1]] : [[0, 0.5], [0.5, 1]]) {
      faces.push([at(left, to ?? 1), at(right, to ?? 1), at(right, from ?? 0), at(left, from ?? 0)]);
      colors.push(shade(cloth, from === 0 ? 1 : 1.04));
    }
    const hem = scalloped
      ? spread(Math.PI, Math.PI * 2, low ? 2 : 6).map((angle) => new Vector3((left + right) / 2 + (Math.cos(angle) * width) / 2, edgeY - valance + Math.sin(angle) * 0.26, edgeZ + 0.03))
      : [new Vector3(left, edgeY - valance, edgeZ + 0.03), new Vector3(right, edgeY - valance, edgeZ + 0.03)];
    faces.push([...hem, new Vector3(right, edgeY, edgeZ), new Vector3(left, edgeY, edgeZ)]);
    colors.push(shade(cloth, 0.95));
  }
  faces.push([at(x0, 0, 0.06), at(x1, 0, 0.06), at(x1, 1, 0.06), at(x0, 1, 0.06)]);
  colors.push(shade(first, 0.5));
  for (const x of [x0, x1]) {
    // 從後下角開始：布往下凹，沿著上緣的三點算出來的法線會反過來。
    const side = [new Vector3(x, edgeY - 0.1, wallZ), at(x, 0), at(x, 0.5), at(x, 1), new Vector3(x, edgeY - valance, edgeZ), new Vector3(x, edgeY - valance, edgeZ - 0.1)];
    faces.push(side, [...side].reverse());
    colors.push(first, shade(first, 0.7));
  }
  parts.matte.push(polygons(faces, colors));
}

// ── 樓上 ─────────────────────────────────────────────────────────────────

interface Upstairs {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** 窗扇的正面。 */
  readonly z: number;
  readonly frame: number;
  /** 捲簾放下多少（0–1）。 */
  readonly blind: number;
  /** 兩旁的窗簾；不給就是沒掛。 */
  readonly curtain?: number;
}

/** 上下拉的窗：窗扇、玻璃，後面的捲簾與窗簾。再後面的房間整層樓共用一片暗的（upstairsRoom）。 */
export function upperWindow(parts: Parts, { x0, x1, y0, y1, z, frame, blind, curtain }: Upstairs, detail: VehicleDetail): void {
  const middle = (y0 + y1) / 2;
  const [back, inner] = [z - 0.2, z - 0.34];
  parts.glass.push(panel(x0, x1, y0, y1, z - 0.12, 0xffffff));
  parts.trim.push(
    thin(detail, post, x0, x0 + 0.18, y0, y1, back, z, frame),
    thin(detail, post, x1 - 0.18, x1, y0, y1, back, z, frame),
    thin(detail, rail, x0, x1, y1 - 0.18, y1, back, z, frame),
    thin(detail, rail, x0, x1, y0, y0 + 0.24, back, z - 0.03, frame),
    thin(detail, rail, x0, x1, middle - 0.09, middle + 0.09, back, z - 0.03, frame),
  );
  if (blind > 0) {
    const hem = y1 - (y1 - y0) * blind;
    parts.inside.push(face(x0, x1, hem, y1, inner, 0xb9a985), face(x0, x1, hem, hem + 0.09, inner + 0.01, 0x7d7058));
  }
  if (curtain !== undefined) {
    const folds = detail === 'low' ? 1 : 5;
    const wide = (x1 - x0) * 0.3;
    for (const from of [x0, x1 - wide]) {
      for (let fold = 0; fold < folds; fold += 1) {
        const left = from + (wide * fold) / folds;
        parts.inside.push(face(left, left + wide / folds, y0, y1, inner - 0.02, shade(curtain, fold % 2 === 0 ? 0.6 : 0.78)));
      }
    }
  }
}

/** 樓上一整層窗後面的房間：暗的一片，越高越看得到天花板的光。 */
export const upstairsRoom = (parts: Parts, [x0, x1]: Span, [y0, y1]: Span, z: number): void => {
  parts.inside.push(face(x0, x1, y0, (y0 + y1) / 2, z, 0x2a2723), face(x0, x1, (y0 + y1) / 2, y1, z, 0x3d3830));
};

// ── 線腳、托架、鐵臂 ─────────────────────────────────────────────────────

/** 一層一層疊出去的線腳；每一層：底、頂、伸出牆面多少。給了 low 就不做兩端（窗台、窗楣這種短的）。 */
export const moulding = ([x0, x1]: Span, z: number, color: number, layers: readonly (readonly [number, number, number])[], detail: VehicleDetail = 'high'): BufferGeometry[] =>
  layers.map(([y0, y1, out]) => {
    const layer = block(x0, x1, y0, y1, z - 0.1, z + out, color);
    return detail === 'low' ? only(layer, 'front', 'up', 'down') : only(layer, 'front', 'left', 'right', 'up', 'down');
  });

/** 簷下一個一個的托架：上面伸得多，往下收回牆面。 */
export function corbels(xs: readonly number[], [y0, y1]: Span, z: number, out: number, width: number, color: number): BufferGeometry {
  const foot = out * 0.22;
  return polygons(
    xs.flatMap((x) => {
      const [left, right] = [x - width / 2, x + width / 2];
      const at = (px: number, py: number, reach: number): Vector3 => new Vector3(px, py, z + reach);
      return [
        [at(left, y0, foot), at(right, y0, foot), at(right, y1, out), at(left, y1, out)],
        [at(left, y0, 0), at(left, y0, foot), at(left, y1, out), at(left, y1, 0)],
        [at(right, y0, foot), at(right, y0, 0), at(right, y1, 0), at(right, y1, out)],
      ];
    }),
    color,
  );
}

/** 掛招牌的鐵臂：牆上的底板、橫桿、底下彎彎的斜撐。招牌掛在 y 下面。 */
export function signArm(parts: Parts, x: number, y: number, wallZ: number, reach: number, detail: VehicleDetail): void {
  const curve = spread(0, Math.PI / 2, detail === 'low' ? 2 : 6).map((angle): Point => [x, y - 1.1 * Math.cos(angle) + 0.02, wallZ + reach * 0.62 * Math.sin(angle)]);
  parts.metal.push(
    slab(x - 0.13, x + 0.13, y - 1.35, y + 0.3, wallZ, wallZ + 0.08, IRON),
    only(bar([x, y, wallZ], [x, y, wallZ + reach], 0.11, IRON), 'left', 'right', 'up', 'down', 'front'),
    pipe(curve, 0.045, IRON, detail === 'low' ? 3 : 5, 'open'),
  );
}

/** 牆上的水痕，一筆一組：中心、多寬的範圍、從多高往下流、幾道、多長、牆面、種子（見 stain）；low 只畫三分之一。 */
export function weather(parts: Parts, detail: VehicleDetail, ...marks: readonly Readonly<Parameters<typeof stain>>[]): void {
  for (const [x, width, y, count, reach, z, seed] of marks) {
    parts.stains.push(stain(x, width, y, detail === 'low' ? Math.ceil(count / 3) : count, reach, z, seed));
  }
}

// ── 花草 ─────────────────────────────────────────────────────────────────

export interface Blossom {
  readonly at: Vector3;
  /** 花朝的方向（長度 1）。 */
  readonly out: Vector3;
  readonly size: number;
  readonly color: number;
  /** 花心的顏色；不給就看不到花心。 */
  readonly eye?: number;
}

/** 一朵一朵的花：中間凸起的小圓帽，每一瓣深淺不同；low 是一片方的。 */
export function blossoms(heads: readonly Blossom[], detail: VehicleDetail): BufferGeometry {
  const sides = detail === 'low' ? 4 : 5;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const { at, out, size, color, eye } of heads) {
    const across = Math.abs(out.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(-out.z, 0, out.x).normalize();
    const up = out.clone().cross(across).normalize();
    const ring = (radius: number, rise: number): Vector3[] =>
      spread(0, Math.PI * 2, sides)
        .slice(0, -1)
        .map((angle) => at.clone().addScaledVector(out, rise).addScaledVector(across, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius));
    if (detail === 'low') {
      faces.push(ring(size * 1.1, 0));
      colors.push(shade(color, 0.92));
      continue;
    }
    const [edge, tip] = [ring(size, 0), at.clone().addScaledVector(out, size * 0.55)];
    for (const [index, from] of edge.entries()) {
      faces.push([from, edge[(index + 1) % sides] ?? from, tip]);
      colors.push(shade(color, 0.74 + 0.16 * ((index * 2) % 3)));
    }
    if (eye !== undefined) {
      faces.push(ring(size * 0.4, size * 0.46).slice(0, 4));
      colors.push(eye);
    }
  }
  return polygons(faces, colors);
}

interface Bush {
  readonly at: Point;
  readonly radii: Point;
  readonly leaf: number;
  /** 花的顏色與花心；空的就只有葉子。 */
  readonly petals: readonly number[];
  readonly eye?: number;
  /** 幾朵、每一朵多大；葉叢有幾片。 */
  readonly heads: number;
  readonly size: number;
  readonly cards: number;
}

/** 一叢花草：葉叢朝外、朝上的那一面開著花。 */
export function flowerBush(parts: Parts, { at: [x, y, z], radii: [rx, ry, rz], leaf, petals, eye, heads, size, cards }: Bush, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  parts.leaves.push(repaint(createShrubCluster(rng, low ? Math.ceil(cards / 4) : cards, low ? 1.4 : 0.76), new Color(leaf)).scale(rx, ry, rz).translate(x, y, z));
  const blooms = Array.from({ length: petals.length === 0 ? 0 : Math.ceil(heads * (low ? 0.4 : 1)) }, (): Blossom => {
    const [turn, lift] = [(rng() * 2 - 1) * 1.7, 0.12 + 1.15 * rng()];
    const out = new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
    return {
      at: new Vector3(x + out.x * rx * 0.98, y + out.y * ry * 0.98, z + out.z * rz * 0.98),
      out,
      size: size * (0.8 + 0.4 * rng()) * (low ? 1.5 : 1),
      color: pick(rng, petals, petals[0] ?? 0xffffff),
      ...(eye === undefined ? {} : { eye }),
    };
  });
  if (blooms.length > 0) {
    parts.matte.push(blossoms(blooms, detail));
  }
}

/** 一叢龍舌蘭：從中心往外張開的劍葉，外圈低、裡圈直；每一片兩面都看得到。low 的葉子是一個尖的三角形。 */
export function agave(parts: Parts, [x, y, z]: Point, reach: number, color: number, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const count = low ? 7 : 13;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let leaf = 0; leaf < count; leaf += 1) {
    const turn = leaf * 2.4 + 0.3 * rng();
    const inner = leaf / count;
    const [out, up] = [reach * (1 - 0.72 * inner), reach * (0.62 + 0.75 * inner) * (0.9 + 0.2 * rng())];
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const at = (along: number, high: number, side: number): Vector3 => new Vector3(x + sin * along + cos * side, y + high, z + cos * along - sin * side);
    const wide = reach * 0.13;
    const blade = low ? [at(0.05, 0, -wide), at(0.05, 0, wide), at(out, up, 0)] : [at(0.05, 0, -wide * 0.6), at(0.05, 0, wide * 0.6), at(out * 0.55, up * 0.62, wide), at(out, up, 0), at(out * 0.55, up * 0.62, -wide)];
    faces.push(blade, [...blade].reverse());
    const tone = shade(color, 0.72 + 0.46 * rng());
    colors.push(tone, shade(tone, 0.72));
  }
  parts.matte.push(polygons(faces, colors));
}

/** 一格一格的瓷磚：每一格的顏色由欄、列決定，格與格之間露出縫。 */
export function tiles([x0, x1]: Span, [y0, y1]: Span, z: number, size: number, color: (column: number, row: number, columns: number, rows: number) => number): BufferGeometry {
  const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((y1 - y0) / size))];
  const [wide, tall, gap] = [(x1 - x0) / columns, (y1 - y0) / rows, 0.012];
  const [faces, colors]: [Vector3[][], number[]] = [[quad(x0, x1, y0, y1, z)], [0x8f887a]];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [left, low] = [x0 + column * wide, y0 + row * tall];
      faces.push(quad(left + gap, left + wide - gap, low + gap, low + tall - gap, z + 0.015));
      colors.push(color(column, row, columns, rows));
    }
  }
  return polygons(faces, colors);
}
