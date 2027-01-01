// 5-6 窄巷兩側的房子（towerWest*.ts、towerEast*.ts）共用的幾種做法：一層一層的樓上、整面打開的一樓、櫥窗後面的店、鐵捲門、大樓的門廳、冒煙的排氣口。
// 座標見 towerLaneKit.ts：左牆角 x = 0、牆面 z = 0、柏油 y = 0。單位是英尺。
import { BufferAttribute, BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { fluorescent, plain, type Rgb, type Room } from './interiorKit';
import type { SignPainter } from './japanSigns';
import type { Span } from './mainSouthKit';
import { block, only, shade } from './partShapes';
import { person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import { picture, sashes, storey, turned, type Shop } from './riverShopsKit';
import { panel, type Opening } from './storefrontKit';
import { ALU, EDGE, groundWall, plinth, recess, slidingDoors, type Lot, type Skin } from './towerLaneKit';
import { boxed, litRoom } from './towerLaneRooms';

/** 一樓的地坪與門口的石階：車貼著牆開得到的地方，台階要高過 0.5 ft，撞到的東西才看得到。 */
export const FLOOR = 0.56;

interface Floors {
  readonly skin: Skin;
  readonly color: number;
  readonly frame: number;
  readonly from: number;
  readonly high: number;
  readonly count: number;
  /** 每一層的窗：左右、離樓板多高到多高。 */
  readonly windows: readonly Span[];
  readonly sill: number;
  readonly head: number;
  /** 窗裡看得到的，一扇一扇輪流。 */
  readonly panes: readonly SignPainter[];
  readonly leaves?: number;
  /** 樓板的線凸出來多少；0 = 沒有。 */
  readonly band?: number;
}
/** 樓上：每一層窗的位置相同，窗裡與牆的深淺一層一層不同。回傳最上面那條線多高。 */
export function floors(shop: Shop, { wide, top }: Lot, { skin, color, frame, from, high, count, windows, sill, head, panes, leaves = 2, band = 0 }: Floors): number {
  for (let level = 0; level < count; level += 1) {
    const [y, tone] = [from + level * high, shade(color, 1 + 0.035 * ((level * 2) % 3) - 0.03)];
    const last = level === count - 1 ? top - 0.12 : y + high;
    const life = (index: number): SignPainter => panes[index % panes.length] ?? blank;
    storey(shop, skin, [0, wide, y, last], tone, frame, windows.map((span, index) => {
      const first = level * (windows.length + 1) + index;
      // 寬的窗一扇一張：前面一兩扇是一間，後面的是隔壁那一間。
      const pane = (span[1] - span[0]) / leaves > 2.4 ? Array.from({ length: leaves }, (_, leaf) => life(first + (leaf > level % 2 ? 1 : 0))) : life(first);
      return { hole: [...span, y + sill, y + head] as const, pane, leaves };
    }));
    if (band > 0) {
      shop.parts.trim.push(only(block(0, wide, y - 0.14, y + 0.14, 0, band, shade(color, 0.8)), 'front', 'up', 'down'));
    }
  }
  return from + count * high;
}
const blank: SignPainter = () => undefined;

/** 站在門檻那麼高的地坪上的人（整面打開的店）；櫥窗後面的地坪是 0，直接用 person。 */
export const standing = (...[x, z, look, detail]: Parameters<typeof person>): BufferGeometry[] => person(x, z, look, detail).map((part) => part.translate(0, FLOOR - 0.05, 0));

interface OpenFront {
  readonly span: Span;
  readonly head: number;
  readonly deep: number;
  readonly floorColor: number;
  readonly wallColor: number;
  readonly ceilingColor: number;
  readonly light: Rgb;
  readonly lamp?: Rgb;
}
/** 整面打開的一樓：石頭的門檻與巷子的邊齊，後面是亮著燈的店。東西全部在門檻後面。 */
export function openFront(
  shop: Shop, { span: [x0, x1], head, deep, floorColor, wallColor, ceilingColor, light, lamp = [2.4, 2.3, 2] }: OpenFront, goods: readonly BufferGeometry[],
): Room {
  const { parts, low } = shop;
  const room: Room = { x0, x1, frontZ: -0.55, backZ: -deep, ceiling: head, floorColor, wallColor, ceilingColor };
  parts.stone.push(only(block(x0, x1, 0, FLOOR, -0.6, EDGE - 0.04, 0x96928a), 'front', 'up'));
  const wide = x1 - x0;
  const lamps = (low ? [0.5] : wide > 11 ? [0.2, 0.5, 0.8] : [0.28, 0.72]).map((share) => fluorescent(
    x0 + wide * share, head - 0.2, -deep * 0.42, Math.min(3.6, wide * 0.24), lamp,
  ));
  litRoom(shop, room, light, goods, lamps, FLOOR);
  return room;
}

interface Glazed {
  readonly skin: Skin;
  readonly color: number;
  readonly frame: number;
  /** 一樓的牆到多高。 */
  readonly up: number;
  readonly windows: readonly Opening[];
  /** 凹進去的門口。 */
  readonly door: Span;
  /** 門的北邊或南邊另一個門洞（x 比 door 大）：上樓的門廳、公寓的鐵門；裡面由各間自己做。 */
  readonly also?: Opening;
  readonly head: number;
  readonly foot: { readonly skin: Skin; readonly color: number };
  readonly room: { readonly deep: number; readonly floor: number; readonly wall: number; readonly light: Rgb; readonly lamp?: Rgb };
  /** 後牆與北邊那面牆上的一整面貨，原來多大。 */
  readonly back: SignPainter;
  readonly size: readonly [number, number];
}
/** 櫥窗與拉門的店：矮牆上的鋁窗、凹進去一點的門口、裡面一間亮著燈、靠牆擺滿貨的房間。side 是巷子南邊來的車看得到的那面內牆。 */
export function glazedShop(
  shop: Shop, { wide }: Lot, { skin, color, frame, up, windows, door, also, head, foot, room: look, back, size }: Glazed, side: 'left' | 'right', goods: readonly BufferGeometry[],
): void {
  const { parts, low } = shop;
  groundWall(shop, skin, [0, wide, up], color, [...windows, [...door, 0, head], ...(also === undefined ? [] : [also])], 0.5);
  const first = Math.min(...windows.map(([x0]) => x0), door[0]) - 0.3;
  const room: Room = {
    x0: first, x1: Math.max(...windows.map(([, x1]) => x1), door[1]) + 0.3, frontZ: -0.6, backZ: -look.deep, ceiling: head + 0.4, floorColor: look.floor, wallColor: look.wall,
    ceilingColor: shade(look.wall, 1.04),
  };
  for (const span of [[0, door[0]], ...(also === undefined ? [[door[1], wide]] as const : [[door[1], also[0]], [also[1], wide]] as const)] as const) {
    plinth(shop, span, windows[0]?.[2] ?? 1, foot.skin, foot.color);
  }
  for (const [x0, x1, y0, y1] of windows) {
    const parted = x1 - x0 > 6 ? [x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3] : [(x0 + x1) / 2];
    sashes(shop, -0.28, [x0 + 0.06, ...parted, x1 - 0.06], [y0 + 0.08, y1 - 0.08], frame, 0.17, 0.2);
    parts.trim.push(slab(x0 - 0.08, x1 + 0.08, y0, y0 + 0.07, -0.3, EDGE - 0.03, shade(frame, 0.95)));
  }
  recess(shop, door, { deep: 1.7, head, skin, color: shade(color, 0.95), through: true });
  turned(shop, 180, [door[0], FLOOR, -1.6], (inner) => {
    slidingDoors(inner, [0, door[1] - door[0], head - FLOOR - 0.3], { leaves: 2, color: frame, kick: 0.7 });
  });
  const wideRoom = room.x1 - room.x0;
  const lamps = (low ? [0.5] : [0.2, 0.5, 0.8]).map((share) => fluorescent(room.x0 + wideRoom * share, room.ceiling - 0.2, -look.deep * 0.45, 3.4, look.lamp ?? [2.3, 2.35, 2.25]));
  litRoom(shop, room, look.light, [...boxed(door, 1.7, room.ceiling, look.wall), ...goods], lamps);
  shelfWall(shop, [room.x0, room.x1, 0.4, room.ceiling - 0.4], 0.12 - look.deep, back, size);
  turned(shop, side === 'right' ? 270 : 90, [side === 'right' ? room.x1 - 0.05 : room.x0 + 0.05, 0, 0], (wall) => {
    shelfWall(wall, side === 'right' ? [0.2 - look.deep, -0.8, 0.4, room.ceiling - 0.4] : [0.8, look.deep - 0.2, 0.4, room.ceiling - 0.4], 0, back, size);
  });
}

/** 小辦公大樓的門廳：磨石子的牆、玻璃門、頂上一盞燈。mail 給了就在側牆上掛信箱。 */
export function lobby(shop: Shop, [x0, x1]: Span, head: number, color: number, frame = ALU): void {
  const { parts } = shop;
  recess(shop, [x0, x1], { deep: 2.6, head, skin: 'stone', color });
  turned(shop, 180, [x0, FLOOR, -2.3], (inner) => {
    slidingDoors(inner, [0, x1 - x0, head - FLOOR - 0.9], { leaves: 2, color: frame, kick: 0.5 });
  });
  parts.inside.push(plain(panel(x0, x1, FLOOR, head, -2.5, 0x8d8a7e)), fluorescent((x0 + x1) / 2, head - 0.16, -1.3, Math.min(2.4, x1 - x0 - 0.6), [1.9, 1.9, 1.8]));
}

/** 一整面牆的貨：圖有多寬就照多寬重複，不拉長。 */
export function shelfWall(shop: Shop, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, size: readonly [number, number], px = 36): void {
  const count = Math.max(1, Math.round((x1 - x0) / size[0]));
  for (let index = 0; index < count; index += 1) {
    picture(shop, [x0 + ((x1 - x0) * index) / count, x0 + ((x1 - x0) * (index + 1)) / count, y0, y1], z, paint, { size, px, glow: 0.58 });
  }
}

/** 貼在牆上的橫板條：一條壓一條的鐵皮或木板。 */
export function siding({ parts, low }: Shop, [x0, x1, y0, y1]: Opening, color: number, z: number, pitch = 0.62): void {
  parts.trim.push(only(block(x0, x1, y0, y1, 0, z, color), 'front', 'left', 'right', 'down'));
  for (let y = y0 + pitch; !low && y < y1; y += pitch) {
    parts.trim.push(only(block(x0, x1, y - 0.05, y, z, z + 0.05, shade(color, 0.82)), 'front', 'down'));
  }
}

/** 熱氣：幾團半透明的白霧，越往上越大越淡。用水痕的材質畫，頂點顏色比 1 亮很多才會是白的。 */
export function steam({ parts, low }: Shop, x: number, y: number, z: number, high: number, seed: number): void {
  const rng = createRng(seed);
  const [puffs, spokes] = [low ? 4 : 16, low ? 6 : 12];
  for (let puff = 0; puff < puffs; puff += 1) {
    const t = (puff + 0.5) / puffs;
    const [radius, cx, cy, cz] = [0.34 + 0.9 * t, x + (rng() - 0.5) * 1.2 * t, y + high * t, z + 0.5 * t * rng()];
    for (const facing of [-1, 1]) {
      // 一團一團朝著巷子的南北兩頭；中心最濃，邊緣是 0。
      const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [
        [cx, cy, cz], [facing, 0, 0], [30, 36, 46, (low ? 0.24 : 0.13) * (1 - t) ** 0.8], [],
      ];
      for (let spoke = 0; spoke < spokes; spoke += 1) {
        const turn = (facing * spoke * Math.PI * 2) / spokes;
        positions.push(cx, cy + radius * Math.sin(turn), cz + radius * Math.cos(turn));
        normals.push(facing, 0, 0);
        colors.push(30, 36, 46, 0);
        indices.push(0, 1 + ((spoke + 1) % spokes), 1 + spoke);
      }
      const shape = new BufferGeometry();
      shape.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      shape.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
      shape.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
      parts.stains.push(shape.setIndex(indices));
    }
  }
}

/** 鋼板的雨棚：薄薄一片，前緣一道收邊，底下是暗的。 */
export function canopy({ parts }: Shop, [x0, x1]: Span, y: number, out: number, color: number): void {
  parts.trim.push(
    crate(x0, x1, y, y + 0.3, 0, out, color), only(block(x0, x1, y - 0.02, y, 0, out, shade(color, 0.55)), 'down'),
    rail(x0 - 0.04, x1 + 0.04, y - 0.06, y + 0.36, out - 0.04, out + 0.05, shade(color, 1.12)),
  );
}
