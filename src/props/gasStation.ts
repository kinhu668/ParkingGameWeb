// 1-4 推車地獄旁邊的會員加油站：大平棚、三座加油島、六台加油機、中間島上的服務亭。是佈景，玩家開不進去。
// 單位是英尺，最後整組換成公尺。本地座標：原點在棚子的中心，y = 0 是柏油；加油島沿著 z 排，車停在島的兩側（±X）。
// 停車場在 −X 那一側：看得最多的是西面的招牌與西南角，距離 60–140 ft。
// 加油機、柱子這些重複的東西先做一份（正面朝 +Z、原點在底下的中心），再用 place 擺到每個位置。
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { face, glowing, item, lightRoom, plain, stocked, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { assembleBuilding, createParts, disc, panel, stain, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const TEAL = 0x12706c;
const TEAL_LIGHT = 0x1f8f8a;
const ORANGE = 0xe8822a;
const CREAM = 0xf6efdc;
const WHITE = 0xeceae4;
const SILVER = 0xaeadaa;
const STAINLESS = 0xc9cdce;
const CHARCOAL = 0x2b2f31;
const BLACK = 0x17191b;
const YELLOW = 0xd9a11c;

/** 棚子：半寬、轉角的半徑、收邊的底、鋼板的底面、屋面、收邊的頂；INNER 是收邊內側的位置。 */
const HALF = 24;
const CORNER = 1.7;
const UNDER = 14.5;
const DECK = 14.9;
const ROOF = 16.5;
const TOP = 17.65;
const INNER = 23.05;

/** 加油島的 x；島的半寬、半長與高度；島上的柱子、擦窗用具與加油機的 z。 */
const ISLANDS = [-12, 0, 12] as const;
const ISLAND = { half: 1.6, long: 16, top: 0.5 } as const;
const COLUMN_Z = 9.4;
const SERVICE_Z = 6.6;
const PUMP_Z = 12.6;

const SHOWN = ['front', 'left', 'right', 'up'] as const;
const AROUND = ['front', 'back', 'left', 'right'] as const;

// ── 形狀 ─────────────────────────────────────────────────────────────────

/** 外框上的一點與它朝外的方向。 */
interface Station {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}

/** 圓角方框走一圈（從上面看逆時針）。半徑等於半寬時，兩端就是半圓。 */
function outline(halfX: number, halfZ: number, radius: number, steps: number): Station[] {
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
  return corners
    .flatMap(([sideX, sideZ], corner) =>
      Array.from({ length: steps + 1 }, (_, step) => {
        const angle = (1 - corner - step / steps) * (Math.PI / 2);
        const [nx, nz] = [Math.cos(angle), Math.sin(angle)];
        return { x: sideX * (halfX - radius) + nx * radius, z: sideZ * (halfZ - radius) + nz * radius, nx, nz };
      }),
    )
    .filter(({ x, z }, index, all) => {
      const before = all[(index + all.length - 1) % all.length];
      return before === undefined || Math.hypot(x - before.x, z - before.z) > 1e-4;
    });
}

/** 剖面上的一點：離外框多遠（往外為正）、高度，與從這一點到下一點那一段的顏色。 */
type ProfilePoint = readonly [out: number, y: number, color: number];

/** 圓弧上的剖面點：從 from 度到 to 度（0 = 朝外、90 = 朝上），不含最後一點。 */
function curl(centerOut: number, centerY: number, radius: number, from: number, to: number, steps: number, color: number): ProfilePoint[] {
  return Array.from({ length: steps }, (_, step) => {
    const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
    return [centerOut + radius * Math.cos(angle), centerY + radius * Math.sin(angle), color] as const;
  });
}

/**
 * 剖面沿著外框掃一圈（closed = false：只掃過給的那幾點）。剖面的走向是由內側底下往外、往上、再往內，每一段才都朝外；
 * 轉折小的地方兩段的法線接起來，看起來是圓的。
 */
function sweep(path: readonly Station[], profile: readonly ProfilePoint[], closed = true): BufferGeometry {
  const slopes = profile.slice(0, -1).map(([out, y], index) => {
    const [nextOut, nextY] = profile[index + 1] ?? [out, y];
    const length = Math.hypot(nextOut - out, nextY - y);
    return { across: (nextY - y) / length, up: (out - nextOut) / length };
  });
  /** 一段的一端的法線：與隔壁那一段的轉折小於 40° 就取平均。 */
  const blended = (own: number, other: number): readonly [number, number] => {
    const [a, b] = [slopes[own] ?? { across: 1, up: 0 }, slopes[other]];
    if (b === undefined || a.across * b.across + a.up * b.up < 0.76) {
      return [a.across, a.up];
    }
    const length = Math.hypot(a.across + b.across, a.up + b.up);
    return [(a.across + b.across) / length, (a.up + b.up) / length];
  };
  const stops = closed ? [...path, ...path.slice(0, 1)] : path;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (const [index, from] of profile.slice(0, -1).entries()) {
    const to = profile[index + 1] ?? from;
    const ends = [[from, blended(index, index - 1)], [to, blended(index, index + 1)]] as const;
    const first = positions.length / 3;
    paint.setHex(from[2]);
    for (const [stop, { x, z, nx, nz }] of stops.entries()) {
      for (const [[out, y], [across, up]] of ends) {
        positions.push(x + nx * out, y, z + nz * out);
        normals.push(nx * across, up, nz * across);
        colors.push(paint.r, paint.g, paint.b);
      }
      if (stop + 1 < stops.length) {
        const a = first + stop * 2;
        indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
      }
    }
  }
  return mesh(positions, normals, colors, 3, indices);
}

/** 自己算好頂點的幾何；水痕的顏色帶透明度（四個數），而且沒有貼圖座標，與套件的 drips 一樣。 */
function mesh(positions: number[], normals: number[], colors: number[], channels: 3 | 4, indices: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  if (channels === 3) {
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  }
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), channels));
  geometry.setIndex(indices);
  return geometry;
}

/** 外框圍起來的頂面。 */
function cap(path: readonly Station[], out: number, y: number, color: number): BufferGeometry {
  return polygons([path.map(({ x, z, nx, nz }) => new Vector3(x + nx * out, y, z + nz * out))], color);
}

/** 彎的圓管：通過每一點的平滑曲線。 */
function pipe(points: readonly Point[], radius: number, color: number, segments: number, sides: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  return tinted(new TubeGeometry(curve, segments, radius, sides), color);
}

/** 兩點之間的圓桿，兩端可以不一樣粗。 */
function rod(from: Point, to: Point, startRadius: number, endRadius: number, color: number, sides: number): BufferGeometry {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const axis = end.clone().sub(start);
  const geometry = new CylinderGeometry(endRadius, startRadius, axis.length(), sides).applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize()),
  );
  const middle = start.add(end).multiplyScalar(0.5);
  return tinted(geometry.translate(middle.x, middle.y, middle.z), color);
}

/** 遠看像字的短線：貼紙與告示上看不清的小字（朝 +Z）。 */
function scribble(x0: number, x1: number, y: number, height: number, z: number, color: number, rng: Rng): BufferGeometry {
  const words: Vector3[][] = [];
  for (let x = x0; x < x1 - height; ) {
    const end = Math.min(x1, x + height * (1.4 + 3.2 * rng()));
    words.push([new Vector3(x, y, z), new Vector3(end, y, z), new Vector3(end, y + height, z), new Vector3(x, y + height, z)]);
    x = end + height * 0.7;
  }
  return polygons(words, color);
}

