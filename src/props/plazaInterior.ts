// 1-2 那一排店面（plazaStores.ts）玻璃後面的店內：麵館的吧台與開放廚房、書店的書牆與書桌、麵包店的麵包架與烤箱。
// 零件與材質在 interiorKit.ts；座標與 plazaStores.ts 相同。只從外面看，圓的東西只做朝外的半圈。
import { CircleGeometry, Color, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { face, glowing, GROCERY, item, lightRoom, pick, plain, roomShell, stocked, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import { disc } from './storefrontKit';

/** 平面上的一點：x、z。 */
type Spot = readonly [number, number];
/** 一格櫥窗的左右兩端。 */
export type Bay = readonly [number, number];

// ── 三間店都有的東西 ─────────────────────────────────────────────────────

/** 朝外的半個圓管（可以上下不同半徑），底在 y。 */
export const round = (top: number, bottom: number, height: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry =>
  plain(tinted(new CylinderGeometry(top, bottom, height, segments, 1, true, -Math.PI / 2, Math.PI).translate(x, y + height / 2, z), color));

/** 正面朝外的一片圓。 */
const dot = (radius: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry =>
  plain(tinted(new CircleGeometry(radius, segments).translate(x, y, z), color));

/** 左邊側牆上的一片（朝右）：往西開的時候看得到的是這一面牆。 */
const onLeftWall = (x: number, z0: number, z1: number, y0: number, y1: number, color: number): BufferGeometry =>
  plain(only(block(x - 0.05, x, y0, y1, z0, z1, color), 'right'));

interface Figure {
  readonly coat: number;
  readonly hair?: number;
  /** 椅面的高度：坐著的只畫腰以上。 */
  readonly seat?: number;
  /** 背對著窗：看到的是後腦勺。 */
  readonly away?: boolean;
  /** 圍裙的顏色。 */
  readonly apron?: number;
}

/** 店裡的人：頭、肩膀、手臂與腿分得出來，越往兩側越暗，看起來才是圓的。 */
export function person(x: number, z: number, { coat, hair = 0x2a1d16, seat, away = false, apron }: Figure, detail: VehicleDetail): BufferGeometry[] {
  const [trousers, skin] = [0x262a33, 0xb98562];
  const lift = seat === undefined ? 0 : seat - 2.9;
  const sides = detail === 'low' ? 3 : 6;
  /** 一圈一圈疊起來的半個身體：半徑、高度、顏色；low 隔一圈取一圈。 */
  const turned = (all: readonly (readonly [radius: number, y: number, color: number])[]): BufferGeometry => {
    const rings = all.filter((_, index) => detail === 'high' || index % 2 === 0 || index === all.length - 1);
    const geometry = tinted(new LatheGeometry(rings.map(([radius, y]) => new Vector2(radius, y)), sides, -Math.PI / 2, Math.PI), 0xffffff);
    const [colors, paint] = [geometry.getAttribute('color'), new Color()];
    for (let index = 0; index < colors.count; index += 1) {
      const side = (2 * Math.floor(index / rings.length)) / sides - 1;
      paint.setHex(rings[index % rings.length]?.[2] ?? coat).multiplyScalar(1.05 - 0.36 * side * side);
      colors.setXYZ(index, paint.r, paint.g, paint.b);
    }
    return plain(geometry.scale(1, 1, 0.66).translate(x, lift, z));
  };
  const look = away ? hair : skin;
  const parts = [
    turned([[0.45, 2.7, shade(coat, 0.9)], [0.45, 3.4, coat], [0.55, 4.42, shade(coat, 1.08)], [0.36, 4.78, shade(coat, 1.12)], [0.15, 4.9, shade(coat, 0.8)]]),
    turned([
      [0.13, 4.86, shade(skin, 0.8)],
      [0.13, 5, shade(skin, 0.8)],
      [0.19, 5.05, shade(skin, 0.9)],
      [0.23, 5.12, look],
      [0.27, 5.34, look],
      [0.26, 5.52, look],
      [0.29, 5.54, hair],
      [0.24, 5.78, hair],
      [0.02, 5.9, hair],
    ]),
  ];
  for (const side of [-1, 1]) {
    const elbow: Point = [x + side * 0.66, lift + 3.6, z - 0.05];
    parts.push(plain(only(bar([x + side * 0.5, lift + 4.45, z], elbow, 0.25, shade(coat, 0.78)), 'left', 'right', 'up', 'down')));
    if (detail === 'high') {
      parts.push(plain(only(bar(elbow, [x + side * 0.5, lift + 3, z + (away ? -0.5 : 0.3)], 0.15, shade(skin, 0.85)), 'left', 'right', 'up', 'down')));
    }
    if (seat === undefined) {
      parts.push(round(0.22, 0.14, 2.8, x + side * 0.2, 0.05, z, shade(trousers, side > 0 ? 1.15 : 0.85), sides));
    }
  }
  if (apron !== undefined) {
    parts.push(face(x - 0.3, x + 0.3, 2.1, 4.1, z + 0.37, apron));
  }
  return parts;
}

/** 店裡的人（見 person）；簡化的那一種頭頂是尖的：髮際那一圈往上提、收小一點，最上面的一圈放大，才是圓的頭。 */
export function figure(x: number, z: number, look: Figure, detail: VehicleDetail): BufferGeometry[] {
  const parts = person(x, z, look, detail);
  const head = detail === 'low' ? parts[1]?.getAttribute('position') : undefined;
  for (let index = 3; head !== undefined && index < head.count; index += 1) {
    if (index % 5 > 2) {
      const [wider, up] = index % 5 === 3 ? [0.93, 0.14] : [8, 0];
      head.setXYZ(index, x + (head.getX(index) - x) * wider, head.getY(index) + up, z + (head.getZ(index) - z) * wider);
    }
  }
  return parts;
}

/** 吊燈：一條線、一個往下張開的燈罩、罩口裡的光。 */
export function pendant(x: number, y: number, z: number, radius: number, ceiling: number, color: number, light: Rgb, detail: VehicleDetail): { solid: BufferGeometry[]; light: BufferGeometry } {
  const segments = detail === 'low' ? 3 : 7;
  return {
    solid: [face(x - 0.025, x + 0.025, y + radius * 0.7, ceiling, z, 0x1b1816), round(radius * 0.16, radius, radius * 0.75, x, y, z, color, segments)],
    light: glowing(round(radius * 0.52, radius * 0.6, radius * 0.4, x, y - radius * 0.32, z, 0xffffff, segments), light),
  };
}

// ── 書 ───────────────────────────────────────────────────────────────────

const BOOK_COLORS = [
  0x7d2a26, 0x23415e, 0x2f5a48, 0xc79c42, 0xd8cdb4, 0x53324f, 0xb5562f, 0x202a33, 0x75855a, 0xe6dfce, 0x8c5a36, 0x2f6f78, 0xa83b44, 0x64738a, 0xd7b98a, 0x3a322b,
] as const;
const anyBook = (rng: Rng): number => pick(rng, BOOK_COLORS, 0x7d2a26);

/**
 * 一排書背：從正面看由左 (ax, az) 到右 (bx, bz)，立在高 y 的層板上，層板之間淨高 room。
 * 一段一段是同一套書（一樣高、顏色接近，腰上一道書名的色帶）；段與段之間偶爾空一格，旁邊那本就斜靠過去。
 * @param thick 書的厚度倍率：看不清楚的地方、low 的厚一點，省面數
 */
export function bookRow([ax, az]: Spot, [bx, bz]: Spot, y: number, room: number, thick: number, rng: Rng): BufferGeometry {
  const length = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
  const at = (t: number, up: number, out = 0): Vector3 => new Vector3(ax + dx * t - dz * out, y + up, az + dz * t + dx * out);
  const spine = (t: number, width: number, height: number, lean = 0): Vector3[] => [at(t + lean, 0), at(t + lean + width, 0), at(t + width, height), at(t, height)];
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let t = 0.05; t < length - 0.3; ) {
    const color = anyBook(rng);
    const height = room * (0.62 + 0.32 * rng());
    const width = (0.08 + 0.1 * rng()) * thick;
    const count = Math.min(Math.ceil((2 + 9 * rng()) / thick), Math.floor((length - 0.05 - t) / width));
    const start = t;
    for (let book = 0; book < count; book += 1) {
      faces.push(spine(t, width * 0.93, height * (0.96 + 0.06 * rng())));
      colors.push(shade(color, 0.8 + 0.4 * rng()));
      t += width;
    }
    if (thick < 3 && rng() < 0.5 && t > start) {
      const band = height * (0.55 + 0.2 * rng());
      faces.push([at(start, band, 0.02), at(t - width * 0.1, band, 0.02), at(t - width * 0.1, band + 0.09, 0.02), at(start, band + 0.09, 0.02)]);
      colors.push(pick(rng, [0xd9c38a, 0xe8e0cc, 0x1c1a18], 0xd9c38a));
    }
    if (thick < 5 && rng() < 0.17 && t < length - 1.2) {
      const lean = 0.2 + 0.14 * rng();
      faces.push(spine(t, width, height * 0.97, lean));
      colors.push(anyBook(rng));
      t += lean + width + 0.3 * rng();
    }
    t += 0.02;
  }
  const geometry = polygons(faces, colors);
  // 上緣在上一層板的影子裡。
  const [positions, paint] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const light = 1 - 0.55 * ((positions.getY(index) - y) / room) ** 2;
    paint.setXYZ(index, paint.getX(index) * light, paint.getY(index) * light, paint.getZ(index) * light);
  }
  return geometry;
}

interface Bookcase {
  /** 左右兩端，照正面看的方向給。 */
  readonly from: Spot;
  readonly to: Spot;
  readonly base: number;
  readonly rows: number;
  readonly room: number;
  readonly thick: number;
  readonly wood: number;
}

/** 一座書架：一層一層的書、背板、層板與每 3 ft 一根直板的前緣。最下面兩層多半被擋住，書畫得粗一點。 */
export function bookcase({ from, to, base, rows, room, thick, wood }: Bookcase, rng: Rng): BufferGeometry[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const at = (t: number, y: number, out: number): Vector3 => new Vector3(from[0] + dx * t - dz * out, y, from[1] + dz * t + dx * out);
  const strip = (t0: number, t1: number, y0: number, y1: number, out: number): Vector3[] => [at(t0, y0, out), at(t1, y0, out), at(t1, y1, out), at(t0, y1, out)];
  const pitch = room + 0.11;
  const top = base + rows * pitch;
  const bays = Math.max(1, Math.round(length / 3.2));
  const edges = [strip(0, length, 0, base, 0.07), strip(0, length, top, top + 0.2, 0.1)];
  for (let row = 0; row < rows; row += 1) {
    edges.push(strip(0, length, base + row * pitch, base + row * pitch + 0.1, 0.06));
  }
  for (let bay = 0; bay <= bays; bay += 1) {
    const middle = Math.min(length - 0.06, Math.max(0.06, (length * bay) / bays));
    edges.push(strip(middle - 0.06, middle + 0.06, base, top, 0.08));
  }
  return [
    plain(polygons([strip(0, length, 0, top, -0.06)], shade(wood, 0.32))),
    ...Array.from({ length: rows }, (_, row) => plain(bookRow(from, to, base + row * pitch + 0.1, room, row < 2 ? Math.max(thick * 1.6, 3.5) : thick, rng))),
    plain(polygons(edges, wood)),
  ];
}

/** 一疊平放的書：每一本的書背、最上面那本的封面、右側的書口；low 兩本併成一本。 */
export function bookStack(x: number, y: number, z: number, height: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const merge = detail === 'low' ? 2 : 1;
  const count = Math.ceil(height / merge);
  const at = (u: number, v: number, w: number): Vector3 => new Vector3(u, v, w);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  let low = y;
  for (let book = 0; book < count; book += 1) {
    const [half, tall, shift] = [0.36 + 0.1 * rng(), (0.08 + 0.09 * rng()) * merge, (rng() - 0.5) * 0.09];
    const [left, right, front, back, high] = [x + shift - half, x + shift + half, z + 0.25 + shift * 0.6, z - 0.25, low + tall];
    const color = shade(anyBook(rng), 0.9 + 0.3 * rng());
    faces.push([at(left, low, front), at(right, low, front), at(right, high, front), at(left, high, front)]);
    colors.push(color);
    if (book === count - 1) {
      faces.push([at(left, high, front), at(right, high, front), at(right, high, back), at(left, high, back)]);
      colors.push(color);
    }
    low = high;
  }
  // 右側的書口（往西開的時候看得到的那一面）。
  faces.push([at(x + 0.38, y, z + 0.25), at(x + 0.38, y, z - 0.25), at(x + 0.38, low, z - 0.25), at(x + 0.38, low, z + 0.25)]);
  colors.push(0xd9d0ba);
  return plain(polygons(faces, colors));
}

/** 封面朝外、靠在小架子上的一本書：封面、一塊圖、兩行書名的位置。 */
export function facedBook(x: number, y: number, z: number, height: number, rng: Rng): BufferGeometry {
  const half = height * (0.33 + 0.05 * rng());
  const at = (u: number, v: number, out: number): Vector3 => new Vector3(x + u * half, y + v * height * 0.97, z - v * height * 0.26 + out);
  const patch = (u: number, v0: number, v1: number, out: number): Vector3[] => [at(-u, v0, out), at(u, v0, out), at(u, v1, out), at(-u, v1, out)];
  const low = 0.12 + 0.3 * rng();
  return plain(polygons([patch(1, 0, 1, 0), patch(0.78, low, low + 0.4, 0.02), patch(0.6, 0.85, 0.92, 0.02), patch(0.42, 0.05, 0.09, 0.02)], [anyBook(rng), anyBook(rng), 0xeee6d2, 0xeee6d2]));
}

/** 一張書桌：桌面、桌腳，後面一排封面朝外、前面一疊一疊。 */
export function bookTable(x: number, z: number, width: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const wood = 0x7a4f2c;
  const parts = [
    item(x - width / 2, x + width / 2, 2.5, 2.66, z - 1.3, z + 1.3, wood),
    ...[-1, 1].map((side) => face(x + side * (width / 2 - 0.2) - 0.09, x + side * (width / 2 - 0.2) + 0.09, 0, 2.5, z + 1.15, shade(wood, 0.8))),
  ];
  for (let at = x - width / 2 + 0.6; at < x + width / 2 - 0.4; at += detail === 'low' ? 2.4 : 0.95) {
    parts.push(bookStack(at, 2.66, z + 0.7, 2 + Math.floor(rng() * 6), detail, rng));
    if (detail === 'high') {
      parts.push(rng() < 0.6 ? facedBook(at, 2.66, z - 0.4, 0.95, rng) : bookStack(at, 2.66, z - 0.5, 4 + Math.floor(rng() * 6), detail, rng));
    }
  }
  return parts;
}

/** 坐在櫥窗裡往外看的黑貓。 */
function cat(x: number, y: number, z: number, detail: VehicleDetail): BufferGeometry[] {
  const fur = 0x2a2624;
  const segments = detail === 'low' ? 4 : 7;
  const profile = [[0.33, 0], [0.36, 0.2], [0.28, 0.55], [0.17, 0.86], [0.15, 0.9], [0.23, 1.02], [0.22, 1.16], [0.02, 1.27]].map(([radius = 0, up = 0]) => new Vector2(radius, up));
  const ear = (side: number): Vector3[] => [new Vector3(x + side * 0.13 - 0.08, y + 1.18, z), new Vector3(x + side * 0.13 + 0.08, y + 1.18, z), new Vector3(x + side * 0.16, y + 1.42, z)];
  return [
    plain(tinted(new LatheGeometry(profile, segments, -Math.PI / 2, Math.PI).scale(1, 1, 0.8).translate(x, y, z), fur)),
    plain(polygons([ear(-1), ear(1)], fur)),
    plain(only(bar([x + 0.25, y + 0.08, z + 0.1], [x + 0.78, y + 0.06, z + 0.28], 0.11, fur), 'left', 'right', 'up', 'down')),
    ...[-1, 1].map((side) => dot(0.035, x + side * 0.09, y + 1.1, z + 0.2, 0xd9b23a, 5)),
  ];
}

/**
 * 書店：後牆與兩側整面的書架與一把梯子、往裡走的矮書架、櫥窗台上封面朝外的書、書桌、窗邊的扶手椅與閱讀燈、乳白玻璃的吊燈。
 * @param bays 櫥窗的左右兩端
 */
export function bookInterior(bays: readonly Bay[], detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0xb00c);
  const low = detail === 'low';
  const [x0, x1, backZ, ceiling] = [-41.2, 25.2, -20, 11];
  const [wood, dark] = [0x6b4427, 0x4a2f1c];
  const parts = roomShell({ x0, x1, frontZ: -1.95, backZ, ceiling, floorColor: 0x94683e, wallColor: 0xd9c79c, ceilingColor: 0xcabf9f });
  const lights: BufferGeometry[] = [];

  // 頂到天花板下的書牆。右邊那一面要從西邊回頭才看得到，書畫得粗。
  const walls = low ? { base: 0.5, rows: 5, room: 1.5, wood } : { base: 0.5, rows: 7, room: 1.1, wood };
  parts.push(
    ...bookcase({ ...walls, from: [x0 + 0.4, backZ + 1.1], to: [x1 - 0.4, backZ + 1.1], thick: low ? 8 : 1.35 }, rng),
    ...bookcase({ ...walls, from: [x0 + 1.1, -3.4], to: [x0 + 1.1, backZ + 1.4], thick: low ? 9 : 1.6 }, rng),
    ...(low ? [] : bookcase({ ...walls, from: [x1 - 1.1, backZ + 1.4], to: [x1 - 1.1, -3.4], thick: 3 }, rng)),
  );
  // 書架頂上堆不下的書與紙箱、天花板的樑。
  const shelfTop = walls.base + walls.rows * (walls.room + 0.11) + 0.2;
  for (let x = x0 + 2.4; x < x1 - 2; x += low ? 14 : 3.4) {
    if (rng() < 0.4) {
      parts.push(item(x - 0.7, x + 0.7, shelfTop, shelfTop + 0.8, backZ + 0.3, backZ + 1.1, 0xa9835a));
    } else {
      parts.push(bookStack(x, shelfTop, backZ + 0.8, 3 + Math.floor(rng() * 4), detail, rng));
    }
  }
  for (let x = x0 + 5.5; x < x1; x += 11) {
    parts.push(plain(only(block(x - 0.35, x + 0.35, ceiling - 0.6, ceiling, backZ, -2.4, 0xa8936a), 'left', 'right', 'down')));
  }
  // 靠在書牆上的梯子與它的銅軌。
  parts.push(face(x0 + 0.4, x1 - 0.4, 7.9, 8.02, backZ + 1.35, 0xb58a3c));
  for (const side of [-0.65, 0.65]) {
    parts.push(plain(only(bar([-29 + side, 0.1, backZ + 3.4], [-29 + side, 8.4, backZ + 1.5], 0.16, 0xa8743e), 'left', 'right', 'up')));
  }
  for (let rung = 1; rung < 8; rung += 1) {
    parts.push(face(-29.6, -28.4, rung, rung + 0.12, backZ + 3.45 - rung * 0.23, 0xa8743e));
  }

  // 往裡走的矮書架：面向櫥窗的那一端擺兩本封面朝外的。
  for (const x of low ? [-36.4, -23.4, 6.4] : [-36.4, -30, -23.4, 6.4, 20.6]) {
    const [near, far, high] = [-9.4, -15.6, 5.2];
    const island = { base: 0.4, rows: 4, room: 1.05, wood };
    parts.push(
      ...bookcase({ ...island, from: [x + 0.85, near], to: [x + 0.85, far], thick: low ? 9 : 2 }, rng),
      ...(low ? [] : bookcase({ ...island, from: [x - 0.85, far], to: [x - 0.85, near], thick: 4 }, rng)),
      item(x - 1, x + 1, 0, high, near - 0.1, near, shade(wood, 0.8)),
      item(x - 1.05, x + 1.05, high, high + 0.14, far, near + 0.08, wood),
      facedBook(x - 0.4, 3.6, near + 0.35, 0.95, rng),
      facedBook(x + 0.42, 3.6, near + 0.35, 0.9, rng),
      face(x - 0.85, x + 0.85, 3.5, 3.6, near + 0.4, wood),
      face(x - 0.6, x + 0.6, 4.72, 5.02, near + 0.02, 0xe6dcc0),
      bookStack(x + 0.2, high + 0.14, near - 0.6, 4, detail, rng),
    );
  }
  parts.push(...bookTable(-32.6, -6.2, 6.4, detail, rng), ...bookTable(-23.6, -6.4, 5.6, detail, rng), ...bookTable(7.4, -6.2, 6.6, detail, rng));

  // 櫥窗台：前面一排封面朝外的，中間夾幾疊；靠門那一格坐著店貓。
  const pet = -18.4;
  for (const [left, right] of bays) {
    parts.push(item(left, right, 0, 2.46, -3.7, -1.95, dark), item(left, right, 2.46, 2.52, -3.75, -1.95, 0x9c7145), item(left + 0.3, right - 0.3, 2.52, 3.1, -3.6, -3.15, 0x8a5f38));
    for (let x = left + 0.55; x < right - 0.4; x += low ? 2 : 0.92) {
      if (Math.abs(x - pet) < 0.8) {
        continue;
      }
      parts.push(rng() < 0.68 ? facedBook(x, 2.52, -2.35 - 0.25 * rng(), 0.88 + 0.28 * rng(), rng) : bookStack(x, 2.52, -2.5, 3 + Math.floor(rng() * 7), detail, rng));
      if (rng() < 0.7) {
        parts.push(facedBook(x + 0.4, 3.1, -3.3, 0.95 + 0.2 * rng(), rng));
      }
    }
  }
  parts.push(...cat(pet, 2.52, -2.55, detail));

  // 窗邊的閱讀角：地毯、扶手椅、小圓桌、立燈。
  const [chair, chairZ, leather] = [14.4, -6.4, 0xb8641f];
  parts.push(
    item(11.4, 19, 0.02, 0.08, -9, -4.4, 0x7a2f2a),
    item(chair - 1.35, chair + 1.35, 0.5, 1.7, chairZ - 1.2, chairZ + 1.3, leather),
    item(chair - 1.05, chair + 1.05, 1.7, 2.05, chairZ - 0.9, chairZ + 1.35, shade(leather, 1.15)),
    item(chair - 1.3, chair + 1.3, 1.6, 4.1, chairZ - 1.7, chairZ - 0.9, shade(leather, 0.95)),
    item(chair - 1.75, chair - 1.15, 0.5, 2.75, chairZ - 1.2, chairZ + 1.35, shade(leather, 0.9)),
    item(chair + 1.15, chair + 1.75, 0.5, 2.75, chairZ - 1.2, chairZ + 1.35, shade(leather, 0.9)),
    item(chair - 0.7, chair + 0.6, 2.1, 3.1, chairZ - 0.95, chairZ - 0.6, 0x2f6f78),
    plain(disc(0.95, 17.6, 2.15, -6, 0x7a4f2c, 10)),
    round(0.95, 0.95, 0.1, 17.6, 2.05, -6, 0x6b4427, 6),
    face(17.52, 17.68, 0, 2.1, -6, dark),
    bookStack(17.5, 2.15, -6, 4, detail, rng),
    face(18.66, 18.74, 0.1, 5.9, -6.6, 0x8a6a30),
  );
  lights.push(glowing(round(0.42, 0.85, 0.95, 18.7, 5.5, -6.6, 0xffffff, low ? 4 : 8), [2.7, 1.75, 0.75]));

  // 正對著門的櫃台與店員、店裡的客人。
  parts.push(
    item(-12.6, -3.4, 0, 3.4, -14.6, -12.6, 0x2c5a58),
    item(-12.8, -3.2, 3.4, 3.58, -14.8, -12.4, 0xa8743e),
    bookStack(-11.4, 3.58, -13, 7, detail, rng),
    bookStack(-10.2, 3.58, -13.2, 5, detail, rng),
    item(-6.6, -5.2, 3.58, 4.6, -13.9, -13.2, 0x2a2826),
    ...person(-7.9, -15.6, { coat: 0x5a7a68, hair: 0x6b4a2e, apron: 0x3a4a44 }, detail),
    ...person(3, -9.6, { coat: 0x4a6484, away: true }, detail),
    ...(low ? [] : [...person(-27.4, -9.4, { coat: 0xa8503c, hair: 0x9a948a }, detail), ...person(10.6, -13.8, { coat: 0x59605f, hair: 0x4a2f1e, away: true }, detail)]),
  );
  for (const [x, z] of [[-35, -6.5], [-25.5, -6.5], [-15.8, -9.6], [-0.2, -9.6], [9.5, -6.5], [20.5, -8.4], [-31, -13.5], [14, -13.5]] as const) {
    parts.push(face(x - 0.025, x + 0.025, 8.5, ceiling, z, 0x8a6a30));
    lights.push(glowing(new SphereGeometry(0.5, low ? 3 : 5, low ? 3 : 5, 0, Math.PI).scale(1, 0.88, 1).translate(x, 8.1, z), [2.3, 1.85, 1.2]));
  }
  return [...lightRoom(parts, [1.5, 1.12, 0.68], backZ), ...lights];
}

// ── 麵館 ─────────────────────────────────────────────────────────────────

/**
 * 一隻紙鶴，頭朝左、身體的中心在原點、寬約 size：每一折一個面，翅膀往前翹，光一照深淺就不同。
 * 正面朝 +Z；窗邊吊的小的與牆上的大的都是這一隻。
 */
export function foldedCrane(size: number, color: number): BufferGeometry {
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x * size * 0.29, y * size * 0.29, z * size * 0.29);
  return polygons(
    [
      // 後面的翅膀、尾巴、脖子、頭、身體的兩個面、前面的翅膀（一折為二）。
      [at(-0.5, -0.05, 0), at(0.3, 0, 0), at(-0.6, 1.5, 0.02)],
      [at(0.35, -0.42, 0.1), at(1.8, 0.85, 0.04), at(0.5, 0.02, 0.05)],
      [at(-0.6, -0.4, 0.1), at(-0.42, 0.02, 0.05), at(-1.45, 1, 0.05)],
      [at(-1.78, 0.52, 0.03), at(-1.24, 0.78, 0.08), at(-1.45, 1, 0.05)],
      [at(-0.6, -0.4, 0.1), at(0, -0.72, 0.16), at(0, 0.1, 0.3), at(-0.42, 0.02, 0.05)],
      [at(0, -0.72, 0.16), at(0.6, -0.36, 0.08), at(0.5, 0.02, 0.05), at(0, 0.1, 0.3)],
      [at(-0.42, -0.08, 0.2), at(0.1, -0.1, 0.34), at(0.7, 1.62, 0.5)],
      [at(0.1, -0.1, 0.34), at(0.62, -0.04, 0.16), at(0.7, 1.62, 0.5)],
    ],
    [0.74, 0.92, 0.95, 0.86, 0.9, 0.78, 1, 0.88].map((tone) => shade(color, tone)),
  );
}

