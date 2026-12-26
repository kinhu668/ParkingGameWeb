// 斜坡街道的兩頭（SitePlan.hill）：坡底的橫街、草地、會反光的海灣與層層的遠山，有的還有吊橋和對岸的房子；
// 坡頂的水平橫街與公園。純視覺，世界座標；數字是英尺，幾何交出去之前換成公尺。
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM, mToFt } from '../core/units';
import type { Terrain } from '../level/terrain';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import type { HillPlan } from '../sites/sitePlan';
import { createLeafCluster, createLeafMaterial } from './foliage';
import { tinted } from './lotProps';
import { box, cable, cylinder } from './partShapes';

/** 坡的一頭接著的平地：高度，以及從哪個 x 開始、往哪一邊（1 = +X）。 */
export interface HillEnd {
  readonly heightFt: number;
  readonly startXFt: number;
  readonly direction: 1 | -1;
}

/** 坡面的兩頭：坡底與坡頂。 */
export function hillEnds({ fromX, toX }: HillPlan, terrain: Terrain): { readonly foot: HillEnd; readonly top: HillEnd } {
  const end = (startXFt: number, direction: 1 | -1): HillEnd => ({ startXFt, direction, heightFt: mToFt(terrain.heightAt(ftToM(startXFt), 0)) });
  const [west, east] = [end(fromX, -1), end(toX, 1)];
  return terrain.gradientAt(0, 0).x > 0 ? { foot: west, top: east } : { foot: east, top: west };
}

/** 遠處的空氣：霧色與多遠就看不見（這種天氣的霧）。 */
export interface VistaAir {
  readonly color: number;
  readonly farM: number;
}

const GROUND_COLOR = 0x64666b;
const WALK_COLOR = 0xb3afa4;
const LINE_COLOR = 0xd6b23a;
const GRASS_COLOR = 0x5d7f42;

/** 兩頭的橫街與它外側的人行道（距離都從坡的那一頭算起）。 */
const CROSS_STREET = { widthFt: 44, walkFt: 10, reachFt: 1150 } as const;
const PARK_FROM_FT = CROSS_STREET.widthFt + CROSS_STREET.walkFt;

/** 坡底：橫街過去是草地，一條小路穿到水邊的步道；樹讓開街道的正前方，海灣才看得到。 */
const FOOT = {
  reachFt: 1066,
  waterFromFt: 206,
  promenadeFt: 14,
  pathFt: 10,
  waterColor: 0x2c566e,
  treesAt: [[78, -58], [92, 60], [118, -84], [128, 92], [150, -52], [168, 66], [176, -128], [104, 138], [70, -150], [180, -30], [172, 34], [184, -47]],
  /** 對岸的山，由近到遠。 */
  ridges: [
    { distanceFt: 726, heightFt: 46, color: 0x6f7a4c, seed: 11 },
    { distanceFt: 846, heightFt: 84, color: 0x67754f, seed: 23 },
    { distanceFt: 961, heightFt: 124, color: 0x5c6d58, seed: 37 },
  ],
  ridgeDepthFt: 95,
  ridgeHalfFt: 1000,
} as const;

const BRIDGE = {
  distanceFt: 526,
  /** 兩座塔的橫向位置；一座在街道的正前方偏左。 */
  towersFt: [-62, 338],
  towerFt: 82,
  deckFt: 24,
  endsFt: [-235, 510],
  color: 0xb24a30,
} as const;

/** 坡頂：橫街後面一道矮牆，牆後是公園。 */
const TOP = {
  parkFt: 1150,
  treesAt: [[74, -22], [82, 26], [98, -62], [108, 70], [122, 4], [135, -110], [140, 118]],
} as const;

type Sheet = (from: number, to: number, across: number, half: number, lift: number, color: number) => BufferGeometry;

/** 從坡的一端往外鋪的水平矩形：離那一端 from–to、橫向 across ± half，比平地高 lift。 */
function sheetsAt({ startXFt, direction, heightFt }: HillEnd): Sheet {
  return (from, to, across, half, lift, color) =>
    tinted(
      new PlaneGeometry(to - from, 2 * half)
        .rotateX(-Math.PI / 2)
        .translate(startXFt + (direction * (from + to)) / 2, heightFt + lift, across),
      color,
    );
}

