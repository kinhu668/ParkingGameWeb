// 3-1 車道兩邊的東西：出口車道旁邊凹進去的一格（儲藏室的門、手推車、消防水帶、電箱）、入口車道旁邊通大廳的玻璃門、
// 西牆的電管、坡道上面給開出去的人看的 EXIT、對著柵欄的攝影機。車開得到的地方，6 ft 以下不能凸出牆面 0.05 ft 以上。
import { CircleGeometry, CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { bent, EAST, place, turned, WEST, type AlleyParts } from './alleyKit';
import { steelDoor } from './apartmentBasementWalls';
import { hazard, runs, smudge } from './cityGarageKit';
import { carton, extinguisher } from './garageThings';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, lerp, only, polygons, shade } from './partShapes';
import { AROUND, boxOf, CEILING, DOOR, FRONT, INSIDE, lightBox, NICHE, onWall, SIDE_DOOR, type Words } from './publicGarageKit';
import { cornerGuard } from './publicGarageWalls';
import { electricalBox, glassDoor, glazing, panel, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const CASE = 0x3a3f42;
const RED = 0xa62a20;
/** 大廳門窗的鋁框。 */
export const BRONZE = 0x3d4245;

// ── 凹進去的那一格 ───────────────────────────────────────────────────────

/** 儲藏室門上的壁燈照著凹進去的那一格：燈泡的位置，烘光（publicGarage.ts）也用它。 */
export const NICHE_LAMP = [NICHE.x0 + 0.2, 7.5, (NICHE.back + NICHE.front) / 2] as const;

/** 壁燈：灰色的底座、乳白的罩子、三道護欄。 */
function bulkhead(wall: AlleyParts, x: number, y: number, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const shade = new SphereGeometry(1, low ? 6 : 14, low ? 2 : 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.4, 0.2, 0.21).translate(x, y, 0.12);
  wall.trim.push(only(block(x - 0.48, x + 0.48, y - 0.27, y + 0.27, 0, 0.12, CASE), ...AROUND, 'up', 'down'));
  wall.inside.push(glowing(tinted(shade, 0), lampsLit ? [2.7, 2.3, 1.6] : [0.42, 0.4, 0.36]));
  for (const dx of low ? [] : [-0.2, 0, 0.2]) {
    wall.trim.push(pipe([[x + dx, y - 0.25, 0.1], [x + dx, y - 0.13, 0.33], [x + dx, y + 0.13, 0.33], [x + dx, y + 0.25, 0.1]], 0.017, CASE, 4, 'open'));
  }
}

/** 靠牆的手推車：彎成一圈的鐵管、橫檔、前面的鏟板、兩顆輪子。 */
function handTruck(wall: AlleyParts, x: number, low: boolean): void {
  const [red, sides] = [0xa8361f, low ? 3 : 7];
  const [foot, neck] = [[0.34, 1.14], [4, 0.36]] as const;
  const loop = [[-0.52, ...foot], [-0.52, ...neck], [-0.3, 4.56, 0.24], [0.3, 4.56, 0.24], [0.52, ...neck], [0.52, ...foot]] as const;
  wall.metal.push(
    pipe(bent(loop.map(([dx, y, z]) => [x + dx, y, z]), 0.3, low ? 1 : 4), 0.055, red, sides),
    ...(low ? [0.25, 0.75] : [0.14, 0.38, 0.62, 0.86]).map((t) => {
      const [y, z] = [lerp(foot[0], neck[0], t), lerp(foot[1], neck[1], t)];
      return pipe([[x - 0.52, y, z], [x + 0.52, y, z]], 0.04, red, sides, 'open');
    }),
    only(block(x - 0.62, x + 0.62, 0.1, 0.15, 1.08, 1.86, shade(red, 0.75)), ...AROUND, 'up'),
  );
  for (const side of [-1, 1]) {
    const wheel = (radius: number, wide: number, color: number): BufferGeometry => tinted(new CylinderGeometry(radius, radius, wide, low ? 7 : 14).rotateZ(Math.PI / 2).translate(x + side * 0.74, 0.42, 0.94), color);
    wall.matte.push(wheel(0.42, 0.2, 0x202326), ...(low ? [] : [wheel(0.22, 0.22, 0xa3a6a3)]));
  }
}

/** 消防水帶箱：紅鐵皮、玻璃門，裡面一捲水帶與黃銅的瞄子。 */
function hoseCabinet(wall: AlleyParts, x0: number, x1: number, low: boolean): void {
  const [y0, y1, deep, rim] = [2.9, 5.5, 0.6, 0.2];
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2 + 0.08];
  wall.trim.push(
    only(block(x0, x1, y0, y1, 0, deep, RED), 'left', 'right', 'up', 'down'),
    panel(x0, x1, y0, y1, 0.05, 0xc9c4b7),
    ...[[x0, x0 + rim, y0, y1], [x1 - rim, x1, y0, y1], [x0 + rim, x1 - rim, y0, y0 + rim], [x0 + rim, x1 - rim, y1 - rim, y1]].map(([a = 0, b = 0, c = 0, d = 0]) => (low ? panel(a, b, c, d, deep + 0.05, RED) : only(block(a, b, c, d, deep, deep + 0.05, RED), ...AROUND, 'up', 'down'))),
    only(block(x1 - 0.15, x1 - 0.07, y - 0.2, y + 0.2, deep + 0.05, deep + 0.12, 0xc3c6c4), ...AROUND, 'up'),
  );
  const hose = 0xb9ad8c;
  const around = (radius: number, count: number): (readonly [number, number, number])[] => Array.from({ length: count }, (_, index) => [x + radius * Math.cos((index / count) * 2 * Math.PI), y + radius * Math.sin((index / count) * 2 * Math.PI), 0.32]);
  if (low) {
    wall.matte.push(tinted(new CircleGeometry(0.82, 10).translate(x, y, 0.45), hose));
  } else {
    wall.matte.push(...[0.8, 0.64, 0.48, 0.32].map((radius, index) => pipe(around(radius, 14), 0.085, shade(hose, 0.86 + 0.07 * (index % 3)), 4, 'joined')));
    wall.matte.push(pipe([[x + 0.8, y, 0.36], [x + 0.72, y0 + 0.42, 0.42], [x + 0.36, y0 + 0.34, 0.44]], 0.07, hose, 5), pipe([[x + 0.36, y0 + 0.34, 0.44], [x - 0.24, y0 + 0.3, 0.44]], 0.06, 0xb48a35, 6));
  }
  wall.glass.push(panel(x0 + rim, x1 - rim, y0 + rim, y1 - rim, deep + 0.02, 0xffffff));
}

