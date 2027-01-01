// 跟車鏡頭的遮擋半透明：「在鏡頭與車之間／不在中間」的判定、淡入淡出、只淡擋住的那一個實例。不開 WebGL。
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { isChaseView } from '../src/core/cameraView';
import { forward, headingFromDirection } from '../src/core/heading';
import { ftToM } from '../src/core/units';
import { levelById } from '../src/level/levelCatalog';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import { occluderBox, occludersOf, registerOccluders } from '../src/props/occluders';
import { createParkedCars } from '../src/props/parkedCars';
import { createSiteLayout, createSiteProps } from '../src/props/siteLayout';
import { SKIP_AMBIENT_OCCLUSION } from '../src/render/ambientOcclusionFlag';
import { clearFraction, collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera } from '../src/render/gameCamera';
import {
  blocksView,
  createOcclusionFade,
  nearSightLine,
  nextOpacity,
  pointInBox,
  segmentHitsBox,
  sightBox,
  sightTargets,
} from '../src/render/occlusionFade';
import { LOT_PROPS_CONFIG, OCCLUSION_FADE_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { GROCERY } from '../src/sites/grocery';
import type { VehiclePose } from '../src/vehicle/bicycleModel';
import { CAR_MODEL_IDS } from '../src/vehicle/carModels';
import { blockedBetween, buildLevelWorld, fadingMeshes, roofMeshes, solidMeshes } from './levelWorld';

const FRAME_SECONDS = 1 / 60;
/** 車在原點、車頭朝北（−Z）；鏡頭在車後方（+Z）。 */
const POSE: VehiclePose = { x: 0, z: 0, headingRad: 0, steerRad: 0 };
const CAMERA = { x: 0, y: ftToM(5.5), z: ftToM(18.5) };

/** 一根立在 (x, z) 的燈桿（與真的路燈同樣粗細與高度）。 */
function pole(x: number, z: number): ReturnType<typeof sightBox> {
  return sightBox(
    occluderBox(
      { x, y: LOT_PROPS_CONFIG.lampHeightM / 2, z },
      { x: 2 * LOT_PROPS_CONFIG.lampPoleRadiusM, y: LOT_PROPS_CONFIG.lampHeightM, z: 2 * LOT_PROPS_CONFIG.lampPoleRadiusM },
    ),
  );
}

describe('線段與方塊', () => {
  const box = sightBox(occluderBox({ x: 0, y: 1, z: 5 }, { x: 2, y: 2, z: 2 }));

  test('穿過方塊 → 碰到；從旁邊、上面過去 → 沒碰到', () => {
    expect(segmentHitsBox({ x: 0, y: 1, z: 10 }, { x: 0, y: 1, z: 0 }, box)).toBe(true);
    expect(segmentHitsBox({ x: 1.5, y: 1, z: 10 }, { x: 1.5, y: 1, z: 0 }, box)).toBe(false);
    expect(segmentHitsBox({ x: 0, y: 2.5, z: 10 }, { x: 0, y: 2.5, z: 0 }, box)).toBe(false);
  });

  test('只看線段本身：方塊在終點之後、起點之前都不算', () => {
    expect(segmentHitsBox({ x: 0, y: 1, z: 10 }, { x: 0, y: 1, z: 7 }, box)).toBe(false);
    expect(segmentHitsBox({ x: 0, y: 1, z: 3 }, { x: 0, y: 1, z: 0 }, box)).toBe(false);
  });

  test('餘裕：差一點擦過去的，加上餘裕就算碰到', () => {
    const from = { x: 1.2, y: 1, z: 10 };
    const to = { x: 1.2, y: 1, z: 0 };
    expect(segmentHitsBox(from, to, box)).toBe(false);
    expect(segmentHitsBox(from, to, box, 0.3)).toBe(true);
  });

  test('轉過的方塊用它自己的方向測', () => {
    const turned = sightBox(occluderBox({ x: 0, y: 1, z: 5 }, { x: 6, y: 2, z: 0.2 }, Math.PI / 2));
    // 轉 90° 之後長邊沿 Z：從 x = 1 的地方平行 Z 過去碰不到，從 x = 0 穿過去碰得到。
    expect(segmentHitsBox({ x: 1, y: 1, z: 10 }, { x: 1, y: 1, z: 0 }, turned)).toBe(false);
    expect(segmentHitsBox({ x: -3, y: 1, z: 5 }, { x: 3, y: 1, z: 5 }, turned)).toBe(true);
  });

  test('點在不在方塊裡', () => {
    expect(pointInBox({ x: 0, y: 1, z: 5 }, box)).toBe(true);
    expect(pointInBox({ x: 1.2, y: 1, z: 5 }, box)).toBe(false);
    expect(pointInBox({ x: 1.2, y: 1, z: 5 }, box, 0.3)).toBe(true);
  });
});

describe('擋不擋住鏡頭看車', () => {
  const targets = sightTargets(POSE);

  test('看向車身的點都在車身裡、高過輪胎', () => {
    expect(targets).toHaveLength(9);
    for (const target of targets) {
      expect(Math.abs(target.x)).toBeLessThan(ftToM(3));
      expect(Math.abs(target.z)).toBeLessThan(ftToM(7.5));
      expect(target.y).toBeGreaterThan(ftToM(2));
    }
  });

  test('在中間：鏡頭與車之間的燈桿（正中、偏左、偏右、貼近車尾）都算擋住', () => {
    expect(blocksView(CAMERA, targets, pole(0, ftToM(14)))).toBe(true);
    expect(blocksView(CAMERA, targets, pole(ftToM(0.6), ftToM(15)))).toBe(true);
    expect(blocksView(CAMERA, targets, pole(ftToM(-1.5), ftToM(9)))).toBe(true);
    expect(blocksView(CAMERA, targets, pole(ftToM(2), ftToM(8.5)))).toBe(true);
  });

  test('不在中間：車的另一頭、車的兩側遠處、鏡頭後面的燈桿都不算', () => {
    // 車頭前方（比車遠）。
    expect(blocksView(CAMERA, targets, pole(0, ftToM(-20)))).toBe(false);
    // 兩側。
    expect(blocksView(CAMERA, targets, pole(ftToM(12), ftToM(10)))).toBe(false);
    expect(blocksView(CAMERA, targets, pole(ftToM(-12), 0))).toBe(false);
    // 鏡頭後面。
    expect(blocksView(CAMERA, targets, pole(0, ftToM(26)))).toBe(false);
  });

  test('矮的東西擋不到：視線從它上面過去', () => {
    const curb = sightBox(occluderBox({ x: 0, y: ftToM(0.3), z: ftToM(12) }, { x: ftToM(40), y: ftToM(0.6), z: ftToM(4) }));
    expect(blocksView(CAMERA, targets, curb)).toBe(false);
  });

  test('鏡頭貼著或在東西裡面也算（近平面會把它切開）', () => {
    const car = sightBox(occluderBox({ x: ftToM(4), y: ftToM(2.3), z: CAMERA.z }, { x: ftToM(6), y: ftToM(4.6), z: ftToM(15) }));
    // 鏡頭在車頂上方不到 1 ft、車側 1 ft。
    expect(blocksView(CAMERA, targets, car)).toBe(true);
    const farther = sightBox(occluderBox({ x: ftToM(9), y: ftToM(2.3), z: CAMERA.z }, { x: ftToM(6), y: ftToM(4.6), z: ftToM(15) }));
    expect(blocksView(CAMERA, targets, farther)).toBe(false);
  });

  test('粗篩不會漏：擋住的一定通過粗篩；離視線很遠的被篩掉', () => {
    const blockers = [pole(0, ftToM(14)), pole(ftToM(0.6), ftToM(15)), pole(ftToM(-1.5), ftToM(9)), pole(ftToM(2), ftToM(8.5))];
    for (const box of blockers) {
      expect(nearSightLine(CAMERA, POSE, box)).toBe(true);
    }
    // 鏡頭旁邊貼著的東西也要通過。
    const beside = sightBox(occluderBox({ x: ftToM(4), y: ftToM(2.3), z: CAMERA.z }, { x: ftToM(6), y: ftToM(4.6), z: ftToM(15) }));
    expect(nearSightLine(CAMERA, POSE, beside)).toBe(true);
    // 60 ft 外的建築（半徑不大）篩掉。
    const building = sightBox(occluderBox({ x: ftToM(80), y: ftToM(10), z: 0 }, { x: ftToM(20), y: ftToM(20), z: ftToM(20) }));
    expect(nearSightLine(CAMERA, POSE, building)).toBe(false);
  });

  test('只有兩個跟車鏡頭做遮擋半透明', () => {
    expect(isChaseView('chase_near')).toBe(true);
    expect(isChaseView('chase_far')).toBe(true);
    expect(isChaseView('hood')).toBe(false);
    expect(isChaseView('cockpit')).toBe(false);
    expect(isChaseView('top')).toBe(false);
  });
});

describe('淡入淡出', () => {
  test('擋住：fadeSeconds 內淡到設定的不透明度，不會更低；不擋：同樣的時間淡回 1', () => {
    let opacity = 1;
    const frames = Math.ceil(OCCLUSION_FADE_CONFIG.fadeSeconds / FRAME_SECONDS);
    opacity = nextOpacity(opacity, true, FRAME_SECONDS);
    expect(opacity).toBeLessThan(1);
    expect(opacity).toBeGreaterThan(OCCLUSION_FADE_CONFIG.opacity);
    for (let frame = 0; frame < frames; frame += 1) {
      opacity = nextOpacity(opacity, true, FRAME_SECONDS);
    }
    expect(opacity).toBe(OCCLUSION_FADE_CONFIG.opacity);
    for (let frame = 0; frame <= frames; frame += 1) {
      opacity = nextOpacity(opacity, false, FRAME_SECONDS);
    }
    expect(opacity).toBe(1);
  });

  test('設定在計畫的範圍內：不透明度 0.25–0.4、淡入淡出 0.15–0.25 秒', () => {
    expect(OCCLUSION_FADE_CONFIG.opacity).toBeGreaterThanOrEqual(0.25);
    expect(OCCLUSION_FADE_CONFIG.opacity).toBeLessThanOrEqual(0.4);
    expect(OCCLUSION_FADE_CONFIG.fadeSeconds).toBeGreaterThanOrEqual(0.15);
    expect(OCCLUSION_FADE_CONFIG.fadeSeconds).toBeLessThanOrEqual(0.25);
  });
});

/** 三根燈桿的 InstancedMesh：第 0 根在鏡頭與車之間，另外兩根在旁邊。 */
function poleScene(): { root: Group; mesh: InstancedMesh; hidden: boolean[] } {
  const size = { x: 0.2, y: 6, z: 0.2 };
  const positions = [
    { x: 0, z: ftToM(14) },
    { x: ftToM(15), z: ftToM(14) },
    { x: ftToM(-15), z: ftToM(-10) },
  ];
  const mesh = new InstancedMesh(
    new BoxGeometry(size.x, size.y, size.z),
    new MeshStandardMaterial({ color: 0x808080 }),
    positions.length,
  );
  mesh.name = 'poles';
  mesh.castShadow = true;
  positions.forEach((position, index) => {
    mesh.setMatrixAt(index, new Matrix4().makeTranslation(position.x, size.y / 2, position.z));
  });
  const root = new Group();
  root.add(mesh);
  const hidden = positions.map(() => false);
  registerOccluders(
    root,
    positions.map((position, index) => ({
      boxes: [occluderBox({ x: position.x, y: size.y / 2, z: position.z }, size)],
      parts: [{ mesh, index }],
      setHidden: (value: boolean) => {
        hidden[index] = value;
      },
    })),
  );
  return { root, mesh, hidden };
}

function instanceScale(mesh: InstancedMesh, index: number): number {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixScale(matrix).length();
}

/** 正在畫的替身（載入時先做好、還藏著的不算）。 */
function standIns(mesh: Mesh): Mesh[] {
  return mesh.children.filter((child): child is Mesh => child instanceof Mesh && child.visible);
}

/** 不是實例的網格（牌面、屋頂）現在畫成什麼樣子：淡著時是替身的材質，否則是它自己的。 */
function drawnMaterial(mesh: Mesh): MeshStandardMaterial {
  const [standIn] = standIns(mesh);
  // 兩個不會同時畫，也不會都不畫。
  expect((mesh.material as MeshStandardMaterial).visible).toBe(standIn === undefined);
  return (standIn ?? mesh).material as MeshStandardMaterial;
}

describe('只淡擋住的那一個實例', () => {
  test('擋住的那一根換成半透明的替身，其他兩根原封不動；不擋了再換回來', () => {
    const { root, mesh, hidden } = poleScene();
    const fade = createOcclusionFade(root);
    expect(fade.count).toBe(3);
    const before = Array.from(mesh.instanceMatrix.array);

    fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    expect(fade.fadedCount()).toBe(1);
    // 第 0 根的實例縮成零（不畫），原地是一個半透明、照樣投影的替身。
    expect(instanceScale(mesh, 0)).toBe(0);
    expect(instanceScale(mesh, 1)).toBeGreaterThan(1);
    expect(instanceScale(mesh, 2)).toBeGreaterThan(1);
    expect(hidden).toEqual([true, false, false]);
    const [standIn] = standIns(mesh);
    expect(standIns(mesh)).toHaveLength(1);
    expect(standIn?.visible).toBe(true);
    expect(standIn?.castShadow).toBe(true);
    // 實例矩陣存的是單精度。
    expect(standIn?.matrix.elements[14]).toBeCloseTo(ftToM(14), 5);
    const material = standIn?.material as MeshStandardMaterial;
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBeLessThan(1);
    // 共用的材質沒有被改：整排不會一起淡。
    expect((mesh.material as MeshStandardMaterial).transparent).toBe(false);
    expect((mesh.material as MeshStandardMaterial).opacity).toBe(1);

    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    }
    expect(material.opacity).toBe(OCCLUSION_FADE_CONFIG.opacity);

    // 車開走了（鏡頭與車都平移到旁邊）：淡回來，實例的矩陣與原本一模一樣。
    const away: VehiclePose = { ...POSE, x: ftToM(-40) };
    const awayCamera = { ...CAMERA, x: ftToM(-40) };
    fade.update(awayCamera, away, true, FRAME_SECONDS);
    expect(material.opacity).toBeGreaterThan(OCCLUSION_FADE_CONFIG.opacity);
    expect(fade.fadedCount()).toBe(1);
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(awayCamera, away, true, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(0);
    expect(Array.from(mesh.instanceMatrix.array)).toEqual(before);
    expect(standIn?.visible).toBe(false);
    expect(hidden).toEqual([false, false, false]);
  });

  test('疊好幾層的花枝（sheer）：擋到時整個看穿、只留影子；從正上方看照樣畫出來', () => {
    const { root, mesh } = poleScene();
    for (const occluder of occludersOf(root)) {
      Object.assign(occluder, { passable: true, sheer: true });
    }
    const fade = createOcclusionFade(root);
    fade.update(CAMERA, POSE, false, FRAME_SECONDS, true);
    expect(fade.fadedCount()).toBe(0);
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    }
    const [standIn] = standIns(mesh);
    expect(standIn?.material).toMatchObject({ opacity: 0, colorWrite: false, depthWrite: false });
    expect(standIn?.castShadow).toBe(true);
  });

  test('不是跟車鏡頭（active = false）：不淡；已經淡掉的會淡回來', () => {
    const { root, mesh } = poleScene();
    const fade = createOcclusionFade(root);
    fade.update(CAMERA, POSE, false, FRAME_SECONDS);
    expect(fade.fadedCount()).toBe(0);
    expect(standIns(mesh)).toHaveLength(0);
    fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    expect(fade.fadedCount()).toBe(1);
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(CAMERA, POSE, false, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(0);
    expect(instanceScale(mesh, 0)).toBeGreaterThan(1);
  });
});

describe('半透明的那一版著色器在載入時就編譯', () => {
  test('每種網格都先有一個藏著的替身；開的時候才做的替身，著色器的設定和先做好的一樣', () => {
    const { root, mesh } = poleScene();
    const hooked = mesh.material as MeshStandardMaterial;
    hooked.customProgramCacheKey = () => 'poles';
    const fade = createOcclusionFade(root);
    expect(standIns(mesh)).toHaveLength(0);
    const early = mesh.children as Mesh[];
    expect(early).toHaveLength(1);
    // 第 2 根沒有先做：擋住時才做。
    const pose: VehiclePose = { ...POSE, x: ftToM(-15), z: ftToM(-24) };
    fade.update({ ...CAMERA, x: ftToM(-15), z: ftToM(-24) + CAMERA.z }, pose, true, FRAME_SECONDS);
    const [late] = standIns(mesh);
    expect(late).toBeDefined();
    expect(late).not.toBe(early[0]);
    for (const standIn of mesh.children as Mesh[]) {
      const material = standIn.material as MeshStandardMaterial;
      expect([material.transparent, material.customProgramCacheKey(), material.onBeforeCompile]).toEqual([true, 'poles', hooked.onBeforeCompile]);
    }
  });
});

describe('不是跟車鏡頭的畫面（倒車輔助層的四個小畫面）：drawUnfaded', () => {
  /** 一根燈桿加一片它專用材質的牌面（像招牌柱、回收架的 CART RETURN）。 */
  function signPoleScene(): {
    root: Group;
    mesh: InstancedMesh;
    sign: Mesh<BoxGeometry, MeshStandardMaterial>;
    hidden: boolean[];
  } {
    const { root, mesh, hidden } = poleScene();
    const sign = new Mesh(new BoxGeometry(1, 1, 0.01), new MeshStandardMaterial());
    root.add(sign);
    registerOccluders(root, [
      {
        boxes: [occluderBox({ x: 0, y: 1.2, z: ftToM(10) }, { x: 1.2, y: 2.4, z: 0.4 })],
        parts: [],
        meshes: [sign],
      },
    ]);
    return { root, mesh, sign, hidden };
  }

  test('淡掉的擺設在 draw 期間是不透明的原樣，draw 之後恢復成淡出的樣子，淡入淡出的進度不變', () => {
    const { root, mesh, sign, hidden } = signPoleScene();
    const fade = createOcclusionFade(root);
    const before = Array.from(mesh.instanceMatrix.array);
    for (let frame = 0; frame < 5; frame += 1) {
      fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(2);
    const [standIn] = standIns(mesh);
    const standInMaterial = standIn?.material as MeshStandardMaterial;
    const fadedOpacity = standInMaterial.opacity;
    expect(fadedOpacity).toBeLessThan(1);
    expect(drawnMaterial(sign)).toMatchObject({ opacity: fadedOpacity, transparent: true });
    const fadedMatrices = Array.from(mesh.instanceMatrix.array);

    let draws = 0;
    fade.drawUnfaded(() => {
      draws += 1;
      // 實例回到原位、替身不畫、併在別處的小東西（車牌字）顯示、牌面不透明。
      expect(Array.from(mesh.instanceMatrix.array)).toEqual(before);
      expect(standIn?.visible).toBe(false);
      expect(hidden).toEqual([false, false, false]);
      expect(drawnMaterial(sign)).toBe(sign.material);
      // 共用的材質照舊沒被動過。
      expect((mesh.material as MeshStandardMaterial).opacity).toBe(1);
    });
    expect(draws).toBe(1);

    // 跟車鏡頭的主畫面下一幀看到的仍是淡出的樣子，進度一模一樣。
    expect(Array.from(mesh.instanceMatrix.array)).toEqual(fadedMatrices);
    expect(instanceScale(mesh, 0)).toBe(0);
    expect(standIn?.visible).toBe(true);
    expect(standInMaterial.opacity).toBe(fadedOpacity);
    expect(drawnMaterial(sign)).toMatchObject({ opacity: fadedOpacity, transparent: true });
    expect(hidden).toEqual([true, false, false]);
    expect(fade.fadedCount()).toBe(2);

    // 之後照常淡到底、照常淡回來。
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(CAMERA, POSE, true, FRAME_SECONDS);
      fade.drawUnfaded(() => undefined);
    }
    expect(standInMaterial.opacity).toBe(OCCLUSION_FADE_CONFIG.opacity);
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(CAMERA, POSE, false, FRAME_SECONDS);
      fade.drawUnfaded(() => undefined);
    }
    expect(fade.fadedCount()).toBe(0);
    expect(Array.from(mesh.instanceMatrix.array)).toEqual(before);
    expect(standIn?.visible).toBe(false);
    expect(drawnMaterial(sign)).toBe(sign.material);
    expect(sign.material).toMatchObject({ opacity: 1, transparent: false });
  });

  test('沒有東西淡掉：直接跑 draw，實例緩衝區不必重新上傳', () => {
    const { root, mesh } = poleScene();
    const fade = createOcclusionFade(root);
    fade.update(CAMERA, POSE, false, FRAME_SECONDS);
    const version = mesh.instanceMatrix.version;
    let draws = 0;
    fade.drawUnfaded(() => {
      draws += 1;
    });
    expect(draws).toBe(1);
    expect(mesh.instanceMatrix.version).toBe(version);
    expect(standIns(mesh)).toHaveLength(0);
  });

  test('draw 丟例外也會恢復成淡出的樣子', () => {
    const { root, mesh } = poleScene();
    const fade = createOcclusionFade(root);
    fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    expect(() => {
      fade.drawUnfaded(() => {
        throw new Error('畫壞了');
      });
    }).toThrow('畫壞了');
    expect(instanceScale(mesh, 0)).toBe(0);
    expect(standIns(mesh)[0]?.visible).toBe(true);
  });
});

