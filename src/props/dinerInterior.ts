// 餐館（diner.ts）玻璃後面的店內：靠窗一排紅色卡座、吧台與圓凳、不鏽鋼的後牆與送餐口、點唱機、幾個客人。
// 店裡靠吊燈照亮：每個頂點依離燈的遠近與角度算明暗（lit），燈下亮、角落暗，烘在頂點顏色裡。
// 座標與 diner.ts 相同；只從玻璃外面看，所以背面不畫。
import { CircleGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { face, glowing, GOODS_SEED, item, plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, type Point } from './partShapes';
import { panel } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const CHROME = 0xc9cdce;
const VINYL = 0xb01e1c;
const CREAM = 0xdcc191;
const MINT = 0x6fa595;
const TILE = 0x4f8f88;
const DARK = 0x1c1917;

/** 後牆、右邊往前的那一段牆、天花板。 */
const BACK = -19;
const RIGHT_WALL = -13.6;
const CEILING = 9.7;
/** 背靠背的椅子站的位置，桌子在兩排椅子的正中間：靠窗的一排站在窗框的正後面，左後方靠牆還有一排。 */
const WINDOW_ROW = { near: -2.95, far: -7.1 } as const;
const BACK_ROW = { near: -14.7, far: -18.4 } as const;
const SEATS = [
  { row: WINDOW_ROW, at: [-29.1, -24.45, -19.55, -14.9] },
  { row: WINDOW_ROW, at: [-3.1, 1.75, 7.38, 13, 18.63, 24.1] },
  { row: BACK_ROW, at: [-31.5, -26.6, -21.7, -16.8] },
] as const;
const TABLES = SEATS.flatMap(({ row, at }) => at.slice(0, -1).map((x, index) => ({ x: (x + (at[index + 1] ?? x)) / 2, row })));
/** 吧台與後牆上的送餐口。 */
const COUNTER = { x0: -1.5, x1: 23, front: -12, back: -14.2 } as const;
const PASS = { x0: 6, x1: 15, y0: 3.95, y1: 6.2 } as const;
/** 第一張圓凳離吧台左端多遠、之後每一張隔多遠。 */
const [FIRST_STOOL, STOOL_STEP] = [1.4, 2.2];

/** 吊燈：桌上、吧台上與點唱機前面。 */
const PENDANTS: readonly Point[] = [
  ...TABLES.map(({ x, row }): Point => [x, 6.3, (row.near + row.far) / 2]),
  ...[1.5, 6.4, 11.3, 16.2, 21].map((x): Point => [x, 7, -12.6]),
  [30.6, 6.7, -8.4],
];
/** 會照亮四周的燈：吊燈，加上菜單板下面照著後檯的燈。 */
const LAMPS: readonly Point[] = [...PENDANTS, ...[-8, -3, 2, 18, 22].map((x): Point => [x, 6.6, -17])];

/** solid 由吊燈照亮，lights 自己發光。 */
interface Room {
  readonly solid: BufferGeometry[];
  readonly lights: BufferGeometry[];
  readonly detail: VehicleDetail;
  /** 發光的東西開燈時是 1，白天暗一些。 */
  readonly power: number;
  /** 霓虹管的亮度：低細節的畫質沒有泛光，太亮只會變成白的。 */
  readonly tube: number;
  /** 圓的東西切成幾邊。 */
  readonly round: number;
  readonly rng: Rng;
}

/** 燈光：一點底光，加上每盞燈依距離與角度給的光；燈罩往下照，比燈高的地方只分到一點。 */
function lit(parts: readonly BufferGeometry[], power: number): BufferGeometry[] {
  for (const part of parts) {
    const positions = part.getAttribute('position');
    const normals = part.getAttribute('normal');
    const colors = part.getAttribute('color');
    for (let index = 0; index < positions.count; index += 1) {
      const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
      const [nx, ny, nz] = [normals.getX(index), normals.getY(index), normals.getZ(index)];
      let light = 0.13 + 0.05 * ny + 0.09 * Math.min(1, y / 6);
      for (const [lampX, lampY, lampZ] of LAMPS) {
        const [dx, dy, dz] = [lampX - x, lampY - y, lampZ - z];
        const distance = Math.hypot(dx, dy, dz) + 0.01;
        const facing = Math.max(0.1, (nx * dx + ny * dy + nz * dz) / distance);
        light += (facing * (dy > -0.2 ? 1.5 : 0.3)) / (1 + (distance * distance) / 8);
      }
      const scale = light * power;
      colors.setXYZ(index, colors.getX(index) * scale, colors.getY(index) * scale * 0.72, colors.getZ(index) * scale * 0.42);
    }
  }
  return [...parts];
}

function glow({ lights, power }: Room, geometry: BufferGeometry, [red, green, blue]: Rgb): void {
  lights.push(glowing(geometry, [red * power, green * power, blue * power]));
}

/** 直立的一片牆，分成幾格：燈光的漸層才畫得出來。 */
function sheet(x0: number, x1: number, y0: number, y1: number, z: number, color: number, columns = 1, rows = 1): BufferGeometry {
  return plain(tinted(new PlaneGeometry(x1 - x0, y1 - y0, columns, rows).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color));
}

function dot(x: number, y: number, z: number, radius: number, color: number, segments: number): BufferGeometry {
  return plain(tinted(new CircleGeometry(radius, segments).translate(x, y, z), color));
}

/** 車出來的圓東西：[半徑, 高度] 由下往上。 */
function turned(profile: readonly (readonly [number, number])[], x: number, z: number, color: number, segments: number): BufferGeometry {
  return plain(tinted(new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), segments).translate(x, 0, z), color));
}

