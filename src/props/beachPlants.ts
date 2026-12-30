// 4-3 海邊的植物：華盛頓棕櫚（細長的樹幹、一圈枯葉裙、扇形的葉子）、沙丘上的草、貼著地長的冰花。
// 葉子是一片片的薄片貼一張自己畫的貼圖（2×2 格），做法與 foliage.ts 的樹一樣。單位是英尺。
import { BufferAttribute, BufferGeometry, Color, DataTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, SRGBColorSpace, Vector3, type Group, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createWoodMaterial } from './backyardHouses';
import { clamp01, noise, ramp } from './beachProfile';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { FINE_LEAVES, createLeafMaterial, createLeafOcclusionMaterial } from './foliage';
import { occluderBox, registerOccluders, type Occluder } from './occluders';
import { lerp, mixed, shade, type Point } from './partShapes';
import { meshOf } from './tubes';

// ── 貼圖 ─────────────────────────────────────────────────────────────────

/** 一格的邊長（像素）；四格：扇葉、枯葉、草、冰花。 */
const CELL = 256;
const SIZE = CELL * 2;
const CELLS = { fan: [0, 0], dead: [1, 0], grass: [0, 1], mat: [1, 1] } as const;
type CellName = keyof typeof CELLS;

/** 在一格裡點一個像素：x、y 是 0 到 1（y 往上），明暗乘在頂點顏色上。 */
type Plot = (x: number, y: number, light: number, warm?: number) => void;

/** 一筆：從 (x, y) 往 turn 的方向（0 是往上）長 length，一路彎 bend、越來越細。 */
function blade(plot: Plot, [x, y]: readonly [number, number], turn: number, length: number, bend: number, width: number, light: number, warm = 0): void {
  const steps = Math.ceil(length * CELL * 1.4);
  let [px, py] = [x, y];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const angle = turn + bend * t * t;
    const half = width * (1 - t) ** 0.6 * Math.min(1, 0.5 + t * 4);
    const across = Math.ceil(half * CELL * 1.5);
    for (let side = -across; side <= across; side += 1) {
      const u = across === 0 ? 0 : side / across;
      plot(px + Math.cos(angle) * half * u, py - Math.sin(angle) * half * u, light * (0.72 + 0.28 * t) * (1 - 0.3 * Math.max(0, u)), warm * t);
    }
    px += (Math.sin(angle) * length) / steps;
    py += (Math.cos(angle) * length) / steps;
  }
}

/** 扇葉：四十幾片摺在一起的裂片，裡面半截連著，外面一片一片分開。葉柄接在 HUB。 */
const HUB = [0.5, 0.36] as const;
function drawFan(plot: Plot, rng: Rng): void {
  const [count, spread] = [46, 2.55];
  const lengths = Array.from({ length: count }, () => 0.92 + 0.12 * rng());
  for (let row = 0; row < CELL; row += 1) {
    for (let column = 0; column < CELL; column += 1) {
      const [dx, dy] = [(column + 0.5) / CELL - HUB[0], (row + 0.5) / CELL - HUB[1]];
      const away = Math.hypot(dx, dy);
      const turn = Math.atan2(dx, dy);
      const at = ((turn + spread) / (2 * spread)) * count;
      const index = Math.floor(at);
      const reach = (0.44 + 0.17 * Math.cos(turn / 2) ** 4) * (lengths[index] ?? 0);
      const out = away / reach;
      const wide = 1 - clamp01((out - 0.56) / 0.44) ** 1.3;
      const off = Math.abs(at - index - 0.5) * 2;
      if (index >= 0 && index < count && out < 1 && (off < wide || out < 0.56)) {
        const fold = at - index < 0.5 ? 0.78 + 0.5 * (at - index) : 1.18 - 0.5 * (at - index);
        plot((column + 0.5) / CELL, (row + 0.5) / CELL, fold * (0.78 + 0.3 * out), 0.55 * ramp(0.7, 1, out));
      }
    }
  }
}

