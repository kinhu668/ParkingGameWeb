// 5-1 的茶列：剪成圓頂的一長條一長條，一段一個實例；近的有起伏與冒出來的嫩枝，遠的一長段只有幾個面。
// 單位是英尺，實例的幾何換成公尺。茶列沿著自己的 X。
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { cardGeometry, createLeafMaterial, finishLeaves, type LeafCard, type LeafStyle } from './foliage';
import { createNoise } from './fujiRelief';
import { landHeight, TEA_PLOTS } from './teaLand';
import { linear, paintTea, TEA_TILE_FT, type Rgb } from './teaTextures';

/** 茶列中心到中心（1.8 公尺）；樹冠兩側之間剩不到 1 ft，人側著身子走。 */
const PITCH = 5.9;

type Section = readonly (readonly [across: number, y: number])[];
const mirrored = (half: Section): Section => [...half.map(([x, y]) => [-x, y] as const), [0, 2.95], ...[...half].reverse()];
/** 剪枝機剪出來的斷面：頂是平緩的圓弧，肩膀往下就陡了。 */
const SECTIONS = {
  near: mirrored([[2.25, 0], [2.56, 1.15], [2.2, 2.28], [1.15, 2.8]]),
  middle: mirrored([[2.3, 0], [2.52, 1.5], [1.6, 2.66]]),
  far: mirrored([[2.42, 0], [2.3, 2.15]]),
} as const;

/** 頂上是嫩綠，兩側是去年的老葉，底下看得到的只有枝條的暗處。 */
const TOP = linear(0x9fbe60);
const SIDE = linear(0x4f6c34);
const FOOT = linear(0x222915);

/** 貼圖平均不到一半亮，底色先乘回來。 */
const BRIGHTEN = 1.6;

function leafColor(y: number): Rgb {
  const [from, to, t] = y > 1.7 ? [SIDE, TOP, Math.min(1, (y - 1.7) / 1.05)] : [FOOT, SIDE, Math.max(0, y / 1.7) ** 1.5];
  const mix = (channel: 0 | 1 | 2): number => BRIGHTEN * (from[channel] + (to[channel] - from[channel]) * t);
  return [mix(0), mix(1), mix(2)];
}

/**
 * 一圈一圈的斷面接成一段；兩端的那一圈不起伏，才跟下一段接得起來。
 * 貼圖的 V 從頂上往兩側量；U 由著色器照世界座標沿著茶列算，這裡的 U 只記表面往旁邊收進去時多走的路。
 */