/** 鍍鉻的圓桶：左右各一道亮的反光，正中間映到外面暗的停車場。 */
function gleam(geometry: BufferGeometry): BufferGeometry {
  const normals = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    const across = normals.getX(index);
    const tone = 0.3 + (across < 0 ? 1.3 : 0.8) * Math.sin(across * 2.66) ** 2;
    colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone);
  }
  return geometry;
}

/** 不鏽鋼的放射紋牆板：從底邊的中間往外，一片亮一片暗。 */
function sunburst({ solid }: Room, x0: number, x1: number, y0: number, y1: number, z: number): void {
  const heights = [0, 0.5, 1].map((t) => y0 + (y1 - y0) * t);
  const rim = [
    ...heights.map((y) => new Vector3(x0, y, z)),
    ...Array.from({ length: 15 }, (_, index) => new Vector3(x0 + ((x1 - x0) * (index + 1)) / 16, y1, z)),
    ...heights.reverse().map((y) => new Vector3(x1, y, z)),
  ];
  const rays = rim.slice(0, -1).map((from, index) => [new Vector3((x0 + x1) / 2, y0, z), rim[index + 1] ?? from, from]);
  solid.push(plain(polygons(rays, rays.map((_, index) => shade(CHROME, index % 2 === 0 ? 0.95 : 0.6)))));
}

