// 4-6 停車場與機場之間的鐵網（airfield.ts）：7 ft 的菱形網、上面 1 ft 三條刺線，刺線的斜桿照機場的做法往外傾——
// 也就是往停車場這一邊。沿著北邊一整排，在西北角轉彎，順著人行道往北。
//
// 菱形網離起點 36 ft，一根線不到半個像素：畫成真的線會斷成一段一段、鏡頭一動就閃。所以網子是一片一片的四邊形，
// 兩組 45° 的線在著色器裡算「這個像素被蓋住幾成」：近的看得到菱形，遠的是一層均勻的紗。
import { DoubleSide, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { extend, replaceOnce } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { WEST_FENCE } from './airfieldKit';
import { assembleAlley, createAlleyParts, type AlleyParts } from './alleyKit';
import { bar, block, cylinder, only, polygons, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { createWireMaterial, wire } from './wires';

const ZINC = 0x8f938f;
/** 桿子站的線；網子掛在外側（停車場那一邊）。 */
const LINE = 0.25;
const FABRIC = 0.12;
/** 網子從哪裡到哪裡；底下留 1 in，才掃得到落葉。 */
const LOW = 0.34;
const RAIL = 7;
/** 每 10 ft 一根桿子；南邊這一排 52 格、西邊沿著人行道 42 格。 */
const BAY = 10;
const SOUTH_BAYS = 52;
const WEST_BAYS = 42;
/** 近的這幾格做得細：停車場旁邊那一段、轉角。 */
const NEAR_SOUTH = 19;
const NEAR_WEST = 7;
/** 每隔這麼多格一根粗的拉力桿。 */
const PULL = 10;
/** 南邊第 13 格是給工人走的小門；西邊第 1、2 格是巡邏道出去的雙扇門。 */
const WALK_GATE = 13;
const DRIVE_GATE = 1;

// ── 菱形網 ───────────────────────────────────────────────────────────────

/** 貼圖座標是英尺；刺線的倒鉤用同一個材質，v 在 BARBS 附近。 */
const BARBS = 40;

const WEAVE = /* glsl */ `
float weaveLine( float x, float pitch, float thin, float wide ) {
  float off = abs( mod( x + 0.5 * pitch, pitch ) - 0.5 * pitch );
  float line = clamp( ( min( off + 0.5 * wide, thin ) - max( off - 0.5 * wide, - thin ) ) / wide, 0.0, 1.0 );
  return mix( line, 2.0 * thin / pitch, smoothstep( 0.45, 0.9, wide / pitch ) );
}
float weaveCover( vec2 at ) {
  if ( at.y > ${BARBS - 1}.0 ) {
    // 每 5 in 一組倒鉤：兩小段交叉的短線。
    vec2 p = vec2( mod( at.x, 0.42 ) - 0.21, at.y - ${BARBS}.0 );
    float blur = max( fwidth( at.y ), 1e-4 );
    vec2 hook = clamp( ( 0.007 + 0.5 * blur - abs( vec2( p.x + 0.7 * p.y, p.x - 0.8 * p.y - 0.02 ) ) ) / blur, 0.0, min( 1.0, 0.014 / blur ) );
    return max( hook.x, hook.y ) * clamp( ( 0.07 - abs( p.y ) ) / blur + 0.5, 0.0, 1.0 );
  }
  // 2 in 的菱形、9 號線（鍍鋅加上灰塵，比 0.148 in 粗一點）。
  vec2 across = vec2( at.x + at.y, at.x - at.y ) * 0.70710678;
  vec2 wide = max( fwidth( across ), vec2( 1e-4 ) );
  return 1.0 - ( 1.0 - weaveLine( across.x, 0.1667, 0.0076, wide.x ) ) * ( 1.0 - weaveLine( across.y, 0.1667, 0.0076, wide.y ) );
}`;

function createFabricMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xa6a9a4, roughness: 0.7, transparent: true, depthWrite: false, side: DoubleSide });
  extend(material, 'chainLink', (shader) => {
    shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vWeave;'), '#include <fog_vertex>', '#include <fog_vertex>\nvWeave = uv;');
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, '#include <common>', `#include <common>\nvarying vec2 vWeave;\n${WEAVE}`),
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= weaveCover( vWeave );',
    );
  });
  return material;
}

