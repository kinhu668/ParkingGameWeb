// 5-6 窄巷兩側的房子（towerWest*.ts、towerEast*.ts）共用的零件：一排房子的外殼與屋頂、窗上的雨披與鐵格子、鐵捲門、鋁拉門、凹進去的門口、牆上的管線。
// 一間房子自己的座標：左牆角是 x = 0、牆面是 z = 0 朝 +Z、y = 0 是柏油。巷子沒有人行道，車貼著牆開：6 ft 以下的東西最多凸出牆面 EDGE，
// 再上去可以伸到巷子上 1 ft。單位是英尺。
import { PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { glowing } from './interiorKit';
import type { SignFace, SignPainter } from './japanSigns';
import type { Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import { crate, post, rail, slab } from './plazaStores';
import { turned, type Shop } from './riverShopsKit';
import { disc, panel, stain, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

/** 牆面退在巷子的邊後面這麼多：落水管、門框、踢腳都收在裡面。 */
export const EDGE = 0.2;
export type Skin = 'stucco' | 'brick' | 'stone';
export const [ALU, DARK, IRON] = [0xa9adaa, 0x3f3a36, 0x6f7472];

export interface Lot {
  readonly wide: number;
  readonly top: number;
  readonly deep: number;
}
export interface House {
  /** 兩側牆的位置，整排的座標；兩間之間留幾公分的縫。 */
  readonly x0: number;
  readonly x1: number;
  readonly top: number;
  readonly build: (shop: Shop, lot: Lot) => void;
}

/** 蓋一排房子：兩間之間的縫往裡一點就封起來，才不會看穿到後面的天空。回傳擋鏡頭的方塊。 */
export function lane(shop: Shop, houses: readonly House[], deep: number): BuildingBlock[] {
  houses.forEach(({ x0, x1, top, build }, index) => {
    turned(shop, 180, [x0, 0, -EDGE], (side) => {
      build(side, { wide: x1 - x0, top, deep });
    });
    const next = houses[index + 1];
    if (next !== undefined && next.x0 - x1 < 2) {
      shop.parts.matte.push(panel(x1 - 0.05, next.x0 + 0.05, 0, Math.min(top, next.top) - 0.4, -1.1, 0x1b1916));
    }
  });
  return houses.map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: -deep, top }));
}

/** 讓給電線桿的凹槽多深。 */
export const SLOT = 1.9;

/** 牆上讓給電線桿的凹槽：兩側與後面的牆，地上一塊水泥。 */
export function niche({ parts }: Shop, [x0, x1]: Span, top: number, skin: Skin, color: number): void {
  parts[skin].push(
    only(block(x0 - 0.1, x0, 0, top, -SLOT, 0, shade(color, 0.96)), 'right'), only(block(x1, x1 + 0.1, 0, top, -SLOT, 0, shade(color, 0.9)), 'left'),
    only(block(x0, x1, 0, top, -SLOT - 0.1, -SLOT, shade(color, 0.85)), 'front'),
  );
  parts.stone.push(only(block(x0, x1, 0, 0.12, -SLOT, EDGE - 0.04, 0x8d8a82), 'front', 'up'));
}

// ── 窗外的東西 ───────────────────────────────────────────────────────────

const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 窗上的鐵皮雨披：斜的一片，前緣折下來。y 是貼著牆的那一邊。 */
export function hood({ parts }: Shop, [x0, x1]: Span, y: number, out: number, color: number): void {
  const [edge, lip] = [y - out * 0.35, 0.13];
  parts.trim.push(
    polygons(
      [
        [at(x0, edge, out), at(x1, edge, out), at(x1, y, 0), at(x0, y, 0)],
        [at(x0, edge - lip, out), at(x1, edge - lip, out), at(x1, edge, out), at(x0, edge, out)],
        [at(x0, y - 0.06, 0), at(x1, y - 0.06, 0), at(x1, edge - 0.06, out - 0.02), at(x0, edge - 0.06, out - 0.02)],
        [at(x0, edge - lip, out), at(x0, y, 0), at(x0, y - 0.3, 0)],
        [at(x1, y, 0), at(x1, edge - lip, out), at(x1, y - 0.3, 0)],
      ],
      [color, shade(color, 1.1), shade(color, 0.6), shade(color, 0.9), shade(color, 0.9)],
    ),
  );
}