/** 卡座：兩張背靠背的紅色塑膠皮椅，椅背一條一條鼓起來，頂上一圈白邊。 */
function booth({ solid, detail }: Room, x: number, near: number, far: number): void {
  const segments = detail === 'low' ? 3 : 8;
  solid.push(
    face(x - 1.4, x + 1.4, 0, 0.75, near - 0.15, 0x3b1a18),
    item(x - 1.65, x + 1.65, 0.75, 1.5, far, near, VINYL),
    item(x - 0.3, x + 0.3, 1.5, 3.75, far, near, VINYL),
    plain(tinted(new CylinderGeometry(0.36, 0.36, near - far, segments, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(x, 3.75, (near + far) / 2), shade(VINYL, 1.12))),
    dot(x, 3.75, near + 0.02, 0.36, VINYL, segments * 2),
    face(x - 0.34, x + 0.34, 3.56, 3.66, near + 0.04, CREAM),
  );
  const width = (near - far) / 7;
  for (let rib = 0; detail === 'high' && rib < 14; rib += 1) {
    const side = rib < 7 ? -1 : 1;
    const half = new CylinderGeometry(width / 2, width / 2, 2.2, 4, 1, true, side < 0 ? Math.PI : 0, Math.PI);
    solid.push(plain(tinted(half.scale(0.45, 1, 1).translate(x + side * 0.3, 2.62, far + ((rib % 7) + 0.5) * width), VINYL)));
  }
}

/** 桌子：鑲鋼邊的桌面，靠走道那一頭擺著餐巾盒、番茄醬、芥末與糖罐，有的桌上有盤子和咖啡。 */
function table({ solid, detail, rng }: Room, x: number, near: number, far: number): void {
  const color = 0xe6e0d2;
  solid.push(
    item(x - 1.15, x + 1.15, 2.44, 2.54, far, near, color),
    face(x - 1.15, x + 1.15, 2.4, 2.56, near + 0.02, CHROME),
    face(x - 0.12, x + 0.12, 0, 2.4, (near + far) / 2, 0x54585a),
    face(x - 0.17, x + 0.17, 2.54, 3.1, near - 0.35, CHROME),
  );
  if (detail === 'low') {
    return;
  }
  solid.push(
    turned([[0.09, 2.54], [0.1, 2.95], [0.03, 3.15], [0.03, 3.25]], x - 0.38, near - 0.55, 0xb3211b, 7),
    turned([[0.08, 2.54], [0.09, 2.9], [0.03, 3.08], [0.03, 3.16]], x + 0.36, near - 0.5, 0xdba628, 7),
    turned([[0.12, 2.54], [0.12, 2.9], [0.05, 3.05]], x + 0.62, near - 0.62, color, 7),
  );
  if (rng() < 0.75) {
    solid.push(
      turned([[0.32, 2.55], [0.4, 2.6], [0, 2.59]], x - 0.6, near - 1.7, color, 10),
      turned([[0.13, 2.54], [0.15, 2.84], [0, 2.84]], x + 0.55, near - 1.5, color, 7),
      turned([[0.24, 2.6], [0.2, 2.72], [0, 2.76]], x - 0.6, near - 1.7, 0xb0702e, 7),
    );
  }
}

/** 吊燈：吊桿、琺瑯燈罩，底下露出半顆乳白的燈泡。 */
function pendant(room: Room, [x, y, z]: Point, color: number): void {
  const { solid, detail, round } = room;
  const shape = detail === 'low' ? ([[0.7, y], [0.4, y + 0.42], [0.08, y + 0.7]] as const) : ([[0.7, y], [0.62, y + 0.14], [0.36, y + 0.42], [0.12, y + 0.62], [0.08, y + 0.8]] as const);
  solid.push(face(x - 0.03, x + 0.03, y + 0.7, CEILING, z, DARK), turned(shape, x, z, color, round));
  glow(room, new SphereGeometry(0.31, round, detail === 'low' ? 2 : 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(x, y + 0.08, z), [11, 7.2, 3.2]);
}

/** 背光的人：腰、胸、斜的肩、頸車成一整個，再加頭、頭髮與手臂，前臂擱在桌上。遠看是一個自然的剪影，所以顏色都很深。 */
function person({ solid, detail }: Room, x: number, z: number, seat: number, turn: number, shirt: number, hair: number): void {
  const low = detail === 'low';
  const place = (geometry: BufferGeometry, color: number): void => {
    solid.push(plain(tinted(geometry.rotateX(0.1).translate(0, seat, 0).rotateY(turn).translate(x, 0, z), color)));
  };
  const ball = (rx: number, ry: number, rz: number, dx: number, y: number, dz: number, color: number, tilt = 0): void => {
    place(new SphereGeometry(1, low ? 5 : 9, low ? 3 : 6).scale(rx, ry, rz).rotateX(tilt).translate(dx, y, dz), color);
  };
  const outline = low
    ? ([[0.5, 0], [0.7, 1.6], [0.18, 2], [0.17, 2.25]] as const)
    : ([[0.54, 0], [0.5, 0.6], [0.6, 1.2], [0.7, 1.62], [0.61, 1.82], [0.36, 1.97], [0.19, 2.08], [0.17, 2.3]] as const);
  place(new LatheGeometry(outline.map(([radius, y]) => new Vector2(radius, y)), low ? 5 : 10).scale(1, 1, 0.55), shirt);
  ball(0.26, 0.36, 0.31, 0, 2.44, 0.07, 0x7d5238);
  ball(0.3, 0.33, 0.33, 0, 2.54, -0.03, hair);
  for (const side of low ? [] : [-1, 1]) {
    ball(0.17, 0.5, 0.2, side * 0.64, 1.36, 0.1, shirt, -0.3);
    ball(0.1, 0.1, 0.44, side * 0.48, 1.08, 0.52, 0x7d5238, -0.05);
  }
}

/** 點唱機的一圈燈管：從右下往上繞過拱頂到左下；斷面中間亮、兩邊暗，顏色從底下的 low 往上變成 high。 */
function archTube({ lights, tube: strength }: Room, x: number, shoulder: number, z: number, radius: number, half: number, low: Rgb, high: Rgb, steps: number): void {
  const tube = glowing(new PlaneGeometry(1, 1, 2, steps + 2), low);
  const [positions, colors] = [tube.getAttribute('position'), tube.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const [column, row] = [index % 3, Math.floor(index / 3)];
    const angle = (Math.PI * Math.min(Math.max(row - 1, 0), steps)) / steps;
    const reach = radius + (column - 1) * half;
    const y = row === 0 || row === steps + 2 ? 0.75 : shoulder + reach * Math.sin(angle);
    const rise = (y - 0.75) / (shoulder + radius - 0.75);
    const tone = strength * (column === 1 ? 1 : 0.28);
    const [red = 0, green = 0, blue = 0] = low.map((from, channel) => (from + ((high[channel] ?? 0) - from) * rise) * tone);
    positions.setXYZ(index, x + reach * Math.cos(angle), y, z + (column === 1 ? 0.14 : 0.04));
    colors.setXYZ(index, red, green, blue);
  }
  // 繞的方向和 PlaneGeometry 原本的相反，三角形要倒過來才朝外。
  tube.setIndex([...(tube.getIndex()?.array ?? [])].reverse());
  lights.push(tube);
}

/** 點唱機：木頭機身、兩圈彩色的燈管，中間是唱片窗、選歌的面板與透著紅光的格柵。 */
function jukebox(room: Room, x: number, z: number): void {
  const { solid, detail } = room;
  const steps = detail === 'low' ? 8 : 18;
  const shoulder = 3.5;
  const wood = 0x54240f;
  solid.push(
    item(x - 1.55, x + 1.55, 0, shoulder, z - 1.6, z, wood),
    plain(tinted(new CircleGeometry(1.55, steps, 0, Math.PI).translate(x, shoulder, z), wood)),
    face(x - 1.6, x + 1.6, 0, 0.5, z + 0.12, 0x2a120a),
    face(x - 1.6, x + 1.6, 0.5, 0.62, z + 0.14, CHROME),
    dot(x, 3.52, z + 0.06, 0.5, DARK, steps),
  );
  archTube(room, x, shoulder, z, 1.32, 0.17, [9, 0.5, 0.15], [9, 3, 0.25], steps);
  archTube(room, x, shoulder, z, 0.98, 0.09, [0.3, 5.5, 3.6], [1.6, 5.4, 0.9], steps);
  glow(room, new CircleGeometry(0.82, steps, 0, Math.PI).translate(x, shoulder, z + 0.03), [1.1, 0.6, 0.25]);
  glow(room, panel(x - 0.82, x + 0.82, 2.75, shoulder, z + 0.03, 0), [2.3, 1.4, 0.6]);
  glow(room, new CircleGeometry(0.17, 8).translate(x, 3.52, z + 0.08), [4, 0.7, 0.4]);
  glow(room, panel(x - 0.82, x + 0.82, 2.15, 2.62, z + 0.06, 0), [4.4, 3.5, 2]);
  glow(room, panel(x - 0.82, x + 0.82, 0.75, 2.02, z + 0.03, 0), [2.2, 0.35, 0.14]);
  for (let bar = -3; bar <= 3; bar += 1) {
    solid.push(face(x + bar * 0.24 - 0.045, x + bar * 0.24 + 0.045, 0.75, 2.02 - Math.abs(bar) * 0.09, z + 0.06, CHROME));
  }
  for (let line = 0; line < 3; line += 1) {
    glow(room, panel(x - 0.76, x + 0.76, 2.22 + line * 0.14, 2.27 + line * 0.14, z + 0.08, 0), [0.7, 0.2, 0.12]);
  }
}

/** 口香糖機：紅色的腳與頭，玻璃球裡五顏六色。 */
function gumballs({ solid, round, rng }: Room, x: number, z: number): void {
  const globe = plain(tinted(new SphereGeometry(0.46, round, 6).translate(x, 3.45, z), 0xffffff));
  const colors = globe.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, 0.25 + 1.1 * rng(), 0.15 + 0.7 * rng(), 0.1 + 0.8 * rng());
  }
  solid.push(globe, turned([[0.5, 0], [0.16, 0.2], [0.12, 2.3], [0.36, 2.5], [0.34, 3.08]], x, z, VINYL, round), turned([[0.3, 3.82], [0.1, 4], [0, 4.02]], x, z, VINYL, round));
}

