// 4-3 山腳：停車場後面一道鋼樁夾木板的擋土牆，牆頂的鐵絲網接住滾下來的石頭，牆後一條水泥水溝，
// 崖頂的雨水從黑色的排水管下來。做法照加州海邊停車場常見的那一種。座標是關卡的英尺。
import { BufferAttribute, BufferGeometry, DoubleSide, IcosahedronGeometry, MeshStandardMaterial, Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import { replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { grain, timber } from './backyardHouses';
import { createBeachParts, sheet, type BeachParts } from './beachKit';
import { WALL, type Cliff } from './beachBluffTerrain';
import { noise } from './beachProfile';
import { tinted } from './lotProps';
import { bar, block, only, shade, type Point } from './partShapes';
import { place, spread, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import { pipe } from './tubes';

/** 鋼樁多遠一根、一片木板多高、疊幾片、牆腳的高度。 */
const [BAY, BOARD, COURSES, FOOT] = [8, 0.91, 4, 0.2];
/** 落石網的柱頂。 */
const FENCE_TOP = 8.6;
const [STEEL, LAGGING, CONCRETE] = [0x5f4637, 0x85725a, 0xb3aa99];

/** 擋土牆與牆頂的網；nets 是鐵絲網的片（createNetMaterial）。 */
export function toeWall(parts: BeachParts, nets: BufferGeometry[], cliff: Cliff, detail: VehicleDetail): void {
  const rng = createRng(0x3a11);
  const high = detail === 'high';
  const [from, to] = [cliff.along(...WALL.from), cliff.along(...WALL.to)];
  const bays = Math.round((to - from) / BAY);
  const posts = spread(from, to, bays).map((u) => cliff.spot(u, -0.3));
  const round = ['left', 'right', 'up', 'down'] as const;
  for (let bay = 0; bay <= bays; bay += 1) {
    const end = posts[bay + 1];
    const here: Spot = posts[bay] ?? [0, 0];
    const there: Spot = end ?? cliff.spot(to + BAY, -0.3);
    const long = Math.hypot(there[0] - here[0], there[1] - here[1]);
    const side = createBeachParts();
    // 兩頭的牆一格矮一片。
    const courses = Math.min(COURSES, bay + 2, bays - bay + 1);
    const top = FOOT + courses * BOARD;
    const steel = shade(STEEL, 0.85 + 0.3 * rng());
    // 鋼樁：看得到前面的翼板，木板插在它後面。
    side.metal.push(only(block(-0.42, 0.42, -0.4, top + 0.32, 0.2, 0.27, steel), 'front', 'left', 'right', 'up'));
    if (high) {
      side.metal.push(only(block(-0.04, 0.04, -0.4, top + 0.3, -0.3, 0.2, shade(steel, 0.7)), 'left', 'right', 'up'), only(block(-0.42, 0.42, top - 0.2, top + 0.3, -0.36, -0.3, steel), 'front', 'up', 'left', 'right'));
    }
    side.metal.push(only(block(-0.1, 0.1, top, FENCE_TOP, -0.3, -0.1, 0x8b8e89), 'front', 'back', 'left', 'right', 'up'));
    if (end !== undefined) {
      const rows = high ? courses : 1;
      for (let row = 0; row < rows; row += 1) {
        const y = FOOT + (row * courses * BOARD) / rows;
        const tall = (courses * BOARD) / rows;
        side.wood.push(timber([0.05, long - 0.05], [y, y + tall - (high ? 0.05 : 0)], [-0.28, 0.02 - 0.03 * rng()], shade(LAGGING, 0.8 + 0.12 * row), rng, 'front', 'up'));
      }
      for (const y of high ? [top + 0.35, FENCE_TOP - 0.1] : [FENCE_TOP - 0.1]) {
        side.metal.push(only(bar([0, y, -0.2], [long, y, -0.2], 0.13, 0x8b8e89), ...round));
      }
      const net = netPanel(long, top + 0.2, FENCE_TOP, high, rng);
      nets.push(net.rotateY(Math.atan2(here[1] - there[1], there[0] - here[0])).translate(here[0], 0, here[1]));
    }
    // 牌子掛在正對著車道的那一格。
    if (bay === 5) {
      warning(side, long / 2, detail);
    }
    place(parts, side, here, there);
  }
  ditch(parts, cliff, [from + 17, to - 17], detail);
}

/** 一格鐵絲網：石頭堆在後面，下半截往外鼓。貼圖座標是英尺。 */
function netPanel(long: number, bottom: number, top: number, high: boolean, rng: Rng): BufferGeometry {
  const [us, vs] = high ? [spread(0, 1, 4), spread(0, 1, 3)] : [[0, 1], [0, 1]];
  const belly = 0.15 + 0.5 * rng();
  const points = [...vs].reverse().map((v) => us.map((u) => new Vector3(u * long, bottom + v * (top - bottom), -0.2 + belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 1.25)) * (1 - 0.4 * v))));
  const net = sheet(points, 0xffffff);
  const uv = net.getAttribute('uv');
  points.flat().forEach(({ x, y }, index) => uv.setXY(index, x, y));
  return net;
}

/** 菱形鐵絲網：線在著色器裡畫，遠到分不出來的時候變成一片均勻的薄紗，不會閃。 */
export function createNetMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x9a9d99, roughness: 0.6, metalness: 0.3, transparent: true, depthWrite: false, side: DoubleSide });
  const declared = 'varying vec2 vNet;\nvoid main() {';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', declared), '#include <begin_vertex>', '#include <begin_vertex>\nvNet = uv;');
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', declared), '#include <alphamap_fragment>', NET_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'rockfallNet';
  return material;
}