/** 平放的污漬（朝上）：每個頂點給一個透明度。 */
function smear(positions: number[], alphas: readonly number[], indices: number[]): BufferGeometry {
  return mesh(positions, alphas.flatMap(() => [0, 1, 0]), alphas.flatMap((alpha) => [1, 1, 1, alpha]), 4, indices);
}

/** 一灘不規則的圓：中間深、邊緣淡掉。 */
function blot(radius: number, strength: number, rng: Rng): BufferGeometry {
  const rim = 11;
  const positions = [0, 0, 0];
  const indices: number[] = [];
  for (let step = 0; step < rim; step += 1) {
    const angle = (step / rim) * Math.PI * 2;
    const reach = radius * (0.65 + 0.6 * rng());
    positions.push(Math.cos(angle) * reach, 0, -Math.sin(angle) * reach);
    indices.push(0, step + 1, ((step + 1) % rim) + 1);
  }
  return smear(positions, [strength, ...Array.from({ length: rim }, () => 0)], indices);
}

interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turnDeg?: number;
}

/** 把做好的一份零件擺到每一個位置：先轉、再搬。 */
function place(parts: Parts, model: Parts, spots: readonly Spot[]): void {
  for (const kind of Object.keys(model) as (keyof Parts)[]) {
    if (model[kind].length > 0) {
      const merged = mergeGeometries(model[kind]);
      parts[kind].push(...spots.map(({ x, y, z, turnDeg = 0 }) => merged.clone().rotateY((turnDeg * Math.PI) / 180).translate(x, y, z)));
    }
  }
}

/** 原地轉幾個方向各擺一份。 */
function turned(...degrees: readonly number[]): Spot[] {
  return degrees.map((turnDeg) => ({ x: 0, y: 0, z: 0, turnDeg }));
}

/** 頂點顏色乘上那個位置的光。 */
function relight(geometry: BufferGeometry, light: (at: Vector3) => Rgb): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  const at = new Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    const [r, g, b] = light(at.fromBufferAttribute(positions, index));
    colors.setXYZ(index, colors.getX(index) * r, colors.getY(index) * g, colors.getZ(index) * b);
  }
  return geometry;
}

/**
 * 棚子底下的光：引擎只有偏藍的天光，少了白鋼板與燈灑下來的光，米色會變成灰綠色。
 * 所以越靠近鋼板的東西顏色調得越暖；太陽斜著照得到的都在下面，改得少。
 */
function lampWarmth({ y }: Vector3): Rgb {
  const near = Math.min(1, y / 9);
  return [1 + 0.34 * near, 1 - 0.05 * near, 1 - 0.34 * near];
}

// ── 棚子 ─────────────────────────────────────────────────────────────────

/** 收邊的色帶：比上下兩道圓邊退進去多少，橘線與藍綠色帶的高度；每一面分成幾片。 */
const BAND = { back: 0.16, orange: 14.98, low: 15.19, high: 17.12, panels: 5 } as const;

/** 收邊：下緣一道圓的米色邊、橘線、退進去的藍綠色帶、上緣一道圓的米色邊。 */
function fascia(parts: Parts, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 2 : 5;
  const turns = detail === 'low' ? 2 : 6;
  const path = outline(HALF, HALF, CORNER, turns);
  const inner = INNER - HALF;
  const lower = (radius: number, color: number): ProfilePoint[] => curl(-0.4, UNDER + 0.4, radius, -90, 0, steps, color);
  const upper = (radius: number, color: number): ProfilePoint[] => curl(-0.33, TOP - 0.33, radius, 0, 90, steps, color);
  parts.trim.push(
    sweep(path, [
      [inner, UNDER, CREAM],
      ...lower(0.4, CREAM),
      [0, UNDER + 0.4, CREAM],
      [0, BAND.orange, shade(CREAM, 0.7)],
      [-BAND.back, BAND.orange, CREAM],
    ]),
    sweep(path, [
      [-BAND.back, BAND.high, shade(CREAM, 0.6)],
      [0, BAND.high, CREAM],
      ...upper(0.33, CREAM),
      [-0.33, TOP, CREAM],
      [inner, TOP - 0.05, 0xb9bbb6],
      [inner, ROOF, 0xb9bbb6],
    ]),
  );
  // 橘線用招牌字的材質：天黑後跟字一起亮。
  parts.letters.push(sweep(path, [[-BAND.back, BAND.orange, ORANGE], [-BAND.back, BAND.low, ORANGE]]));
  for (let corner = 0; corner < 4; corner += 1) {
    const arc = path.slice(corner * (turns + 1), (corner + 1) * (turns + 1));
    parts.enamel.push(sweep(arc, [[-BAND.back, BAND.low, TEAL], [-BAND.back, BAND.high, TEAL]], false));
  }

  // 一面的直段：一片一片的鋁板，深淺與角度差一點點（倒影才不會連成一整面鏡子），中間是深色的縫。
  const side = createParts();
  const rng = createRng(0x3f1d);
  const flat = HALF - CORNER;
  const wide = (2 * flat) / BAND.panels;
  const [tall, middle] = [(BAND.high - BAND.low) / 2, (BAND.high + BAND.low) / 2];
  side.trim.push(
    panel(-flat, flat, BAND.low, BAND.high, HALF - BAND.back - 0.05, 0x0b2b2a),
    // 收邊裡面看不到的一片，朝內：影子只畫背光的面，少了它太陽會從收邊透進來。
    panel(-INNER, INNER, UNDER, DECK + 0.42, -INNER - 0.02, WHITE),
  );
  for (let index = 0; index < BAND.panels; index += 1) {
    side.enamel.push(
      panel(-wide / 2 + 0.03, wide / 2 - 0.03, -tall, tall, 0, shade(TEAL, 0.93 + 0.13 * rng()))
        .rotateX(0.012 * (rng() - 0.5))
        .rotateY(0.006 * (rng() - 0.5))
        .translate(-flat + (index + 0.5) * wide, middle, HALF - BAND.back),
    );
  }
  for (let joint = 0; detail === 'high' && joint <= BAND.panels; joint += 1) {
    const x = -flat + joint * wide;
    const line = [-0.025, 0.025].map((dx) => ({ x: x + dx, z: HALF, nx: 0, nz: 1 }));
    const dark = shade(CREAM, 0.4);
    side.trim.push(
      sweep(line, [...lower(0.42, dark).slice(1), [0.02, UNDER + 0.4, dark], [0.02, BAND.orange, dark]], false),
      sweep(line, [[0.02, BAND.high, dark], ...upper(0.35, dark)], false),
    );
    side.stains.push(stain(x, 0.5, BAND.high, 2, 1.5, HALF - BAND.back, 700 + joint));
  }
  side.stains.push(
    stain(0, 2 * flat, BAND.high, detail === 'low' ? 10 : 26, 0.9, HALF - BAND.back, 500),
    stain(0, 2 * flat, TOP - 0.3, detail === 'low' ? 6 : 18, 0.25, HALF, 600),
  );
  place(parts, side, turned(0, 90, 180, 270));

  parts.letters.push(
    lettering(signText('warehouse_club', 'BULKWORTH FUEL'), { x: 0, y: 15.38, z: 0, height: 1.55, depth: 0.3, color: CREAM }, detail)
      .rotateY(-Math.PI / 2)
      .translate(-HALF + BAND.back - 0.02, 0, 0),
  );
}

/** 燈的 x、z，與方形燈框的半寬。燈嵌在兩片鋼板中間的那道溝上，所以 z 是一片鋼板寬度的倍數。 */
const LAMPS_X = [-18.4, -6, 6, 18.4] as const;
const LAMPS_Z = [-16, -8, 0, 8, 16].map((pans) => (pans * INNER) / 20);
const LAMP_HALF = 1.06;