function niche(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x41);
  const { x0, x1, back, front, top } = NICHE;
  parts.stone.push(
    boxOf({ ...NICHE, back: front, front: front + 0.5 }, INSIDE, 'back'),
    boxOf({ ...NICHE, back: back - 0.5, front: back }, INSIDE, 'front'),
    boxOf({ ...NICHE, base: top, top: top + 0.5 }, INSIDE, 'down'),
  );
  // 跟車道的交界：地上一條黃黑的邊。
  parts.trim.push(hazard([-front, -back, 0.06 - x1, 0.42 - x1], 0.045, low ? 2 : 1).rotateX(-Math.PI / 2).rotateY(EAST));
  place(parts, EAST, x0, (back + front) / 2, (wall) => {
    const [door, high] = [3, 7];
    wall.stone.push(panel(-5, -door, 0, top, 0, INSIDE), panel(door, 5, 0, top, 0, INSIDE), panel(-door, door, high, top, 0, INSIDE));
    steelDoor(wall, { x0: -door, x1: door, high, color: 0x5d6d74, leaves: 2, vent: [0.95, 2.3] }, low);
    bulkhead(wall, 0, NICHE_LAMP[1], options);
    wall.stains.push(smudge([-4, 1.65, 0.03], [1, 0, 0], [0, 1.6, 0], 0.32, low ? 5 : 9), smudge([4, 1.15, 0.03], [1, 0, 0], [0, 1.1, 0], 0.32, low ? 5 : 9), runs([-4.8, 4.8], 7.98, low ? 1 : 4, 2.2, 0.03, 411));
  });
  // 南邊的牆（朝北，開出去的時候看得到）：兩個電箱、手推車與紙箱。
  place(parts, Math.PI, 0, front, (wall) => {
    electricalBox(wall, 15.9, 4.6, 0, top);
    if (!low) {
      electricalBox(wall, 14.5, 4.9, 0, top);
    }
    handTruck(wall, 14.5, low);
    carton(wall, [15.5, 16.8], 0, 1.15, [0.12, 1.3], 0xa98558, rng);
    carton(wall, [15.65, 16.7], 1.15, 0.9, [0.16, 1.16], 0x9c7a50, rng);
  });
  // 北邊的牆（朝南，開進來的時候看得到）：消防水帶、滅火器、垃圾桶。
  place(parts, 0, 0, back, (wall) => {
    hoseCabinet(wall, -16.35, -14.05, low);
    const sides = low ? 7 : 18;
    wall.trim.push(turned(low ? [[0.6, 0], [0.8, 2.52], [0.64, 1.7], [0.001, 1.7]] : [[0.6, 0], [0.76, 2.36], [0.82, 2.4], [0.82, 2.52], [0.7, 2.52], [0.64, 1.7], [0.001, 1.7]], -15.3, 0, 0.95, 0x4c5357, sides));
    if (!low) {
      extinguisher(wall, -13.5, 2.9, 0.22, options.detail);
      wall.matte.push(turned([[0.835, 2.2], [0.845, 2.55], [0.7, 2.56]], -15.3, 0, 0.95, 0x17191a, sides));
    }
  });
  // 兩個轉角包鋼板。
  onWall(parts, -1, FRONT, false, (wall) => {
    cornerGuard(wall, rng, FRONT - back, 1, 0, 3.1, low);
    cornerGuard(wall, rng, FRONT - front, -1, 0, 3.1, low);
  });
}

