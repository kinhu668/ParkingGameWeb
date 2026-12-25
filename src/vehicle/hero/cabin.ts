// 六台跑車的車艙：儀表板、方向盤、座椅、門板、地板、中央通道、車內後視鏡。
// 車頂內襯、窗柱的飾板、行李廂地板跟著窗洞走，由車身那邊做。沒有任何字與廠徽。
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3, type Material } from 'three';
import type { VehicleDetail } from '../../render/quality';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import type { Point3 } from '../facetBuilder';
import type { PlayerCar } from '../playerCars';
import { createColumn, createDash } from './cabinDash';
import { addSeats } from './cabinSeats';
import { addConsole, addDoors, addFloor, addPedals, addVisors } from './cabinTrim';
import type { Bay, CabinShape, CabinStyle } from './cabinTypes';
import { createSteeringWheel } from './cabinWheel';
import { createPartMaterial } from './partFinish';
import { PartMesh, look } from './partMesh';
import { pillow, place, tube } from './partShapes';

export { CABIN_STYLES } from './cabinStyles';
export type { CabinShape, CabinStyle } from './cabinTypes';

/** 內裝離車身給的內側面（halfWidthM）至少多遠：布與門板才不會從車門外皮穿出來。 */
const SKIN_GAP_M = 0.01;
/** 方向盤的中心在眼睛前方多遠；高度照「上緣在地平線下幾度」算，路面與引擎蓋才不會被擋到。 */
const WHEEL_AHEAD_M = 0.47;
const WHEEL_TOP_RAD = (13.2 * Math.PI) / 180;
/** 車內後視鏡：寬、高、厚；繞著中央的球頭轉向駕駛，中心也往駕駛靠；下緣比地平線高多少，不擋前面的路；最多在前擋上緣前方多遠。 */
const MIRROR_M = { x: 0.205, y: 0.056, z: 0.028 };
const MIRROR_TOWARD_M = 0.022;
const MIRROR_ABOVE_RAD = (4.8 * Math.PI) / 180;
const MIRROR_AHEAD_M = 0.1;
const PAD_OUT_M = 0.003;
/** 完全看不到窗外的地方有多少光（別的表面反射過來的）。照鏡頭的曝光抬高過，深色的塑膠在陰影裡才看得出形狀。 */
const ROOM_LIGHT = 2.5;
/** 正對著窗戶的地方再多多少。 */
const WINDOW_LIGHT = 1;
/** 開大燈的天氣，街燈從窗戶照進來多少：遮陽板和會自己亮一點的頂篷一樣亮，儀表板看得出形狀。 */
const NIGHT_LIGHT = 0.33;

/** 一扇窗的一小塊：中心、面的方向（單位長）、面積。每個頂點都要算一輪，所以攤平成數字。 */
interface Pane {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly outX: number;
  readonly outY: number;
  readonly outZ: number;
  readonly area: number;
}