/**
 * 棚子底面：一片一片的白鋼板，之間一道往上凹的溝；燈的地方挖空。
 * 鋼板的光是地面反射上來的（引擎不算），所以明暗直接烘在顏色裡：越靠近外緣越亮，天黑後由自己的燈照亮。
 */
function soffit(parts: Parts, detail: VehicleDetail, lampsLit: boolean): void {
  const light = ({ x, z }: Vector3): Rgb => {
    const edge = Math.max(Math.abs(x), Math.abs(z)) / INNER;
    const level = lampsLit ? 0.5 : 0.17 + 0.11 * edge * edge;
    return [level, level, level];
  };
  const above = new Vector3(0, 1000, 0);
  const rng = createRng(0x50f1);
  const pans = detail === 'low' ? 20 : 40;
  const pitch = (2 * INNER) / pans;
  const [half, deep] = [0.08, 0.2];
  // 低細節的鋼板比燈寬，不挖洞：燈面直接貼在底下。
  const lampOn = (z: number): boolean => detail === 'high' && LAMPS_Z.some((lamp) => Math.abs(lamp - z) < 0.1);
  /** 從左到右的分段；有燈的那一排扣掉燈的位置。 */
  const runs = (lamps: boolean): (readonly [number, number])[] => {
    const edges = lamps ? LAMPS_X.flatMap((x) => [x - LAMP_HALF + 0.02, x + LAMP_HALF - 0.02]) : [];
    const stops = [-INNER, ...(detail === 'low' ? [0] : [-14, 0, 14]), INNER, ...edges].sort((a, b) => a - b);
    return stops
      .slice(0, -1)
      .map((from, index) => [from, stops[index + 1] ?? from] as const)
      .filter(([from, to]) => !lamps || !LAMPS_X.some((x) => Math.abs((from + to) / 2 - x) < LAMP_HALF));
  };
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const strip = (lamps: boolean, y0: number, z0: number, y1: number, z1: number, color: number): void => {
    for (const [x0, x1] of runs(lamps)) {
      faces.push([new Vector3(x0, y0, z0), new Vector3(x1, y0, z0), new Vector3(x1, y1, z1), new Vector3(x0, y1, z1)]);
      colors.push(color);
    }
  };
  for (let index = 0; index < pans; index += 1) {
    const [z0, z1] = [-INNER + index * pitch, -INNER + (index + 1) * pitch];
    strip(lampOn(z0) || lampOn(z1), DECK, z0 + half, DECK, z1 - half, shade(WHITE, 0.92 + 0.12 * rng()));
    if (index > 0) {
      strip(lampOn(z0), DECK, z0 - half, DECK + deep, z0, shade(WHITE, 0.45));
      strip(lampOn(z0), DECK + deep, z0, DECK, z0 + half, shade(WHITE, 0.7));
    }
  }
  // 底面的材質不投影：上面另外墊一片從外面看不到的板子，太陽才不會從棚子透下來。
  parts.trim.push(only(block(-INNER, INNER, DECK + 0.4, DECK + 0.45, -INNER, INNER, WHITE), 'down'));
  const lip = sweep(outline(INNER, INNER, CORNER - HALF + INNER, detail === 'low' ? 2 : 6), [[0, DECK + 0.05, WHITE], [0, UNDER, WHITE]]);
  parts.inside.push(plain(relight(polygons(faces, colors, above), light)), plain(relight(lip, light)));
  if (detail === 'high') {
    hangers(parts, light);
  }
}

/** 嵌在鋼板裡的方形 LED 燈：邊框、往上凹的四壁（也被照亮，遠遠斜看才看得到光）、發光的燈面。 */
function lamps(parts: Parts, detail: VehicleDetail): void {
  const lamp = createParts();
  const [low, hole] = [DECK - 0.05, 0.92];
  const lens = detail === 'low' ? low : DECK + 0.17;
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const sides = ring.map((from, index) => [from, ring[(index + 1) % 4] ?? from] as const);
  const at = ([x, z]: readonly [number, number], size: number, y: number): Vector3 => new Vector3(x * size, y, z * size);
  lamp.inside.push(
    glowing(polygons(sides.map(([a, b]) => [at(a, LAMP_HALF, low), at(b, LAMP_HALF, low), at(b, hole, low), at(a, hole, low)]), WHITE, new Vector3(0, 1000, 0)), [0.34, 0.35, 0.36]),
    glowing(only(block(-hole, hole, lens, lens + 0.05, -hole, hole, WHITE), 'down'), [4.6, 4.7, 4.9]),
  );
  if (detail === 'high') {
    lamp.inside.push(glowing(polygons(sides.map(([a, b]) => [at(a, hole, low), at(b, hole, low), at(b, hole, lens), at(a, hole, lens)]), WHITE), [2.2, 2.25, 2.3]));
  }
  place(parts, lamp, LAMPS_X.flatMap((x) => LAMPS_Z.map((z) => ({ x, y: 0, z }))));
}