/** 麵館：靠窗的小桌、長吧台與一排圓凳、後面的開放廚房（排煙罩、湯鍋、吊著的鍋子）、一排吊燈、窗邊一串串紙鶴；門後是一面透光的紙拉門。 */
export function noodleInterior(window: Bay, detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0x4e0d);
  const low = detail === 'low';
  const [x0, x1, backZ, ceiling] = [-104.4, -42.6, -18, 10.45];
  const segments = low ? 4 : 7;
  const [cedar, steel] = [0xa87a4c, 0xaeb4b6];
  const parts = roomShell({ x0, x1, frontZ: -2, backZ, ceiling, floorColor: 0x575049, wallColor: 0xb09674, ceilingColor: 0x322b26 });
  const lights: BufferGeometry[] = [];
  const [bar0, bar1] = [window[0] + 1, window[1] - 2.4];

  // 廚房：白磁磚的牆、一層瓶罐一層碗、不鏽鋼工作台、三口湯鍋。
  parts.push(
    face(bar0, bar1, 0, 9, backZ + 0.05, 0xc9c7bd),
    ...[2.8, 4, 5.2, 6.4, 7.6].map((y) => face(bar0, bar1, y, y + 0.05, backZ + 0.08, 0x8f8d84)),
    stocked([bar0 + 1, backZ + 0.9], [bar1 - 1, backZ + 0.9], 4.5, 1, GROCERY + 4, 0.15),
    item(bar0 + 1, bar1 - 1, 4.38, 4.5, backZ + 0.1, backZ + 1, 0x7a4f2c),
    item(bar0 + 1, bar1 - 1, 5.86, 5.96, backZ + 0.1, backZ + 1, 0x7a4f2c),
    item(bar0 + 0.6, bar1 - 0.6, 0, 3, -15.6, -13.4, steel),
  );
  for (let x = bar0 + 1.6; x < bar1 - 1.4; x += low ? 2.6 : 0.86) {
    parts.push(round(0.34, 0.18, 0.26, x, 5.96, backZ + 0.55, pick(rng, [0xe9e4d6, 0x2f4d78, 0x25282c, 0xe9e4d6], 0xe9e4d6), segments));
  }
  for (const x of [-95.6, -91.4, -87.2]) {
    parts.push(
      round(0.95, 0.95, 1.5, x, 3.05, -14.4, shade(steel, 1.05), segments + 1),
      round(0.98, 0.98, 0.1, x, 4.45, -14.4, 0xe4e8e8, segments + 1),
      face(x - 0.35, x + 0.35, 3.9, 4, -13.42, 0x6d7274),
    );
    lights.push(glowing(only(block(x - 0.6, x + 0.6, 2.86, 3, -13.4, -13.36, 0xffffff), 'front'), [2.6, 0.9, 0.2]));
  }
  // 排煙罩：下緣一圈直的邊，往上收進煙管，面上幾道焊縫；罩子底下一條燈。
  const [hood0, hood1] = [-98.4, -78];
  const lean = (x: number, t: number): Vector3 => new Vector3(x + (x < (hood0 + hood1) / 2 ? 5 : -5) * t, 6.7 + 2 * t, -12.9 - 2.1 * t);
  parts.push(
    plain(polygons([[lean(hood0, 0), lean(hood1, 0), lean(hood1, 1), lean(hood0, 1)]], 0x7f878a)),
    face(hood0, hood1, 6.2, 6.7, -12.9, 0xccd2d3),
    face(hood0 + 5, hood1 - 5, 8.7, ceiling, -15, 0x6e7679),
    face(hood0 + 0.4, hood1 - 0.4, 5.62, 5.7, -12.6, 0x3a3d3f),
    ...[-93.4, -88.2, -83].map((x) => face(x - 0.03, x + 0.03, 6.2, 6.7, -12.88, 0x7c8385)),
  );
  lights.push(glowing(only(block(hood0 + 0.5, hood1 - 0.5, 6.1, 6.2, -13, -12.95, 0xffffff), 'front'), [2.6, 2.2, 1.5]));
  // 吊著的鍋子：鐵的、鋼的，偶爾一個銅的；盤面裡面比邊緣暗。
  for (let x = hood0 + 1; x < hood1 - 0.6; x += low ? 2.8 : 1.35) {
    const radius = 0.24 + 0.2 * rng();
    const pan = pick(rng, [0x2b2d2f, 0x3b3e40, 0x7d8486, 0x2b2d2f, 0x9a6238], 0x3b3e40);
    parts.push(
      face(x - 0.05, x + 0.05, 4.7, 5.66, -12.55, shade(pan, 0.8)),
      dot(radius, x, 4.6, -12.5, shade(pan, 1.25), low ? 6 : 12),
      dot(radius * 0.8, x, 4.58, -12.47, shade(pan, 0.7), low ? 6 : 12),
    );
  }

  // 長吧台：直條的木板、厚檯面、碗、一排圓凳，幾個人背對著窗坐著。
  parts.push(
    item(bar0, bar1, 0, 3.3, -10.4, -8.7, 0x64442b),
    item(bar0 - 0.25, bar1 + 0.25, 3.3, 3.58, -10.7, -8.2, cedar),
    item(bar0, bar1, 4.3, 4.42, -11.2, -10.4, cedar),
  );
  for (let x = bar0 + 0.6; x < bar1; x += low ? 3 : 0.8) {
    parts.push(face(x - 0.04, x + 0.04, 0.25, 3.28, -8.67, 0x2f1f14));
  }
  const guests = new Map([
    [2, { coat: 0x8a9166, hair: 0x211a17 }],
    [3, { coat: 0x5d7088, hair: 0x5a3c26 }],
    [8, { coat: 0xc4b8a4, hair: 0x8d8780 }],
  ]);
  for (let seat = 0; bar0 + 1.6 + seat * 2.75 < bar1 - 0.8; seat += 1) {
    const x = bar0 + 1.6 + seat * 2.75;
    parts.push(plain(disc(0.56, x, 2.35, -7.4, 0x80573a, low ? 5 : 10)), face(x - 0.07, x + 0.07, 0, 2.2, -7.4, 0x1d1c1b));
    if (!low) {
      parts.push(round(0.56, 0.5, 0.2, x, 2.15, -7.4, 0x64442b, segments));
    }
    if (seat % 2 === 0) {
      parts.push(round(0.42, 0.2, 0.3, x, 3.58, -8.8, seat % 4 === 0 ? 0x8a2f24 : 0x25282c, segments));
    } else {
      const lamp = pendant(x, 6.9, -9.2, 0.62, ceiling, 0x23211f, [4, 2.7, 1.2], detail);
      parts.push(...lamp.solid);
      lights.push(lamp.light);
    }
    const guest = guests.get(seat);
    if (guest !== undefined && (seat === 3 || !low)) {
      parts.push(...person(x, -7.4, { ...guest, seat: 2.35, away: true }, detail));
    }
  }
  parts.push(...person(-93.4, -12, { coat: 0xe6e2d8, apron: 0x3d4a62 }, detail), ...(low ? [] : person(-83.6, -12, { coat: 0xe6e2d8, hair: 0x17130f, apron: 0x3d4a62 }, detail)));

  // 靠窗的小桌與長凳。
  for (const x of [-97.6, -90.2, -82.8, -75.4, -68.6]) {
    parts.push(item(x - 1.3, x + 1.3, 2.42, 2.56, -5.6, -3.7, cedar), face(x - 0.1, x + 0.1, 0, 2.42, -4.6, 0x1d1c1b), item(x - 0.18, x + 0.18, 2.56, 3, -4.9, -4.6, 0x8a2f24));
    for (const side of [-1, 1]) {
      parts.push(item(x + side * 2.1 - 0.5, x + side * 2.1 + 0.5, 1.4, 1.55, -5.4, -3.9, 0x74502f));
    }
  }
  // 窗邊一串串紙鶴。
  for (let x = window[0] + 1.1; x < window[1] - 0.8; x += low ? 5.2 : 2.35) {
    const drop = 6.1 + 1.3 * rng();
    parts.push(face(x - 0.012, x + 0.012, drop, ceiling, -2.75, 0xd8cdb4));
    for (let y = drop; y < 8.1; y += low ? 1 : 0.62) {
      const paper = pick(rng, [0xf2eee2, 0xc23a2a, 0xe2b04a, 0x3f6a9a, 0x7fa27a, 0xf2eee2], 0xf2eee2);
      parts.push(plain(foldedCrane(0.72, paper).rotateY((rng() - 0.5) * 1.5).translate(x, y, -2.7)));
    }
  }

  // 吧台右邊：杉木格柵的隔間，前面一個放清酒的矮櫃。
  for (let x = bar1 + 0.8; x < -61.8; x += low ? 1 : 0.42) {
    parts.push(face(x, x + 0.2, 0, 9.4, -11, shade(cedar, 0.8 + 0.3 * rng())));
  }
  parts.push(item(bar1 + 1, -62.4, 0, 3, -10.6, -9, 0x64442b), stocked([bar1 + 1.2, -9.4], [-62.6, -9.4], 3, 1, GROCERY + 2, 0.62));
  // 左邊側牆：半截的木牆裙、三幅染布、一層陶罐。
  parts.push(onLeftWall(x0 + 0.06, backZ, -2.2, 0, 3.4, 0x7a563a), onLeftWall(x0 + 0.1, backZ, -2.2, 3.4, 3.56, cedar));
  for (const [z, cloth, mark] of [[-5.2, 0x2d3f5e, 0xd9cfb8], [-8.8, 0xd3c7ac, 0x9e3526], [-12.4, 0x2d3f5e, 0xd9cfb8]] as const) {
    parts.push(onLeftWall(x0 + 0.08, z - 1.1, z + 1.1, 4.5, 8.4, cloth), plain(tinted(new CircleGeometry(0.62, low ? 7 : 14).rotateY(Math.PI / 2).translate(x0 + 0.12, 6.6, z), mark)));
  }

  // 門後：透光的紙拉門、候位的矮櫃、帶位的人。
  const [screen0, screen1] = [-61.6, -43.4];
  lights.push(glowing(only(block(screen0, screen1, 0.6, 9, -9.1, -9, 0xffffff), 'front'), [0.86, 0.68, 0.45]));
  for (let x = screen0; x < screen1 + 0.1; x += low ? 2.6 : 1.3) {
    lights.push(face(x - 0.05, x + 0.05, 0, 9, -8.95, 0x4a2f1c));
  }
  for (const y of [0.5, 2.3, 4.1, 5.9, 7.7, 9]) {
    lights.push(face(screen0, screen1, y - 0.05, y + 0.05, -8.93, 0x4a2f1c));
  }
  parts.push(item(-49.6, -46.2, 0, 3.4, -7.4, -6, 0x64442b), item(-49.8, -46, 3.4, 3.55, -7.6, -5.8, cedar), ...person(-52.8, -7.4, { coat: 0x565a62, apron: 0x2f3b55 }, detail));
  return [...lightRoom(parts, [1.42, 1.08, 0.72], backZ), ...lights];
}

