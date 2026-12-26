// 2-1 大街南側六間店玻璃後面的店內：藥局的冷飲吧台、唱片行的唱片箱、麵包店的窯與麵包架、花店的盆栽與冷藏櫃、餐館的卡座與吧台、書店的書牆。
// 零件與材質在 interiorKit.ts；座標與 mainSouth.ts 相同。只從外面看，圓的東西只做朝外的半圈。車由左往右開，看得到的側牆是右邊那一面。
import { Color, LatheGeometry, PlaneGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { dot, face, glowing, GROCERY, item, pick, plain, stocked, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { blossoms, type Blossom, type Span } from './mainSouthKit';
import { BAKERY_BAYS, PHARMACY_BAYS, PHARMACY_SIDE_BAY, RECORD_SMALL_WINDOW, RECORD_WINDOW } from './mainSouthEast';
import { BOOK_BAY_FRONT_FT, BOOK_BAY_SPLAY_FT, BOOK_BAYS, BOOK_SIDE_BAY, DINER_WINDOW, FLORIST_BAYS } from './mainSouthWest';
import { bar, block, only, polygons, rod, shade, type Point } from './partShapes';
import { bookcase, bookRow, bookStack, bookTable, cake, facedBook, loaf, pendant, person, round } from './plazaInterior';
import { spread } from './plazaStores';
import { lettering } from './signLetters';

/** 店裡暖黃的燈光；吊燈的燈泡。 */
const WARM: Rgb = [1.3, 1, 0.68];
const OPAL: Rgb = [2.7, 2.15, 1.35];

// ── 房間與燈光 ───────────────────────────────────────────────────────────

interface Hall {
  readonly x0: number;
  readonly x1: number;
  readonly frontZ: number;
  /** 門退得比較深的店，地板從門檻開始。 */
  readonly doorZ?: number;
  readonly backZ: number;
  readonly ceiling: number;
  readonly floor: number;
  readonly wall: number;
  readonly top: number;
  /** 牆的下半截：多高、什麼顏色。 */
  readonly dado?: readonly [number, number];
}

/** 房間的地板、天花板、後牆與兩側牆；每一面切成幾格，燈光的明暗才看得出來。 */
function hall({ x0, x1, frontZ, doorZ = frontZ, backZ, ceiling, floor, wall, top, dado }: Hall, detail: VehicleDetail): BufferGeometry[] {
  const cells = (length: number): number => Math.max(1, Math.round(length / (detail === 'low' ? 13 : 5)));
  const plane = (wide: number, tall: number, color: number): BufferGeometry => plain(tinted(new PlaneGeometry(wide, tall, cells(wide), cells(tall)), color));
  const [wide, deep, middle, center] = [x1 - x0, frontZ - backZ, (x0 + x1) / 2, (frontZ + backZ) / 2];
  const walls = (y0: number, y1: number, color: number): BufferGeometry[] => [
    plane(wide, y1 - y0, color).translate(middle, (y0 + y1) / 2, backZ),
    plane(deep, y1 - y0, color).rotateY(Math.PI / 2).translate(x0, (y0 + y1) / 2, center),
    plane(deep, y1 - y0, color).rotateY(-Math.PI / 2).translate(x1, (y0 + y1) / 2, center),
  ];
  const [split, lower] = dado ?? [0, wall];
  return [
    plane(wide, doorZ - backZ, floor).rotateX(-Math.PI / 2).translate(middle, 0.02, (doorZ + backZ) / 2),
    plane(wide, deep, top).rotateX(Math.PI / 2).translate(middle, ceiling, center),
    ...(split > 0 ? walls(0, split, lower) : []),
    ...walls(split, ceiling, wall),
  ];
}

/** 吊燈一圈一圈的光：離燈越近越亮，角落與燈罩上面暗。ambient 是照不到燈的地方剩多少。 */
function lampLight(parts: readonly BufferGeometry[], lamps: readonly Point[], [red, green, blue]: Rgb, ambient: number): BufferGeometry[] {
  for (const part of parts) {
    const [positions, normals, colors] = [part.getAttribute('position'), part.getAttribute('normal'), part.getAttribute('color')];
    for (let index = 0; index < positions.count; index += 1) {
      const [nx, ny, nz] = [normals.getX(index), normals.getY(index), normals.getZ(index)];
      let light = ambient * (ny > 0.5 ? 1.15 : ny < -0.5 ? 0.6 : 0.74 + 0.26 * Math.abs(nz));
      for (const [x, y, z] of lamps) {
        const [dx, dy, dz] = [x - positions.getX(index), y - positions.getY(index), z - positions.getZ(index)];
        const square = dx * dx + dy * dy + dz * dz;
        const toward = Math.max(0.35, (nx * dx + ny * dy + nz * dz) / Math.sqrt(square + 0.01));
        light += ((dy < 0 ? 0.35 : 1) * toward * 5) / (square + 8);
      }
      colors.setXYZ(index, colors.getX(index) * light * red, colors.getY(index) * light * green, colors.getZ(index) * light * blue);
    }
  }
  return [...parts];
}

/** 一間店：被燈照亮的東西、自己發光的東西。 */
interface Room {
  readonly parts: BufferGeometry[];
  readonly lights: BufferGeometry[];
  /** 掛一排吊燈。 */
  readonly hang: (xs: readonly number[], y: number, z: number, radius: number, ceiling: number, color: number) => void;
  /** 東西都放好以後打光；ambient 見 lampLight。 */
  readonly lit: (tint: Rgb, ambient: number) => BufferGeometry[];
}
function openRoom(detail: VehicleDetail): Room {
  const [parts, lights, lamps]: [BufferGeometry[], BufferGeometry[], Point[]] = [[], [], []];
  return {
    parts,
    lights,
    hang: (xs, y, z, radius, ceiling, color) => {
      for (const x of xs) {
        const lamp = pendant(x, y, z, radius, ceiling, color, OPAL, detail);
        parts.push(...lamp.solid);
        lights.push(lamp.light);
        lamps.push([x, y, z]);
      }
    },
    lit: (tint, ambient) => [...lampLight(parts, lamps, tint, ambient), ...lights],
  };
}

// ── 小零件 ───────────────────────────────────────────────────────────────

interface Sketch {
  readonly add: (color: number, ...points: readonly Point[]) => void;
  /** 立面圖上的一片長方形。 */
  readonly box: (color: number, x0: number, x1: number, y0: number, y1: number, z: number) => void;
  readonly done: () => BufferGeometry;
}
/** 一片一片的平面圖案，最後合成一個幾何。 */
function sketch(): Sketch {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const add = (color: number, ...points: readonly Point[]): void => {
    faces.push(points.map((point) => new Vector3(...point)));
    colors.push(color);
  };
  return {
    add,
    box: (color, x0, x1, y0, y1, z) => add(color, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]),
    done: () => plain(polygons(faces, colors)),
  };
}

/** 在原點做好、朝 +Z 的一片，掛到右邊的側牆上（朝左）：本地 x 變成由後往前。 */
const onRightWall = (geometry: BufferGeometry, x: number, z: number): BufferGeometry => geometry.rotateY(-Math.PI / 2).translate(x, 0, z);

/** 同樣的一片，掛到左邊的側牆上（朝右）：本地 x 變成由前往後。 */
const onLeftWall = (geometry: BufferGeometry, x: number, z: number): BufferGeometry => geometry.rotateY(Math.PI / 2).translate(x, 0, z);

/** 店裡的人（見 person）；簡化的那一種頭頂是尖的，把髮際那一圈往上提、收小一點，才是圓的頭。 */
function figure(x: number, z: number, look: Parameters<typeof person>[2], detail: VehicleDetail): BufferGeometry[] {
  const parts = person(x, z, look, detail);
  const head = detail === 'low' ? parts[1]?.getAttribute('position') : undefined;
  for (let index = 3; head !== undefined && index < head.count; index += 5) {
    head.setXYZ(index, x + (head.getX(index) - x) * 0.86, head.getY(index) + 0.17, z + (head.getZ(index) - z) * 0.86);
  }
  return parts;
}

/** 吧台前的一張高腳椅。 */
function stool(x: number, z: number, height: number, seat: number, detail: VehicleDetail): BufferGeometry[] {
  const segments = detail === 'low' ? 3 : 5;
  const parts = [
    round(0.5, 0.5, 0.2, x, height, z, seat, segments),
    plain(only(block(x - 0.42, x + 0.42, height + 0.19, height + 0.21, z - 0.42, z + 0.42, shade(seat, 1.15)), 'up')),
    face(x - 0.07, x + 0.07, 0.1, height, z, 0xb9b7ae),
  ];
  return detail === 'low' ? parts : [...parts, round(0.52, 0.52, 0.07, x, height - 0.07, z, 0xc9c7be, segments)];
}

/** 牆上一塊有框的畫：底色、一個圓、一道斜的色塊；沒有字。 */
function picture(page: Sketch, x: number, y: number, wide: number, tall: number, z: number, [paper, first, second]: readonly [number, number, number]): void {
  page.box(0x2b2018, x - 0.12, x + wide + 0.12, y - 0.12, y + tall + 0.12, z);
  page.box(paper, x, x + wide, y, y + tall, z + 0.01);
  page.add(first, [x, y, z + 0.02], [x + wide, y, z + 0.02], [x + wide, y + tall * 0.45, z + 0.02], [x, y + tall * 0.2, z + 0.02]);
  const [cx, cy, radius] = [x + wide * 0.62, y + tall * 0.66, Math.min(wide, tall) * 0.19];
  page.add(second, ...spread(0, Math.PI * 2, 8).slice(0, -1).map((angle): Point => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, z + 0.02]));
}