/** 窗外的鐵格子。 */
export function grille({ parts, low }: Shop, [x0, x1, y0, y1]: Opening, color: number, out = 0.26): void {
  for (const y of [y0 + 0.12, y1 - 0.12]) {
    parts.trim.push(only(block(x0 - 0.08, x1 + 0.08, y - 0.05, y + 0.05, 0, out, color), 'front', 'up', 'down', 'left', 'right'));
  }
  const count = Math.max(2, Math.round((x1 - x0) / (low ? 1.5 : 0.36)));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.trim.push(only(block(x - 0.03, x + 0.03, y0, y1, out - 0.03, out + 0.03, color), 'front', 'left', 'right'));
  }
}

/** 樓上窗外的矮欄杆：兩道橫桿、幾根直的。 */
export function windowRail({ parts, low }: Shop, [x0, x1]: Span, y: number, high: number, color: number, out = 0.42): void {
  for (const level of [y, y + high]) {
    parts.trim.push(only(block(x0, x1, level - 0.045, level + 0.045, out - 0.045, out + 0.045, color), 'front', 'up', 'down'));
  }
  const count = Math.max(2, Math.round((x1 - x0) / (low ? 2.4 : 0.5)));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.trim.push(only(block(x - 0.03, x + 0.03, y, y + high, out - 0.03, out + 0.03, color), 'front', 'left', 'right'));
  }
  for (const x of [x0 + 0.03, x1 - 0.03]) {
    parts.trim.push(only(block(x - 0.045, x + 0.045, y + high - 0.09, y + high, 0, out, color), 'left', 'right', 'up'));
  }
}

/** 收雨戶的鐵皮箱：木造的老房子，窗的旁邊都有一個。 */
export function shutterCase({ parts, low }: Shop, [x0, x1, y0, y1]: Opening, color: number): void {
  parts.trim.push(only(block(x0, x1, y0, y1, 0, 0.34, color), 'front', 'left', 'right', 'up', 'down'));
  for (let x = x0 + 0.35; !low && x < x1 - 0.2; x += 0.42) {
    parts.trim.push(only(block(x - 0.05, x + 0.05, y0 + 0.12, y1 - 0.12, 0.34, 0.39, shade(color, 1.06)), 'front', 'left', 'right'));
  }
}

// ── 一樓 ─────────────────────────────────────────────────────────────────

/** 牆腳：比牆面凸出一點的一道，磚、石頭或水泥；包過門邊與窗台，比牆的那幾面多出一點點，不會貼在同一個平面上閃。 */
export function plinth({ parts }: Shop, [x0, x1]: Span, high: number, skin: Skin, color: number): void {
  parts[skin].push(only(block(x0 - 0.02, x1 + 0.02, 0, high + 0.02, -0.5, EDGE - 0.05, color), 'front', 'up', 'left', 'right'));
}

interface Shutter {
  readonly z?: number;
  /** 捲箱、導軌與底下那根橫桿的顏色。 */
  readonly steel?: number;
  readonly px?: number;
}

/** 鐵捲門：捲箱、兩側的導軌、一片一片的鋼片。y0 > 0 = 拉起來一半；凹痕、鏽與油漆寫的字都在 paint 裡。 */
export function shutter({ parts, faces, low }: Shop, [x0, x1, y0, y1]: Opening, paint: SignPainter, { z = 0, steel = 0x8d9291, px = 24 }: Shutter = {}): void {
  const [wide, tall] = [x1 - x0, y1 - y0];
  const shape = new PlaneGeometry(wide, tall, 1, low ? 1 : Math.round(tall / 0.28) * 3);
  const position = shape.getAttribute('position');
  for (let index = 0; !low && index < position.count; index += 1) {
    // 每一片鋼片中間鼓、上下凹。
    position.setZ(index, 0.05 * Math.sin(((tall / 2 - position.getY(index)) / 0.28) * Math.PI) ** 2);
  }
  shape.computeVertexNormals();
  faces.push({ size: [wide, tall], shape: shape.translate((x0 + x1) / 2, (y0 + y1) / 2, z), paint, glow: 0.4, px });
  parts.trim.push(
    slab(x0 - 0.12, x1 + 0.12, y1, y1 + 0.95, -0.2, 0.62, steel),
    slab(x0, x1, y0, y0 + 0.2, z - 0.05, z + 0.09, shade(steel, 0.8)),
    post(x0 - 0.12, x0 + 0.05, 0, y1, -0.15, z + 0.12, shade(steel, 0.92)),
    post(x1 - 0.05, x1 + 0.12, 0, y1, -0.15, z + 0.12, shade(steel, 0.92)),
  );
  parts.matte.push(rail(x0 - 0.1, x1 + 0.1, y1 - 0.03, y1, -0.2, 0.6, 0x24272a));
}

