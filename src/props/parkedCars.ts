// 停放的車（場地裡的背景車與關卡 JSON 的 parked_car）：每一款車的幾何來自 vehicle/carModelParts.ts，
// 同一款的車整批用 InstancedMesh 畫：烤漆、第二車色各一個（每台車自己的顏色），其餘全部併成一個頂點著色的網格。
// 靜態、純視覺：輪子不滾（沿著路緣停在坡上的前輪打了方向）、沒有內裝（玻璃後面的車艙是著色器算的，materials/carFinish.ts）、車燈不亮；碰撞看的是 carModels.ts 的外形。
// 每台車的車牌號碼不同（固定種子）：全部車牌的字併成一個網格，只多一個 draw call。
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_SEED } from '../core/gameConfig';
import { headingToRotationY } from '../core/heading';
import { createRng } from '../core/rng';
import { degToRad } from '../core/units';
import { addPaintFinish, addPartsFinish, FINISH } from '../materials/carFinish';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import type { Seat } from '../render/terrainView';
import {
  CAR_VISUAL_CONFIG as VISUAL,
  LOT_PROPS_CONFIG as LOT,
  PARKED_CAR_PAINTS,
} from '../render/renderConfig';
import { addCabSeats } from '../vehicle/cabSeats';
import { plateText } from '../vehicle/carFittings';
import {
  createCarModelParts,
  type CarModelPart,
  type CarModelParts,
} from '../vehicle/carModelParts';
import { CAR_MODEL_IDS, carModelDimsM, type CarModelId } from '../vehicle/carModels';
import { createWindowGlass } from '../vehicle/hero/finish';
import { drawPlates, japanPlateBoxes, parkedPlates } from '../vehicle/japanPlates';
import { TRUCK_LIVERY, truckLivery } from '../vehicle/truckLivery';
import type { ParkedCar, PropPlacement } from './lotLayout';
import { occluderBox, registerOccluders, type OccluderPart } from './occluders';

/** 併進 rest 的一塊：顏色（sRGB；不給 = 幾何自己的頂點顏色）、粗糙度、金屬度，都寫在頂點上。 */
interface RestLook {
  readonly color?: number;
  readonly roughness: number;
  readonly metalness: number;
  /** 著色器的特別處理（materials/carFinish.ts 的 FINISH）；不給 = 沒有。 */
  readonly finish?: number;
}

/** 燈殼（沒亮）、牌面、座椅的粗糙度。 */
const LAMP_ROUGHNESS = 0.2;

/** 烤漆與第二車色以外的分區：每款車全部併成一個 rest 網格，各自的顏色與光澤如下。 */
const REST_LOOKS: Readonly<Record<Exclude<CarModelPart, 'paint' | 'accent' | 'windscreen'>, RestLook>> = {
  glass: { color: VISUAL.glassColor, roughness: VISUAL.minGlossRoughness, metalness: 0, finish: FINISH.glass },
  trim: { color: VISUAL.trimColor, roughness: VISUAL.trimRoughness, metalness: 0 },
  chrome: { color: VISUAL.chromeColor, roughness: VISUAL.chromeRoughness, metalness: 1 },
  headlight: { color: VISUAL.headlightColor, roughness: LAMP_ROUGHNESS, metalness: 0, finish: FINISH.headlight },
  /** 沒亮的尾燈是暗紅色。 */
  taillight: { color: 0x8c0a10, roughness: LAMP_ROUGHNESS, metalness: 0, finish: FINISH.lens },
  reverseLight: { color: VISUAL.reverseLightOffColor, roughness: LAMP_ROUGHNESS, metalness: 0, finish: FINISH.lens },
  indicator: { color: VISUAL.indicatorColor, roughness: LAMP_ROUGHNESS, metalness: 0, finish: FINISH.lens },
  plate: { color: VISUAL.plateColor, roughness: LAMP_ROUGHNESS, metalness: 0 },
  upholstery: { color: LOT.carUpholsteryColor, roughness: LAMP_ROUGHNESS, metalness: 0 },
  cargo: { roughness: 0.75, metalness: 0 },
};
/** 玻璃又高又大的工作車：車窗後面的駕駛室另外做（vehicle/cabSeats.ts）。 */
const CAB_MODELS: ReadonlySet<CarModelId> = new Set<CarModelId>(['van', 'camper', 'flatbed', 'landscaper', 'keitruck', 'boxtruck']);
const TIRE_LOOK: RestLook = {
  color: VISUAL.tireColor,
  roughness: VISUAL.tireRoughness,
  metalness: 0,
};