// ── 藥局 ─────────────────────────────────────────────────────────────────

/** 裝著顏色水的展示瓶：黃銅的腳、透光的水（中間亮、兩邊深）、玻璃的瓶頸與塞子、左上角一點反光。從街角也看得到，所以比半圈多。 */
function showGlobe(x: number, y: number, z: number, size: number, water: number, detail: VehicleDetail): BufferGeometry {
  const profile = [[0.34, 0], [0.3, 0.1], [0.1, 0.26], [0.13, 0.4], [0.42, 0.62], [0.6, 0.95], [0.58, 1.25], [0.36, 1.58], [0.13, 1.78], [0.12, 2.02], [0.24, 2.08], [0.2, 2.24], [0.03, 2.56]] as const;
  const kept = profile.filter((_, ring) => detail === 'high' || ring % 2 === 0);
  const globe = new LatheGeometry(kept.map(([radius, up]) => new Vector2(radius * size, up * size)), detail === 'low' ? 5 : 9, -Math.PI * 0.7, Math.PI * 1.4);
  const [positions, normals] = [globe.getAttribute('position'), globe.getAttribute('normal')];
  const [brass, liquid, glass] = [new Color(0xa57a35), new Color(water), new Color(0xd9d3c0)];
  const colors = tinted(globe, 0xffffff).getAttribute('color');
  for (let index = 0; index < positions.count; index += 1) {
    const up = positions.getY(index) / size;
    const tint = up < 0.41 ? brass : up < 1.6 ? liquid : glass;
    const facing = Math.max(0, normals.getZ(index));
    const shine = detail === 'high' && normals.getX(index) < -0.2 && normals.getX(index) > -0.62 && up > 1.1 && up < 1.6 ? 1.4 : 0;
    const light = (up < 0.41 ? 0.25 : 0.32) + 1.05 * facing * facing;
    colors.setXYZ(index, tint.r * light + shine, tint.g * light + shine, tint.b * light + shine);
  }
  return plain(globe.translate(x, y, z));
}

/** 藥局：滿牆的藥櫃與抽屜、白磁磚的冷飲吧台與一排高腳椅，櫥窗裡裝著顏色水的大玻璃瓶。 */
export function pharmacyInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0x90da);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, frontZ, backZ, ceiling] = [-105.6, -72.4, -2.4, -19, 10.9];
  const [walnut, green, cream] = [0x6b4329, 0x2a6244, 0xefe4ca];
  // 街角被斜切掉：地板與天花板是五邊形。
  const plan: readonly (readonly [number, number])[] = [[-101.1, frontZ], [x1, frontZ], [x1, backZ], [x0, backZ], [x0, -6.9]];
  const shell = sketch();
  shell.add(0x9a8462, ...plan.map(([x, z]): Point => [x, 0.02, z]));
  shell.add(0xc4b48f, ...[...plan].reverse().map(([x, z]): Point => [x, ceiling, z]));
  shell.box(0xc7b488, x0, x1, 0, ceiling, backZ);
  shell.add(0xc7b488, [x1, 0, backZ], [x1, 0, frontZ], [x1, ceiling, frontZ], [x1, ceiling, backZ]);
  // 左牆朝橫街的窗是空的，看得到外面的街；窗框的裡面另外補。
  const [side0, side1] = PHARMACY_SIDE_BAY;
  const west = (color: number, z0: number, z1: number, y0: number, y1: number, out: number): void => shell.add(color, [x0 + out, y0, z1], [x0 + out, y0, z0], [x0 + out, y1, z0], [x0 + out, y1, z1]);
  west(0xc7b488, side1, -6.9, 0, ceiling, 0);
  west(0xc7b488, side0, side1, 10, ceiling, 0);
  west(green, side0, side1, 7.8, 8.2, 0);
  for (const z of spread(side0 + 0.1, side1 - 0.1, 2)) {
    west(green, z - 0.12, z + 0.12, 2.1, 10, 0.02);
  }

  // 後牆與右牆的藥櫃：下面一格一格的抽屜，上面四層瓶罐，頂上綠色的簷板。
  const caseZ = backZ + 1.3;
  parts.push(
    item(x0 + 0.6, x1 - 0.6, 0, 3.2, backZ, caseZ, walnut),
    item(x0 + 0.5, x1 - 0.5, 3.2, 3.36, backZ, caseZ + 0.15, shade(walnut, 1.35)),
    stocked([x0 + 0.6, caseZ - 0.4], [x1 - 0.6, caseZ - 0.4], 3.6, 4, GROCERY + 1, 0.13),
    item(x0 + 0.5, x1 - 0.5, 8.2, 8.95, backZ, caseZ, green),
    face(x0 + 0.5, x1 - 0.5, 8.36, 8.46, caseZ + 0.02, 0xd9b45c),
    face(x0 + 0.5, x1 - 0.5, 8.95, 9.1, caseZ + 0.12, cream),
    stocked([x1 - 0.7, caseZ - 0.6], [x1 - 0.7, -3.4], 3.6, 4, GROCERY, 0.52),
    item(x1 - 0.75, x1, 0, 3.5, caseZ - 0.6, -3.4, walnut),
    item(x1 - 0.85, x1, 8.2, 8.95, caseZ - 0.6, -3.4, green),
  );
  const columns = low ? 7 : 16;
  const pitch = (x1 - x0 - 1.8) / columns;
  for (const x of spread(x0 + 0.9, x1 - 0.9, columns).slice(0, -1)) {
    for (const y of low ? [0.6] : [1.35, 2.3]) {
      const tall = low ? 2.3 : 0.8;
      shell.box(shade(walnut, 1.3 + 0.25 * rng()), x + 0.08, x + pitch - 0.08, y, y + tall, caseZ + 0.03);
      if (!low) {
        shell.box(0xe0c06c, x + pitch / 2 - 0.1, x + pitch / 2 + 0.1, y + 0.33, y + 0.47, caseZ + 0.06);
      }
    }
  }
  for (const x of spread(x0 + 0.6, x1 - 0.6, low ? 4 : 8)) {
    parts.push(face(x - 0.11, x + 0.11, 3.36, 8.2, caseZ + 0.02, shade(walnut, 1.2)));
  }

  // 冷飲吧台：綠白的磁磚、大理石檯面、鍍鉻的水龍頭與一排紅色高腳椅。
  const [bar0, bar1, barZ] = [-97.5, -78.5, -10.4];
  parts.push(
    item(bar0, bar1, 0, 3.4, barZ - 1.7, barZ, cream),
    face(bar0, bar1, 0, 0.45, barZ + 0.03, 0x3a3631),
    item(bar0 - 0.15, bar1 + 0.15, 3.4, 3.6, barZ - 1.9, barZ + 0.35, 0xf1ece0),
  );
  const checks = low ? 14 : 26;
  const [wide, tall] = [(bar1 - bar0) / checks, 0.65];
  for (let column = 0; column < checks; column += 1) {
    const y = column % 2 === 0 ? 2.1 : 2.1 + tall;
    shell.box(green, bar0 + column * wide, bar0 + (column + 1) * wide, y, y + tall, barZ + 0.03);
  }
  parts.push(shell.done());
  for (const x of spread(bar0 + 1.4, bar1 - 1.4, low ? 4 : 7)) {
    parts.push(...stool(x, barZ + 1.35, 2.35, 0xb5342c, detail));
  }
  for (const x of [-92.4, -84.8]) {
    parts.push(round(0.16, 0.22, 1.25, x, 3.6, barZ - 0.9, 0xd8d6ce, low ? 3 : 5), face(x - 0.75, x + 0.75, 4.75, 4.92, barZ - 0.86, 0xd8d6ce));
    for (const side of low ? [] : [-0.62, 0, 0.62]) {
      parts.push(face(x + side - 0.05, x + side + 0.05, 4.3, 4.78, barZ - 0.84, 0xbdbbb2));
    }
  }
  for (const x of spread(bar0 + 3.2, bar1 - 2.4, low ? 3 : 6)) {
    parts.push(round(0.17, 0.08, 0.5, x, 3.6, barZ - 0.2, pick(rng, [0xe7a8a0, 0xf0e3c0, 0x9a5a3a], 0xe7a8a0), low ? 3 : 4));
  }
  parts.push(...figure(-93.3, barZ + 1.3, { coat: 0x3f6f8a, seat: 2.5, away: true }, detail));
  if (!low) {
    parts.push(...figure(-88.6, barZ - 2.7, { coat: 0xe9e4d6, hair: 0x3a2a20, apron: 0xf4f0e4 }, 'low'), ...figure(-79.2, -7.4, { coat: 0xa8564a, hair: 0x9a8a74 }, detail));
  }

  // 櫥窗：木台上一階一階的貨，左邊三只裝著顏色水的展示瓶。
  const [left, right] = PHARMACY_BAYS;
  for (const [a, b] of PHARMACY_BAYS) {
    parts.push(item(a, b, 0, 2.1, -4.9, -2.5, 0x7a5a3a), item(a + 0.2, b - 0.2, 2.1, 2.7, -4.9, -3.8, 0x94704a));
  }
  parts.push(stocked([right[0] + 0.5, -3.7], [right[1] - 0.5, -3.7], 2.1, 1, GROCERY + 2, 0.3), stocked([right[0] + 1.2, -4.4], [right[1] - 1.2, -4.4], 3.25, 1, GROCERY + 3, 0.7), item(right[0] + 1, right[1] - 1, 2.7, 3.25, -4.9, -4.42, 0x94704a));
  for (const [index, water] of [0xc8262c, 0x1f8f5c, 0xd98a1e].entries()) {
    const x = left[0] + 2.3 + index * 4;
    lights.push(showGlobe(x, 2.7, -4.2, 1.1, water, detail));
    parts.push(stocked([x + 0.9, -3.6], [x + 3.1, -3.6], 2.1, 1, GROCERY + (index % 3), 0.2 + 0.23 * index));
  }
  parts.push(item(x0, x0 + 2.2, 0, 2.1, side0, side1, 0x7a5a3a), stocked([x0 + 1.4, side0 + 0.4], [x0 + 1.4, side1 - 0.4], 2.1, 2, GROCERY + 1, 0.8));
  room.hang(spread(-100.5, -76.5, low ? 3 : 5), 7.9, -6.6, 0.62, ceiling, 0xe9e2d0);
  room.hang(spread(bar0 + 2, bar1 - 2, low ? 2 : 4), 7.4, barZ - 0.4, 0.5, ceiling, 0x2a6244);
  return room.lit(WARM, 0.52);
}

