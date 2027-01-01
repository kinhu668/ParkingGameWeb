// 停車場裡與街邊的樹：一關種一種（基地資料的 treeKind），長出幾個不同的樣子，再各自轉向、縮放、染色。
// 一個樣子 = 一個木頭的網格＋一個葉子的網格（實例化）；樹冠的寬、樹高與位置照佈局。輸出是公尺。
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { headingToRotationY } from '../core/heading';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { createLeafMaterial, createLeafOcclusionMaterial, finishLeaves, leanCrownShadow } from './foliage';
import type { PropPlacement } from './lotLayout';
import { occluderBox, registerOccluders } from './occluders';
import { growTree, type TreeKind, type TreeSize } from './treeGrowth';
import { KIND_COLORS, SPRIGS, crownGeometry, type CrownFinish } from './treeLeaves';
import { createTreeBark, woodGeometry, type WoodFinish } from './treeWood';

const TREE_SEED = 0x7ee5;

/** 種下去沒幾年的樹：樹幹直徑 6 吋。比 GROWN_HEIGHT_M 高的是長了很多年的大樹，樹幹粗得多。 */
const YOUNG_TRUNK_FT = 0.26;
const GROWN_TRUNK_FT = 0.7;
const GROWN_HEIGHT_M = ftToM(32);
/** 樹冠底離地多高（樹高的比例）：人行道上的樹下面修掉，15 ft 高的樹底下還有 7 ft。 */
const CROWN_BASE = { young: 0.29, limbed: 0.5, grown: 0.34 } as const;

/** 幾個樣子、木頭與葉子多細。大樹的葉子要多一些，近看才不會一片一片的。 */
interface Finish {
  readonly shapes: number;
  readonly wood: WoodFinish;
  readonly young: CrownFinish;
  readonly grown: CrownFinish;
}
const TREE_FINISH: Readonly<Record<VehicleDetail, Finish>> = {
  high: { shapes: 3, wood: { sides: [12, 7, 5, 3], stride: 1 }, young: { cards: 1750, cardSize: 0.21 }, grown: { cards: 5200, cardSize: 0.14 } },
  low: { shapes: 2, wood: { sides: [6, 3, 3, 0], stride: 3 }, young: { cards: 260, cardSize: 0.46 }, grown: { cards: 620, cardSize: 0.33 } },
};

const isGrown = (tree: PropPlacement): boolean => tree.sizeY > GROWN_HEIGHT_M;

/** 每一棵長成哪個樣子：挑同樣子的離它最遠的那一個。高畫質相鄰的兩棵不會一樣；低畫質只有兩個樣子，偶爾會，靠轉向、大小與顏色分開。 */
export function shapesOf(trees: readonly { readonly x: number; readonly z: number }[], shapes: number): number[] {
  const picked: number[] = [];
  trees.forEach(({ x, z }) => {
    const nearest = Array.from({ length: shapes }, (_, shape) =>
      Math.min(1e6, ...picked.flatMap((other, index) => (other === shape ? [Math.hypot((trees[index]?.x ?? 0) - x, (trees[index]?.z ?? 0) - z)] : []))),
    );
    picked.push(nearest.indexOf(Math.max(...nearest)));
  });
  return picked;
}

/** 這一關的樹的標準尺寸（英尺）：形狀照它長，每一棵再縮放。最寬的那一棵，樹幹剛好是設定的粗細。只要有人行道上的樹，整條街都一樣修到那麼高。 */
function commonSize(trees: readonly PropPlacement[]): TreeSize {
  const mean = (of: (tree: PropPlacement) => number): number => trees.reduce((sum, tree) => sum + of(tree), 0) / trees.length / ftToM(1);
  const radius = mean(({ sizeX }) => sizeX / 2);
  const grown = trees.some(isGrown);
  const widest = Math.max(...trees.map(({ sizeX }) => sizeX / 2)) / ftToM(1);
  return {
    radius,
    height: mean(({ sizeY }) => sizeY),
    base: trees.some(({ limbed }) => limbed === true) ? CROWN_BASE.limbed : grown ? CROWN_BASE.grown : CROWN_BASE.young,
    girth: ((grown ? GROWN_TRUNK_FT : YOUNG_TRUNK_FT) * radius) / widest,
  };
}

