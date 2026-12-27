// 3-1 防火巷的地面與放在巷子裡的東西：接到人行道的水泥斜坡、中間的水溝與集水井、補過的柏油，
// 巷口三根擋車的鐵柱，靠牆的垃圾子車、紙箱、棧板與員工抽菸坐的椅子。都比 20 ft 低，早上的太陽才照得進停車的那半層。
// 座標是關卡的 x、z；y = 0 是人行道的頂面，巷子的地面在 ALLEY_Y。
import { Vector3, type BufferGeometry } from 'three';
import { blot, smear, type AlleyParts } from './alleyKit';
import { solid, type Shop, type Spot } from './nightNorthKit';
import { emblem } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import { crate, spread } from './plazaStores';
import { ALLEY_Y } from './publicStreetAlley';
import { plate } from './publicStreetKit';
import { disc, tube } from './storefrontKit';
import { wire } from './wires';

/** 巷子兩旁的牆。 */
const [LEFT, RIGHT, BACK, FRONT] = [33.1, 55.9, -75, 90] as const;
/** 水溝的中心線。 */
const GUTTER_X = 44.6;

/** 地面：斜坡、水溝、集水井、補過的柏油與黑色的填縫、水漬。每一層差 0.03 ft 以上。 */
function ground({ parts, low, rng }: Shop): void {
  const concrete = 0xa8a396;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const foot = 82.5;
  // 斜坡三塊，中間那塊壓得比較髒。
  const cuts = [34.1, 41.2, 48.4, RIGHT];
  parts.stone.push(
    polygons(
      cuts.slice(0, -1).map((x, index) => [at(x + 0.03, ALLEY_Y + 0.03, foot), at(x + 0.03, 0, FRONT + 0.02), at((cuts[index + 1] ?? x) - 0.03, 0, FRONT + 0.02), at((cuts[index + 1] ?? x) - 0.03, ALLEY_Y + 0.03, foot)]),
      [concrete, shade(concrete, 0.86), shade(concrete, 0.95)],
    ),
  );
  // 水溝：一段一段的水泥，中間低一點用深色的水痕表示。
  const joints = spread(BACK, foot - 0.1, low ? 5 : 16);
  parts.stone.push(
    ...joints.slice(0, -1).map((z, index) => plate([[GUTTER_X - 1.4, z + 0.04], [GUTTER_X - 1.4, (joints[index + 1] ?? z) - 0.04], [GUTTER_X + 1.4, (joints[index + 1] ?? z) - 0.04], [GUTTER_X + 1.4, z + 0.04]], ALLEY_Y + 0.05, shade(concrete, 0.72 + 0.16 * rng()), 'up')),
  );
  for (const z of [52, -24]) {
    parts.metal.push(plate([[GUTTER_X - 1.1, z - 1.1], [GUTTER_X - 1.1, z + 1.1], [GUTTER_X + 1.1, z + 1.1], [GUTTER_X + 1.1, z - 1.1]], ALLEY_Y + 0.08, 0x17181a, 'up'));
    for (const x of low ? [] : spread(GUTTER_X - 1, GUTTER_X + 0.88, 7)) {
      parts.metal.push(plate([[x, z - 1.05], [x, z + 1.05], [x + 0.13, z + 1.05], [x + 0.13, z - 1.05]], ALLEY_Y + 0.11, 0x5a5650, 'up'));
    }
  }
  // 補過的柏油，與沿著裂縫灌的瀝青。
  const patch = (outline: readonly Spot[], color: number): BufferGeometry => plate(outline, ALLEY_Y + 0.04, color, 'up');
  parts.gravel.push(patch([[35, 58], [35.2, 71.5], [41.6, 71.2], [41.4, 58.3]], 0x4a4a4b), patch([[48.4, 18], [48.2, 33.6], [54.4, 33.8], [54.6, 18.4]], 0x57554f), patch([[34.6, -40], [34.4, -22], [40.4, -22.4], [40.6, -39.6]], 0x444445));
  /** 灌縫：沿著裂縫歪歪扭扭地走，寬窄不一；都是往車庫後面（−Z）走，兩側直接往左右撐開就好。 */
  const seam = (points: readonly Spot[]): void => {
    const path = points.flatMap(([x, z], index) => {
      const [nextX, nextZ] = points[index + 1] ?? [x, z];
      return (index === points.length - 1 ? [0] : [0, 0.3, 0.66]).map((t) => [x + (nextX - x) * t + (t === 0 ? 0 : (rng() - 0.5) * 0.9), z + (nextZ - z) * t, 0.05 + 0.07 * rng()] as const);
    });
    parts.matte.push(
      polygons(
        path.slice(1).map(([bx, bz, bw], index) => {
          const [ax, az, aw] = path[index] ?? [bx, bz, bw];
          return [at(ax - aw, ALLEY_Y + 0.05, az), at(ax + aw, ALLEY_Y + 0.05, az), at(bx + bw, ALLEY_Y + 0.05, bz), at(bx - bw, ALLEY_Y + 0.05, bz)];
        }),
        0x232222,
      ),
    );
  };
  if (!low) {
    seam([[50.6, 78], [49.4, 70], [51.2, 62], [50.2, 55], [52, 47]]);
    seam([[37.4, 44], [39, 38], [38, 31], [40.2, 24], [39.4, 14]]);
    seam([[52.6, 6], [51, -2], [52.2, -11]]);
  }
  // 水溝裡的濕、子車滴的、牆腳的髒。
  parts.stains.push(
    smear([GUTTER_X - 0.6, GUTTER_X + 0.6], [BACK + 1, foot - 1], ALLEY_Y + 0.13, 0.62, 0.45),
    smear([LEFT + 0.4, LEFT + 2.4], [-60, 78], ALLEY_Y + 0.09, 0.34, 0.9),
    smear([RIGHT - 2.6, RIGHT], [-60, 80], ALLEY_Y + 0.09, 0.42, 1.1),
    blot(49.6, 71, 2.6, ALLEY_Y + 0.12, 0.6, rng),
    blot(43, 26, 3.1, ALLEY_Y + 0.12, 0.5, rng),
    ...(low ? [] : [blot(46.8, 82, 1.5, ALLEY_Y + 0.3, 0.36, rng), blot(38.6, -6, 2.2, ALLEY_Y + 0.12, 0.45, rng), blot(50, -34, 2.6, ALLEY_Y + 0.12, 0.5, rng)]),
  );
}