/** 把四角的窗切成 columns × rows 塊：a → b 是一邊、a → c 是另一邊。 */
function panes(a: Point3, b: Point3, c: Point3, columns: number, rows: number): Pane[] {
  const [u, v] = [
    [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
  ] as const;
  const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
  const area = Math.hypot(...cross);
  return Array.from({ length: columns * rows }, (_, index) => {
    const s = ((index % columns) + 0.5) / columns;
    const t = (Math.floor(index / columns) + 0.5) / rows;
    return {
      x: a[0] + u[0] * s + v[0] * t,
      y: a[1] + u[1] * s + v[1] * t,
      z: a[2] + u[2] * s + v[2] * t,
      outX: cross[0] / area,
      outY: cross[1] / area,
      outZ: cross[2] / area,
      area: area / (columns * rows),
    };
  });
}

/** 窗外的光照得到多少：把每扇窗當成發光的板子，照距離與角度加起來。 */
function windowLight({ shape, style }: Bay): (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number {
  const { cowl, header, rear, sillYM: sill } = shape;
  const low = shape.halfWidthM(cowl.yM, cowl.zM + 0.1);
  // 前擋往兩側彎，車頂的前緣很窄；往後一點才是車頂真正的寬。
  const high = shape.halfWidthM(header.yM, header.zM + 0.1);
  const deck = rear.zM + 0.6;
  const roofless = !style.open ? [] : panes([-high, header.yM, header.zM], [-high, header.yM, deck], [high, header.yM, header.zM], 3, 2);
  const all = [
    ...panes([low, cowl.yM, cowl.zM], [-low, cowl.yM, cowl.zM], [low, header.yM, header.zM], 3, 2),
    ...panes([-high, rear.yM, rear.zM], [high, rear.yM, rear.zM], [-high, sill, deck], 2, 2),
    ...[-1, 1].flatMap((side) => {
      const x = side * shape.halfWidthM((sill + header.yM) / 2, header.zM);
      const [from, to] = side < 0 ? [cowl.zM + 0.3, rear.zM + 0.2] : [rear.zM + 0.2, cowl.zM + 0.3];
      return panes([x, sill, from], [x, sill, to], [x, header.yM - 0.05, from], 4, 1);
    }),
    ...roofless,
  ];
  return (x, y, z, nx, ny, nz) => {
    let seen = 0;
    for (const pane of all) {
      const dx = pane.x - x;
      const dy = pane.y - y;
      const dz = pane.z - z;
      const facing = dx * nx + dy * ny + dz * nz;
      if (facing > 0) {
        const away = dx * dx + dy * dy + dz * dz;
        const through = Math.abs(dx * pane.outX + dy * pane.outY + dz * pane.outZ);
        seen += (facing * through * pane.area) / (away * (Math.PI * away + pane.area));
      }
    }
    return ROOM_LIGHT + WINDOW_LIGHT * Math.min(1.25 * seen, 1);
  };
}

function shadowMesh(name: string, part: PartMesh, material: Material): Mesh {
  const mesh = new Mesh(part.build(), material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 車內後視鏡：短桿黏在前擋玻璃內側的正中央；鏡面朝後、轉向駕駛、略往下俯。 */
function createMirror({ eye, shape, high }: Bay, material: Material): Group {
  const { yawRad, tiltRad, bezelM } = VISUAL.rearViewMirror;
  const { header, cowl } = shape;
  const slope = (header.yM - cowl.yM) / (header.zM - cowl.zM);
  // 高度照「下緣在地平線上幾度」，前後照「整個殼在玻璃底下」（鏡面轉向駕駛，前角往前伸）；兩個互相影響，來回算幾次就定下來。
  const corner = (Math.sin(yawRad) * MIRROR_M.x + MIRROR_M.z) / 2;
  let ahead = MIRROR_AHEAD_M;
  let y = 0;
  for (let round = 0; round < 4; round += 1) {
    y = eye[1] + Math.tan(MIRROR_ABOVE_RAD) * Math.hypot(eye[0], eye[2] - header.zM + ahead) + MIRROR_M.y / 2;
    ahead = Math.min((header.yM - y - MIRROR_M.y / 2 - 0.008) / slope - corner, MIRROR_AHEAD_M);
  }
  const z = header.zM - ahead;
  const shell = look(0x26272a, 0.5);

  const head = new Group();
  head.name = 'rearViewMirror:head';
  const x = Math.sign(eye[0]) * MIRROR_TOWARD_M;
  head.position.set(x, y, z);
  head.rotation.order = 'YXZ';
  head.rotation.set(tiltRad, -yawRad, 0);
  const housing = pillow([MIRROR_M.x, MIRROR_M.y, MIRROR_M.z], 0.013, shell, { steps: high ? [16, 3] : [8, 1], power: 3 });
  head.add(shadowMesh('rearViewMirror:housing', housing, material));
  const glass = new Mesh(
    new PlaneGeometry(MIRROR_M.x - 2 * bezelM - 0.012, MIRROR_M.y - 2 * bezelM),
    new MeshStandardMaterial({ color: VISUAL.mirrorGlassColor, roughness: VISUAL.minGlossRoughness, metalness: 1 }),
  );
  glass.name = 'rearViewMirror:glass';
  glass.position.z = MIRROR_M.z / 2 + 0.001;
  head.add(glass);

  // 黏在玻璃上的底座：順著玻璃的斜度。玻璃比窗框朝車內的邊再外面一點。
  const stem = new PartMesh();
  const lean = Math.atan(slope);
  const padY = Math.min(y + 0.04, header.yM - 0.02);
  const pad = [0, padY + PAD_OUT_M * Math.cos(lean), header.zM - (header.yM - padY) / slope - PAD_OUT_M * Math.sin(lean)] as const;
  tube(stem, [[x, y, z - 0.01], [0, y + 0.012, z - 0.035], pad], 0.007, high ? 10 : 5, shell);
  stem.append(pillow([0.045, 0.012, 0.06], 0.005, shell, { steps: [10, 2] }), place(pad, -lean));
  const mirror = new Group();
  mirror.name = 'rearViewMirror';
  mirror.add(head, shadowMesh('rearViewMirror:stem', stem, material));
  return mirror;
}

/**
 * 整個車艙。位置大多從駕駛的眼睛量，前後兩端接到車身給的形狀。
 * @param lampsOn 開大燈的天氣：錶面與螢幕柔柔地亮，街燈照進來一點光
 */
export function createCabin(
  car: PlayerCar,
  shape: CabinShape,
  style: CabinStyle,
  detail: VehicleDetail,
  lampsOn: boolean,
): { readonly root: Group; readonly steeringWheel: Group } {
  const eye = [car.eyeM[0], car.eyeM[1], -car.eyeM[2]] as const;
  const high = detail === 'high';
  const { doors, doorEndM } = style.trim;
  // 兩門車的後座夾在兩個後輪拱之間；四門車的坐在輪拱前面，才碰得到車門。
  const wheelFront = car.rearAxleM - car.tireRadiusM;
  const rearZ = style.open ? eye[2] + 0.4 : doors === 2 ? car.rearAxleM - 0.3 : wheelFront - 0.05;
  const arch = {
    zM: doors === 2 && !style.open ? Math.max(doorEndM + 0.05, rearZ - 0.4) : wheelFront - 0.07,
    yM: 2 * car.tireRadiusM + 0.06,
    halfM: (car.trackM - car.tireWidthM) / 2 - 0.05,
  };
  const inside: CabinShape = { ...shape, halfWidthM: (y, z) => shape.halfWidthM(y, z) - SKIN_GAP_M };
  const bay: Bay = { eye, shape: inside, style, high, rearZ, arch };
  const light = windowLight(bay);
  const material = createPartMaterial(ROOM_LIGHT, 0, lampsOn ? NIGHT_LIGHT : 0);
  const root = new Group();
  root.name = 'cabin';

  const dash = createDash(bay);
  const wheelRadius = style.wheel.radius + style.wheel.grip;
  const tilt = VISUAL.steeringWheelTiltRad;
  const topAhead = WHEEL_AHEAD_M + wheelRadius * Math.sin(tilt);
  const wheelY = eye[1] - Math.tan(WHEEL_TOP_RAD) * topAhead - wheelRadius * Math.cos(tilt);
  const columnAt = place([eye[0], wheelY, eye[2] - WHEEL_AHEAD_M], -tilt);
  createColumn(dash.solid, columnAt, high);
  const seats = new PartMesh();
  addSeats(seats, bay);
  const sides = new PartMesh();
  addDoors(sides, bay);
  const floor = new PartMesh();
  addFloor(floor, bay);
  addConsole(floor, bay, dash);
  if (high) {
    addPedals(floor, bay);
    if (!style.open) {
      addVisors(floor, bay);
    }
  }
  for (const [name, part] of [
    ['cabin:dashboard', dash.solid],
    ['cabin:seats', seats],
    ['cabin:doors', sides],
    ['cabin:floor', floor],
  ] as const) {
    root.add(shadowMesh(name, part.shade(light), material));
  }
  // 錶面在罩子裡，只照到三分之一。
  dash.glow.shade(() => ROOM_LIGHT / 3);
  root.add(shadowMesh('cabin:gauges', dash.glow, createPartMaterial(ROOM_LIGHT, style.gauges.glow[lampsOn ? 1 : 0])));
  root.add(createMirror(bay, material));

  const column = new Group();
  column.applyMatrix4(columnAt);
  const steeringWheel = new Group();
  steeringWheel.name = 'steeringWheel';
  // 方向盤的光照擺正的時候算：先換到車的座標。
  const [spot, facing] = [new Vector3(), new Vector3()];
  const rim = createSteeringWheel(style.wheel, high).shade((x, y, z, nx, ny, nz) => {
    spot.set(x, y, z).applyMatrix4(columnAt);
    facing.set(nx, ny, nz).transformDirection(columnAt);
    return light(spot.x, spot.y, spot.z, facing.x, facing.y, facing.z);
  });
  steeringWheel.add(shadowMesh('steeringWheel:rim', rim, material));
  column.add(steeringWheel);
  root.add(column);
  return { root, steeringWheel };
}
