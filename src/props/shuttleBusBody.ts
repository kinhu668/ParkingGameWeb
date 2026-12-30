// 接駁車的車廂：兩側（窗、門洞、藍色腰帶、後輪拱）、頭罩、車尾、藍邊的車頂圓角、車頂與冷氣。單位與座標見 shuttleBusKit.ts。
import { Color, type BufferGeometry, type Vector3 } from 'three';
import { signText } from '../level/environmentSigns';
import { steps } from '../vehicle/carFittings';
import type { Place } from '../vehicle/carModelKit';
import { blockOf, dyed, moulding, sheet, type Uv } from '../vehicle/carSurferKit';
import type { Point3 } from '../vehicle/facetBuilder';
import { BODY, PAINT, REAR_AXLE, ROOF_Y, WHEEL_RADIUS, groove, hatchLine, layers, opening, patch, put, rect, welded } from './shuttleBusKit';
import { flatNumber, lettering } from './signLetters';
import type { BuildingOptions, Parts } from './storefrontKit';

const { half: HALF, from: FROM, to: TO, shoulder: SHOULDER, cove: COVE } = BODY;

/** 五格一樣大的窗；上下車那一側最前面的一格是門。 */
export const slotAt = (index: number): readonly [number, number] => [-4.75 + index * 2.72, -2.29 + index * 2.72];
const SLOTS = [0, 1, 2, 3, 4] as const;
const SLOT_GAP = 0.26;
export const WINDOW_Y = [5.12, 7.85] as const;
export const DOOR_TOP = 7.95;
/** 最後一扇窗的後面：腰帶從這裡開始往上掃。 */
const TURN = 8.72;

/** 腰帶的邊：平平地往後，過了 turn 彎上去，在 end 接到車頂的藍邊。 */
const sweep =
  (base: number, turn: number, end: number) =>
  (z: number): number =>
    Math.min(SHOULDER, base + (SHOULDER - base) * (Math.max(0, z - turn) / (end - turn)) ** 2);
/** 由下往上：淺藍的細線、一道白、寬的藍帶。 */
const LINES = {
  pinLow: sweep(2.86, 9, TO),
  pinHigh: sweep(3.06, 8.95, 11.12),
  bandLow: sweep(3.2, 8.9, 10.95),
  bandHigh: sweep(4.35, TURN, 10.3),
} as const;
/** 腰帶接到駕駛座與車廂的前壁：往前是平的。 */
export const BELT = [2.86, 3.06, 3.2, 4.35] as const;

/** 下半截沾了路上的灰：越低越暗、越黃。 */
export const dusty = ({ y }: Vector3): Color => new Color(PAINT.white).lerp(new Color(0x6f675a), 0.55 * Math.max(0, Math.min(1, (3 - y) / 2)) ** 1.4);
const STRIPES = [dusty, PAINT.sky, PAINT.white, PAINT.blue] as const;

const archY = (z: number): number => {
  const across = Math.abs(z - REAR_AXLE.z);
  return across < REAR_AXLE.arch ? Math.max(BODY.skirt, WHEEL_RADIUS + Math.sqrt(REAR_AXLE.arch ** 2 - across ** 2)) : BODY.skirt;
};

/** 頭罩的前緣：越高越往後倒。 */
const browZ = (y: number): number => -7.62 + 0.3 * (y - 7.35);
/** 頭罩俯視是超橢圓：正面幾乎是平的，兩角很圓。 */
const CAP_POWER = 4.5;
const CAP_BOTTOM = 7.35;
/** 頭罩的正面：u = x、v = 高度。 */
export const capFront: Place = (x, y, out) => [
  x,
  y,
  FROM - (FROM - browZ(y)) * (1 - Math.abs(x / HALF) ** CAP_POWER) ** (1 / CAP_POWER) - out,
];
/** 車尾的平面：u = x、v = 高度。 */
export const tailFace: Place = (x, y, out) => [x, y, BODY.rear + out];

type Ring = readonly (readonly [x: number, z: number])[];

/** 車廂的外框（往裡縮 inset），從右側繞過車頭到左側。 */
function aroundFront(y: number, inset: number, count: number): Ring {
  // 正中央的餘弦不是剛好 0，開了根號會放大：歸零，車頂最前面那一點才真的是一點。
  const power = (value: number): number => (Math.abs(value) < 1e-9 ? 0 : Math.sign(value) * Math.abs(value) ** (2 / CAP_POWER));
  return steps(0, Math.PI, count).map((angle) => [
    (HALF - inset) * power(Math.cos(angle)),
    FROM - (FROM - browZ(y) - inset) * power(Math.sin(angle)),
  ]);
}

