// 亮著燈的車（SitePlan.litCars）：燈罩亮起來、周圍一圈光暈、大燈在空氣裡打出一道光；停在路邊的雙黃燈一直閃。
// 照到地上與牆上的光已經算在場地光裡（props/siteLamps.ts），這裡只有燈看起來亮著的樣子。純視覺。
import {
  Box3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import type { LampMotion } from '../level/alarm';
import { createLitLensMaterial } from '../materials/carFinish';
import { LENS, createDeliveryVanLampGeometry } from '../props/deliveryVan';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { createShaftGeometry, createShaftMaterial, type ShaftSetup } from '../render/lightShaft';
import { HEADLIGHT_CONFIG } from '../render/renderConfig';
import type { LitCar } from '../sites/sitePlan';
import { headlightShaftShape } from '../vehicle/carHeadlights';
import type { CarMesh } from '../vehicle/carMesh';
import type { CarModelPart } from '../vehicle/carModelParts';
import { createGlowMesh, lampGlowPoints, litPiece, type GlowPoint } from './vehicleBeacons';

/** 每一種亮法：哪些燈組、什麼顏色、多亮（1 = 一般的燈罩）。 */
const LAMPS: Readonly<Record<LitCar['lights'], readonly (readonly [CarModelPart, number, number])[]>> = {
  driving: [
    ['headlight', LENS.head.lit, 5],
    ['taillight', LENS.red.lit, 0.2],
  ],
  braking: [
    ['headlight', LENS.head.lit, 5],
    ['taillight', LENS.red.lit, 0.6],
  ],
  // 美國的車後面多半沒有琥珀色的燈，閃的是紅色的尾燈。
  hazard: [
    ['indicator', LENS.amber.lit, 1.3],
    ['taillight', LENS.red.lit, 0.6],
  ],
};
/** 日本計程車的車頂燈（車款的 accent 分區）：上路時亮著，四面都看得到。 */
const ROOF_LAMP = { model: 'jptaxi', color: 0xfff1cf, brightness: 0.7, glowM: 0.55 };
const BRIGHTNESS = { hdr: 2.4, direct: 1 };
const GLOW = { hdr: 0.5, direct: 0.3 };
/** 別的車的燈朝前後照：從正上方只看得到一點點光暈。 */
const GLOW_FROM_ABOVE = 0.15;
/** 玩家自己的尾燈：平常、踩煞車時的光暈。 */
const TAIL_GLOW = { color: LENS.red.lit, sizeScale: 2, idle: 0.22, braking: 0.9 };
/** 雙黃燈：一次多久（秒）、亮的那一段佔多少。 */
const BLINK_S = 0.76;
const BLINK_ON = 0.55;
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

export interface LitCars {
  readonly root: Group;
  /** 每幀呼叫。雙黃燈閃到第幾秒（一開始是亮的；減少動態效果時一直亮著）；擋住鏡頭、正淡著的那一台連燈一起藏起來。 */
  update(seconds: number, motion: LampMotion): void;
  /** 被撞的車晃動時，燈罩跟著車身走。index 是障礙物索引；undefined = 回到原位。 */
  move(index: number, matrix: Matrix4 | undefined): void;
}

interface FoundCar {
  /** 畫車身的是哪個網格的第幾個實例。 */
  readonly body: InstancedMesh;
  readonly instance: number;
  readonly matrix: Matrix4;
  readonly lens: BufferGeometry;
  readonly roofLamp: BufferGeometry | undefined;
  /** 是第幾個障礙物（佈景的車沒有）。 */
  readonly index: number | undefined;
}

/** 停在 (x, z) 的那一台。 */
function findCar({ x, z, lights }: LitCar, scene: Object3D): FoundCar | undefined {
  const at = new Vector3();
  for (const mesh of scene.getObjectsByProperty('isInstancedMesh', true)) {
    const parts = mesh.userData.body as ReadonlyMap<CarModelPart, BufferGeometry> | undefined;
    if (!(mesh instanceof InstancedMesh) || (parts === undefined && mesh.name !== 'obstacle:delivery_van')) {
      continue;
    }
    for (let instance = 0; instance < mesh.count; instance += 1) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(instance, matrix);
      at.setFromMatrixPosition(matrix);
      if (Math.hypot(at.x - ftToM(x), at.z - ftToM(z)) < 0.15) {
        const pieces = LAMPS[lights].flatMap(([part, color, brightness]) => {
          const geometry = parts?.get(part);
          return geometry === undefined ? [] : [litPiece(geometry, part, color, brightness, lights === 'braking')];
        });
        return {
          body: mesh,
          instance,
          matrix,
          lens: parts === undefined ? createDeliveryVanLampGeometry(LENS.amber) : mergeGeometries(pieces),
          roofLamp: mesh.name === `parkedCars:${ROOF_LAMP.model}:rest` ? parts?.get('accent') : undefined,
          index: (mesh.userData.obstacleIndices as readonly number[] | undefined)?.[instance],
        };
      }
    }
  }
  return undefined;
}