/** 近處的平地：兩頭的橫街、坡底的草地與水邊的步道、坡頂的公園，以及兩邊的樹幹。 */
function flatGround(foot: HillEnd, top: HillEnd): BufferGeometry {
  const { widthFt, reachFt } = CROSS_STREET;
  const { waterFromFt, promenadeFt, pathFt } = FOOT;
  const [below, above] = [sheetsAt(foot), sheetsAt(top)];
  const crossStreet = (sheet: Sheet): BufferGeometry[] => [
    sheet(0, widthFt, 0, reachFt, 0, GROUND_COLOR),
    ...[-0.4, 0.4].map((side) => sheet(widthFt / 2 + side - 0.17, widthFt / 2 + side + 0.17, 0, reachFt, 0.05, LINE_COLOR)),
    sheet(widthFt, PARK_FROM_FT, 0, reachFt, 0.5, WALK_COLOR),
  ];
  const trunks = (end: HillEnd, places: readonly (readonly [number, number])[]): BufferGeometry[] =>
    places.map(([distance, across]) =>
      cylinder(0.5, 0.8, 11, end.startXFt + end.direction * distance, end.heightFt, across, 0x4a3a2c, 6),
    );
  return mergeGeometries([
    ...crossStreet(below),
    below(PARK_FROM_FT, waterFromFt - promenadeFt, 0, reachFt, 0.4, GRASS_COLOR),
    below(PARK_FROM_FT, waterFromFt - promenadeFt, 9, pathFt / 2, 0.55, WALK_COLOR),
    below(waterFromFt - promenadeFt, waterFromFt, 0, reachFt, 0.6, WALK_COLOR),
    ...trunks(foot, FOOT.treesAt),
    ...crossStreet(above),
    above(PARK_FROM_FT, TOP.parkFt, 0, reachFt, 1.6, GRASS_COLOR),
    box(1, 2.6, 2 * reachFt, top.startXFt + top.direction * PARK_FROM_FT, top.heightFt, 0, 0xa79d8c),
    ...trunks(top, TOP.treesAt),
  ]);
}

/** 公園裡的樹冠（與行道樹同一個葉子材質）。 */
function parkTrees(ends: readonly (readonly [HillEnd, readonly (readonly [number, number])[]])[]): BufferGeometry {
  const rng = createRng(0x7a4c);
  const leaf = new Color(0x4f7a3c);
  return mergeGeometries(
    ends.flatMap(([end, places]) =>
      places.map(([distance, across]) => {
        const canopy = createLeafCluster(rng, { cards: 70, cardSize: 0.75, clumps: 5 });
        const colors = canopy.getAttribute('color');
        for (let index = 0; index < colors.count; index += 1) {
          colors.setXYZ(index, colors.getX(index) * leaf.r, colors.getY(index) * leaf.g, colors.getZ(index) * leaf.b);
        }
        const radius = 7.5 + 3 * rng();
        return canopy
          .scale(radius, radius * 0.9, radius)
          .translate(end.startXFt + end.direction * distance, end.heightFt + 9 + radius * 0.6, across);
      }),
    ),
  );
}

/** 固定種子的一維起伏，0–1。 */
function wave(seed: number): (at: number) => number {
  const rng = createRng(seed);
  const waves = [310, 170, 83, 41].map((length, index) => ({
    rate: (2 * Math.PI) / (length * (0.85 + 0.3 * rng())),
    phase: rng() * 2 * Math.PI,
    size: 0.5 ** index,
  }));
  const total = waves.reduce((sum, { size }) => sum + size, 0);
  return (at) => 0.5 + waves.reduce((sum, { rate, phase, size }) => sum + size * Math.sin(at * rate + phase), 0) / (2 * total);
}

