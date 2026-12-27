// 1-5 後巷兩側共用的：套件（storefrontKit.ts）沒有的三種材質、把一面牆擺到定位、水痕與污漬、彎的線。
// 單位是英尺。
import { BufferAttribute, BufferGeometry, LatheGeometry, Mesh, Vector2, Vector3, type Group, type Material, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { extend, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { createWoodMaterial } from './backyardHouses';
import { tinted } from './lotProps';
import { block, type Point } from './partShapes';
import { addParts, assembleBuilding, createParts, stain, type Parts } from './storefrontKit';

/** 套件的零件，加上後巷自己的：木頭、生鏽的鐵、車庫裡乾的水泥地。 */
export interface AlleyParts extends Parts {
  readonly wood: BufferGeometry[];
  readonly rust: BufferGeometry[];
  readonly slab: BufferGeometry[];
}

export const createAlleyParts = (): AlleyParts => ({ ...createParts(), wood: [], rust: [], slab: [] });

/** 一面朝 +Z 做好的東西（牆面在 z = 0、x 往看的人的右手邊）：繞 Y 轉 turn、移到 (x, z)，併進整組。 */
export function place(parts: AlleyParts, turn: number, x: number, z: number, build: (side: AlleyParts) => void): void {
  const side = createAlleyParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, 0, z));
}

/** 朝東、朝西的牆轉多少；朝東的本地 x 往北，朝西的往南。 */
export const EAST = Math.PI / 2;
export const WEST = -Math.PI / 2;

/** 木料在屋裡：不會被雨淋濕（木紋的位移取負的，createAlleyWood 會讀）。要在 grain、timber 之後叫。 */
export function indoors(geometry: BufferGeometry): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setX(index, -0.01 - Math.abs(uv.getX(index)));
  }
  return geometry;
}

/** 院子的木頭（backyardHouses.ts），另外認得屋裡乾的木料。 */
export function createAlleyWood(): MeshStandardMaterial {
  const material = createWoodMaterial();
  const tilt = 'varying vec2 vTilt;';
  extend(material, 'alleyWood', (shader) => {
    const vertex = replaceOnce(shader.vertexShader, tilt, `${tilt}\nvarying float vIndoors;`);
    shader.vertexShader = replaceOnce(vertex, 'vTilt = vec2(', 'vIndoors = uv.x < 0.0 ? 1.0 : 0.0;\nvTilt = vec2(');
    const fragment = replaceOnce(shader.fragmentShader, tilt, `${tilt}\nvarying float vIndoors;`);
    shader.fragmentShader = replaceOnce(fragment, 'float oWet =', 'float oWet = ( 1.0 - vIndoors ) *');
  });
  return material;
}

/** uv.y 是這個數的地方是平的鐵皮，波浪由著色器畫；uv.x 是第幾道波。 */
export const RIDGED = 9;

const RIDGE_FRAGMENT = /* glsl */ `
if ( vRidge.y > 0.5 ) {
  // 直的浪板：法線左右擺、波谷暗；遠到一道波不到兩個像素就淡掉，不會閃。
  float rFade = 1.0 - smoothstep( 0.25, 0.7, fwidth( vRidge.x ) );
  float rAngle = vRidge.x * 6.2831853;
  vec3 rAlong = normalize( vec3( sN.z, 0.0, - sN.x ) + vec3( 0.0001, 0.0, 0.0 ) );
  normal = normalize( normal + 0.95 * rFade * sin( rAngle ) * ( viewMatrix * vec4( rAlong, 0.0 ) ).xyz );
  diffuseColor.rgb *= 0.8 + 0.34 * rFade * cos( rAngle );
}
vec3 sBase =`;

/**
 * 鐵與鐵皮：鏽全部畫在頂點顏色裡，表面自己只有鍍鋅鋼淡淡的紋路（庫裡的 rustedIron 是大塊的斑，像迷彩）。
 * 金屬感低，才接得到烘好的燈光。
 */