function roofGlow(lamp: BufferGeometry): GlowPoint {
  lamp.computeBoundingBox();
  const position = (lamp.boundingBox ?? new Box3()).getCenter(new Vector3());
  return { position, aim: new Vector3(), sizeM: ROOF_LAMP.glowM, color: new Color(ROOF_LAMP.color).multiplyScalar(ROOF_LAMP.brightness) };
}

function createGlows(points: readonly GlowPoint[], hdr: boolean, fromAbove?: number): ReturnType<typeof createGlowMesh> {
  const glow = createGlowMesh(points.length, fromAbove);
  points.forEach(({ position, aim, sizeM }, index) => {
    glow.geometry.getAttribute('glow').setXYZW(index, position.x, position.y, position.z, sizeM);
    glow.geometry.getAttribute('aim').setXYZ(index, aim.x, aim.y, aim.z);
  });
  tintGlows(glow, points, hdr ? GLOW.hdr : GLOW.direct);
  glow.geometry.instanceCount = points.length;
  glow.visible = true;
  return glow;
}

function tintGlows(glow: Mesh, points: readonly GlowPoint[], brightness: number): void {
  const tint = glow.geometry.getAttribute('tint');
  points.forEach(({ color }, index) => {
    tint.setXYZ(index, color.r * brightness, color.g * brightness, color.b * brightness);
  });
  tint.needsUpdate = true;
}

export interface TailGlow {
  /** 掛在車上。 */
  readonly root: Mesh;
  show(braking: boolean): void;
}

/** 玩家的車：左右尾燈各一圈紅暈。中間的第三煞車燈不算。 */
export function createTailGlow(car: CarMesh, hdr: boolean): TailGlow {
  const sides = [new Box3(), new Box3()] as const;
  const at = new Vector3();
  car.root.updateWorldMatrix(true, true);
  const toCar = car.root.matrixWorld.clone().invert();
  car.root.traverse((part) => {
    if (part instanceof Mesh && part.material === car.taillightMaterial) {
      const position = (part.geometry as BufferGeometry).getAttribute('position');
      for (let vertex = 0; vertex < position.count; vertex += 1) {
        at.fromBufferAttribute(position, vertex).applyMatrix4(part.matrixWorld).applyMatrix4(toCar);
        if (Math.abs(at.x) > 0.25) {
          sides[at.x < 0 ? 0 : 1].expandByPoint(at);
        }
      }
    }
  });
  // 有的車只有一邊的保險桿上多一顆霧燈：兩邊都照燈比較少的那一邊。
  const size = sides.map((box) => box.getSize(new Vector3())).reduce((a, b) => (a.x * a.y < b.x * b.y ? a : b));
  const { x, y, z } = sides.map((box) => box.getCenter(new Vector3())).reduce((a, b) => (a.y > b.y ? a : b));
  const points = [-1, 1].map((side): GlowPoint => ({
    position: new Vector3(side * Math.abs(x), y, z),
    aim: new Vector3(0, 0, 1),
    sizeM: Math.max(size.x, size.y) * TAIL_GLOW.sizeScale,
    color: new Color(TAIL_GLOW.color),
  }));
  const root = createGlows(points, hdr);
  const brightness = hdr ? GLOW.hdr : GLOW.direct;
  tintGlows(root, points, brightness * TAIL_GLOW.idle);
  return {
    root,
    show(braking) {
      tintGlows(root, points, brightness * (braking ? TAIL_GLOW.braking : TAIL_GLOW.idle));
    },
  };
}

/**
 * @param scene 停放的車（佈景的、障礙物的）都已經在裡面；這個畫質沒畫出來的車就沒有燈
 * @param hdr 這個級別是不是走高動態範圍的後製鏈
 */