let atlas: DataTexture | undefined;
/** 第一次用到才畫，之後共用。 */
function plantTexture(): DataTexture {
  if (atlas !== undefined) {
    return atlas;
  }
  const rng = createRng(0x9a1f);
  const data = new Uint8Array(SIZE * SIZE * 4).fill(150);
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    data[alpha] = 0;
  }
  const plotIn = ([cellX, cellY]: readonly [number, number]): Plot => (x, y, light, warm = 0) => {
    const [column, row] = [Math.floor(x * CELL), Math.floor(y * CELL)];
    if (column >= 2 && row >= 2 && column < CELL - 2 && row < CELL - 2) {
      const tone = 200 * light;
      data.set([tone * (1 + 0.35 * warm), tone, tone * (1 - 0.45 * warm), 255].map((value) => Math.min(255, value)), ((row + cellY * CELL) * SIZE + column + cellX * CELL) * 4);
    }
  };
  drawFan(plotIn(CELLS.fan), rng);
  const [dead, grass, mat] = [plotIn(CELLS.dead), plotIn(CELLS.grass), plotIn(CELLS.mat)];
  // 枯葉：收攏垂下來的一把，越往下越散、長短不齊。
  for (let strand = 0; strand < 70; strand += 1) {
    const from = (rng() - 0.5) * 0.2;
    blade(dead, [0.5 + from, 0.97 - 0.1 * rng()], Math.PI + from * 2.6 + (rng() - 0.5) * 0.35, 0.45 + 0.48 * rng(), (rng() - 0.5) * 0.5, 0.011 + 0.01 * rng(), 0.55 + 0.6 * rng());
  }
  // 草：從底下一叢散開的細葉，越外面彎得越多。
  for (let leaf = 0; leaf < 95; leaf += 1) {
    const lean = (rng() + rng() - 1) * 1.05;
    blade(grass, [0.5 + lean * 0.16, 0.02], lean * 0.75, 0.5 + 0.45 * rng(), lean * 1.3, 0.005 + 0.005 * rng(), 0.6 + 0.55 * rng(), 0.7 * rng());
  }
  // 冰花：滿滿的、手指頭一樣短胖的葉子，朝四面八方；尖端發紅。外圈一瓣一瓣地伸出去，不是一個圓盤。
  for (let leaf = 0; leaf < 620; leaf += 1) {
    const around = rng() * 2 * Math.PI;
    const lobe = 0.29 + 0.09 * Math.sin(3 * around + 0.7) + 0.07 * Math.sin(5 * around + 2.9) + 0.04 * Math.sin(8 * around);
    const away = lobe * Math.sqrt(rng()) * (rng() < 0.1 ? 1.25 : 1);
    blade(mat, [0.5 + Math.sin(around) * away, 0.5 + Math.cos(around) * away], (rng() - 0.5) * 2.4, 0.055 + 0.04 * rng(), (rng() - 0.5) * 0.8, 0.0085, (0.55 + 0.6 * rng()) * (0.7 + 0.4 * (leaf / 620)), 1.3 * rng());
  }
  atlas = new DataTexture(data, SIZE, SIZE);
  atlas.colorSpace = SRGBColorSpace;
  atlas.magFilter = LinearFilter;
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}

/** 葉片的材質：foliage.ts 的（透光、不翻面），換上海邊的貼圖。 */
function createPlantMaterial(): MeshStandardMaterial {
  const material = createLeafMaterial(FINE_LEAVES);
  material.map = plantTexture();
  // 裂片的尖端很細，縮小以後變淡：門檻放低，遠處的樹冠才不會只剩中間一團。
  material.alphaTest = 0.36;
  return material;
}

/** 把一群葉片合成一個網格（`建築:plants`），掛在整棟底下。 */
export function plantMesh(name: string, leaves: readonly BufferGeometry[]): Mesh {
  const mesh = new Mesh(mergeGeometries([...leaves]).scale(ftToM(1), ftToM(1), ftToM(1)), createPlantMaterial());
  mesh.name = `${name}:plants`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(mesh.material);
  return mesh;
}

// ── 葉片 ─────────────────────────────────────────────────────────────────

/** 一片葉子的格子：每一點的位置、在那一格貼圖的哪裡（0 到 1）、明暗。 */
interface LeafPoint {
  readonly at: Vector3;
  readonly u: number;
  readonly v: number;
  readonly light: number;
}