/** 每款車各自用實例顏色的分區（依這個順序）。 */
const PAINTED_PARTS = ['paint', 'accent'] as const satisfies readonly CarModelPart[];

const UNIT_SCALE = new Vector3(1, 1, 1);

/** 沿著路緣停在坡上的車，前輪打多少。 */
const CURBED_WHEEL_RAD = degToRad(28);

/**
 * 這台車的車色與第二個車色（線性色彩）：依 variant 從這款車的配色表裡挑一組。
 * 第二個車色用在 accent 分區（條紋、輪圈蓋之類）；沒有那個分區的車款用不到。
 * @param chosen 關卡指定的車色：配色表裡有它就用那一組，沒有就整台同一色。
 */
export function parkedCarPaint(model: CarModelId, variant: number, chosen?: string): { paint: Color; accent: Color } {
  const paints = PARKED_CAR_PAINTS[model];
  if (chosen !== undefined) {
    const paint = new Color(chosen);
    return { paint, accent: new Color(paints.find(([body]) => body === paint.getHex())?.[1] ?? paint) };
  }
  const index = Math.min(Math.floor(variant * paints.length), paints.length - 1);
  const [paint, accent] = paints[index] ?? [0xffffff, 0xffffff];
  return { paint: new Color(paint), accent: new Color(accent) };
}

/** 產生背景車車牌種子的亂數種子：與玩家車牌（DEFAULT_SEED）錯開。 */
const PLATE_SEED = DEFAULT_SEED + 7919;

/** 每台背景車的車牌號碼（前 count 個）：固定種子，每次都是同一組；彼此不重複，也不與玩家車的號碼相同。 */
export function parkedCarPlates(count: number): string[] {
  const rng = createRng(PLATE_SEED);
  const used = new Set<string>([plateText(DEFAULT_SEED)]);
  const plates: string[] = [];
  while (plates.length < count) {
    const text = plateText(Math.floor(rng() * 0x7fffffff));
    if (!used.has(text)) {
      used.add(text);
      plates.push(text);
    }
  }
  return plates;
}

/** 車的擺放矩陣（車位本地座標）。 */
function carMatrix(placement: Pick<PropPlacement, 'x' | 'y' | 'z' | 'headingRad'>): Matrix4 {
  return new Matrix4().compose(
    new Vector3(placement.x, placement.y, placement.z),
    new Quaternion().setFromEuler(new Euler(0, headingToRotationY(placement.headingRad), 0)),
    UNIT_SCALE,
  );
}

