// 櫻花樹腳下的東西：石頭圍邊的樹穴、樹穴裡的土與落花，還有被風掃到路緣與欄杆底下、積成一道一道的花瓣。
// 花瓣是貼著地面的一張半透明貼圖（一瓣一瓣照真的大小畫），不高出地面，車輪壓過去也不要緊。
import { BufferAttribute, BufferGeometry, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RGBAFormat, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { block, lerp, only, shade } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 貼圖是 8 × 4 ft：左半張是樹穴裡鋪滿的一塊，右半張是上下兩條，靠 v 小的那一邊積得最厚、越往外越疏。 */
const TILE_FT = 4;
const TILE_PX = { low: 256, high: 512 } as const;
const STRIP_FT = TILE_FT / 2;
const PETAL_FT = 0.05;
type Rgb = readonly [number, number, number];
const FALLEN: readonly Rgb[] = [[255, 246, 243], [253, 237, 236], [250, 227, 228], [246, 217, 220], [226, 198, 188]];

/** 一瓣：前端有缺口的橢圓；靠根部的一頭深一點。 */
function paintPetal(data: Uint8Array, sizePx: number, x: number, y: number, rng: Rng): void {
  const pxPerFt = sizePx / TILE_FT;
  const [half, turn, squash] = [(PETAL_FT / 2) * (0.8 + 0.4 * rng()) * pxPerFt, rng() * 6.28, 0.5 + 0.35 * rng()];
  const [cos, sin, color] = [Math.cos(turn), Math.sin(turn), FALLEN[Math.floor(rng() ** 1.4 * FALLEN.length)] ?? [255, 247, 248]];
  const [cx, cy, reach] = [x * pxPerFt, y * pxPerFt, Math.max(1, half)];
  for (let row = Math.max(0, Math.floor(cy - reach)); row <= Math.min(sizePx - 1, cy + reach); row += 1) {
    for (let column = Math.max(0, Math.floor(cx - reach)); column <= Math.min(sizePx * 2 - 1, cx + reach); column += 1) {
      const [dx, dy] = [(column + 0.5 - cx) / reach, (row + 0.5 - cy) / reach];
      const [along, across] = [dx * cos + dy * sin, (dy * cos - dx * sin) / squash];
      if (along * along + across * across < 1 && (along < 0.6 || Math.abs(across) > 0.18)) {
        const light = 0.88 + 0.12 * along;
        data.set([color[0] * light, color[1] * light, color[2] * light, 255], (row * sizePx * 2 + column) * 4);
      }
    }
  }
}

export function petalTexels(sizePx: number): Uint8Array {
  const [data, rng] = [new Uint8Array(sizePx * sizePx * 8), createRng(0x9e7a)];
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([250, 231, 231, 0], offset);
  }
  // 樹穴：一團一團的，靠樹幹與靠圍邊的地方多，四個角各不相同。
  const clumps = Array.from({ length: 26 }, () => ({ x: rng() * TILE_FT, y: rng() * TILE_FT, wide: 0.25 + 0.6 * rng() }));
  for (let petal = 0; petal < 5200; petal += 1) {
    const [x, y] = [rng() * TILE_FT, rng() * TILE_FT];
    const thick = clumps.reduce((sum, clump) => sum + Math.exp(-(((x - clump.x) ** 2 + (y - clump.y) ** 2) / clump.wide ** 2) * 2), 0.16);
    if (rng() < thick) {
      paintPetal(data, sizePx, x, y, rng);
    }
  }
  // 兩條積花：兩頭收窄，一段一段疊著擺才看不到切口。
  for (const strip of [0, 1]) {
    const waves = [1, 2, 3, 5].map((times) => ({ times, phase: rng() * 6.28, size: 0.3 / times ** 0.6 }));
    for (let petal = 0; petal < 4600; petal += 1) {
      const [along, out] = [rng(), rng() ** 2.2];
      const wide = 0.66 + waves.reduce((sum, { times, phase, size }) => sum + size * Math.sin(along * times * 6.283 + phase), 0);
      const y = out * STRIP_FT * Math.max(0.15, Math.min(1, wide)) * Math.sin(along * Math.PI) ** 0.6 + PETAL_FT * 0.6;
      if (y < STRIP_FT - PETAL_FT) {
        paintPetal(data, sizePx, TILE_FT * (1 + along), strip * STRIP_FT + y, rng);
      }
    }
  }
  return data;
}

const textures = new Map<VehicleDetail, DataTexture>();
function petalTexture(detail: VehicleDetail): DataTexture {
  const made = textures.get(detail);
  if (made !== undefined) {
    return made;
  }
  const size = TILE_PX[detail];
  const texture = new DataTexture(petalTexels(size), size * 2, size, RGBAFormat);
  [texture.minFilter, texture.magFilter, texture.generateMipmaps, texture.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 8];
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  textures.set(detail, texture);
  return texture;
}

