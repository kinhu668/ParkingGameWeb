// 5-6 稻荷小神社（towerWestShrine.ts）的後半：銅皮屋頂的社殿、賽錢箱、手水、繪馬架、石燈籠、圍著注連繩的樟樹、圍牆與牆後面的房子。
// 座標與 towerWestShrine.ts 相同：原點是空地正面的中間，x 往北，朝 +Z 是巷子。單位是英尺。
import { BufferAttribute, CatmullRomCurve3, Color, SphereGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { circle, fade, shape } from './hinodeMartSigns';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { lantern, lanternPaint } from './japanKit';
import { createLeafCluster } from './foliage';
import { tinted } from './lotProps';
import type { Span } from './mainSouthKit';
import { bar, block, only, polygons, rod, roller, shade, type Point } from './partShapes';
import { crate, post, rail, repaint, slab } from './plazaStores';
import { aluWindow, turned, type Shop } from './riverShopsKit';
import { frosted, lace } from './riverShopsPanes';
import { disc, panel, stain, tube } from './storefrontKit';
import { ALU, sticker, vent, wallPipe, wallUnit, weathered } from './towerLaneKit';
import { BACK, GROUND, HALF, paperStreamer } from './towerWestShrine';

const [WOOD, COPPER, STONE, GOLD] = [0x6d4a30, 0x4f7a68, 0xa5a297, 0xc49a42];

// ── 社殿 ─────────────────────────────────────────────────────────────────

/** 流造的屋頂：前坡長、中間往下凹；[z, y] 由後簷到前簷。 */
const [REAR, FRONT]: readonly [Span, Span] = [[-26.5, 7.95], [-18.8, 7.8]];
const SLOPE: readonly Span[] = [REAR, [-25.2, 8.65], [-23.5, 10.2], [-22, 9.1], [-20.4, 8.25], FRONT];
const EAVE = 3.75;

function roof({ parts, low }: Shop): void {
  const at = (x: number, [z, y]: Span, drop = 0): Vector3 => new Vector3(x, y - drop, z);
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  SLOPE.slice(1).forEach((to, index) => {
    const from = SLOPE[index] ?? to;
    const front = index > 1;
    // 前坡的點往前走，後坡的點往上走；兩面都要朝外。
    faces.push([at(-EAVE, to), at(EAVE, to), at(EAVE, from), at(-EAVE, from)]);
    tones.push(shade(COPPER, front ? 1.08 - 0.04 * index : 0.9));
    faces.push([at(-EAVE, from, 0.24), at(EAVE, from, 0.24), at(EAVE, to, 0.24), at(-EAVE, to, 0.24)]);
    tones.push(0x4a3524);
    for (const side of [-1, 1]) {
      const edge = [at(side * EAVE, from, 0.24), at(side * EAVE, to, 0.24), at(side * EAVE, to), at(side * EAVE, from)];
      faces.push(side < 0 ? edge : edge.reverse());
      tones.push(shade(COPPER, 0.72));
    }
  });
  faces.push([at(-EAVE, FRONT, 0.24), at(EAVE, FRONT, 0.24), at(EAVE, FRONT), at(-EAVE, FRONT)], [at(EAVE, REAR, 0.24), at(-EAVE, REAR, 0.24), at(-EAVE, REAR), at(EAVE, REAR)]);
  tones.push(shade(COPPER, 0.8), shade(COPPER, 0.7));
  parts.metal.push(polygons(faces, tones));
  // 銅皮的立縫，順著屋面從簷口拉到屋脊。
  for (let x = -EAVE + 0.62; !low && x < EAVE; x += 0.62) {
    SLOPE.slice(1).forEach((to, index) => {
      const from = SLOPE[index] ?? to;
      parts.metal.push(only(bar([x, from[1] + 0.02, from[0]], [x, to[1] + 0.02, to[0]], 0.055, shade(COPPER, 0.78)), 'up', 'left', 'right'));
    });
  }
  // 屋脊與三根鰹木。
  parts.metal.push(block(-EAVE - 0.12, EAVE + 0.12, 10.12, 10.56, -23.74, -23.26, shade(COPPER, 0.8)));
  for (const x of [-2.3, 0, 2.3]) {
    const log = roller(0.17, 1.25, 0, 0, 0, 0x5d4430).rotateY(Math.PI / 2).translate(x, 10.72, -23.5);
    parts.matte.push(log);
    parts.metal.push(tinted(new SphereGeometry(0.15, low ? 5 : 8, low ? 3 : 5), GOLD).translate(x, 10.72, -22.88));
  }
  // 山牆：屋頂兩頭的三角形，前面一道破風板。
  for (const side of [-1, 1]) {
    const x = side * 2.3;
    const gable = [new Vector3(x, 7.2, -25), new Vector3(x, 7.2, -21.1), new Vector3(x, 8.35, -21.1), new Vector3(x, 9.9, -23.5), new Vector3(x, 8.5, -25)];
    parts.matte.push(polygons([side < 0 ? gable : gable.reverse()], shade(WOOD, 0.85)));
  }
}

/** 門前的幕：紫色的布，白色的紋。 */
const curtain: SignPainter = (pen, w, h) => {
  fillBox(pen, '#5f2a56', 0, 0, w, h);
  for (const x of [0.17, 0.5, 0.83]) {
    circle(pen, '#efe8dc', w * x, h * 0.5, h * 0.33);
    circle(pen, '#5f2a56', w * x, h * 0.5, h * 0.27);
    write(pen, '稲', [w * x - h * 0.2, h * 0.3, h * 0.4, h * 0.4], { color: '#efe8dc', font: 'mincho' });
  }
  for (let fold = 0; fold < 24; fold += 1) {
    fillBox(pen, fold % 2 === 0 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.07)', (w * fold) / 24, 0, w / 24, h);
  }
};
const offering: SignPainter = (pen, w, h) => {
  fillBox(pen, '#6a4428', 0, 0, w, h);
  write(pen, '奉納', [w * 0.24, h * 0.16, w * 0.52, h * 0.68], { color: '#e8d5a0', font: 'mincho' });
};
const CANDLE = lanternPaint('御神燈', '#ece4cf', '#2a2320');

/** 石頭的台基上一座小小的社殿：格子門、門前的幕、鈴鐺與紅白的繩子、賽錢箱、兩盞白燈籠。 */
function hall(shop: Shop): void {
  const { parts, faces, options, low } = shop;
  const floor = 3.1;
  parts.stone.push(
    crate(-3.3, 3.3, GROUND, 2.72, -25.9, -20.7, STONE), crate(-3.42, 3.42, 2.72, 2.95, -26, -20.58, shade(STONE, 1.08)),
    ...[0, 1, 2].map((step) => crate(-1.4 - 0.05 * step, 1.4 + 0.05 * step, GROUND, GROUND + 0.62 * (3 - step), -20.6, -20.05 + 0.5 * step, shade(STONE, 1.02 - 0.05 * step))),
  );
  for (let y = 1.2; !low && y < 2.7; y += 0.72) {
    parts.stone.push(rail(-3.31, 3.31, y, y + 0.03, -20.8, -20.69, shade(STONE, 0.6)));
  }
  parts.matte.push(crate(-2.5, 2.5, 2.95, floor, -25.2, -20.9, shade(WOOD, 1.15)));
  for (const [x, z] of [[-2.1, -21.3], [2.1, -21.3], [-2.1, -24.9], [2.1, -24.9]] as const) {
    parts.matte.push(only(block(x - 0.15, x + 0.15, floor, 7.4, z - 0.15, z + 0.15, shade(WOOD, 0.9)), 'front', 'left', 'right'));
  }
  parts.matte.push(
    only(block(-2.05, 2.05, floor, 7.4, -24.9, -21.5, shade(WOOD, 0.78)), 'left', 'right', 'back'), rail(-2, 2, floor, 7.4, -21.6, -21.5, 0x2a1d14),
    rail(-2.3, 2.3, 6.9, 7.25, -21.32, -21.02, WOOD), slab(-3.4, 3.4, 7.4, 7.62, -19.5, -19.28, WOOD),
  );
  // 格子門：直的細木條。
  for (let x = -1.9; x < 1.95; x += low ? 0.6 : 0.24) {
    parts.matte.push(post(x - 0.045, x + 0.045, floor + 0.9, 6.85, -21.5, -21.4, shade(WOOD, 1.12)));
  }
  parts.matte.push(
    rail(-1.95, 1.95, floor, floor + 0.95, -21.5, -21.38, shade(WOOD, 1.05)), rail(-1.95, 1.95, 5.2, 5.32, -21.5, -21.37, WOOD), post(-0.09, 0.09, floor, 6.9, -21.5, -21.35, WOOD),
  );
  // 前面兩根柱子撐著長長的前簷。
  for (const x of [-2.75, 2.75]) {
    parts.matte.push(post(x - 0.14, x + 0.14, GROUND, 7.5, -19.55, -19.25, WOOD));
    lantern(parts, faces, [x, 6.9, -18.95], { radius: 0.36, height: 0.95, paint: CANDLE, glow: 0.75 }, options.detail);
    parts.matte.push(only(bar([x, 7.12, -19.3], [x, 7.12, -18.9], 0.06, 0x2a2019), 'left', 'right', 'up', 'down'));
  }
  faces.push({ size: [4.6, 1.1], shape: flat([4.6, 1.1], [0, 6.62, -20.98]), paint: curtain, cloth: true, px: 48 });
  roof(shop);
  // 鈴鐺與垂下來的粗繩，一節紅一節白。
  parts.metal.push(tinted(new SphereGeometry(0.27, low ? 6 : 12, low ? 4 : 8), GOLD).translate(0, 7.02, -19.4), rail(-0.27, 0.27, 6.98, 7.05, -19.6, -19.12, shade(GOLD, 0.6)));
  const colors = [0xb3281e, 0xe9e2d0, 0xb3281e, 0xe9e2d0, 0xb3281e];
  colors.forEach((color, index) => {
    parts.matte.push(tube(0.13, 0.13, 0.62, 0, 6.2 - index * 0.62, -19.4, color, low ? 5 : 8));
  });
  parts.matte.push(tube(0.13, 0.24, 0.5, 0, 3.2, -19.4, 0xc9b27c, low ? 5 : 8));
  // 賽錢箱。
  const [front, lid] = [-17.95, GROUND + 1.75];
  parts.matte.push(crate(-1.25, 1.25, GROUND + 0.05, lid, -19.05, front, 0x6a4428), only(block(-1.15, 1.15, lid - 0.1, lid - 0.02, -18.95, front - 0.1, 0x1c130d), 'up'));
  for (let x = -1.05; x < 1.1; x += low ? 0.5 : 0.22) {
    parts.matte.push(only(block(x - 0.05, x + 0.05, lid - 0.06, lid + 0.05, -18.98, front - 0.05, 0x8a6038), 'up', 'left', 'right', 'front'));
  }
  sticker(shop, [1.7, 0.85], flat([1.7, 0.85], [0, GROUND + 0.92, front + 0.02]), offering, 56);
}

// ── 旁邊的東西 ───────────────────────────────────────────────────────────

/** 手水：鑿空的石頭、滿滿的水、竹竿上架著兩支長柄杓。 */
function basin({ parts, low }: Shop, x: number, z: number): void {
  const [left, right, near, far, top] = [x - 1.35, x + 1.35, z + 0.85, z - 0.85, GROUND + 2.05];
  parts.stone.push(
    slab(left, right, GROUND, top - 0.12, far, near, 0x8f8d82),
    slab(left, right, top - 0.12, top, near - 0.24, near, 0x9d9a8f), slab(left, right, top - 0.12, top, far, far + 0.24, 0x9d9a8f),
    slab(left, left + 0.26, top - 0.12, top, far, near, 0x9d9a8f), slab(right - 0.26, right, top - 0.12, top, far, near, 0x9d9a8f),
    disc(1.9, x, GROUND + 0.03, z + 0.4, 0x8f8a7c, low ? 7 : 14),
  );
  parts.enamel.push(only(block(left + 0.26, right - 0.26, top - 0.12, top - 0.04, far + 0.24, near - 0.24, 0x2f4240), 'up'));
  parts.matte.push(rod([left - 0.1, top + 0.06, z + 0.2], [right + 0.1, top + 0.06, z + 0.2], 0.05, 0.05, 0xb9a45c, low ? 4 : 7));
  for (const dx of [-0.5, 0.35]) {
    parts.matte.push(
      rod([x + dx, top + 0.14, z + 0.75], [x + dx + 0.12, top + 0.14, z - 0.35], 0.03, 0.03, 0xc9ad72, low ? 3 : 5),
      tube(0.17, 0.15, 0.22, x + dx + 0.14, top + 0.06, z - 0.5, 0xc09c5c, low ? 5 : 9),
    );
  }
}

/** 一塊一塊掛著的繪馬：五角形的木片、紅繩、狐狸與鳥居的畫、寫著願望的字。 */
const tablets: SignPainter = (pen, w, h) => {
  fillBox(pen, '#4f3826', 0, 0, w, h);
  const rng = createRng(0xe3a);
  for (let row = 0; row < 3; row += 1) {
    for (let index = 0; index < 8; index += 1) {
      const [wide, x, y] = [w * 0.112, w * (0.018 + 0.122 * index + 0.008 * rng()), h * (0.06 + 0.31 * row + 0.03 * rng())];
      const tall = wide * 0.78;
      const tone = ['#d9b987', '#cfae7a', '#e2c798'][Math.floor(rng() * 3)] ?? '#d9b987';
      fillBox(pen, 'rgba(0,0,0,.35)', x + w * 0.006, y + tall * 0.2, wide, tall * 0.95);
      shape(pen, tone, [[x, y + tall * 0.28], [x + wide / 2, y], [x + wide, y + tall * 0.28], [x + wide, y + tall], [x, y + tall]]);
      fillBox(pen, '#b8281c', x + wide * 0.46, y - tall * 0.16, wide * 0.08, tall * 0.26);
      if (rng() < 0.5) {
        fillBox(pen, '#c23a22', x + wide * 0.26, y + tall * 0.42, wide * 0.48, tall * 0.08);
        fillBox(pen, '#c23a22', x + wide * 0.34, y + tall * 0.42, wide * 0.06, tall * 0.46);
        fillBox(pen, '#c23a22', x + wide * 0.6, y + tall * 0.42, wide * 0.06, tall * 0.46);
      } else {
        for (let line = 0; line < 4; line += 1) {
          fillBox(pen, 'rgba(40,30,22,.7)', x + wide * (0.2 + 0.17 * line), y + tall * 0.38, wide * 0.04, tall * (0.3 + 0.2 * rng()));
        }
      }
    }
  }
  fade(pen, [[0, 'rgba(0,0,0,.35)'], [0.2, 'rgba(0,0,0,0)']], 0, 0, w, h);
};
/** 繪馬架：背對著文具店的牆，朝參道。 */
function votiveRack(shop: Shop, x: number, z: number): void {
  turned(shop, 270, [x, 0, z], (side) => {
    const { parts } = side;
    for (const at of [-2.75, 2.75]) {
      parts.matte.push(crate(at - 0.14, at + 0.14, GROUND, 5.7, -0.2, 0.1, WOOD));
    }
    parts.matte.push(
      rail(-2.7, 2.7, 2.3, 5.2, -0.12, -0.02, 0x4f3826), slab(-3.2, 3.2, 5.7, 5.86, -0.75, 0.85, 0x5a4a3a), rail(-2.7, 2.7, 2.1, 2.3, -0.14, 0.05, WOOD),
      rail(-2.7, 2.7, 5.2, 5.4, -0.14, 0.05, WOOD),
    );
    sticker(side, [5.2, 2.8], flat([5.2, 2.8], [0, 3.75, 0.01]), tablets, 52);
  });
}

/** 石燈籠：六角的台座、竿、火袋、大大的笠、頂上的寶珠。 */
function stoneLantern({ parts, low }: Shop, x: number, z: number): void {
  const sides = low ? 6 : 12;
  const ring = (
    top: number, bottom: number, y: number, high: number, tone = 1, count = 6,
  ): BufferGeometry => tube(top, bottom, high, 0, y, 0, shade(0x9c998d, tone), count).rotateY(0.4).translate(x, 0, z);
  parts.stone.push(
    ring(0.86, 0.95, GROUND, 0.42, 0.95), ring(0.42, 0.86, GROUND + 0.42, 0.28, 1.04), ring(0.3, 0.36, GROUND + 0.7, 1.9, 1, sides), ring(0.74, 0.32, GROUND + 2.6, 0.32, 0.9),
    ring(0.74, 0.74, GROUND + 2.92, 0.2),
    ring(0.46, 0.46, GROUND + 3.12, 0.82, 0.92), ring(1.02, 0.98, GROUND + 3.94, 0.14, 0.86), ring(0.24, 1.02, GROUND + 4.08, 0.55, 1.05),
    ring(0.17, 0.12, GROUND + 4.63, 0.16, 0.95, sides), ring(0.02, 0.19, GROUND + 4.79, 0.36, 1, sides),
  );
  parts.stone.push(only(block(x - 0.7, x + 0.7, GROUND + 3.94, GROUND + 3.96, z - 0.7, z + 0.7, 0x6f6c62), 'down'));
  // 火袋的窗。
  for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
    parts.matte.push(panel(-0.17, 0.17, GROUND + 3.28, GROUND + 3.78, 0.43, 0x24211c).rotateY(turn).translate(x, 0, z));
  }
}