function instanced(
  geometry: BufferGeometry,
  material: Material,
  matrices: readonly Matrix4[],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * rest 的一塊：只留位置與法線（可以先擺到車上的某個位置），加上頂點顏色與 gloss（粗糙度、金屬度、FINISH）。
 * 自己帶著 gloss 的（展示車的零件）顏色與光澤都用它自己的。一律帶索引，原本共用的頂點照樣共用。
 * @param kingpin 前輪：輪心的 x、z，打方向時繞著它轉；其他部位是 0
 */
function restPiece(source: BufferGeometry, look: RestLook, matrix?: Matrix4, kingpin: readonly [number, number] = [0, 0]): BufferGeometry {
  const piece = new BufferGeometry();
  const positions = source.getAttribute('position').clone();
  const normals = source.getAttribute('normal').clone();
  piece.setAttribute('position', positions);
  piece.setAttribute('normal', normals);
  piece.setIndex(
    source.getIndex()?.clone() ?? Array.from({ length: positions.count }, (_, index) => index),
  );
  if (matrix !== undefined) {
    piece.applyMatrix4(matrix);
  }
  const ownGloss = source.getAttribute('gloss') as BufferAttribute | undefined;
  const ownColor = look.color === undefined || ownGloss !== undefined;
  const color = new Color(look.color);
  const colors = ownColor ? Float32Array.from(source.getAttribute('color').array) : new Float32Array(positions.count * 3);
  const gloss = new Float32Array(positions.count * 3);
  const pins = new Float32Array(positions.count * 2);
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    if (!ownColor) {
      color.toArray(colors, vertex * 3);
    }
    pins.set(kingpin, vertex * 2);
    gloss[vertex * 3] = look.roughness;
    gloss[vertex * 3 + 1] = look.metalness;
    gloss[vertex * 3 + 2] = look.finish ?? 0;
  }
  piece.setAttribute('color', new BufferAttribute(colors, 3));
  piece.setAttribute('gloss', ownGloss ?? new BufferAttribute(gloss, 3));
  piece.setAttribute('kingpin', new BufferAttribute(pins, 2));
  return piece;
}

/**
 * 一款車烤漆以外的全部東西（玻璃、黑飾條、鍍鉻、燈殼、牌面、座椅、四個輪胎與輪圈）併成一個幾何：
 * 每多一款車只多一個 draw call，不是八個。輪子直接擺在輪心（前輪的方向由著色器打）；幾何的外側面朝 +X，左側的轉半圈。
 */
function createRestGeometry(parts: CarModelParts, plates: boolean): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  for (const [part, geometry] of parts.body) {
    if (part !== 'paint' && part !== 'accent' && part !== 'windscreen' && (plates || part !== 'plate')) {
      pieces.push(restPiece(geometry, REST_LOOKS[part]));
    }
  }
  const { wheel } = parts;
  const rimLook: RestLook = {
    ...(wheel.rimColor === undefined ? {} : { color: wheel.rimColor }),
    roughness: VISUAL.rimRoughness,
    metalness: VISUAL.rimMetalness,
  };
  for (const side of [-1, 1]) {
    for (const [xM, yM, zM] of wheel.centers) {
      // 三輪貨車的前輪在中線上，只有一個。
      if (side < 0 && xM === 0) {
        continue;
      }
      const matrix = new Matrix4().compose(
        new Vector3(side * xM, yM, zM),
        new Quaternion().setFromEuler(new Euler(0, side < 0 ? Math.PI : 0, 0)),
        UNIT_SCALE,
      );
      const kingpin = zM < 0 ? ([side * xM, zM] as const) : undefined;
      pieces.push(restPiece(wheel.tire, TIRE_LOOK, matrix, kingpin), restPiece(wheel.rim, rimLook, matrix, kingpin));
    }
  }
  const rest = mergeGeometries(pieces);
  // 車窗後面的車艙有多大，由這款車的玻璃決定；敞篷車只有一片前擋，後面就是做好的座椅。
  const cabin = new Box3();
  const glass = parts.body.get('glass');
  if (glass !== undefined && !parts.body.has('upholstery')) {
    // 轎車的玻璃與整個車殼共用一份頂點：只算玻璃的三角形用到的。
    const positions = glass.getAttribute('position');
    const vertex = new Vector3();
    for (const index of glass.getIndex()?.array ?? positions.array.keys()) {
      cabin.expandByPoint(vertex.fromBufferAttribute(positions, index));
    }
  }
  const { min, max } = cabin;
  const each = cabin.isEmpty() ? [0, 0, 0, 0] : [min.y, max.y, min.z, max.z];
  const { count } = rest.getAttribute('position');
  rest.setAttribute('cabin', new BufferAttribute(new Float32Array(Array(count).fill(each).flat()), 4));
  return rest;
}