// ── 唱片行 ───────────────────────────────────────────────────────────────

const SLEEVES = [0xb0452f, 0x2a5566, 0xcf9a3e, 0x2a2b2d, 0xe0d2b4, 0x6e3d58, 0x47786a, 0xc0743e, 0x7e3138, 0x64809c, 0xc9b790, 0x3a342e, 0x8a9a84, 0xd8c9a4] as const;

/** 一張唱片封套：底色上一個圓、幾道橫紋、斜切的色塊、一個方框或半身的人影；沒有字。 */
function sleeve(page: Sketch, x: number, y: number, z: number, size: number, detail: VehicleDetail, rng: Rng): void {
  const paper = pick(rng, SLEEVES, 0xb0452f);
  const ink = pick(rng, SLEEVES.filter((color) => color !== paper), 0xe0d2b4);
  const box = (color: number, u0: number, u1: number, v0: number, v1: number, out: number): void => page.box(color, x + u0 * size, x + u1 * size, y + v0 * size, y + v1 * size, z + out);
  const disc = (color: number, cu: number, cv: number, reach: number, out: number): void =>
    page.add(color, ...spread(0, Math.PI * 2, detail === 'low' ? 5 : 8).slice(0, -1).map((angle): Point => [x + (cu + Math.cos(angle) * reach) * size, y + (cv + Math.sin(angle) * reach) * size, z + out]));
  box(paper, 0, 1, 0, 1, 0);
  const kind = Math.floor(rng() * 5);
  if (kind === 0) {
    disc(ink, 0.35 + 0.3 * rng(), 0.4 + 0.2 * rng(), 0.22 + 0.12 * rng(), 0.02);
  } else if (kind === 1) {
    box(ink, 0.08, 0.92, 0.72, 0.84, 0.02);
    box(ink, 0.08, 0.6, 0.56, 0.62, 0.02);
  } else if (kind === 2) {
    page.add(ink, [x, y, z + 0.02], [x + size, y, z + 0.02], [x + size, y + size * (0.5 + 0.5 * rng()), z + 0.02]);
  } else if (kind === 3) {
    box(ink, 0.1, 0.9, 0.1, 0.72, 0.02);
  } else {
    disc(ink, 0.5, 0.6, 0.17, 0.02);
    box(ink, 0.22, 0.78, 0, 0.36, 0.02);
  }
}

/** 一長排唱片箱：深色的箱身、木頭的邊，每一格最前面那張封套露出大半。 */
function recordBin(parts: BufferGeometry[], page: Sketch, [a, b]: Span, z: number, detail: VehicleDetail, rng: Rng): void {
  const count = Math.round((b - a) / (detail === 'low' ? 1.9 : 1.14));
  const pitch = (b - a) / count;
  parts.push(item(a, b, 0, 2.5, z - 2.2, z, 0x3a2f28), item(a - 0.06, b + 0.06, 2.5, 3.1, z - 0.1, z + 0.06, 0x9a6a3a), plain(only(block(a, b, 2.9, 2.95, z - 2.2, z - 0.1, 0x2a2420), 'up')));
  for (let slot = 0; slot < count; slot += 1) {
    for (let deep = detail === 'low' ? 0 : 1; deep >= 0; deep -= 1) {
      sleeve(page, a + slot * pitch + 0.05, 2.72 + 0.1 * deep + 0.12 * rng(), z - 0.35 - 0.7 * deep, pitch - 0.1, detail, rng);
    }
  }
}

/** 唱片行：滿牆的封套、一排一排的唱片箱、櫥窗裡掛著的封套與兩台唱盤、右邊窗裡的落地音響、橘色的吊燈。 */
export function recordsInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0x33a9);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, backZ, ceiling] = [-71.6, -34.4, -20, 10.2];
  const [walnut, teal] = [0x7a5230, 0x2f625f];
  parts.push(...hall({ x0, x1, frontZ: -2.5, doorZ: -3.1, backZ, ceiling, floor: 0x6b5644, wall: teal, top: 0x4a4038, dado: [3.3, walnut] }, detail));
  // 玻璃上緣往外傾：天花板補到玻璃上緣。
  parts.push(plain(only(block(-64.2, x1, ceiling, ceiling + 0.1, -2.5, -1.2, 0x4a4038), 'down')));

  // 後牆：一格一格的封套，中間空出來掛一張發光圈的大唱片；右牆三排。
  const page = sketch();
  const [rows, columns, size] = low ? [3, 13, 1.75] : [4, 24, 1.12];
  const [wall0, wall1] = [x0 + 1, x1 - 1];
  for (let row = 0; row < rows; row += 1) {
    const y = 3.9 + row * (low ? 2.05 : 1.45);
    page.box(walnut, wall0, wall1, y - 0.14, y - 0.02, backZ + 0.12);
    for (let column = 0; column < columns; column += 1) {
      const x = wall0 + ((wall1 - wall0) * column) / columns + 0.1;
      if (Math.abs(x + size / 2 + 54) > 2.9) {
        sleeve(page, x, y, backZ + 0.1, size, detail, rng);
      }
    }
  }
  const side = sketch();
  for (let row = 0; row < (low ? 2 : 3); row += 1) {
    const y = 4 + row * (low ? 2.3 : 1.75);
    side.box(walnut, 0, 14.4, y - 0.14, y - 0.02, 0.02);
    for (let column = 0; column < (low ? 5 : 9); column += 1) {
      sleeve(side, 0.2 + column * (low ? 2.8 : 1.58), y, 0.01, low ? 1.8 : 1.3, detail, rng);
    }
  }
  const posters = sketch();
  picture(posters, 0.6, 4.4, 2.6, 3.6, 0, [0xe0d2b4, 0xc9552e, 0x2a2b2d]);
  picture(posters, 4.2, 4.4, 2.6, 3.6, 0, [0x2a5566, 0xe0d2b4, 0xcf9a3e]);
  picture(posters, 7.8, 4.4, 2.6, 3.6, 0, [0xcf9a3e, 0x6e3d58, 0xe0d2b4]);
  parts.push(onRightWall(side.done(), x1 - 0.1, -18), onLeftWall(posters.done(), x0 + 0.05, -4.4));
  const segments = low ? 10 : 24;
  for (const [radius, color] of [[1.95, 0x17181a], [1.6, 0x2f3134], [1.5, 0x17181a], [0.7, 0xc9552e], [0.1, 0x17181a]] as const) {
    parts.push(dot(-54, 7.2, backZ + 0.14 + 0.01 * (2 - radius), radius, color, segments));
  }
  const neon = sketch();
  const ring = spread(0, Math.PI * 2, segments);
  for (const [index, angle] of ring.slice(0, -1).entries()) {
    const next = ring[index + 1] ?? angle;
    const at = (turn: number, reach: number): Point => [-54 + Math.cos(turn) * reach, 7.2 + Math.sin(turn) * reach, backZ + 0.3];
    neon.add(0xffffff, at(angle, 2.12), at(angle, 2.24), at(next, 2.24), at(next, 2.12));
  }
  lights.push(glowing(neon.done(), low ? [1.3, 0.34, 0.18] : [2.9, 0.75, 0.4]));

  // 箱子一排一排；中間留走道，後面右邊是櫃台。
  for (const z of low ? [-7] : [-6.6, -12.6]) {
    recordBin(parts, page, [-69.5, -50.5], z, detail, rng);
    recordBin(parts, page, [-47.4, -36.4], z, detail, rng);
  }
  parts.push(item(-46, -37, 0, 3.5, -18, -16.2, teal), item(-46.2, -36.8, 3.5, 3.66, -18.2, -16, 0xd9c7a0), item(-41.6, -40.2, 3.66, 4.5, -17.4, -16.6, 0x2a2b2d));
  parts.push(...figure(-57.4, -8.7, { coat: 0x9a6a3c, away: true }, detail));
  if (!low) {
    parts.push(...figure(-43.2, -19, { coat: 0x7a3b5e }, 'low'), ...figure(-63.2, -14.8, { coat: 0x5a7f8a, hair: 0x6a4a2c }, detail));
  }

  // 大櫥窗：台子上兩台唱盤與一座喇叭，上面細鋼索吊著一排封套。
  const [a, b] = RECORD_WINDOW;
  parts.push(item(a + 0.1, b - 0.1, 0, 2.02, -4.9, -2.6, walnut));
  const across = low ? 5 : 9;
  const span = (b - a - 1) / across;
  for (let column = 0; column < across; column += 1) {
    const [x, y] = [a + 0.6 + span * column, 5.5 + 0.7 * (column % 2)];
    sleeve(page, x, y, -3.45, 1.24, detail, rng);
    page.box(0x1c1815, x + 0.6, x + 0.63, y + 1.24, ceiling, -3.47);
  }
  const lid = (x: number, y: number, z: number, radius: number, color: number): BufferGeometry =>
    plain(polygons([spread(0, Math.PI * 2, low ? 7 : 14).slice(0, -1).map((angle) => new Vector3(x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius))], color));
  for (const x of [-60.6, -50.2]) {
    parts.push(item(x - 0.95, x + 0.95, 2.02, 2.5, -4.6, -3.1, 0x8a5a34), lid(x, 2.52, -3.85, 0.7, 0x17181a), lid(x, 2.54, -3.85, 0.25, 0xc9552e));
  }
  parts.push(item(-56, -53.6, 2.02, 4.6, -4.7, -3.5, 0x6a4426), face(-55.8, -53.8, 2.2, 4.4, -3.48, 0x9a8a6c), dot(-54.8, 2.95, -3.46, 0.6, 0x3a332b, low ? 7 : 14), dot(-54.8, 3.95, -3.46, 0.3, 0x3a332b, low ? 5 : 10));

  // 右邊的小窗：一座落地音響，蓋子掀開，上面靠著幾張唱片。
  const [c, d] = RECORD_SMALL_WINDOW;
  const middle = (c + d) / 2;
  parts.push(
    item(c, d, 0, 2.02, -5, -2.6, walnut),
    item(middle - 2, middle + 2, 2.5, 4.3, -4.9, -3.4, 0x8a5a34),
    ...[-1.7, 1.55].map((dx) => face(middle + dx, middle + dx + 0.15, 2.02, 2.5, -3.5, 0x2b2018)),
    face(middle - 1.85, middle - 0.75, 2.65, 4.15, -3.38, 0xa8946c),
    face(middle + 0.75, middle + 1.85, 2.65, 4.15, -3.38, 0xa8946c),
    face(middle - 0.6, middle + 0.6, 3.1, 4.1, -3.38, 0x2b2018),
    item(middle - 1.9, middle + 1.9, 4.3, 6, -4.95, -4.8, 0x6a4426),
    lid(middle - 0.5, 4.34, -4.1, 0.62, 0x17181a),
  );
  for (const [dx, y] of [[-1.9, 6.4], [0.5, 6.1]] as const) {
    sleeve(page, middle + dx, y, -3.6, 1.3, detail, rng);
    page.box(0x1c1815, middle + dx + 0.62, middle + dx + 0.65, y + 1.3, ceiling, -3.62);
  }
  parts.push(page.done());
  room.hang(spread(-68, -38.4, low ? 4 : 6), 7.7, -7.6, 0.7, ceiling, 0xc9552e);
  room.hang(spread(-64, -42, low ? 2 : 4), 7.8, -13.6, 0.7, ceiling, 0xd9c7a0);
  return room.lit([1.34, 1.02, 0.7], 0.5);
}