/** 吧台：直條紋的不鏽鋼正面、紅色檯面鑲鋼邊、一排圓凳；檯面上有派櫃、蛋糕架與收銀機。 */
function counter(room: Room): void {
  const { solid, detail, round, rng } = room;
  const { x0, x1, front, back } = COUNTER;
  const top = 3.42;
  solid.push(
    item(x0, x1, 0, 3.3, back, front, 0x8a8f90),
    item(x0 - 0.2, x1 + 0.2, 3.3, top, back - 0.1, front + 0.35, 0x9c2320),
    face(x0 - 0.2, x1 + 0.2, 3.24, 3.44, front + 0.37, CHROME),
    face(x0, x1, 0.5, 0.62, front + 0.4, CHROME),
  );
  const strip = detail === 'low' ? 0.98 : 0.35;
  for (let x = x0, index = 0; x < x1 - 0.1; x += strip, index += 1) {
    solid.push(face(x, x + strip, 0.7, 3.2, front + 0.02, shade(CHROME, [0.66, 1, 0.84][index % 3] ?? 1)));
  }
  for (let x = x0 + FIRST_STOOL; x < x1; x += STOOL_STEP) {
    const post = detail === 'low' ? ([[0.5, 0], [0.12, 0.2], [0.64, 2.2]] as const) : ([[0.6, 0], [0.16, 0.12], [0.12, 2.1], [0.6, 2.14], [0.64, 2.3]] as const);
    solid.push(gleam(turned(post, x, front + 1.35, CHROME, round)), turned(detail === 'low' ? [[0.64, 2.2], [0.6, 2.5], [0, 2.56]] : [[0.64, 2.24], [0.64, 2.42], [0.5, 2.54], [0, 2.56]], x, front + 1.35, VINYL, round));
  }
  // 派櫃：亮著燈，三層派。
  const [px, pz] = [20.4, -13];
  glow(room, panel(px - 1.25, px + 1.25, top, top + 2.35, pz - 0.75, 0), [2.4, 1.5, 0.65]);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = top + 0.08 + shelf * 0.74;
    solid.push(face(px - 1.25, px + 1.25, y - 0.05, y + 0.02, pz + 0.5, CHROME));
    for (const dx of [-0.62, 0.62]) {
      const filling = [0xe0b060, 0x8c1f18, 0xf0dca8, 0x5c2a14][Math.floor(rng() * 4)] ?? 0xe0b060;
      solid.push(turned([[0.38, y + 0.02], [0.54, y + 0.22]], px + dx, pz, 0xc98a3e, round), turned([[0.5, y + 0.2], [0.3, y + 0.34], [0, y + 0.38]], px + dx, pz, filling, round));
    }
  }
  solid.push(
    face(px - 1.32, px - 1.22, top, top + 2.35, pz + 0.52, CHROME),
    face(px + 1.22, px + 1.32, top, top + 2.35, pz + 0.52, CHROME),
    item(px - 1.32, px + 1.32, top + 2.3, top + 2.5, pz - 0.8, pz + 0.55, CHROME),
  );
  // 蛋糕架：兩層蛋糕夾一道奶油。
  for (const [x, cake] of detail === 'low' ? [] : ([[2.6, 0x6b3218], [16.9, 0xb5524a]] as const)) {
    solid.push(
      turned([[0.3, top], [0.08, top + 0.06], [0.1, top + 0.2], [0.62, top + 0.26]], x, -12.9, 0xe8e4d8, round),
      turned([[0.5, top + 0.27], [0.5, top + 0.44]], x, -12.9, cake, round),
      turned([[0.52, top + 0.44], [0.52, top + 0.5]], x, -12.9, 0xf0e6d0, round),
      turned([[0.5, top + 0.5], [0.5, top + 0.66], [0, top + 0.72]], x, -12.9, cake, round),
    );
  }
  solid.push(item(-1, 0.6, top, top + 0.55, -13.6, -12.6, TILE), item(-0.85, 0.45, top + 0.55, top + 1.2, -13.6, -13.1, CHROME));
}

