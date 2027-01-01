// 5-5 溫泉旅館「綿雪楼」的玄關：唐破風的屋頂與上面厚厚的雪、四根柱子、刻著雪花與棉花的虹梁、金字的匾、藍染的暖簾、兩盞白燈籠，
// 石階上的告示牌、傘桶、雪鏟與木屐。整組擋到車的時候淡掉（showaRow.ts 的 fences）。
// 單位是英尺，座標與 onsenInn.ts 相同；屋頂伸出石階的地方都在 9.84 ft 以上（車頂的高度）。
import { Vector3, type BufferGeometry } from 'three';
import { grain, timber } from './backyardHouses';
import { brush } from './brushLetters';
import { fillBox, flat, type SignFace, type SignPainter } from './japanSigns';
import { lantern } from './japanKit';
import { cutout, oval } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { bar, block, only, polygons, rod, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { SOOT } from './ryokanKit';
import { snowflake } from './ryokanRelief';
import { curvedSnow } from './ryokanRoof';
import { facing, lathe, planks, whole, type ShowaShop } from './showaKit';
import { hung } from './showaSignKit';
import { SNOW, icicles, snowCap, snowHeap } from './snowKit';
import type { BuildingBlock } from './storefrontKit';

/** 屋頂的半寬、後緣（貼著二樓外廊的前緣）與前緣。 */
export const HALF = 10;
const [BACK, FRONT] = [2.95, 7.87] as const;
/** 柱子的中心：x、內側與外側的 z；車子撞得到，與 obstacleOutlines.ts 的一樣大。 */
const [POST_X, INNER_Z, OUTER_Z] = [7.71, 0.38, 5.74] as const;
const LANTERN_X = 6.33;
/** 石階：半寬、多深、多高。 */
export const STEP = { half: 8.858, deep: 6.234, high: 0.525 } as const;
/** 老了的銅、金箔。 */
const [COPPER, GILT] = [0x8d6a3c, 0xc99a45] as const;

/** 唐破風的曲線：中間鼓起來，兩端平平地往外撇。 */
const hump = (x: number): number => 10.99 + 3.773 * Math.exp(-((x / 4.43) ** 2)) + 0.328 * (Math.abs(x) / 9.84) ** 6;

function curvedRoof(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const xs = spread(-HALF, HALF, low ? 12 : 30);
  const cells = xs.slice(1).map((right, index): Spot => [xs[index] ?? right, right]);
  /** 沿著曲線的一條，正面在 z；從屋面往下 from 到 to。 */
  const band = (from: number, to: number, z: number): Vector3[][] => cells.map(([a, b]) => [
    new Vector3(a, hump(a) - to, z), new Vector3(b, hump(b) - to, z), new Vector3(b, hump(b) - from, z), new Vector3(a, hump(a) - from, z),
  ]);
  /** 朝下的一條，從屋面往下 drop。 */
  const under = (drop: number, z0: number, z1: number): Vector3[][] => cells.map(([a, b]) => [
    new Vector3(a, hump(a) - drop, z0), new Vector3(b, hump(b) - drop, z0), new Vector3(b, hump(b) - drop, z1), new Vector3(a, hump(a) - drop, z1),
  ]);
  const boards = (faces: Vector3[][], color: number): void => {
    parts.wood.push(planks(faces, color, 0, rng, 0.1));
  };
  // 銅的屋頂只露出邊緣；底下三層破風板，一層比一層往裡退。
  parts.enamel.push(polygons([...band(-0.04, 0.24, FRONT), ...under(0.24, FRONT - 0.18, FRONT)], COPPER), polygons(band(0.86, 0.95, FRONT - 0.13), GILT));
  boards([...band(0.2, 0.95, FRONT - 0.16), ...under(0.95, FRONT - 0.52, FRONT - 0.14)], shade(SOOT, 1.5));
  boards([...band(0.9, 1.28, FRONT - 0.5), ...under(1.28, FRONT - 0.86, FRONT - 0.5)], shade(SOOT, 2.1));
  // 彎的天花板與一道一道的輪垂木。
  boards(under(0.98, BACK, FRONT - 0.6), 0x6b5138);
  for (const z of low ? [] : spread(BACK + 0.4, FRONT - 1.4, 4)) {
    boards([...band(0.96, 1.14, z + 0.09), ...under(1.14, z - 0.09, z + 0.09)], shade(SOOT, 1.5));
  }
  for (const [x, turn] of [[-HALF, 1], [HALF, -1]] as const) {
    // 兩端：由外面看得到屋頂的厚度。
    const side = ([[0.95, BACK], [0.95, FRONT - 0.16], [0.02, FRONT - 0.16], [0.02, BACK]] as const).map(([drop, z]) => new Vector3(x, hump(x) - drop, z));
    boards([turn > 0 ? side : side.reverse()], shade(SOOT, 1.4));
  }
  // 後面的板壁：從二樓外廊的地板邊（11.16 ft）封到屋頂，不然從底下看得到外廊上的雪。
  const rear = cells.map(([a, b]) => [[a, 11.1], [b, 11.1], [b, hump(b)], [a, hump(a)]].map(([x = 0, y = 0]) => new Vector3(x, y, BACK + 0.04)));
  parts.wood.push(planks(rear, shade(SOOT, 1.3), Math.PI / 2, rng));
  parts.gravel.push(curvedSnow(shop, xs.map((x): Spot => [x, hump(x)]), [BACK, FRONT - 0.05], 1.12));
  for (const side of [-1, 1]) {
    parts.enamel.push(...icicles(shop, [side * 6.4, hump(6.4) - 0.22, FRONT - 0.03], [side * 9.7, hump(9.7) - 0.22, FRONT - 0.03], [0.1, 0.72], 0.34));
  }
  // 屋頂正中間的雪花：鍍金的飾件。
  parts.enamel.push(...snowflake([0, hump(0) - 0.56, FRONT + 0.02], 0.4, GILT, low));
}

/** 一枝棉花：裂開的殼裡三團棉絮，兩片葉子。 */
function cotton(x: number, y: number, z: number, flip: 1 | -1): BufferGeometry[] {
  const puff = (dx: number, dy: number, radius: number): BufferGeometry => cutout(oval(x + flip * dx, y + dy, radius, radius * 0.9, 0, 324, 9), z + 0.05, 0xc9b48c);
  const leaf = [[0, 0], [0.34, 0.1], [0.62, 0.02], [0.36, -0.12]].map(([dx = 0, dy = 0]): Spot => [x + flip * (0.3 + dx), y - 0.22 + dy]);
  const stem = [[-0.9, -0.3], [-0.1, -0.24], [-0.1, -0.16], [-0.9, -0.24]].map(([dx = 0, dy = 0]): Spot => [x + flip * dx, y + dy]);
  const facingUs = (line: Spot[]): Spot[] => (flip > 0 ? line : [...line].reverse());
  return [cutout(facingUs(leaf).reverse(), z + 0.03, 0x8c6d44), cutout(facingUs(stem), z + 0.02, 0x8c6d44), puff(-0.13, 0.02, 0.17), puff(0.13, 0.04, 0.17), puff(0, 0.18, 0.17)];
}

function frame(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  for (const x of [-POST_X, POST_X]) {
    parts.wood.push(
      whole(timber([x - 0.425, x + 0.425], [STEP.high, 10.2], [OUTER_Z - 0.425, OUTER_Z + 0.425], SOOT, rng, 'front', 'back', 'left', 'right')),
      whole(timber([x - 0.425, x + 0.425], [STEP.high, 10.4], [INNER_Z - 0.375, INNER_Z + 0.375], SOOT, rng, 'front', 'left', 'right')),
      whole(timber([x - 0.3, x + 0.3], [9.9, 10.4], [INNER_Z + 0.3, OUTER_Z - 0.3], SOOT, rng, 'left', 'right', 'down')),
    );
    // 柱腳包的銅片。
    parts.enamel.push(...[STEP.high, STEP.high + 0.62].map((y, index) => only(
      block(x - 0.437, x + 0.437, y, y + (index === 0 ? 0.42 : 0.06), OUTER_Z - 0.437, OUTER_Z + 0.437, shade(COPPER, 0.8)), 'front', 'left', 'right', 'back', 'up',
    )));
  }
  // 虹梁：兩端穿過柱子伸出來一截，正面刻著雪花與棉花。
  const [y0, y1, z] = [10.04, 11.06, OUTER_Z + 0.38];
  parts.wood.push(whole(timber([-8.95, 8.95], [y0, y1], [OUTER_Z - 0.38, z], shade(SOOT, 1.25), rng, 'front', 'back', 'down', 'up', 'left', 'right')));
  if (!low) {
    parts.wood.push(
      planks([quad(-7.1, 7.1, y0 + 0.06, y0 + 0.12, z + 0.02), quad(-7.1, 7.1, y1 - 0.12, y1 - 0.06, z + 0.02)], 0x8c6d44, 0, rng),
      ...([-1, 1] as const).flatMap((side) => [
        ...cotton(side * 1.7, y0 + 0.5, z, side), ...cotton(side * 4.4, y0 + 0.5, z, side),
        ...snowflake([side * 3.1, y0 + 0.51, z + 0.03], 0.34, 0xb79a68, low), ...snowflake([side * 5.9, y0 + 0.51, z + 0.03], 0.3, 0xb79a68, low),
      ]).map((piece) => grain(piece, 0, rng)),
      ...snowflake([0, y0 + 0.51, z + 0.03], 0.42, 0xb79a68, low).map((piece) => grain(piece, 0, rng)),
    );
  }
  // 梁與破風板中間的板壁：到屋頂的曲線碰到梁的地方為止。
  const inner = spread(-5.35, 5.35, low ? 6 : 14);
  parts.wood.push(planks(inner.slice(1).map((right, index) => {
    const left = inner[index] ?? right;
    return ([[left, y1 - 0.1], [right, y1 - 0.1], [right, hump(right) - 0.9], [left, hump(left) - 0.9]] as const).map(([x, y]) => new Vector3(x, y, OUTER_Z));
  }), shade(SOOT, 1.3), Math.PI / 2, rng));
}

const NAME = '綿雪楼';
/** 匾：深褐色的木頭、金粉的字，刻痕的暗邊；下面的燈籠照著它。 */
const PLAQUE: SignPainter = (pen, width, height) => {
  fillBox(pen, '#2a170d', 0, 0, width, height);
  for (let y = 0; y < height; y += 2) {
    fillBox(pen, `rgba(255,190,120,${String(0.02 + 0.03 * Math.abs(Math.sin(y * 1.7)))})`, 0, y, width, 1);
  }
  const box = [width * 0.06, height * 0.08, width * 0.88, height * 0.84] as const;
  brush(pen, NAME, [box[0] + height * 0.012, box[1] + height * 0.016, box[2], box[3]], '#0d0603', 12.5);
  brush(pen, NAME, box, '#f0c66a', 11.5);
};
/** 暖簾：藍染，五幅，正中間三個白字。 */
const NOREN: SignPainter = (pen, width, height) => {
  const panels = 5;
  fillBox(pen, '#1d2f58', 0, 0, width, height);
  for (let x = 0; x < width; x += 3) {
    fillBox(pen, x % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)', x, 0, 1.5, height);
  }
  fillBox(pen, 'rgba(0,0,0,0.22)', 0, 0, width, height * 0.07);
  const letter = Math.min(width / panels, height * 0.62);
  brush(pen, NAME, [width / 2 - letter * 1.55, height * 0.2, letter * 3.1, letter], '#f4eedd', 10.5);
  // 下緣一道一道的細線。
  fillBox(pen, '#c9c2ae', 0, height * 0.92, width, height * 0.012);
  for (let index = 1; index < panels; index += 1) {
    pen.clearRect((width * index) / panels - width * 0.0035, height * 0.2, width * 0.007, height);
  }
  for (let index = 0; index < panels * 3; index += 1) {
    pen.clearRect(((index + 0.62) * width) / (panels * 3), 0, (width / (panels * 3)) * 0.38, height * 0.055);
  }
};
/** 白燈籠：竹骨一圈一圈，中間透光、上下暗；字在前後兩面。 */
const LANTERN: SignPainter = (pen, width, height) => {
  const light = pen.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of [[0, '#b98d58'], [0.16, '#e6cfa2'], [0.5, '#fff3d6'], [0.84, '#e9d2a6'], [1, '#b98d58']] as const) {
    light.addColorStop(at, color);
  }
  pen.fillStyle = light;
  pen.fillRect(0, 0, width, height);
  for (let rib = 1; rib < 15; rib += 1) {
    fillBox(pen, 'rgba(120,84,44,0.26)', 0, (rib / 15) * height, width, Math.max(1, height * 0.007));
  }
  for (const side of [0.25, 0.75]) {
    brush(pen, NAME, [width * (side - 0.13), height * 0.1, width * 0.26, height * 0.8], '#17110d', 10.5, true);
  }
};
/** 石階上的告示：請倒車入庫。上面一台畫的車與箭頭。 */
const NOTICE: SignPainter = (pen, width, height) => {
  fillBox(pen, '#ece0c2', 0, 0, width, height);
  for (let y = 0; y < height; y += 3) {
    fillBox(pen, `rgba(150,110,50,${String(0.05 + 0.04 * Math.abs(Math.sin(y * 0.9)))})`, 0, y, width, 1);
  }
  const ink = '#1b1410';
  pen.strokeStyle = '#a32a1e';
  pen.lineWidth = height * 0.018;
  pen.strokeRect(height * 0.035, height * 0.035, width - height * 0.07, height * 0.93);
  brush(pen, 'バック駐車に', [width * 0.06, height * 0.36, width * 0.88, height * 0.27], ink, 11.5);
  brush(pen, 'ご協力ください', [width * 0.06, height * 0.65, width * 0.88, height * 0.26], ink, 11.5);
  // 往停車格裡倒的車：車尾朝箭頭那一邊。
  const [x, y, unit] = [width * 0.36, height * 0.3, height * 0.01];
  pen.fillStyle = ink;
  pen.beginPath();
  pen.moveTo(x - 17 * unit, y);
  for (const [dx, dy] of [[-17, -8], [-9, -10], [-4, -18], [12, -18], [18, -9], [19, 0]] as const) {
    pen.lineTo(x + dx * unit, y + dy * unit);
  }
  pen.fill();
  fillBox(pen, '#ece0c2', x - 3 * unit, y - 16 * unit, 6 * unit, 6 * unit);
  fillBox(pen, '#ece0c2', x + 5 * unit, y - 16 * unit, 6 * unit, 6 * unit);
  for (const dx of [-10, 11]) {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(x + dx * unit, y, 4.4 * unit, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#a32a1e';
  pen.beginPath();
  for (const [dx, dy] of [[26, -11], [42, -11], [42, -16], [54, -8], [42, 0], [42, -5], [26, -5]] as const) {
    pen.lineTo(x + dx * unit, y + dy * unit);
  }
  pen.fill();
};

function signs(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  // 匾：上緣往前傾，掛在破風板前面。
  const [wide, tall, y, z] = [5.58, 1.84, 12.24, FRONT + 0.16] as const;
  const lean = 7;
  faces.push({ size: [wide - 0.3, tall - 0.3], shape: flat([wide - 0.3, tall - 0.3], [0, y, z], 180, lean), paint: PLAQUE, glow: 0.95, always: true, px: 110 });
  const tilt = (piece: BufferGeometry): BufferGeometry => piece.rotateX((lean * Math.PI) / 180).translate(0, y, z);
  parts.wood.push(tilt(whole(timber([-wide / 2 + 0.05, wide / 2 - 0.05], [-tall / 2 + 0.05, tall / 2 - 0.05], [-0.18, -0.02], 0x2a170d, rng))));
  // 金漆的框：上下兩條、左右兩條。
  const [hx, hy, rim] = [wide / 2, tall / 2, 0.17];
  parts.enamel.push(...([[-hx, hx, -hy, rim - hy], [-hx, hx, hy - rim, hy], [-hx, rim - hx, rim - hy, hy - rim], [hx - rim, hx, rim - hy, hy - rim]] as const)
    .map(([a, b, c, d]) => tilt(whole(only(block(a, b, c, d, -0.1, 0.07, GILT), 'front', 'left', 'right', 'up', 'down')))));
  parts.gravel.push(snowCap(shop, [[-wide / 2, y + tall / 2, z - 0.02 + 0.12], [wide / 2, y + tall / 2, z - 0.02 + 0.12]], 0.26, 0.2));

  // 暖簾：掛在前後柱子中間的竹竿上。
  const cloth = [13.45, 3.445] as const;
  faces.push({ size: cloth, shape: hung(cloth, [0, 9.82 - cloth[1] / 2, 4.1], 5, 0.22, low), paint: NOREN, cloth: true, px: 60 });
  parts.wood.push(rod([-7.45, 9.78, 4.06], [7.45, 9.78, 4.06], 0.07, 0.07, 0x8a6a3c, low ? 4 : 7));

  for (const x of [-LANTERN_X, LANTERN_X]) {
    const paper: SignFace[] = [];
    lantern(parts, paper, [x, 8.96, 5.38], { radius: 0.82, height: 2.3, paint: LANTERN, glow: options.lampsLit ? 1.35 : 0.8 }, options.detail);
    faces.push(...paper.map((face) => ({ ...face, always: true as const, px: 64 })));
    parts.enamel.push(...parts.matte.splice(0), only(bar([x, 8.94, 5.42], [x, 10.05, 5.42], 0.05, 0x17110d), 'front', 'left', 'right'));
  }

  // 告示牌：兩隻腳站在石階上，稍微轉向停車格；輪胎頂到石階的時候，保險桿伸進來兩呎多，所以站在暖簾後面。
  facing(shop, 0.42, 5.3, 2.95, (stand) => {
    const [half, foot, top] = [1.72, 1.15, 3.95];
    const size = [2 * half - 0.16, top - foot - 0.16] as const;
    stand.faces.push({ size, shape: flat(size, [0, (foot + top) / 2, 0.075]), paint: NOTICE, glow: 0.62, always: true, px: 150 });
    stand.parts.wood.push(
      whole(timber([-half, half], [foot, top], [-0.05, 0.06], 0x6b4a2c, rng, 'front', 'back', 'left', 'right', 'up', 'down')),
      ...[-half + 0.12, half - 0.24].flatMap((x) => [
        whole(timber([x, x + 0.12], [STEP.high, foot], [-0.05, 0.05], 0x5a3d24, rng, 'front', 'back', 'left', 'right')),
        whole(timber([x - 0.03, x + 0.15], [STEP.high, STEP.high + 0.12], [-0.55, 0.55], 0x5a3d24, rng, 'front', 'back', 'left', 'right', 'up')),
      ]),
    );
    stand.parts.gravel.push(snowCap(stand, [[-half, top, 0], [half, top, 0]], 0.2, 0.12));
  });
}

/** 石階：三塊切得平平的石板。矮矮的擋不到車，跟著房子，不跟著玄關淡掉。 */
export function innStep({ parts, rng }: ShowaShop): void {
  const joints = [-STEP.half, -3.1, 2.7, STEP.half];
  // 石板中間的縫底下是暗的，不會透出後面的雪地。
  parts.stone.push(only(block(-STEP.half + 0.1, STEP.half - 0.1, 0, STEP.high - 0.05, 0, STEP.deep - 0.05, 0x35322e), 'front', 'up'));
  for (const [index, x1] of joints.slice(1).entries()) {
    const x0 = joints[index] ?? x1;
    parts.stone.push(whole(only(block(x0 + 0.02, x1 - 0.02, 0, STEP.high, 0, STEP.deep, shade(0x7d7c78, 0.92 + 0.16 * rng())), 'front', 'up', 'left', 'right')));
  }
}

/** 石階角落掃剩的雪、傘桶裡的番傘、靠著柱子的木雪鏟、門檻邊的木屐。 */
function belongings(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  // 掃剩的雪：一長條上面再疊幾坨大小不一樣的。
  for (const [side, far, lumps] of [[-1, 4.6, [[0.9, 0.95, 0.5], [1.75, 0.8, 0.38], [2.9, 0.6, 0.3]]], [1, 3.1, [[0.8, 0.8, 0.42], [1.6, 0.62, 0.28]]]] as const) {
    parts.gravel.push(
      snowHeap(shop, [[side * 8.4, 0.3], [side * 8.38, far]], { wide: 0.42, high: 0.36, free: true, color: SNOW }).translate(0, STEP.high, 0),
      ...lumps.map(([z, wide, high]) => snowCap(shop, [[side * (8.82 - wide / 2), STEP.high - 0.03, z]], wide, high)),
    );
  }
  const [bx, bz, y] = [-5.7, 1.05, STEP.high];
  parts.wood.push(grain(lathe(low, [[0.46, 0], [0.52, 0.8], [0.56, 1.7], [0.5, 1.7], [0.46, 0.9]], bx, y, bz, 0x7a5232, 14), Math.PI / 2, rng));
  parts.enamel.push(...[0.3, 1.3].map((up) => lathe(low, [[0.55, 0], [0.56, 0.09]], bx, y + up, bz, 0x4d4238, 14)));
  const umbrellas = [[0xa8392c, 0.24, 0.05], [0x2f4c78, -0.2, 0.16], [0xc39a45, 0.03, -0.2], [0x6b3f68, -0.12, -0.12], [0xb8452f, 0.2, -0.2]] as const;
  for (const [index, [color, dx, dz]] of umbrellas.entries()) {
    if (low && index > 2) {
      break;
    }
    const at = (up: number): readonly [number, number, number] => [bx + dx * (0.7 + 0.45 * up), y + 0.2 + up, bz + dz * (0.7 + 0.45 * up)];
    parts.enamel.push(rod(at(0), at(1.9), 0.05, 0.16, color, low ? 5 : 9), rod(at(1.9), at(2.06), 0.16, 0.07, shade(color, 0.7), low ? 5 : 9));
    parts.wood.push(rod(at(2), at(2.5), 0.035, 0.035, 0xa98a55, 4));
  }
  // 雪鏟：一片寬木板，柄斜靠在北邊的柱子上。
  parts.wood.push(
    whole(grain(block(-0.55, 0.55, 0, 1.25, -0.04, 0.04, 0x9a7446), Math.PI / 2, rng)).rotateX(-0.2).translate(-7.7, y + 0.02, 1.62),
    rod([-7.7, y + 0.9, 1.42], [-7.62, y + 4.7, 0.82], 0.055, 0.055, 0x8a6638, low ? 4 : 6),
  );
  for (const [x, z, turn] of [[-2.6, 0.95, 0.06], [2.3, 1.05, -0.05], [3.3, 0.9, 0.12]] as const) {
    for (const side of [-0.2, 0.2]) {
      // 一塊木板、底下兩片齒、紅色的鼻緒。
      const teeth = low ? [] : [-0.2, 0.14].map((at) => only(block(-0.14, 0.14, 0, 0.14, at, at + 0.07, 0x7d5c36), 'front', 'left', 'right'));
      parts.wood.push(...[only(block(-0.15, 0.15, 0.14, 0.2, -0.4, 0.4, 0x9c7748), 'up', 'front', 'left', 'right'), ...teeth]
        .map((piece) => whole(grain(piece, 0, rng)).rotateY(turn).translate(x + side, y, z)));
      parts.enamel.push(...(low ? [] : [-0.09, 0.09].map((off) =>
        rod([x + side + off, y + 0.21, z + 0.02], [x + side, y + 0.3, z + 0.22], 0.025, 0.025, 0xa3312a, 4))));
    }
  }
}

export function innPorch(shop: ShowaShop): void {
  frame(shop);
  curvedRoof(shop);
  signs(shop);
  belongings(shop);
}

/** 擋住車的視線的東西：四根柱子與屋頂（穿過去才淡掉）。 */
export const PORCH_BLOCKS: readonly BuildingBlock[] = [
  { x0: -HALF, x1: HALF, back: 0, front: FRONT, base: 9.8, top: 15.6 },
  ...[-POST_X, POST_X].flatMap((x) => [INNER_Z, OUTER_Z].map((z) => ({ x0: x - 0.43, x1: x + 0.43, back: z - 0.43, front: z + 0.43, top: 10 }))),
];