// ── 麵包店 ───────────────────────────────────────────────────────────────

const CRUSTS = [0xa9692e, 0xb97d3c, 0x8d5427, 0xc4904e, 0x9b5d2a] as const;

/** 麵包店：後牆中間一座燒著火的磚窯，兩旁的木架滿是麵包，前面的玻璃櫃裡是蛋糕。 */
export function tallLoafInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0x70a0);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, backZ, ceiling] = [-33.4, 3.4, -17, 12.6];
  const [oak, dark] = [0x9a6a38, 0x5f3d24];
  parts.push(...hall({ x0, x1, frontZ: -2.5, doorZ: -2.95, backZ, ceiling, floor: 0x8f5a3a, wall: 0xc39a5e, top: 0x8a6d48, dado: [3.6, 0xd9cdb4] }, detail));
  // 後牆架上的麵包離玻璃 13 ft：用簡單的那一種。
  const bread = (x: number, y: number, z: number, length: number, width: number, height: number): void => {
    parts.push(...loaf(x, y, z, length * (0.92 + 0.16 * rng()), width, height * (0.9 + 0.2 * rng()), shade(pick(rng, CRUSTS, 0xa9692e), 0.95 + 0.2 * rng()), z < -14 ? 'low' : detail).map(plain));
  };
  const page = sketch();
  for (const x of spread(x0 + 4, x1 - 4, low ? 3 : 5)) {
    parts.push(plain(only(block(x - 0.3, x + 0.3, ceiling - 0.65, ceiling, backZ, -2.6, dark), 'left', 'right', 'down')));
  }

  // 磚窯：拱形的窯口、一圈拱磚、磚煙罩、窯前的石台。
  const oven = { x: -15, spring: 4.1, half: 1.85, z: backZ + 2.2 };
  const [left, right] = [oven.x - 4, oven.x + 4];
  page.box(0x8f4e36, left, right, 0, 7.6, oven.z);
  page.add(0x7a402c, [left, 7.6, oven.z], [right, 7.6, oven.z], [oven.x + 2.4, ceiling, oven.z - 1.2], [oven.x - 2.4, ceiling, oven.z - 1.2]);
  page.add(0x5f3020, [right, 0, oven.z], [right, 0, backZ], [right, 7.6, backZ], [right, 7.6, oven.z]);
  page.add(0x5f3020, [left, 0, backZ], [left, 0, oven.z], [left, 7.6, oven.z], [left, 7.6, backZ]);
  for (let course = 8; course < 17 && !low; course += 1) {
    page.box(0x5a3022, left, right, course * 0.45 - 0.02, course * 0.45 + 0.02, oven.z + 0.01);
  }
  const voussoirs = low ? 6 : 13;
  for (let stone = 0; stone < voussoirs; stone += 1) {
    const [from, to] = [(stone / voussoirs) * Math.PI + 0.02, ((stone + 1) / voussoirs) * Math.PI - 0.02];
    const at = (angle: number, reach: number): Point => [oven.x + Math.cos(angle) * reach, oven.spring + Math.sin(angle) * reach * 0.86, oven.z + 0.05];
    page.add(stone % 2 === 0 ? 0xc98a5c : 0xb5714a, at(from, oven.half), at(from, oven.half + 0.62), at(to, oven.half + 0.62), at(to, oven.half));
  }
  parts.push(item(oven.x - 3.2, oven.x + 3.2, 3.6, 3.95, oven.z - 0.2, oven.z + 0.9, 0xb8ab90));
  const mouth = (reach: number, light: Rgb, out: number): void => {
    const points = spread(0, Math.PI, low ? 5 : 12).map((angle) => new Vector3(oven.x + Math.cos(angle) * reach, oven.spring - 0.1 + Math.sin(angle) * reach * 0.86, oven.z + out));
    lights.push(glowing(polygons([points], 0xffffff), light));
  };
  mouth(oven.half, [0.16, 0.05, 0.02], 0.03);
  mouth(oven.half * 0.78, [1.1, 0.34, 0.07], 0.04);
  mouth(oven.half * 0.45, low ? [1.8, 0.8, 0.2] : [3.2, 1.5, 0.35], 0.05);

  // 兩旁的木架，一層一種麵包；櫃台擋住的下面那一層不放。
  for (const [a, b] of [[x0 + 0.8, left - 0.6], [right + 0.6, x1 - 0.8]] as const) {
    const z = backZ + 1.6;
    parts.push(item(a, b, 0, 9.2, z - 1.5, z - 1.4, 0x6e4a2c), item(a - 0.1, b + 0.1, 9.2, 9.42, z - 1.6, z + 0.2, dark));
    for (const [tier, y] of [3.7, 5.3, 6.9, 8.3].entries()) {
      parts.push(item(a, b, y - 0.13, y, z - 1.4, z + 0.12, oak));
      const pitch = ([1.3, 1.06, 1.3, 1.6][tier] ?? 1.3) * (low ? 2.6 : 1);
      for (let x = a + pitch * 0.6; x < b - pitch * 0.4; x += pitch) {
        bread(x, y, z - 0.45, pitch * 0.92, 0.95, tier % 2 === 0 ? 0.52 : 0.62);
      }
    }
    for (const x of [a, (a + b) / 2, b]) {
      page.box(dark, x - 0.09, x + 0.09, 0, 9.2, z + 0.14);
    }
    // 架子頂上放空籃子。
    for (const x of spread(a + 1.4, b - 1.4, low ? 1 : 3)) {
      parts.push(round(0.8, 0.62, 0.5 + 0.3 * rng(), x, 9.42, z - 0.6, pick(rng, [0x9a6a3a, 0xa8844e, 0x7d5630], 0x9a6a3a), low ? 3 : 5));
    }
  }

  // 右牆：三層放著麵包的長架與兩塊黑板（只有粉筆線條，沒有字）。
  for (const [tier, y] of [3.9, 5.4, 6.9].entries()) {
    parts.push(item(x1 - 1.5, x1, y - 0.14, y, -13.6, -3.4, oak));
    for (let z = -12.8; z < -3.6; z += low ? 2.8 : 1.5) {
      bread(x1 - 0.75, y, z, 1.2, 1.2, tier === 1 ? 0.7 : 0.52);
    }
  }
  const chalk = sketch();
  for (const from of [0, 4.7]) {
    chalk.box(0x6b4a2c, from, from + 4.2, 8.1, 11.1, 0);
    chalk.box(0x26302c, from + 0.15, from + 4.05, 8.25, 10.95, 0.01);
    for (let line = 0; line < 5; line += 1) {
      chalk.box(0xd9d2c0, from + 0.5, from + 2 + 1.2 * rng(), 10.4 - line * 0.44, 10.48 - line * 0.44, 0.02);
    }
  }
  const prints = sketch();
  picture(prints, 0, 5, 2.6, 3.2, 0, [0xe9dcc0, 0xb5673a, 0xdba34a]);
  picture(prints, 4.4, 5, 3.4, 2.6, 0, [0x8fa8a0, 0xdba34a, 0xe9dcc0]);
  parts.push(onRightWall(chalk.done(), x1 - 0.05, -13), onLeftWall(prints.done(), x0 + 0.05, -5));

  // 櫃台：花磚的正面、玻璃櫃裡兩層糕點。
  const [case0, case1, caseZ] = [-29.5, -0.5, -9];
  parts.push(
    item(case0, case1, 0, 2, caseZ - 2, caseZ, 0xe2d5b8),
    face(case0, case1, 1.45, 1.75, caseZ + 0.02, 0x2f5b93),
    item(case0, case1, 2, 3.75, caseZ - 2, caseZ - 1.7, 0xb08a54),
    item(case0 - 0.1, case1 + 0.1, 3.85, 4, caseZ - 2.1, caseZ + 0.06, 0xe9e0cc),
    face(case0, case1, 2.86, 2.92, caseZ - 0.4, 0xd8cdb4),
  );
  for (const y of [2.05, 2.94]) {
    for (let x = case0 + 0.5; x < case1 - 0.4; x += low ? 1.8 : 0.94) {
      const [half, tall] = [low ? 0.62 : 0.36, 0.26 + 0.24 * rng()];
      const color = pick(rng, [0xc9944e, 0x7a4526, 0xe6d3a8, 0xa8443a, 0xb97f38, 0xd9a69c, 0xd2ad44], 0xc9944e);
      page.add(color, [x - half, y, caseZ - 0.35], [x + half, y, caseZ - 0.35], [x + half * 0.8, y + tall, caseZ - 0.35], [x - half * 0.8, y + tall, caseZ - 0.35]);
      if (!low) {
        page.add(shade(color, 1.25), [x - half * 0.8, y + tall, caseZ - 0.35], [x + half * 0.8, y + tall, caseZ - 0.35], [x + half * 0.8, y + tall, caseZ - 0.8], [x - half * 0.8, y + tall, caseZ - 0.8]);
      }
    }
  }
  lights.push(glowing(only(block(case0 + 0.1, case1 - 0.1, 3.74, 3.84, caseZ - 0.25, caseZ - 0.1, 0xffffff), 'front', 'down'), [2.2, 1.7, 0.95]));
  parts.push(...figure(-6.4, caseZ + 2, { coat: 0x50688a, away: true }, detail));
  if (!low) {
    parts.push(...figure(-19.8, caseZ - 3.2, { coat: 0xe2d9c4, hair: 0x4a3222, apron: 0xefe8d8 }, 'low'), ...figure(-12.2, caseZ + 2.4, { coat: 0x9a5a3a, hair: 0x7a5a3a, away: true }, detail));
  }

  // 櫥窗：左邊一籃一籃的長棍與圓麵包，右邊高腳盤上的蛋糕。
  const [breads, cakes] = BAKERY_BAYS;
  for (const [a, b] of BAKERY_BAYS) {
    parts.push(item(a + 0.1, b - 0.1, 0, 2.3, -5, -2.6, 0x7a5230), item(a + 0.6, b - 0.6, 2.3, 3.2, -5, -3.9, oak));
  }
  for (const x of spread(breads[0] + 1.3, breads[1] - 1.3, low ? 2 : 4)) {
    bread(x, 2.3, -3.3, low ? 2.2 : 1.7, 1.05, 0.7);
  }
  for (const x of spread(breads[0] + 1.7, breads[1] - 1.7, 2)) {
    parts.push(round(0.78, 0.6, 0.95, x, 3.2, -4.4, 0x86592f, low ? 4 : 7));
    const sticks = low ? 4 : 11;
    for (let stick = 0; stick < sticks; stick += 1) {
      // 長棍：插成一圈，往外倒一點，頂端細。
      const turn = (stick / sticks) * Math.PI * 2;
      const [sin, cos, tall] = [Math.sin(turn), Math.cos(turn), 5.5 + 0.8 * rng()];
      parts.push(plain(rod([x + cos * 0.42, 3.7, -4.4 + sin * 0.36], [x + cos * 0.62, tall, -4.4 + sin * 0.5], 0.15, 0.09, pick(rng, CRUSTS, 0xb97d3c), low ? 3 : 5)));
    }
  }
  const icings = [[0xe6d8c0, 0xb03a42], [0xd99aa0, 0xe9dcc6], [0x6a3c26, 0xe0caa0], [0xe0c87c, 0xb0502e], [0xe9dfca, 0x74509a]] as const;
  for (const [index, x] of spread(cakes[0] + 1.3, cakes[1] - 1.3, 4).entries()) {
    parts.push(...cake(x, index % 2 === 0 ? 2.3 : 3.2, index % 2 === 0 ? -3.2 : -4.4, 0.66, icings[index] ?? icings[0], detail));
  }
  parts.push(page.done());
  room.hang(spread(x0 + 4.6, x1 - 4.6, low ? 3 : 5), 8, -7.6, 0.72, ceiling, 0xb5673a);
  room.hang(low ? [] : [-26.6, -3.4], 8.4, -13.4, 0.6, ceiling, 0xb5673a);
  return room.lit([1.42, 1.04, 0.66], 0.5);
}

