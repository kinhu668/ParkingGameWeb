// 5-5 溫泉旅館「綿雪楼」一樓窗裡的房間：玄關的大廳（下足箱、金屏風、插著松與紅果的大花瓶）、
// 玄關南邊看得到地爐與老鐘的大廳、北邊的帳場。單位是英尺，座標與 onsenInn.ts 相同；窗在 z = 0，房間往後（−Z）。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { dim } from './cinemaKit';
import { glowing, turned, type Rgb } from './interiorKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { chamber, crate, emptyRoom, furnish, level, pendant, sheet, slab, spread, type Room } from './nightSouthKit';
import { block, only, polygons, prism, rod, shade, type Point } from './partShapes';
import { clockDial, type ShowaShop } from './showaKit';
import type { Opening } from './storefrontKit';

const [SAND, DARK_WOOD, FLOOR] = [0xd0b08c, 0x4a3020, 0x9a6b3e] as const;
/** 紙燈的光。 */
const ANDON: Rgb = [2.3, 1.62, 0.84];

/** 後牆與天花板：一根一根的柱子、兩道橫木、竿緣。 */
function timbered({ solid, low }: Room, [x0, x1, y0, y1]: Opening, back: number, front: number): void {
  solid.push(
    ...spread(x0, x1, Math.max(2, Math.round((x1 - x0) / 4.2))).map((x) => sheet(Math.max(x0, x - 0.2), Math.min(x1, x + 0.2), y0, y1, back + 0.06, DARK_WOOD, 1, 3)),
    sheet(x0, x1, y1 - 1.9, y1 - 1.6, back + 0.08, DARK_WOOD, 5), sheet(x0, x1, y1 - 0.4, y1, back + 0.08, DARK_WOOD, 5),
    ...(low ? [] : spread(back, front, 6).slice(1, -1).map((z) => only(block(x0, x1, y1 - 0.24, y1, z - 0.12, z + 0.12, DARK_WOOD), 'front', 'down', 'back'))),
  );
}

/** 掛著的圓紙燈。 */
function paperLamp({ solid, lights, low, power }: Room, [x, y, z]: Point, radius: number, ceiling: number): void {
  lights.push(glowing(new SphereGeometry(radius, low ? 8 : 16, low ? 5 : 10).scale(1, 0.82, 1).translate(x, y, z), dim(ANDON, power)));
  solid.push(only(block(x - 0.03, x + 0.03, y + radius * 0.8, ceiling, z - 0.03, z + 0.03, 0x1a1310), 'front', 'left', 'right'));
}