export function createLitCars(cars: readonly LitCar[], scene: Object3D, hdr: boolean, shafts: ShaftSetup): LitCars {
  const root = new Group();
  root.name = 'litCars';
  const brightness = hdr ? BRIGHTNESS.hdr : BRIGHTNESS.direct;
  const material = createLitLensMaterial();
  material.color.setScalar(brightness);
  const steady: GlowPoint[] = [];
  const blinking: GlowPoint[] = [];
  const beams: Matrix4[] = [];
  const lit = cars.flatMap((car) => {
    const found = findCar(car, scene);
    if (found === undefined) {
      return [];
    }
    const { matrix, lens, roofLamp } = found;
    const mesh = new Mesh(roofLamp === undefined ? lens : mergeGeometries([lens, litPiece(roofLamp, 'accent', ROOF_LAMP.color, ROOF_LAMP.brightness)]), material);
    // 只有顏色、沒有法線；底下車身的燈罩已經在環境光遮蔽那一遍裡。
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(matrix);
    root.add(mesh);
    const hazard = car.lights === 'hazard';
    lens.computeBoundingBox();
    const points = [...lampGlowPoints(lens), ...(roofLamp === undefined ? [] : [roofGlow(roofLamp)])].map((point) => ({
      ...point,
      position: point.position.applyMatrix4(matrix),
      aim: point.aim.transformDirection(matrix),
    }));
    const firstPoint = (hazard ? blinking : steady).push(...points) - points.length;
    const beam = beams.length;
    if (!hazard) {
      // 光柱的幾何沿本地 −Y：轉成朝車頭、略往下。
      const noseM = lens.boundingBox?.min.z ?? 0;
      beams.push(
        new Matrix4()
          .makeRotationX(Math.PI / 2 - HEADLIGHT_CONFIG.shaft.pitchDownRad)
          .setPosition(0, ftToM(2.2), noseM - HEADLIGHT_CONFIG.shaft.aheadOfNoseM)
          .premultiply(matrix),
      );
    }
    return [{ ...found, mesh, hazard, points, firstPoint, beam, faded: false }];
  });

  const steadyGlow = createGlows(steady, hdr, GLOW_FROM_ABOVE);
  const blinkingGlow = createGlows(blinking, hdr, GLOW_FROM_ABOVE);
  root.add(steadyGlow, blinkingGlow);

  let shaft: InstancedMesh | undefined;
  if (shafts.air.strength > 0 && beams.length > 0) {
    const shape = headlightShaftShape(1);
    shaft = new InstancedMesh(
      createShaftGeometry(shape, shafts.quality.radialSegments),
      createShaftMaterial(
        shape,
        HEADLIGHT_CONFIG.color,
        hdr ? HEADLIGHT_CONFIG.shaft.brightness.hdr : HEADLIGHT_CONFIG.shaft.brightness.direct,
        shafts.air,
        shafts.quality,
        shafts.depth,
      ),
      beams.length,
    );
    for (const [index, beam] of beams.entries()) {
      shaft.setMatrixAt(index, beam);
    }
    shaft.name = 'litCarBeams';
    shaft.userData[SKIP_AMBIENT_OCCLUSION] = true;
    root.add(shaft);
  }

  /** 擋住鏡頭的車淡成半透明時，畫的是替身、實例縮成零（render/occlusionFade.ts）：光暈與光柱跟著收起來。 */
  const followFade = (car: (typeof lit)[number]): void => {
    const faded = car.body.instanceMatrix.array[16 * car.instance + 5] === 0;
    if (faded === car.faded) {
      return;
    }
    car.faded = faded;
    const glow = (car.hazard ? blinkingGlow : steadyGlow).geometry.getAttribute('glow');
    car.points.forEach(({ sizeM }, offset) => glow.setW(car.firstPoint + offset, faded ? 0 : sizeM));
    glow.needsUpdate = true;
    const beam = beams[car.beam];
    if (!car.hazard && shaft !== undefined && beam !== undefined) {
      shaft.setMatrixAt(car.beam, faded ? HIDDEN : beam);
      shaft.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    root,
    update(seconds, motion) {
      const on = motion !== 'flash' || (seconds / BLINK_S) % 1 < BLINK_ON;
      blinkingGlow.visible = on;
      for (const car of lit) {
        followFade(car);
        car.mesh.visible = !car.faded && (on || !car.hazard);
      }
    },
    move(index, matrix) {
      for (const car of lit) {
        if (car.index === index) {
          car.mesh.matrix.copy(car.matrix);
          if (matrix !== undefined) {
            car.mesh.matrix.premultiply(matrix);
          }
          car.mesh.matrixWorldNeedsUpdate = true;
        }
      }
    },
  };
}