// ── 花店 ─────────────────────────────────────────────────────────────────

const LEAVES = [0x5d8a42, 0x4a7438, 0x6f9a4c, 0x3f6a3a, 0x84a458] as const;

/** 一盆綠葉：從盆口往外彎的長葉子；tall 是往上長多高，trail 是往下垂多少。 */
function pottedLeaves(page: Sketch, x: number, y: number, z: number, reach: number, tall: number, count: number, trail: number, rng: Rng): void {
  const color = pick(rng, LEAVES, 0x5d8a42);
  for (let leaf = 0; leaf < count; leaf += 1) {
    const angle = ((leaf + 0.5 * rng()) / count) * Math.PI * 2;
    const out = reach * (0.55 + 0.45 * rng());
    const [dx, dz] = [Math.sin(angle) * out, Math.cos(angle) * out];
    const high = tall * (0.6 + 0.4 * rng());
    const wide = reach * 0.2;
    // 葉片朝著街：從外面看才有寬度。
    const [sx, sy] = [(Math.cos(angle) < 0 ? 1 : -1) * wide * 0.5, wide * 0.5];
    const tone = shade(color, 0.7 + 0.55 * rng());
    const middle: Point = [x + dx * 0.55, y + high, z + dz * 0.55];
    page.add(tone, [x - 0.05, y, z], [x + 0.05, y, z], [middle[0] + Math.abs(sx), middle[1] - sy, middle[2]], [middle[0] - Math.abs(sx), middle[1] + sy, middle[2]]);
    page.add(shade(tone, 1.15), [x + dx, y + high * 0.75 - trail, z + dz], [middle[0] + Math.abs(sx), middle[1] - sy, middle[2]], [middle[0] - Math.abs(sx), middle[1] + sy, middle[2]]);
  }
}