/** 底面下的東西：鋼板兩段相接的縫、兩根電管與接線盒、監視器的半球罩、幾塊滲水的痕跡。 */
function hangers(parts: Parts, light: (at: Vector3) => Rgb): void {
  const rng = createRng(0x9a7e);
  for (const x of [-14, 0, 14]) {
    parts.inside.push(plain(relight(only(block(x - 0.03, x + 0.03, DECK - 0.02, DECK, -INNER, INNER, shade(WHITE, 0.62)), 'down'), light)));
  }
  for (const z of [-4.4, 4.9]) {
    parts.inside.push(plain(relight(only(block(-INNER, INNER, DECK - 0.14, DECK - 0.02, z - 0.06, z + 0.06, 0xb4b6b2), 'front', 'back', 'down'), light)));
    for (const x of [-15, -3, 9, 20]) {
      parts.inside.push(plain(relight(only(block(x - 0.22, x + 0.22, DECK - 0.24, DECK - 0.02, z - 0.22, z + 0.22, 0x9fa29e), ...AROUND, 'down'), light)));
    }
  }
  for (const [x, z] of [[-21, -6.4], [-21, 6.4], [0, 14.4], [21, 0]] as const) {
    parts.trim.push(tube(0.42, 0.42, 0.12, x, DECK - 0.12, z, 0xd4d8d8, 12));
    parts.enamel.push(tinted(new SphereGeometry(0.34, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(x, DECK - 0.1, z), 0x14171a));
  }
  for (const [x, z, size] of [[-12.4, -8.2, 1.3], [-0.6, 8.4, 1], [-21.6, 13, 0.9], [11, -11, 1.2], [-9, 20.6, 0.8]] as const) {
    parts.stains.push(blot(size, 0.32, rng).rotateX(Math.PI).translate(x, DECK - 0.045, z));
  }
}

/** 屋面：從中間往兩邊斜的金屬浪板、兩側的水溝與落水口；收邊的背後看得到斜撐。 */
function roof(parts: Parts, detail: VehicleDetail): void {
  const sheet = 0xc3c5c0;
  const [ridge, eave] = [ROOF + 0.45, ROOF + 0.12];
  const edge = INNER - 1.2;
  const model = createParts();
  const rng = createRng(0x2007);
  const bays = detail === 'low' ? 10 : 30;
  const bay = (2 * INNER) / bays;
  for (let index = 0; index < bays; index += 1) {
    const [x0, x1] = [-INNER + index * bay, -INNER + (index + 1) * bay];
    const corners = [new Vector3(x0, ridge, 0), new Vector3(x0, eave, edge), new Vector3(x1, eave, edge), new Vector3(x1, ridge, 0)];
    model.trim.push(polygons([corners], shade(sheet, 0.88 + 0.14 * rng())));
    if (index > 0) {
      model.trim.push(only(bar([x0, ridge + 0.05, 0], [x0, eave + 0.05, edge], 0.17, shade(sheet, 0.8)), 'left', 'right', 'up'));
    }
  }
  model.trim.push(only(block(-INNER, INNER, ROOF - 0.1, ROOF, edge, INNER, 0x74776f), 'up'));
  for (let patch = 0; detail === 'high' && patch < 7; patch += 1) {
    // 水停得比較久的地方積的灰：拉長、順著坡，貼著浪板的頂。
    const [x, z] = [(rng() - 0.5) * 40, 5 + 13 * rng()];
    model.stains.push(blot(2.2 + 1.6 * rng(), 0.26, rng).scale(0.7, 1, 1.5).rotateX((ridge - eave) / edge).translate(x, ridge + 0.17 - ((ridge - eave) * z) / edge, z));
  }
  for (const x of ISLANDS) {
    model.metal.push(disc(0.5, x, ROOF + 0.03, INNER - 0.6, 0x2b2f31, 8));
    model.stains.push(blot(1.6, 0.5, createRng(x + 90)).translate(x, ROOF + 0.05, INNER - 0.6));
  }
  if (detail === 'high') {
    for (let along = -20; along <= 20; along += 5) {
      model.metal.push(only(bar([along, TOP - 0.35, INNER], [along, ROOF + 0.05, INNER - 1.1], 0.14, 0x8b8f8c), 'left', 'right', 'up'));
    }
  }
  place(parts, model, turned(0, 180));
  // 三根油槽的通氣管、招牌的電源箱與沿著屋脊的電管。
  const segments = detail === 'low' ? 5 : 8;
  for (const x of [15.4, 16.2, 17]) {
    parts.metal.push(tube(0.1, 0.1, 3.6, x, ROOF, -20.4, 0xd6d8d3, segments), tube(0.22, 0.22, 0.26, x, ROOF + 3.6, -20.4, 0x8f9390, segments), disc(0.22, x, ROOF + 3.86, -20.4, 0x8f9390, segments));
  }
  parts.metal.push(
    only(block(14.9, 17.5, ROOF + 2.2, ROOF + 2.34, -20.6, -20.2, 0x8b8f8c), ...SHOWN, 'back'),
    only(block(-21.6, -20.2, ROOF, ROOF + 1.4, -3, -0.6, 0xa9ada9), ...SHOWN, 'back'),
    only(block(-20.4, 14, ridge + 0.1, ridge + 0.24, 0.9, 1.04, 0x9a9e9a), 'front', 'back', 'up'),
  );
}

/** 柱子（原點在島面上）：藍綠色的底座與橘線、米色的包板、頂上接到鋼板的套環、一根落水管與一根電管。 */
function column(detail: VehicleDetail): Parts {
  const model = createParts();
  const height = DECK - ISLAND.top;
  const path = (half: number): Station[] => outline(half, half, 0.12, 1);
  const joints = detail === 'low' ? [] : [6.9, 10.2];
  model.trim.push(
    sweep(path(0.68), [[0, 0, CHARCOAL], [0, 0.3, CHARCOAL], [-0.08, 0.36, CHARCOAL]]),
    sweep(path(0.6), [[0, 3.5, CREAM], [0, height - 0.4, CREAM]]),
    ...joints.map((y) => sweep(path(0.62), [[0, y, shade(CREAM, 0.35)], [0, y + 0.05, CREAM]])),
    sweep(path(0.86), [[-0.26, height - 0.6, CREAM], [0, height - 0.42, CREAM], [0, height, CREAM]]),
  );
  model.enamel.push(sweep(path(0.63), [[0, 0.3, TEAL], [0, 3.42, ORANGE], [0, 3.56, ORANGE], [-0.03, 3.56, ORANGE]]));
  const pipeZ = 0.77;
  model.metal.push(tube(0.15, 0.15, height - 0.85, 0, 0.35, pipeZ, 0xd2c8b0, detail === 'low' ? 4 : 8));
  if (detail === 'high') {
    model.metal.push(
      bar([0, 0.5, pipeZ], [0, 0.02, pipeZ + 0.22], 0.24, 0xb9b4a4),
      ...[2.2, 5.6, 9, 12.4].map((y) => only(block(-0.24, 0.24, y, y + 0.1, 0.6, pipeZ + 0.18, 0xa9a698), ...SHOWN, 'down')),
      only(block(0.36, 0.44, 4.4, height - 0.5, 0.6, 0.68, 0xb9b8ae), 'front', 'left', 'right'),
      only(block(0.24, 0.56, 4, 4.4, 0.6, 0.76, 0xa8aaa4), ...SHOWN, 'down'),
    );
    // 保險桿的高度磨出來的黑痕，與靠近地面的髒。
    const rng = createRng(0xc01a);
    for (const turn of [0, 1, 2, 3]) {
      model.stains.push(
        blot(0.42, 0.4, rng).rotateX(Math.PI / 2).translate(0.2 * (rng() - 0.5), 1.3 + 0.5 * rng(), 0.66).rotateY((turn * Math.PI) / 2),
      );
    }
  }
  return model;
}

// ── 地面與加油島 ─────────────────────────────────────────────────────────

/** 棚子底下的水泥板：越往中間照到的天光越少；分割縫，與外圍一道擋油的淺溝。 */
function slab(parts: Parts, detail: VehicleDetail): void {
  const color = 0x96928a;
  const cells = detail === 'low' ? 4 : 8;
  const at = (step: number): number => -HALF + (2 * HALF * step) / cells;
  const faces = Array.from({ length: cells * cells }, (_, index) => {
    const [column, row] = [index % cells, Math.floor(index / cells)];
    const [x0, x1, z0, z1] = [at(column), at(column + 1), at(row), at(row + 1)];
    return [new Vector3(x0, 0.1, z1), new Vector3(x1, 0.1, z1), new Vector3(x1, 0.1, z0), new Vector3(x0, 0.1, z0)];
  });
  const open = ({ x, z }: Vector3): Rgb => {
    const inside = Math.min(HALF - Math.abs(x), HALF - Math.abs(z)) / HALF;
    const level = 1 - 0.42 * inside * (2 - inside);
    return [level, level, level];
  };
  parts.stone.push(
    relight(polygons(faces, color), open),
    only(block(-HALF, HALF, 0, 0.1, -HALF, HALF, color), ...AROUND),
  );
  const joint = (x0: number, x1: number, z0: number, z1: number): BufferGeometry => only(block(x0, x1, 0.1, 0.12, z0, z1, 0x3f3c37), 'up');
  for (const offset of [-12, 0, 12]) {
    parts.stone.push(joint(-HALF, HALF, offset - 0.03, offset + 0.03), joint(offset - 0.03, offset + 0.03, -HALF, HALF));
  }
  for (const inset of detail === 'low' ? [0.9] : [0.75, 1.05]) {
    const edge = HALF - inset;
    for (const side of [-edge, edge]) {
      parts.stone.push(joint(-edge, edge, side - 0.04, side + 0.04), joint(side - 0.04, side + 0.04, -edge, edge));
    }
  }
  tracks(parts, detail);
}

/** 車道上兩道磨黑的輪胎痕，與加油的位置滴下來的油。 */
function tracks(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0x57a1);
  const y = 0.14;
  for (const lane of [-17.6, -6, 6, 17.6]) {
    for (const wheel of [-2.5, 2.5]) {
      const positions: number[] = [];
      const alphas: number[] = [];
      const indices: number[] = [];
      const steps = 6;
      for (let step = 0; step <= steps; step += 1) {
        const z = -23.5 + (47 * step) / steps;
        const x = lane + wheel + 0.5 * (rng() - 0.5);
        positions.push(x - 0.55, y, z, x, y, z, x + 0.55, y, z);
        alphas.push(0, step % steps === 0 ? 0 : 0.2 + 0.16 * rng(), 0);
        if (step < steps) {
          const a = step * 3;
          indices.push(a, a + 3, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 1, a + 5, a + 2);
        }
      }
      parts.stains.push(smear(positions, alphas, indices));
    }
    for (let drop = 0; drop < (detail === 'low' ? 3 : 11); drop += 1) {
      const [x, z] = [lane + 5 * (rng() - 0.5), 36 * (rng() - 0.5)];
      parts.stains.push(blot(0.3 + 0.75 * rng(), 0.4 + 0.4 * rng(), rng).translate(x, y + 0.02, z));
    }
  }
}

