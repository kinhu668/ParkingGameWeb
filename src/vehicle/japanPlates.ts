// 日本的車牌（docs/web-japan-plan.md §3）：33 × 16.5 公分，上排地名與分類號碼，下排平假名與四位數字。
// 自用白底綠字、輕型車黃底黑字、營業車綠底白字。地名是編的（SitePlan.japan），號碼固定種子，同一關裡不重複。
import { Box3, BoxGeometry, BufferAttribute, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_SEED } from '../core/gameConfig';
import { createRng } from '../core/rng';
import { createAtlas, fillBox, write, type AtlasCell, type SignPainter } from '../props/japanSigns';
import { CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';
import type { CarModelId } from './carModels';
import type { PlayerCar, PlayerCarId } from './playerCars';

type PlateKind = 'private' | 'kei' | 'business';

export interface JapanPlate {
  readonly kind: PlateKind;
  readonly region: string;
  readonly classNumber: string;
  readonly kana: string;
  /** 1–9999；不到四位數，前面空著的位子畫成點。 */
  readonly serial: number;
}

/** 掛哪一種牌、分類號碼；沒列的是自用的三字頭，老車是一位數、兩位數的舊號碼。 */
const REGISTRATIONS: Readonly<Partial<Record<CarModelId | PlayerCarId, readonly [PlateKind, string]>>> = {
  keiroadster: ['kei', '580'],
  boxersedan: ['private', '502'],
  liftback: ['private', '57'],
  hatchback: ['private', '501'],
  keiwagon: ['kei', '583'],
  keitruck: ['kei', '480'],
  jptaxi: ['business', '500'],
  boxtruck: ['business', '100'],
  bubble: ['private', '8'],
  trike: ['private', '6'],
};
const COLORS = {
  private: { ground: '#eff1ea', ink: '#0c5237' },
  kei: { ground: '#f0bd00', ink: '#141519' },
  business: { ground: '#0c5237', ink: '#eff1ea' },
} as const;
/** 營業車用的平假名，與其他的車用的。 */
const KANA = { business: 'あいうえかきくけこ', others: 'さすせそたちつてとなにぬねのはひふほまみむめもやゆらりるろ' } as const;

/** 牌子的寬、高、厚（公尺）；畫多細（像素）。 */
const SIZE_M = [0.33, 0.165, 0.008] as const;
const SIZE_PX = { width: 256, height: 128 } as const;

function registered(id: CarModelId | PlayerCarId, region: string, serial: number, letter: number): JapanPlate {
  // 展示車（show_ 開頭）掛的牌跟主角車一樣。
  const [kind, classNumber] = REGISTRATIONS[id.replace('show_', '') as PlayerCarId] ?? ['private', '300'];
  const letters = kind === 'business' ? KANA.business : KANA.others;
  return { kind, region, classNumber, kana: letters.charAt(Math.floor(letter * letters.length)), serial };
}

const serialOf = (random: number): number => 1 + Math.floor(random * 9999);
const [HERO_SERIAL, HERO_LETTER] = ((rng) => [serialOf(rng()), rng()] as const)(createRng(DEFAULT_SEED));

/** 玩家的車。 */
export const playerPlate = (id: PlayerCarId, region: string): JapanPlate => registered(id, region, HERO_SERIAL, HERO_LETTER);

/** 停著的車：第 first + i 台永遠是同一個號碼，同一關分兩批建的車就不會重複；也不與玩家的一樣。 */
export function parkedPlates(models: readonly CarModelId[], first: number, region: string): JapanPlate[] {
  const rng = createRng(DEFAULT_SEED + 5653);
  const used = new Set([HERO_SERIAL]);
  const drawn: (readonly [serial: number, letter: number])[] = [];
  while (drawn.length < first + models.length) {
    const [serial, letter] = [serialOf(rng()), rng()];
    if (!used.has(serial)) {
      used.add(serial);
      drawn.push([serial, letter]);
    }
  }
  return drawn.slice(first).map(([serial, letter], index) => registered(models[index] ?? 'sedan', region, serial, letter));
}

/** 下排每個字的中心（寬的幾成）；四位數才有中間那一槓。 */
const DIGITS_AT = [0.272, 0.437, 0.667, 0.832] as const;

function platePainter({ kind, region, classNumber, kana, serial }: JapanPlate): SignPainter {
  return (pen, w, h) => {
    const { ground, ink } = COLORS[kind];
    fillBox(pen, ground, 0, 0, w, h);
    // 壓出來的邊、鎖牌子的兩顆螺絲。
    [pen.strokeStyle, pen.lineWidth] = ['rgba(20, 24, 22, 0.28)', h * 0.02];
    pen.strokeRect(h * 0.035, h * 0.035, w - h * 0.07, h * 0.93);
    pen.fillStyle = '#8d918f';
    for (const at of [0.185, 0.815]) {
      pen.beginPath();
      pen.arc(w * at, h * 0.13, h * 0.045, 0, 2 * Math.PI);
      pen.fill();
    }
    const letters = { color: ink, weight: 700 } as const;
    write(pen, region, [w * 0.24, h * 0.06, w * 0.26, h * 0.32], letters);
    write(pen, classNumber, [w * 0.53, h * 0.05, w * 0.23, h * 0.36], letters);
    write(pen, kana, [w * 0.04, h * 0.48, w * 0.125, h * 0.34], letters);
    const digits = String(serial).padStart(4, '・');
    DIGITS_AT.forEach((at, index) => {
      write(pen, digits.charAt(index), [w * (at - 0.071), h * 0.27, w * 0.142, h * 0.76], letters);
    });
    if (serial > 999) {
      fillBox(pen, ink, w * 0.53, h * 0.635, w * 0.044, h * 0.045);
    }
  };
}

/** 幾塊車牌（後面可以再接別的貼紙）排在同一張圖上；on 把形狀的貼圖座標（0–1）換到第 index 塊。 */
export function drawPlates(plates: readonly JapanPlate[], stickers: readonly AtlasCell[] = []): { material: MeshStandardMaterial; on: (shape: BufferGeometry, index: number) => BufferGeometry } {
  const { map, on } = createAtlas([...plates.map((plate) => ({ ...SIZE_PX, paint: platePainter(plate) })), ...stickers], plates.length === 1 ? 512 : 1024);
  return { material: new MeshStandardMaterial({ map, roughness: VISUAL.plateRoughness }), on };
}

/** 停著的車：blanks 是車款的 plate 分區（一塊塊薄板，一塊 24 個頂點），在同樣的位置換成日本的大小。 */
export function japanPlateBoxes(blanks: BufferGeometry): BufferGeometry {
  const positions = blanks.getAttribute('position');
  const point = new Vector3();
  const boxes: BufferGeometry[] = [];
  for (let from = 0; from < positions.count; from += 24) {
    const bounds = new Box3();
    for (let vertex = from; vertex < from + 24; vertex += 1) {
      bounds.expandByPoint(point.fromBufferAttribute(positions, vertex));
    }
    bounds.getCenter(point);
    boxes.push(new BoxGeometry(...SIZE_M).translate(point.x, point.y, point.z));
  }
  return mergeGeometries(boxes);
}

/** 主角車的牌面：一塊四個頂點，從左下角逆時針（hero/fittings.ts 的 numberPlate）；貼圖座標蓋滿整塊。 */
export function facedPlates(faces: BufferGeometry): BufferGeometry {
  const corners = [0, 0, 1, 0, 1, 1, 0, 1];
  const { count } = faces.getAttribute('position');
  return faces.setAttribute('uv', new BufferAttribute(Float32Array.from({ length: 2 * count }, (_, index) => corners[index % 8] ?? 0), 2));
}

/** 玩家的車。 */
export function playerPlateMesh(faces: BufferGeometry, { id, japan = '' }: PlayerCar): Mesh {
  const { material, on } = drawPlates([playerPlate(id, japan)]);
  const mesh = new Mesh(on(facedPlates(faces), 0), material);
  mesh.name = 'body:plateFace';
  mesh.receiveShadow = true;
  return mesh;
}
