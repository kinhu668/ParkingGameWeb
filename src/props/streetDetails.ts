// 斜坡街道上的小東西（docs/web-c3r-plan.md 第 4 步）：電線桿與電線、有輪子的垃圾桶、人行道的接縫與髒污、樹穴。
// 純視覺：不進物理、不進碰撞。固定種子，單位是英尺（幾何交出去之前換成公尺）。
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM, mToFt } from '../core/units';
import type { BoundsFt } from '../level/collision';
import type { Terrain } from '../level/terrain';
import type { VehicleDetail } from '../render/quality';
import { SIDEWALK_FT, SIDEWALK_HEIGHT_FT, STREET_OVERRUN_FT } from './environmentLayout';
import { box, cylinder, roller } from './partShapes';
import { garageOf } from './victorianHouse';
import type { VictorianLot } from './victorianRow';

/** 地面上的一點（英尺，世界座標）。 */
export interface PointFt {
  readonly xFt: number;
  readonly zFt: number;
}

/** 路緣石的寬度：人行道的鋪面從這裡開始。 */
const PAVING_FROM_FT = 4;

const POLE = {
  spacingFt: 64,
  /** 離路緣多遠：在路燈那一排，兩盞路燈的中間。 */
  outFt: 5.4,
  heightFt: 35,
  color: 0x5a4636,
  armFt: 8,
  /** 橫擔的高度，與掛在上面的電線（沿著橫擔的位置）。 */
  armsFt: [33, 29],
  wiresAtFt: [-3.6, 0.9, 3.6],
  phoneFt: 24,
  phoneRadiusFt: 0.09,
  wireRadiusFt: 0.045,
  sagFt: 1.4,
  wireColor: 0x1d1d1f,
  /** 接到每一戶的線：釘在正面牆的多高、多深。 */
  houseHookFt: { y: 24, z: 11.4 },
} as const;

const BIN_COLORS = [0x23405e, 0x2f5a35, 0x2d2f31] as const;

/** 沿街的電線桿（北側）：腳下的位置。 */
export function polesAt(bounds: BoundsFt): PointFt[] {
  const fromX = bounds.minXFt - STREET_OVERRUN_FT;
  const count = Math.floor((bounds.maxXFt - bounds.minXFt + 2 * STREET_OVERRUN_FT) / POLE.spacingFt) + 1;
  return Array.from({ length: count }, (_, index) => ({
    xFt: fromX + index * POLE.spacingFt,
    zFt: bounds.minZFt - POLE.outFt,
  }));
}

/** 車庫的正前方（車道再寬一點）有 spots 裡的東西擋著，就不開車庫。 */
export function withClearDriveways(lots: readonly VictorianLot[], spots: readonly PointFt[]): VictorianLot[] {
  return lots.map((lot) => {
    const garage = garageOf(lot);
    if (garage === undefined) {
      return lot;
    }
    const driveX = lot.xFt + (lot.facingDeg === 180 ? -1 : 1) * garage.centerX;
    const blocked = spots.some(
      ({ xFt, zFt }) => Math.abs(xFt - driveX) < garage.widthFt / 2 + 1.5 && Math.abs(zFt - lot.zFt) < SIDEWALK_FT,
    );
    return blocked ? { ...lot, garage: false } : lot;
  });
}