/** 一座加油島：磨舊的鋼邊、中間的水泥；兩端刷成黃色，各有一道 U 形護欄。 */
function island(detail: VehicleDetail): Parts {
  const model = createParts();
  const { half, long, top } = ISLAND;
  const path = outline(half, long, half, detail === 'low' ? 3 : 7);
  const steel = 0x8d908e;
  const worn = shade(steel, 1.3);
  model.metal.push(sweep(path, [[0, 0, shade(steel, 0.62)], [0, 0.16, steel], [0, top - 0.07, worn], [-0.07, top, worn], [-0.22, top, steel]]));
  model.stone.push(cap(path, -0.22, top, 0xa39e91));

  const end = createParts();
  const nose = path.filter(({ z }) => z < half - long + 0.01);
  // 黃漆貼著鋼邊再包一層。
  end.metal.push(sweep(nose, [[0.02, 0.05, YELLOW], [0.02, top - 0.07, YELLOW], [-0.06, top + 0.02, YELLOW], [-0.24, top + 0.02, YELLOW]], false));
  const [reach, tall, z] = [1.02, 2.75, 1.05 - long];
  const post: readonly Point[] = [[reach, 0.4, z], [reach, 1.5, z], [reach, tall - 0.2, z], [reach - 0.13, tall + 0.25, z], [reach - 0.55, tall + 0.43, z]];
  const guard: readonly Point[] = [...post, [0, tall + 0.45, z], ...post.map((point): Point => [-point[0], point[1], z]).reverse()];
  end.metal.push(pipe(guard, 0.19, YELLOW, detail === 'low' ? 9 : 20, detail === 'low' ? 4 : 8));
  if (detail === 'high') {
    end.metal.push(...[-reach, reach].map((x) => tube(0.3, 0.34, 0.06, x, top, z, 0x6f6c63, 9)));
  }
  place(model, end, turned(0, 180));
  return model;
}

// ── 加油機 ───────────────────────────────────────────────────────────────

/** 三支油槍的 x、油管往上接到頂蓋的 x、槍身的顏色。 */
const NOZZLES = [
  { x: -1, up: -1.56, color: 0x34383b },
  { x: -0.08, up: 0.4, color: TEAL_LIGHT },
  { x: 0.84, up: 1.56, color: ORANGE },
] as const;
/** 機頭正面的位置。 */
const HEAD_Z = 0.98;

/** 加油機的一面（朝 +Z）：下面的門、油槍座、螢幕與刷卡機、頂蓋上亮著的面板。 */
function pumpFace(detail: VehicleDetail): Parts {
  const model = createParts();
  model.enamel.push(
    ...[-0.78, 0.78].map((x) => only(block(x - 0.72, x + 0.72, 0.36, 2.16, 0.86, 0.93, TEAL), ...SHOWN)),
    // 螢幕的黑玻璃。
    only(block(-1.4, 0.22, 4.72, 6.16, HEAD_Z, HEAD_Z + 0.05, 0x0c0e10), ...SHOWN),
  );
  model.steel.push(only(block(-1.42, 1.42, 2.35, 2.47, 0.5, 1, STAINLESS), 'front', 'up'));
  model.trim.push(panel(-1.62, 1.62, 2.2, 2.33, 0.885, ORANGE));
  model.matte.push(
    only(block(0.56, 1.42, 4.72, 6.16, HEAD_Z, HEAD_Z + 0.03, 0x4c5154), ...SHOWN),
    only(block(0.66, 1.32, 5.6, 6.02, HEAD_Z + 0.03, HEAD_Z + 0.16, BLACK), ...SHOWN, 'down'),
    ...NOZZLES.map(({ x, color }) => only(block(x - 0.4, x + 0.4, 4.22, 4.52, 0.5, 0.92, shade(color, 1.1)), 'front', 'down')),
  );
  model.inside.push(
    glowing(panel(-1.3, 0.12, 5.32, 6.06, HEAD_Z + 0.07, WHITE), [0.6, 0.84, 0.9]),
    glowing(panel(-1.3, 0.12, 4.82, 5.2, HEAD_Z + 0.07, WHITE), [0.3, 0.36, 0.3]),
    glowing(panel(0.72, 1.26, 5.68, 5.73, HEAD_Z + 0.18, WHITE), [0.3, 2.4, 0.9]),
    glowing(panel(-1.5, 1.5, 6.62, 7.24, 1.12, WHITE), [0.86, 0.8, 0.66]),
  );
  if (detail === 'low') {
    return model;
  }
  const rng = createRng(0xd15b);
  const ink = 0x2c3032;
  for (const { x } of NOZZLES) {
    model.matte.push(
      only(block(x - 0.36, x + 0.36, 2.47, 4.2, 0.5, 0.64, 0x202326), ...SHOWN),
      panel(x - 0.2, x + 0.2, 3.3, 4.1, 0.66, 0x050607),
      // 油品的按鈕與黃色的辛烷值貼紙。
      panel(x - 0.3, x - 0.02, 4.28, 4.46, 0.94, 0xf0e9d4),
      panel(x + 0.08, x + 0.28, 4.29, 4.45, 0.94, 0xe3b928),
      panel(x + 0.12, x + 0.24, 4.34, 4.4, 0.96, ink),
    );
  }
  // 數字鍵。
  for (let key = 0; key < 12; key += 1) {
    const [left, low] = [0.68 + (key % 3) * 0.21, 4.84 + Math.floor(key / 3) * 0.17];
    model.matte.push(panel(left, left + 0.16, low, low + 0.12, HEAD_Z + 0.05, key === 2 ? 0x3f8a4a : 0xc9ccc9));
  }
  // 門上的鎖、散熱縫與貼紙。
  model.steel.push(...[-0.18, 0.18].map((x) => only(block(x - 0.05, x + 0.05, 1.2, 1.36, 0.93, 0.97, STAINLESS), 'front', 'up')));
  model.matte.push(
    ...[-0.78, 0.78].flatMap((x) => [0.52, 0.64, 0.76].map((y) => panel(x - 0.46, x + 0.46, y, y + 0.05, 0.95, 0x062c2a))),
    panel(0.44, 1.3, 1.28, 1.92, 0.95, 0xeae3cf),
    panel(0.5, 0.8, 1.36, 1.84, 0.97, 0xb8261f),
    ...[1.74, 1.64, 1.54, 1.44].map((y) => scribble(0.86, 1.25, y, 0.045, 0.97, ink, rng)),
    scribble(-1.3, -0.4, 1.72, 0.07, 0.95, CREAM, rng),
  );
  model.inside.push(
    glowing(panel(-1.3, 0.12, 5.88, 6.06, HEAD_Z + 0.09, WHITE), [0.04, 0.3, 0.28]),
    glowing(panel(-1.2, -0.55, 5.42, 5.78, HEAD_Z + 0.09, WHITE), [1.1, 0.46, 0.1]),
    glowing(scribble(-0.42, 0.06, 5.68, 0.06, HEAD_Z + 0.09, WHITE, rng), [0.08, 0.2, 0.2]),
    glowing(scribble(-0.42, 0.06, 5.52, 0.06, HEAD_Z + 0.09, WHITE, rng), [0.08, 0.2, 0.2]),
    ...[4.89, 5.05].map((y) => glowing(scribble(-0.6, 0.04, y, 0.09, HEAD_Z + 0.09, WHITE, rng), [0.03, 0.05, 0.03])),
    // 頂蓋面板上的圖案：一滴油，與從它拉出去的兩道線。
    glowing(
      polygons([[[0, 0.42], [-0.11, 0.2], [-0.16, 0.06], [-0.1, -0.06], [0, -0.1], [0.1, -0.06], [0.16, 0.06], [0.11, 0.2]].map(([x = 0, y = 0]) => new Vector3(x - 1.12, y + 6.78, 1.14))], WHITE),
      [1.05, 0.42, 0.07],
    ),
    glowing(panel(-0.8, 1.5, 6.86, 7.02, 1.14, WHITE), [0.02, 0.2, 0.18]),
    glowing(panel(-0.8, 1.5, 6.74, 6.8, 1.14, WHITE), [1.05, 0.42, 0.07]),
  );
  return model;
}