interface Doors {
  readonly leaves: number;
  readonly color: number;
  /** 下半塊板子多高；中間的橫桿多高（不給就沒有）。 */
  readonly kick: number;
  readonly mid?: number;
  /** 哪一扇推開了：疊到左邊那一扇後面。 */
  readonly open?: number;
  readonly z?: number;
  /** 板子的顏色。 */
  readonly board?: number;
}

/** 一排拉門，前後兩道軌。玻璃後面的東西各間自己擺。 */
export function slidingDoors({ parts, low }: Shop, [x0, x1, y1]: Point, { leaves, color, kick, mid, open, z = 0.07, board = color }: Doors): void {
  const wide = (x1 - x0) / leaves;
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const from = x0 + (leaf === open ? leaf - 0.88 : leaf) * wide;
    const [left, right, front] = [from - (leaf === 0 ? 0 : 0.05), from + wide + (leaf === leaves - 1 ? 0 : 0.05), z - (leaf % 2 === 0 ? 0 : 0.14)];
    const stile = (x: number): BufferGeometry => only(block(x, x + 0.17, 0.08, y1, front - 0.06, front + 0.06, color), 'front', ...(low ? [] : (['left', 'right'] as const)));
    parts.trim.push(
      stile(left), stile(right - 0.17), rail(left, right, y1 - 0.2, y1, front - 0.05, front + 0.05, color), rail(left, right, kick, kick + 0.16, front - 0.05, front + 0.05, color),
    );
    parts.enamel.push(only(block(left + 0.1, right - 0.1, 0.08, kick, front - 0.04, front + 0.03, board), 'front'));
    if (mid !== undefined) {
      parts.trim.push(rail(left, right, mid, mid + 0.12, front - 0.05, front + 0.05, color));
    }
    parts.glass.push(panel(left + 0.12, right - 0.12, kick + 0.1, y1 - 0.15, front, 0xffffff));
    if (!low) {
      const grip = leaf % 2 === 0 ? right - 0.12 : left + 0.05;
      parts.matte.push(only(block(grip, grip + 0.07, 3, 3.6, front + 0.05, front + 0.075, 0x2a2c2d), 'front', 'left', 'right'));
    }
  }
  parts.trim.push(slab(x0, x1, 0, 0.09, z - 0.26, z + 0.09, shade(color, 0.8)), slab(x0, x1, y1, y1 + 0.16, z - 0.26, z + 0.1, color));
}

interface Recess {
  readonly deep: number;
  readonly head: number;
  readonly skin: Skin;
  readonly color: number;
  /** 地坪多高：車貼著牆開得到的那一段，要高過 0.5 ft 才算看得到的牆腳。 */
  readonly floor?: number;
  readonly step?: number;
  /** 後面不封：拉門的玻璃後面就是店裡。 */
  readonly through?: boolean;
}

/** 凹進去的門口：高一階的地坪、三面牆、天花板，都退在門洞的邊（wall 的那一圈）後面一點。東西擺在裡面，不佔巷子。 */
export function recess({ parts, low }: Shop, [x0, x1]: Span, { deep, head, skin, color, floor = 0.56, step = 0x9b978c, through = false }: Recess): void {
  parts[skin].push(
    only(block(x0 - 0.1, x0 - 0.03, 0, head + 0.03, -deep, -0.1, color), 'right'),
    only(block(x1 + 0.03, x1 + 0.1, 0, head + 0.03, -deep, -0.1, shade(color, 0.95)), 'left'),
    ...(through ? [] : [only(block(x0 - 0.03, x1 + 0.03, 0, head + 0.03, -deep - 0.1, -deep, shade(color, 0.92)), 'front')]),
  );
  parts.stone.push(
    only(block(x0, x1, 0, floor, -deep, EDGE - 0.04, step), 'front', 'up'), only(block(x0 - 0.03, x1 + 0.03, head + 0.03, head + 0.1, -deep, -0.1, shade(color, 0.86)), 'down'),
  );
  if (!low) {
    parts.trim.push(slab(x0, x1, floor, floor + 0.03, EDGE - 0.3, EDGE - 0.03, 0x6c6a62));
  }
}

