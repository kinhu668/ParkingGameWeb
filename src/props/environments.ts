// 有邊界（bounds）的關卡四周的環境：把 environmentLayout.ts 算出來的佈局畫出來。
// 背景車、路燈、樹、背景建築、窗、標線重用 createLotProps；主建築、人行道、門、路面標線是一批上色的方塊
// （一個 InstancedMesh）；招牌是貼了字的平面。全部是純視覺：不進物理、不進碰撞、不進停車判定。
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import { forward, headingToRotationY } from '../core/heading';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { SurfaceId } from '../materials/surfaces';
import type { ParkingSpot } from '../level/parkingJudge';
import { DEFAULT_SHAFT_SETUP, type ShaftSetup } from '../render/lightShaft';
import type { PropsQualitySettings } from '../render/quality';
import {
  LOT_PROPS_CONFIG as LOT,
  OCCLUSION_FADE_CONFIG as FADE,
  SPOT_MARKING_CONFIG,
} from '../render/renderConfig';
import type { EnvironmentLayout, EnvironmentSlab } from './environmentLayout';
import { createFlatRoofs, openTop } from './flatRoofs';
import { createSpotFrame } from './lotEdges';
import { createLotProps } from './lotProps';
import { occluderBox, registerOccluders, type Occluder } from './occluders';
import { createCappedShadowDepthMaterial } from './shadowReach';
import { createSignMesh } from './signs';

/** 方向箭頭：比標線再高一點點，不與車位的漆共面。 */
const ARROW_LIFT_M = SPOT_MARKING_CONFIG.liftM * 1.5;
const ARROW_OPACITY = 0.55;

/**
 * 目標車位裡的方向箭頭（平貼地面）：指向停好時車頭該朝的方向，倒車入庫時才知道哪一頭是車頭。
 */
export function createSpotArrow(spot: ParkingSpot): Group {
  const stemHalfM = ftToM(0.45);
  const headHalfM = ftToM(1.5);
  const headLengthM = ftToM(3.2);
  const lengthM = Math.min(spot.lengthM * 0.42, ftToM(9));
  const tipY = lengthM / 2;
  const neckY = tipY - headLengthM;
  // 畫在 XY 平面：+Y 是車位前方；躺平後 +Y 變成本地 −Z。
  const outline = new Shape();
  outline.moveTo(-stemHalfM, -lengthM / 2);
  outline.lineTo(stemHalfM, -lengthM / 2);
  outline.lineTo(stemHalfM, neckY);
  outline.lineTo(headHalfM, neckY);
  outline.lineTo(0, tipY);
  outline.lineTo(-headHalfM, neckY);
  outline.lineTo(-stemHalfM, neckY);
  outline.closePath();
  const arrow = new Mesh(
    new ShapeGeometry(outline).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({
      color: SPOT_MARKING_CONFIG.color,
      roughness: SPOT_MARKING_CONFIG.roughness,
      transparent: true,
      opacity: ARROW_OPACITY,
      depthWrite: false,
    }),
  );
  arrow.name = 'spotArrow';
  arrow.position.y = ARROW_LIFT_M;
  arrow.receiveShadow = true;
  const frame = createSpotFrame(spot);
  frame.add(arrow);
  return frame;
}

/**
 * 建立一關四周的環境（世界座標）。
 * @param spot 目標車位（畫方向箭頭用）
 * @param layout createEnvironmentLayout 算出來的佈局
 * @param props 這個畫質級別的擺設設定
 * @param hdr 這個級別是不是走高動態範圍的後製鏈（決定路燈光錐與光暈的亮度）
 * @param lampsLit 路燈亮不亮（跟著天氣）；白天路燈不亮，招牌也不自發光
 * @param buildingShadowHeightM 建築在陰影貼圖裡最高算多高（shadowReach.ts）；不給 = 不設限，照實投影
 * @param shafts 路燈光錐所在的空氣與畫質做法；不給 = 黃昏那種乾淨的空氣
 * @param lampLightScale 路燈真光源與地上光暈的亮度倍率（天氣的 post.lampLightScale）；不給 = 全亮
 */