/** 三支油槍與油管：槍掛在座上、槍柄朝下，油管從槍尾垂下來繞一個彎，再往上接到頂蓋。每一支垂得不一樣長。 */
function nozzles(detail: VehicleDetail, rng: Rng): Parts {
  const model = createParts();
  for (const { x, up, color } of NOZZLES) {
    const sag = 0.45 + 0.5 * rng();
    const lean = 0.14 * (rng() - 0.5);
    const across = (t: number): number => x + (up - x) * t + lean * Math.sin(Math.PI * t);
    const hose: readonly Point[] = [
      [x, 2.62, 1.17],
      [across(0.02), sag + 0.95, 1.2],
      [across(0.14), sag + 0.26, 1.27],
      [across(0.5), sag, 1.4],
      [across(0.88), sag + 0.3, 1.52],
      [across(1), sag + 1.1, 1.56],
      [up, 3.7, 1.52],
      [up, 5.4, 1.4],
      [up, 6.25, 1.16],
      [up, 6.5, 0.98],
    ];
    if (detail === 'low') {
      model.matte.push(only(bar([x, 4, 0.8], [x, 2.7, 1.16], 0.27, color), 'left', 'right', 'up', 'down'), pipe(hose, 0.085, BLACK, 7, 3));
      continue;
    }
    model.matte.push(
      rod([x, 4.1, 0.76], [x, 3.3, 1.08], 0.13, 0.18, color, 7),
      rod([x, 3.36, 1.06], [x, 2.6, 1.17], 0.1, 0.085, BLACK, 6),
      only(bar([x, 3.42, 1.24], [x, 3.3, 1.38], 0.055, BLACK), 'left', 'right', 'up', 'down'),
      only(bar([x, 3.3, 1.38], [x, 2.84, 1.4], 0.055, BLACK), 'left', 'right', 'up', 'down'),
      only(bar([x, 2.84, 1.4], [x, 2.7, 1.22], 0.055, BLACK), 'left', 'right', 'up', 'down'),
      pipe(hose, 0.075, BLACK, 20, 5),
    );
    model.steel.push(rod([x, 4.02, 0.78], [x, 3.84, 0.56], 0.05, 0.05, STAINLESS, 5), rod([x, 2.68, 1.17], [x, 2.5, 1.17], 0.1, 0.1, STAINLESS, 6));
    // 油管常年蹭著櫃門留下的黑印。
    model.stains.push(blot(0.3 + 0.2 * rng(), 0.45, rng).rotateX(Math.PI / 2).translate(across(0.5), sag + 0.2, 0.99));
  }
  return model;
}

/** 加油機的機身（兩面共用）：底座、下櫃、凹進去的油槍區、上半部的機頭、藍綠色的頂蓋。 */
function pumpBody(detail: VehicleDetail): Parts {
  const model = createParts();
  const topper = outline(1.82, 1.1, 0.24, detail === 'low' ? 1 : 4);
  model.trim.push(only(block(-1.58, 1.58, 0, 0.26, -0.8, 0.8, CHARCOAL), ...AROUND), only(block(-1.6, 1.6, 6.28, 6.45, -0.9, 0.9, BLACK), ...AROUND));
  model.enamel.push(
    only(block(-1.64, 1.64, 0.26, 2.35, -0.86, 0.86, SILVER), ...AROUND),
    ...[-1.7, 1.42].map((x) => only(block(x, x + 0.28, 2.35, 4.56, -0.95, 0.95, SILVER), ...AROUND)),
    only(block(-1.7, 1.7, 4.56, 6.3, -HEAD_Z, HEAD_Z, SILVER), ...AROUND, 'down'),
    sweep(topper, [[-0.2, 6.43, TEAL], [0, 6.47, TEAL], [0, 7.36, CREAM], [-0.12, 7.5, CREAM]]),
    cap(topper, -0.12, 7.5, CREAM),
  );
  model.matte.push(only(block(-1.42, 1.42, 2.35, 4.55, -0.5, 0.5, 0x101214), 'front', 'back'));
  // 兩端：下面的藍綠色面板、上面的接縫與檢驗貼紙。
  const end = createParts();
  end.enamel.push(only(block(-0.7, 0.7, 0.4, 2.15, 1.64, 1.69, TEAL), ...SHOWN));
  if (detail === 'high') {
    const rng = createRng(0x1d5e);
    end.matte.push(
      panel(-0.95, 0.95, 4.53, 4.57, 1.72, 0x3c4042),
      panel(-0.74, 0.74, 6.02, 6.05, 1.72, 0x5c6163),
      panel(-0.34, 0.3, 5.1, 5.8, 1.72, 0xe9e4d4),
      panel(-0.34, 0.3, 5.66, 5.8, 1.74, 0x24507a),
      ...[5.52, 5.4, 5.28, 5.18].map((y) => scribble(-0.28, 0.24, y, 0.05, 1.74, 0x2c3032, rng)),
      panel(-0.08, 0.14, 3.3, 3.52, 1.72, 0xe3b928),
    );
  }
  place(model, end, turned(90, -90));
  return model;
}

function pumps(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0xf0e1);
  const spots = ISLANDS.flatMap((x) => [-PUMP_Z, PUMP_Z].map((z) => ({ x, y: ISLAND.top, z })));
  const sides = spots.flatMap((spot) => [-90, 90].map((turnDeg) => ({ ...spot, turnDeg })));
  place(parts, pumpBody(detail), spots.map((spot) => ({ ...spot, turnDeg: 90 })));
  place(parts, pumpFace(detail), sides);
  for (const side of sides) {
    place(parts, nozzles(detail, rng), [side]);
  }
}

// ── 島上的東西 ───────────────────────────────────────────────────────────