/** 一段樹幹或樹枝：沿著曲線一圈一圈，粗細由頭到尾一段一段給；樟樹皮一條一條直的深溝，溝裡暗。 */
function bough(points: readonly Point[], radii: readonly number[], rng: () => number, low: boolean): BufferGeometry {
  const [sides, steps] = [low ? 5 : Math.round(10 + 9 * Math.min(1, radii[0] ?? 1)), low ? points.length : points.length * 5];
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const shape = new TubeGeometry(curve, steps, 1, sides, false);
  const position = shape.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const [bark, middle, corner] = [new Color(0x6f6152), new Vector3(), new Vector3()];
  // 每一條溝有自己的深淺，順著樹幹慢慢變。
  const grooves = Array.from({ length: sides }, () => rng());
  for (let index = 0; index < position.count; index += 1) {
    const [ring, side] = [Math.floor(index / (sides + 1)), (index % (sides + 1)) % sides];
    const along = (ring / steps) * (radii.length - 1);
    const [from, to] = [radii[Math.floor(along)] ?? 1, radii[Math.ceil(along)] ?? 1];
    const depth = low ? 0 : (side % 2) * (0.45 + 0.55 * Math.sin((grooves[side] ?? 0) * 40 + ring * 0.8) ** 2);
    const radius = (from + (to - from) * (along % 1)) * (1 - 0.13 * depth);
    curve.getPointAt(ring / steps, middle);
    corner.fromBufferAttribute(position, index).sub(middle).multiplyScalar(radius).add(middle);
    position.setXYZ(index, corner.x, corner.y, corner.z);
    const tone = 1.08 - 0.5 * depth + 0.16 * ((grooves[side] ?? 0) - 0.5);
    colors.set([bark.r * tone, bark.g * tone, bark.b * tone], index * 3);
  }
  shape.setAttribute('color', new BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  return shape;
}

/** 御神木：一棵老樟樹。樹幹分成兩股，圍著注連繩；葉子一團一團，最低的也在巷子上方 14 ft 以上。 */
function camphor(shop: Shop, x: number, z: number): void {
  const { parts, low } = shop;
  const rng = createRng(0xca3f);
  const branch = (points: readonly Point[], ...radii: number[]): void => {
    parts.matte.push(bough(points.map(([dx, y, dz]): Point => [x + dx, y, z + dz]), radii, rng, low));
  };
  branch(
    [[0, GROUND - 0.2, 0], [0.05, 1.4, 0.05], [0.1, 3.4, 0.1], [-0.05, 6, 0.3], [-1.1, 9.4, 0.5], [-1.9, 12.8, 0.6], [-1.8, 15.6, 2.2], [-1.4, 18.4, 4.6]], 1.95, 1.4, 1.24, 1.12,
    0.78, 0.55, 0.4, 0.24,
  );
  branch([[0, 4.6, 0.2], [0.7, 7.4, 0.7], [1.6, 11, 1.5], [2.1, 14, 3.6], [2.6, 17, 6]], 0.9, 0.82, 0.62, 0.44, 0.26);
  branch([[1.3, 10, 1.2], [2.7, 13, 0.8], [4.8, 16.6, -0.4]], 0.52, 0.4, 0.22);
  branch([[-1.7, 11.6, 0.6], [-2.2, 15, -1.2], [-2.1, 18.6, -3.8]], 0.5, 0.36, 0.2);
  branch([[2, 13.4, 3], [0.9, 16, 5.4], [0.2, 17.4, 9]], 0.36, 0.26, 0.14);
  // 根：往外爬的幾條。
  for (const turn of low ? [] : [0.3, 1.5, 2.6, 3.9, 5.1]) {
    branch(
      [
        [0.7 * Math.cos(turn), 1.7, 0.7 * Math.sin(turn)], [1.5 * Math.cos(turn), 0.85, 1.5 * Math.sin(turn)],
        [2.9 * Math.cos(turn + 0.2), GROUND - 0.12, 2.9 * Math.sin(turn + 0.2)],
      ],
      0.62, 0.42, 0.12,
    );
  }
  // 葉團：[往北、多高、往街上、半徑]；靠巷子的最多伸出去 1 m。
  const crown: readonly (readonly [number, number, number, number])[] = [
    [2.6, 17.8, 8.6, 4], [-1.6, 18.6, 7.4, 4.1], [5.8, 18.2, 4.6, 4.2], [0.8, 21.6, 5.2, 4.8], [4.4, 21.8, 0.6, 4.6], [-2.8, 21.2, 1, 4.4], [6.8, 17.6, -0.8, 3.8],
    [-2.4, 17.8, -3.8, 4],
    [2.4, 24.6, 2.2, 4.4], [2.2, 19.4, -4.6, 4.3], [0.2, 17.2, 10.6, 3.3], [3.8, 24, 5.4, 3.8], [5.4, 19.4, 8.2, 3.2], [-1.4, 24, -1.8, 3.8],
  ];
  for (const [dx, y, dz, radius] of crown) {
    const leaf = new Color([0x66803a, 0x74913f, 0x587433, 0x7f9a48][Math.floor(rng() * 4)] ?? 0x66803a);
    const clump = createLeafCluster(rng, low ? { cards: 28, cardSize: 0.74, clumps: 4 } : { cards: 210, cardSize: 0.25, clumps: 7 });
    parts.leaves.push(repaint(clump, leaf).scale(radius, radius * 0.72, radius).translate(x + dx, y, z + dz));
  }
  // 樹幹上的注連繩與白紙。
  const rings = low ? 8 : 16;
  for (let step = 0; step < rings; step += 1) {
    const on = (index: number): Point => [
      x + 0.05 + 1.3 * Math.cos((index / rings) * Math.PI * 2), 4.5 - 0.1 * Math.sin((index / rings) * Math.PI * 2), z + 0.2 + 1.3 * Math.sin((index / rings) * Math.PI * 2),
    ];
    parts.matte.push(rod(on(step), on(step + 1), 0.15, 0.15, shade(0xc9b27c, step % 2 === 0 ? 1 : 0.88), low ? 4 : 6, 0.03));
  }
  for (const dx of [-0.7, 0, 0.7]) {
    parts.matte.push(paperStreamer(x + dx, 4.4, z + 1.62 - 0.4 * dx * dx, 0.8));
  }
}

/** 後面的水泥磚圍牆、靠著牆的竹掃帚，牆後面是另一條街的房子的背面。 */
function backdrop(shop: Shop): void {
  const { parts, low } = shop;
  const [top, wall] = [11.15, 0xa39d90];
  parts.stone.push(only(block(-HALF, HALF, 0, top, BACK - 0.5, BACK, wall), 'front', 'up'), slab(-HALF, HALF, top, top + 0.22, BACK - 0.62, BACK + 0.12, 0x8d877a));
  for (let y = GROUND + 0.62; !low && y < top; y += 0.655) {
    parts.stone.push(panel(-HALF, HALF, y, y + 0.03, BACK + 0.012, shade(wall, 0.72)));
  }
  parts.stains.push(stain(0, 2 * HALF - 1, top, low ? 8 : 20, 6, BACK, 81));
  const [plaster, from, deep, high] = [0xb7b0a2, BACK - 0.8, 15.6, 22.4];
  parts.stucco.push(only(block(-HALF, HALF, 0, high, from - deep, from, plaster), 'front', 'left', 'right', 'back'));
  parts.trim.push(
    block(-HALF - 0.1, HALF + 0.1, high, high + 0.2, from - 0.7, from + 0.15, 0x8f938f),
    block(-HALF - 0.1, HALF + 0.1, high, high + 0.2, from - deep - 0.1, from - deep + 0.7, 0x8f938f),
  );
  parts.stone.push(only(block(-HALF, HALF, high - 0.3, high - 0.2, from - deep, from, 0x8f988f), 'up'));
  turned(shop, 180, [0, 0, from], (side) => {
    aluWindow(side, { hole: [-10.6, -6.4, 13.4, 17.6], pane: lace }, ALU, true);
    aluWindow(side, { hole: [-1.8, 0.6, 14.4, 17.2], pane: frosted }, ALU, true);
    aluWindow(side, { hole: [6, 11, 13.4, 17.6], pane: lace }, ALU, true);
    wallUnit(side, 3.4, 12.6, 5);
    wallPipe(side, 13.6, [10, high - 0.2], 0x8b8778);
    wallPipe(side, -3.6, [10, high - 0.2], 0x8b8778);
    vent(side, 1.8, 18.8, 83);
    weathered(side, [-HALF + 0.3, HALF - 0.3], high, 6, 82);
  });
  // 竹掃帚。
  if (!low) {
    parts.matte.push(
      rod([7.6, 2, BACK + 0.62], [7.3, 5.6, BACK + 0.14], 0.045, 0.04, 0xb9a45c, 5), rod([7.75, GROUND, BACK + 0.85], [7.6, 2.1, BACK + 0.6], 0.42, 0.07, 0x7a6038, 8),
    );
  }
}

/** 空地後半的東西；thin 是擋住車的時候會淡掉的那一組：石燈籠與樹。 */
export function shrineHall(shop: Shop, thin: Shop): void {
  hall(shop);
  basin(shop, 9.2, -9);
  votiveRack(shop, 13.7, -16.6);
  backdrop(shop);
  stoneLantern(thin, 7.6, -3.7);
  camphor(thin, -9.9, -18.2);
}