function loft(rings: readonly (readonly Vector3[])[], capped: boolean): BufferGeometry {
  const points = rings.flat();
  const across = rings[0]?.length ?? 0;
  const walked = new Float32Array(across);
  const uvs = rings.flatMap((ring, index) => {
    const lengths: number[] = [];
    ring.forEach((point, side) => {
      lengths.push((lengths[side - 1] ?? 0) + point.distanceTo(ring[side - 1] ?? point));
      walked[side] = (walked[side] ?? 0) + point.distanceTo(rings[index - 1]?.[side] ?? point);
    });
    const top = lengths[(across - 1) / 2] ?? 0;
    return ring.flatMap(({ x }, side) => [((walked[side] ?? 0) - x + (rings[0]?.[0]?.x ?? 0)) / TEA_TILE_FT, ((lengths[side] ?? 0) - top) / TEA_TILE_FT]);
  });
  const indices: number[] = [];
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    for (let side = 0; side + 1 < across; side += 1) {
      const at = ring * across + side;
      indices.push(at, at + 1, at + across + 1, at, at + across + 1, at + across);
    }
  }
  if (capped) {
    // 封口的面用自己的頂點：共用的話，光會照成茶列的頂，葉子也會拉成一條一條。
    const [first, last] = [points.length, points.length + across];
    const ends = [...(rings[0] ?? []), ...(rings.at(-1) ?? [])];
    points.push(...ends);
    uvs.push(...ends.flatMap(({ y, z }) => [z / TEA_TILE_FT, y / TEA_TILE_FT]));
    for (let side = 1; side + 1 < across; side += 1) {
      indices.push(first, first + side + 1, first + side, last, last + side, last + side + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap(({ x, y, z }) => [x, y, z])), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(points.flatMap(({ y }) => leafColor(y))), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 一段茶列：long 英尺，切成 steps 節，每一節鼓出來或凹進去一點。 */
function hedge(section: Section, long: number, steps: number, rough: number): BufferGeometry {
  const lump = createNoise(0xb1);
  const geometry = loft(
    Array.from({ length: steps + 1 }, (_, ring) => {
      const x = (ring / steps - 0.5) * long;
      const end = ring === 0 || ring === steps;
      return section.map(([z, y], index) => {
        const push = end || y === 0 ? 1 : 1 + rough * lump(x * 0.62 + 40, index * 1.7) + 0.5 * rough * lump(x * 1.9, index * 2.3 + 9);
        return new Vector3(x, y * (1 + (push - 1) * 0.8), z * push);
      });
    }),
    rough === 0,
  );
  // 兩端的法線只看斷面：接縫才不會有一條亮線。
  const normals = geometry.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    const ring = Math.floor(index / section.length);
    if (ring === 0 || ring === steps) {
      const side = index % section.length;
      const [before, after] = [section[Math.max(0, side - 1)] ?? [0, 0], section[Math.min(section.length - 1, side + 1)] ?? [0, 0]];
      const normal = new Vector3(0, after[0] - before[0], before[1] - after[1]).normalize();
      normals.setXYZ(index, 0, normal.y, normal.z);
    }
  }
  return geometry;
}

/** 茶列的一頭：往 +X 收圓，最後收成一條直線，不留洞；往裡多伸一點，跟前一段才沒有縫。 */
const nose = (section: Section): BufferGeometry =>
  loft([[-0.4, 1], [1.3, 0.84], [2.1, 0]].map(([x = 0, size = 1]) => section.map(([z, y]) => new Vector3(x, y * (0.4 + 0.6 * size), z * size))), false);

/** 嫩枝的貼圖：一小片只有幾片葉子，跟茶列貼圖上的一樣大。 */
const SHOOTS: LeafStyle = { count: 8, halfLengths: [0.19, 0.27], reach: 0.27, sheen: 0.25 };

/** 近的茶列頂上：剛冒出來、還沒採的嫩枝，一小片一小片朝上朝外站著。 */
function sprigs(long: number, count: number): BufferGeometry {
  const rng = createRng(0x59a1);
  const cards: LeafCard[] = Array.from({ length: count }, () => {
    const lean = (rng() + rng() - 1) * 1.25;
    const outward = new Vector3(0, Math.cos(lean), Math.sin(lean));
    const z = 2.35 * Math.sin(lean) / Math.sin(1.25);
    const y = 2.98 - 0.1 * z * z;
    const askew = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
    const up = outward.clone().addScaledVector(askew, 2.4).normalize();
    const across = up.clone().cross(new Vector3(rng() - 0.5, 0.2, rng() - 0.5)).normalize();
    const half = 0.15 + 0.09 * rng();
    const light = (0.95 + 0.4 * rng()) * (0.5 + 0.5 * Math.cos(lean));
    return {
      middle: new Vector3((rng() - 0.5) * long, y - 0.03 + 0.07 * rng(), z),
      across: across.multiplyScalar(half),
      up: up.multiplyScalar(half),
      normal: outward.clone().addScaledVector(askew, 0.5).normalize(),
      light: (corner) => light * (0.72 + 0.28 * Math.min(1, Math.max(0, (corner.y - y + 0.2) / 0.4))),
      warm: 0.1 * rng(),
    };
  });
  return cardGeometry(cards);
}

/** 茶葉的材質：貼圖沿著茶列照世界座標走，怎麼拉長、怎麼接都不會變形。 */
function createTeaMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const texture = paintTea(detail === 'high' ? 512 : 256);
  const bumps = detail === 'high' ? { bumpMap: texture, bumpScale: 2.2 } : {};
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, vertexColors: true, map: texture, ...bumps });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      /* glsl */ `#include <uv_vertex>
#ifdef USE_INSTANCING
  vec3 rowAlong = normalize( instanceMatrix[ 0 ].xyz );
  vec3 rowAt = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
  vMapUv = vec2( dot( rowAt, rowAlong ) * ${(1 / ftToM(TEA_TILE_FT)).toFixed(5)} + uv.x, uv.y + fract( instanceMatrix[ 3 ].z * 0.37 ) );
  #ifdef USE_BUMPMAP
    vBumpMapUv = vMapUv;
  #endif
#endif`,
    );
  };
  material.customProgramCacheKey = () => 'teaRows';
  return material;
}

/** 一段：在哪裡、朝哪邊、多長（相對於那一種的長度）、多高、顏色。同一列一樣高，接縫才沒有階。 */
interface Piece {
  readonly at: Vector3;
  readonly yaw: number;
  /** 順著坡抬頭多少（弧度）。 */
  readonly pitch: number;
  readonly stretch: number;
  readonly tall: number;
  readonly tone: Color;
}
type Kind = 'near' | 'middle' | 'far' | 'ends' | 'sprigs';

/** 一種茶列一段多長。 */
const LONG = { near: 12, middle: 24, far: 90 } as const;
/** 離鏡頭走的路（縣道與停車場）多近：幾英尺以內用細的、中間用普通的、再遠用長的。 */
const REACH = {
  high: { sprigs: 37, near: 53, middle: 124 },
  low: { sprigs: 0, near: 0, middle: 62 },
} as const;
const fromCamera = (x: number, z: number): number => Math.hypot(Math.max(0, -130 - x, x - 118), z - 62);