/** 擦窗的服務柱：下面是垃圾桶，上面是窄一號的紙巾箱，一端掛著水桶，插著兩支刮水器。 */
function serviceUnit(detail: VehicleDetail): Parts {
  const model = createParts();
  const bin = outline(0.62, 0.56, 0.1, 1);
  const head = outline(0.4, 0.24, 0.06, 1);
  model.matte.push(
    sweep(bin, [[0, 0, CHARCOAL], [0, 2.36, TEAL], [0, 2.52, CHARCOAL], [0, 2.86, CHARCOAL], [-0.14, 2.96, CHARCOAL]]),
    cap(bin, -0.14, 2.96, CHARCOAL),
    sweep(head, [[0, 2.96, 0xb9bcb8], [0, 4.3, TEAL], [0.05, 4.34, TEAL], [0.05, 4.44, TEAL], [-0.08, 4.52, TEAL]]),
    cap(head, -0.08, 4.52, TEAL),
    only(block(0.63, 1.2, 1.72, 2.4, -0.36, 0.36, 0x43494c), ...AROUND, 'down'),
  );
  const half = createParts();
  half.matte.push(panel(-0.4, 0.4, 2.52, 2.8, 0.58, 0x060707));
  if (detail === 'high') {
    half.matte.push(
      panel(-0.24, 0.24, 3.2, 3.28, 0.26, 0x060707),
      panel(-0.15, 0.13, 2.99, 3.25, 0.28, 0xe6e8e6),
      panel(-0.26, 0.26, 3.62, 4.08, 0.26, 0x1c5f5c),
      scribble(-0.19, 0.19, 3.9, 0.06, 0.28, CREAM, createRng(0x77)),
      scribble(-0.19, 0.19, 3.76, 0.06, 0.28, CREAM, createRng(0x78)),
    );
    model.matte.push(
      only(block(0.67, 1.16, 2.3, 2.34, -0.32, 0.32, 0x18394f), 'up'),
      rod([0.86, 2.2, 0.16], [0.98, 3.55, 0.3], 0.035, 0.035, 0xc9ccca, 5),
      rod([0.95, 3.25, 0.27], [1, 3.72, 0.32], 0.055, 0.055, ORANGE, 5),
      rod([1.02, 2.2, -0.14], [0.8, 3.4, -0.24], 0.035, 0.035, 0xc9ccca, 5),
      rod([0.85, 3.12, -0.21], [0.77, 3.56, -0.25], 0.055, 0.055, 0x2b2f31, 5),
    );
  }
  place(model, half, turned(0, 180));
  return model;
}

/** 收在亭子旁邊的一疊三角錐：看得到三塊底座，與最上面那一個的錐身和反光帶。 */
function cones(): Parts {
  const model = createParts();
  const orange = 0xd9541e;
  model.matte.push(
    ...[0, 0.17, 0.34].map((y, index) => only(block(-0.55, 0.55, y, y + 0.1, -0.55, 0.55, 0x1d1f20), ...SHOWN, 'back').rotateY(0.12 * index)),
    tube(0.1, 0.42, 2.1, 0, 0.44, 0, orange, 9),
    tube(0.21, 0.31, 0.6, 0, 1.22, 0, 0xe8e6de, 9),
    disc(0.1, 0, 2.54, 0, orange, 9),
  );
  return model;
}

/** 柱子上的滅火器與緊急停止鈕（朝 +Z，貼著柱面）。 */
function safety(detail: VehicleDetail): Parts {
  const model = createParts();
  const segments = detail === 'low' ? 5 : 12;
  model.enamel.push(
    tube(0.24, 0.24, 1.3, 0, 3, 0.94, 0xb01c18, segments),
    tube(0.08, 0.24, 0.16, 0, 4.3, 0.94, 0xb01c18, segments),
    tinted(new SphereGeometry(0.2, segments, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 5.6, 0.74), 0xc4201a),
  );
  model.metal.push(
    only(block(-0.1, 0.1, 4.44, 4.62, 0.82, 1.06, 0x2a2c2d), ...SHOWN),
    only(block(-0.27, 0.27, 3.6, 3.7, 0.6, 1.2, 0x3a3c3d), ...SHOWN),
  );
  model.trim.push(only(block(-0.42, 0.42, 5.2, 6.4, 0.6, 0.66, YELLOW), ...SHOWN, 'down'), panel(-0.34, 0.34, 6.05, 6.32, 0.68, 0xb8261f));
  if (detail === 'high') {
    model.trim.push(scribble(-0.28, 0.28, 6.14, 0.1, 0.7, CREAM, createRng(0x5a)), scribble(-0.3, 0.3, 5.26, 0.06, 0.68, BLACK, createRng(0x5b)));
  }
  return model;
}

/** 柱子上的禁菸牌（朝 +Z，貼著柱面）：紅圈、斜線、底下幾行小字。 */
function warningSign(detail: VehicleDetail): Parts {
  const model = createParts();
  model.trim.push(only(block(-0.44, 0.44, 4.7, 5.95, 0.6, 0.64, 0xf1ede2), ...SHOWN, 'down'));
  model.matte.push(
    tinted(new RingGeometry(0.23, 0.32, detail === 'low' ? 8 : 20).translate(0, 5.52, 0.66), 0xb8201a),
    panel(-0.18, 0.18, 5.49, 5.55, 0.66, BLACK),
    panel(-0.27, 0.27, -0.035, 0.035, 0, 0xb8201a).rotateZ(Math.PI / 4).translate(0, 5.52, 0.68),
  );
  if (detail === 'high') {
    model.matte.push(...[4.98, 4.86, 4.78].map((y, line) => scribble(-0.34, 0.34, y, line === 0 ? 0.09 : 0.05, 0.66, BLACK, createRng(line + 40))));
  }
  return model;
}

/** 服務亭：4 × 7 ft 的現成小亭，下半是面板、上半是玻璃，裡面亮著燈；站在加寬的水泥座上。 */
function kiosk(parts: Parts, detail: VehicleDetail): void {
  const [halfX, halfZ, base] = [1.95, 3.5, ISLAND.top + 0.03];
  const [sill, head, eave, top] = [base + 3.1, base + 6.9, base + 7.5, base + 8.05];
  const pad = outline(2.15, 3.9, 0.4, detail === 'low' ? 1 : 4);
  parts.metal.push(sweep(pad, [[0, 0, 0x5a5c5b], [0, 0.16, 0x8d908e], [0, base - 0.07, 0xb4b8b5], [-0.07, base, 0xb4b8b5], [-0.22, base, 0x8d908e]]));
  parts.stone.push(cap(pad, -0.22, base, 0xa39e91));
  /** 一面牆（朝 +Z）：half 是半寬，out 是離中心多遠，posts 是窗框的直料（下半的面板也在那裡接）。 */
  const side = (half: number, out: number, posts: readonly number[]): Parts => {
    const model = createParts();
    model.enamel.push(only(block(-half, half, base + 0.3, sill - 0.3, out - 0.1, out, TEAL), 'front', 'left', 'right'));
    model.letters.push(panel(-half, half, sill - 0.3, sill - 0.18, out, ORANGE));
    model.trim.push(
      only(block(-half, half, base, base + 0.3, out - 0.1, out + 0.02, CHARCOAL), 'front', 'up'),
      only(block(-half - 0.06, half + 0.06, sill - 0.18, sill, out - 0.2, out + 0.12, 0xc4c6c2), 'front', 'up', 'down', 'left', 'right'),
      only(block(-half, half, head, eave, out - 0.1, out, CREAM), 'front', 'left', 'right'),
      ...posts.map((x) => only(block(x - 0.09, x + 0.09, sill, head, out - 0.14, out, 0x3b4042), 'front', 'left', 'right')),
      ...posts.map((x) => panel(x - 0.03, x + 0.03, base + 0.3, sill - 0.3, out + 0.02, shade(TEAL, 0.4))),
    );
    model.glass.push(panel(-half, half, sill, head, out - 0.06, 0xffffff));
    return model;
  };
  const west = side(halfZ, halfX, [-3.41, -1.2, 1.2, 3.41]);
  const south = side(halfX, halfZ, [-1.86, 0.1, 1.86]);
  // 南面右半是門：直的把手與鎖。
  south.steel.push(only(block(0.26, 0.34, sill - 0.9, sill + 0.7, halfZ + 0.08, halfZ + 0.16, STAINLESS), ...SHOWN));
  if (detail === 'high') {
    // 窗下的百葉與收付的小抽屜。
    west.metal.push(...[0, 1, 2, 3].map((slat) => only(block(-3, -1.6, base + 0.6 + slat * 0.16, base + 0.7 + slat * 0.16, halfX, halfX + 0.06, 0x4c6a68), 'front', 'up', 'down')));
    west.steel.push(only(block(-0.6, 0.6, sill - 0.18, sill + 0.36, halfX - 0.02, halfX + 0.34, STAINLESS), ...SHOWN));
    west.matte.push(panel(-0.5, 0.5, sill - 0.08, sill + 0.26, halfX + 0.36, 0x2b2f31));
  }
  place(parts, west, turned(-90, 90));
  place(parts, south, turned(0, 180));
  const roofPath = outline(halfX + 0.45, halfZ + 0.45, 0.25, detail === 'low' ? 1 : 3);
  parts.trim.push(
    sweep(roofPath, [[-0.6, eave, WHITE], [0, eave + 0.05, CREAM], [0, top - 0.08, CREAM], [-0.12, top, CREAM]]),
    cap(roofPath, -0.12, top, 0xb9b8b0),
    // 裡面是朝西做的：東面的玻璃後面是背牆的背面。
    only(block(1.78, 1.82, sill, head, -3.4, 3.4, CREAM), 'right'),
  );
  parts.metal.push(
    only(block(-1.1, 0.9, top, top + 1.1, -2.4, -0.2, 0xb9bcb8), ...SHOWN, 'back'),
    panel(-2.2, -0.4, top + 0.2, top + 0.9, 1.12, 0x3c4042).rotateY(-Math.PI / 2),
  );
  kioskInterior(parts, detail, base, sill, head);
}