/** 公寓的鐵門：門框、門片、小窗、喇叭鎖、門弓器。在凹進去的牆上（z）。 */
export function steelDoor({ parts, low }: Shop, x: number, floor: number, z: number, color: number, wide = 2.7): void {
  const [left, right, top] = [x - wide / 2, x + wide / 2, floor + 6.5];
  parts.trim.push(slab(left - 0.14, right + 0.14, floor, top + 0.14, z, z + 0.09, shade(color, 0.78)), rail(left, right, floor + 0.05, top, z, z + 0.14, color));
  if (!low) {
    parts.metal.push(
      slab(right - 0.42, right - 0.22, floor + 3, floor + 3.2, z + 0.14, z + 0.32, 0xb7b9b4), slab(right - 0.95, right - 0.1, top - 0.32, top - 0.16, z + 0.14, z + 0.26, 0x8f9492),
    );
  }
}

/** 一格一格的信箱：不鏽鋼的門、投信口、轉盤鎖。(x, y) 是左下角。 */
export function mailboxes({ parts, low }: Shop, [x, y, z]: Point, columns: number, rows: number): void {
  const [wide, tall] = [1.02, 0.46];
  parts.metal.push(crate(x - 0.06, x + columns * wide + 0.06, y - 0.06, y + rows * tall + 0.06, z, z + 0.16, 0x7f8584));
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [left, base, door] = [x + column * wide, y + row * tall, shade(0xb9bebb, 0.92 + 0.05 * ((column + 2 * row) % 3))];
      if (low) {
        parts.metal.push(panel(left + 0.03, left + wide - 0.03, base + 0.03, base + tall - 0.03, z + 0.19, door));
      } else {
        parts.metal.push(rail(left + 0.03, left + wide - 0.03, base + 0.03, base + tall - 0.03, z + 0.16, z + 0.19, door));
        parts.matte.push(
          panel(left + 0.1, left + wide - 0.1, base + tall - 0.16, base + tall - 0.09, z + 0.21, 0x1b1d1e),
          panel(left + 0.12, left + 0.46, base + 0.08, base + 0.2, z + 0.21, 0xe5e2d6),
        );
      }
    }
  }
}

// ── 牆上的管線與電表 ─────────────────────────────────────────────────────

/** 貼著牆往上的管子：排水、瓦斯。不超過 EDGE。 */
export function wallPipe({ parts, low }: Shop, x: number, [y0, y1]: Span, color: number, radius = 0.1): void {
  parts.metal.push(tube(radius, radius, y1 - y0, x, y0, radius + 0.01, color, low ? 4 : 7));
  for (let y = y0 + 1.9; !low && y < y1; y += 4.6) {
    parts.metal.push(post(x - radius - 0.07, x + radius + 0.07, y, y + 0.1, 0, 2 * radius + 0.03, shade(color, 0.8)));
  }
}

/** 智慧電表與開關箱：y 要在 6 ft 以上才能凸出牆面。上頭接著從屋簷下來的線。 */
export function meter({ parts, low }: Shop, x: number, y: number, up: number): void {
  parts.metal.push(crate(x - 0.31, x + 0.31, y, y + 0.92, 0, 0.42, 0xc9c8bd));
  parts.metal.push(tube(0.06, 0.06, up - y - 0.9, x, y + 0.9, 0.08, 0x8f938f, low ? 3 : 5));
  if (!low) {
    parts.enamel.push(rail(x - 0.2, x + 0.2, y + 0.5, y + 0.78, 0.42, 0.45, 0x2b3134));
    parts.metal.push(tube(0.06, 0.06, y, x + 0.12, 0, 0.08, 0x8f938f, 5));
  }
}