/** 網眼 3 吋；線的粗細是網眼的幾分之幾。 */
const NET_FRAGMENT = /* glsl */ `
#include <alphamap_fragment>
{
	const float WIRE = 0.055;
	vec2 cell = vec2( vNet.x + vNet.y, vNet.x - vNet.y ) / 0.35;
	vec2 pixel = max( fwidth( cell ), 1e-4 );
	vec2 off = 0.5 - abs( fract( cell ) - 0.5 );
	vec2 half_ = clamp( vec2( WIRE ), 0.5 * pixel, vec2( 0.5 ) );
	vec2 line = ( 1.0 - smoothstep( half_ - 0.5 * pixel, half_ + 0.5 * pixel, off ) ) * WIRE / half_;
	line = mix( line, vec2( 2.0 * WIRE ), clamp( 2.0 * pixel - 1.0, 0.0, 1.0 ) );
	diffuseColor.a *= 1.0 - ( 1.0 - line.x ) * ( 1.0 - line.y );
}
`;

/** 掛在網上的牌子：崖壁不穩，不要靠近。 */
function warning(side: BeachParts, x: number, detail: VehicleDetail): void {
  const [half, low, high, z] = [1.5, 5.5, 7.5, 0.5];
  side.metal.push(block(x - half, x + half, low, high, z - 0.05, z, 0xd9b23a));
  side.letters.push(
    lettering(signText('open_lot', 'UNSTABLE BLUFF'), { x, y: 6.75, z: z + 0.005, height: 0.3, depth: 0, color: 0x1d1c19 }, detail),
    lettering(signText('open_lot', 'KEEP AWAY'), { x, y: 6, z: z + 0.005, height: 0.42, depth: 0, color: 0x1d1c19 }, detail),
  );
}

/** 牆後面的水泥水溝：V 形，跟著牆轉彎。 */
function ditch(parts: BeachParts, cliff: Cliff, [from, to]: readonly [number, number], detail: VehicleDetail): void {
  const us = spread(from, to, Math.round((to - from) / (detail === 'high' ? 5 : 16)));
  const rows = ([[3.9, 3.4], [3.9, 3.72], [3.6, 3.74], [2, 3.02], [0.4, 3.74]] as const).map(([away, y]) =>
    us.map((u) => {
      const [x, z] = cliff.spot(u, away);
      return new Vector3(x, y, z);
    }),
  );
  parts.stone.push(sheet(rows, (row, column) => shade(CONCRETE, (row === 3 ? 0.62 : 0.95) * (0.92 + 0.14 * noise(column * 0.7, row, 81)))));
}