/** rest 的材質：顏色、粗糙度、金屬度都讀頂點上的值（color、gloss、cabin 屬性）。 */
function createRestMaterial(rightHandDrive: boolean): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true });
  if (rightHandDrive) {
    material.defines = { ...material.defines, RIGHT_HAND_DRIVE: '' };
  }
  addPartsFinish(material);
  return material;
}

/**
 * 建立全部停放的車。回傳的群組用車位本地座標，要加進車位的座標框裡。
 * 每一款有車的車款各自最多三個 InstancedMesh（`parkedCars:<車款>:paint`、`:accent`、`:rest`；敞篷的展示車多一片 `:windscreen`；
 * userData.cars 是各實例在 cars 裡的索引），加上一個裝全部車牌號碼的網格；烤漆投影，有 cargo 的車整台都投。
 * @param detail low：車殼、輪胎、輪圈的面數都比 high 少。
 * @param seat 斜坡關：每台車坐到坡面上（擋住鏡頭的範圍仍然照平地登記）；不給 = 平地
 * @param firstPlate 從第幾個車牌號碼開始用：同一關分兩批建的車，號碼才不會一樣
 * @param japan 日本的關：車牌上的地名；牌子換成日本的（vehicle/japanPlates.ts），方向盤在右邊
 */
export function createParkedCars(
  cars: readonly (Pick<ParkedCar, 'x' | 'y' | 'z' | 'headingRad' | 'variant' | 'model' | 'curbside'> & { readonly paint?: string })[],
  detail: VehicleDetail = 'high',
  seat?: Seat,
  firstPlate = 0,
  japan?: string,
): Group {
  const group = new Group();
  group.name = 'parkedCars';
  if (cars.length === 0) {
    return group;
  }

  // 烤漆與玩家車同一套庫材質（物件座標取樣）；清漆只有 high（多一層反射的計算），車色是每台各自的實例顏色。
  const paintMaterial = createSurfaceMaterial('carPaint', {
    space: 'local',
    color: 0xffffff,
    roughness: LOT.carRoughness,
    metalness: LOT.carMetalness,
    clearcoat: detail === 'high' ? VISUAL.clearcoat : 0,
    clearcoatRoughness: VISUAL.minGlossRoughness,
  });
  addPaintFinish(paintMaterial, true);
  // 車殼沒有底：影子要兩面都投，只投背面的話陽光會從車底漏到車子旁邊的地上，車像浮著。
  paintMaterial.shadowSide = DoubleSide;
  const restMaterial = createRestMaterial(japan !== undefined);
  const cabMaterial = createRestMaterial(japan !== undefined);
  addCabSeats(cabMaterial);
  // 展示車的燈罩、車窗也投影，車身是一片一片的薄殼：影子兩面都投，陽光才不會穿過車窗照在地上。
  const showMaterial = createRestMaterial(japan !== undefined);
  showMaterial.shadowSide = DoubleSide;
  const models = cars.map(({ model }) => model);
  const japanese = japan === undefined ? undefined : drawPlates(parkedPlates(models, firstPlate, japan), models.includes('boxtruck') ? TRUCK_LIVERY : []);
  // 車牌上的字：與玩家車的黑飾條同一種塑膠；日本的是整塊牌子連字一起貼。
  const plateMaterial = japanese?.material ?? createSurfaceMaterial('plastic', {
    space: 'local',
    color: VISUAL.trimColor,
    roughness: VISUAL.trimRoughness,
  });

  const carMatrices = cars.map((car) => {
    const matrix = carMatrix(car);
    return seat === undefined ? matrix : matrix.premultiply(seat(car.x, car.z));
  });
  const plates = parkedCarPlates(firstPlate + cars.length).slice(firstPlate);
  /** 每台車車牌上的字（已擺到各自的位置）；依 cars 的順序。 */
  const plateGeometries: BufferGeometry[] = [];
  /** 每台車在「它那一款」的 InstancedMesh 裡是第幾個，以及那一款的全部網格。 */
  const fadeParts: OccluderPart[][] = cars.map(() => []);

  for (const model of CAR_MODEL_IDS) {
    /** 這一款的車在 cars 裡的索引。 */
    const members = cars.flatMap((car, index) => (car.model === model ? [index] : []));
    if (members.length === 0) {
      continue;
    }
    const parts = createCarModelParts(model, detail, japan !== undefined);
    const onShow = model.startsWith('show_');
    const matrices = members.map((index) => carMatrices[index] ?? new Matrix4());
    // 每台車一個固定的亂數（黃金比例，前後台差得開）：車有多髒、座椅的顏色。展示車加 1：洗得乾乾淨淨、黑色的座椅。
    const seeds = new InstancedBufferAttribute(
      Float32Array.from(members, (index) => ((0.3 + index * 0.618034) % 1) + (onShow ? 1 : 0)),
      1,
    );
    const add = (name: string, geometry: BufferGeometry, material: Material): InstancedMesh => {
      geometry.setAttribute('carSeed', seeds);
      const mesh = instanced(geometry, material, matrices);
      mesh.name = `parkedCars:${model}:${name}`;
      // 各實例是 cars 裡的第幾台（警報燈的疊加層要對回是哪一台車）。
      mesh.userData.cars = members;
      group.add(mesh);
      members.forEach((car, instance) => fadeParts[car]?.push({ mesh, index: instance }));
      return mesh;
    };

    for (const part of PAINTED_PARTS) {
      const geometry = parts.body.get(part);
      if (geometry === undefined) {
        continue;
      }
      const mesh = add(part, geometry, paintMaterial);
      mesh.castShadow = part === 'paint';
      members.forEach((car, instance) => {
        const { paint, variant = 0 } = cars[car] ?? {};
        mesh.setColorAt(instance, parkedCarPaint(model, variant, paint)[part]);
      });
    }
    const rest = createRestGeometry(parts, japanese === undefined);
    // 前輪的方向：車頭往下坡的打向路緣（右），往上坡的打離路緣，煞車鬆了都會被路緣擋住。平地與不靠路緣的不打。
    rest.setAttribute('carSteer', new InstancedBufferAttribute(Float32Array.from(members, (index) => {
      const climb = -(carMatrices[index]?.elements[9] ?? 0);
      return cars[index]?.curbside === true && Math.abs(climb) > 0.01 ? -Math.sign(climb) * CURBED_WHEEL_RAD : 0;
    }), 1));
    // 車身各分區的幾何也留在 rest 網格上：警報燈的疊加層（effects/vehicleBeacons.ts）用裡面的燈組，不必把整款車再建一次。
    const body = add('rest', rest, onShow ? showMaterial : CAB_MODELS.has(model) ? cabMaterial : restMaterial);
    body.userData.body = parts.body;
    // 車斗、樹苗、車頂的板子，還有路邊車的亮黑飾板，不是烤漆，也要有影子。
    body.castShadow = parts.body.has('cargo');
    const windscreen = parts.body.get('windscreen');
    if (windscreen !== undefined) {
      add('windscreen', windscreen, createWindowGlass());
    }
    const blanks = parts.body.get('plate');
    members.forEach((car) => {
      const plate = japanese === undefined || blanks === undefined ? parts.plateText(plates[car] ?? '') : japanese.on(parts.plateFaces ?? japanPlateBoxes(blanks), car);
      const lettering = model === 'boxtruck' && japanese !== undefined ? mergeGeometries([plate, truckLivery((shape, cell) => japanese.on(shape, cars.length + cell))]) : plate;
      plateGeometries[car] = lettering.applyMatrix4(carMatrices[car] ?? new Matrix4());
    });
  }

  // 車牌的字：每台車自己的號碼，擺到各自的位置後全部併成一個網格（一個 draw call）。
  /** 每台車的字在合併後的網格裡佔幾個索引（沒有索引就是頂點數）。 */
  const plateCounts = plateGeometries.map(
    (geometry) => geometry.getIndex()?.count ?? geometry.getAttribute('position').count,
  );
  const plateGeometry = mergeGeometries(plateGeometries);
  const plateTexts: Mesh = new Mesh(plateGeometry, plateMaterial);
  // 某幾台車被淡成半透明時，它們車牌上的字不畫：用分組只畫其餘的車。沒有車被淡就不分組，與原本完全相同。
  const hiddenPlates = new Set<number>();
  const setPlateHidden = (index: number, hidden: boolean): void => {
    if (hidden) {
      hiddenPlates.add(index);
    } else {
      hiddenPlates.delete(index);
    }
    plateGeometry.clearGroups();
    if (hiddenPlates.size === 0) {
      plateTexts.material = plateMaterial;
      return;
    }
    let start = 0;
    plateCounts.forEach((count, car) => {
      if (!hiddenPlates.has(car)) {
        plateGeometry.addGroup(start, count, 0);
      }
      start += count;
    });
    plateTexts.material = [plateMaterial];
  };
  plateTexts.name = 'parkedCars:plateText';
  plateTexts.receiveShadow = true;
  plateTexts.userData.plates = plates;
  group.add(plateTexts);
  // 被撞的車晃動時，它車牌上的字跟著走（moveParkedCarPlate）：記下每台車的字從第幾個頂點開始、原本在哪裡。
  const plateStarts = [0];
  for (const geometry of plateGeometries) {
    plateStarts.push((plateStarts[plateStarts.length - 1] ?? 0) + geometry.getAttribute('position').count);
  }
  plateMovers.set(group, {
    positions: plateGeometry.getAttribute('position') as BufferAttribute,
    rest: Float32Array.from(plateGeometry.getAttribute('position').array),
    starts: plateStarts,
  });

  // 擋到跟車鏡頭時整台一起淡（烤漆、第二車色、rest）；車牌上的字藏起來。擋住鏡頭的範圍就是這款車的外框。
  registerOccluders(
    group,
    cars.map((car, index) => {
      const dims = carModelDimsM(car.model);
      return {
        boxes: [
          occluderBox(
            { x: car.x, y: car.y + dims.heightM / 2, z: car.z },
            { x: dims.widthM, y: dims.heightM, z: dims.lengthM },
            headingToRotationY(car.headingRad),
          ),
        ],
        parts: fadeParts[index] ?? [],
        setHidden: (hidden: boolean) => {
          setPlateHidden(index, hidden);
        },
      };
    }),
  );
  return group;
}

