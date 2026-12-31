// 5-2 兩岸的櫻花（src/sites/riverside.ts）：街邊一排、對岸一排，每一棵都長得不一樣。座標是關卡的英尺，換成公尺才放進場景。
// 花是全關最貴的東西：整排的花枝是同一個實例化的網格，樹幹與枝條各併成一個；手機的版本花枝少、葉片大。
// 街邊那一排伸到車道上面的一半自成一組（canopy）：它是車開得到底下的「屋頂」，從正上方看、或鏡頭升到它裡面時整個看穿。
import { BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Vector3, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { SPRAYS, createBlossomSpray, createPetalMaterial, facePasses } from './blossoms';
import { createCherryGround } from './cherryGround';
import { growCherry, type Bloom, type Limb } from './cherryGrowth';
import { createBarkMaterial, limbGeometry } from './cherryWood';
import { createLeafOcclusionMaterial } from './foliage';
import { occluderBox, registerOccluders } from './occluders';
import { FOOTBRIDGE } from './riverWalls';
import type { BuildingOptions } from './storefrontKit';

/** 街邊那一排的樹幹（x、南北位置）；車碰得到的八棵在 obstacleOutlines.ts。對岸那一排錯開半格，往西邊的河面斜。 */
const NEAR_X = 10.8;
const FAR_X = 61.5;
const PITCH = 25.5;
const TREES = 14;
const SOUTH_TO_NORTH = Array.from({ length: TREES }, (_, index) => 171.5 - PITCH * index);
/** 車開得到的這一段（南北）；更遠的樹都是遠看的。 */
const PLAYED = { south: 125, north: -92 };
/** 車道上面的花最低到這裡：跟車的遠鏡頭（13 ft 高）在它底下，還留一點餘裕（英尺）。 */
const CANOPY_FT = 15;

/** 一棵樹的精細程度：花枝用哪一種、每一根枝幾面、枝與花留幾分之一。 */
interface Finish {
  readonly sides: readonly [trunk: number, limb: number, branch: number];
  /** 枝條每幾點放一圈。 */
  readonly stride: number;
  /** 開花的枝，每幾根留一根。 */
  readonly branches: number;
  /** 花枝留下的比例，與放大的倍率。 */
  readonly blooms: number;
  readonly size: number;
}
interface RowFinish {
  readonly spray: keyof typeof SPRAYS;
  readonly played: Finish;
  readonly beyond: Finish;
}
const FAR_LOW: Finish = { sides: [6, 4, 3], stride: 4, branches: 5, blooms: 0.1, size: 1.4 };
const FAR_HIGH: Finish = { sides: [9, 5, 3], stride: 2, branches: 2, blooms: 0.6, size: 1 };
const FINISH = {
  near: {
    low: { spray: 'far', played: { sides: [8, 4, 3], stride: 2, branches: 3, blooms: 0.42, size: 1.05 }, beyond: FAR_LOW },
    high: { spray: 'near', played: { sides: [16, 7, 4], stride: 1, branches: 1, blooms: 1, size: 1 }, beyond: { ...FAR_HIGH, blooms: 0.5, size: 1.3 } },
  },
  far: {
    low: { spray: 'far', played: FAR_LOW, beyond: FAR_LOW },
    high: { spray: 'far', played: FAR_HIGH, beyond: FAR_HIGH },
  },
} as const satisfies Readonly<Record<string, Readonly<Record<VehicleDetail, RowFinish>>>>;

/** 種好的一棵：枝與花已經照精細程度挑過；place 是樹自己的座標 → 關卡的英尺。 */
interface Planted {
  readonly limbs: readonly Limb[];
  readonly blooms: readonly Bloom[];
  readonly place: Matrix4;
  readonly finish: Finish;
}

/** 朱紅色的橋上要走得過去：這個範圍裡的枝與花修掉。 */
const BRIDGE = { middle: (FOOTBRIDGE.north + FOOTBRIDGE.south) / 2, half: 8.5, west: 12, east: 59, topFt: 11.5 } as const;
const onBridge = ({ x, y, z }: Vector3): boolean => Math.abs(z - BRIDGE.middle) < BRIDGE.half && x > BRIDGE.west && x < BRIDGE.east && y < BRIDGE.topFt;

/** 一排樹：side = 1 往東斜（街邊），−1 往西斜（對岸：同樣的長法轉半圈）。擋在橋頭的那棵挪開，橋旁邊的把最低的枝伸往另一頭。 */
function plant(x: number, side: 1 | -1, shift: number, seed: number, { played, beyond }: RowFinish): Planted[] {
  return SOUTH_TO_NORTH.map((row, index) => {
    const fromBridge = row + shift - BRIDGE.middle;
    const z = BRIDGE.middle + (fromBridge < 0 ? Math.min(-12, fromBridge) : Math.max(12, fromBridge));
    const away = (fromBridge < 0 ? -side : side) as 1 | -1;
    const place = new Matrix4().makeRotationY(side === 1 ? 0 : Math.PI).setPosition(x, CURB_HEIGHT_FT, z);
    const clear = (point: Vector3): boolean => !onBridge(point.clone().applyMatrix4(place));
    const finish = z < PLAYED.south && z > PLAYED.north ? played : beyond;
    const { limbs, blooms } = growCherry(seed + index * 7919, Math.abs(fromBridge) < 25 ? away : index % 2 === 0 ? 1 : -1);
    let branch = 0;
    return {
      limbs: limbs.filter(({ order, points }) => order < 2 || (branch++ % finish.branches === 0 && points.every(clear))),
      blooms: blooms.filter(({ at, tip }, bloom) => (tip || (bloom * 0.618) % 1 < finish.blooms) && clear(at)),
      place,
      finish,
    };
  });
}

function finishMesh<M extends Mesh>(mesh: M, name: string): M {
  mesh.name = `cherryTrees:${name}`;
  [mesh.castShadow, mesh.receiveShadow, mesh.renderOrder] = [true, true, DRAW_ORDER.trees];
  return mesh;
}

/** 一排樹的樹幹與枝條，併成一個網格。 */
function woodOf(row: readonly Planted[], kept: (limb: Limb) => boolean, material: MeshStandardMaterial, name: string): Mesh {
  const rng = createRng(0x3d17);
  const scale = ftToM(1);
  const pieces = row.flatMap(({ limbs, place, finish: { sides, stride } }): BufferGeometry[] =>
    limbs.filter(kept).map((limb) => limbGeometry(limb, sides[limb.order], limb.order === 0 ? 1 : stride, rng).applyMatrix4(place)),
  );
  const mesh = finishMesh(new Mesh(mergeGeometries(pieces).scale(scale, scale, scale), material), name);
  // 夾在花中間的枝條，環境光遮蔽會算成全黑；它自己不吃遮蔽。
  mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(material);
  return mesh;
}

/** 花枝轉到枝條的方向，繞著枝條隨意轉一個角度。 */
function sprayMatrix({ at, along, size }: Bloom, scale: number, roll: number): Matrix4 {
  const across = new Vector3(0, 1, 0).cross(along).normalize();
  const up = along.clone().cross(across);
  const [a, b] = [Math.cos(roll), Math.sin(roll)];
  const [first, second] = [up.clone().multiplyScalar(a).addScaledVector(across, b), across.clone().multiplyScalar(a).addScaledVector(up, -b)];
  return new Matrix4().makeBasis(along, first, second).scale(new Vector3(1, 1, 1).multiplyScalar(size * scale)).setPosition(at);
}

/** 花枝的深淺：樹冠裡面的暗一點、粉一點，枝梢最白；一段與一段也不同。 */
function sprayColor(out: number, rng: Rng): Color {
  const [tone, pink] = [0.88 + 0.12 * out + 0.07 * (rng() - 0.5), 0.04 * (1 - out) + 0.04 * rng()];
  return new Color(tone, tone * (1 - pink), tone * (1 - 0.8 * pink));
}

/** 一段花枝擺在哪裡（公尺）、什麼顏色。 */
interface Placed {
  readonly matrix: Matrix4;
  readonly color: Color;
}

/** 一排樹的花枝。由南往北、每一棵由低往高：鏡頭多半朝北看，近的先畫，後面被擋住的就不必算。 */
function spraysOf(row: readonly Planted[], kept: (bloom: Bloom) => boolean): Placed[] {
  const rng = createRng(0xb10e);
  const scale = ftToM(1);
  const toMetres = new Matrix4().makeScale(scale, scale, scale);
  return row.flatMap(({ blooms, place, finish: { size } }) =>
    blooms
      .filter(kept)
      .sort((a, b) => a.at.y - b.at.y)
      .map((bloom) => ({ matrix: sprayMatrix(bloom, size, rng() * 6.28).premultiply(place).premultiply(toMetres), color: sprayColor(bloom.out, rng) })),
  );
}

/** 花枝畫成同一個幾何的實例。 */
function instancedPetals(sprays: readonly Placed[], spray: BufferGeometry, detail: VehicleDetail, name: string): InstancedMesh {
  const mesh = new InstancedMesh(spray, createPetalMaterial(detail), sprays.length);
  sprays.forEach(({ matrix, color }, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, color);
  });
  facePasses(mesh);
  return finishMesh(mesh, name);
}