/** 幾排點織成一片；法線整片（或整叢）一樣，明暗才平順。 */
function sheet(rows: readonly (readonly LeafPoint[])[], cell: CellName, normal: Vector3, color: number): BufferGeometry {
  const [positions, normals, uvs, colors, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const paint = new Color(color);
  const [cellX, cellY] = CELLS[cell];
  for (const { at, u, v, light } of rows.flat()) {
    positions.push(at.x, at.y, at.z);
    normals.push(normal.x, normal.y, normal.z);
    uvs.push((cellX + u) / 2, (cellY + v) / 2);
    colors.push(paint.r * light, paint.g * light, paint.b * light);
  }
  const wide = rows[0]?.length ?? 0;
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let column = 0; column + 1 < wide; column += 1) {
      const a = row * wide + column;
      indices.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry.setIndex(indices);
}

const UP = new Vector3(0, 1, 0);

export interface PalmPlan {
  readonly x: number;
  /** 樹腳的地面。 */
  readonly y: number;
  readonly z: number;
  /** 地面到葉子中心。 */
  readonly height: number;
  /** 樹頂往哪裡偏多少。 */
  readonly lean: readonly [x: number, z: number];
  /** 枯葉裙多長：0 是修得乾乾淨淨的。 */
  readonly skirt: number;
}

/** 樹幹的底埋進地裡多深。 */
const BURIED = 0.4;

/** 樹幹的樣子：1 ft 高、站在原點，底下粗、中間細，微微彎；一圈一圈的葉痕是凸起與深淺。每一棵自己拉高、轉向、歪一邊（palm 回傳的矩陣）。 */
export function palmTrunk(detail: VehicleDetail): BufferGeometry {
  const rng = createRng(0x7a1);
  const high = detail === 'high';
  const [sides, rings] = high ? [9, 24] : [5, 6];
  const [positions, normals, indices, tones]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let ring = 0; ring <= rings; ring += 1) {
    const t = (ring / rings) ** 1.12;
    // 粗細照一般的高度（36 ft）算。
    const tall = t * 36;
    const scar = high && ring % 2 === 1 ? 1.07 : 1;
    const radius = scar * (0.42 + 0.24 * Math.exp(-tall / 9) + 0.42 * Math.exp(-tall / 1.3));
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * 2 * Math.PI;
      positions.push(0.7 * Math.sin(Math.PI * t) + Math.cos(angle) * radius, t, Math.sin(angle) * radius);
      normals.push(Math.cos(angle), 0, Math.sin(angle));
      tones.push((ring % 2 === 1 ? 0.8 : 1) * (0.9 + 0.2 * rng()) * (0.8 + 0.2 * Math.min(1, tall / 4)));
      if (ring < rings) {
        const [a, b] = [ring * sides + side, ring * sides + ((side + 1) % sides)];
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const geometry = meshOf(positions, normals, indices, 0x917d67);
  const colors = geometry.getAttribute('color');
  tones.forEach((tone, index) => colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone));
  return geometry;
}

/**
 * 一棵棕櫚：葉片放進 leaves（plantMesh）。
 * @returns 樹幹（palmTrunk）擺在哪裡：拉到多高、多粗、往哪裡歪
 */
export function palm(leaves: BufferGeometry[], plan: PalmPlan, detail: VehicleDetail, seed: number): Matrix4 {
  const rng = createRng(seed);
  const [girth, turn] = [0.9 + 0.25 * rng(), 2 * Math.PI * rng()];
  const [cos, sin] = [girth * Math.cos(turn), girth * Math.sin(turn)];
  const trunk = new Matrix4()
    .makeBasis(new Vector3(cos, 0, sin), new Vector3(plan.lean[0], plan.height + BURIED, plan.lean[1]), new Vector3(-sin, 0, cos))
    .setPosition(plan.x, plan.y - BURIED, plan.z);
  const top = new Vector3(0, 1, 0).applyMatrix4(trunk);
  const high = detail === 'high';
  const count = high ? 40 : 24;
  const green = mixed(0x86984a, 0x71894c, rng());
  const [spin, size] = [rng() * 6.28, 0.92 + 0.2 * rng()];
  for (let leaf = 0; leaf < count; leaf += 1) {
    // 從頂上直立的新葉，一片一片轉著往下，到垂在枯葉裙上面的老葉。
    const age = (leaf + 0.5 * rng()) / count;
    const around = spin + leaf * 2.39996 + (rng() - 0.5) * 0.3;
    const rise = lerp(1.35, -0.75, age ** 0.8) + (rng() - 0.5) * 0.25;
    const out = new Vector3(Math.cos(around) * Math.cos(rise), Math.sin(rise), Math.sin(around) * Math.cos(rise));
    const across = new Vector3(-Math.sin(around), 0, Math.cos(around));
    const root = top.clone().addScaledVector(UP, 0.5 - 1.1 * age).addScaledVector(out, 0.3);
    const stalk = size * (2.1 + 1.5 * Math.sin(Math.PI * Math.min(1, age + 0.25)));
    const hub = root.clone().addScaledVector(out, stalk).addScaledVector(UP, -0.12 * stalk);
    // 葉面往下折一點；兩邊像翻開的書往下斜，尖端垂下去。
    const along = out.clone().addScaledVector(UP, -0.32 - 0.25 * age).normalize();
    const face = along.clone().cross(across).normalize();
    if (face.y < 0) {
      face.negate();
    }
    const reach = size * (2.75 + 0.5 * rng()) * (age < 0.1 ? 0.75 : 1);
    const fold = lerp(0.75, 0.3, age) * (0.8 + 0.4 * rng());
    const twist = (rng() - 0.5) * 0.5;
    const color = shade(mixed(green, 0x93893f, 0.45 * age * rng() + (age > 0.9 ? 0.4 * rng() : 0)), 0.86 + 0.28 * rng());
    const spot = (u: number, v: number): LeafPoint => {
      const [sideways, ahead] = [(u - HUB[0]) * 2 * reach, (v - HUB[1]) * 2 * reach];
      const droop = 0.085 * Math.max(0, ahead) ** 2 + fold * Math.abs(sideways);
      const at = hub.clone().addScaledVector(along, ahead).addScaledVector(across, sideways).addScaledVector(face, twist * sideways - 0.5 * droop).addScaledVector(UP, -0.5 * droop);
      const deep = Math.min(1, at.distanceTo(top) / (4.6 * size));
      return { at, u, v, light: (0.42 + 0.62 * deep) * (0.86 + 0.14 * out.y) };
    };
    const normal = out.clone().addScaledVector(face, 0.9).addScaledVector(UP, 0.35).normalize();
    const [us, vs] = high ? [[0.02, 0.5, 0.98], [0.02, 0.4, 0.72, 0.98]] : [[0.02, 0.5, 0.98], [0.02, 0.98]];
    leaves.push(sheet(vs.map((v) => us.map((u) => spot(u, v))), 'fan', normal, color));
    // 葉柄：一條窄的，借扇葉貼圖中間不透明的地方。
    const slim = across.clone().multiplyScalar(0.075);
    const strap = (point: Vector3, v: number): LeafPoint[] => [{ at: point.clone().sub(slim), u: 0.49, v, light: 0.75 }, { at: point.clone().add(slim), u: 0.51, v, light: 0.95 }];
    leaves.push(sheet([strap(root, 0.45), strap(hub, 0.5)], 'fan', normal, mixed(color, 0xa09a5c, 0.5)));
  }
  // 枯葉裙：一層一層貼著樹幹往下掛。
  const hanging = Math.round(plan.skirt * (high ? 9 : 4));
  for (let leaf = 0; leaf < hanging; leaf += 1) {
    const t = leaf / Math.max(1, hanging - 1);
    const around = spin + leaf * 2.39996;
    const out = new Vector3(Math.cos(around), 0, Math.sin(around));
    const across = new Vector3(-out.z, 0, out.x);
    const from = top.clone().addScaledVector(UP, 0.2 - t * plan.skirt * 0.85).addScaledVector(out, 0.35);
    const [long, wide] = [3.4 + 1.4 * rng(), 1.15 + 0.5 * rng()];
    const flare = lerp(1.7, 0.75, t) * (0.7 + 0.6 * rng());
    const corner = (side: number, down: number): LeafPoint => ({
      at: from.clone().addScaledVector(across, side * wide).addScaledVector(UP, -down * long).addScaledVector(out, flare * Math.sin(1.9 * down)),
      u: 0.5 + side * 0.48,
      v: 0.98 - 0.96 * down,
      light: 0.62 + 0.4 * down,
    });
    const rows = (high ? [0, 0.5, 1] : [0, 1]).map((down) => [corner(-1, down), corner(1, down)]);
    leaves.push(sheet(rows, 'dead', out.clone().addScaledVector(UP, 0.25).normalize(), shade(mixed(0x9a7f55, 0x74593a, rng()), 0.85 + 0.3 * rng())));
  }
  return trunk;
}

/**
 * 停車場旁邊那些棕櫚的樹幹：一棵一個實例。跟車鏡頭退到哪一棵後面，就只淡掉那一棵（occluders.ts），跟路燈與樹一樣。
 * @param places palm 回傳的矩陣（關卡的英尺）
 * @param originZ owner 的原點在關卡的哪一條線上
 */
export function fadingTrunks(owner: Group, places: readonly Matrix4[], originZ: number, detail: VehicleDetail): void {
  const mesh = new InstancedMesh(palmTrunk(detail), createWoodMaterial(), places.length);
  mesh.name = `${owner.name}:trunks`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const toOwner = new Matrix4().makeScale(ftToM(1), ftToM(1), ftToM(1)).multiply(new Matrix4().makeTranslation(0, -CURB_HEIGHT_FT, -originZ));
  const occluders = places.map((place, index): Occluder => {
    const local = toOwner.clone().multiply(place);
    mesh.setMatrixAt(index, local);
    // 歪的樹幹用一節一節直的方塊疊起來。
    const joint = (t: number): Vector3 => new Vector3(0, t, 0).applyMatrix4(local);
    const boxes = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => occluderBox(joint(t), { x: ftToM(1.7), y: joint(t + 0.1).y - joint(t - 0.1).y, z: ftToM(1.7) }));
    return { boxes, parts: [{ mesh, index }], passable: true };
  });
  registerOccluders(owner.add(mesh), occluders);
}