/** 接戶線：牆上的角鋼、兩顆白色的礙子、幾圈垂下來的線，收進一根往下的電線管。 */
export function serviceEntry({ parts, low }: Shop, x: number, y: number, down: number): void {
  if (low) {
    return;
  }
  parts.metal.push(slab(x - 0.07, x + 0.07, y - 0.5, y + 0.5, 0, 0.5, 0x7b7f7d), tube(0.08, 0.08, y - down, x + 0.55, down, 0.1, 0x9a9c94, 6));
  for (const [index, dy] of [-0.3, 0.3].entries()) {
    parts.enamel.push(tube(0.09, 0.12, 0.24, x, y + dy - 0.1, 0.62, 0xe4e2d8, 6));
    parts.matte.push(pipe(
      [[x, y + dy, 0.62], [x + 0.2, y - 0.35 - 0.2 * index, 0.5], [x + 0.45, y - 0.5 - 0.15 * index, 0.25], [x + 0.55, y - 0.1, 0.12]], 0.03, 0x1d1e1f, 4, 'open',
    ));
  }
}

/** 圓的通風帽，底下一道油煙的痕跡。 */
export function vent({ parts, low }: Shop, x: number, y: number, seed: number, radius = 0.26): void {
  const sides = low ? 6 : 12;
  parts.metal.push(
    tube(radius, radius, 0.32, 0, 0, 0, 0xb4b7b2, sides).rotateX(Math.PI / 2).translate(x, y, 0), disc(radius, 0, 0, 0, 0xc0c3be, sides).rotateX(Math.PI / 2).translate(x, y, 0.32),
  );
  if (!low) {
    parts.matte.push(panel(x - radius * 0.8, x + radius * 0.8, y - radius * 0.86, y - radius * 0.62, 0.34, 0x2a2c2c));
    parts.stains.push(stain(x, radius * 2.2, y - radius * 0.8, 3, 3.4, 0, seed));
  }
}

/** 掛在牆上的室外機：兩支角架；冷媒管套著米色的飾管，再往上走 up 才進牆裡；排水的軟管垂下來一截，底下一道水痕。y 是架子多高。 */
export function wallUnit(shop: Shop, x: number, y: number, up = 3): void {
  const { parts, low } = shop;
  airUnit(shop, [x, y, 0], false);
  if (up > 0.6) {
    parts.matte.push(only(block(x + 0.96, x + 1.19, y + 2.3, y + 1.9 + up, 0, 0.2, 0xb9b4a4), 'front', 'left', 'right', 'up'));
  }
  if (!low) {
    for (const side of [-0.95, 0.95]) {
      parts.trim.push(
        only(block(x + side - 0.06, x + side + 0.06, y, y + 0.12, 0, 1.25, IRON), 'front', 'left', 'right', 'down'),
        only(bar([x + side, y - 0.9, 0.05], [x + side, y, 1], 0.09, IRON), 'left', 'right', 'up', 'down'),
      );
    }
    parts.matte.push(pipe([[x + 0.6, y + 0.3, 0.3], [x + 0.62, y - 0.3, 0.09], [x + 0.58, y - 0.95, 0.08]], 0.045, 0xb9b5a6, 5, 'open'));
    parts.stains.push(stain(x, 2.4, y, 4, 3.6, 0, Math.round(x * 17 + y * 5) + 300));
  }
}

/** 灰泥牆上的細裂紋：一折一折的暗線。 */
export function crack({ parts, low }: Shop, x: number, y: number, long: number, lean: number, seed: number): void {
  if (low) {
    return;
  }
  const rng = createRng(seed);
  let from: Point = [x, y, 0.025];
  for (let done = 0; done < long; ) {
    const step = 0.5 + 0.8 * rng();
    const to: Point = [from[0] + (lean + (rng() - 0.5) * 1.3) * step, from[1] - step, 0.025];
    const half = 0.006 + 0.008 * rng();
    parts.matte.push(polygons(
      [[at(from[0] - half, from[1], from[2]), at(to[0] - half, to[1], to[2]), at(to[0] + half, to[1], to[2]), at(from[0] + half, from[1], from[2])]], 0x7d7568,
    ));
    from = to;
    done += step;
  }
}