/** 從左側繞過車尾到右側。 */
function aroundRear(inset: number, count: number): Ring {
  const corner = BODY.rear - TO;
  const left = steps(0, Math.PI / 2, count).map((angle): readonly [number, number] => [
    corner - HALF - (corner - inset) * Math.cos(angle),
    TO + (corner - inset) * Math.sin(angle),
  ]);
  return [...left, ...[...left].reverse().map(([x, z]) => [-x, z] as const)];
}

const raised = (ring: Ring, y: number): Point3[] => ring.map(([x, z]) => [x, y, z]);

/** 一側的鈑金：腰帶以下（後輪拱挖空）、窗戶、最後一扇窗後面的白底。 */
function side(parts: Parts, { detail }: BuildingOptions, skin: BufferGeometry[], place: Place, withDoor: boolean): void {
  const low = detail === 'low';
  const arch = steps(0, Math.PI, low ? 6 : 14).map((angle) => REAR_AXLE.z - REAR_AXLE.arch * Math.cos(angle));
  const rise = low ? [TURN, 9.5, 10.3, 10.95, TO] : [TURN, 8.82, 8.92, 9.03, 9.16, 9.32, 9.52, 9.76, 10.02, 10.3, 10.6, 10.95, 11.12, TO];
  const [doorFrom, doorTo] = slotAt(0);
  const curves = [archY, LINES.pinLow, LINES.pinHigh, LINES.bandLow, LINES.bandHigh];
  const spans = withDoor ? [[FROM, doorFrom], [doorTo, ...arch, ...rise]] : [[FROM, ...arch, ...rise]];
  skin.push(
    ...spans.flatMap((zs) => layers(place, zs, curves, STRIPES)),
    ...layers(place, rise.filter((z) => z <= 10.3), [LINES.bandHigh, () => SHOULDER], [PAINT.white]),
  );

  for (const index of SLOTS) {
    const [z0, z1] = slotAt(index);
    const cell = rect(index === 0 ? FROM : z0 - SLOT_GAP / 2, z1 + SLOT_GAP / 2, BELT[3], SHOULDER);
    if (withDoor && index === 0) {
      const [left, right] = [FROM, z1 + SLOT_GAP / 2];
      for (const quad of [rect(left, right, DOOR_TOP, SHOULDER), rect(left, z0, BELT[3], DOOR_TOP), rect(z1, right, BELT[3], DOOR_TOP)]) {
        skin.push(dyed(patch(place, quad, 0), PAINT.white));
      }
      put(parts.enamel, PAINT.black, moulding(detail, place, [[z0, BODY.skirt], [z0, DOOR_TOP], [z1, DOOR_TOP], [z1, BODY.skirt]], 0.12, 0.05));
      continue;
    }
    const hole = rect(z0, z1, ...WINDOW_Y);
    const window = opening(detail, place, cell, hole, { radius: 0.24, frame: [0.1, 0.045], depth: 0.09 });
    skin.push(dyed(window.skin, PAINT.white));
    put(parts.enamel, PAINT.black, window.frame);
    put(parts.matte, PAINT.rubber, ...(low ? [] : [window.reveal]));
    put(parts.glass, 0xffffff, window.pane);
    // 上面那一截可以左右拉開。
    const slider = 7.02;
    put(
      parts.enamel,
      PAINT.black,
      patch(place, rect(z0, z1, slider - 0.05, slider + 0.05), -0.05),
      patch(place, rect((z0 + z1) / 2 - 0.05, (z0 + z1) / 2 + 0.05, slider, WINDOW_Y[1]), -0.05),
    );
  }

  // 地板高度的防擦條，與下面的小門。
  const start = withDoor ? doorTo + 0.1 : FROM + 0.05;
  put(parts.matte, PAINT.rubber, ...[[start, 3.62], [6.38, TO]].map(([a = 0, b = 0]) => moulding(detail, place, [[a, 2.5], [b, 2.5]], 0.15, 0.05)));
  const flare = steps(0.05, Math.PI - 0.05, low ? 6 : 14).map((angle): Uv => [REAR_AXLE.z - 1.68 * Math.cos(angle), WHEEL_RADIUS + 1.68 * Math.sin(angle)]);
  put(parts.matte, PAINT.rubber, moulding(detail, place, flare, 0.17, 0.09));
  if (!low) {
    const doors = withDoor
      ? [rect(-1.5, 1.6, 1.42, 2.32), rect(7.3, 9.9, 1.42, 2.32)]
      : [rect(-4.4, -2.1, 1.42, 2.32), rect(7.3, 9.4, 1.42, 2.32), rect(9.75, 10.6, 1.5, 2.25)];
    put(parts.matte, 0x4b4a46, ...doors.map((quad) => hatchLine(place, quad)));
    put(parts.steel, 0xb9bcba, ...doors.map(([, [u], [, v]]) => patch(place, rect(u - 0.34, u - 0.16, v - 0.5, v - 0.36), 0.03)));
  }
}