/** 金屏風：雪山、松樹、飄著的雪。 */
const SCREEN: SignPainter = (pen, width, height) => {
  const rng = createRng(5110);
  const gold = pen.createLinearGradient(0, 0, 0, height);
  gold.addColorStop(0, '#d9ab4e');
  gold.addColorStop(1, '#b98a35');
  pen.fillStyle = gold;
  pen.fillRect(0, 0, width, height);
  // 金箔一張一張的接縫。
  for (let x = 0; x < width; x += height / 5) {
    fillBox(pen, 'rgba(110,70,16,0.22)', x, 0, 1.4, height);
  }
  for (let y = 0; y < height; y += height / 5) {
    fillBox(pen, 'rgba(110,70,16,0.18)', 0, y, width, 1.4);
  }
  pen.fillStyle = '#e9e4d8';
  pen.beginPath();
  pen.moveTo(0, height);
  for (const [x, y] of [[0, 0.66], [0.12, 0.5], [0.2, 0.56], [0.36, 0.26], [0.46, 0.42], [0.56, 0.36], [0.7, 0.58], [0.84, 0.5], [1, 0.64], [1, 1]] as const) {
    pen.lineTo(x * width, y * height);
  }
  pen.fill();
  pen.fillStyle = '#4f6f86';
  for (const [x, y] of [[0.36, 0.3], [0.2, 0.6], [0.56, 0.42], [0.84, 0.56]] as const) {
    pen.beginPath();
    pen.moveTo(x * width, y * height);
    pen.lineTo((x + 0.07) * width, (y + 0.3) * height);
    pen.lineTo((x + 0.02) * width, (y + 0.24) * height);
    pen.fill();
  }
  // 右邊一棵老松：彎的樹幹，一團一團的葉子上積著雪。
  pen.strokeStyle = '#3b2616';
  pen.lineWidth = height * 0.045;
  pen.lineCap = 'round';
  pen.beginPath();
  pen.moveTo(width * 0.93, height);
  pen.bezierCurveTo(width * 0.8, height * 0.72, width * 0.98, height * 0.5, width * 0.78, height * 0.26);
  pen.stroke();
  for (const [x, y] of [[0.78, 0.24], [0.9, 0.34], [0.7, 0.36], [0.96, 0.52], [0.8, 0.52], [0.12, 0.8], [0.05, 0.72]] as const) {
    for (const [color, up] of [['#2f5540', 0], ['#f3f1ea', -0.035]] as const) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.ellipse(x * width, (y + up) * height, height * 0.17, height * (up < 0 ? 0.03 : 0.065), 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.fillStyle = 'rgba(255,255,255,0.85)';
  for (let flake = 0; flake < 60; flake += 1) {
    pen.beginPath();
    pen.arc(rng() * width, rng() * height * 0.8, height * (0.004 + 0.006 * rng()), 0, Math.PI * 2);
    pen.fill();
  }
};

/** 大花瓶：松枝與一串一串的紅果。 */
function vase({ solid, low, sides }: Room, [x, y, z]: Point): void {
  solid.push(
    slab(x - 1.1, x + 1.1, y, y + 0.9, z - 0.9, z + 0.9, 0x3a2116),
    turned([[0.42, 0.9], [0.86, 1.5], [0.9, 2], [0.62, 2.6], [0.4, 2.86], [0.52, 3.05]].map(([radius = 0, up = 0]) => [radius, y + up] as const), x, z, 0x2f4f6e, sides + 5),
  );
  const rng = createRng(5111);
  const stems: readonly Point[] = [[-1.5, 2.1, 0.2], [-0.8, 3.1, 0.1], [0.3, 3.4, -0.2], [1.3, 2.4, 0.3], [1.7, 1.3, 0.2], [-1.9, 1.1, 0.4]];
  for (const [index, [dx, dy, dz]] of stems.entries()) {
    const tip: Point = [x + dx, y + 3 + dy, z + dz];
    solid.push(rod([x, y + 2.9, z], tip, 0.06, 0.03, 0x4a3322, 4));
    if (index % 3 === 1) {
      // 南天：一串紅果。
      solid.push(...Array.from({ length: low ? 4 : 14 }, () => tinted(new SphereGeometry(low ? 0.16 : 0.09, 5, 4)
        .translate(tip[0] + 0.5 * (rng() - 0.5), tip[1] + 0.8 * (rng() - 0.6), tip[2] + 0.5 * (rng() - 0.5)), 0xc4301f)));
    } else {
      // 松葉：一簇一簇往上張開。
      for (const t of low ? [1] : [0.55, 0.8, 1]) {
        const [cx, cy, cz] = [x + dx * t, y + 2.9 + (dy + 0.1) * t, z + dz * t];
        solid.push(polygons(Array.from({ length: low ? 5 : 9 }, (_, leaf) => {
          const [angle, reach] = [(leaf / (low ? 5 : 9)) * Math.PI * 2 + t, 0.62 + 0.2 * rng()];
          const end = new Vector3(cx + Math.cos(angle) * reach, cy + 0.5 * reach, cz + Math.sin(angle) * reach * 0.6);
          return [new Vector3(cx - 0.05, cy, cz), new Vector3(cx + 0.05, cy, cz), end.clone().add(new Vector3(0.05, 0.05, 0)), end];
        }), 0x3f6b3e));
      }
    }
  }
}

/** 玄關：洗石子的土間、往上一階的木地板、左邊的下足箱、正面的金屏風。 */
export function entrance(shop: ShowaShop, [x0, x1, y0, y1]: Opening, front: number): void {
  const room = emptyRoom(shop.options, 5101);
  const { solid, low } = room;
  const [back, ledge, floor] = [front - 14, front - 5.6, y0 + 1.05] as const;
  chamber(room, [x0, x1, y0, y1], [back, front], 0x8f877a, SAND, 0x7a5636);
  timbered(room, [x0, x1, y0, y1], back, front);
  solid.push(
    level(x0, x1, back, ledge, floor, FLOOR, low ? 3 : 7, low ? 2 : 4),
    ...spread(x0, x1, low ? 3 : 6).slice(1).map((right, index) => sheet(x0 + ((x1 - x0) * index) / (low ? 3 : 6), right, y0, floor, ledge, shade(DARK_WOOD, 1.2))),
    crate(-3.2, 3.2, y0, y0 + 0.5, ledge, ledge + 1.3, 0xb08a5c),
    // 紅的地毯鋪到屏風前面。
    level(-2.1, 2.1, back + 2.6, ledge + 0.02, floor + 0.03, 0x8f2a22, 2, low ? 1 : 4), sheet(-2.1, 2.1, floor - 0.32, floor + 0.03, ledge + 0.03, 0x8f2a22),
  );
  // 下足箱：一格一格，幾雙木屐與靴子。
  const [left, shelfTop] = [x0 + 0.05, y0 + 3.6];
  solid.push(only(block(left, left + 1.2, y0, shelfTop, ledge + 0.2, front - 0.9, 0x8a5c34), 'right', 'up', 'front', 'back'));
  const cells = spread(ledge + 0.35, front - 1.05, low ? 3 : 5);
  for (const [column, z0] of cells.slice(0, -1).entries()) {
    const z1 = cells[column + 1] ?? z0;
    for (const row of low ? [0, 1] : [0, 1, 2]) {
      const tall = (shelfTop - y0 - 0.3) / (low ? 2 : 3);
      const y = y0 + 0.2 + row * tall;
      const at = (u: number, v: number): Vector3 => new Vector3(left + 1.22, v, u);
      solid.push(polygons([[at(z1 - 0.06, y), at(z0 + 0.06, y), at(z0 + 0.06, y + tall - 0.14), at(z1 - 0.06, y + tall - 0.14)]], 0x2a190f));
      if ((column + row) % 3 !== 1) {
        solid.push(only(block(left + 1, left + 1.32, y, y + 0.24, z0 + 0.2, z1 - 0.2, [0x6a4630, 0xb9a88a, 0x2c2c34][(column + row) % 3] ?? 0), 'right', 'up', 'front'));
      }
    }
  }
  vase(room, [x1 - 2.1, floor, ledge - 1.6]);
  // 屏風：四折，一折往前一折往後。
  const [wide, tall, far] = [1.95, 4.5, back + 1.3];
  for (let fold = 0; fold < 4; fold += 1) {
    const deg = fold % 2 === 0 ? 14 : -14;
    const size = [wide, tall] as const;
    const shape = flat(size, [-3.9 + wide * (fold + 0.5) * 0.98 + 0.1, floor + tall / 2 + 0.12, far], 180 + deg);
    const uv = shape.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      uv.setX(index, (fold + uv.getX(index)) / 4);
    }
    shop.faces.push({ size: [wide * 4, tall], shape, paint: SCREEN, glow: 0.8, px: 40 });
  }
  paperLamp(room, [0, y1 - 1.7, front - 3.4], 0.78, y1);
  paperLamp(room, [-5.2, y1 - 1.5, back + 4], 0.55, y1);
  furnish(shop.parts, room, [
    { at: [0, y1 - 1.9, front - 3.4], light: [1.45, 1.02, 0.56], reach: 6.5 }, { at: [-5.2, y1 - 1.8, back + 4], light: [1, 0.68, 0.36], reach: 6 },
    { at: [4.5, y1 - 1.4, back + 4], light: [0.9, 0.62, 0.32], reach: 6 },
  ]);
}

/** 坐墊：四角尖、中間鼓。 */
const cushion = (x: number, y: number, z: number, color: number): BufferGeometry[] => [
  prism([[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], y, y + 0.16, color),
  prism([[x - 0.8, z - 0.8], [x + 0.8, z - 0.8], [x + 0.8, z + 0.8], [x - 0.8, z + 0.8]], y + 0.16, y + 0.3, shade(color, 1.14)),
];

/** 大廳：正中間的地爐與自在鉤吊著的鐵壺、四塊坐墊、牆上的老鐘、抽屜櫃。 */
export function lobby(shop: ShowaShop, [x0, x1, y0, y1]: Opening, front: number): void {
  const room = emptyRoom(shop.options, 5102);
  const { solid, lights, low, power, sides } = room;
  const [back, cx, cz] = [front - 12, x0 + 6.6, front - 5.4] as const;
  chamber(room, [x0, x1, y0, y1], [back, front], FLOOR, SAND, 0x7a5636);
  timbered(room, [x0, x1, y0, y1], back, front);
  const half = 1.7;
  solid.push(
    ...[
      [cx - half - 0.4, cx + half + 0.4, cz + half, cz + half + 0.4], [cx - half - 0.4, cx + half + 0.4, cz - half - 0.4, cz - half],
      [cx - half - 0.4, cx - half, cz - half, cz + half], [cx + half, cx + half + 0.4, cz - half, cz + half],
    ]
      .map(([a = 0, b = 0, c = 0, d = 0]) => crate(a, b, y0, y0 + 0.3, c, d, 0x3a2418)),
    level(cx - half, cx + half, cz - half, cz + half, y0 + 0.14, 0xa39c90, 2, 2),
    // 自在鉤：竹筒、魚形的橫木、鉤子。
    rod([cx, y0 + 4.1, cz], [cx, y1, cz], 0.1, 0.1, 0x5a3a22, 5), rod([cx, y0 + 2.6, cz], [cx, y0 + 4.2, cz], 0.035, 0.035, 0x241812, 4),
    only(block(cx - 0.75, cx + 0.75, y0 + 4, y0 + 4.36, cz - 0.08, cz + 0.08, 0x6b4526), 'front', 'up', 'down', 'left', 'right'),
    turned([[0.3, 1.15], [0.62, 1.4], [0.68, 1.8], [0.42, 2.2], [0.2, 2.3], [0.08, 2.5]].map(([radius = 0, up = 0]) => [radius, y0 + up] as const), cx, cz, 0x2b2725, sides + 3),
    ...cushion(cx - 3.2, y0, cz, 0x7c2b2a), ...cushion(cx + 3.2, y0, cz, 0x2f4a72), ...cushion(cx, y0, cz - 3.1, 0x7c2b2a), ...cushion(cx + 0.2, y0, cz + 3.2, 0x2f4a72),
    // 階梯櫃與上面的花瓶、陶壺。
    ...[[x1 - 6.6, x1 - 4.7, 2.2], [x1 - 4.7, x1 - 2.8, 3.4], [x1 - 2.8, x1 - 0.6, 4.7]].flatMap(([a = 0, b = 0, tall = 0]) => [
      crate(a, b, y0, y0 + tall, back + 0.1, back + 1.6, 0x6a3f22),
      ...(low ? [] : spread(y0 + 0.1, y0 + tall - 0.05, Math.round(tall / 0.8)).slice(0, -1).flatMap((y) => [
        sheet(a + 0.1, b - 0.1, y + 0.06, y + 0.66, back + 1.63, 0x7d4c2a), sheet((a + b) / 2 - 0.18, (a + b) / 2 + 0.18, y + 0.3, y + 0.4, back + 1.66, 0x17110d),
      ])),
    ]),
    turned([[0.24, 0], [0.4, 0.35], [0.3, 0.8], [0.14, 1], [0.2, 1.15]].map(([radius = 0, up = 0]) => [radius, y0 + 3.4 + up] as const), x1 - 3.8, back + 0.9, 0x5d7a68, sides + 2),
  );
  // 老鐘：八角的錶框、下面看得到鐘擺的小門。
  const [kx, ky, kz] = [x0 + 3.6, y0 + 5.4, back + 0.1];
  solid.push(
    slab(kx - 0.5, kx + 0.5, ky - 2.2, ky, kz, kz + 0.4, 0x4a2918), sheet(kx - 0.34, kx + 0.34, ky - 2, ky - 0.9, kz + 0.42, 0x1a1210),
    sheet(kx - 0.03, kx + 0.03, ky - 1.5, ky - 0.8, kz + 0.44, 0xc8a24a),
    tinted(new SphereGeometry(0.17, 8, 5).scale(1, 1, 0.3).translate(kx, ky - 1.56, kz + 0.46), 0xd9b358),
    ...clockDial(low, [kx, ky, kz + 0.42], 0.86, 0x4a2918),
  );
  // 炭火。
  lights.push(glowing(level(cx - 0.5, cx + 0.5, cz - 0.5, cz + 0.5, y0 + 0.2, 0, 1, 1), dim([2.4, 0.62, 0.12], power)));
  paperLamp(room, [cx - 4.2, y1 - 1.6, front - 3], 0.62, y1);
  paperLamp(room, [cx + 5.4, y1 - 1.6, front - 4], 0.62, y1);
  furnish(shop.parts, room, [
    { at: [cx - 4.2, y1 - 2, front - 3], light: [1.3, 0.9, 0.48], reach: 6 }, { at: [cx + 5.4, y1 - 2, front - 4], light: [1.3, 0.9, 0.48], reach: 6.5 },
    { at: [cx, y0 + 0.8, cz], light: [0.5, 0.16, 0.04], reach: 2.4 },
  ]);
}

/** 帳場的牆上：一排一排掛著房間鑰匙的木牌、月曆。 */
const KEYS: SignPainter = (pen, width, height) => {
  const rng = createRng(5112);
  fillBox(pen, '#5c3a20', 0, 0, width, height);
  const [columns, rows] = [9, 3];
  for (let cell = 0; cell < columns * rows; cell += 1) {
    const [x, y] = [((cell % columns) + 0.2) * (width / columns), (Math.floor(cell / columns) + 0.12) * (height / rows)];
    fillBox(pen, 'rgba(0,0,0,0.35)', x + 2, y + 2, (width / columns) * 0.6, (height / rows) * 0.72);
    if (rng() > 0.25) {
      fillBox(pen, ['#d9b981', '#cfa968', '#e2c794'][cell % 3] ?? '#d9b981', x, y, (width / columns) * 0.6, (height / rows) * 0.72);
      fillBox(pen, '#2a1a10', x + (width / columns) * 0.24, y + (height / rows) * 0.2, (width / columns) * 0.12, (height / rows) * 0.4);
    }
  }
};

/** 帳場：窗邊的矮桌與檯燈、黑色的電話、後牆的鑰匙牌與帳冊。 */
export function office(shop: ShowaShop, [x0, x1, y0, y1]: Opening, front: number): void {
  const room = emptyRoom(shop.options, 5103);
  const { solid, low, rng } = room;
  const [back, middle] = [front - 8, (x0 + x1) / 2] as const;
  chamber(room, [x0, x1, y0, y1], [back, front], FLOOR, 0xd8be9c, 0x8a6a44);
  timbered(room, [x0, x1, y0, y1], back, front);
  const size = [4.6, 2.4] as const;
  shop.faces.push({ size, shape: flat(size, [middle - 2, y0 + 5.2, back + 0.14]), paint: KEYS, glow: 0.8, px: 40 });
  const desk = y0 + 2.5;
  solid.push(
    crate(x0 + 0.6, x1 - 1.2, desk - 0.2, desk, front - 3.4, front - 1.1, 0x5a3520),
    ...[x0 + 0.8, x1 - 2].map((leg) => crate(leg, leg + 0.6, y0, desk - 0.2, front - 3.2, front - 1.3, 0x4a2b19)),
    // 攤開的帳冊、硯台盒、黑電話。
    only(block(middle - 1.3, middle + 0.3, desk, desk + 0.1, front - 2.8, front - 1.7, 0xe8dfc6), 'up', 'front'),
    crate(middle + 0.8, middle + 1.5, desk, desk + 0.22, front - 2.5, front - 1.8, 0x1f1a18),
    crate(x1 - 3.6, x1 - 2.7, desk, desk + 0.42, front - 2.6, front - 1.8, 0x191716), crate(x1 - 3.8, x1 - 2.5, desk + 0.5, desk + 0.66, front - 2.3, front - 2.05, 0x191716),
    // 後牆的架子：一疊一疊的帳冊。
    crate(x1 - 4.4, x1 - 0.5, y0 + 4.4, y0 + 4.55, back + 0.1, back + 1, 0x5a3520),
    ...Array.from({ length: low ? 5 : 12 }, (_, index) => {
      const x = x1 - 4.2 + index * (low ? 0.72 : 0.3);
      return crate(x, x + (low ? 0.6 : 0.24), y0 + 4.55, y0 + 5.3 + 0.4 * rng(), back + 0.2, back + 0.8, [0x7a3428, 0x35506b, 0xd8c59a, 0x4f6b46][index % 4] ?? 0);
    }),
  );
  pendant(room, middle + 0.6, y1 - 1.9, front - 3, 0.7, y1, 0xe6ddc8, [3, 2.2, 1.2]);
  furnish(shop.parts, room, [{ at: [middle + 0.6, y1 - 2.4, front - 3], light: [1.7, 1.22, 0.68], reach: 6 }]);
}
