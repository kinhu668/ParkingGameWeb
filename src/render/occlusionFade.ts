// 跟車鏡頭的遮擋半透明：擋在鏡頭與玩家車之間的擺設淡成半透明，不擋了再淡回來。
// 判定：從鏡頭到車身上幾個點各拉一條線段，線段穿過某樣擺設的佔地方塊（往外擴一點）就算擋住；
// 線段到車身為止，所以車後面（更遠處）的建築不會被淡掉。鏡頭貼在擺設旁邊或裡面時也算。
// 做法：把擋住的那一個藏起來（InstancedMesh 沒辦法只讓一個實例半透明：把那個實例縮成零），原地放一個
// 同幾何、半透明材質的替身；恢復時放回原本的、替身藏起來。原本的材質都不改，沒有東西被擋時場景與原本完全相同。
// 車開得到它底下的屋頂（Occluder.roof）整個看穿，不是留三成；俯視鏡頭一直看穿它，才看得到底下的車位。疊好幾層的花（sheer）也整個看穿。
// 淡出只屬於跟車鏡頭的主畫面：同一個場景還要給倒車輔助層的四個小畫面畫（後視鏡、鳥瞰、倒後鏡頭），
// 那些鏡頭沒有被擋，要用 drawUnfaded 暫時把擺設放回不透明再畫。
import {
  BufferGeometry,
  Color,
  EqualDepth,
  InstancedBufferAttribute,
  InstancedMesh,
  LessEqualDepth,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { forward, right } from '../core/heading';
import { occludersOf, type Occluder, type OccluderPart } from '../props/occluders';
import type { VehiclePose } from '../vehicle/bicycleModel';
import { carOf } from '../vehicle/playerCars';
import { SKIP_AMBIENT_OCCLUSION } from './ambientOcclusionFlag';
import { OCCLUSION_FADE_CONFIG as CONFIG } from './renderConfig';

/** 空間裡的一個點（公尺）。 */
export interface Point3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** 一塊佔地方塊，已經換算成方便測試的形式。 */
export interface SightBox {
  /** 世界座標 → 方塊本地（中心在原點、邊長 1）。 */
  readonly inverse: Matrix4;
  /** 方塊三個方向的邊長（公尺）：把「公尺的餘裕」換成本地座標用。 */
  readonly size: Point3;
  /** 方塊的中心（世界座標）與外接球半徑：先用球粗略篩掉離視線很遠的。 */
  readonly center: Point3;
  readonly radiusM: number;
}

/** 把「單位方塊 → 世界」的矩陣換成 SightBox。 */
export function sightBox(matrix: Matrix4): SightBox {
  const size = new Vector3().setFromMatrixScale(matrix);
  const center = new Vector3().setFromMatrixPosition(matrix);
  return {
    inverse: matrix.clone().invert(),
    size: { x: size.x, y: size.y, z: size.z },
    center: { x: center.x, y: center.y, z: center.z },
    radiusM: size.length() / 2,
  };
}

const localFrom = new Vector3();
const localTo = new Vector3();

/** 方塊往外擴 marginM 之後，在本地座標三個方向的半邊長。 */
function halfExtents(box: SightBox, marginM: number): readonly [number, number, number] {
  return [
    0.5 + marginM / box.size.x,
    0.5 + marginM / box.size.y,
    0.5 + marginM / box.size.z,
  ];
}

/** 點有沒有在方塊（往外擴 marginM）裡面。 */
export function pointInBox(point: Point3, box: SightBox, marginM = 0): boolean {
  localFrom.set(point.x, point.y, point.z).applyMatrix4(box.inverse);
  const [halfX, halfY, halfZ] = halfExtents(box, marginM);
  return (
    Math.abs(localFrom.x) <= halfX && Math.abs(localFrom.y) <= halfY && Math.abs(localFrom.z) <= halfZ
  );
}

/** 從 from 到 to 的線段有沒有碰到方塊（往外擴 marginM）。只看線段本身，不看兩端之外的延長線。 */
export function segmentHitsBox(from: Point3, to: Point3, box: SightBox, marginM = 0): boolean {
  localFrom.set(from.x, from.y, from.z).applyMatrix4(box.inverse);
  localTo.set(to.x, to.y, to.z).applyMatrix4(box.inverse);
  const half = halfExtents(box, marginM);
  const starts = [localFrom.x, localFrom.y, localFrom.z];
  const ends = [localTo.x, localTo.y, localTo.z];
  // 線段參數 t ∈ [0, 1]；三個方向各切出一段，交集不是空的就是碰到。
  let enter = 0;
  let leave = 1;
  for (let axis = 0; axis < 3; axis += 1) {
    const start = starts[axis] ?? 0;
    const delta = (ends[axis] ?? 0) - start;
    const limit = half[axis] ?? 0.5;
    if (Math.abs(delta) < 1e-12) {
      if (Math.abs(start) > limit) {
        return false;
      }
      continue;
    }
    const a = (-limit - start) / delta;
    const b = (limit - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) {
      return false;
    }
  }
  return true;
}

/** 視線看向車身上的哪些點：車身中段高度上的 3 × 3 個點（左中右 × 前中後，各往內縮一點）。 */
export function sightTargets(pose: VehiclePose): Point3[] {
  const ahead = forward(pose.headingRad);
  const side = right(pose.headingRad);
  const car = carOf(pose);
  const halfLengthM = (car.lengthM / 2) * CONFIG.targetInset;
  const halfWidthM = (car.widthM / 2) * CONFIG.targetInset;
  const y = car.heightM * CONFIG.targetHeightRatio;
  const targets: Point3[] = [];
  for (const along of [-1, 0, 1]) {
    for (const across of [-1, 0, 1]) {
      targets.push({
        x: pose.x + ahead.x * along * halfLengthM + side.x * across * halfWidthM,
        y,
        z: pose.z + ahead.z * along * halfLengthM + side.z * across * halfWidthM,
      });
    }
  }
  return targets;
}

/**
 * 這塊方塊有沒有擋住鏡頭看車：在鏡頭與車之間（任何一條視線穿過它），或鏡頭貼著它／在它裡面。
 * @param camera 鏡頭位置
 * @param targets sightTargets 算出來的點
 */
export function blocksView(camera: Point3, targets: readonly Point3[], box: SightBox): boolean {
  return (
    pointInBox(camera, box, CONFIG.cameraClearanceM) ||
    targets.some((target) => segmentHitsBox(camera, target, box, CONFIG.sightMarginM))
  );
}

/**
 * 粗篩：方塊的外接球有沒有碰到「鏡頭到車」這一段路附近。絕大多數的擺設離得很遠，在這裡就篩掉，
 * 不必一條一條視線去測。
 * @param reachM 鏡頭到車身中心的距離的一半，加上車身的半長與餘裕
 */
export function nearSightLine(camera: Point3, pose: VehiclePose, box: SightBox): boolean {
  const middleX = (camera.x + pose.x) / 2;
  const middleY = camera.y / 2;
  const middleZ = (camera.z + pose.z) / 2;
  const reachM =
    Math.hypot(camera.x - pose.x, camera.y, camera.z - pose.z) / 2 +
    carOf(pose).lengthM / 2 +
    CONFIG.cameraClearanceM;
  return (
    Math.hypot(box.center.x - middleX, box.center.y - middleY, box.center.z - middleZ) <=
    reachM + box.radiusM
  );
}

/**
 * 不透明度走一幀：擋住就往 faded 淡，沒擋就往 1 淡回去；速度固定（全程 fadeSeconds）。
 */
export function nextOpacity(opacity: number, blocked: boolean, dtSeconds: number, faded: number = CONFIG.opacity): number {
  const step = ((1 - faded) * Math.max(dtSeconds, 0)) / CONFIG.fadeSeconds;
  return blocked ? Math.max(faded, opacity - step) : Math.min(1, opacity + step);
}

export interface OcclusionFade {
  /** 登記了幾樣會被淡掉的東西。 */
  readonly count: number;
  /**
   * 每個畫面幀呼叫。
   * @param camera 鏡頭位置（世界座標）
   * @param pose 玩家車的算圖姿態
   * @param active 這個鏡頭要不要做遮擋半透明：'passable' 只淡屋頂、樹與燈桿，車這些實心的不淡；false 時已經淡掉的會淡回來
   * @param dtSeconds 距離上一幀多久
   * @param fromAbove 從正上方往下看：屋頂不管有沒有擋到車都看穿
   */
  update(camera: Point3, pose: VehiclePose, active: boolean | 'passable', dtSeconds: number, fromAbove?: boolean): void;
  /** 目前不是完全不透明的有幾樣（測試與除錯用）。 */
  fadedCount(): number;
  /**
   * 用「沒有淡出」的場景跑 draw：淡掉的擺設暫時放回不透明的原樣，draw 跑完（或丟例外）再恢復成淡出的樣子。
   * 淡入淡出的進度不受影響。給不是跟車鏡頭的畫面用（倒車輔助層的四個小畫面）。
   * 沒有東西要換時直接跑 draw，什麼都不動。
   * @param fromAbove 從正上方往下看（鳥瞰的小畫面）：屋頂看穿，其他照樣不透明
   */
  drawUnfaded(draw: () => void, fromAbove?: boolean): void;
  /**
   * 把某個實例擺到 matrix（被撞的車晃動用）。實例的矩陣一律經過這裡改：正淡著的實例是藏起來的，動的是它的替身；
   * 之後淡出、恢復、drawUnfaded 都以這個位置為準。
   * @param moving 這樣東西正在晃：晃的這段時間不因為擋住視線而淡掉（淡著的會淡回來），被撞的車看得清楚；
   *   放回原位時給 false，之後照常判定。鏡頭貼著它或在它裡面時照樣淡（近平面會把它切開）。
   */
  place(part: OccluderPart, matrix: Matrix4, moving: boolean): void;
  /**
   * 某個實例現在畫在哪裡（寫進 target 並回傳；唯讀，e2e 讀被撞的車畫出來的姿勢用）：
   * 正淡著的實例是藏起來的，畫的是替身，回傳替身的矩陣；否則是實例自己的矩陣。
   */
  placed(part: OccluderPart, target: Matrix4): Matrix4;
}

/** 一個替身：平常藏著，淡的時候畫它。 */
interface StandIn {
  /** 替的是哪個網格。 */
  readonly source: Mesh;
  /** 替的是哪一個實例；整個網格一起淡的（招牌的牌面、屋頂）沒有。 */
  readonly part: OccluderPart | undefined;
  readonly mesh: Mesh;
  readonly material: Material;
  /** 原本寫不寫深度：貼在車身上的字不寫。 */
  readonly depthWrite: boolean;
  /** 實例原本的矩陣（藏起來時實例被縮成零）。 */
  readonly original: Matrix4;
}

interface FadeGroup {
  readonly occluder: Occluder;
  readonly boxes: readonly SightBox[];
  opacity: number;
  /** 正在晃（剛被撞）：擋住視線也不淡。 */
  moving: boolean;
  /** 第一次被擋住時才建立；每種網格的第一組在載入時就建好（見 createOcclusionFade）。 */
  standIns: StandIn[] | undefined;
}

const HIDDEN_MATRIX = new Matrix4().makeScale(0, 0, 0);
const NO_TARGETS: readonly Point3[] = [];
/** 替身排在其他半透明的東西（光錐、雨絲、車窗）之後畫：後面的東西都畫好了才疊上去。 */
const STAND_IN_RENDER_ORDER = 10;

function samePart(a: OccluderPart, b: OccluderPart): boolean {
  return a.mesh === b.mesh && a.index === b.index;
}

function singleMaterial(material: Material | Material[]): Material | undefined {
  return Array.isArray(material) ? material[0] : material;
}

/** 替身用的幾何：頂點與索引都共用；每台一個值的屬性（車的髒汙）換成這一台的值，替身才讀得到自己的那一個。 */
function standInGeometry(part: OccluderPart): BufferGeometry {
  const source = part.mesh.geometry;
  const geometry = new BufferGeometry().setIndex(source.getIndex());
  geometry.groups = source.groups;
  geometry.boundingSphere = source.boundingSphere;
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const { itemSize } = attribute;
    geometry.setAttribute(
      name,
      attribute instanceof InstancedBufferAttribute
        ? new InstancedBufferAttribute(
            attribute.array.slice(part.index * itemSize, (part.index + 1) * itemSize),
            itemSize,
          )
        : attribute,
    );
  }
  return geometry;
}