/** 吧台後面：不鏽鋼櫃、放射紋的鋼板與磁磚牆、架上的杯子、咖啡桶、咖啡機、奶昔機，上面一排亮著的菜單板。 */
function backBar(room: Room): void {
  const { solid, detail, round, rng } = room;
  const [x0, x1, top] = [-11, 24.8, 3.1];
  solid.push(
    sheet(x0, PASS.x0, top, CEILING, BACK, TILE, 8, 4),
    sheet(PASS.x1, x1, top, CEILING, BACK, TILE, 6, 4),
    sheet(PASS.x0, PASS.x1, PASS.y1, CEILING, BACK, TILE, 5, 2),
    sheet(PASS.x0, PASS.x1, top, PASS.y0, BACK, TILE, 5, 1),
    item(x0, x1, 0, top - 0.1, BACK, -16.8, 0x9a9fa0),
    item(x0, x1, top - 0.1, top, BACK, -16.7, CHROME),
  );
  sunburst(room, x0 + 0.3, -4.9, top, 6.5, BACK + 0.05);
  sunburst(room, 15.6, x1 - 0.3, top, 6.5, BACK + 0.05);
  // 兩層架子：下層咖啡杯，上層玻璃杯。
  for (const y of [4.7, 5.7]) {
    solid.push(item(-4.6, 5.4, y - 0.1, y, BACK, BACK + 0.8, CHROME));
    for (let x = -4.4; detail === 'high' && x < 5.1; x += 0.31) {
      solid.push(y < 5 ? face(x, x + 0.23, y, y + 0.24, BACK + 0.55, 0xe9e4d6) : face(x, x + 0.2, y, y + 0.4 + 0.1 * Math.round(rng()), BACK + 0.55, shade(0xb9cfc9, 0.8 + 0.5 * rng())));
    }
  }
  // 兩座咖啡桶。
  for (const x of [-9, -6.9]) {
    const urn = detail === 'low' ? ([[0.6, top], [0.6, top + 1.7], [0, top + 2.1]] as const) : ([[0.55, top], [0.6, top + 0.15], [0.6, top + 1.7], [0.5, top + 1.9], [0.12, top + 2.05], [0.1, top + 2.2], [0, top + 2.2]] as const);
    solid.push(gleam(turned(urn, x, -17.6, 0xd6dadb, round)), turned([[0.62, top + 0.9], [0.62, top + 1.1]], x, -17.6, VINYL, round));
  }
  // 滴漏咖啡機與玻璃壺。
  for (const x of [-3.6, -1.9]) {
    solid.push(
      item(x - 0.65, x + 0.65, top + 1.1, top + 1.5, -18, -17.2, DARK),
      item(x - 0.65, x + 0.65, top, top + 0.15, -18, -17.2, CHROME),
      turned([[0.3, top + 0.15], [0.42, top + 0.42], [0.3, top + 0.9], [0.2, top + 1]], x, -17.6, 0x2a1408, round),
    );
  }
  // 奶昔機。
  for (const x of [17.2, 18, 18.8]) {
    solid.push(item(x - 0.24, x + 0.24, top + 1.2, top + 1.8, -18, -17.4, 0x5fa79b), gleam(turned([[0.19, top + 0.1], [0.25, top + 0.9]], x, -17.5, CHROME, round)));
  }
  // 菜單板：背光的板子、一行一行的線（遠看像字）與一格餐點的照片。
  for (let index = 0; index < 7; index += 1) {
    const [a, b] = [x0 + 0.25 + index * 5.1, x0 + 4.95 + index * 5.1];
    const photo = index % 3 === 1 ? a + 0.85 : b - 0.85;
    glow(room, panel(a, b, 6.75, 8.35, BACK + 0.2, 0), [2.9, 2.1, 1.1]);
    glow(room, panel(a, b, 8.02, 8.35, BACK + 0.22, 0), index % 2 === 0 ? [1.7, 0.12, 0.08] : [0.1, 0.75, 0.66]);
    glow(room, new CircleGeometry(0.45, round).scale(1.25, 1, 1).translate(photo, 7.38, BACK + 0.23), index % 2 === 0 ? [1.4, 0.36, 0.08] : [1.6, 0.8, 0.16]);
    for (let line = 0; line < 4; line += 1) {
      const from = index % 3 === 1 ? a + 1.8 : a + 0.25;
      const y = 6.92 + line * 0.26;
      glow(room, panel(from, from + 1.5 + 1.1 * rng(), y, y + 0.09, BACK + 0.22, 0), [0.4, 0.17, 0.08]);
    }
  }
}

