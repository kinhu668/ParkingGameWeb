// 5-1 茶園後面的雜木林、杉木、竹林與農家的庭樹。一種樹一個 InstancedMesh；單位是英尺，實例的幾何換成公尺。
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { cardGeometry, createLeafCluster, createLeafMaterial, FINE_LEAVES, finishLeaves, type LeafCard } from './foliage';
import { landHeight } from './teaLand';

type Species = 'broad' | 'cedar' | 'bamboo';
interface Tree {
  readonly species: Species;
  readonly x: number;
  readonly z: number;
  readonly tall: number;
  readonly wide: number;
  readonly color: number;
}

/** 四月底的山邊：剛長出來的嫩葉、常綠樹的深綠、樟樹泛紅的新葉混在一起。 */
const BROAD = [0x7d9442, 0x6a8338, 0x4c6331, 0x3f5529, 0x5a7536, 0x798c45, 0x48602f, 0x71863f] as const;
const CEDAR = [0x43592f, 0x3b502c, 0x4e6434] as const;
const BAMBOO = [0x93a254, 0x8a9a4c, 0x9fa95c] as const;

/** 葉子貼圖（FINE_LEAVES）上一定不透明的一點：正中央那一片葉子。 */
const ON_LEAF = [0.492, 0.512] as const;

/** 杉木：一層一層往下垂的枝，越往上越窄；裡面塞一個深色的圓錐，枝葉之間才不會透出天空。單位：高 1、最寬的半徑 1。 */
function cedarCrown(rng: Rng, cards: number): BufferGeometry {
  const branches = Array.from({ length: cards }, (_, index): LeafCard => {
    const t = (index + 0.5) / cards;
    const y = 0.1 + 0.88 * t ** 0.86;
    const around = index * 2.39996 + rng();
    const reach = (1 - y) ** 0.8 * (0.74 + 0.34 * rng()) + 0.04;
    const out = new Vector3(Math.cos(around), 0, Math.sin(around));
    const [half, tall] = [0.62 * (1 - 0.82 * y), 0.12 * (1 - 0.5 * y)];
    const light = 0.58 + 0.5 * y + 0.22 * (rng() - 0.5);
    return {
      middle: out.clone().multiplyScalar(reach * 0.72).setY(y),
      across: new Vector3(-out.z, 0.02 * (rng() - 0.5), out.x).multiplyScalar(half),
      up: out.clone().multiplyScalar(-0.34 * (1 - 0.5 * y)).setY(tall),
      normal: out.clone().multiplyScalar(0.85).setY(0.5).normalize(),
      light: () => light,
      warm: 0.05 * rng(),
    };
  });
  const core = new ConeGeometry(0.48, 0.9, 6, 1, true).translate(0, 0.45, 0);
  const corners = core.getAttribute('position').count;
  core.setAttribute('uv', new BufferAttribute(new Float32Array(Array.from({ length: corners }, () => ON_LEAF).flat()), 2));
  core.setAttribute('color', new BufferAttribute(new Float32Array(3 * corners).fill(0.42), 3));
  return mergeGeometries([cardGeometry(branches), core]);
}