/** 花店：滿屋的盆栽與垂下來的藤、一整排亮著白光的冷藏花櫃、中間一張插花的長桌。 */
export function floristInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0xf10e);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, backZ, ceiling] = [4.6, 37.4, -15, 9.9];
  const [sage, wood] = [0x7f8d68, 0x7d5a38];
  parts.push(...hall({ x0, x1, frontZ: -3.1, backZ, ceiling, floor: 0x7d7666, wall: sage, top: 0x77745c }, detail));
  // 門退在後面；兩側櫥窗前的天花板與側牆另外補。
  for (const [a, b] of [[x0, 25.6], [33.2, x1]] as const) {
    parts.push(plain(only(block(a, b, ceiling, ceiling + 0.1, -3.1, -1.7, 0x77745c), 'down')));
  }
  parts.push(plain(only(block(x0 - 0.1, x0, 0, ceiling, -3.1, -1.7, sage), 'right')), plain(only(block(x1, x1 + 0.1, 0, ceiling, -3.1, -1.7, sage), 'left')));
  const green = sketch();
  const plant = (x: number, y: number, z: number, reach: number, tall: number, trail = 0): void => {
    parts.push(round(reach * 0.42, reach * 0.3, reach * 0.62, x, y, z, pick(rng, [0xa85f42, 0xc9bda0, 0x64798a, 0x84523c], 0xa85f42), low ? 2 : 4));
    pottedLeaves(green, x, y + reach * 0.6, z, reach, tall, low ? 3 : 9, trail, rng);
  };

  // 冷藏花櫃：三扇玻璃門，裡面亮著冷白的光、兩層花桶。
  const [cool0, cool1, coolZ] = [12.4, 30.4, backZ + 2.6];
  parts.push(item(cool0 - 0.3, cool1 + 0.3, 0, 8.8, backZ, coolZ - 0.1, 0x2f5a44));
  const chill = sketch();
  chill.box(0x4e5f58, cool0, cool1, 0.7, 4.2, coolZ - 0.05);
  chill.box(0x66786f, cool0, cool1, 4.2, 8, coolZ - 0.05);
  lights.push(glowing(only(block(cool0, cool1, 7.8, 8, coolZ - 0.04, coolZ, 0xffffff), 'front'), [1.7, 1.95, 1.85]));
  const cut: Blossom[] = [];
  const buckets = low ? 7 : 15;
  for (const y of [0.8, 4.3]) {
    chill.box(0x9aa8a0, cool0, cool1, y - 0.12, y, coolZ);
    for (let bucket = 0; bucket < buckets; bucket += 1) {
      const x = cool0 + ((bucket + 0.5) * (cool1 - cool0)) / buckets;
      const petals = pick(rng, [0xc94664, 0xdba534, 0xe9dfca, 0xa8232e, 0xd4682f, 0x8a5fa6, 0xdb93a6], 0xc94664);
      chill.box(0x5f6f6a, x - 0.34, x + 0.34, y, y + 0.85, coolZ + 0.02);
      pottedLeaves(green, x, y + 0.8, coolZ + 0.1, 0.62, 0.95, low ? 2 : 5, 0, rng);
      const heads = y < 4 ? (low ? 1 : 4) : low ? 3 : 8;
      for (let head = 0; head < heads; head += 1) {
        cut.push({ at: new Vector3(x + (rng() - 0.5) * 0.95, y + 1.3 + 0.95 * rng(), coolZ + 0.2 + 0.2 * rng()), out: new Vector3(0, 0.3, 0.954), size: low ? 0.25 : 0.17, color: petals });
      }
    }
  }
  for (const x of spread(cool0, cool1, 3)) {
    chill.box(0x24443a, x - 0.12, x + 0.12, 0.6, 8.2, coolZ + 0.5);
  }
  lights.push(chill.done());

  // 兩旁的木架與盆栽；右牆一整片。
  for (const [a, b] of [[x0 + 0.4, cool0 - 0.8], [cool1 + 0.8, x1 - 0.4]] as const) {
    for (const y of [3, 5.2, 7.2]) {
      parts.push(item(a, b, y - 0.12, y, backZ, backZ + 1.7, 0x86603a));
      for (let x = a + 0.8; x < b - 0.4; x += low ? 2.8 : 1.7) {
        plant(x, y, backZ + 0.9, 0.95, 0.9, rng() < 0.4 ? 0.9 : 0);
      }
    }
  }
  for (const y of [2.6, 4.8, 6.9]) {
    parts.push(item(x1 - 1.4, x1, y - 0.12, y, -12, -3.6, 0x86603a));
    for (let z = -11.2; z < -3.8; z += low ? 3.4 : 1.9) {
      plant(x1 - 0.75, y, z, 1.05, 0.85, 0.8);
    }
  }

  // 左牆：兩盆高的觀葉植物、兩幅植物畫。
  plant(6.4, 0, -6, 2, 4.2);
  plant(6.2, 0, -10, 1.7, 3.4);
  const prints = sketch();
  picture(prints, 0, 5.4, 2, 2.8, 0, [0xe9e2cc, 0x5d8a42, 0xc9705a]);
  picture(prints, 3.4, 5.4, 2, 2.8, 0, [0xd9d3b8, 0x3f6a3a, 0xdba534]);
  parts.push(onLeftWall(prints.done(), x0 + 0.05, -4.6));

  // 中間的長桌：花瓶，桌後一位店員。
  parts.push(item(11, 24, 2.7, 2.9, -8.6, -6.2, 0x9a7044), item(11.4, 23.6, 0, 2.7, -8.2, -6.6, wood));
  for (const x of spread(12.2, 22.8, low ? 3 : 5)) {
    const petals = pick(rng, [0xe9dfca, 0xd0708c, 0xdba534, 0x8a5fa6, 0xb8353a], 0xe9dfca);
    parts.push(round(0.24, 0.32, 0.85, x, 2.9, -7, pick(rng, [0x8fb0b4, 0xd9cfb8, 0x5f7f9a], 0x8fb0b4), low ? 3 : 5));
    pottedLeaves(green, x, 3.7, -7, 0.8, 0.9, low ? 4 : 8, 0, rng);
    for (let head = 0; head < (low ? 3 : 10); head += 1) {
      const [turn, lift] = [(rng() * 2 - 1) * 1.6, 0.2 + rng()];
      const out = new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
      cut.push({ at: new Vector3(x + out.x * 0.68, 4.35 + out.y * 0.6, -7 + out.z * 0.6), out, size: low ? 0.24 : 0.17, color: petals });
    }
  }
  parts.push(...figure(30.6, -6.6, { coat: 0xa8523c, hair: 0x2a1d16, away: true }, detail));
  if (!low) {
    parts.push(...figure(17.6, -9.8, { coat: 0xc9bc9c, hair: 0x5a3420, apron: 0x35604a }, detail));
  }

  // 櫥窗台上的大葉盆栽，天花板垂下來的藤。
  for (const [a, b] of FLORIST_BAYS) {
    parts.push(item(a, b, 0, 1.9, -3.6, -1.8, wood));
    for (const [index, x] of spread(a + 0.9, b - 0.9, Math.max(1, Math.round((b - a) / (low ? 3.6 : 2)))).entries()) {
      plant(x, 1.9, -2.7, index % 2 === 0 ? 1.25 : 0.95, index % 2 === 0 ? 1.9 : 1);
    }
    for (const x of spread(a + 1.2, b - 1.2, Math.max(1, Math.round((b - a) / 3.6)))) {
      plant(x, 7.5, -3.2, 1.1, 0.5, 1.5);
      parts.push(face(x - 0.02, x + 0.02, 8, ceiling, -3.2, 0x2a2420));
    }
  }
  parts.push(green.done(), plain(blossoms(cut, detail)));
  room.hang(spread(8.4, 33.6, low ? 3 : 5), 7.7, -6.4, 0.55, ceiling, 0xd9ceb4);
  return room.lit([1.3, 1.1, 0.78], 0.62);
}

// ── 餐館 ─────────────────────────────────────────────────────────────────