function createStandIn(source: Mesh, part?: OccluderPart): StandIn | undefined {
  const own = singleMaterial(source.material);
  if (own === undefined) {
    return undefined;
  }
  const material = own.clone();
  // clone 不會帶著著色器掛鉤：庫材質（三面投影）與標線的替身要長得跟原本一樣，淡掉時紋路才不會突然消失。
  // 開關（#define）也不會：日本的停放車少了右駕的那一個，淡掉時方向盤會跳到左邊。
  material.onBeforeCompile = own.onBeforeCompile;
  material.customProgramCacheKey = own.customProgramCacheKey;
  if (own.defines !== undefined) {
    material.defines = { ...own.defines };
  }
  material.transparent = true;
  // 分兩遍畫的葉子（foliage.ts）：替身沒有先畫的那一遍，照平常的方式比深度、寫深度。
  if (material.depthFunc === EqualDepth) {
    material.depthFunc = LessEqualDepth;
    material.depthWrite = true;
  }
  // 實例的顏色乘進替身的材質裡。
  if (
    part !== undefined &&
    part.mesh.instanceColor !== null &&
    (material instanceof MeshStandardMaterial || material instanceof MeshBasicMaterial)
  ) {
    const tint = new Color();
    part.mesh.getColorAt(part.index, tint);
    material.color.multiply(tint);
  }
  const original = new Matrix4();
  part?.mesh.getMatrixAt(part.index, original);
  const mesh = new Mesh(part === undefined ? source.geometry : standInGeometry(part), material);
  mesh.name = `${source.name}:faded`;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(original);
  // 影子照舊：東西還在那裡，只是看得穿。
  mesh.castShadow = source.castShadow;
  // 影子的長度有上限的建築（shadowReach.ts）：替身用同一個深度材質，淡掉時影子不會突然變長。
  if (source.customDepthMaterial !== undefined) {
    mesh.customDepthMaterial = source.customDepthMaterial;
  }
  mesh.receiveShadow = source.receiveShadow;
  mesh.renderOrder = STAND_IN_RENDER_ORDER;
  mesh.visible = false;
  // 半透明的替身沒有實體表面，不參與環境光遮蔽。
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  source.add(mesh);
  mesh.updateMatrixWorld(true);
  return { source, part, mesh, material, depthWrite: material.depthWrite, original };
}

