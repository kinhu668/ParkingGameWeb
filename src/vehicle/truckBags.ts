// 貨車上一袋一袋的土與樹皮，跟園藝中心棧板上的是同一家（形狀、顏色照 props/nurseryBags.ts 與 nurseryPallets.ts）。
// 貨物只有頂點顏色、沒有印花的著色器，所以折邊的色帶與正面的標籤剛好各占幾格，一格一個顏色。單位是公尺。
import { Float32BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { polygons, shade } from '../props/partShapes';

/** 膜的底色、折邊那一條、正面的標籤；rough 是底色一格一格差多少（樹皮的袋子是滿版的木片照片）。 */
export const BAG_KINDS = {
  soil: { film: 0x2a6133, band: 0xcfc294, label: 0xcfc294, rough: 0.14 },
  bark: { film: 0x664330, band: 0x5a3a29, label: 0xc9b88e, rough: 0.4 },
  compost: { film: 0x25282a, band: 0x76853c, label: 0x76853c, rough: 0.14 },
} as const;
export type BagKind = keyof typeof BAG_KINDS;

/** 半長、半寬、多厚。 */
export const BAG = { halfLongM: 0.3, halfWideM: 0.2, thickM: 0.16 } as const;

export interface Bag {
  readonly kind: BagKind;
  /** 袋底的中心。 */
  readonly at: Vector3;
  /** 長邊朝哪裡：0 是沿著 X，往上看逆時針轉。 */
  readonly turn: number;
  /** 兩端往下垂多少（伸到外面、底下沒有東西的那一頭）。 */
  readonly droopM?: number;
}

const UP = new Vector3(0, 1, 0);
/** 沿長邊（−1…1，兩端是壓扁的封口）、繞一圈（度；0 與 180 是兩側的折邊、90 是正面）各切在哪裡；看不到的底面不做。 */
const CUTS = {
  high: { along: [-1, -0.95, -0.84, -0.55, 0.55, 0.84, 0.95, 1], around: [-38, 0, 38, 64, 116, 142, 180, 218] },
  low: { along: [-1, -0.75, 0.75, 1], around: [-25, 25, 155, 205] },
} as const;

/** 袋面上的一點：截面是被壓方的橢圓，兩端收扁。 */
function onBag({ at, turn, droopM = 0 }: Bag, u: number, degrees: number): Vector3 {
  const squeeze = (value: number): number => Math.sign(value) * Math.abs(value) ** (2 / 3);
  const angle = (degrees * Math.PI) / 180;
  const full = Math.max(0.05, (1 - Math.abs(u) ** 7) ** 0.45);
  const y = (BAG.thickM / 2) * (1 + full * squeeze(Math.sin(angle))) - droopM * Math.max(0, Math.abs(u) - 0.5) ** 2 * 4;
  return new Vector3(u * BAG.halfLongM, y, BAG.halfWideM * (1 - 0.07 * full) * squeeze(Math.cos(angle))).applyAxisAngle(UP, turn).add(at);
}

/** 那一點的法線：膜是滑順的，不照一格一格的平面算。 */
function outFrom(bag: Bag, u: number, degrees: number): Vector3 {
  const along = onBag(bag, Math.min(1, u + 0.02), degrees).sub(onBag(bag, Math.max(-1, u - 0.02), degrees));
  return along.cross(onBag(bag, u, degrees + 3).sub(onBag(bag, u, degrees - 3))).normalize();
}

/**
 * 一袋。
 * @param shown 這一格（中心、朝向）看不看得到；被別袋擋住的不做
 */
export function createBag(bag: Bag, rng: Rng, high: boolean, shown: (center: Vector3, out: Vector3) => boolean): BufferGeometry[] {
  const { along, around } = high ? CUTS.high : CUTS.low;
  const { film, band, label, rough } = BAG_KINDS[bag.kind];
  const own = 0.9 + 0.2 * rng();
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  for (const [row, u0] of along.slice(0, -1).entries()) {
    for (const [column, a0] of around.slice(0, -1).entries()) {
      const [u1, a1] = [along[row + 1] ?? u0, around[column + 1] ?? a0];
      const [middle, angle] = [(u0 + u1) / 2, (a0 + a1) / 2];
      if (shown(onBag(bag, middle, angle), outFrom(bag, middle, angle))) {
        const u = Math.abs(middle);
        const folded = Math.abs(angle) < 26 || Math.abs(angle - 180) < 26;
        const corners = [[u0, a0], [u1, a0], [u1, a1], [u0, a1]] as const;
        faces.push(corners.map(([along_, degrees]) => onBag(bag, along_, degrees)));
        normals.push(...corners.flatMap(([along_, degrees]) => outFrom(bag, along_, degrees).toArray()));
        // 封口是單獨兩層膜，淺一點；底色也有一點皺摺的深淺。
        colors.push(shade(u > 0.95 ? shade(film, 1.35) : angle === 90 && u < 0.5 ? label : folded ? band : film, own * (1 + rough * (rng() - 0.5))));
      }
    }
  }
  return faces.length === 0 ? [] : [polygons(faces, colors).setAttribute('normal', new Float32BufferAttribute(normals, 3))];
}