/** 餐館：靠窗一排紅色卡座與桌子、黃色吊燈，後面是吧台、派櫃與看得到廚房的出菜口。 */
export function griddleInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0x5a11);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, backZ, ceiling] = [38.6, 71.4, -15.5, 9.9];
  const [tomato, yolk, cream] = [0xa8362a, 0xdb9c28, 0xe0cda2];
  parts.push(...hall({ x0, x1, frontZ: -2.4, backZ, ceiling, floor: 0xa39474, wall: 0xcfa866, top: 0xa08a62, dado: [3.7, 0x9a3f2c] }, detail));
  const page = sketch();
  // 門裡面那一塊黑白格的地板，與右牆上的畫。
  for (let tile = 0; tile < (low ? 0 : 40); tile += 1) {
    const [column, row] = [tile % 8, Math.floor(tile / 8)];
    if ((column + row) % 2 === 0) {
      page.add(0x2c2824, [62.4 + column, 0.04, -3.4 - row], [63.4 + column, 0.04, -3.4 - row], [63.4 + column, 0.04, -4.4 - row], [62.4 + column, 0.04, -4.4 - row]);
    }
  }
  const frames = sketch();
  picture(frames, 0, 4.7, 2.3, 2.9, 0, [0xe0cda2, 0xa8362a, 0xdb9c28]);
  picture(frames, 3.4, 5.1, 2.9, 2.1, 0, [0x6f97a3, 0xb98a54, 0xe9dcc0]);
  picture(frames, 7.4, 4.7, 2.1, 2.9, 0, [0xdba04a, 0x5f7a52, 0xa8362a]);
  frames.box(cream, -1.4, 11.4, 3.66, 3.8, 0.03);
  const prints = sketch();
  picture(prints, 0, 4.8, 2.6, 2.6, 0, [0xe0cda2, 0x5f7a52, 0xdb9c28]);
  picture(prints, 4.2, 4.8, 3.4, 2.3, 0, [0xa8362a, 0xe0cda2, 0xdb9c28]);
  prints.box(cream, -1.6, 11.6, 3.66, 3.8, 0.03);
  parts.push(onRightWall(frames.done(), x1 - 0.05, -13.8), onLeftWall(prints.done(), x0 + 0.05, -4));

  // 卡座：椅背與窗垂直；兩兩相對，中間一張桌子，桌上的瓶罐、盤子與杯子。
  const [win0, win1] = DINER_WINDOW;
  const seats = spread(win0 + 0.7, win1 - 0.7, 4);
  const segments = low ? 3 : 5;
  for (const x of seats) {
    parts.push(item(x - 0.34, x + 0.34, 0, 3.95, -6.4, -2.5, tomato), item(x - 0.4, x + 0.4, 3.95, 4.12, -6.45, -2.45, cream), item(x - 1.35, x + 1.35, 1.2, 1.62, -6.3, -2.6, shade(tomato, 0.86)));
    for (const z of low ? [] : [-3.1, -3.9, -4.7, -5.5]) {
      parts.push(plain(only(block(x - 0.36, x - 0.345, 1.7, 3.9, z - 0.03, z + 0.03, shade(tomato, 0.6)), 'left')));
    }
  }
  const tables = seats.slice(0, -1).map((left, index) => (left + (seats[index + 1] ?? left)) / 2);
  for (const x of tables) {
    parts.push(item(x - 0.95, x + 0.95, 2.42, 2.58, -6, -2.55, 0xe9dfc8), face(x - 0.1, x + 0.1, 0, 2.42, -4.4, 0x8a8880));
    if (low) {
      continue;
    }
    // 番茄醬、芥末、紙巾架、兩個盤子、馬克杯。
    parts.push(round(0.07, 0.12, 0.5, x - 0.18, 2.58, -2.95, 0xa8261e, segments), round(0.07, 0.12, 0.46, x + 0.1, 2.58, -2.95, yolk, segments), item(x + 0.3, x + 0.62, 2.58, 3, -3.1, -2.85, 0xb9b7ae));
    for (const [side, food] of [[-0.45, 0xc98a38], [0.45, 0xd2a452]] as const) {
      page.add(0xeee7d6, ...spread(0, Math.PI * 2, 9).slice(0, -1).map((angle): Point => [x + side + Math.sin(angle) * 0.36, 2.6, -3.7 + Math.cos(angle) * 0.36]));
      parts.push(round(0.24, 0.26, 0.14, x + side, 2.6, -3.7, food, segments), round(0.13, 0.12, 0.3, x + side * 1.7, 2.58, -3.3, 0xe9dfc8, segments));
    }
  }
  const guests = [[seats[0] ?? 0, 1.05, 0x3f6f8a, 0x3a2418], [seats[1] ?? 0, -1.05, 0xc9bc9c, 0x8a6a48], [seats[2] ?? 0, 1.05, 0x6a8a52, 0x241a14], [seats[4] ?? 0, -1.05, 0x7a4a6a, 0x2a1d16]] as const;
  for (const [x, side, coat, hair] of low ? guests.slice(0, 2) : guests) {
    parts.push(...figure(x + side, -4.2, { coat, hair, seat: 1.62 }, detail));
  }

  // 靠門那一片窗後面掛著的霓虹：黑底、藍框、紅字。
  const neon = win1 - 2;
  parts.push(face(neon - 1.25, neon + 1.25, 5.95, 7.25, -2.24, 0x17181c), ...[-0.9, 0.9].map((dx) => face(neon + dx - 0.02, neon + dx + 0.02, 7.25, 7.6, -2.24, 0x17181c)));
  const tubes = [[-1.1, 1.1, 6.07, 6.14], [-1.1, 1.1, 7.06, 7.13], [-1.13, -1.06, 6.07, 7.13], [1.06, 1.13, 6.07, 7.13]] as const;
  lights.push(
    ...tubes.map(([left, right, y0, y1]) => glowing(face(neon + left, neon + right, y0, y1, -2.22, 0xffffff), [0.25, 0.6, 2.4])),
    glowing(lettering(signText('post_office', 'OPEN'), { x: neon, y: 6.3, z: -2.22, height: 0.6, depth: 0, color: 0xffffff }, detail), [2.8, 0.35, 0.2]),
  );

  // 吧台：黃色的正面、不鏽鋼條、高腳椅；檯面上的派櫃。
  const [bar0, bar1, barZ] = [41.5, 66, -9.6];
  parts.push(item(bar0, bar1, 0, 3.4, barZ - 1.8, barZ, yolk), item(bar0 - 0.1, bar1 + 0.1, 3.4, 3.6, barZ - 2, barZ + 0.35, 0xe9dfc8), ...[1.1, 1.5].map((y) => face(bar0, bar1, y, y + 0.1, barZ + 0.03, 0xcfcdc4)));
  for (const x of spread(bar0 + 1.3, bar1 - 1.3, low ? 5 : 8)) {
    parts.push(...stool(x, barZ + 1.35, 2.35, tomato, detail));
  }
  const pies = [0xb97f38, 0xa8443a, 0xe0cd92, 0x7a4526];
  parts.push(item(58.2, 63, 3.6, 5.5, barZ - 1.7, barZ - 1.5, 0x8f8a7c), item(58, 63.2, 5.5, 5.64, barZ - 1.8, barZ - 0.2, 0xcfcdc4));
  for (const y of [3.7, 4.6]) {
    parts.push(face(58.1, 63.1, y - 0.08, y, barZ - 0.3, 0xcfcdc4));
    for (const [index, x] of spread(58.9, 62.3, 3).entries()) {
      parts.push(round(0.5, 0.42, 0.3, x, y, barZ - 0.9, pies[(index + (y > 4 ? 2 : 0)) % 4] ?? 0xb97f38, segments));
    }
  }
  lights.push(glowing(only(block(58.1, 63.1, 5.4, 5.5, barZ - 0.5, barZ - 0.35, 0xffffff), 'front', 'down'), [2.2, 1.75, 1.05]));

  // 後牆：不鏽鋼的牆板、出菜口裡的廚房與廚師、咖啡機、放射狀的鐘與菜單板（只有線條）。
  const [pass0, pass1] = [46, 55.4];
  page.box(0x8f8c82, x0 + 0.5, x1 - 0.5, 3.3, 6.9, backZ + 0.06);
  parts.push(item(x0 + 1, 57.8, 0, 3.3, backZ, backZ + 1.4, 0x8a877d), item(60, x1 - 1, 0, 3.3, backZ, backZ + 1.4, 0x8a877d));
  const kitchen = sketch();
  kitchen.box(0xb98a48, pass0, pass1, 3.9, 6.5, backZ + 0.09);
  kitchen.box(0xd8d6ce, pass0, pass1, 3.7, 3.9, backZ + 0.5);
  kitchen.box(0x6a4e34, pass0 + 0.8, pass0 + 4.4, 3.9, 4.6, backZ + 0.11);
  kitchen.box(0x5a5850, pass0 + 1.2, pass0 + 2.2, 5.1, 6.1, backZ + 0.12);
  kitchen.box(0xe9e2d2, pass0 + 5.2, pass0 + 6.2, 3.9, 5.2, backZ + 0.12);
  kitchen.box(0xb07a58, pass0 + 5.35, pass0 + 6.05, 5.2, 5.6, backZ + 0.13);
  kitchen.box(0xf0e9da, pass0 + 5.25, pass0 + 6.15, 5.6, 6.1, backZ + 0.13);
  lights.push(kitchen.done(), glowing(only(block(pass0 + 0.4, pass1 - 0.4, 6.2, 6.35, backZ + 0.2, backZ + 0.35, 0xffffff), 'front', 'down'), low ? [1.7, 0.85, 0.3] : [3, 1.4, 0.45]));
  for (const x of [42.5, 44.2]) {
    parts.push(item(x - 0.6, x + 0.6, 3.3, 5.1, backZ + 0.4, backZ + 1.2, 0xa9a79e), round(0.3, 0.34, 0.5, x, 3.4, backZ + 1.3, 0x3a2418, segments));
  }
  for (const [index, x] of [58.4, 62.2, 66].entries()) {
    page.box(0x2f241c, x - 1.6, x + 1.6, 7.1, 9.3, backZ + 0.1);
    page.box([0xc98a38, 0xb5503a, 0x74934f][index] ?? 0xc98a38, x - 1.4, x - 0.3, 7.4, 8.7, backZ + 0.12);
    for (let line = 0; line < 4; line += 1) {
      page.box(0xd9ccb0, x, x + 0.7 + 0.6 * rng(), 7.45 + line * 0.38, 7.56 + line * 0.38, backZ + 0.12);
    }
  }
  const rays = low ? 8 : 16;
  for (let ray = 0; ray < rays; ray += 1) {
    const angle = (ray / rays) * Math.PI * 2;
    const at = (turn: number, reach: number): Point => [50.7 + Math.cos(angle + turn) * reach, 8.2 + Math.sin(angle + turn) * reach, backZ + 0.12];
    page.add(ray % 2 === 0 ? yolk : 0xc06c28, at(-0.1, 0.6), at(0.1, 0.6), at(0, ray % 2 === 0 ? 1.35 : 1.05));
  }
  parts.push(page.done(), dot(50.7, 8.2, backZ + 0.15, 0.66, 0xe9dfc8, low ? 8 : 16), face(50.67, 50.73, 8.2, 8.66, backZ + 0.17, 0x2a2420), face(50.7, 51.05, 8.17, 8.23, backZ + 0.17, 0x2a2420));
  parts.push(...figure(56.8, barZ - 3, { coat: 0xdb9c28, hair: 0x5a3420, apron: 0xefe8d8 }, 'low'), ...figure(48.3, barZ + 1.3, { coat: 0x46566a, seat: 2.5, away: true }, detail));

  room.hang([...tables, 65.4], 6.9, -4.2, 0.72, ceiling, yolk);
  room.hang(spread(bar0 + 2, bar1 - 2, low ? 3 : 5), 7.4, barZ - 0.5, 0.46, ceiling, tomato);
  return room.lit([1.36, 1.04, 0.7], 0.5);
}