/** 垃圾子車：前低後高的箱子、側面的壓紋、兩片塑膠蓋（一片掀開一點）、給垃圾車叉起來的方管、腳輪。背靠東牆。 */
function dumpster(parts: AlleyParts, z0: number, z1: number, paint: number, low: boolean): void {
  const [back, front, foot] = [55.2, 50.9, ALLEY_Y + 0.55];
  const [high, lowSide] = [foot + 5, foot + 3.9];
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  parts.metal.push(
    polygons(
      [
        [at(front, foot, z0), at(front, foot, z1), at(front - 0.35, lowSide, z1), at(front - 0.35, lowSide, z0)],
        [at(front, foot, z1), at(back, foot, z1), at(back, high, z1), at(front - 0.35, lowSide, z1)],
        [at(back, foot, z0), at(front, foot, z0), at(front - 0.35, lowSide, z0), at(back, high, z0)],
        [at(back, foot, z1), at(back, foot, z0), at(back, high, z0), at(back, high, z1)],
        // 蓋子掀開的地方看得到裡面：背板與靠裡側的那一片。
        [at(back - 0.06, foot, z0), at(back - 0.06, foot, z1), at(back - 0.06, high, z1), at(back - 0.06, high, z0)],
        [at(front, foot, z0 + 0.06), at(back, foot, z0 + 0.06), at(back, high, z0 + 0.06), at(front - 0.35, lowSide, z0 + 0.06)],
      ],
      [paint, shade(paint, 0.92), shade(paint, 0.92), paint, shade(paint, 0.4), shade(paint, 0.4)],
    ),
    ...(low ? [] : spread(z0 + 0.9, z1 - 0.9, 5).map((z) => only(block(front - 0.42, front + 0.1, foot + 0.4, lowSide - 0.5, z - 0.08, z + 0.08, shade(paint, 1.12)), 'left', 'front', 'back', 'up'))),
    // 方管與上緣的一圈角鐵。
    ...[z0, z1].map((z) => block(front + 0.4, back - 0.5, foot + 1.9, foot + 2.45, z - 0.26, z + 0.26, shade(paint, 0.8))),
    block(front - 0.5, front - 0.25, lowSide - 0.22, lowSide, z0 - 0.05, z1 + 0.05, shade(paint, 0.85)),
  );
  // 蓋子：左邊那片蓋著，右邊那片被紙箱頂起來。
  const middle = (z0 + z1) / 2;
  for (const [a, b, lift] of [[z0, middle - 0.04, 0.05], [middle + 0.04, z1, 1.05]] as const) {
    const lid = [at(front - 0.5, lowSide + lift, a), at(front - 0.5, lowSide + lift, b), at(back, high + 0.06, b), at(back, high + 0.06, a)];
    parts.matte.push(polygons([lid, [...lid].reverse().map((point) => point.clone().add(at(0, -0.06, 0)))], [0x26282a, 0x161718]));
  }
  if (!low) {
    parts.matte.push(crate(front + 0.1, front + 2, lowSide - 0.8, lowSide + 0.75, middle + 0.6, z1 - 0.5, 0xa5814f), only(block(front + 0.1, front + 2, lowSide - 0.8, lowSide + 0.75, middle + 0.6, z1 - 0.5, 0xa5814f), 'left', 'back'));
  }
  parts.trim.push(...[z0 + 0.6, z1 - 0.6].flatMap((z) => [front + 0.5, back - 0.6].map((x) => tube(0.26, 0.26, 0.18, 0, 0, 0, 0x1c1d1e, low ? 5 : 9).rotateX(Math.PI / 2).translate(x, foot - 0.29, z))));
}