function plantRows(detail: VehicleDetail): Record<Kind, Piece[]> {
  const pieces: Record<Kind, Piece[]> = { near: [], middle: [], far: [], ends: [], sprigs: [] };
  const patch = createNoise(0xb7);
  const reach = REACH[detail];
  for (const [plotIndex, { x, z, long, wide, turn, bend }] of TEA_PLOTS.entries()) {
    const rng: Rng = createRng(0xc00 + plotIndex);
    const angle = (turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const rows = Math.floor(wide / PITCH);
    const age = 0.94 + 0.12 * rng();
    for (let row = 0; row < rows; row += 1) {
      const out = (row + 0.5 - rows / 2) * PITCH + 0.12 * (rng() - 0.5);
      const [start, end] = [-long / 2 + 2.2 + 0.9 * rng(), long / 2 - 2.2 - 0.9 * rng()];
      const [rowTall, rowTone] = [0.95 + 0.1 * rng(), age * (0.95 + 0.1 * rng())];
      const spot = (along: number): readonly [number, number] => {
        const off = out + bend * (1 - (2 * along / long) ** 2);
        return [x + along * cos + off * sin, z - along * sin + off * cos];
      };
      const place = (along: number, stretch: number, flip: number): Piece => {
        const [px, pz] = spot(along);
        const [[ax, az], [bx, bz]] = [spot(Math.max(start, along - 5)), spot(Math.min(end, along + 5))];
        const climb = Math.atan((landHeight(bx, bz) - landHeight(ax, az)) / Math.hypot(bx - ax, bz - az));
        const green = patch(px / 21, pz / 21);
        const tone = rowTone * (1 + 0.07 * green + 0.05 * patch(px / 6 + 9, pz / 6));
        return {
          at: new Vector3(px, landHeight(px, pz) - 0.12, pz),
          yaw: angle + Math.atan((8 * bend * along) / long ** 2) + flip * Math.PI,
          pitch: flip === 0 ? climb : -climb,
          stretch,
          tall: rowTall,
          tone: new Color(tone * (1 + 0.05 * green), tone, tone * (1 - 0.06 * green)),
        };
      };
      const kinds: Kind[] = [];
      for (let along = start; along < end - 0.1; ) {
        const seen = fromCamera(x + (along + 6) * cos + out * sin, z - (along + 6) * sin + out * cos);
        const kind = seen < reach.near ? 'near' : seen < reach.middle ? 'middle' : 'far';
        const left = end - along;
        const size = left < LONG[kind] * 1.4 ? left : LONG[kind];
        // 彎的茶列，前後兩段差一點點角度：各多做半寸，接縫才不會裂開。
        const piece = place(along + size / 2, (size + 0.08) / LONG[kind], rng() < 0.5 ? 0 : 1);
        pieces[kind].push(piece);
        kinds.push(kind);
        if (seen < reach.sprigs) {
          pieces.sprigs.push(piece);
        }
        along += size;
      }
      // 遠的一長段自己是封起來的，其餘的兩頭要收圓。
      for (const [along, flip, kind] of [[end, 0, kinds.at(-1)], [start, 1, kinds[0]]] as const) {
        if (kind !== 'far') {
          pieces.ends.push(place(along, 1, flip));
        }
      }
    }
  }
  return pieces;
}

export function createTeaRows(detail: VehicleDetail): InstancedMesh[] {
  const pieces = plantRows(detail);
  const tea = createTeaMaterial(detail);
  const leaves = createLeafMaterial(SHOOTS);
  const scale = ftToM(1);
  const [up, side] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  const shapes = {
    near: () => hedge(SECTIONS.near, LONG.near, 3, 0.055),
    middle: () => hedge(SECTIONS.middle, LONG.middle, 2, 0.05),
    far: () => hedge(SECTIONS.far, LONG.far, 1, 0),
    ends: () => nose(detail === 'high' ? SECTIONS.near : SECTIONS.far),
    sprigs: () => sprigs(LONG.near, 65),
  } as const;
  return (Object.keys(shapes) as Kind[]).flatMap((kind) => {
    const list = pieces[kind];
    if (list.length === 0) {
      return [];
    }
    const mesh = new InstancedMesh(shapes[kind]().scale(scale, scale, scale), kind === 'sprigs' ? leaves : tea, list.length);
    mesh.name = `teaFields:${kind}`;
    list.forEach(({ at, yaw, pitch, stretch, tall, tone }, index) => {
      const turn = new Quaternion().setFromAxisAngle(up, yaw).multiply(new Quaternion().setFromAxisAngle(side, pitch));
      mesh.setMatrixAt(index, new Matrix4().compose(at.clone().multiplyScalar(scale), turn, new Vector3(stretch, tall, 1)));
      mesh.setColorAt(index, kind === 'sprigs' ? tone.clone().multiply(new Color(...linear(0xabc65f))) : tone);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (kind === 'sprigs') {
      finishLeaves(mesh as InstancedMesh<BufferGeometry, MeshStandardMaterial>);
    }
    return [mesh];
  });
}