// ── 書店 ─────────────────────────────────────────────────────────────────

/** 書店：頂到天花板的書牆與靠在上面的梯子、書桌、扶手椅；凸窗裡層層疊疊的書，左邊那面中間立著一把小梯子，每一階夾著一本。 */
export function ladderInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0xb019);
  const low = detail === 'low';
  const room = openRoom(detail);
  const { parts, lights } = room;
  const [x0, x1, backZ, ceiling] = [72.6, 105.4, -17, 10.7];
  const [wood, dark, gold] = [0x7a4c2a, 0x4a2f1c, 0xe2ba68];
  parts.push(...hall({ x0, x1, frontZ: -2.5, backZ, ceiling, floor: 0x86602f, wall: 0xa8895a, top: 0x9a8860 }, detail));
  const shelves = low ? { base: 0.5, rows: 5, room: 1.5, wood } : { base: 0.5, rows: 7, room: 1.1, wood };
  parts.push(
    ...bookcase({ ...shelves, from: [x0 + 0.4, backZ + 1.1], to: [x1 - 0.4, backZ + 1.1], thick: low ? 8 : 1.6 }, rng),
    ...bookcase({ ...shelves, from: [x1 - 1.1, backZ + 1.4], to: [x1 - 1.1, -12.4], thick: low ? 9 : 2.2 }, rng),
  );
  // 靠在書牆上的梯子與銅軌。
  const page = sketch();
  page.box(0xb58a3c, x0 + 0.4, x1 - 0.4, 7.9, 8.02, backZ + 1.35);
  for (const side of [-0.65, 0.65]) {
    parts.push(plain(only(bar([88.6 + side, 0.1, backZ + 3.4], [88.6 + side, 8.4, backZ + 1.5], 0.17, 0xb98248), 'left', 'right', 'up')));
  }
  for (let rung = 1; rung < 8; rung += 1) {
    page.box(0xb98248, 88, 89.2, rung, rung + 0.13, backZ + 3.45 - rung * 0.23);
  }

  // 店中間：兩座矮書架、兩張書桌、看書的人。
  for (const [a, b] of [[74.5, 82.5], [97.5, 103]] as const) {
    parts.push(...bookcase({ from: [a, -9.4], to: [b, -9.4], base: 0.3, rows: 3, room: 1.15, thick: low ? 7 : 2, wood }, rng));
  }
  parts.push(...figure(93.6, -8, { coat: 0xb07c36, hair: 0x2a1d16 }, detail));
  if (!low) {
    parts.push(...bookTable(90, -6.4, 4.4, detail, rng), ...figure(86.2, -10.6, { coat: 0x2f5a5a, hair: 0x6a4a2c, away: true }, 'low'));
  }

  // 凸窗裡：台子伸到玻璃後面；後面一座矮書架擋住視線，前面是封面朝外的書與一疊一疊的書。
  for (const [index, [a, b]] of BOOK_BAYS.entries()) {
    const glassZ = BOOK_BAY_FRONT_FT - 0.75;
    const plan: readonly Point[] = [[a + 0.5, 2.25, -2.4], [a + BOOK_BAY_SPLAY_FT + 0.25, 2.25, glassZ], [b - BOOK_BAY_SPLAY_FT - 0.25, 2.25, glassZ], [b - 0.5, 2.25, -2.4]];
    page.add(0x86592f, ...plan);
    page.add(0x9a8860, ...[...plan].reverse().map(([x, , z]): Point => [x, 8.75, z]));
    parts.push(...bookcase({ from: [a + 0.6, -2.1], to: [b - 0.6, -2.1], base: 2.3, rows: index === 0 ? 2 : 3, room: 1.25, thick: low ? 3.6 : 1.5, wood }, rng));
    const [inner0, inner1] = [a + BOOK_BAY_SPLAY_FT + 0.4, b - BOOK_BAY_SPLAY_FT - 0.4];
    for (let x = inner0 + 0.5; x < inner1 - 0.2; x += low ? 1.9 : 1) {
      parts.push(rng() < 0.7 ? facedBook(x, 2.27, glassZ - 0.75, 1.15, rng) : bookStack(x, 2.27, glassZ - 0.5, 4 + Math.floor(rng() * 4), detail, rng));
    }
    for (let x = inner0 - 0.4; x < inner1 + 0.6 && !low; x += 1.25) {
      parts.push(rng() < 0.6 ? facedBook(x, 2.27, glassZ - 1.55, 1.5, rng) : bookStack(x, 2.27, glassZ - 1.5, 6 + Math.floor(rng() * 4), detail, rng));
    }
    if (index === 1) {
      // 右邊那面：檯燈照著一疊書。
      const lamp = [b - 3.4, 2.27, glassZ - 0.9] as const;
      parts.push(round(0.1, 0.32, 1.2, lamp[0], lamp[1], lamp[2], 0x8a6a34, low ? 3 : 6));
      lights.push(glowing(round(0.32, 0.72, 0.75, lamp[0], lamp[1] + 1.15, lamp[2], 0xffffff, low ? 4 : 8), [1.9, 1.2, 0.55]));
      continue;
    }
    // 左邊那面：一把小梯子，兩根直的、五根橫的，每一階跨著一本攤開的書。
    const middle = (a + b) / 2;
    const [foot, head, z] = [2.3, 8.3, glassZ - 0.3];
    const at = (side: number, y: number, out = 0): Point => {
      const t = (y - foot) / (head - foot);
      return [middle + side * (1 - 0.36 * t), y, z - 0.55 * t + out];
    };
    for (const side of [-1, 1]) {
      const [bottom, up] = [at(side, foot), at(side, head)];
      page.add(gold, [bottom[0] - 0.1, bottom[1], bottom[2]], [bottom[0] + 0.1, bottom[1], bottom[2]], [up[0] + 0.1, up[1], up[2]], [up[0] - 0.1, up[1], up[2]]);
    }
    for (const y of [3.3, 4.35, 5.4, 6.45, 7.5]) {
      const [from, to] = [at(-1, y, 0.02), at(1, y, 0.02)];
      page.add(shade(gold, 0.85), [from[0], y - 0.07, from[2]], [to[0], y - 0.07, to[2]], [to[0], y + 0.07, to[2]], [from[0], y + 0.07, from[2]]);
      const [u, front] = [middle + (rng() - 0.5) * 0.3, from[2] + 0.1];
      page.add(pick(rng, [0x7d2a26, 0x23415e, 0x2f5a48, 0xb5562f, 0x53324f], 0x7d2a26), [u - 0.38, y - 0.62, front + 0.1], [u + 0.38, y - 0.62, front + 0.1], [u + 0.38, y + 0.1, front], [u - 0.38, y + 0.1, front]);
      page.box(0xe2d8c0, u - 0.24, u + 0.24, y - 0.34, y - 0.2, front + 0.09);
    }
  }
  parts.push(page.done());

  // 左牆的書架；朝橫街那面窗裡：一排矮書架。
  parts.push(...bookcase({ ...shelves, from: [x0 + 1.1, -3.4], to: [x0 + 1.1, backZ + 1.4], thick: low ? 9 : 2.2 }, rng));
  const [side0, side1] = BOOK_SIDE_BAY;
  parts.push(plain(only(block(x1 - 1.6, x1 - 0.1, 2.1, 2.2, -side1, -side0, 0x86592f), 'up')));
  for (const y of [2.25, 3.75, 5.25]) {
    parts.push(plain(bookRow([x1 - 1.2, -side0 - 0.2], [x1 - 1.2, -side1 + 0.2], y, 1.3, low ? 6 : 1.8, rng)), plain(only(block(x1 - 1.25, x1 - 1.1, y - 0.12, y, -side1, -side0, wood), 'right')));
  }
  parts.push(plain(only(block(x1 - 1.35, x1 - 1.3, 0, 6.8, -side1, -side0, dark), 'right', 'left')));
  room.hang(spread(76.5, 101.5, low ? 3 : 5), 7.8, -5.6, 0.6, ceiling, 0xe0d6be);
  room.hang(spread(79, 99, low ? 1 : 3), 8, -12.2, 0.6, ceiling, 0xe0d6be);
  return room.lit([1.4, 1.04, 0.68], 0.52);
}