/** 一樣東西的全部替身。 */
function createStandIns({ parts, meshes = [] }: Occluder): StandIn[] {
  return [...parts.map((part) => createStandIn(part.mesh, part)), ...meshes.map((mesh) => createStandIn(mesh))].filter(
    (standIn): standIn is StandIn => standIn !== undefined,
  );
}

function setInstanceMatrix(part: OccluderPart, matrix: Matrix4): void {
  part.mesh.setMatrixAt(part.index, matrix);
  part.mesh.instanceMatrix.needsUpdate = true;
}

/** 原本的與替身換手：swapped = 畫替身（原本的藏起來），否則畫原本的。併在別處的小東西跟著藏／顯示。 */
function swapStandIns(group: FadeGroup, swapped: boolean): void {
  for (const { source, part, mesh, original } of group.standIns ?? []) {
    const own = singleMaterial(source.material);
    if (part !== undefined) {
      setInstanceMatrix(part, swapped ? HIDDEN_MATRIX : original);
    } else if (own !== undefined) {
      // 替身掛在它底下，不能把網格藏起來：藏它自己專用的材質。
      own.visible = !swapped;
    }
    mesh.visible = swapped;
  }
  group.occluder.setHidden?.(swapped);
}

/** 把這樣東西畫成 opacity 的不透明度（1 = 原本的樣子）。 */
function applyOpacity(group: FadeGroup, opacity: number): void {
  const wasFaded = group.opacity < 1;
  const faded = opacity < 1;
  group.opacity = opacity;
  if (faded) {
    group.standIns ??= createStandIns(group.occluder);
  }
  if (faded !== wasFaded) {
    swapStandIns(group, faded);
  }
  // 全透明的（屋頂、花枝）不佔深度，但照樣投影。
  for (const { material, depthWrite } of group.standIns ?? []) {
    material.opacity = opacity;
    material.colorWrite = opacity > 0;
    material.depthWrite = depthWrite && opacity > 0;
  }
}