/** 棧板：三根墊木、上面一條一條的板子，靠著牆立起來；另外兩塊平放（low 沒有）。 */
function pallets(parts: AlleyParts, low: boolean): void {
  const wood = 0xa98a5f;
  const flat = (x: number, y: number, z: number, tone: number): BufferGeometry[] => [
    ...[0, 1.5, 3].map((dz) => crate(x, x + 3.4, y, y + 0.32, z + dz, z + dz + 0.3, shade(wood, 0.7 * tone))),
    ...spread(x, x + 2.95, low ? 3 : 5).map((left, index) => crate(left, left + 0.45, y + 0.32, y + 0.4, z, z + 3.3, shade(wood, tone * (0.92 + 0.06 * (index % 3))))),
  ];
  if (!low) {
    parts.trim.push(...flat(51.6, ALLEY_Y, 41, 1), ...flat(51.8, ALLEY_Y + 0.42, 41.2, 0.88));
  }
  // 靠牆立著的那一塊：先平放做好，再往牆邊扳起來。
  parts.trim.push(...flat(-1.7, 0, -1.65, 0.96).map((piece) => piece.rotateZ(1.33).translate(54.5, ALLEY_Y + 1.7, 48)));
}

/** 紙箱、牛奶箱、折疊椅與裝菸蒂的油漆桶：後門出來的那個角落。 */
function backDoorCorner(parts: AlleyParts, low: boolean): void {
  const card = 0xb08a58;
  const all = (...box: Parameters<typeof block>): BufferGeometry => only(block(...box), 'front', 'back', 'left', 'up');
  parts.matte.push(all(52.2, 54.6, ALLEY_Y, 1.4, 36.4, 38.8, card), all(52.5, 54.4, 1.4, 2.7, 36.6, 38.3, shade(card, 0.9)), all(50.4, 51.9, ALLEY_Y, 0.8, 37, 38.6, shade(card, 1.08)));
  if (low) {
    return;
  }
  const [blue, steel] = [0x2f5f94, 0x6d7274];
  // 膠帶、倒扣的牛奶箱。
  parts.matte.push(plate([[52.2, 37.5], [52.2, 37.7], [54.6, 37.7], [54.6, 37.5]], 2.73, 0xc9b07c, 'up'), all(53.6, 54.7, ALLEY_Y, 0.6, 63.2, 64.3, blue), all(53.7, 54.8, 0.6, 1.7, 63.1, 64.2, 0x9c3a30));
  // 折疊椅：兩個 X 形的腳、座墊與椅背。
  const [x, z] = [53.6, 66.2];
  for (const side of [z - 0.65, z + 0.65]) {
    parts.metal.push(
      block(-0.045, 0.045, -1.25, 1.25, side - 0.045, side + 0.045, steel).rotateZ(0.52).translate(x, ALLEY_Y + 1.11, 0),
      block(-0.045, 0.045, -1.75, 1.75, -0.045, 0.045, steel).rotateZ(-0.42).translate(x + 0.2, ALLEY_Y + 1.62, side),
    );
  }
  parts.metal.push(block(x - 0.75, x + 0.55, ALLEY_Y + 1.5, ALLEY_Y + 1.58, z - 0.62, z + 0.62, steel), block(-0.04, 0.04, -0.36, 0.36, -0.62, 0.62, steel).rotateZ(-0.3).translate(x + 0.86, ALLEY_Y + 2.7, z));
  parts.trim.push(tube(0.42, 0.38, 1.05, 54.6, ALLEY_Y, 68.1, 0xd6d2c4, 9), disc(0.38, 54.6, ALLEY_Y + 0.98, 68.1, 0x4a4640, 9));
}