/** 一片網子：下緣從 a 到 b，y 從 low 到 high；along 是 a 在整排的第幾英尺。 */
function fabric(a: readonly [x: number, z: number], b: readonly [x: number, z: number], low: number, high: number, along: number): BufferGeometry {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const sheet = polygons([[new Vector3(a[0], low, a[1]), new Vector3(b[0], low, b[1]), new Vector3(b[0], high, b[1]), new Vector3(a[0], high, a[1])]], 0xffffff);
  const uv = sheet.getAttribute('uv');
  [[along, low], [along + long, low], [along + long, high], [along, high]].forEach(([u = 0, v = 0], index) => uv.setXY(index, u, v));
  return sheet;
}

/** 倒鉤：沿著一條刺線的一小條，朝外。 */
function barbs(from: Point, to: Point, along: number): BufferGeometry {
  const strip = fabric([from[0], from[2]], [to[0], to[2]], from[1] - 0.09, from[1] + 0.09, along);
  const uv = strip.getAttribute('uv');
  [-0.09, -0.09, 0.09, 0.09].forEach((v, index) => uv.setY(index, BARBS + v));
  return strip;
}

// ── 桿子、橫桿、刺線 ─────────────────────────────────────────────────────

/** 三條刺線在斜桿上的位置：離桿子多遠、多高。 */
const STRANDS = [[0.3, 7.36], [0.62, 7.68], [0.94, 8]] as const;

/** 一排鐵網：從轉角往外，第 k 根桿子在 at(k)；out 是朝外的方向。 */
interface Run {
  readonly bays: number;
  readonly near: number;
  readonly at: (bay: number) => readonly [x: number, z: number];
  readonly out: readonly [x: number, z: number];
  /** 這一格是門，不掛網子。 */
  readonly gate: (bay: number) => boolean;
}
const SOUTH: Run = { bays: SOUTH_BAYS, near: NEAR_SOUTH, at: (bay) => [WEST_FENCE + bay * BAY, LINE], out: [0, 1], gate: (bay) => bay === WALK_GATE };
const WEST: Run = { bays: WEST_BAYS, near: NEAR_WEST, at: (bay) => [WEST_FENCE, LINE - bay * BAY], out: [-1, 0], gate: (bay) => bay === DRIVE_GATE || bay === DRIVE_GATE + 1 };

/** 粗的桿子：轉角、門的兩旁、每 100 ft 一根。 */
const isStrong = (run: Run, bay: number): boolean => bay % PULL === 0 || bay === run.bays || run.gate(bay) || run.gate(bay - 1);

function posts(parts: AlleyParts, run: Run, detail: BuildingOptions['detail']): void {
  const rng = createRng(0x46 + run.bays);
  const low = detail === 'low';
  for (let bay = run === WEST ? 1 : 0; bay <= run.bays; bay += 1) {
    const [x, z] = run.at(bay);
    const strong = isStrong(run, bay);
    const radius = strong ? 0.145 : 0.1;
    const sides = low ? 4 : bay <= run.near ? 10 : 5;
    const color = shade(ZINC, 0.9 + 0.2 * rng());
    parts.metal.push(tube(radius, radius, RAIL + 0.1, x, 0, z, color, sides));
    if (low && bay > run.near) {
      continue;
    }
    // 帽子連著 45° 的斜桿：鐵皮折的，上窄下寬。
    const [outX, outZ] = run.out;
    parts.metal.push(
      cylinder(radius + 0.03, radius + 0.03, 0.2, x, RAIL - 0.02, z, shade(color, 1.05), low ? 5 : 8),
      only(bar([x, RAIL + 0.1, z], [x + outX * 1.02, RAIL + 1.1, z + outZ * 1.02], 0.09, shade(color, 1.05)), 'left', 'right', 'up', 'down', 'front'),
    );
    if (!low && strong && bay <= run.near) {
      // 拉力桿旁邊那一格：中間一根橫的撐桿、一根斜的拉條；網子的邊用鐵條夾住。
      for (const way of [-1, 1]) {
        const next = run.at(bay + way);
        if (bay + way < 0 || bay + way > run.bays || run.gate(way < 0 ? bay - 1 : bay)) {
          continue;
        }
        parts.metal.push(
          pipe([[x, 3.6, z], [next[0], 3.6, next[1]]], 0.055, ZINC, 5, 'open'),
          only(bar([x, 3.5, z], [next[0], LOW + 0.1, next[1]], 0.035, ZINC), 'left', 'right', 'up', 'down'),
          ...[0.8, 2.2, 3.6, 5, 6.4].map((y) => tube(radius + 0.02, radius + 0.02, 0.08, x, y, z, shade(ZINC, 1.12), 8)),
        );
      }
    }
  }
}