function planted<M extends Material>(name: string, geometry: BufferGeometry, material: M, matrices: readonly Matrix4[], colors: readonly Color[]): InstancedMesh<BufferGeometry, M> {
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, colors[index] ?? new Color());
  });
  mesh.name = name;
  [mesh.castShadow, mesh.receiveShadow, mesh.renderOrder] = [true, true, DRAW_ORDER.trees];
  return mesh;
}

/** 種樹：網格加進 group，並登記「擋到跟車鏡頭就淡掉」。 */
export function addLotTrees(group: Group, trees: readonly PropPlacement[], kind: TreeKind, detail: VehicleDetail): void {
  if (trees.length === 0) {
    return;
  }
  const { shapes, wood, young, grown } = TREE_FINISH[detail];
  const size = commonSize(trees);
  const [bark, leaves] = [createTreeBark(kind, detail), createLeafMaterial(SPRIGS[kind], detail === 'low')];
  const scale = ftToM(1);
  const picked = shapesOf(trees, shapes);
  const rng = createRng(TREE_SEED);
  // 小枝伸到外框的邊上，看起來比葉團寬：縮一點，招牌與車位才不會比以前更擋。
  const looks = trees.map(({ x, z, sizeX, sizeY, headingRad }) => ({
    matrix: new Matrix4().compose(
      new Vector3(x, 0, z),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), headingToRotationY(headingRad)),
      new Vector3((sizeX / 2 / size.radius) * (0.87 + 0.08 * rng()), sizeY / size.height, (sizeX / 2 / size.radius) * (0.87 + 0.08 * rng())).divideScalar(scale),
    ),
    leaf: new Color(KIND_COLORS[kind][Math.floor(rng() * KIND_COLORS[kind].length)]).multiplyScalar(0.88 + 0.22 * rng()),
    wood: new Color(0xffffff).multiplyScalar(0.84 + 0.16 * rng()),
  }));
  for (let shape = 0; shape < shapes; shape += 1) {
    const own = trees.flatMap((tree, index) => (picked[index] === shape ? [{ tree, look: looks[index] }] : []));
    if (own.length === 0) {
      continue;
    }
    const tree = growTree(TREE_SEED + shape * 7919, kind, size);
    const matrices = own.map(({ look }) => look?.matrix ?? new Matrix4());
    const trunks = planted('treeTrunks', woodGeometry(tree.boughs, wood).scale(scale, scale, scale), bark, matrices, own.map(({ look }) => look?.wood ?? new Color()));
    // 夾在葉子中間的枝條，環境光遮蔽會算成全黑；它自己不吃遮蔽。
    trunks.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(bark);
    const crown = crownGeometry(TREE_SEED + shape, kind, tree, trees.some(isGrown) ? grown : young).scale(scale, scale, scale);
    const foliage = planted('foliage', crown, leaves, matrices, own.map(({ look }) => look?.leaf ?? new Color()));
    finishLeaves(foliage);
    if (detail === 'low') {
      leanCrownShadow(foliage);
    }
    group.add(trunks, foliage);
    registerOccluders(group, own.map(({ tree: placement }, index) => ({
      boxes: fadeBoxes(placement),
      parts: [{ mesh: trunks, index }, { mesh: foliage, index }],
      // 樹：鏡頭穿過樹冠時只淡，不為它讓位。
      passable: true,
    })));
  }
}

/** 擋到跟車鏡頭時整棵一起淡：樹幹一塊、樹冠一塊（樹冠是橢球，方塊取小一點，角落的空氣不算）。 */
function fadeBoxes(tree: PropPlacement): Matrix4[] {
  const trunk = ftToM(isGrown(tree) ? 2.86 : 1.1);
  return [
    occluderBox({ x: tree.x, y: tree.sizeY * 0.25, z: tree.z }, { x: trunk, y: tree.sizeY * 0.5, z: trunk }),
    occluderBox({ x: tree.x, y: tree.sizeY * 0.64, z: tree.z }, { x: tree.sizeX * 0.8, y: tree.sizeY * 0.6, z: tree.sizeX * 0.8 }),
  ];
}