/** 送餐口與後面的廚房：冷一點的白光、瓷磚牆、抽油煙罩、吊著的鍋子、兩盞保溫燈下等著上桌的盤子。 */
function kitchen(room: Room): void {
  const { solid, detail, round } = room;
  const { x0, x1, y0, y1 } = PASS;
  const [left, right, deep] = [x0 - 2.5, x1 + 2.5, -25.4];
  solid.push(
    item(x0 - 0.2, x1 + 0.2, y0 - 0.12, y0, BACK - 0.6, BACK + 0.9, CHROME),
    face(x0 - 0.2, x1 + 0.2, y1, y1 + 0.2, BACK + 0.06, CHROME),
    face(x0 - 0.2, x0, y0, y1, BACK + 0.06, CHROME),
    face(x1, x1 + 0.2, y0, y1, BACK + 0.06, CHROME),
  );
  glow(room, panel(left, right, 0, 9, deep, 0), [1.75, 1.5, 1.05]);
  glow(room, only(block(left - 0.1, left, 0, 9, deep, BACK - 0.3, 0), 'right'), [1.2, 1, 0.7]);
  glow(room, only(block(right, right + 0.1, 0, 9, deep, BACK - 0.3, 0), 'left'), [1.2, 1, 0.7]);
  // 瓷磚的縫。
  for (let y = 3.4; y < 6.6; y += 0.45) {
    glow(room, panel(left, right, y, y + 0.05, deep + 0.02, 0), [1.15, 0.95, 0.65]);
  }
  // 抽油煙罩、架上的盤子、掛著的鍋子與杓子。
  glow(room, panel(5.2, 11.6, 5.5, 8, deep + 2.4, 0), [0.62, 0.55, 0.42]);
  glow(room, panel(5.2, 11.6, 5.35, 5.55, deep + 2.45, 0), [1.9, 1.7, 1.25]);
  glow(room, panel(12.2, 16.8, 5.1, 5.18, deep + 0.6, 0), [0.6, 0.52, 0.4]);
  for (const [index, x] of [12.6, 13.4, 14.2, 15.2, 16].entries()) {
    glow(room, panel(x, x + 0.6, 5.18, 5.45 + 0.12 * (index % 3), deep + 0.62, 0), [2.2, 1.9, 1.35]);
    glow(room, panel(x + 0.26, x + 0.31, 4.55, 5.1, deep + 0.62, 0), [0.35, 0.28, 0.2]);
    glow(room, new CircleGeometry(0.16 + 0.05 * (index % 3), round).translate(x + 0.28, 4.45, deep + 0.62), [0.3, 0.24, 0.18]);
  }
  for (const x of [8.2, 11.4]) {
    glow(room, new CylinderGeometry(0.1, 0.3, 0.32, round, 1, true).translate(x, 5.95, BACK - 0.3), [9, 3, 0.7]);
    if (detail === 'high') {
      solid.push(turned([[0.35, y0], [0.46, y0 + 0.06], [0, y0 + 0.05]], x, BACK + 0.2, 0xe8e4d8, round), turned([[0.3, y0 + 0.06], [0.24, y0 + 0.24], [0, y0 + 0.3]], x, BACK + 0.2, 0xa0622a, round));
    }
  }
  // 夾在橫桿上的點菜單。
  for (const x of [9.2, 9.75, 10.2, 12.6, 13.1]) {
    glow(room, panel(x, x + 0.33, y1 - 0.6, y1, BACK + 0.02, 0), [2.4, 2.1, 1.5]);
  }
}