export function createEnvironment(
  spot: ParkingSpot,
  layout: EnvironmentLayout,
  props: PropsQualitySettings,
  hdr: boolean,
  lampsLit = true,
  buildingShadowHeightM = Infinity,
  shafts: ShaftSetup = DEFAULT_SHAFT_SETUP,
  lampLightScale = 1,
): Group {
  const group = new Group();
  group.name = 'environment';
  // 佈局已經是世界座標：給 createLotProps 一個在原點、不轉向的座標框。
  group.add(
    // 路燈用 braced：桿、臂、燈頭連成一體的那一種。
    createLotProps(
      { ...spot, x: 0, z: 0, headingRad: 0 },
      layout.lot,
      props,
      hdr,
      lampsLit,
      'braced',
      buildingShadowHeightM,
      shafts,
      lampLightScale,
    ),
  );

  // 立體的方塊與平貼地面的標線：每種表面（水泥、磚、塗裝鋼、粉刷、磨損的漆…）一個 InstancedMesh，
  // 一個環境只有四到六種。全部叫 environmentSlabs；含最高那一塊（主建築）的排第一個。
  const boxes = layout.slabs.filter((slab) => slab.facingRad === undefined);
  const tallest = (surface: SurfaceId): number =>
    Math.max(...boxes.filter((slab) => slab.surface === surface).map((slab) => slab.maxY));
  const boxSurfaces = [...new Set(boxes.map((slab) => slab.surface))].sort(
    (first, second) => tallest(second) - tallest(first),
  );
  /** 每一塊方塊畫在哪一個網格的第幾個實例（遮擋半透明要用）。 */
  const slabParts = new Map<EnvironmentSlab, { mesh: InstancedMesh; index: number }>();
  for (const surface of boxSurfaces) {
    const members = boxes.filter((slab) => slab.surface === surface);
    const box = new BoxGeometry(1, 1, 1);
    const mesh = new InstancedMesh(
      members.some((slab) => slab.roofed) ? openTop(box) : box,
      createScenerySurface(surface, { color: 0xffffff }),
      members.length,
    );
    members.forEach((slab, index) => {
      mesh.setMatrixAt(
        index,
        new Matrix4()
          .makeTranslation(
            (slab.minX + slab.maxX) / 2,
            (slab.minY + slab.maxY) / 2,
            (slab.minZ + slab.maxZ) / 2,
          )
          .scale(new Vector3(slab.maxX - slab.minX, slab.maxY - slab.minY, slab.maxZ - slab.minZ)),
      );
      mesh.setColorAt(index, new Color(slab.color));
      slabParts.set(slab, { mesh, index });
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = 'environmentSlabs';
    mesh.userData.surface = surface;
    // 主建築、雨棚、招牌柱、人行道都投影。太陽很低時影子的長度有上限（shadowReach.ts），
    // 樓前的地面有影子，但不會把整個場地罩進影子裡。平貼地面的標線不投影（薄到沒有影子）。
    mesh.castShadow = surface !== 'wornPaint';
    if (mesh.castShadow && Number.isFinite(buildingShadowHeightM)) {
      mesh.customDepthMaterial = createCappedShadowDepthMaterial(buildingShadowHeightM);
    }
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 貼在牆面上的薄片（門、捲門、窗）：只有朝外那一面的平面。吃光的（門）與不吃光的（窗、門燈）各一個 InstancedMesh。
  const lit = LOT.buildingWindowLitColor;
  const dark = LOT.buildingWindowDarkColor;
  const thin = layout.slabs.filter((slab) => slab.facingRad !== undefined);
  // 門與捲門依表面分（塗裝鋼、瓦楞）；亮著的窗與門燈（lit）是不吃光的那一個，維持原樣。
  const decalKinds: readonly (SurfaceId | 'glow')[] = [
    ...new Set(thin.filter((slab) => slab.lit === undefined).map((slab) => slab.surface)),
    'glow',
  ];
  for (const kind of decalKinds) {
    const glowing = kind === 'glow';
    const decals = thin.filter((slab) =>
      glowing ? slab.lit !== undefined : slab.lit === undefined && slab.surface === kind,
    );
    if (decals.length === 0) {
      continue;
    }
    const mesh = new InstancedMesh(
      new PlaneGeometry(1, 1),
      glowing
        ? new MeshBasicMaterial({ color: 0xffffff })
        : createScenerySurface(kind, { color: 0xffffff }),
      decals.length,
    );
    decals.forEach((slab, index) => {
      const facingRad = slab.facingRad ?? 0;
      const ahead = forward(facingRad);
      const sizeX = slab.maxX - slab.minX;
      const sizeZ = slab.maxZ - slab.minZ;
      const thicknessM = Math.min(sizeX, sizeZ);
      mesh.setMatrixAt(
        index,
        new Matrix4().compose(
          new Vector3(
            (slab.minX + slab.maxX) / 2 + (ahead.x * thicknessM) / 2,
            (slab.minY + slab.maxY) / 2,
            (slab.minZ + slab.maxZ) / 2 + (ahead.z * thicknessM) / 2,
          ),
          // 平面的正面是本地 +Z；與招牌相同的轉法。
          new Quaternion().setFromAxisAngle(
            new Vector3(0, 1, 0),
            headingToRotationY(facingRad) + Math.PI,
          ),
          new Vector3(Math.max(sizeX, sizeZ), slab.maxY - slab.minY, 1),
        ),
      );
      const brightness = slab.lit ?? 0;
      mesh.setColorAt(
        index,
        slab.lit === undefined
          ? new Color(slab.color)
          : brightness > 0
            ? new Color().setRGB(lit.r, lit.g, lit.b).multiplyScalar(brightness)
            : new Color().setRGB(dark.r, dark.g, dark.b),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = glowing ? 'environmentGlass' : 'environmentDecals';
    mesh.receiveShadow = !glowing;
    group.add(mesh);
  }

  const signMeshes = layout.signs.map((sign) => createSignMesh(lampsLit ? sign : { ...sign, glow: 0 }));
  // 一塊一塊加：沒有招牌的環境（空曠的停車場）不能呼叫沒有引數的 add（three 會當成錯誤印出來）。
  for (const signMesh of signMeshes) {
    group.add(signMesh);
  }

  // 擋到跟車鏡頭時淡掉的方塊：立體、夠高的每一塊各自淡（人行道、路緣、地上的標線不淡）。
  // 招牌柱：桿子與牌面一起淡。
  const occluders: Occluder[] = [];
  for (const slab of boxes) {
    const part = slabParts.get(slab);
    if (part === undefined || slab.kind !== 'solid' || slab.maxY < FADE.minHeightM) {
      continue;
    }
    const poleSign = layout.poleSigns.find((entry) => layout.slabs[entry.slab] === slab);
    const signMesh = poleSign === undefined ? undefined : signMeshes[poleSign.sign];
    const space = occluderBox(
      {
        x: (slab.minX + slab.maxX) / 2,
        y: (slab.minY + slab.maxY) / 2,
        z: (slab.minZ + slab.maxZ) / 2,
      },
      { x: slab.maxX - slab.minX, y: slab.maxY - slab.minY, z: slab.maxZ - slab.minZ },
    );
    occluders.push({
      boxes: [space],
      parts: [part],
      ...(signMesh === undefined ? {} : { meshes: [signMesh] }),
    });
    if (slab.roofed) {
      // 屋頂佔的是同一塊方塊，和牆一起淡；擋鏡頭的是牆。
      const roof = createFlatRoofs([space]);
      roof.castShadow = true;
      group.add(roof);
      occluders.push({ boxes: [space], parts: [], meshes: [roof], passable: true });
    }
  }
  if (occluders.length > 0) {
    registerOccluders(group, occluders);
  }
  group.add(createSpotArrow(spot));
  return group;
}
