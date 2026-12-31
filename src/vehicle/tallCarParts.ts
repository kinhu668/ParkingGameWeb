// 高車身日本車共用的小零件：後視鏡、雨刷、門把、頭燈裡的魚眼與導光圈。尺寸由各車自己給。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, merged, steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { createBead, type Look, type Skin } from './tallCarSkin';
import { createLip, createPad, disc, inset, roundedBox, sheetGeometry, weave, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

export type Side = 1 | -1;
type Point2 = readonly [number, number];

/** 右側畫好的輪廓換到某一側。 */
export const sided = (side: Side, outline: Outline): Outline => outline.map(([u, v]) => [side * u, v] as const);

/** 圓角的盒子（後視鏡的殼、車頂燈）：超橢球，roundness 1 是橢球、越小越方；繞一圈 around 段。levels：由下（−1）到上（1）取樣的緯度。 */
export function createPod(center: Point3, half: Point3, roundness: number, around: number, levels: readonly number[]): Sheet {
  const share = (value: number, power: number): number => Math.sign(value) * Math.abs(value) ** power;
  return weave(
    levels.map((level) =>
      steps(0, 2 * Math.PI, around).map((longitude): Corner => {
        const latitude = (level * Math.PI) / 2;
        const at = (power: number): Vector3 =>
          new Vector3(
            share(Math.cos(latitude), power) * share(Math.cos(longitude), power),
            share(Math.sin(latitude), power),
            share(Math.cos(latitude), power) * share(Math.sin(longitude), power),
          );
        return {
          at: at(roundness).multiply(new Vector3(...half)).add(new Vector3(...center)),
          normal: at(2 - roundness).divide(new Vector3(...half)).normalize(),
          u: longitude,
          v: latitude,
        };
      }),
    ),
  );
}

/** 雨刷：刀片躺在玻璃上，臂從轉軸斜斜地連到刀片中間。 */
export function createWiper(place: Place, pivot: Point2, [from, to]: readonly [Point2, Point2]): BufferGeometry {
  const middle: Point2 = [0.55 * from[0] + 0.45 * to[0], 0.55 * from[1] + 0.45 * to[1]];
  return merged([
    createBead(place, [from, middle, to], [[-0.007, 0.001], [-0.002, 0.014], [0.003, 0.014], [0.006, 0.001]]),
    createBead(place, [pivot, middle], [[-0.007, 0.006], [-0.003, 0.02], [0.005, 0.02], [0.008, 0.006]]),
  ]);
}

/** 鈑金上的一個圓淺碟：由邊緣平順地彎下去，光影是一圈漸層，不是一圈硬邊。 */
function fitDish(skin: Skin, u: number, v: number, radiusU: number, radiusV: number, depthM: number): void {
  const around = 12;
  const rings = [1, 0.8, 0.45, 0].map((share) =>
    [[u + share * radiusU, v] as const, ...disc(u, v, share * radiusU, share * radiusV, around)].map(([atU, atV], index): Corner => {
      const angleRad = (2 * Math.PI * index) / around;
      const at = new Vector3(...skin.place(atU, atV, -depthM * (1 - share ** 2) ** 2));
      const outward = new Vector3(...skin.place(u + Math.cos(angleRad) * 0.01, v + Math.sin(angleRad) * 0.01, 0)).sub(new Vector3(...skin.place(u, v, 0))).normalize();
      const slope = (4 * depthM * share * (1 - share ** 2)) / Math.min(radiusU, radiusV);
      return { at, normal: new Vector3(...skin.place(atU, atV, 1)).sub(new Vector3(...skin.place(atU, atV, 0))).addScaledVector(outward, -slope).normalize(), u: atU, v: atV };
    }),
  );
  skin.take(disc(u, v, radiusU, radiusV, around));
  skin.weld('paint', weave(rings));
}

/** 拉柄式門把：底下一個手伸得進去的淺碟，圓潤的一根橫桿跨在上面。 */
export function fitHandle(skin: Skin, u: number, v: number, look: Look = 'paint', lengthM = 0.19): void {
  const high = skin.detail === 'high';
  if (high) {
    fitDish(skin, u, v - 0.016, 0.42 * lengthM, 0.05, 0.02);
  }
  // 橫桿先在自己的座標裡做好（橫向、縱向、凸出多少），再擺到車門上。
  const at = (alongM: number, upM: number, proudM: number): Vector3 => new Vector3(...skin.place(u + alongM, v + upM, proudM));
  const [up, out] = [at(0, 0.02, 0).sub(at(0, -0.02, 0)).normalize(), at(0, 0, 1).sub(at(0, 0, 0))];
  const right = up.clone().cross(out);
  const turned = ({ x, y, z }: Vector3): Vector3 => right.clone().multiplyScalar(x).addScaledVector(up, y).addScaledVector(out, z);
  const bar = createPod([0, 0, 0.017], [lengthM / 2, 0.0145, 0.0165], 0.45, high ? 12 : 8, high ? [-0.9, -0.35, 0.35, 0.9] : [-0.85, 0.85]);
  skin.add(look, bar.map((corner) => ({ ...corner, at: turned(corner.at).add(at(0, 0, 0)), normal: turned(corner.normal) })));
}

/** 後視鏡的頭：一個圓潤的殼（底下一條黑的）、朝後的鏡面。at 是右側那一個的中心。 */
export function createMirrorHead(side: Side, at: Point3, half: Point3, shell: CarModelPart, detail: VehicleDetail, roundness = 0.56): Pieces {
  const high = detail === 'high';
  const [x, y, z] = [side * at[0], at[1], at[2]];
  const backZM = z + 0.62 * half[2];
  const onBack: Place = (u, v, proudM) => [u, v, backZM + proudM];
  const glass = roundedBox(x - 0.84 * half[0], x + 0.84 * half[0], y - 0.62 * half[1], y + 0.8 * half[1], 0.03, high ? 2 : 1);
  // 殼的背面是平的，鏡面裝在上面。
  const pod = (levels: readonly number[]) =>
    sheetGeometry(createPod([x, y, z], half, roundness, high ? 14 : 8, levels).map((corner) => (corner.at.z > backZM ? { ...corner, at: corner.at.clone().setZ(backZM) } : corner)));
  const pieces: Pieces = [
    [shell, pod(high ? [-0.4, 0, 0.3, 0.6, 0.85, 1] : [-0.4, 0, 0.6, 1])],
    ['trim', pod(high ? [-1, -0.8, -0.55, -0.4] : [-1, -0.7, -0.4])],
    ['chrome', sheetGeometry(createPad(onBack, glass, -0.003, 0.004, 0.002))],
  ];
  return high ? [...pieces, ['trim', sheetGeometry(createPad(onBack, inset(glass, -0.008), -0.003, 0.003, 0.004))]] : pieces;
}

/** 車門後視鏡：烤漆的殼，底下一隻腳連到車門。footXM 是腳碰到車門的地方。 */
export function createDoorMirror(side: Side, at: Point3, half: Point3, footXM: number, detail: VehicleDetail, roundness?: number): Pieces {
  return [
    ...createMirrorHead(side, at, half, 'paint', detail, roundness),
    ['trim', box([Math.abs(at[0] - footXM) + 0.03, 0.026, 0.07], [side * 0.5 * (at[0] + footXM), at[1] - 0.96 * half[1], at[2] - 0.005])],
  ];
}

/** 擾流板的一個斷面：從鈑金上長出來的地方、中間、尖端，以及底面收回到鈑金的哪裡。 */
export type RoofLipSection = readonly [root: Point3, knee: Point3, tip: Point3, seat: Point3];

/**
 * 車頂後緣的擾流板：上面順順地往後伸，底面收回後窗的上緣，底下是第三煞車燈。
 * at：離中線 xM 的斷面；reach 是那裡伸出來幾成（正中 1、兩端 0）。lampShare：煞車燈在底面上往前幾成的地方。
 */
export function createRoofLip(
  detail: VehicleDetail,
  { halfM, lipM, lampHalfM, lampShare = 0 }: { readonly halfM: number; readonly lipM: number; readonly lampHalfM: number; readonly lampShare?: number },
  at: (xM: number, reach: number) => RoofLipSection,
): Pieces {
  const sections = steps(-1, 1, detail === 'high' ? 12 : 6).map((share) => {
    const reach = Math.sqrt(1 - share ** 4);
    const [root, knee, tip, seat] = at(share * halfM, reach).map((point) => new Vector3(...point)) as [Vector3, Vector3, Vector3, Vector3];
    const top = (q: number): Point3 => root.clone().multiplyScalar((1 - q) ** 2).addScaledVector(knee, 2 * q * (1 - q)).addScaledVector(tip, q ** 2).toArray();
    const under = tip.clone().add(new Vector3(0, -lipM * reach, -0.4 * lipM * reach)).toArray();
    return { top: steps(0, 1, 3).map(top), lip: [tip.toArray(), under], under: [under, seat.toArray()] };
  });
  const sheet = (part: 'top' | 'lip' | 'under', outward: Point3): BufferGeometry => new FacetBuilder().grid(sections.map((section) => section[part]), outward).build();
  const [, , [, tipYM, tipZM], [, seatYM, seatZM]] = at(0, 1);
  const lampYM = tipYM - lipM - 0.004;
  const lampZM = tipZM - 0.4 * lipM - 0.012;
  return [
    ['paint', sheet('top', [0, 1, 0.3])],
    ['paint', sheet('lip', [0, -0.2, 1])],
    // 兩端伸出來的量是零，底面在那裡幾乎貼著後窗：朝向要往後多看一點才不會判反。
    ['trim', sheet('under', [0, -1, 1])],
    ['taillight', box([2 * lampHalfM, 0.016, 0.016], [0, lampYM + lampShare * (seatYM - lampYM), lampZM + lampShare * (seatZM - lampZM)])],
  ];
}

/** 頭燈裡的一盞魚眼：外面一圈鍍鉻的邊、導光圈、一階一階往裡收的燈碗、黑框裡的透鏡。depthM 是燈座的底離車身表面多深。 */
export function fitProjector(skin: Skin, [u, v]: Point2, radiusM: number, depthM: number): void {
  const high = skin.detail === 'high';
  const ring = (share: number): Outline => disc(u, v, share * radiusM, share * radiusM, high ? 20 : 8);
  const band = (look: Look, fromShare: number, fromM: number, toShare: number, toM: number): void => {
    skin.add(look, createLip(skin.place, ring(fromShare), ring(toShare), fromM - depthM, toM - depthM));
  };
  if (high) {
    band('headlight', 1, 0, 0.95, 0.008);
    band('headlight', 0.95, 0.008, 0.82, 0.006);
    band('chrome', 0.82, 0.006, 0.66, -0.008);
    band(0x26282a, 0.66, -0.008, 0.52, -0.012);
  }
  band('trim', high ? 0.52 : 0.9, high ? -0.008 : 0.003, 0.4, high ? -0.02 : 0.002);
  skin.add(high ? 'chrome' : 'headlight', createPad(skin.place, ring(0.42), -depthM - 0.018, -depthM + 0.004, 0.24 * radiusM));
}