/** 一叢草：兩、三片交叉的薄片。 */
export function grassTuft([x, y, z]: Point, height: number, color: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const cards = detail === 'high' ? 3 : 2;
  const turn = rng() * Math.PI;
  return Array.from({ length: cards }, (_, card) => {
    const angle = turn + (card / cards) * Math.PI;
    const across = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(height * 0.62);
    const lean = new Vector3(rng() - 0.65, 0, rng() - 0.5).multiplyScalar(height * 0.35);
    const foot = new Vector3(x, y - 0.12 * height, z);
    const row = (v: number, light: number): LeafPoint[] => {
      const middle = foot.clone().addScaledVector(UP, v * height * 1.12).addScaledVector(lean, v * v);
      return [{ at: middle.clone().sub(across), u: 0.02, v, light }, { at: middle.clone().add(across), u: 0.98, v, light }];
    };
    return sheet([row(0.02, 0.5), row(0.98, 1.1)], 'grass', new Vector3(lean.x, height, lean.z).normalize(), shade(color, 0.85 + 0.3 * rng()));
  });
}

/** 冰花的顏色：綠的、偏黃的，秋天有的地方發紅；鄰近的幾片差不多。 */
export const iceColor = (a: number, b: number): number => mixed(mixed(0xc0da7e, 0xd8d288, noise(a, b, 304)), 0xd4946f, 0.75 * noise(a * 0.64, b * 0.71, 305) ** 2.2);

/** 貼著地的一片冰花：順著地面的法線，稍微歪一點，一片疊著一片才像地毯。 */
export function groundMat([x, y, z]: Point, normal: Vector3, size: number, color: number, rng: Rng): BufferGeometry {
  const face = normal.clone().add(new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.36)).normalize();
  const side = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(face).normalize().multiplyScalar(size / 2);
  const ahead = face.clone().cross(side);
  const middle = new Vector3(x, y, z).addScaledVector(normal, 0.1 * size);
  const spot = (u: number, v: number): LeafPoint => ({ at: middle.clone().addScaledVector(side, u * 2 - 1).addScaledVector(ahead, v * 2 - 1), u: 0.02 + 0.96 * u, v: 0.02 + 0.96 * v, light: 0.8 + 0.4 * rng() });
  return sheet([[spot(0, 0), spot(1, 0)], [spot(0, 1), spot(1, 1)]], 'mat', normal, shade(color, 0.85 + 0.3 * rng()));
}