/** 橫桿、底下的拉線、三條刺線；門的那幾格另外做。 */
function rails(parts: AlleyParts, sheets: BufferGeometry[], wires: BufferGeometry[], run: Run, detail: BuildingOptions['detail']): void {
  const [outX, outZ] = run.out;
  const near = detail === 'low' ? 0 : run.near;
  /** 一段一段：從哪一格到哪一格。近的每格一段（刺線會垂），遠的一段 100 ft；到門就斷開。 */
  const stretches: (readonly [number, number])[] = [];
  for (let bay = 0; bay < run.bays; ) {
    let end = bay + 1;
    while (bay >= near && !run.gate(bay) && end < run.bays && !run.gate(end) && end - bay < PULL) {
      end += 1;
    }
    stretches.push([bay, end]);
    bay = end;
  }
  for (const [from, to] of stretches) {
    const [[ax, az], [bx, bz]] = [run.at(from), run.at(to)];
    const gate = run.gate(from);
    if (!gate) {
      parts.metal.push(pipe([[ax, RAIL - 0.05, az], [bx, RAIL - 0.05, bz]], 0.068, ZINC, from >= near ? 4 : 6, 'open'));
      sheets.push(fabric([ax + outX * FABRIC, az + outZ * FABRIC], [bx + outX * FABRIC, bz + outZ * FABRIC], LOW, RAIL + 0.02, from * BAY));
      wires.push(wire(new Vector3(ax, LOW + 0.04, az), new Vector3(bx, LOW + 0.04, bz), 0.012, 0, 'low'));
    }
    for (const [reach, y] of STRANDS) {
      const [a, b] = [[ax + outX * reach, y, az + outZ * reach], [bx + outX * reach, y, bz + outZ * reach]] as const;
      wires.push(wire(new Vector3(...a), new Vector3(...b), 0.011, from < near ? 0.05 : 0, 'low'));
      if (from < near) {
        sheets.push(barbs(a, b, from * BAY));
      }
    }
  }
}

/** 一扇門：方框、斜撐、網子、鉸鏈；從 hinge 往 way 走 wide 那麼寬（沿著 run 的方向）。 */
function gateLeaf(parts: AlleyParts, sheets: BufferGeometry[], [hx, hz]: readonly [number, number], [wx, wz]: readonly [number, number], wide: number, detail: BuildingOptions['detail']): void {
  const at = (along: number, y: number): Point => [hx + wx * along, y, hz + wz * along];
  const [low, high, inset] = [0.42, RAIL - 0.08, 0.2];
  const frame = shade(ZINC, 1.06);
  parts.metal.push(
    pipe([at(inset, low), at(inset, high), at(wide, high), at(wide, low)], 0.075, frame, detail === 'low' ? 4 : 8, 'joined'),
    pipe([at(inset, 3.7), at(wide, 3.7)], 0.055, frame, detail === 'low' ? 4 : 6, 'open'),
    only(bar(at(inset, low), at(wide, 3.7), 0.04, ZINC), 'left', 'right', 'up', 'down'),
    ...[1.2, 5.9].map((y) => only(bar(at(-0.02, y), at(inset + 0.1, y), 0.13, shade(ZINC, 0.8)), 'left', 'right', 'up', 'down')),
  );
  sheets.push(fabric([hx + wx * inset, hz + wz * inset], [hx + wx * wide, hz + wz * wide], low, high, 0));
}

