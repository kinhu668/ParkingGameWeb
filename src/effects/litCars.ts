// 晚上亮著燈的車（SitePlan.night.litCars）：燈罩亮起來、周圍一圈光暈、大燈在空氣裡打出一道光；停在路邊的雙黃燈一直閃。
// 照到地上與牆上的光已經算在場地光裡（props/siteNight.ts），這裡只有燈看起來亮著的樣子。純視覺。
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
const BRIGHTNESS = { hdr: 2.4, direct: 1 };
const GLOW = { hdr: 0.5, direct: 0.3 };
/** 別的車的燈朝前後照：從正上方只看得到一點點光暈。 */
const GLOW_FROM_ABOVE = 0.15;
/** 玩家自己的尾燈：平常、踩煞車時的光暈。 */
const TAIL_GLOW = { color: LENS.red.lit, sizeScale: 2, idle: 0.22, braking: 0.9 };
/** 雙黃燈：一次多久（秒）、亮的那一段佔多少。 */
const BLINK_S = 0.76;
const BLINK_ON = 0.55;

export interface LitCars {
  readonly root: Group;
  /** 雙黃燈閃到第幾秒；一開始是亮的。 */
  update(seconds: number): void;
  /** 被撞的車晃動時，燈罩跟著車身走。index 是障礙物索引；undefined = 回到原位。 */
  move(index: number, matrix: Matrix4 | undefined): void;
}

/** 停在 (x, z) 的那一台：車身的矩陣、燈罩的幾何、是第幾個障礙物（佈景的車沒有）。 */
function findCar({ x, z, lights }: LitCar, scene: Object3D): { matrix: Matrix4; lens: BufferGeometry; index: number | undefined } | undefined {
  const at = new Vector3();
  for (const mesh of scene.getObjectsByProperty('isInstancedMesh', true)) {
    const body = mesh.userData.body as ReadonlyMap<CarModelPart, BufferGeometry> | undefined;
    if (!(mesh instanceof InstancedMesh) || (body === undefined && mesh.name !== 'obstacle:delivery_van')) {
      continue;
    }
    for (let instance = 0; instance < mesh.count; instance += 1) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(instance, matrix);
      at.setFromMatrixPosition(matrix);
      if (Math.hypot(at.x - ftToM(x), at.z - ftToM(z)) < 0.15) {
        const pieces = LAMPS[lights].flatMap(([part, color, brightness]) => {
          const geometry = body?.get(part);
          return geometry === undefined ? [] : [litPiece(geometry, part, color, brightness, lights === 'braking')];
        });
        return {
          matrix,
          lens: body === undefined ? createDeliveryVanLampGeometry(LENS.amber) : mergeGeometries(pieces),
          index: (mesh.userData.obstacleIndices as readonly number[] | undefined)?.[instance],
        };
      }
    }
  }
  return undefined;
}

function createGlows(points: readonly GlowPoint[], hdr: boolean, fromAbove?: number): ReturnType<typeof createGlowMesh> {
  const glow = createGlowMesh(points.length, fromAbove);
  points.forEach(({ position, sizeM }, index) => {
    glow.geometry.getAttribute('glow').setXYZW(index, position.x, position.y, position.z, sizeM);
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
  const lenses = cars.flatMap((car) => {
    const found = findCar(car, scene);
    if (found === undefined) {
      return [];
    }
    const { matrix, lens, index } = found;
    const mesh = new Mesh(lens, material);
    // 只有顏色、沒有法線；底下車身的燈罩已經在環境光遮蔽那一遍裡。
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(matrix);
    root.add(mesh);
    const hazard = car.lights === 'hazard';
    lens.computeBoundingBox();
    (hazard ? blinking : steady).push(
      ...lampGlowPoints(lens).map((point) => ({ ...point, position: point.position.applyMatrix4(matrix) })),
    );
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
    return [{ mesh, matrix, index, hazard }];
  });

  const blinkingGlow = createGlows(blinking, hdr, GLOW_FROM_ABOVE);
  root.add(createGlows(steady, hdr, GLOW_FROM_ABOVE), blinkingGlow);
  const blinks = [blinkingGlow, ...lenses.filter(({ hazard }) => hazard).map(({ mesh }) => mesh)];

  if (shafts.air.strength > 0 && beams.length > 0) {
    const shape = headlightShaftShape(1);
    const mesh = new InstancedMesh(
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
    beams.forEach((beam, index) => {
      mesh.setMatrixAt(index, beam);
    });
    mesh.name = 'litCarBeams';
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
    root.add(mesh);
  }

  return {
    root,
    update(seconds) {
      const on = (seconds / BLINK_S) % 1 < BLINK_ON;
      for (const mesh of blinks) {
        mesh.visible = on;
      }
    },
    move(index, matrix) {
      for (const lens of lenses) {
        if (lens.index === index) {
          lens.mesh.matrix.copy(lens.matrix);
          if (matrix !== undefined) {
            lens.mesh.matrix.premultiply(matrix);
          }
          lens.mesh.matrixWorldNeedsUpdate = true;
        }
      }
    },
  };
}