// ── 麵包店 ───────────────────────────────────────────────────────────────

/** 一個麵包：半個橢圓球朝外的那一半，頂上烤得深、邊緣淺，正面一道割紋。長邊沿著 x，底的中心在 (x, y, z)。 */
export function loaf(x: number, y: number, z: number, length: number, width: number, height: number, color: number, detail: VehicleDetail): BufferGeometry[] {
  const crust = tinted(new SphereGeometry(1, detail === 'low' ? 3 : 4, detail === 'low' ? 2 : 3, 0, Math.PI, 0, Math.PI / 2), color);
  const [positions, colors] = [crust.getAttribute('position'), crust.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const light = 1.25 - 0.45 * positions.getY(index);
    colors.setXYZ(index, colors.getX(index) * light, colors.getY(index) * light, colors.getZ(index) * light);
  }
  const body = crust.scale(length / 2, height, width / 2).translate(x, y, z);
  if (detail === 'low') {
    return [body];
  }
  const at = (u: number, v: number): Vector3 => new Vector3(x + u * length, y + v * height, z + Math.sqrt(Math.max(0, 1 - v * v - (2 * u) ** 2)) * (width / 2) + 0.03);
  return [body, polygons([[at(-0.16, 0.42), at(-0.1, 0.4), at(0.16, 0.72), at(0.1, 0.76)]], shade(color, 1.55))];
}