/** 工人走的小門、巡邏道的雙扇門：鐵鍊與鎖、輪子、插銷。 */
function gates(parts: AlleyParts, sheets: BufferGeometry[], detail: BuildingOptions['detail']): void {
  const [x, z] = SOUTH.at(WALK_GATE);
  gateLeaf(parts, sheets, [x + 0.15, z], [1, 0], 3.7, detail);
  // 小門只有 4 ft：另外一半是固定的網子。
  parts.metal.push(tube(0.145, 0.145, RAIL + 0.1, x + 4.2, 0, z, ZINC, 10), pipe([[x + 4.2, RAIL - 0.05, z], [x + BAY, RAIL - 0.05, z]], 0.068, ZINC, 6, 'open'));
  sheets.push(fabric([x + 4.2, z + FABRIC], [x + BAY, z + FABRIC], LOW, RAIL + 0.02, 4.2));
  parts.metal.push(
    only(block(x + 3.7, x + 4.3, 3.36, 3.5, z + 0.06, z + 0.2, 0x5f625f), 'front', 'left', 'right', 'up', 'down'),
    only(block(x + 3.98, x + 4.16, 3.02, 3.3, z + 0.16, z + 0.27, 0x9a7a35), 'front', 'left', 'right', 'up', 'down'),
  );

  const [[wx, near], [, far]] = [WEST.at(DRIVE_GATE), WEST.at(DRIVE_GATE + 2)];
  const middle = (near + far) / 2;
  gateLeaf(parts, sheets, [wx, near - 0.15], [0, -1], BAY - 0.3, detail);
  gateLeaf(parts, sheets, [wx, far + 0.15], [0, 1], BAY - 0.3, detail);
  parts.metal.push(
    pipe([[wx, 0.25, middle + 0.3], [wx, 3.2, middle + 0.3]], 0.045, shade(ZINC, 0.8), 6, 'open'),
    ...[middle + 0.7, middle - 0.7].map((at) => cylinder(0.24, 0.24, 0.16, 0, -0.08, 0, 0x22252a, 10).rotateZ(Math.PI / 2).translate(wx, 0.42, at)),
    // 鐵鍊：繞過兩扇門的邊桿，前面垂下來掛著鎖。
    ...[middle + 0.3, middle - 0.3].map((at) => only(bar([wx - 0.14, 3.62, at], [wx - 0.19, 3.28, middle], 0.05, 0x6d6f6c), 'left', 'right', 'up', 'down')),
    only(block(wx - 0.26, wx - 0.14, 3.0, 3.28, middle - 0.1, middle + 0.1, 0x9a7a35), 'left', 'front', 'back', 'down', 'up'),
  );
}

// ── 牌子、腳下 ───────────────────────────────────────────────────────────

/** 警告牌：紅的上半、白的下半，四個角用鐵絲綁在網子上，有點歪。正面朝 +Z、中心在原點。 */
function plate({ property, trespass }: FenceWords, tilt: number): BufferGeometry[] {
  const print = (text: string, y: number, height: number, color: number): BufferGeometry => lettering(text, { x: 0, y, z: 0.02, height, depth: 0, color, tracking: 0.15 }, 'low');
  return [
    panel(-1.4, 1.4, -0.8, 0.8, 0, 0xc6c5bd),
    panel(-1.4, 1.4, 0.08, 0.8, 0.01, 0xa3271f),
    print(trespass, 0.31, 0.25, 0xd8d6cd),
    print(property, -0.5, 0.21, 0x1b1c1d),
    ...[[-1.28, 0.68], [1.28, 0.68], [-1.28, -0.68], [1.28, -0.68]].map(([x = 0, y = 0]) => panel(x - 0.035, x + 0.035, y - 0.035, y + 0.035, 0.022, 0x4d504e)),
  ].map((piece) => piece.rotateZ(tilt));
}

export interface FenceWords {
  readonly property: string;
  readonly trespass: string;
}

/** 牌子掛在哪裡：南邊的 x（起點前面那一塊偏左，不擋飛機）；西邊的 z（朝街）。 */
const PLATES_X = [-57.8, -5.4, 52.6] as const;
const PLATE_WEST_Z = -5.4;

function plates(parts: AlleyParts, words: FenceWords, detail: BuildingOptions['detail']): void {
  const front = LINE + FABRIC + 0.04;
  for (const [index, x] of PLATES_X.entries()) {
    parts.matte.push(...plate(words, [0.02, -0.015, 0.045][index] ?? 0).map((piece) => piece.translate(x, 5.05, front)));
  }
  if (detail === 'high') {
    parts.matte.push(...plate(words, -0.02).map((piece) => piece.rotateY(-Math.PI / 2).translate(WEST_FENCE - FABRIC - 0.04, 5.05, PLATE_WEST_Z)));
  }
}

/** 一叢從縫裡長出來的乾草：幾片往外彎的細葉子，兩面都看得到。 */
function weed(x: number, z: number, high: number, blades: number, color: number, rng: () => number): BufferGeometry {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = 2 * Math.PI * rng();
    const [up, lean, half] = [high * (0.5 + 0.5 * rng()), 0.15 + 0.5 * rng(), 0.018 + 0.016 * rng()];
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const at = (t: number, side: number): Vector3 =>
      new Vector3(x + dx * (0.05 + lean * up * t * t) - dz * side * half * (1 - 0.6 * t), 0.18 + up * t, z + dz * (0.05 + lean * up * t * t) + dx * side * half * (1 - 0.6 * t));
    const face = [at(0, -1), at(0, 1), at(0.6, 1), at(1, 0), at(0.6, -1)];
    faces.push(face, [...face].reverse());
    const tone = shade(color, 0.75 + 0.5 * rng());
    colors.push(tone, tone);
  }
  return polygons(faces, colors);
}