const FLEET = 27;

/** 兩側腰帶上的字；朝 +Z 做好再轉到側面。 */
function sideNames(parts: Parts, detail: BuildingOptions['detail']): void {
  const text = signText('open_lot', 'AIRPORT SHUTTLE');
  const line = { x: 0, y: 3.46, z: HALF + 0.03, height: 0.64, depth: 0, color: 0xe6e0d4, tracking: 0.16 };
  parts.enamel.push(
    lettering(text, { ...line, x: 2 }, detail).rotateY(-Math.PI / 2),
    lettering(text, { ...line, x: -3.2 }, detail).rotateY(Math.PI / 2),
    // 車隊的編號：最後一扇窗後面與車尾。
    ...[-1, 1].map((sign) => flatNumber(FLEET, sign < 0 ? 9.16 : -9.16, 7.6, HALF + 0.03, 0.44, PAINT.blue).rotateY((sign * Math.PI) / 2)),
    flatNumber(FLEET, 1.85, 8.22, BODY.rear + 0.03, 0.34, PAINT.blue),
  );
}

/** 車廂的前壁：駕駛座比車廂窄，兩邊各露出一截；腰帶繞過轉角。 */
function frontWall(low: boolean): BufferGeometry[] {
  const corner = FROM - BODY.front;
  const turn = steps(0, Math.PI / 2, low ? 2 : 5).map((angle) => [HALF - corner + corner * Math.cos(angle), FROM - corner * Math.sin(angle)] as const);
  // 往裡伸到駕駛座的車頂那麼窄：車門往上往內收，中間才沒有縫；往上伸進頭罩裡。
  const outline: Ring = [...turn, [2.68, BODY.front]];
  return [1, -1].flatMap((sign) => {
    const place: Place = (u, y) => {
      const [x, z] = outline[u] ?? [0, 0];
      return [sign * x, y, z];
    };
    const heights = [BODY.skirt, ...BELT, CAP_BOTTOM + 0.1];
    return [...STRIPES, PAINT.white].map((color, layer) =>
      dyed(sheet([layer, layer + 1].map((row) => outline.map((_, u) => place(u, heights[row] ?? 0, 0))), [sign, 0, -1]), color),
    );
  });
}

/** 頭罩、車尾、藍邊的車頂圓角、車頂。 */
function shell(low: boolean): BufferGeometry[] {
  const [around, corner] = low ? [10, 2] : [22, 5];
  const cap = (y: number, inset: number): Point3[] => raised(aroundFront(y, inset, around), y);
  const cove = steps(0, Math.PI / 2, low ? 2 : 5).map((angle) => {
    const [y, inset] = [SHOULDER + COVE * Math.sin(angle), COVE * (1 - Math.cos(angle))];
    const ring = raised([...aroundFront(y, inset, around), ...aroundRear(inset, corner)], y);
    return [...ring, ring[0] ?? [0, 0, 0]];
  });

  // 車頂：一條一條橫的肋，中間拱起來；最前面收成一點，最後面收平。
  const rim = aroundFront(ROOF_Y, COVE, around).slice(0, around / 2 + 1).reverse();
  const ribs = [...rim, ...[-1, 4, 10.5, BODY.rear - COVE].map((z) => [HALF - COVE, z] as const)].map(([x, z]) => {
    const crown = z > 11 ? 0 : BODY.crown * (x / (HALF - COVE)) ** 2;
    return steps(-1, 1, low ? 2 : 6).map((across): Point3 => [x * across, ROOF_Y + crown * (1 - across ** 2), z]);
  });
  return [
    dyed(sheet([cap(CAP_BOTTOM, 0.05), cap(CAP_BOTTOM + 0.06, 0), cap(SHOULDER, 0)], [0, 0, -1]), PAINT.white),
    dyed(sheet([cap(CAP_BOTTOM, 0.05), cap(CAP_BOTTOM - 0.05, 1.2)], [0, -1, 0]), 0x9a968d),
    dyed(sheet([BODY.skirt, 3, SHOULDER].map((y) => raised(aroundRear(0, corner), y)), (at) => [at.x, 0, at.z - TO]), dusty),
    dyed(sheet(cove, [0, 0.2, -1]), PAINT.blue),
    dyed(sheet(ribs, [0, 1, 0]), 0xc9c5b9),
  ];
}