const CRUSTS = [0xa9692e, 0xb97d3c, 0x8d5427, 0xc4904e, 0x9b5d2a] as const;

/** 高腳盤上的蛋糕：盤子、蛋糕身、頂上一圈奶油或水果。 */
export function cake(x: number, y: number, z: number, radius: number, [frosting, topping]: readonly [number, number], detail: VehicleDetail): BufferGeometry[] {
  const [half, full] = detail === 'low' ? [3, 6] : [7, 14];
  const [plate, tall] = [y + 0.55, radius * 0.95];
  const parts = [
    round(radius * 1.35, 0.2, detail === 'low' ? 0.5 : 0.06, x, plate - (detail === 'low' ? 0.49 : 0.05), z, 0xf0ede4, half),
    round(radius, radius, tall, x, plate + 0.01, z, frosting, half),
    plain(disc(radius, x, plate + tall, z, shade(frosting, 1.06), full)),
  ];
  if (detail === 'high') {
    parts.push(round(0.07, 0.3, 0.55, x, y, z, 0xe9e6dc, half), round(radius * 0.7, radius * 0.86, 0.13, x, plate + tall, z, topping, half));
  }
  return parts;
}

/**
 * 麵包店：滿牆的麵包架、玻璃櫃台與高腳盤上的蛋糕、黑板牆（只有粉筆線條，沒有字）、嵌在牆裡的烤箱、一排奶油黃的吊燈。
 * @param windows 四面大窗的左右兩端，由左到右
 */