/**
 * 收集 root 底下登記過的擺設（props/occluders.ts），建立遮擋半透明。
 * 佔地方塊在這裡換成世界座標，所以要在場景組好、擺設都就位之後才呼叫。
 * @param onlyRoofs 只收屋頂（`?fx=off`：別的不淡，但屋頂底下的車與車位還是要看得到）
 */
export function createOcclusionFade(root: Object3D, onlyRoofs = false): OcclusionFade {
  root.updateMatrixWorld(true);
  const groups: FadeGroup[] = [];
  root.traverse((object) => {
    for (const occluder of occludersOf(object)) {
      if (onlyRoofs && occluder.roof !== true) {
        continue;
      }
      groups.push({
        occluder,
        boxes: occluder.boxes.map((box) =>
          sightBox(new Matrix4().multiplyMatrices(object.matrixWorld, box)),
        ),
        opacity: 1,
        moving: false,
        standIns: undefined,
      });
    }
  });

  // 半透明的那一版要另外編譯著色器，開到一半才編畫面會停住：每種網格先做好第一組替身，跟著場景一起在載入時編譯
  // （renderer.compile 連藏著的也編）。之後做的替身用的是同樣的著色器，不必再編。
  const prepared = new Set<Mesh>();
  for (const group of groups) {
    const { parts, meshes = [] } = group.occluder;
    const sources = [...parts.map(({ mesh }) => mesh), ...meshes];
    if (sources.some((mesh) => !prepared.has(mesh))) {
      group.standIns = createStandIns(group.occluder);
      sources.forEach((mesh) => prepared.add(mesh));
    }
  }
  // 整批的外框先算好：three 第一次畫才算，那時候已經藏起來的車不在裡面，之後小畫面畫它的本尊會被當成在鏡頭外面。
  for (const mesh of prepared) {
    if (mesh instanceof InstancedMesh) {
      mesh.computeBoundingSphere();
    }
  }

  const groupOf = (part: OccluderPart): FadeGroup | undefined =>
    groups.find((group) => group.occluder.parts.some((other) => samePart(other, part)));
  const standInOf = (group: FadeGroup, part: OccluderPart): StandIn | undefined =>
    group.standIns?.find((standIn) => standIn.part !== undefined && samePart(standIn.part, part));

  return {
    count: groups.length,
    update(camera, pose, active, dtSeconds, fromAbove = false) {
      const targets = active === false ? NO_TARGETS : sightTargets(pose);
      for (const group of groups) {
        const applies = active === true || (active === 'passable' && group.occluder.passable === true);
        // 正在晃的車不看視線，只看鏡頭是不是貼著它。
        const sight = group.moving ? NO_TARGETS : targets;
        const roof = group.occluder.roof === true;
        const blocked =
          (roof && fromAbove) ||
          (applies &&
            group.boxes.some(
              (box) => nearSightLine(camera, pose, box) && blocksView(camera, sight, box),
            ));
        // 沒被擋、也已經完全不透明：什麼都不必做（絕大多數的擺設每一幀都走這裡）。
        if (!blocked && group.opacity >= 1) {
          continue;
        }
        const opacity = nextOpacity(group.opacity, blocked, dtSeconds, roof || group.occluder.sheer === true ? 0 : CONFIG.opacity);
        if (opacity !== group.opacity) {
          applyOpacity(group, opacity);
        }
      }
    },
    fadedCount: () => groups.filter((group) => group.opacity < 1).length,
    place(part, matrix, moving) {
      const group = groupOf(part);
      if (group !== undefined) {
        group.moving = moving;
        const standIn = standInOf(group, part);
        if (standIn !== undefined) {
          standIn.original.copy(matrix);
          standIn.mesh.matrix.copy(matrix);
          standIn.mesh.matrixWorldNeedsUpdate = true;
          if (group.opacity < 1) {
            // 正淡著：實例藏著，畫的是替身。
            return;
          }
        }
      }
      setInstanceMatrix(part, matrix);
    },
    placed(part, target) {
      const group = groupOf(part);
      const standIn = group === undefined || group.opacity >= 1 ? undefined : standInOf(group, part);
      if (standIn !== undefined) {
        return target.copy(standIn.mesh.matrix);
      }
      part.mesh.getMatrixAt(part.index, target);
      return target;
    },
    drawUnfaded(draw, fromAbove = false) {
      const during = ({ occluder: { roof } }: FadeGroup): number => (fromAbove && roof === true ? 0 : 1);
      const changes = groups.filter((group) => group.opacity !== during(group)).map((group) => ({ group, opacity: group.opacity }));
      for (const { group } of changes) {
        applyOpacity(group, during(group));
      }
      try {
        draw();
      } finally {
        for (const { group, opacity } of changes) {
          applyOpacity(group, opacity);
        }
      }
    },
  };
}