/** 牆頂、壓條底下整排往下流的雨痕。 */
export function weathered({ parts, low }: Shop, [x0, x1]: Span, y: number, reach: number, seed: number): void {
  const wide = x1 - x0;
  parts.stains.push(stain((x0 + x1) / 2, wide - 0.6, y, Math.ceil(wide / (low ? 3.4 : 1.5)), reach, 0, seed));
}

// ── 門口的小東西 ─────────────────────────────────────────────────────────

/** 招牌上方的投光燈：一支彎出來的細臂，燈頭往回照。 */
export function armLight({ parts, low }: Shop, x: number, y: number, z: number): void {
  parts.trim.push(only(bar([x, y, z], [x, y + 0.25, z + 0.85], 0.07, DARK), 'left', 'right', 'up', 'down'), slab(x - 0.3, x + 0.3, y + 0.12, y + 0.3, z + 0.72, z + 1, DARK));
  if (!low) {
    parts.inside.push(glowing(rail(x - 0.26, x + 0.26, y + 0.1, y + 0.12, z + 0.74, z + 0.97, 0xffffff), [0.62, 0.6, 0.55]));
  }
}

/** 疊起來的塑膠籃：啤酒、麵條、豆腐都用它送貨。(x, z) 是中心，寬 1.5、深 1.2。 */
export function plasticCrates({ parts, low }: Shop, [x, y, z]: Point, count: number, color: number): void {
  for (let index = 0; index < count; index += 1) {
    const [base, tone, dx] = [y + index * 0.98, shade(color, 0.92 + 0.07 * (index % 3)), 0.05 * ((index * 7) % 3) - 0.05];
    parts.enamel.push(crate(x - 0.75 + dx, x + 0.75 + dx, base, base + 0.94, z - 0.6, z + 0.6, tone));
    if (!low) {
      for (const [y0, y1] of [[0.14, 0.4], [0.52, 0.78]] as const) {
        parts.matte.push(
          panel(x - 0.6 + dx, x - 0.06 + dx, base + y0, base + y1, z + 0.62, shade(tone, 0.42)),
          panel(x + 0.06 + dx, x + 0.6 + dx, base + y0, base + y1, z + 0.62, shade(tone, 0.42)),
        );
      }
    }
  }
}

/** 傘架與幾把沒人拿走的透明傘。 */
export function umbrellaStand({ parts, low }: Shop, [x, y, z]: Point): void {
  const steel = 0x5d6264;
  parts.metal.push(
    crate(x - 0.6, x + 0.6, y, y + 0.12, z - 0.35, z + 0.35, steel),
    rail(x - 0.6, x + 0.6, y + 1.5, y + 1.56, z + 0.3, z + 0.35, steel),
    ...[x - 0.6, x + 0.55].map((left) => only(block(left, left + 0.05, y + 0.12, y + 1.5, z + 0.3, z + 0.35, steel), 'front', 'left', 'right')),
  );
  for (const [dx, tilt, color] of low ? [[0, 0.1, 0xcfd6d6]] as const : [[-0.35, 0.12, 0xcfd6d6], [0.02, -0.1, 0x27303c], [0.34, 0.16, 0xdfe4e2]] as const) {
    parts.enamel.push(tube(0.02, 0.09, 1.9, 0, 0, 0, color, 5).rotateZ(-tilt).translate(x + dx, y + 0.12, z));
    parts.trim.push(only(bar([x + dx + tilt * 1.9, y + 2, z], [x + dx + tilt * 2.6, y + 2.75, z], 0.06, 0x2b2c2e), 'left', 'right', 'up', 'down'));
  }
}

/** 貼在牆上、門上的小牌子與貼紙。 */
export function sticker({ faces }: Shop, size: SignFace['size'], shape: BufferGeometry, paint: SignPainter, px = 60): void {
  faces.push({ size, shape, paint, glow: 0.4, px });
}

/** 一樓的牆：扣掉門窗的洞。 */
export function groundWall({ parts }: Shop, skin: Skin, [x0, x1, y1]: Point, color: number, holes: readonly Opening[], reveal = 0.6): void {
  parts[skin].push(wall([x0, x1, 0, y1], 0, color, holes, reveal));
}