// ── 通大廳的玻璃門 ───────────────────────────────────────────────────────

function sideDoor(parts: AlleyParts, words: Words, options: BuildingOptions): void {
  const { back, front, top } = SIDE_DOOR;
  place(parts, WEST, DOOR, (back + front) / 2, (wall) => {
    const half = (front - back) / 2 - 0.08;
    const [door, kick, head, z] = [1.75, 0.75, 7.15, -0.2];
    // 兩側的玻璃底下是實心的踢板，跟門底的框一樣高：大廳的地比車道高 6 in，玻璃到底的話會看到地板底下。
    for (const [a, b] of [[-half, -door - 0.08], [door + 0.08, half]] as const) {
      glazing(wall, z, [a, b], [kick, head], BRONZE, 0.16, 0.4);
      wall.trim.push(only(block(a - 0.08, b + 0.08, 0, kick, z - 0.2, z + 0.15, BRONZE), 'front', 'left', 'right'));
    }
    glazing(wall, z, [-half, 0, half], [head, top - 0.08], BRONZE, 0.16, 0.4);
    glassDoor(wall, -door, door, head - 0.08, z - 0.05, BRONZE, door - 0.36);
    wall.metal.push(only(block(-door, door, 0, 0.045, -0.5, 0, 0xa7aaa8), 'up', 'front'));
    lightBox(wall, words.lift, { x: 0, y: 8.3, z: 0.32, wide: 5.9, high: 1.08, deep: 0.32, letter: 0.6 }, [0.012, 0.07, 0.2], [1.5, 1.55, 1.6], options, 0.42);
    // 往下的箭頭：門就在底下。
    const arrow = [[-0.1, 0.36], [0.1, 0.36], [0.1, 0], [0.32, 0], [0, -0.36], [-0.32, 0], [-0.1, 0]] as const;
    const at = ([x, y]: readonly [number, number]): Vector3 => new Vector3(x - 2.36, 8.84 + y, 0.36);
    const [a, b, c, d, e, f, g] = arrow.map(at) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
    wall.inside.push(glowing(polygons([[g, c, b, a], [f, e, d]], 0), options.lampsLit ? [1.5, 1.55, 1.6] : [0.45, 0.46, 0.48]));
  });
}