function createRust(): MeshStandardMaterial {
  const material = createScenerySurface('galvanized', { color: 0xffffff, roughness: 0.55, metalness: 0.2, overlayTint: 0.35, parameters: { vertexColors: true } });
  const declared = '#include <common>\nvarying vec2 vRidge;';
  extend(material, 'alleySteel', (shader) => {
    const vertex = replaceOnce(shader.vertexShader, '#include <common>', declared);
    shader.vertexShader = replaceOnce(vertex, '#include <fog_vertex>', `#include <fog_vertex>\nvRidge = vec2( uv.x, step( ${RIDGED - 1}.0, uv.y ) );`);
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, '#include <common>', declared), 'vec3 sBase =', RIDGE_FRAGMENT);
  });
  return material;
}
const createSlab = (): Material =>
  createScenerySurface('concrete', { color: 0xffffff, roughness: 0.8, wetResponse: 0, overlays: { dirt: 0.35, streaks: 0, oil: 0.55, tireMarks: 0.35 }, parameters: { vertexColors: true } });

/** 合併成網格：套件的材質照套件的做法，另外三種各一個網格。 */
export function assembleAlley(name: string, { wood, rust, slab, ...kit }: AlleyParts, options: Parameters<typeof assembleBuilding>[2]): Group {
  const group = assembleBuilding(name, kit, options);
  const scale = ftToM(1);
  for (const [kind, pieces, create] of [['wood', wood, createAlleyWood], ['rust', rust, createRust], ['slab', slab, createSlab]] as const) {
    if (pieces.length > 0) {
      const mesh = new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), create());
      mesh.name = `${name}:${kind}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

// ── 形狀 ─────────────────────────────────────────────────────────────────

/** 牆上往下流的水痕（storefrontKit.ts 的 stain）；low 的條數減半。 */
export const streaks = (detail: VehicleDetail): typeof stain => (x, width, y, count, reach, z, seed) =>
  stain(x, width, y, detail === 'low' ? Math.ceil(count / 2) : count, reach, z, seed);

/** 牆腳往上滲的濕痕：從 y 開始最深，往上 high 淡掉（水痕轉半圈）。 */
export const damp =
  (detail: VehicleDetail) =>
  (x: number, width: number, y: number, high: number, count: number, z: number, seed: number): BufferGeometry =>
    streaks(detail)(0, width, 0, count, high, z, seed).rotateZ(Math.PI).translate(x, y, 0);

/** 把牆的 from–to 平分成大約 wide 寬的幾段，每一段是 [中心, 寬]：一道水痕最寬 0.6 ft，寬要先扣掉，才不會跑到牆的外面或門洞前面。 */
export function spans(from: number, to: number, wide: number): (readonly [center: number, width: number])[] {
  const count = Math.max(1, Math.round((to - from) / wide));
  const each = (to - from) / count;
  return Array.from({ length: count }, (_, index) => [from + (index + 0.5) * each, Math.max(0.1, each - 0.62)] as const);
}

/** 折線的轉角換成弧：每個轉角從 radius 那麼遠的地方開始彎。 */
export function bent(points: readonly Point[], radius: number, steps: number): Point[] {
  const path = points.map((point) => new Vector3(...point));
  return path.flatMap((corner, index): Point[] => {
    const [before, after] = [path[index - 1], path[index + 1]];
    if (before === undefined || after === undefined) {
      return [corner.toArray()];
    }
    const reach = Math.min(radius, corner.distanceTo(before) / 2, corner.distanceTo(after) / 2);
    const from = corner.clone().add(before.clone().sub(corner).setLength(reach));
    const to = corner.clone().add(after.clone().sub(corner).setLength(reach));
    return Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      return from.clone().lerp(corner, t).lerp(corner.clone().lerp(to, t), t).toArray();
    });
  });
}

/** 圓弧上的點（在 z = 固定的平面上；角度 0 朝 +X、90 朝上）。 */
export const arc = (x: number, y: number, z: number, radius: number, from: number, to: number, steps: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle), z] as const;
  });

/** 直立的旋轉體：一圈一圈的 [半徑, 高度]，由下往上；底在 (x, y, z)。 */
export function turned(outline: readonly (readonly [radius: number, y: number])[], x: number, y: number, z: number, color: number, sides: number): BufferGeometry {
  return tinted(new LatheGeometry(outline.map(([radius, up]) => new Vector2(radius, up)), sides).translate(x, y, z), color);
}

/** 在 y–z 平面裡斜著的一根木料（椽子、封簷板）：上緣從 from 到 to，往下 height 高；中心線在 x。 */
export function raked(x: number, from: readonly [z: number, y: number], to: readonly [z: number, y: number], width: number, height: number, color: number): BufferGeometry {
  // 一律從 z 小的那一端畫到大的，斜面的上下才不會翻過來。
  const [[z0, y0], [z1, y1]] = from[0] < to[0] ? [from, to] : [to, from];
  const length = Math.hypot(z1 - z0, y1 - y0);
  return block(-width / 2, width / 2, -height, 0, -length / 2, length / 2, color)
    .rotateX(-Math.atan2(y1 - y0, z1 - z0))
    .translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** 半透明的污漬（stains 的零件）：每一點給濃淡，三角形由呼叫的人排。 */
export function film(points: readonly (readonly [x: number, y: number, z: number, strength: number])[], normal: Point, indices: readonly number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap(([x, y, z]) => [x, y, z])), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(points.flatMap(() => normal)), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(points.flatMap(([, , , strength]) => [1, 1, 1, strength])), 4));
  geometry.setIndex([...indices]);
  return geometry;
}

/** 頭尾淡掉。 */
export const hump = (t: number): number => Math.sin(Math.PI * t);

/** 順著 path（x、z）的一條帶子：胎痕、輪跡。中間 half 寬是 strength，再往外 soft 淡掉；fade 是沿路的濃淡（0–1）。 */
export function trail(path: readonly (readonly [x: number, z: number])[], y: number, [half, soft]: readonly [number, number], strength: number, fade = hump): BufferGeometry {
  const points = path.flatMap(([x, z], index) => {
    const [[ax, az], [bx, bz]] = [path[index - 1] ?? [x, z], path[index + 1] ?? [x, z]];
    const long = Math.hypot(bx - ax, bz - az);
    const [outX, outZ] = [(bz - az) / long, (ax - bx) / long];
    const dark = strength * fade(index / (path.length - 1));
    return [-half - soft, -half, half, half + soft].map((out) => [x + outX * out, y, z + outZ * out, Math.abs(out) > half ? 0 : dark] as const);
  });
  const cells = path.slice(1).flatMap((_, row) => [0, 1, 2].map((column) => row * 4 + column));
  return film(points, [0, 1, 0], cells.flatMap((at) => [at, at + 4, at + 5, at, at + 5, at + 1]));
}

/** 地上一片四邊淡掉的污漬：輪胎壓過的路、門口的泥。soft 是淡掉的寬度。 */
export function smear([x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], y: number, strength: number, soft: number): BufferGeometry {
  const stops = (from: number, to: number): number[] => [from, from + Math.min(soft, (to - from) / 2), to - Math.min(soft, (to - from) / 2), to];
  const points = stops(z0, z1).flatMap((z, row) => stops(x0, x1).map((x, column) => [x, y, z, row % 3 === 0 || column % 3 === 0 ? 0 : strength] as const));
  const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => row * 4 + column));
  return film(points, [0, 1, 0], cells.flatMap((at) => [at, at + 4, at + 5, at, at + 5, at + 1]));
}

/** 地上一灘不規則的油漬。 */
export function blot(x: number, z: number, radius: number, y: number, strength: number, rng: Rng): BufferGeometry {
  const count = 11;
  const rim = Array.from({ length: count }, (_, index) => {
    const [angle, out] = [(index / count) * Math.PI * 2, radius * (0.7 + 0.5 * rng())];
    return [Math.cos(angle) * out, Math.sin(angle) * out] as const;
  });
  const points = [[x, y, z, strength] as const, ...[0.6, 1].flatMap((ring) => rim.map(([dx, dz]) => [x + dx * ring, y, z + dz * ring, ring === 1 ? 0 : strength * 0.85] as const))];
  const indices = rim.flatMap((_, index) => {
    const [a, b] = [1 + index, 1 + ((index + 1) % count)];
    return [0, b, a, a, b, b + count, a, b + count, a + count];
  });
  return film(points, [0, 1, 0], indices);
}