/** 花枝併成一個網格：整個看穿的時候要換成替身（occlusionFade.ts），實例化的換不了，地上的花影會不見。 */
function mergedPetals(sprays: readonly Placed[], spray: BufferGeometry, detail: VehicleDetail, name: string): Mesh {
  const pieces = sprays.map(({ matrix, color }) => {
    const piece = spray.clone().applyMatrix4(matrix);
    const [colors, boughs, size, forward] = [piece.getAttribute('color'), piece.getAttribute('bough'), matrix.getMaxScaleOnAxis(), new Vector3()];
    for (let index = 0; index < colors.count; index += 1) {
      colors.setXYZ(index, colors.getX(index) * color.r, colors.getY(index) * color.g, colors.getZ(index) * color.b);
      forward.fromBufferAttribute(boughs, index).transformDirection(matrix);
      boughs.setXYZW(index, forward.x, forward.y, forward.z, boughs.getW(index) * size);
    }
    return piece;
  });
  const mesh = new Mesh(mergeGeometries(pieces), createPetalMaterial(detail));
  facePasses(mesh);
  return finishMesh(mesh, name);
}

/** 河那一邊垂下來的花枝：車頭朝西的時候跟車鏡頭在河上的花裡面，擋在中間的一段一段各自看穿。 */
function fadeLowSprays(group: Group, blossoms: InstancedMesh, spray: keyof typeof SPRAYS): void {
  const matrix = new Matrix4();
  const [center, along] = [new Vector3(), new Vector3()];
  const occluders = Array.from({ length: blossoms.count }, (_, index) => {
    blossoms.getMatrixAt(index, matrix);
    center.setFromMatrixPosition(matrix);
    const size = matrix.getMaxScaleOnAxis();
    along.setFromMatrixColumn(matrix, 0);
    const { half, loose } = SPRAYS[spray];
    const box = occluderBox(center, { x: size * (half + 1) * 2, y: size * loose[2] * 1.5, z: size * loose[2] * 1.5 }, Math.atan2(-along.z, along.x));
    return { bottomFt: center.y / ftToM(1) - 2, z: center.z / ftToM(1), occluder: { boxes: [box], parts: [{ mesh: blossoms, index }], passable: true, sheer: true } };
  });
  registerOccluders(group, occluders.filter(({ bottomFt, z }) => bottomFt < CANOPY_FT && z < PLAYED.south && z > PLAYED.north).map(({ occluder }) => occluder));
}