/** 排水管：從崖頂的集水口沿著山壁下來，每隔一段用鋼架撐住，最後彎進水溝。 */
export function downDrain(parts: BeachParts, cliff: Cliff, u: number, detail: VehicleDetail): void {
  const points = [34, 29, 25, 20, 15, 9.5, 5.5, 2.6].map((away, index): Point => {
    const [x, z] = cliff.spot(u, away);
    return [x, cliff.heightAt(x, z) + (index === 0 ? -0.7 : index > 5 ? 0.5 : 0.9), z];
  });
  parts.metal.push(pipe(points, 0.4, 0x3b3d3d, detail === 'high' ? 10 : 5, 'open'));
  for (const [x, y, z] of points.slice(1, -1)) {
    parts.metal.push(...[-0.72, 0.72].map((dx) => only(bar([x + dx, y - 2, z], [x + dx * 0.9, y + 0.55, z], 0.14, 0x7d807c), 'left', 'right', 'up', 'down')), block(x - 0.8, x + 0.8, y + 0.48, y + 0.6, z - 0.1, z + 0.1, 0x7d807c));
  }
}

/** 一塊從山壁掉下來的砂岩，埋進土裡一點；一面一面是平的，材質跟山壁一樣（beachBluffRock.ts）。 */
export function boulder([x, y, z]: Point, size: number, color: number, sun: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  // 沒有索引的二十面體：每個三角形自己的法線，稜角才分明。
  const rock = new IcosahedronGeometry(1, detail === 'high' && size > 0.9 ? 1 : 0);
  const [seed, points] = [Math.floor(900 * rng()), rock.getAttribute('position')];
  const point = new Vector3();
  for (let index = 0; index < points.count; index += 1) {
    point.fromBufferAttribute(points, index);
    // 切成方方的一塊，每個角的遠近不一樣。
    const bulk = 1 / Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z), 0.72);
    point.multiplyScalar(bulk * (0.55 + 0.5 * noise(2.4 * point.x + seed, 2.4 * (point.y + 3 * point.z), 83)));
    points.setXYZ(index, point.x, point.y, point.z);
  }
  rock.scale(size, size * (0.55 + 0.3 * rng()), size * (0.65 + 0.4 * rng())).rotateY(6.28 * rng()).rotateZ(0.5 * (rng() - 0.5));
  rock.computeVertexNormals();
  const uv = rock.getAttribute('uv');
  for (let index = 0; index < points.count; index += 1) {
    uv.setXY(index, points.getX(index) + points.getZ(index), points.getY(index));
  }
  rock.setAttribute('bare', new BufferAttribute(new Float32Array(Array.from({ length: points.count }, () => [0.8, sun]).flat()), 2));
  rock.setIndex(Array.from({ length: points.count }, (_, index) => index));
  return tinted(rock.translate(x, y + 0.18 * size, z), shade(color, 0.86 + 0.28 * rng()));
}

/** 斜的木料：從 a 到 b，寬 wide（水平）、高 tall；tilt 是木紋的方向。 */
export function plank(a: Point, b: Point, [wide, tall]: readonly [number, number], color: number, rng: Rng): BufferGeometry {
  const [start, end] = [new Vector3(...a), new Vector3(...b)];
  const along = end.clone().sub(start);
  const across = new Vector3(0, 1, 0).cross(along).normalize().multiplyScalar(wide / 2);
  const up = along.clone().cross(across).normalize().multiplyScalar(tall / 2);
  const corner = (at: Vector3, side: number, rise: number): Vector3 => at.clone().addScaledVector(across, side).addScaledVector(up, rise);
  const ring = (at: Vector3): Vector3[] => [corner(at, -1, 1), corner(at, 1, 1), corner(at, 1, -1), corner(at, -1, -1)];
  const [near, far] = [ring(start), ring(end)];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let face = 0; face < 4; face += 1) {
    const next = (face + 1) % 4;
    for (const point of [near[face], far[face], far[next], near[next]]) {
      positions.push(...(point ?? start).toArray());
    }
    indices.push(face * 4, face * 4 + 1, face * 4 + 2, face * 4, face * 4 + 2, face * 4 + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return grain(tinted(geometry, shade(color, 0.88 + 0.24 * rng())), Math.atan2(Math.abs(along.y), Math.hypot(along.x, along.z)), rng);
}
