// 三門掀背車自己的做法：貼著車身下緣的飾板、圓背的飾條、蛋形的後視鏡。
import { Group, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import { shadowMesh } from './assemble';
import { Buckets, type Bucket } from './bucket';
import type { Loop, Skin } from './panels';
import {
  cast,
  settle,
  softMax,
  type Chart,
  type Field,
  type Ray,
  type SurfacePoint,
} from './surface';

/** 一片自己站著的飾板：邊緣磨圓、往裡折 foldM；上緣靠著車身的板子，縫由那塊板子留。 */
export function apron(skin: Skin, bucket: Bucket, chart: Chart, outline: Loop, foldM: number): void {
  const { bevelM } = skin.grain;
  const soft = bevelM * (1 - Math.SQRT1_2);
  skin.fill(bucket, chart, outline, [], bevelM, 0);
  skin.border(bucket, outline, [
    ...(skin.fine ? ([[bevelM, 0, 0], [soft, soft, 45]] as const) : []),
    [0, bevelM, 90],
    [0, foldM, 90],
  ]);
}

/** 貼在車身上的圓背飾條：中間最凸，邊上 10 mm 寬的圓弧落到車身。 */
export function bead(skin: Skin, bucket: Bucket, chart: Chart, outline: Loop, proudM: number): void {
  if (!skin.fine) {
    skin.plate(bucket, chart, outline, proudM);
    return;
  }
  skin.fill(bucket, chart, outline, [], 0.01, -proudM);
  skin.border(bucket, outline, [
    [0.01, -proudM, 0],
    [0.005, -0.87 * proudM, 24],
    [0.0015, -0.54 * proudM, 55],
    [0, -0.1 * proudM, 85],
    [0, 0.002, 90],
  ]);
}

/** 後視鏡殼：高度的中心、外端的 x、鏡面的 z；靠車窗那一側的 x、圓頭往前伸多遠、半高。 */
interface PodShape {
  readonly outerXM: number;
  readonly innerXM: number;
  readonly yM: number;
  readonly zM: number;
  readonly noseM: number;
  readonly halfHeightM: number;
}

/** 鏡殼的射線繞著前後軸轉一圈；每一條再從殼的後緣往前倒幾次，倒到正前方為止（1）。彎的是前面的圓頭，圈數集中在那裡。 */
const POD_FINE = {
  turns: 36,
  rows: [0.04, 0.35, 0.6, 0.72, 0.79, 0.84, 0.88, 0.915, 0.945, 0.975, 1],
} as const;
const POD_COARSE = { turns: 12, rows: [0.1, 0.72, 0.87, 1] } as const;
/** 鏡面佔殼後面的幾成，外面那一圈是鏡框。 */
const PANE_SHARE = 0.87;

/** 兩邊的後視鏡，各自一個群組：後面是平的鏡面，前面往靠車窗的前端收成圓頭，到車身（car）的表面為止。 */
export function createPodMirrors(
  { outerXM, innerXM, yM, zM, noseM, halfHeightM }: PodShape,
  car: Field,
  shell: Material,
  fine: boolean,
): Group[] {
  // 高度與前後從鏡面的中心算起，x 是車身的。
  const field: Field = (x, y, z) => {
    const out = Math.max(x - innerXM, 0) / (outerXM - innerXM);
    const back = (out ** 3 + Math.abs(y / halfHeightM) ** 3) ** (1 / 3);
    const pod = ((back ** 3 + Math.max(-z / noseM, 0) ** 3) ** (1 / 3) - 1) * halfHeightM;
    const inner = softMax(innerXM + 0.45 * y - x, -0.004 - car(x, y + yM, z + zM), 0.01);
    return softMax(softMax(pod, inner, 0.07), z, 0.014);
  };
  const middleXM = (innerXM + outerXM) / 2;
  const { turns, rows } = fine ? POD_FINE : POD_COARSE;
  const ray: Ray = new Float64Array(6);
  /** 從前後軸上的 (middleXM, 0, z) 往外打，碰到殼為止；tilt 0 是正後方、π 是正前方。 */
  const hit = (z: number, turn: number, tilt: number): SurfacePoint => {
    const flat = Math.sin(tilt);
    ray.set([middleXM, 0, z, flat * Math.cos(turn), flat * Math.sin(turn), Math.cos(tilt)]);
    const reach = cast(field, ray, halfHeightM);
    return settle(field, middleXM + reach * ray[3]!, reach * ray[4]!, z + reach * ray[5]!);
  };
  const hubZM = -0.35 * noseM;
  const rays = Array.from({ length: turns + 1 }, (_, i) => {
    const turn = (2 * Math.PI * i) / turns;
    // 殼的後緣在哪個角度：網格剛好有一圈落在上面，邊才不會鋸齒。
    const edge = hit(-0.004, turn, Math.PI / 2);
    const rim = Math.atan2(Math.hypot(edge.x - middleXM, edge.y), edge.z - hubZM);
    return {
      pane: [0, PANE_SHARE].map((share) => hit(hubZM, turn, rim * share)),
      shell: [
        ...[PANE_SHARE, 0.96, 1].map((share) => rim * share),
        ...rows.map((share) => rim + (Math.PI - rim) * share),
      ].map((tilt) => hit(hubZM, turn, tilt)),
    };
  });
  const glass = new MeshStandardMaterial({
    color: VISUAL.mirrorGlassColor,
    roughness: VISUAL.minGlossRoughness,
    metalness: 1,
  });
  return [-1, 1].map((side) => {
    const body = new Buckets<'shell' | 'pane'>();
    const placement = new Matrix4()
      .makeScale(side, 1, 1)
      .multiply(new Matrix4().makeTranslation(-middleXM, 0, 0));
    body.moved(placement, () => {
      for (const part of ['shell', 'pane'] as const) {
        const bucket = body.of(part);
        const grid = rays.map((each) =>
          each[part].map((p) => bucket.vertex(p.x, p.y, p.z, p.nx, p.ny, p.nz)),
        );
        for (let i = 0; i < turns; i += 1) {
          const [here, next] = [grid[i]!, grid[i + 1]!];
          for (let k = 0; k + 1 < here.length; k += 1) {
            bucket.quad(here[k]!, here[k + 1]!, next[k + 1]!, next[k]!);
          }
        }
      }
    });
    const parts = body.build();
    const mirror = new Group();
    mirror.name = 'doorMirror';
    mirror.position.set(side * middleXM, yM, zM);
    const frame = shadowMesh(parts.get('shell')!, shell);
    frame.name = 'doorMirror:frame';
    const face = new Mesh(parts.get('pane')!, glass);
    face.name = 'doorMirror:glass';
    mirror.add(frame, face);
    return mirror;
  });
}