export function createCherryTrees(options: BuildingOptions): Group {
  const { detail } = options;
  const group = new Group();
  group.name = 'cherryTrees';
  const [nearFinish, farFinish] = [FINISH.near[detail], FINISH.far[detail]];
  const near = plant(NEAR_X, 1, 0, 0x5a01, nearFinish);
  const far = plant(FAR_X, -1, PITCH / 2, 0x5b77, farFinish);
  const bark = createBarkMaterial(detail);
  const overStreet = ({ overStreet: over }: { readonly overStreet: boolean }): boolean => over;
  const [nearSpray, farSpray] = [nearFinish, farFinish].map(({ spray }) => createBlossomSpray(createRng(0xf10e), SPRAYS[spray])) as [BufferGeometry, BufferGeometry];
  const canopy = [woodOf(near, overStreet, createBarkMaterial(detail), 'canopyWood'), mergedPetals(spraysOf(near, overStreet), nearSpray, detail, 'canopy')];
  const blossoms = instancedPetals(spraysOf(near, (bloom) => !bloom.overStreet), nearSpray, detail, 'blossoms');
  group.add(
    ...canopy,
    woodOf(near, (limb) => !limb.overStreet, bark, 'wood'),
    blossoms,
    woodOf(far, () => true, bark, 'farWood'),
    instancedPetals(spraysOf(far, () => true), farSpray, detail, 'farBlossoms'),
    createCherryGround([...near, ...far].map(({ place: { elements } }) => ({ x: elements[12], z: elements[14] })), options),
  );
  const [west, east, low, high] = [-10, 14, CANOPY_FT, 32].map(ftToM) as [number, number, number, number];
  const overLane = occluderBox({ x: (west + east) / 2, y: (low + high) / 2, z: 0 }, { x: east - west, y: high - low, z: ftToM(380) });
  registerOccluders(group, [{ boxes: [overLane], parts: [], meshes: canopy, passable: true, roof: true }]);
  fadeLowSprays(group, blossoms, nearFinish.spray);
  return group;
}
