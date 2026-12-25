// 水平對臥四門房車的後視鏡：四角很圓、像一塊墊子的殼（共用的後視鏡方得多）。
import { Group, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import type { PlayerCar } from '../playerCars';
import { shadowMesh } from './assemble';
import { Buckets, type Bucket, type Point } from './bucket';
import { COARSE_GRAIN, FINE_GRAIN, Skin } from './panels';
import { blob, pathOf, slab, sweep } from './parts';
import { acrossWay, softMax, wallChart, type Field } from './surface';

/** 鏡殼的半寬（x、y、z）、中心的高度與前後。 */
const HALF: Point = [0.08, 0.064, 0.064];
const MIDDLE = { yM: 0.982, zM: -0.5 } as const;
/** 支臂底邊的兩頭：從門框的三角塊正正地往外長（斜的會戳進車裡），另一頭藏在鏡殼裡。 */
const ARM: readonly Point[] = [
  [0.742, 0.932, -0.535],
  [0.802, 0.951, -0.535],
];
/** 四角、前緣、後緣的圓角（softMax 的寬）。 */
const ROUND_M = { corner: 0.08, front: 0.075, back: 0.016 } as const;
/** 鏡面離殼的邊多遠、四角的半徑。 */
const PANE = { insetM: 0.0135, radiusM: 0.034 } as const;
/** 正對著鏡面看。 */
const MIRROR_BACK = wallChart(acrossWay(1), 0.05);

/** 右邊的黑色支臂（左邊鏡射），靠車門的那一頭比較寬。 */
export function buildMirrorArm(trim: Bucket, fine: boolean): void {
  const steps = fine ? 2 : 0;
  const ends = [slab(0.1, 0.055, 0.014, steps), slab(0.07, 0.042, 0.014, steps)];
  sweep(trim, pathOf(ARM, [0, 1, 0]), (i) => ends[i]!);
}

/** 兩邊各一個群組：前面凸的殼、朝後的鏡面。 */
export function createBoxersedanMirrors(car: PlayerCar, shell: Material, fine: boolean): Group[] {
  const [hx, hy, hz] = HALF;
  const middleXM = car.widthM / 2 - hx;
  const field: Field = (x, y, z) => {
    const out = (x - middleXM) / hx;
    const sides = softMax(Math.abs(x - middleXM) - hx, Math.abs(y) - hy, ROUND_M.corner);
    const front = -z - hz + 0.01 * out + 0.02 * out * out;
    return softMax(softMax(sides, front, ROUND_M.front), z - hz, ROUND_M.back);
  };
  const back = new Skin((_x, _y, z) => z - hz, fine ? FINE_GRAIN : COARSE_GRAIN);
  const { insetM, radiusM } = PANE;
  const pane = back.rect(
    MIRROR_BACK,
    [middleXM - hx + insetM, middleXM + hx - insetM],
    [-hy + insetM, hy - insetM],
    radiusM,
  );
  const glass = new MeshStandardMaterial({
    color: VISUAL.mirrorGlassColor,
    roughness: VISUAL.minGlossRoughness,
    metalness: 1,
  });
  return [-1, 1].map((side) => {
    const body = new Buckets<'shell' | 'glass'>();
    const placement = new Matrix4()
      .makeScale(side, 1, 1)
      .multiply(new Matrix4().makeTranslation(-middleXM, 0, 0));
    body.moved(placement, () => {
      blob(body.of('shell'), field, [middleXM, 0, 0], HALF, fine ? 10 : 4);
      back.fill(body.of('glass'), MIRROR_BACK, pane, [], 0, -0.0008);
    });
    const parts = body.build();
    const mirror = new Group();
    mirror.name = 'doorMirror';
    mirror.position.set(side * middleXM, MIDDLE.yM, MIDDLE.zM);
    const frame = shadowMesh(parts.get('shell')!, shell);
    frame.name = 'doorMirror:frame';
    const face = new Mesh(parts.get('glass')!, glass);
    face.name = 'doorMirror:glass';
    mirror.add(frame, face);
    return mirror;
  });
}