/** 車頂的冷氣與逃生口。 */
function roofGear(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [z, top] = [3.6, 9.94];
  put(parts.enamel, PAINT.grey, blockOf(detail, [4.9, 0.7, 4.6], [0, top - 0.35, z], 0.18));
  put(parts.enamel, 0xc4c1b6, blockOf(detail, [2.1, 0.24, 2.1], [0, 9.48, -2], 0.07));
  if (low) {
    return;
  }
  const lid: Place = (x, along, out) => [x, top + out, along];
  const circle = (x: number, radius: number): Uv[] => steps(0, Math.PI * 2, 16).map((angle) => [x + radius * Math.sin(angle), z + radius * Math.cos(angle)]);
  for (const x of [-1.2, 1.2]) {
    const bar = (angle: number): BufferGeometry => {
      const [dx, dz] = [0.88 * Math.cos(angle), 0.88 * Math.sin(angle)];
      return groove(lid, [[x - dx, z - dz], [x + dx, z + dz]], 0.06);
    };
    put(parts.matte, 0x1f2223, sheet([circle(x, 0.86), circle(x, 0.02)].map((ring) => ring.map(([u, v]) => lid(u, v, 0.012))), [0, 1, 0]));
    put(
      parts.enamel,
      0x83878a,
      ...[0.9, 0.6, 0.3].map((radius) => sheet([radius - 0.035, radius + 0.035].map((edge) => circle(x, edge).map(([u, v]) => lid(u, v, 0.03))), [0, 1, 0])),
      bar(0),
      bar(Math.PI / 2),
    );
  }
  // 前後的進氣百葉，與車頂的接縫。
  const face: Place = (x, y, out) => [x, y, z - 2.3 - out];
  put(parts.matte, 0x33373a, ...[9.5, 9.62, 9.74].map((y) => patch(face, rect(-1.9, 1.9, y, y + 0.06), 0.015)));
  const roof = (at: number): Point3[] => steps(-1, 1, 6).map((across) => [across * (HALF - COVE), ROOF_Y + BODY.crown * (1 - across ** 2) + 0.025, at]);
  put(parts.matte, 0x8f8c84, ...[-4.6, 0.2, 8.6].map((at) => sheet([roof(at - 0.05), roof(at + 0.05)], [0, 1, 0])));
}

/** 車尾：行李廂的兩扇門、暗色的窗、把手與鉸鏈。 */
function tailDoors(parts: Parts, { detail }: BuildingOptions): void {
  for (const sign of [-1, 1]) {
    const [near, far] = [sign * 0.12, sign * 2.34].sort((a, b) => a - b) as [number, number];
    const frame = opening(detail, tailFace, rect(near, far, 5, 7.9), rect(near + 0.3, far - 0.3, 5.35, 7.5), { radius: 0.2, frame: [0.09, 0.04], depth: -0.03 });
    put(parts.enamel, PAINT.black, frame.frame, frame.pane);
    if (detail === 'high') {
      // 門縫與鉸鏈在兩側的尾燈以內。
      put(parts.matte, 0x4b4a46, hatchLine(tailFace, rect(sign < 0 ? -2.48 : 0, sign < 0 ? 0 : 2.48, 2.45, 7.95)));
      put(parts.steel, 0xb9bcba, ...[2.8, 5.15, 7.6].map((y) => blockOf(detail, [0.16, 0.34, 0.1], [sign * 2.52, y, BODY.rear + 0.04], 0.03)));
    }
  }
  put(parts.matte, PAINT.rubber, blockOf(detail, [0.18, 0.62, 0.12], [0.3, 4.35, BODY.rear + 0.05], 0.04));
}

export function shuttleBody(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const skin = [...frontWall(low), ...shell(low)];
  side(parts, options, skin, (z, y, out) => [HALF + out, y, z], true);
  side(parts, options, skin, (z, y, out) => [-HALF - out, y, z], false);
  parts.enamel.push(welded(skin));
  sideNames(parts, options.detail);
  roofGear(parts, options);
  tailDoors(parts, options);
}