/** 一條下垂的電線或鋼索：三角形截面的細管。 */
export function cable(from: Vector3, to: Vector3, radius: number, sag: number, segments: number): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const along = to.clone().sub(from).normalize();
  const side = along.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = side.clone().cross(along);
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    const center = from.clone().lerp(to, t);
    center.y -= 4 * sag * t * (1 - t);
    for (let corner = 0; corner < 3; corner += 1) {
      const angle = (corner / 3) * 2 * Math.PI;
      const point = center.clone().addScaledVector(side, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
      positions.push(point.x, point.y, point.z);
      if (index < segments) {
        const a = index * 3 + corner;
        const b = index * 3 + ((corner + 1) % 3);
        indices.push(a, a + 3, b, b, a + 3, b + 3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 有輪子的垃圾桶（回收、廚餘、垃圾），靠在擋土牆前的人行道上。本地座標同 victorianHouse.ts。 */
function wheeledBins(lot: VictorianLot): BufferGeometry[] {
  if (lot.kind !== 'house' || lot.groundSlope === 0 || (lot.variant * 23) % 1 > 0.55) {
    return [];
  }
  // 石階與車庫（或擋土牆的另一頭）中間。
  const entrySide = lot.groundSlope < 0 ? -1 : 1;
  const count = 1 + Math.floor((lot.variant * 41) % 2);
  return Array.from({ length: count }, (_, index) => {
    const x = entrySide * (lot.widthFt / 2 - 11.4 - index * 2.3);
    const ground = lot.groundFt - lot.baseFt + lot.groundSlope * x - Math.abs(lot.groundSlope);
    const color = BIN_COLORS[(index + Math.floor(lot.variant * 11)) % BIN_COLORS.length] ?? BIN_COLORS[0];
    return mergeGeometries([
      box(1.7, 3.3, 1.9, x, ground + 0.25, -1.5, color),
      box(1.95, 0.22, 2.2, x, ground + 3.55, -1.55, new Color(color).multiplyScalar(0.7).getHex()),
      roller(0.42, 1.9, x, ground + 0.42, -0.7, 0x151515),
    ]);
  });
}

/** 一根電線桿（公尺，原點在人行道的頂面）：每根是一個實例，擋到跟車鏡頭時才能單獨淡掉。 */
export function createPoleGeometry(): BufferGeometry {
  const scale = ftToM(1);
  return mergeGeometries([
    cylinder(0.4, 0.55, POLE.heightFt + 1, 0, -1, 0, POLE.color, 8),
    ...POLE.armsFt.map((y) => box(0.4, 0.4, POLE.armFt, 0.4, y, 0, POLE.color)),
    ...POLE.armsFt.flatMap((y) => POLE.wiresAtFt.map((z) => cylinder(0.12, 0.16, 0.4, 0.4, y + 0.4, z, 0x8c9a94, 5))),
    // 變壓器。
    cylinder(0.95, 0.95, 3, 1.4, 25.2, 0, 0x7c8285, 10),
  ]).scale(scale, scale, scale);
}

/** 電線桿的桿身佔的空間（英尺，照平地）：擋到鏡頭時整根一起淡。 */
export const POLE_SIZE_FT = { width: 1.1, height: POLE.heightFt } as const;

/** 全部的垃圾桶（世界座標，公尺）。 */
export function createBins(
  lots: readonly { readonly lot: VictorianLot; readonly matrix: Matrix4 }[],
): BufferGeometry {
  return mergeGeometries(lots.flatMap(({ lot, matrix }) => wheeledBins(lot).map((bin) => bin.applyMatrix4(matrix))));
}

/** 電線（世界座標，公尺）：沿街三條與一束電話線，再從每根桿子接到兩側最近的房子。 */
export function createWires(
  bounds: BoundsFt,
  terrain: Terrain,
  lots: readonly { readonly lot: VictorianLot; readonly matrix: Matrix4 }[],
  detail: VehicleDetail,
): BufferGeometry {
  const segments = detail === 'low' ? 5 : 10;
  const scale = ftToM(1);
  const poles = polesAt(bounds).map(({ xFt, zFt }) =>
    new Vector3(xFt, mToFt(terrain.heightAt(ftToM(xFt), ftToM(zFt))) + SIDEWALK_HEIGHT_FT, zFt),
  );
  const wires: BufferGeometry[] = [];
  const at = (pole: Vector3, x: number, y: number, z: number): Vector3 => pole.clone().add(new Vector3(x, y, z));
  poles.slice(1).forEach((pole, index) => {
    const previous = poles[index] ?? pole;
    for (const z of POLE.wiresAtFt) {
      const y = POLE.armsFt[0] + 0.8;
      wires.push(cable(at(previous, 0.4, y, z), at(pole, 0.4, y, z), POLE.wireRadiusFt, POLE.sagFt, segments));
    }
    wires.push(
      cable(at(previous, 0, POLE.phoneFt, 0.6), at(pole, 0, POLE.phoneFt, 0.6), POLE.phoneRadiusFt, POLE.sagFt * 1.3, segments),
    );
  });
  const hooks = lots
    .filter(({ lot }) => lot.kind === 'house' && lot.groundSlope !== 0)
    .map(({ matrix }) =>
      new Vector3(0, POLE.houseHookFt.y, POLE.houseHookFt.z).applyMatrix4(matrix).multiplyScalar(1 / scale),
    );
  for (const pole of poles) {
    for (const north of [true, false]) {
      hooks
        .filter((hook) => hook.z < pole.z === north && Math.abs(hook.x - pole.x) < POLE.spacingFt / 2)
        .sort((a, b) => Math.abs(a.x - pole.x) - Math.abs(b.x - pole.x))
        .slice(0, north ? 2 : 1)
        .forEach((hook) => {
          wires.push(cable(at(pole, 0.4, POLE.armsFt[1] + 0.8, 0), hook, POLE.wireRadiusFt, 1, segments));
        });
    }
  }
  return mergeGeometries(wires).scale(scale, scale, scale);
}

/** 貼在人行道上的半透明圖案：每個頂點一個顏色與透明度。 */
class Paving {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly paint = new Color();

  /** 一個凸多邊形；沿著它的點給透明度。點的順序從上面看是逆時針（+Z 朝下看時）。 */
  fan(points: readonly (readonly [x: number, z: number, alpha: number])[], color: number, lift = 0): void {
    const first = this.positions.length / 3;
    this.paint.setHex(color);
    for (const [x, z, alpha] of points) {
      this.positions.push(x, SIDEWALK_HEIGHT_FT + 0.02 + lift, z);
      this.colors.push(this.paint.r, this.paint.g, this.paint.b, alpha);
    }
    for (let index = 1; index + 1 < points.length; index += 1) {
      this.indices.push(first, first + index, first + index + 1);
    }
  }

  /** 矩形；alpha0 是 z0 那一邊、alpha1 是 z1 那一邊的透明度。 */
  rect(x0: number, x1: number, z0: number, z1: number, color: number, alpha0: number, alpha1 = alpha0, lift = 0): void {
    const [near, far, nearAlpha, farAlpha] = z0 < z1 ? [z0, z1, alpha0, alpha1] : [z1, z0, alpha1, alpha0];
    this.fan([[x0, far, farAlpha], [x1, far, farAlpha], [x1, near, nearAlpha], [x0, near, nearAlpha]], color, lift);
  }

  /** 不規則的一塊污漬：中間最深、邊緣淡掉。 */
  blot(x: number, z: number, radius: number, color: number, alpha: number, rng: Rng, corners: number): void {
    const rim = Array.from({ length: corners }, (_, index): [number, number, number] => {
      const angle = (-index / corners) * 2 * Math.PI;
      const reach = radius * (0.65 + 0.5 * rng());
      return [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach, 0];
    });
    const [start] = rim;
    if (start !== undefined) {
      this.fan([[x, z, alpha], ...rim, start], color);
    }
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    const normals = this.positions.map((_, index) => (index % 3 === 1 ? 1 : 0));
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 4));
    geometry.setIndex(this.indices);
    const scale = ftToM(1);
    return geometry.scale(scale, scale, scale);
  }
}

/**
 * 人行道的接縫、車道、牆腳與路緣的積灰、污漬與口香糖、樹穴。照平地的高度（公尺），由外面跟著坡面剪切。
 * @param trees 行道樹的位置
 */
export function createPavingDetails(
  bounds: BoundsFt,
  lots: readonly VictorianLot[],
  trees: readonly PointFt[],
  detail: VehicleDetail,
  seed: number,
): BufferGeometry {
  const rng = createRng(seed);
  const paving = new Paving();
  const fromX = bounds.minXFt - STREET_OVERRUN_FT;
  const toX = bounds.maxXFt + STREET_OVERRUN_FT;
  for (const [curbZ, away] of [[bounds.minZFt, -1], [bounds.maxZFt, 1]] as const) {
    const z = (out: number): number => curbZ + away * out;
    const outside = trees.filter((tree) => Math.sign(tree.zFt - curbZ) === away);
    for (const lot of lots.filter(({ groundSlope, zFt }) => groundSlope !== 0 && Math.sign(zFt - curbZ) === away)) {
      const garage = garageOf(lot);
      if (garage === undefined) {
        continue;
      }
      // 車道：新一點的水泥，兩邊各一道切縫，中間滴了機油。北側的本地 +X 是世界的 −X。
      const x = lot.xFt + (lot.facingDeg === 180 ? -1 : 1) * garage.centerX;
      const half = garage.widthFt / 2;
      paving.rect(x - half, x + half, z(PAVING_FROM_FT), z(SIDEWALK_FT), 0x8d8b86, 0.55);
      for (const side of [-1, 1]) {
        paving.rect(x + side * half - 0.07, x + side * half + 0.07, z(PAVING_FROM_FT), z(SIDEWALK_FT), 0x2b2925, 0.6);
        paving.rect(x + side * 2.6 - 0.5, x + side * 2.6 + 0.5, z(PAVING_FROM_FT), z(SIDEWALK_FT), 0x26241f, 0.3, 0.16);
      }
      paving.blot(x + rng() - 0.5, z(9 + 3 * rng()), 1.4, 0x14120f, 0.6, rng, 9);
    }
    // 每 5 ft 一道橫縫，中間一道縱縫。
    for (let x = fromX; x <= toX; x += 5) {
      paving.rect(x - 0.05, x + 0.05, z(PAVING_FROM_FT), z(SIDEWALK_FT), 0x2b2925, 0.42);
    }
    paving.rect(fromX, toX, z(8.95), z(9.05), 0x2b2925, 0.42);
    paving.rect(fromX, toX, z(12.2), z(SIDEWALK_FT), 0x2a261f, 0, 0.45);
    paving.rect(fromX, toX, z(PAVING_FROM_FT), z(5.6), 0x2a261f, 0.3, 0);
    const stains = detail === 'low' ? 26 : 60;
    for (let index = 0; index < stains; index += 1) {
      const x = fromX + (toX - fromX) * rng();
      paving.blot(x, z(5 + 8 * rng()), 0.5 + 1.6 * rng() * rng(), 0x2b2620, 0.12 + 0.25 * rng(), rng, 9);
      if (detail === 'high') {
        // 踩扁的口香糖。
        for (let gum = 0; gum < 3; gum += 1) {
          paving.blot(x + 8 * (rng() - 0.5), z(5 + 8 * rng()), 0.11, 0x1b1a19, 0.9, rng, 5);
        }
      }
    }
    for (const { xFt, zFt } of outside) {
      // 樹穴：一圈磚邊，裡面是土。
      paving.rect(xFt - 2.1, xFt + 2.1, zFt - 1.9, zFt + 1.9, 0x7a5546, 1, 1, 0.02);
      paving.rect(xFt - 1.75, xFt + 1.75, zFt - 1.55, zFt + 1.55, 0x3a2c20, 1, 1, 0.04);
    }
  }
  return paving.geometry();
}