/** 樹種在哪裡：後面一整條林子、農家的庭樹、路邊的幾小叢；店的正後方種得矮，不擋富士山。 */
function plantTrees(detail: VehicleDetail): Tree[] {
  const rng = createRng(0x7ee1);
  const trees: Tree[] = [];
  const pick = (colors: readonly number[]): number => colors[Math.floor(rng() * colors.length)] ?? 0x6b8838;
  const add = (species: Species, x: number, z: number, size: number): void => {
    const grown = size * (0.82 + 0.36 * rng());
    trees.push(
      species === 'cedar'
        ? { species, x, z, tall: 31 * grown, wide: 8.6 * grown, color: pick(CEDAR) }
        : species === 'bamboo'
          ? { species, x, z, tall: 30 * grown, wide: 7 * grown, color: pick(BAMBOO) }
          : { species, x, z, tall: 23 * grown, wide: 11.5 * grown, color: pick(BROAD) },
    );
  };
  const [lean, thin] = [detail === 'low', detail === 'low' ? 2.1 : 1];
  /** 一條林子：從 x0 到 x1，離得多近、前後錯開多少。 */
  const belt = (x0: number, x1: number, z: number, deep: number, apart: number, species: (x: number) => Species): void => {
    for (let x = x0; x < x1; x += apart * thin * (0.7 + 0.6 * rng())) {
      const near = Math.abs(x - 10) < 190 ? 0.57 : 1;
      const kind = species(x);
      // 低畫質種得疏，闊葉樹跟竹子放大一點補回來；杉木不放大，不然樹梢會從店的招牌上面冒出來。
      add(kind, x, z - deep * rng(), near * (lean && kind !== 'cedar' ? 1.2 : 1));
    }
  };
  const mixed = (share: number) => (): Species => (rng() < share ? 'cedar' : 'broad');
  belt(-322, -262, -250, 40, 8, () => 'bamboo');
  belt(-262, -80, -256, 46, 11, mixed(0.3));
  belt(-80, 118, -298, 30, 14, mixed(0.16));
  belt(118, 330, -256, 46, 11, mixed(0.3));
  belt(-250, -40, 356, 40, 19, mixed(0.3));
  belt(60, 300, 352, 40, 19, mixed(0.24));
  for (const [x, z, count, species] of [[-282, -236, 4, 'broad'], [262, -238, 4, 'broad'], [-330, 200, 5, 'broad'], [352, 208, 5, 'broad'], [-376, -160, 5, 'bamboo']] as const) {
    for (let index = 0; index < count / (lean ? 1.6 : 1); index += 1) {
      add(rng() < 0.75 ? species : 'broad', x + 34 * (rng() - 0.5), z + 26 * (rng() - 0.5), 1);
    }
  }
  // 小神社四周的老杉。
  for (const [x, z] of [[319, 24], [346, 21], [321, 7], [344, 5], [331, -1], [357, 12], [309, 13], [340, -9]].slice(0, lean ? 5 : 8)) {
    add('cedar', x ?? 0, z ?? 0, 1.05);
  }
  // 庭樹：柿子、松、山茶，比林子裡的小；富士山兩邊的裙擺前面種得更矮。
  for (const [x, z, size] of [
    [-250, -192, 0.8], [-206, -152, 0.45], [-126, -152, 0.5], [-130, -214, 0.55], [-112, -146, 0.4], [-63, -214, 0.6], [-6, -210, 0.55], [4, -240, 0.6],
    [62, -222, 0.55], [92, -192, 0.5], [97, -148, 0.42], [147, -157, 0.5], [172, -216, 0.8], [222, -204, 0.8], [212, -174, 0.5],
    [-176, 214, 0.6], [-114, 250, 0.8], [16, 248, 0.75], [72, 216, 0.5], [118, 250, 0.8], [186, 218, 0.6],
  ] as const) {
    if (!lean || size > 0.6) {
      add('broad', x, z, size);
    }
  }
  return trees;
}

export function createTeaTrees(detail: VehicleDetail): InstancedMesh[] {
  const trees = plantTrees(detail);
  const high = detail === 'high';
  const rng = createRng(0x7ee2);
  const scale = ftToM(1);
  const leaves = createLeafMaterial(FINE_LEAVES);
  const cluster = (cards: number, few: number, cardSize: number): BufferGeometry =>
    createLeafCluster(rng, high ? { cards, cardSize, clumps: 9 } : { cards: few, cardSize: 1.25, clumps: 6 });
  const crowns: Record<Species, () => BufferGeometry> = {
    // 樹冠的中心在一半高的上面一點，底下露出樹幹。
    broad: () => cluster(62, 20, 0.8).scale(1, 0.44, 1).translate(0, 0.6, 0),
    cedar: () => cedarCrown(rng, high ? 46 : 17),
    // 竹子：細長的一叢，梢頭往一邊垂。
    bamboo: () => cluster(60, 18, 0.72).scale(1, 0.46, 1).translate(0, 0.5, 0).applyMatrix4(new Matrix4().makeShear(0, 0, 0.3, 0, 0, 0)),
  };
  const meshes = (Object.keys(crowns) as Species[]).map((species) => {
    const list = trees.filter((tree) => tree.species === species);
    const mesh = new InstancedMesh(crowns[species](), leaves, list.length);
    mesh.name = `teaFields:${species}`;
    list.forEach(({ x, z, tall, wide, color }, index) => {
      mesh.setMatrixAt(
        index,
        new Matrix4().compose(
          new Vector3(x, landHeight(x, z), z).multiplyScalar(scale),
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 2 * Math.PI * rng()),
          new Vector3(wide * scale, tall * scale, wide * (0.88 + 0.24 * rng()) * scale),
        ),
      );
      mesh.setColorAt(index, new Color(color).multiplyScalar(0.9 + 0.25 * rng()));
    });
    finishLeaves(mesh as InstancedMesh<BufferGeometry, MeshStandardMaterial>);
    return mesh;
  });
  const wood = trees.filter(({ species }) => species === 'broad');
  const trunk = new CylinderGeometry(0.55, 1, 0.62, high ? 6 : 4, 1, true).translate(0, 0.31, 0);
  const trunks = new InstancedMesh(trunk, new MeshStandardMaterial({ color: 0x5d5245, roughness: 0.95 }), wood.length);
  trunks.name = 'teaFields:trunks';
  wood.forEach(({ x, z, tall, wide }, index) => {
    const girth = 0.055 * wide * scale;
    trunks.setMatrixAt(index, new Matrix4().compose(new Vector3(x, landHeight(x, z), z).multiplyScalar(scale), new Quaternion(), new Vector3(girth, tall * scale, girth)));
  });
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  return [...meshes, trunks];
}