// ── 高處 ─────────────────────────────────────────────────────────────────

/** 車道的牆上高過 8 ft 的電管：從門口的捲門開關接到儲藏室的電箱。 */
function conduits(parts: AlleyParts, low: boolean): void {
  onWall(parts, -1, FRONT, false, (wall) => {
    const [from, to] = [3.2, FRONT - NICHE.front - 0.9];
    wall.rust.push(...[9.02, 9.24].map((y) => pipe([[from, y, 0.07], [to, y, 0.07]], 0.05, 0xa9adab, low ? 3 : 6, 'open')));
    wall.metal.push(...[from - 0.3, to + 0.3].map((x) => only(block(x - 0.32, x + 0.32, 8.8, 9.46, 0, 0.26, 0x8e938f), ...AROUND, 'up', 'down')));
    for (let x = from + 2.4; x < (low ? from : to); x += 4.4) {
      wall.rust.push(only(block(x - 0.05, x + 0.05, 8.92, 9.34, 0, 0.13, 0x8f9391), ...AROUND, 'up', 'down'));
    }
  });
}

/** 掛在天花板的攝影機：支架、機身、鏡頭；朝 +Z 往下看。 */
function camera(low: boolean): readonly BufferGeometry[] {
  const lens = (radius: number, z: number, color: number): BufferGeometry => tinted(new CircleGeometry(radius, low ? 6 : 14).translate(0, 0, z), color);
  return [only(block(-0.15, 0.15, -0.14, 0.14, -0.45, 0.45, 0xd9d9d3), ...AROUND, 'up', 'down'), only(block(-0.18, 0.18, 0.14, 0.17, -0.45, 0.62, 0xc4c4be), ...AROUND, 'up', 'down'), lens(0.11, 0.475, 0x101214)].map((piece) => piece.rotateX(0.32));
}

/** 剖面以上：給開出去的人看的 EXIT、兩台攝影機。 */
function overhead(roof: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  place(roof, Math.PI, -7, 14, (sign) => {
    lightBox(sign, words.exit, { x: 0, y: 12.4, z: 0.2, wide: 5.6, high: 1.34, deep: 0.42, letter: 0.84 }, [0.42, 0.016, 0.012], [1.9, 1.85, 1.75], options);
    for (const side of [-1, 1]) {
      sign.rust.push(pipe([[side * 2, 13.74, 0], [side * 2, CEILING, 0]], 0.035, 0x9ba09f, low ? 3 : 5, 'open'));
      // 兩邊各一個往下的箭頭。
      const at = (x: number, y: number): Vector3 => new Vector3(side * 2.1 + x, 13.07 + y, 0.25);
      sign.inside.push(glowing(polygons([[at(-0.36, 0.2), at(0, -0.34), at(0.36, 0.2)]], 0), options.lampsLit ? [1.9, 1.85, 1.75] : [0.5, 0.5, 0.48]));
    }
  });
  for (const [x, z, turn] of [[12.2, 47.4, -0.75], [-12.2, 62, 2.5]] as const) {
    roof.trim.push(...camera(low).map((piece) => piece.rotateY(turn).translate(x, 12.1, z)));
    roof.rust.push(pipe([[x, 12.2, z], [x, 12.6, z], [Math.sign(x) * DOOR, 12.6, z]], 0.04, 0xb9bcba, low ? 3 : 5, 'open'));
  }
}

export function garagePassage(below: AlleyParts, above: AlleyParts, words: Words, options: BuildingOptions): void {
  niche(below, options);
  sideDoor(below, words, options);
  conduits(below, options.detail === 'low');
  overhead(above, words, options);
}
