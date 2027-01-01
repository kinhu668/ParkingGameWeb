// 路邊車的桶子 → 停放車輛的分區（carModelParts.ts）。有自己畫法的材質各歸各的，
// 其他的（亮黑、板縫的黑、內襯）把顏色與光澤寫在頂點上，併進 cargo，不多花 draw call。
import { BufferAttribute, Color, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPlate } from '../carFittings';
import type { CarModelPart, CarModelParts, CarModelWheel } from '../carModelParts';
import { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import type { PartMesh } from '../hero/partMesh';

const OWN: readonly HeroPart[] = ['paint', 'accent', 'glass', 'trim', 'chrome', 'headlight', 'taillight', 'reverseLight', 'indicator', 'plate'];
/** 顏色、粗糙度、金屬度。 */
const LOOKS: Partial<Record<HeroPart, readonly [color: number, rough: number, metal: number]>> = {
  gloss: [0x08090b, 0.14, 0],
  dark: [0x030304, 1, 0],
  smoke: [0x1b1d20, 0.3, 0.4],
};

/** 車牌（直立的）：牌面中心的高度、牌面的 z。 */
export interface PlateSpot {
  readonly yM: number;
  readonly zM: number;
}

/** 每個頂點同一種顏色與光澤。 */
function tinted(piece: BufferGeometry, [hex, rough, metal]: readonly [number, number, number]): BufferGeometry {
  const { count } = piece.getAttribute('position');
  const { r, g, b } = new Color(hex);
  const fill = (values: readonly number[]): BufferAttribute => new BufferAttribute(Float32Array.from({ length: 3 * count }, (_, i) => values[i % 3]!), 3);
  return piece.setAttribute('color', fill([r, g, b])).setAttribute('gloss', fill([rough, metal, 0]));
}

/** 輪圈、碟盤（hero/partMesh.ts）：照到多少環境光直接乘進顏色。 */
export function glossed(mesh: PartMesh): BufferGeometry {
  const geometry = mesh.build();
  const [color, finish] = [geometry.getAttribute('color'), geometry.getAttribute('finish')];
  const gloss = new Float32Array(3 * color.count);
  for (let i = 0; i < color.count; i += 1) {
    const open = finish.getW(i);
    color.setXYZ(i, color.getX(i) * open, color.getY(i) * open, color.getZ(i) * open);
    gloss.set([finish.getX(i), finish.getY(i), 0], 3 * i);
  }
  geometry.deleteAttribute('finish');
  return geometry.setAttribute('gloss', new BufferAttribute(gloss, 3));
}

/** 前、後兩塊牌子（text 是空的就只有牌面）。 */
function plates(text: string, spots: readonly [front: PlateSpot, rear: PlateSpot]): { plate: BufferGeometry; text: BufferGeometry }[] {
  return spots.map(({ yM, zM }, end) => createPlate(text, yM, zM, end === 0 ? -1 : 1));
}

export function streetCarParts(body: Buckets<HeroPart>, wheel: CarModelWheel, spots: readonly [front: PlateSpot, rear: PlateSpot], japan = false): CarModelParts {
  plates('', spots).forEach(({ plate }, end) => {
    body.of('plate').add(plate);
    // 日本的牌子窄一點、高一點（japanPlates.ts），不用這個框。
    if (japan) {
      return;
    }
    // 牌子後面的黑底框，四邊各露出 6 公釐：白車上才看得出牌子的邊。
    plate.computeBoundingBox();
    const { min, max } = plate.boundingBox!;
    const z = end === 0 ? min.z + 0.001 : max.z - 0.001;
    const [left, right] = end === 0 ? [max.x + 0.006, min.x - 0.006] : [min.x - 0.006, max.x + 0.006];
    body.of('trim').flat([left, min.y - 0.006, z], [right, min.y - 0.006, z], [right, max.y + 0.006, z], [left, max.y + 0.006, z]);
  });
  const parts = new Map<CarModelPart, BufferGeometry>();
  const rest: BufferGeometry[] = [];
  for (const [part, piece] of body.build()) {
    const look = LOOKS[part];
    if (look) {
      rest.push(tinted(piece, look));
    } else if (OWN.includes(part)) {
      parts.set(part as CarModelPart, piece);
    } else {
      throw new Error(`路邊車沒有這種材質：${part}`);
    }
  }
  parts.set('cargo', mergeGeometries(rest));
  return { body: parts, wheel, plateText: (text) => mergeGeometries(plates(text, spots).map((made) => made.text)) };
}