/** 鐵網腳下的水泥帶（割草機才割得到邊）、縫裡的雜草、被風吹來卡住的東西。 */
function foot(parts: AlleyParts, detail: BuildingOptions['detail']): void {
  const rng = createRng(0x4646);
  const concrete = 0x8f8b80;
  for (let bay = 0; bay < SOUTH_BAYS; bay += bay < NEAR_SOUTH ? 1 : PULL) {
    const [left, right] = [WEST_FENCE + bay * BAY, WEST_FENCE + Math.min(SOUTH_BAYS, bay + (bay < NEAR_SOUTH ? 1 : PULL)) * BAY];
    parts.stone.push(only(block(left + 0.02, right - 0.02, -0.12, 0.24, -0.55, 1.05, shade(concrete, 0.92 + 0.14 * rng())), 'up', 'front'));
  }
  parts.stone.push(only(block(WEST_FENCE - 0.8, WEST_FENCE + 0.8, -0.12, 0.24, LINE - WEST_BAYS * BAY, -0.55, concrete), 'up', 'left', 'right'));
  const low = detail === 'low';
  for (let index = 0; index < (low ? 14 : 58); index += 1) {
    // 多半長在停車場這一側的縫裡，起點前面最密。
    const x = index % 3 === 0 ? -14 + 30 * rng() : -98 + 175 * rng();
    const z = rng() < 0.75 ? 1.1 + 0.12 * rng() : -0.6;
    parts.matte.push(weed(x, z, 0.35 + 0.75 * rng() ** 2, low ? 4 : 7, rng() < 0.6 ? 0x8b7f4d : 0x5f6b36, rng));
  }
  if (low) {
    return;
  }
  // 踩扁的紙杯、一張收據、鋁罐、幾片樹葉。
  parts.matte.push(
    cylinder(0.15, 0.11, 0.42, 0, -0.21, 0, 0xc9c4b6, 10).scale(1, 1, 0.6).rotateZ(1.5).rotateY(0.5).translate(-2.1, 0.33, 0.95),
    cylinder(0.11, 0.11, 0.4, 0, -0.2, 0, 0x9c2f2a, 10).rotateZ(Math.PI / 2).rotateY(-0.7).translate(9.6, 0.35, 0.8),
  );
  for (let leaf = 0; leaf < 26; leaf += 1) {
    const [x, z, turn, long] = [-20 + 45 * rng(), 0.2 + 0.9 * rng(), 6.28 * rng(), 0.1 + 0.1 * rng()];
    const at = (along: number, side: number, up: number): Vector3 => new Vector3(x + Math.cos(turn) * along - Math.sin(turn) * side, 0.26 + up, z + Math.sin(turn) * along + Math.cos(turn) * side);
    const face = [at(-long, 0, 0), at(0, long * 0.5, 0.05), at(long, 0, 0.01), at(0, -long * 0.5, 0.03)];
    parts.matte.push(polygons([face, [...face].reverse()], shade([0x6b4a24, 0x7d6330, 0x54381f][leaf % 3] ?? 0x6b4a24, 0.8 + 0.4 * rng())));
  }
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/** 半透明的東西照這個順序畫：遠處的燈、鐵網，然後才是車窗與燈的光錐。 */
export const VEIL_ORDER = -2;
const FABRIC_ORDER = -1;

export function createFence(words: FenceWords, options: BuildingOptions): Group {
  const parts = createAlleyParts();
  const sheets: BufferGeometry[] = [];
  const wires: BufferGeometry[] = [];
  for (const run of [SOUTH, WEST]) {
    posts(parts, run, options.detail);
    rails(parts, sheets, wires, run, options.detail);
  }
  gates(parts, sheets, options.detail);
  plates(parts, words, options.detail);
  foot(parts, options.detail);

  const fence = assembleAlley('airfieldFence', parts, { ...options, blocks: [] });
  const scale = ftToM(1);
  const strands = createWireMaterial();
  strands.color.set(0x8d908c);
  for (const [name, pieces, material] of [['airfieldFabric:wires', sheets, createFabricMaterial()], ['airfieldStrands:wires', wires, strands]] as const) {
    const mesh = new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), material);
    mesh.name = name;
    mesh.renderOrder = FABRIC_ORDER;
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
    fence.add(mesh);
  }
  return fence;
}