/** 巷口：三根鐵柱、中間那根可以拔起來；牆上一塊禁止進入的圓牌（只有圖，沒有字）。 */
function mouth({ parts, low, options: { detail } }: Shop): void {
  const sides = low ? 6 : 10;
  for (const x of [37.6, 44.6, 51.6]) {
    // 站在斜坡上：柱腳埋進水泥裡。
    parts.trim.push(tube(0.28, 0.28, 3.6, x, -0.35, 86.6, 0xc9992c, sides), tube(0.06, 0.28, 0.15, x, 3.25, 86.6, 0xc9992c, sides), ...(low ? [] : [tube(0.29, 0.29, 0.3, x, 2.4, 86.6, 0xd9d5c8, sides), tube(0.45, 0.5, 0.1, x, -0.2, 86.6, 0x7e7a70, sides)]));
  }
  const ring = spread(0, Math.PI * 2, low ? 8 : 20).slice(0, -1).map((angle): Spot => [Math.cos(angle) * 0.95, Math.sin(angle) * 0.95]);
  // 牌子裝在老樓轉角的正面。
  parts.trim.push(emblem(ring, [57.15, 8.6], 90.02, 0.08, 0xb02a24, detail), solid(56.5, 57.8, 8.42, 8.78, 90.1, 90.14, 0xeae6da));
}

/** 橫過巷子上空的電線：從老樓牆上的礙子拉到廠房屋頂的矮桿。 */
function serviceCable({ parts, low, options: { detail } }: Shop): void {
  const [from, to] = [new Vector3(55.7, 19.4, 63), new Vector3(57.4, 19.7, 34)];
  parts.metal.push(solid(55.82, 56, 18.9, 19.9, 62.4, 63.6, 0x5b5e5f), tube(0.11, 0.11, 2.2, 57.4, 17.7, 34, 0x8f938f, low ? 5 : 8));
  for (const [index, drop] of (low ? [0] : [0, 0.3, 0.6]).entries()) {
    const below = new Vector3(0, -drop, 0);
    parts.wires.push(wire(from.clone().add(below), to.clone().add(below), 0.035, 0.7 + index * 0.15, detail));
  }
}

export function alleyThings(shop: Shop): void {
  const { parts, low } = shop;
  ground(shop);
  mouth(shop);
  dumpster(parts, 72.6, 79.6, 0x3f6d52, low);
  if (!low) {
    dumpster(parts, -9, -2.6, 0x49637d, low);
  }
  pallets(parts, low);
  backDoorCorner(parts, low);
  serviceCable(shop);
}