/** 平鋪在地上的一片格子：corner 是西北角，heightAt 給每個格點的高度，uvAt 給貼圖的位置，colorAt 給顏色。單位是英尺。 */
function carpet(
  [x0, z0, x1, z1]: readonly [number, number, number, number],
  cells: number,
  heightAt: (across: number, along: number) => number,
  uvAt: (across: number, along: number) => readonly [number, number],
  colorAt: (across: number, along: number) => Color,
): BufferGeometry {
  const [positions, normals, uvs, colors, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  for (let row = 0; row <= cells; row += 1) {
    for (let column = 0; column <= cells; column += 1) {
      const [across, along] = [column / cells, row / cells];
      positions.push(lerp(x0, x1, across), heightAt(across, along), lerp(z0, z1, along));
      normals.push(0, 1, 0);
      uvs.push(...uvAt(across, along));
      colors.push(...colorAt(across, along).toArray());
      if (row > 0 && column > 0) {
        const d = row * (cells + 1) + column;
        const [a, b, c] = [d - cells - 2, d - cells - 1, d - 1];
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 一塊樹穴的半寬、石頭圍邊的寬與高出人行道多少。 */
const PIT = { half: 2, edge: 0.32, rise: 0.05 } as const;
const EARTH = 0x4d3f33;
const MOSS = 0x5b5c3a;
const STONE = 0x9b958a;
const WHITE = new Color(1, 1, 1);

/** 一道積花：x 是積得最厚的那條線，往 toward 的那一邊疏開；從 z0 到 z1；y 是底下那塊地的高度。 */
interface Drift {
  readonly x: number;
  readonly toward: 1 | -1;
  readonly y: number;
  readonly z0: number;
  readonly z1: number;
  /** 最寬多寬、有幾成的地方積了花。 */
  readonly wide: number;
  readonly share: number;
}
const [LANE, WALK] = [0.034, CURB_HEIGHT_FT + 0.03];
const DRIFTS: readonly Drift[] = [
  { x: 7.4, toward: -1, y: LANE, z0: -190, z1: 180, wide: 1.9, share: 0.92 },
  { x: -13.9, toward: 1, y: LANE, z0: -150, z1: 150, wide: 1.25, share: 0.7 },
  { x: 13.95, toward: -1, y: WALK, z0: -190, z1: 180, wide: 1.2, share: 0.8 },
  { x: 57.6, toward: 1, y: WALK, z0: -190, z1: 180, wide: 1.4, share: 0.7 },
];

function driftPieces({ x, toward, y, z0, z1, wide, share }: Drift, rng: Rng): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  for (let z = z0; z < z1;) {
    const [length, width, strip, flip] = [TILE_FT * (0.9 + 0.8 * rng()), wide * (0.65 + 0.35 * rng()), rng() < 0.5 ? 0 : 1, rng() < 0.5];
    if (rng() < share) {
      const across = [x, x + toward * width].sort((a, b) => a - b) as [number, number];
      // 左右兩邊哪一邊是厚的，看往哪一邊疏開。
      const out = (at: number): number => (toward === 1 ? at : 1 - at);
      pieces.push(carpet([across[0], z, across[1], z + length], 1, () => y, (at, along) => [0.5 + 0.5 * (flip ? 1 - along : along), (strip + out(at) * 0.98) / 2], () => WHITE));
    }
    z += length * 0.8;
  }
  return pieces;
}

/** 一棵樹的樹穴：土中間高一點，靠樹幹的地方長了青苔；上面蓋著落花。 */
export function createCherryGround(trees: readonly { readonly x: number; readonly z: number }[], options: BuildingOptions): Group {
  const { detail } = options;
  const rng = createRng(0x6d0f);
  const parts = createParts();
  const petals: BufferGeometry[] = DRIFTS.flatMap((drift) => driftPieces(drift, rng));
  const [inner, cells, top] = [PIT.half - PIT.edge, detail === 'high' ? 6 : 2, CURB_HEIGHT_FT + PIT.rise];
  for (const { x, z } of trees) {
    const [bumps, turn] = [rng() * 6, Math.floor(rng() * 4)];
    const mound = (across: number, along: number): number => {
      const away = Math.hypot(across - 0.5, along - 0.5) * 2;
      return CURB_HEIGHT_FT + 0.02 + 0.13 * Math.max(0, 1 - away) + 0.018 * Math.sin(across * 9 + bumps) * Math.cos(along * 8 - bumps);
    };
    const rect = [x - inner, z - inner, x + inner, z + inner] as const;
    const soil = (across: number, along: number): Color => {
      const moss = Math.max(0, 0.9 - 2.2 * Math.hypot(across - 0.5, along - 0.35)) * rng();
      return new Color(EARTH).lerp(new Color(MOSS), moss).multiplyScalar(0.85 + 0.3 * rng());
    };
    parts.gravel.push(carpet(rect, cells, mound, (across, along) => [across, along], soil));
    // 圍邊：四條石頭，東西兩條通到底。
    const stone = (x0: number, x1: number, z0: number, z1: number): void => {
      parts.stone.push(only(block(x0, x1, CURB_HEIGHT_FT - 0.1, top, z0, z1, shade(STONE, 0.9 + 0.2 * rng())), 'up', 'left', 'right', 'front', 'back'));
    };
    for (const side of [-1, 1]) {
      const [near, far] = [side * inner, side * PIT.half].sort((a, b) => a - b) as [number, number];
      stone(x + near, x + far, z - PIT.half, z + PIT.half);
      stone(x - inner, x + inner, z + near, z + far);
    }
    // 落花蓋在土上：四個方向輪著轉，每一塊才不一樣。
    const turned = (across: number, along: number): readonly [number, number] => {
      const [u, v] = [[across, along], [along, 1 - across], [1 - across, 1 - along], [1 - along, across]][turn] as [number, number];
      return [u * 0.498, v];
    };
    petals.push(carpet(rect, cells, (across, along) => mound(across, along) + 0.03, turned, () => WHITE));
  }
  const group = assembleBuilding('cherryTreesPits', parts, { ...options, blocks: [] });
  const scale = ftToM(1);
  const fallen = new Mesh(
    mergeGeometries(petals).scale(scale, scale, scale),
    new MeshStandardMaterial({
      map: petalTexture(detail), roughness: 0.85, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
  );
  fallen.name = 'cherryTreesPits:stains';
  fallen.receiveShadow = true;
  fallen.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return group.add(fallen);
}