/** 左半邊與右邊的牆：牆裙、棋盤格的邊、唱片與照片，右邊一座霓虹圈的時鐘。 */
function diningWalls(room: Room): void {
  const { solid, detail, round, tube } = room;
  for (const [x0, x1, z] of [[-34.9, -11, BACK], [24.8, 34.9, RIGHT_WALL]] as const) {
    const columns = Math.round((x1 - x0) / 2.4);
    solid.push(
      sheet(x0, x1, 3.4, CEILING, z, CREAM, columns, 5),
      sheet(x0, x1, 0, 3.4, z + 0.03, MINT, columns, 2),
      face(x0, x1, 3.35, 3.5, z + 0.08, CHROME),
      face(x0, x1, 7.55, 8.15, z + 0.05, 0xe8e2d2),
    );
    const tile = detail === 'low' ? 1.2 : 0.3;
    for (let x = x0, index = 0; x < x1 - 0.1; x += tile, index += 1) {
      const y = detail === 'low' || index % 2 === 0 ? 7.55 : 7.85;
      solid.push(face(x, x + tile / (detail === 'low' ? 2 : 1), y, y + 0.3, z + 0.08, DARK));
    }
  }
  solid.push(plain(only(block(24.7, 24.8, 0, CEILING, BACK, RIGHT_WALL, CREAM), 'left')));
  for (const [index, x] of [-31.6, -29.4, -27.2, -16.2, -14, 26.2, 28.6].entries()) {
    const [y, z] = x > 0 ? [6.2, RIGHT_WALL] : [5.9, BACK];
    solid.push(dot(x, y, z + 0.1, 0.72, 0x0e0d0d, round * 2), dot(x, y, z + 0.13, 0.25, [0xc23a2a, 0x2f8f88, 0xd9a02c][index % 3] ?? VINYL, round));
  }
  for (const [x, y, wide, high, tone] of [[-24.4, 5, 2.6, 1.8, 0x6a5a44], [-19.4, 4.9, 2, 2.1, 0x4f6a70]] as const) {
    solid.push(
      face(x - wide / 2, x + wide / 2, y, y + high, BACK + 0.1, DARK),
      face(x - wide / 2 + 0.1, x + wide / 2 - 0.1, y + 0.1, y + high - 0.1, BACK + 0.12, 0xe8dfc8),
      face(x - wide / 2 + 0.3, x + wide / 2 - 0.3, y + 0.3, y + high - 0.3, BACK + 0.14, tone),
    );
  }
  const [cx, cy, z] = [31.9, 6, RIGHT_WALL + 0.14];
  solid.push(dot(cx, cy, z + 0.02, 0.86, DARK, round * 2));
  room.lights.push(glowing(new CircleGeometry(0.98, round * 2).translate(cx, cy, z), [0.6 * tube, 6.4 * tube, 5.4 * tube]));
  glow(room, new CircleGeometry(0.78, round * 2).translate(cx, cy, z + 0.04), [3, 2.3, 1.3]);
  glow(room, panel(cx - 0.04, cx + 0.04, cy, cy + 0.62, z + 0.06, 0), [0.05, 0.04, 0.04]);
  glow(room, panel(cx, cx + 0.45, cy - 0.04, cy + 0.04, z + 0.06, 0), [0.05, 0.04, 0.04]);
}