describe('w1_l04：推車回收架', () => {
  const level = levelById('w1_l04');
  if (level === undefined) {
    throw new Error('找不到 w1_l04');
  }
  const corral = level.obstaclesFt.find((obstacle) => obstacle.type === 'cart_corral');
  if (corral === undefined) {
    throw new Error('w1_l04 沒有推車回收架');
  }

  test('回收架擋住跟車鏡頭時，兩面的 CART RETURN 牌子跟著一起淡，不擋了一起恢復', () => {
    const obstacles = createObstacleMeshes(level, 'low');
    const signs = obstacles.children.filter(
      (child): child is Mesh<BoxGeometry, MeshStandardMaterial> =>
        child instanceof Mesh && child.name === 'sign',
    );
    expect(signs).toHaveLength(2);
    const fade = createOcclusionFade(obstacles);

    // 車停在回收架北邊的目標車位裡，鏡頭在回收架西南方的走道上：視線斜穿過回收架，
    // 不碰到回收架南邊那一格的車（鏡頭在那台車的車頭外 3 ft 以上）。
    const x = ftToM(corral.centerXFt);
    const z = ftToM(corral.centerZFt);
    const pose: VehiclePose = {
      x: ftToM(level.spotFt.centerXFt),
      z: ftToM(level.spotFt.centerZFt),
      headingRad: Math.PI / 2,
      steerRad: 0,
    };
    const camera = { x: x - ftToM(11), y: ftToM(5.5), z: z + ftToM(6.5) };
    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(camera, pose, true, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(1);
    const corralMesh = obstacles.getObjectByName('obstacle:cart_corral');
    expect(corralMesh instanceof InstancedMesh && standIns(corralMesh).length).toBe(1);
    for (const sign of signs) {
      expect(drawnMaterial(sign)).toMatchObject({ opacity: OCCLUSION_FADE_CONFIG.opacity, transparent: true });
    }

    for (let frame = 0; frame < 30; frame += 1) {
      fade.update(camera, pose, false, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(0);
    for (const sign of signs) {
      expect(drawnMaterial(sign)).toBe(sign.material);
    }
  });
});

describe('背景車', () => {
  test('擋住的那一台整台淡（烤漆與併在一起的其餘部分），車牌上的字藏起來；旁邊那一台不動', () => {
    const size = { sizeX: ftToM(6), sizeY: 0, sizeZ: ftToM(15), model: 'sedan' as const };
    // 第 0 台橫在鏡頭與車之間，第 1 台在 30 ft 外。
    const cars = createParkedCars([
      { x: 0, z: ftToM(13), y: 0, headingRad: Math.PI / 2, variant: 0.1, ...size },
      { x: ftToM(30), z: 0, y: 0, headingRad: 0, variant: 0.6, ...size },
    ]);
    const root = new Group();
    root.add(cars);
    const plateText = cars.getObjectByName('parkedCars:plateText');
    if (!(plateText instanceof Mesh)) {
      throw new Error('找不到車牌的字');
    }
    const fade = createOcclusionFade(root);
    expect(fade.count).toBe(2);
    expect(Array.isArray(plateText.material)).toBe(false);

    fade.update(CAMERA, POSE, true, FRAME_SECONDS);
    expect(fade.fadedCount()).toBe(1);
    const instancedMeshes = cars.children.filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh,
    );
    expect(instancedMeshes.map((mesh) => mesh.name)).toEqual([
      'parkedCars:sedan:paint',
      'parkedCars:sedan:rest',
    ]);
    for (const mesh of instancedMeshes) {
      expect(standIns(mesh)).toHaveLength(1);
      expect(instanceScale(mesh, 0)).toBe(0);
      expect(instanceScale(mesh, 1)).toBeGreaterThan(1);
      // 藏起來的那一台還算在整批的外框裡：後視鏡、倒車鏡頭畫它的本尊時，才不會被當成在鏡頭外面。
      expect(mesh.boundingSphere?.containsPoint(new Vector3(0, 0, ftToM(13)))).toBe(true);
    }
    // 烤漆的替身帶著這台車自己的車色。
    const paint = cars.getObjectByName('parkedCars:sedan:paint');
    const paintStandIn = paint instanceof InstancedMesh ? standIns(paint)[0] : undefined;
    const tint = (paintStandIn?.material as MeshStandardMaterial).color;
    expect(tint.r + tint.g + tint.b).toBeLessThan(3);
    // 車牌的字：只畫第 1 台的那一組。
    expect(Array.isArray(plateText.material)).toBe(true);
    expect(plateText.geometry.groups).toHaveLength(1);
    expect(plateText.geometry.groups[0]?.start).toBeGreaterThan(0);

    for (let frame = 0; frame < 40; frame += 1) {
      fade.update(CAMERA, POSE, false, FRAME_SECONDS);
    }
    expect(fade.fadedCount()).toBe(0);
    expect(Array.isArray(plateText.material)).toBe(false);
    expect(plateText.geometry.groups).toHaveLength(0);
  });
});

describe('超市前面的停車場：車後面有一根路燈時的近距離跟車鏡頭', () => {
  const layout = createSiteLayout(GROCERY, QUALITY_PRESETS.ultra.props);
  const siteProps = createSiteProps(layout, QUALITY_PRESETS.ultra.props, true);

  test('路燈、樹、背景車都登記了', () => {
    let count = 0;
    siteProps.traverse((object) => {
      count += occludersOf(object).length;
    });
    expect(count).toBeGreaterThanOrEqual(layout.lamps.length + layout.trees.length + layout.parkedCars.length);
  });

  test('車後方那一根路燈（正對車尾）被淡掉；其他路燈、樹都不淡', () => {
    // 車朝場地裡面，路燈在車後 13 ft：夾在鏡頭（車後 18 ft）與車之間。
    const [lamp] = layout.lamps;
    if (lamp === undefined) {
      throw new Error('沒有路燈');
    }
    const headingRad = headingFromDirection(-lamp.x, -lamp.z);
    const ahead = forward(headingRad);
    const pose: VehiclePose = { x: lamp.x + ahead.x * ftToM(13), z: lamp.z + ahead.z * ftToM(13), headingRad, steerRad: 0 };
    const camera = createGameCamera('chase_near', pose).camera;
    const fade = createOcclusionFade(siteProps);
    fade.update(camera.position, pose, true, FRAME_SECONDS);
    const fadedIn = (name: string): number => {
      const mesh = siteProps.getObjectByName(name);
      return mesh instanceof InstancedMesh ? standIns(mesh).length : 0;
    };
    expect(fadedIn('lampPosts')).toBe(1);
    expect(fadedIn('lampLenses')).toBe(1);
    expect(fadedIn('treeTrunks')).toBe(0);
    expect(fadedIn('foliage')).toBe(0);
    // 鏡頭旁邊停著的背景車：貼著鏡頭的那一台也淡，最多一台。
    const fadedCars = CAR_MODEL_IDS.reduce(
      (total, model) => total + fadedIn(`parkedCars:${model}:paint`),
      0,
    );
    expect(fadedCars).toBeLessThanOrEqual(1);
    expect(fade.fadedCount()).toBe(1 + fadedCars);
  });
});

describe('車開得到它底下的屋頂', () => {
  /** 車上面的屋頂（離地 3–4 m、10 × 10 m），與鏡頭和車之間的一塊招牌。 */
  function scene(): { root: Group; roof: Mesh<BoxGeometry, MeshStandardMaterial>; sign: Mesh<BoxGeometry, MeshStandardMaterial> } {
    const root = new Group();
    const add = (center: Vector3, size: Vector3, roof: boolean): Mesh<BoxGeometry, MeshStandardMaterial> => {
      const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), new MeshStandardMaterial());
      mesh.position.copy(center);
      mesh.castShadow = true;
      const group = new Group();
      group.add(mesh);
      root.add(group);
      registerOccluders(group, [{ boxes: [occluderBox(center, size)], parts: [], meshes: [mesh], passable: true, ...(roof ? { roof } : {}) }]);
      return mesh;
    };
    return {
      root,
      roof: add(new Vector3(0, 3.5, 0), new Vector3(10, 1, 10), true),
      sign: add(new Vector3(0, 1.5, 4), new Vector3(1, 1, 0.1), false),
    };
  }
  /** 在屋頂上面、車的後方。 */
  const ABOVE = { x: 0, y: 7, z: 11 };
  const settle = (fade: ReturnType<typeof createOcclusionFade>, camera: typeof ABOVE, active: boolean, fromAbove?: boolean): void => {
    for (let frame = 0; frame < 60; frame += 1) {
      fade.update(camera, POSE, active, FRAME_SECONDS, fromAbove);
    }
  };

  test('擋在鏡頭與車之間：整個看穿、不佔深度，影子留著；不擋了恢復原樣', () => {
    const { root, roof } = scene();
    const fade = createOcclusionFade(root);
    fade.update(ABOVE, POSE, true, FRAME_SECONDS);
    expect(drawnMaterial(roof).transparent).toBe(true);
    expect(drawnMaterial(roof).opacity).toBeLessThan(1);
    expect(drawnMaterial(roof).opacity).toBeGreaterThan(0);
    settle(fade, ABOVE, true);
    expect(drawnMaterial(roof)).toMatchObject({ opacity: 0, colorWrite: false, depthWrite: false });
    const [standIn] = standIns(roof);
    expect(standIn?.userData[SKIP_AMBIENT_OCCLUSION]).toBe(true);
    // 替身掛在屋頂底下：屋頂自己不能藏起來，否則影子也沒了。
    expect([roof.visible, standIn?.castShadow]).toEqual([true, true]);
    settle(fade, { x: 0, y: 1.5, z: 11 }, true);
    expect(drawnMaterial(roof)).toBe(roof.material);
    expect(roof.material).toMatchObject({ opacity: 1, transparent: false, colorWrite: true, depthWrite: true });
  });

  test('原本就半透明、不寫深度的（貼在車身上的字）淡過一次之後還是原樣，淡的時候也不寫深度', () => {
    const { root, sign } = scene();
    sign.material.transparent = true;
    sign.material.depthWrite = false;
    const fade = createOcclusionFade(root);
    settle(fade, CAMERA, true);
    expect(drawnMaterial(sign)).toMatchObject({ opacity: OCCLUSION_FADE_CONFIG.opacity, colorWrite: true, depthWrite: false });
    settle(fade, CAMERA, false);
    expect(drawnMaterial(sign)).toBe(sign.material);
    expect(sign.material).toMatchObject({ opacity: 1, transparent: true, depthWrite: false });
  });

  test('俯視：不管有沒有擋到車都看穿；只有屋頂，招牌不淡', () => {
    const { root, roof, sign } = scene();
    const fade = createOcclusionFade(root);
    settle(fade, { x: 40, y: 20, z: 0 }, false, true);
    expect(drawnMaterial(roof).opacity).toBe(0);
    expect(drawnMaterial(sign)).toBe(sign.material);
    // 換到別的鏡頭就回來。
    settle(fade, { x: 40, y: 20, z: 0 }, false);
    expect(drawnMaterial(roof)).toBe(roof.material);
  });

  test('開場的空拍（passable）：屋頂與燈桿照樣看穿，實心的車不淡', () => {
    const { root, roof, sign } = scene();
    const car = new Mesh(new BoxGeometry(1, 1, 0.1), new MeshStandardMaterial());
    car.position.set(0, 1.5, 4);
    root.add(car);
    registerOccluders(car, [{ boxes: [occluderBox(new Vector3(), new Vector3(1, 1, 0.1))], parts: [], meshes: [car] }]);
    const fade = createOcclusionFade(root);
    const fly = (camera: typeof ABOVE): void => fade.update(camera, POSE, 'passable', Infinity);
    fly(CAMERA);
    expect(drawnMaterial(sign).opacity).toBe(OCCLUSION_FADE_CONFIG.opacity);
    expect(drawnMaterial(car)).toBe(car.material);
    fly(ABOVE);
    expect(drawnMaterial(roof).opacity).toBe(0);
    fade.update(CAMERA, POSE, true, Infinity);
    expect(drawnMaterial(car).opacity).toBe(OCCLUSION_FADE_CONFIG.opacity);
  });

  test('只收屋頂的時候（?fx=off）：招牌擋住車也不淡，屋頂照樣看穿', () => {
    const { root, roof, sign } = scene();
    const both = createOcclusionFade(root);
    const onlyRoofs = createOcclusionFade(root, true);
    expect([both.count, onlyRoofs.count]).toEqual([2, 1]);
    settle(onlyRoofs, ABOVE, true);
    settle(onlyRoofs, CAMERA, true);
    expect(drawnMaterial(sign)).toBe(sign.material);
    settle(onlyRoofs, ABOVE, true);
    expect(drawnMaterial(roof).opacity).toBe(0);
  });

  test('倒車輔助層的小畫面看到的是有屋頂的樣子，畫完恢復成看穿', () => {
    const { root, roof } = scene();
    const fade = createOcclusionFade(root);
    settle(fade, ABOVE, true);
    let during: MeshStandardMaterial | undefined;
    fade.drawUnfaded(() => {
      during = drawnMaterial(roof);
    });
    expect(during).toBe(roof.material);
    expect(drawnMaterial(roof)).toMatchObject({ opacity: 0, colorWrite: false, depthWrite: false });
  });

  test('鳥瞰的小畫面一直看穿屋頂，擋住車的招牌照樣不透明；畫完恢復成主畫面的樣子', () => {
    const { root, roof, sign } = scene();
    const fade = createOcclusionFade(root);
    settle(fade, CAMERA, true);
    const [roofBefore, signBefore] = [drawnMaterial(roof), drawnMaterial(sign).opacity];
    expect([roofBefore, signBefore]).toEqual([roof.material, OCCLUSION_FADE_CONFIG.opacity]);
    let during: { roof: number; sign: unknown } | undefined;
    fade.drawUnfaded(() => {
      during = { roof: drawnMaterial(roof).opacity, sign: drawnMaterial(sign) };
    }, true);
    expect(during).toEqual({ roof: 0, sign: sign.material });
    expect([drawnMaterial(roof), drawnMaterial(sign).opacity]).toEqual([roofBefore, signBefore]);
  });

  test('遊戲裡的兩個屋頂（1-5 的車庫、1-6 的影廳）：車停在車位上時蓋在車上面，不擋跟車鏡頭', () => {
    for (const id of ['w1_l08', 'w1_l10']) {
      const level = levelById(id);
      if (level === undefined) {
        throw new Error(`找不到 ${id}`);
      }
      const { spot, startState } = level.layout;
      const world = buildLevelWorld(level, QUALITY_PRESETS.medium);
      const roofs = roofMeshes(world);
      expect(roofs.size, id).toBeGreaterThan(0);
      const fade = createOcclusionFade(world, true);
      expect(fade.count, id).toBe(1);
      settle(fade, { x: spot.x, y: 20, z: spot.z }, false, true);
      for (const roof of roofs) {
        expect(drawnMaterial(roof as Mesh).opacity, roof.name).toBe(0);
      }
      // 停在車位上，遠距離跟車：鏡頭可以待在屋頂的範圍裡。
      const pose = { ...startState, x: spot.x, z: spot.z, headingRad: spot.headingRad };
      const blockers = collectCameraBlockers(world);
      const above = { x: spot.x, y: 20, z: spot.z };
      expect(clearFraction({ x: pose.x, y: 1, z: pose.z }, above, blockers, 0.1), id).toBe(1);
    }
  });

  test('5-6 的停車塔：從正上方看，門廳上面的整支塔都看穿，鐵板上沒有別的東西擋著', () => {
    const level = levelById('w5_l06');
    if (level === undefined) {
      throw new Error('找不到 w5_l06');
    }
    const { spot } = level.layout;
    const world = buildLevelWorld(level, QUALITY_PRESETS.medium);
    const roofs = roofMeshes(world);
    const fade = createOcclusionFade(world, true);
    settle(fade, { x: spot.x, y: 40, z: spot.z }, false, true);
    expect([...roofs].map((roof) => [roof.name, drawnMaterial(roof as Mesh).opacity]).filter(([, opacity]) => opacity !== 0)).toEqual([]);
    const left = solidMeshes(world).filter((mesh) => !roofs.has(mesh));
    for (const [x, z] of [[0, 0], [2, 0.8], [2, -0.8], [-2, 0.8], [-2, -0.8]] as const) {
      const on = new Vector3(spot.x + x, 1, spot.z + z);
      expect(blockedBetween(on.clone().setY(40), on, solidMeshes(world))).toMatch(/^parkingTower/);
      expect(blockedBetween(on.clone().setY(40), on, left)).toBeUndefined();
    }
  });

  test('5-5 的樹籬與兩棵松樹：擋到車會淡掉，不會把鏡頭推開', () => {
    const level = levelById('w5_l05');
    if (level === undefined) {
      throw new Error('找不到 w5_l05');
    }
    const fading = [...fadingMeshes(buildLevelWorld(level, QUALITY_PRESETS.medium))].map(({ name }) => name);
    expect(fading.filter((name) => name === 'onsenStreetside:leaves')).toHaveLength(2);
  });
});