/** 一群停放的車車牌上的字：合併後的頂點、原本的位置、每台車從第幾個頂點開始（最後多一格 = 總數）。 */
interface PlateMover {
  readonly positions: BufferAttribute;
  readonly rest: Float32Array;
  readonly starts: readonly number[];
}

const plateMovers = new WeakMap<Group, PlateMover>();
const platePoint = new Vector3();

/**
 * 把第 car 台車車牌上的字擺到「原位再套上 matrix」（被撞的車晃動用；字全部併在一個網格裡，所以改的是那一段頂點）。
 * @param cars createParkedCars 的回傳值
 * @param matrix 從原位到現在位置的變換（群組的本地座標）；undefined = 放回原位
 */
export function moveParkedCarPlate(cars: Group, car: number, matrix: Matrix4 | undefined): void {
  const mover = plateMovers.get(cars);
  const start = mover?.starts[car];
  const end = mover?.starts[car + 1];
  if (mover === undefined || start === undefined || end === undefined) {
    return;
  }
  for (let vertex = start; vertex < end; vertex += 1) {
    platePoint.fromArray(mover.rest, vertex * 3);
    if (matrix !== undefined) {
      platePoint.applyMatrix4(matrix);
    }
    mover.positions.setXYZ(vertex, platePoint.x, platePoint.y, platePoint.z);
  }
  mover.positions.needsUpdate = true;
}