/** 天花板、兩側的牆與地板；黑白棋盤格只鋪從外面看得到的那幾排。 */
function floorAndCeiling({ solid, detail }: Room): void {
  for (const [half, z0, z1] of [[34.9, BACK, -6.9], [30.4, -6.9, -2.4]] as const) {
    solid.push(plain(only(block(-half, half, -0.1, 0.02, z0, z1, 0xb9ae98), 'up')), plain(only(block(-half, half, CEILING, CEILING + 0.1, z0, z1, 0xd9cfba), 'down')));
  }
  solid.push(plain(only(block(-35, -34.9, 0, CEILING, BACK, -6.9, CREAM), 'right')), plain(only(block(34.9, 35, 0, CEILING, RIGHT_WALL, -6.9, CREAM), 'left')));
  const tile = detail === 'low' ? 2.2 : 1.1;
  for (let row = 0; row * tile < 4.4; row += 1) {
    for (let column = row % 2; column * tile < 66; column += 2) {
      const [x, z] = [-33 + column * tile, -7.2 - row * tile];
      solid.push(plain(only(block(x, x + tile, 0.03, 0.05, z - tile, z, DARK), 'up')));
    }
  }
}

export function dinerInterior(lampsLit: boolean, detail: VehicleDetail): BufferGeometry[] {
  const power = lampsLit ? 1 : 0.32;
  const room: Room = { solid: [], lights: [], detail, power, tube: power * (detail === 'low' ? 0.4 : 1), round: detail === 'low' ? 5 : 10, rng: createRng(GOODS_SEED + 7) };
  floorAndCeiling(room);
  for (const { row, at } of SEATS) {
    for (const x of at) {
      booth(room, x, row.near, row.far);
    }
  }
  for (const { x, row } of TABLES) {
    table(room, x, row.near, row.far);
  }
  for (const [index, lamp] of PENDANTS.entries()) {
    pendant(room, lamp, index % 2 === 0 ? 0xa8211e : 0x2f8a83);
  }
  counter(room);
  backBar(room);
  kitchen(room);
  diningWalls(room);
  jukebox(room, 28.6, -11.9);
  gumballs(room, 25.9, -12.4);
  // 客人：卡座裡的背貼著椅背、面向桌子，吧台的坐在圓凳上、面向後牆。
  const inBooth = (seat: number, side: 1 | -1, shirt: number, hair: number): void => person(room, seat + side * 0.85, -4.5, 1.5, (side * Math.PI) / 2, shirt, hair);
  const onStool = (stool: number, shirt: number, hair: number): void => person(room, COUNTER.x0 + FIRST_STOOL + stool * STOOL_STEP, COUNTER.front + 1.35, 2.55, Math.PI, shirt, hair);
  inBooth(13, -1, 0x39452f, 0x15100d);
  onStool(7, 0x1f2b3d, 0x2c1d12);
  if (detail === 'high') {
    inBooth(-29.1, 1, 0x26323f, 0x1a110c);
    inBooth(-24.45, -1, 0x4a3826, 0x2a1a10);
    onStool(2, 0x3b2a22, 0x1f140d);
  }
  return [...lit(room.solid, lampsLit ? 2.1 : 0.9), ...room.lights];
}