export function bakeryInterior(windows: readonly Bay[], detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0xba4e);
  const low = detail === 'low';
  const [x0, x1, backZ, ceiling] = [26.8, 104.2, -16, 10.8];
  const segments = low ? 4 : 7;
  const [oak, cream] = [0xa9763f, 0xefe4ca];
  const parts = roomShell({ x0, x1, frontZ: -1.95, backZ, ceiling, floorColor: 0xa07a5e, wallColor: 0xe6d8b4, ceilingColor: 0xd9cfb6 });
  const lights: BufferGeometry[] = [];
  const bread = (x: number, y: number, z: number, length: number, width: number, height: number, bake: number): BufferGeometry[] =>
    loaf(x, y, z, length * (0.9 + 0.2 * rng()), width, height * (0.9 + 0.2 * rng()), shade(bake, 0.9 + 0.2 * rng()), detail).map(plain);

  // 左邊的麵包架，每一層一種：一籃一籃插著的長棍、圓的鄉村麵包、長的、小餐包、撒了麵粉的；層板前面掛著小價牌，頂上放空籃子。
  const [rack0, rack1, rackZ] = [28, 50.4, -9];
  parts.push(item(rack0, rack1, 0, 8.6, rackZ - 1.9, rackZ - 1.7, 0xa98455), item(rack0 - 0.2, rack1 + 0.2, 8.6, 8.8, rackZ - 1.8, rackZ + 0.5, 0x7a5634));
  const tiers = [[0.7, 1.5, 0, 0, 0], [3.3, 1, 0.94, 0.9, 0.55], [4.65, 1.38, 1.3, 0.66, 0.46], [5.95, 0.6, 0.53, 0.56, 0.36], [7.2, 1.12, 1.02, 0.86, 0.5]] as const;
  for (const [tier, [y, pitch, length, width, height]] of tiers.entries()) {
    parts.push(item(rack0, rack1, y - 0.12, y, rackZ - 1.6, rackZ + 0.35, oak), face(rack0, rack1, y, y + 0.16, rackZ + 0.36, shade(oak, 0.8)));
    for (let x = rack0 + 0.75; x < rack1 - 0.5; x += low ? Math.max(1.9, pitch) : pitch) {
      if (tier > 0) {
        const bake = tier === 4 ? 0xcfb48c : pick(rng, CRUSTS, 0xa9692e);
        parts.push(...bread(x, y + 0.02, rackZ - 0.1, low ? 1.25 : length, width, height, bake));
        continue;
      }
      parts.push(round(0.62, 0.5, 1, x, y, rackZ - 0.3, 0x8f6236, segments));
      for (let stick = 0; stick < (low ? 2 : 5); stick += 1) {
        const [from, tip] = [x - 0.36 + stick * (low ? 0.6 : 0.18), 1.9 + 0.5 * rng()];
        parts.push(plain(only(bar([from, y + 0.6, rackZ - 0.3], [from + (rng() - 0.5) * 0.4, y + tip, rackZ - 0.5], 0.2, pick(rng, CRUSTS, 0xb97d3c)), 'left', 'right', 'up', 'down')));
      }
    }
    for (let x = rack0 + 1.4; x < rack1 && tier > 0 && !low; x += 2.6) {
      parts.push(face(x - 0.2, x + 0.2, y - 0.16, y + 0.1, rackZ + 0.43, 0xf0ead8));
    }
  }
  for (let x = rack0 + 1.6; x < rack1 - 1; x += low ? 6.4 : 3.2) {
    parts.push(round(0.86, 0.66, 0.5 + 0.35 * rng(), x, 8.8, rackZ - 0.5, pick(rng, [0x9a6a3a, 0xb08a52, 0x7d5630], 0x9a6a3a), segments));
  }
  for (let x = rack0 + 0.05; x < rack1; x += 5.58) {
    parts.push(item(x - 0.1, x + 0.1, 0, 8.6, rackZ - 1.6, rackZ + 0.4, 0x7a5634));
  }

  // 中間：白磁磚的櫃台，玻璃櫃裡兩層糕點、櫃上一排蛋糕；後面是黑板牆與一層瓶罐。
  const [case0, case1, caseZ] = [52.6, 80.4, -8];
  parts.push(
    item(case0, case1, 0, 1.5, caseZ - 2, caseZ, cream),
    face(case0, case1, 1.05, 1.18, caseZ + 0.03, 0x35608f),
    item(case0, case1, 1.5, 3.3, caseZ - 2, caseZ - 1.7, 0xb99763),
    item(case0 - 0.1, case1 + 0.1, 3.9, 4.02, caseZ - 2.1, caseZ + 0.05, 0xe9e6dc),
    stocked([case0 + 1, backZ + 0.8], [case1 - 1, backZ + 0.8], 4.5, 1, GROCERY + 4, 0.4),
    item(case0 + 1, case1 - 1, 4.36, 4.5, backZ, backZ + 0.9, oak),
  );
  for (const y of [1.62, 2.7]) {
    parts.push(item(case0, case1, y - 0.1, y, caseZ - 1.7, caseZ - 0.1, 0xe2ded2));
    for (let x = case0 + 0.5; x < case1 - 0.4; x += low ? 2.6 : 0.72) {
      const sweet = pick(rng, [0xd9a45a, 0x7a4326, 0xf0dcc0, 0xc2543f, 0xe8b4a8, 0xc98a3c], 0xd9a45a);
      parts.push(round(0.16, 0.25, 0.26, x, y, caseZ - 0.5, sweet, low ? 3 : 4));
    }
  }
  lights.push(glowing(only(block(case0 + 0.2, case1 - 0.2, 3.76, 3.86, caseZ - 0.12, caseZ - 0.06, 0xffffff), 'front'), [2.8, 2.2, 1.3]));
  for (let x = case0; x < case1 + 0.1; x += (case1 - case0) / 5) {
    parts.push(face(x - 0.05, x + 0.05, 1.5, 3.95, caseZ, 0xc9c7bf));
  }
  const frostings = [[0xf4ead6, 0xb02a30], [0x5a3320, 0xd9b38a], [0xf2c9c4, 0xf4ead6], [0xf0d58c, 0xf4ead6]] as const;
  for (const [index, x] of (low ? [57.4, 69.4, 75.6] : [54.6, 57.4, 66.2, 69.4, 72.4, 75.6, 78.6]).entries()) {
    parts.push(...cake(x, 4.02, caseZ - 1, 0.5 + 0.12 * (index % 3), frostings[index % 4] ?? frostings[0], detail));
  }
  parts.push(item(60.6, 62, 4.02, 5, caseZ - 1.4, caseZ - 0.7, 0x2c2a28), item(60.7, 61.9, 5, 5.5, caseZ - 1.2, caseZ - 1, 0x3a4648));
  for (const [index, x] of [57, 66.5, 76].entries()) {
    parts.push(face(x - 4.4, x + 4.4, 6.2, 9.7, backZ + 0.1, 0x8a6238), face(x - 4.2, x + 4.2, 6.4, 9.5, backZ + 0.12, 0x22282a));
    // 粉筆：一行一行長短不同的線、一個畫著點心的圓。
    for (let line = 0; line < (low ? 3 : 7); line += 1) {
      const y = 6.7 + line * (low ? 0.85 : 0.36);
      parts.push(face(x - 3.8, x - 2 + 1.6 * rng(), y, y + 0.08, backZ + 0.14, 0xd9d6c8), face(x + 0.5, x + 0.9 + 0.4 * rng(), y, y + 0.08, backZ + 0.14, 0xe6c66a));
    }
    parts.push(dot(0.85, x + 2.8, 7.95, backZ + 0.14, 0xd9d6c8, low ? 7 : 14), dot(0.72, x + 2.8, 7.95, backZ + 0.16, [0x9c5c28, 0x3a4a4c, 0xa84a40][index] ?? 0x9c5c28, low ? 7 : 14));
  }

  // 右邊：嵌在磚牆裡的三層烤箱、烤盤架、揉麵的桌子。
  const [oven0, oven1, ovenZ] = [84.4, 95.6, -12.4];
  parts.push(
    item(82, 98, 0, ceiling, ovenZ - 2, ovenZ - 0.5, 0x94634d),
    ...Array.from({ length: low ? 0 : 20 }, (_, course) => face(82, 98, 0.5 + course * 0.52, 0.54 + course * 0.52, ovenZ - 0.48, 0xb79a82)),
    item(oven0, oven1, 0.6, 8.4, ovenZ - 1, ovenZ, 0xb4babc),
    face(oven0, oven1, 7.5, 8.2, ovenZ + 0.02, 0x7f8688),
  );
  // 零星幾塊燒得深淺不同的磚，看起來才不是一條一條的壁板。
  for (let brick = 0; brick < (low ? 0 : 19 * 23); brick += 1) {
    const course = Math.floor(brick / 23);
    const left = 82 + (brick % 23) * 0.68 + (course % 2) * 0.34;
    if (rng() < 0.18) {
      parts.push(face(left, left + 0.64, 0.54 + course * 0.52, 1.02 + course * 0.52, ovenZ - 0.46, shade(0x94634d, 0.72 + 0.62 * rng())));
    }
  }
  for (const y of [1.2, 3.3, 5.4]) {
    for (const x of [oven0 + 0.5, oven0 + 5.9]) {
      parts.push(face(x, x + 4.8, y, y + 1.7, ovenZ + 0.03, 0x8e9597), face(x + 0.4, x + 4.4, y + 1.36, y + 1.5, ovenZ + 0.16, 0xe4e6e4));
      lights.push(glowing(only(block(x + 0.5, x + 4.3, y + 0.25, y + 1.15, ovenZ, ovenZ + 0.05, 0xffffff), 'front'), y > 5 ? [0.35, 0.17, 0.08] : [1.9, 0.82, 0.22]));
    }
  }
  for (let y = 1; y < 6.8; y += low ? 1.9 : 0.95) {
    parts.push(item(99.2, 102.9, y, y + 0.08, -10.6, -8.8, 0xb4babc));
    for (let x = 99.7; x < 102.8; x += low ? 1.5 : 0.78) {
      parts.push(round(0.2, 0.3, 0.24, x, y + 0.08, -9.3, 0xc4904e, 4));
    }
  }
  parts.push(
    ...[99.1, 103].map((x) => item(x - 0.06, x + 0.06, 0.3, 7.6, -10.6, -8.8, 0x9aa0a2)),
    item(83, 95, 2.7, 2.95, -7.4, -4.6, 0xc99a5c),
    ...[83.4, 94.6].map((x) => face(x - 0.15, x + 0.15, 0, 2.7, -4.8, 0x7a5430)),
    item(92.4, 94, 2.95, 4.5, -6.6, -5.6, 0xe9e0c8),
    face(92.7, 93.7, 3.4, 4, -5.58, 0x35608f),
    ...person(63.8, -11.4, { coat: 0xf0ece2, hair: 0x7a4a2a, apron: 0xd9a94a }, detail),
    ...(low ? [] : [...person(88.6, -8.6, { coat: 0xf0ece2, apron: 0x35608f }, detail), ...person(73.2, -5.9, { coat: 0x4f5a55, hair: 0x33251c, away: true }, detail)]),
  );
  for (let x = 84.2; x < 92; x += low ? 2.1 : 1.05) {
    parts.push(round(0.3, 0.42, 0.34, x, 2.95, -5.4, 0xe9d9b4, 4));
  }

  // 窗台：第一面擺蛋糕，中間兩面擺一籃一籃的麵包。
  for (const [index, [left, right]] of windows.entries()) {
    parts.push(item(left, right, 0, 2.55, -3.9, -1.95, 0xd9cdb0), item(left, right, 2.55, 2.65, -3.95, -1.95, oak));
    for (let x = left + 1; x < right - 0.6 && index < 3; x += low ? 3.5 : 1.75) {
      if (index === 0 && x < left + 9) {
        parts.push(...cake(x, 2.65, -2.9, 0.44 + 0.16 * rng(), pick(rng, frostings, frostings[0]), detail));
      } else {
        parts.push(round(0.72, 0.56, 0.42, x, 2.65, -2.8, 0x9a6a3a, segments));
        for (const [dx, dz] of low ? [[0, 0]] as const : [[0, -0.25], [-0.3, 0], [0.3, 0.1]] as const) {
          parts.push(...bread(x + dx, 3, -2.8 + dz, low ? 1.1 : 0.66, 0.6, 0.36, pick(rng, CRUSTS, 0xa9692e)));
        }
      }
    }
  }
  // 左邊側牆：一層果醬罐、兩幅框起來的畫。
  parts.push(plain(only(block(x0, x0 + 0.7, 4.2, 4.32, -8.6, -2.6, oak), 'right', 'up', 'down', 'front')));
  for (const [z, picture] of [[-3.6, 0xc9b98a], [-6.4, 0x7f9a94]] as const) {
    parts.push(onLeftWall(x0 + 0.08, z - 0.9, z + 0.9, 5.6, 8, 0x7a5634), onLeftWall(x0 + 0.1, z - 0.72, z + 0.72, 5.8, 7.8, picture));
  }
  for (let z = -8.2; z < -2.8; z += low ? 1.6 : 0.62) {
    parts.push(round(0.17, 0.17, 0.44, x0 + 0.38, 4.32, z, pick(rng, [0xa8342e, 0xd98a2e, 0x6a2f4a, 0xc9a43e], 0xa8342e), 4));
  }
  for (let x = 30; x < 103; x += low ? 11.2 : 5.6) {
    const lamp = pendant(x, 8, -5.6, 0.78, ceiling, 0xe8b84a, [4, 2.9, 1.4], detail);
    parts.push(...lamp.solid);
    lights.push(lamp.light);
  }
  return [...lightRoom(parts, [1.38, 1.12, 0.78], backZ), ...lights];
}