/** 對岸的一層山：從水邊往後升高的網格，山脊起伏、坡面有皺褶。 */
function ridge(
  foot: HillEnd,
  layer: (typeof FOOT.ridges)[number],
  steps: number,
): { readonly geometry: BufferGeometry; readonly heightAt: (across: number, back: number) => number } {
  const crest = wave(layer.seed);
  const fold = wave(layer.seed + 1);
  const rows = 4;
  const heightAt = (across: number, back: number): number =>
    layer.heightFt * (0.45 + 0.55 * crest(across)) * Math.sin((back * Math.PI) / 2) * (1 - 0.35 * fold(across * 2.3 + back * 60) * (1 - back));
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (let row = 0; row <= rows; row += 1) {
    for (let step = 0; step <= steps; step += 1) {
      const across = FOOT.ridgeHalfFt * ((2 * step) / steps - 1);
      const back = row / rows;
      positions.push(
        foot.startXFt + foot.direction * (layer.distanceFt + back * FOOT.ridgeDepthFt),
        foot.heightFt - 0.5 + heightAt(across, back),
        across,
      );
      paint.setHex(layer.color).multiplyScalar(0.75 + 0.5 * fold(across * 3.1 + back * 90));
      colors.push(paint.r, paint.g, paint.b);
      if (row < rows && step < steps) {
        const a = row * (steps + 1) + step;
        const b = a + steps + 1;
        // 朝街道與上方的那一面是正面。
        indices.push(...(foot.direction > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, heightAt };
}

function bridge(foot: HillEnd, detail: VehicleDetail): BufferGeometry[] {
  const { distanceFt, towersFt, towerFt, deckFt, endsFt, color } = BRIDGE;
  const x = foot.startXFt + foot.direction * distanceFt;
  const y = foot.heightFt;
  const [left, right] = towersFt;
  const [from, to] = endsFt;
  const parts = [box(9, 2.4, to - from, x, y + deckFt - 2.4, (from + to) / 2, color)];
  for (const z of towersFt) {
    for (const side of [-1, 1]) {
      parts.push(box(2.6, towerFt, 3.4, x + side * 5, y, z, color));
    }
    for (const height of [deckFt + 18, deckFt + 36, towerFt - 3]) {
      parts.push(box(10, 3, 2.6, x, y + height - 1, z, color));
    }
    parts.push(box(18, 5, 12, x, y - 1, z, 0x9a968c));
  }
  const segments = detail === 'low' ? 10 : 24;
  const sag = towerFt - deckFt - 4;
  // 這麼遠的鋼索只有兩三個像素粗：整條同一個法線，三角管的暗面才不會變成一顆一顆的黑點。
  const span = (start: Vector3, end: Vector3, dip: number): BufferGeometry => {
    const strand = cable(start, end, 0.7, dip, segments);
    const normals = strand.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      normals.setXYZ(index, -0.8 * foot.direction, 0.6, 0);
    }
    return tinted(strand, color);
  };
  for (const side of [-1, 1]) {
    const at = (z: number, height: number): Vector3 => new Vector3(x + side * 5, y + height, z);
    parts.push(
      span(at(left, towerFt), at(right, towerFt), sag),
      span(at(from, deckFt), at(left, towerFt), 6),
      span(at(right, towerFt), at(to, deckFt), 6),
    );
    if (detail === 'high') {
      const count = 24;
      for (let index = 1; index < count; index += 1) {
        const t = index / count;
        parts.push(box(0.35, sag * (2 * t - 1) ** 2 + 4, 0.35, x + side * 5, y + deckFt, left + (right - left) * t, color));
      }
    }
  }
  return parts;
}

/** 對岸的山；bridged：還有吊橋與岸邊的房子。haze 是每個頂點蒙上多少霾。 */
function farShore(foot: HillEnd, detail: VehicleDetail, farM: number, bridged: boolean): BufferGeometry {
  /** 這裡的山只有幾百英尺遠，霾照「看起來」好幾英里遠算。 */
  const hazed = (geometry: BufferGeometry, distanceFt: number): BufferGeometry => {
    geometry.deleteAttribute('uv');
    const haze = 1 - Math.exp((-0.8 * distanceFt) / mToFt(farM));
    const { count } = geometry.getAttribute('position');
    return geometry.setAttribute('haze', new BufferAttribute(new Float32Array(count).fill(haze), 1));
  };
  const rng = createRng(0x51de);
  const walls = [0xe8e0d0, 0xd9c8b4, 0xcfd6d8, 0xe6d3c4, 0xb9a48e] as const;
  const pieces: BufferGeometry[] = bridged ? bridge(foot, detail).map((part) => hazed(part, BRIDGE.distanceFt * 0.7)) : [];
  FOOT.ridges.forEach((layer, index) => {
    const { geometry, heightAt } = ridge(foot, layer, detail === 'low' ? 30 : 90);
    pieces.push(hazed(geometry, layer.distanceFt * (0.8 + 0.35 * index)));
    if (index > 0 || !bridged) {
      return;
    }
    const houses = detail === 'low' ? 45 : 170;
    for (let house = 0; house < houses; house += 1) {
      const across = 520 * (rng() * 2 - 1);
      const back = 0.05 + 0.6 * rng() ** 1.5;
      const x = foot.startXFt + foot.direction * (layer.distanceFt + back * FOOT.ridgeDepthFt);
      const tall = 5 + 7 * rng();
      pieces.push(
        hazed(
          box(9, tall + 6, 6 + 9 * rng(), x, foot.heightFt + heightAt(across, back) - 6, across, walls[house % walls.length] ?? walls[0]),
          layer.distanceFt * 0.8,
        ),
      );
    }
  });
  return mergeGeometries(pieces);
}

/** 遠處的東西不吃場景的霧（那是照遊戲的距離調的），改成照 haze 蒙上霧色。 */
function createFarMaterial(color: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true, fog: false });
  const uHazeColor = { value: new Color(color) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHazeColor = uHazeColor;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute float haze;\nvarying float vHaze;\nvoid main() {\nvHaze = haze;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uHazeColor;\nvarying float vHaze;\nvoid main() {')
      .replace(
        '#include <fog_fragment>',
        // 直接畫到畫布的級別（low、medium）這時已經是 sRGB，霾的顏色也要換過去。
        'gl_FragColor.rgb = mix( gl_FragColor.rgb, linearToOutputTexel( vec4( uHazeColor, 1.0 ) ).rgb, vHaze );',
      );
  };
  material.customProgramCacheKey = () => 'farShore';
  return material;
}

/** 海灣：低粗糙度的水面映著天空，法線照世界座標起伏；越遠起伏越平，不會閃爍。 */
function createWaterMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: FOOT.waterColor, roughness: 0.16, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vWater;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWater = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec3 vWater;\nvoid main() {')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
{
  vec2 p = vWater.xz;
  p += 1.7 * vec2( sin( p.y * 0.11 + 1.0 ), sin( p.x * 0.13 ) );
  vec2 slope = 0.055 * vec2( cos( dot( p, vec2( 0.62, 0.17 ) ) ), cos( dot( p, vec2( 0.31, 0.55 ) ) + 2.0 ) )
    + 0.04 * vec2( cos( dot( p, vec2( 1.31, - 0.42 ) ) + 0.7 ), cos( dot( p, vec2( 0.9, 1.21 ) ) ) )
    + 0.03 * vec2( cos( dot( p, vec2( 0.09, 0.05 ) ) ), cos( dot( p, vec2( - 0.06, 0.08 ) ) ) );
  slope *= clamp( 90.0 / distance( vWater, cameraPosition ), 0.25, 1.0 );
  normal = normalize( ( viewMatrix * vec4( normalize( vec3( - slope.x, 1.0, - slope.y ) ), 0.0 ) ).xyz );
}`,
      );
  };
  material.customProgramCacheKey = () => 'bay';
  return material;
}

export function createHillVista(plan: HillPlan, terrain: Terrain, detail: VehicleDetail, air: VistaAir): Group {
  const { foot, top } = hillEnds(plan, terrain);
  const group = new Group();
  const scale = ftToM(1);
  const add = (name: string, geometry: BufferGeometry, material: Material): Mesh => {
    const mesh = new Mesh(geometry.scale(scale, scale, scale), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add('hillVista', flatGround(foot, top), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true }));
  add('bay', sheetsAt(foot)(FOOT.waterFromFt, FOOT.reachFt, 0, FOOT.reachFt, 0, 0xffffff), createWaterMaterial());
  add('farShore', farShore(foot, detail, air.farM, plan.bridge === true), createFarMaterial(air.color)).receiveShadow = false;
  const trees = add('parkTrees', parkTrees([[foot, FOOT.treesAt], [top, TOP.treesAt]]), createLeafMaterial());
  trees.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return group;
}