/** 亭子裡：天花板的燈、檯面與螢幕、貨架與配電箱、站在窗後的人。先朝 +Z 做好，再轉成朝西。 */
function kioskInterior(parts: Parts, detail: VehicleDetail, base: number, sill: number, head: number): void {
  const [half, near, far] = [3.4, 1.8, -1.78];
  const round = (geometry: BufferGeometry, color: number): BufferGeometry => plain(tinted(geometry, color));
  const segments = detail === 'low' ? 5 : 10;
  const wall = 0xe4dcc6;
  const room = [
    face(-half, half, base, head, far, wall),
    item(-half, half, sill - 0.2, sill - 0.08, 0.7, near, 0x8a7f6a),
    // 右邊的貨架、左邊的配電箱與公告。
    stocked([1.2, far + 0.5], [half, far + 0.5], sill + 0.2, 2, 2, 0.35),
    item(1.2, half, sill + 2.5, sill + 2.6, far, far + 0.55, 0xb9b2a0),
    item(-3.1, -2.1, sill + 0.7, sill + 2.3, far, far + 0.25, 0x7d8482),
    face(-1.75, -1.05, sill + 1.5, sill + 2.4, far + 0.03, 0x9a5a34),
    face(-1.66, -1.4, sill + 1.7, sill + 2.25, far + 0.05, 0xf4f0e4),
    face(-1.34, -1.12, sill + 1.8, sill + 2.3, far + 0.05, 0xe9dfa8),
    // 兩個螢幕。
    item(-2.5, -1.35, sill, sill + 0.8, 0.95, 1.05, 0x1f2325),
    item(1.7, 2.5, sill, sill + 0.65, 0.95, 1.05, 0x1f2325),
    // 站在檯面後的人：上衣、斜的肩膀、彎著擱在檯面上的手臂、脖子與頭、帽子。
    round(new CylinderGeometry(0.62, 0.5, 1.35, segments).scale(1, 1, 0.5).translate(0, base + 3.75, 0), 0x1c3f48),
    round(new CylinderGeometry(0.2, 0.62, 0.3, segments).scale(1, 1, 0.5).translate(0, base + 4.57, 0), 0x1c3f48),
    round(new CylinderGeometry(0.13, 0.15, 0.3, segments).translate(0, base + 4.78, 0.02), 0x9a6b4c),
    round(new SphereGeometry(0.29, segments, 6).scale(0.84, 1.12, 0.96).translate(0, base + 5.12, 0.05), 0x9a6b4c),
    round(new SphereGeometry(0.31, segments, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.95, 1).translate(0, base + 5.2, 0.04), 0x12504d),
    ...[-1, 1].flatMap((side) => [
      plain(rod([side * 0.55, base + 4.45, 0], [side * 0.7, base + 3.65, 0.2], 0.15, 0.12, 0x1c3f48, 6)),
      plain(rod([side * 0.7, base + 3.68, 0.18], [side * 0.34, base + 3.3, 0.95], 0.12, 0.08, 0x9a6b4c, 6)),
    ]),
  ];
  parts.inside.push(
    ...[
      ...lightRoom(room, [0.92, 0.84, 0.68], -30),
      glowing(only(block(-half, half, head - 0.1, head, far, near, 0xffffff), 'down', 'front'), [0.8, 0.77, 0.68]),
      glowing(only(block(-2.6, 2.6, head - 0.22, head - 0.1, -0.5, 0.5, 0xffffff), 'down', 'front', 'left', 'right'), [3.4, 3.2, 2.7]),
      glowing(face(-2.42, -1.43, sill + 0.08, sill + 0.72, 1.08, 0xffffff), [0.5, 0.85, 0.95]),
      glowing(face(1.78, 2.42, sill + 0.08, sill + 0.57, 1.08, 0xffffff), [0.6, 0.8, 0.62]),
    ].map((part) => part.rotateY(-Math.PI / 2)),
  );
}

export function createGasStation({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  fascia(parts, detail);
  soffit(parts, detail, lampsLit);
  lamps(parts, detail);
  roof(parts, detail);
  slab(parts, detail);
  place(parts, island(detail), ISLANDS.map((x) => ({ x, y: 0, z: 0 })));

  const under = createParts();
  const ends = ISLANDS.flatMap((x) => [-1, 1].map((side) => ({ x, side })));
  // 落水管在柱子朝島中間的那一面。
  place(under, column(detail), ends.map(({ x, side }) => ({ x, y: ISLAND.top, z: side * COLUMN_Z, turnDeg: side === 1 ? 180 : 0 })));
  place(under, serviceUnit(detail), ends.map(({ x, side }) => ({ x, y: ISLAND.top, z: side * SERVICE_Z, turnDeg: 90 })));
  pumps(under, detail);
  // 滅火器與緊急停止鈕、禁菸牌都朝停車場。
  const west = { y: ISLAND.top, turnDeg: -90 };
  place(under, safety(detail), [{ x: -12, z: COLUMN_Z, ...west }, { x: 0, z: -COLUMN_Z, ...west }]);
  place(under, warningSign(detail), [{ x: -12, z: -COLUMN_Z, ...west }, { x: 0, z: COLUMN_Z, ...west }, { x: 12, z: COLUMN_Z, ...west }]);
  kiosk(under, detail);
  place(under, cones(), [{ x: -0.75, y: ISLAND.top, z: 4.7, turnDeg: 15 }]);
  for (const kind of ['trim', 'metal', 'steel', 'enamel', 'matte'] as const) {
    under[kind].forEach((part) => relight(part, lampWarmth));
  }
  place(parts, under, turned(0));
  // 棚子底下是空的，而且離玩家開得到的地方很遠：不擋鏡頭。
  return assembleBuilding('fuel', parts, { detail, lampsLit, covers: [{ x0: -HALF, x1: HALF, y: UNDER - 0.1 }], blocks: [] });
}
