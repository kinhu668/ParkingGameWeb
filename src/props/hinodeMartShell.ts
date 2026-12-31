// 「ひのでマート」的外殼：兩側與背面的外牆板、屋頂與三組冷氣室外機，牆邊的電表、落水管、通風罩，西邊的後門、東邊進貨的鐵捲門。
import { arc, bent } from './alleyKit';
import { createRng } from '../core/rng';
import { glowing } from './interiorKit';
import { outdoorUnit } from './japanKit';
import { flat, type SignFace } from './japanSigns';
import { BAND, evenly, onWall, STORE, type Spot } from './hinodeMartKit';
import { delivery, engineOff } from './hinodeMartSigns';
import { bar, block, only, shade, type Point } from './partShapes';
import { disc, downspout, electricalBox, panel, roofVent, stain, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

type Detail = BuildingOptions['detail'];
const [WALL, PLINTH, COPING, DOOR] = [0xd9d3c4, 0x97948b, 0x3b3f42, 0x9aa09c];
const PLINTH_TOP = 0.85;
/** 側牆自己的座標：中間在 z = −19，正面那一端是 19 − 2.62（再過去是磁磚）。 */
const SIDE = { middle: -19, half: 19, tile: 16.4 } as const;

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 60 公分寬的外牆板：每一片的顏色差一點點，板縫、牆腳的墩、壓頂底下流下來的水痕。 */
function cladding(parts: Parts, [from, to]: Spot, detail: Detail, seed: number): void {
  const rng = createRng(seed);
  const joints = evenly(from, to, 1.97);
  const sheets = detail === 'low' ? [from, to] : joints;
  parts.stucco.push(
    ...sheets.slice(1).map((x, index) => panel(sheets[index] ?? x, x, 0, STORE.top, 0, shade(WALL, 0.95 + 0.07 * rng()))),
    ...joints.slice(1, -1).map((x) => panel(x - 0.022, x + 0.022, PLINTH_TOP, STORE.top, 0.02, shade(WALL, 0.62))),
  );
  parts.stone.push(only(block(from, to, -0.12, PLINTH_TOP, -0.2, 0.06, PLINTH), 'front', 'up', 'left', 'right'));
  for (let x = from + 2.4; x < to - 2; x += 5 + 5 * rng()) {
    parts.stains.push(stain(x, 2.6, STORE.top - 0.05, 5, (detail === 'low' ? 0.6 : 1) * (2 + 4 * rng()), 0.01, Math.round(seed + x * 37)));
  }
  for (let x = from + 1.2; x < to - 1; x += 4 + 3 * rng()) {
    parts.stains.push(stain(x, 1.6, PLINTH_TOP, detail === 'low' ? 1 : 3, 0.8, 0.035, Math.round(seed + x * 53)));
  }
}

/** 不鏽鋼的圓形通風罩，底下一道油痕。 */
function hood(parts: Parts, x: number, y: number, radius: number, detail: Detail): void {
  const sides = detail === 'low' ? 8 : 18;
  parts.metal.push(
    tube(radius, radius, 0.3, 0, 0, 0, 0xb5b8b5, sides).rotateX(Math.PI / 2).translate(x, y, 0.15),
    disc(radius, 0, 0, 0, 0xc2c5c2, sides).rotateX(Math.PI / 2).translate(x, y, 0.3),
    panel(x - radius * 0.72, x + radius * 0.72, y - radius * 0.62, y - radius * 0.1, 0.31, 0x3b3e3e),
  );
  parts.stains.push(stain(x, radius * 1.4, y - radius, 3, 3.2, 0.012, Math.round(x * 91 + y)));
}

/** 灰色的鋼門：門框、小窗、把手、門檻；上面一片小雨遮與一盞燈。 */
function steelDoor(parts: Parts, x: number, detail: Detail): void {
  const [half, top] = [1.45, 6.9];
  parts.trim.push(
    only(block(x - half - 0.16, x + half + 0.16, 0, top + 0.16, 0, 0.12, shade(DOOR, 0.85)), 'front', 'left', 'right', 'up'),
    only(block(x - half, x + half, 0.08, top, 0.12, 0.15, DOOR), 'front', 'left', 'right', 'up'),
    only(block(x - 2.1, x + 2.1, 7.7, 7.84, 0, 1, 0x8d9290), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.enamel.push(panel(x - 0.32, x + 0.32, 4.5, 5.9, 0.17, 0x56646a));
  parts.steel.push(
    only(block(x + 1, x + 1.22, 3.1, 3.55, 0.15, 0.2, 0xc8caca), 'front', 'left', 'right', 'up'),
    bar([x + 1.12, 3.32, 0.32], [x + 0.72, 3.32, 0.32], 0.07, 0xc8caca),
  );
  parts.trim.push(only(block(x + 1.9, x + 2.5, 6.6, 7, 0, 0.26, 0xe2e1da), 'front', 'left', 'right', 'up', 'down'));
  if (detail === 'high') {
    // 兩片鉸鏈、門邊的對講機。
    parts.metal.push(...[1, 5.9].map((y) => only(block(x - half - 0.05, x - half + 0.05, y, y + 0.45, 0.15, 0.19, 0x868b88), 'front', 'left', 'right')));
    parts.trim.push(only(block(x + 1.9, x + 2.25, 4.3, 4.9, 0, 0.1, 0xd8d8d2), 'front', 'left', 'right', 'up'));
    parts.enamel.push(panel(x + 1.99, x + 2.16, 4.66, 4.8, 0.115, 0x202426));
  }
}

/** 進貨的鐵捲門：一片一片的鋼葉、兩旁的軌道、上面的捲箱。 */
function rollerDoor(parts: Parts, x: number, detail: Detail): void {
  const [half, top] = [3.7, 7.9];
  const slat = detail === 'low' ? 0.66 : 0.27;
  const paint = 0xbfc3bd;
  for (let y = 0.12; y < top - 0.05; y += slat) {
    // 每一片葉子上緣往裡斜：陽光下一道一道的影子。
    parts.metal.push(
      only(block(x - half, x + half, y + slat * 0.16, y + slat, 0, 0.07, paint), 'front', 'down'),
      panel(x - half, x + half, y, y + slat * 0.16, 0.03, shade(paint, 0.55)),
    );
  }
  parts.trim.push(
    ...[-1, 1].map((side) => only(block(x + side * (half + 0.12) - 0.13, x + side * (half + 0.12) + 0.13, 0, top, 0, 0.17, 0x9a9f9b), 'front', 'left', 'right')),
    only(block(x - half - 0.3, x + half + 0.3, top, top + 0.95, 0, 0.72, 0xc9ccc6), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - half, x + half, 0.02, 0.2, 0.05, 0.13, 0x858a86), 'front', 'up'),
  );
  parts.stains.push(stain(x, 6, top + 0.9, 5, 1, 0.73, 611), stain(x, 6.4, 1.6, detail === 'low' ? 3 : 8, 1.4, 0.075, 612));
}

function westWall(parts: Parts, faces: SignFace[], detail: Detail): void {
  onWall(parts, -Math.PI / 2, -STORE.half, SIDE.middle, (side) => {
    cladding(side, [-SIDE.half, SIDE.tile], detail, 4100);
    downspout(side, 7.4, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    downspout(side, -17.8, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    steelDoor(side, 1.6, detail);
    electricalBox(side, -3.1, 3.6, 0, 9.4, 'elbow');
    electricalBox(side, -4.6, 3.6, 0, 9.4, 'elbow');
    // 廁所的高窗：毛玻璃、鋁框。
    side.trim.push(only(block(-9.4, -6.8, 6.3, 7.9, 0, 0.12, 0xb8bcbb), 'front', 'left', 'right', 'up', 'down'));
    side.enamel.push(panel(-9.2, -8.15, 6.5, 7.7, 0.14, 0x9fb0b2), panel(-8.05, -7, 6.5, 7.7, 0.14, 0x97a9ac));
    side.stains.push(stain(-8.1, 2, 6.3, 4, 3.4, 0.012, 77));
    hood(side, 4.9, 8.5, 0.32, detail);
    hood(side, -11.4, 8.3, 0.42, detail);
    outdoorUnit(side, [-9.6, -0.1, 0], 180, detail);
    outdoorUnit(side, [-13.2, -0.1, 0], 180, detail, 0xd3d0c5);
    side.stone.push(...[-9.6, -13.2].map((x) => only(block(x - 1.5, x + 1.5, -0.18, -0.08, 0.1, 1.55, 0xa19e95), 'front', 'left', 'right', 'up')));
    side.trim.push(only(block(10.62, 13.38, 4.62, 6.28, 0, 0.06, 0xd3d6d6), 'front', 'left', 'right', 'up', 'down'));
  });
  faces.push({ size: [2.7, 1.6], shape: flat([2.7, 1.6], [-STORE.half - 0.08, 5.45, SIDE.middle + 12], 270), paint: engineOff, px: 72 });
}

function eastWall(parts: Parts, faces: SignFace[], detail: Detail): void {
  onWall(parts, Math.PI / 2, STORE.half, SIDE.middle, (side) => {
    // 這一面往看的人的右手邊是店的背後：磁磚在左端。
    cladding(side, [-SIDE.tile, SIDE.half], detail, 4200);
    downspout(side, -8.2, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    downspout(side, 17.8, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    rollerDoor(side, -3, detail);
    hood(side, 3.6, 8.6, 0.42, detail);
    hood(side, 9.4, 8.2, 0.32, detail);
    electricalBox(side, 5.2, 3.4, 0, 9.2, 'elbow');
    outdoorUnit(side, [9.2, -0.1, 0], 180, detail);
    side.stone.push(only(block(7.7, 10.7, -0.18, -0.08, 0.1, 1.55, 0xa19e95), 'front', 'left', 'right', 'up'));
    side.trim.push(only(block(1.1, 2.9, 4.4, 5.8, 0, 0.05, 0xd3d6d6), 'front', 'left', 'right', 'up', 'down'));
  });
  faces.push({ size: [1.75, 1.35], shape: flat([1.75, 1.35], [STORE.half + 0.07, 5.1, SIDE.middle - 2], 90), paint: delivery, px: 64 });
}

function backWall(parts: Parts, detail: Detail): void {
  onWall(parts, Math.PI, 0, STORE.back, (side) => {
    cladding(side, [-STORE.half, STORE.half], detail, 4300);
    downspout(side, -27, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    downspout(side, 12, 0, STORE.top - 0.1, 0xbdb9ad, detail);
    steelDoor(side, -8, detail);
    for (const x of [-21, -17.6, 4.6, 8]) {
      outdoorUnit(side, [x, -0.1, 0], 180, detail, x < 0 ? 0xdcd9cd : 0xcfccc0);
    }
    side.stone.push(...[[-22.8, -15.8], [2.8, 9.8]].map(([x0 = 0, x1 = 0]) => only(block(x0, x1, -0.18, -0.08, 0.1, 1.55, 0xa19e95), 'front', 'left', 'right', 'up')));
    hood(side, 18, 8.4, 0.45, detail);
    hood(side, 21, 8.4, 0.45, detail);
    electricalBox(side, 24.5, 3.6, 0, 9.4, 'elbow');
  });
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

/** 防水層、女兒牆的內側、側面與背面的壓頂（正面與店招上面的在 hinodeMartFront.ts）。 */
function roof(parts: Parts, detail: Detail): void {
  const { half, back, top, deck } = STORE;
  const [inner, far, near] = [half - 0.65, back + 0.65, -0.6];
  const [membrane, lining] = [0x9da39b, 0x868b84];
  // 防水布一捲一捲地鋪，每一捲新舊差一點，接縫是深的。
  const rolls = evenly(-inner, inner, detail === 'low' ? 14 : 6.4);
  parts.gravel.push(
    ...rolls.slice(1).map((x, index) => only(block(rolls[index] ?? x, x, deck - 0.1, deck, far, near, shade(membrane, [1, 0.93, 1.04, 0.96, 1.01][index % 5] ?? 1)), 'up')),
    ...rolls.slice(1, -1).map((x) => only(block(x - 0.12, x + 0.12, deck, deck + 0.03, far, near, shade(membrane, 0.78)), 'up')),
    only(block(-inner - 0.1, -inner, deck, top, far, near, lining), 'right'),
    only(block(inner, inner + 0.1, deck, top, far, near, lining), 'left'),
    only(block(-inner, inner, deck, top, far - 0.1, far, lining), 'front'),
    only(block(-inner, inner, deck, top, near, near + 0.1, lining), 'back'),
  );
  // 上屋頂的方蓋，與廚房、廁所的通風管。
  parts.metal.push(
    block(21.2, 24.2, deck, deck + 0.75, -31.4, -28.4, 0xa9aca6),
    only(block(21.05, 24.35, deck + 0.75, deck + 0.87, -31.55, -28.25, 0xb9bcb6), 'front', 'back', 'left', 'right', 'up'),
  );
  for (const [x, z, radius] of [[-26, -9, 0.32], [6.4, -13.4, 0.42], [24.6, -10.5, 0.32], [8.4, -32.5, 0.3]] as const) {
    roofVent(parts, x, deck, z, radius, detail);
  }
  const tail = BAND.front - BAND.long - 0.1;
  const cap = [top, top + 0.27] as const;
  parts.trim.push(
    ...[-1, 1].map((side) => only(
      block(Math.min(side * (half + 0.12), side * (half - 0.7)), Math.max(side * (half + 0.12), side * (half - 0.7)), ...cap, back - 0.12, tail, COPING),
      'left', 'right', 'up', 'down',
    )),
    only(block(-half + 0.7, half - 0.7, ...cap, back - 0.12, back + 0.7, COPING), 'front', 'back', 'up', 'down'),
  );
}

/** 一組兩台、往上吹的室外機，站在鋼架上：檢修門、一格一格的散熱片、頂上的風扇與護網。 */
function roofUnits(parts: Parts, x: number, z: number, detail: Detail): void {
  const [low, high, deep, wide] = [STORE.deck + 0.95, STORE.deck + 5.05, 1.3, 3.36];
  const [body, fin] = [0xc6c7bf, 0x5a5f5f];
  parts.metal.push(
    ...[-1, 1].flatMap((side) => [
      only(block(x - 3.9, x + 3.9, low - 0.3, low, z + side * 0.95 - 0.12, z + side * 0.95 + 0.12, 0x8f9490), 'front', 'back', 'left', 'right', 'down'),
      ...[-3.4, 0, 3.4].map((dx) => only(
        block(x + dx - 0.12, x + dx + 0.12, STORE.deck, low - 0.3, z + side * 0.95 - 0.12, z + side * 0.95 + 0.12, 0x8f9490), 'front', 'back', 'left', 'right',
      )),
    ]),
  );
  for (const [index, cx] of [x - 1.76, x + 1.76].entries()) {
    const tone = shade(body, 1 - 0.05 * index);
    const [x0, x1] = [cx - wide / 2, cx + wide / 2];
    parts.metal.push(
      block(x0, x1, low, high, z - deep, z + deep, tone),
      only(block(x0 - 0.04, x1 + 0.04, high - 0.14, high + 0.03, z - deep - 0.04, z + deep + 0.04, shade(tone, 1.06)), 'front', 'back', 'left', 'right', 'up'),
    );
    // 散熱片：正面上半、兩側與背面都看得到深色的鰭片，外面一格一格的護網。
    const mid = low + 1.75;
    const grille = (half: number, y0: number, y1: number, place: (piece: ReturnType<typeof panel>) => ReturnType<typeof panel>): void => {
      parts.matte.push(place(panel(-half, half, y0, y1, 0.02, fin)));
      if (detail === 'low') {
        // 遠的時候護網只剩幾道淺線。
        parts.metal.push(...evenly(y0, y1, 0.8).slice(1, -1).map((y) => place(panel(-half, half, y - 0.08, y + 0.08, 0.05, shade(tone, 0.8)))));
        return;
      }
      for (const y of evenly(y0, y1, 0.21)) {
        parts.metal.push(place(only(block(-half, half, y - 0.018, y + 0.018, 0.02, 0.06, shade(tone, 0.92)), 'front', 'up', 'down')));
      }
      for (const at of evenly(-half, half, 0.7)) {
        parts.metal.push(place(only(block(at - 0.022, at + 0.022, y0, y1, 0.02, 0.07, tone), 'front', 'left', 'right')));
      }
    };
    grille(wide / 2 - 0.18, mid, high - 0.3, (piece) => piece.translate(cx, 0, z + deep));
    grille(wide / 2 - 0.18, low + 0.3, high - 0.3, (piece) => piece.rotateY(Math.PI).translate(cx, 0, z - deep));
    for (const side of [-1, 1]) {
      grille(deep - 0.16, low + 0.3, high - 0.3, (piece) => piece.rotateY((side * Math.PI) / 2).translate(cx + side * (wide / 2), 0, z));
    }
    // 正面下半的檢修門與門縫、小小的銘牌。
    parts.metal.push(
      ...[x0 + 0.1, cx + 0.5, x1 - 0.13].map((at) => panel(at, at + 0.03, low + 0.1, mid - 0.08, z + deep + 0.012, shade(tone, 0.6))),
      panel(x0 + 0.1, x1 - 0.1, mid - 0.09, mid - 0.06, z + deep + 0.012, shade(tone, 0.6)),
      panel(cx + 0.72, cx + 1.22, low + 1.1, low + 1.4, z + deep + 0.014, 0x7d8486),
    );
    const sides = detail === 'low' ? 10 : 26;
    parts.metal.push(tube(1.12, 1.16, 0.26, cx, high + 0.03, z, shade(tone, 0.95), sides), disc(1.12, cx, high + 0.09, z, 0x1e2223, sides));
    for (const radius of detail === 'low' ? [] : [0.28, 0.56, 0.84, 1.1]) {
      parts.metal.push(pipe(arc(0, 0, 0, radius, 0, 345, 15), 0.018, 0x9da2a0, 3, 'joined').rotateX(Math.PI / 2).translate(cx, high + 0.27, z));
    }
    for (const turn of [0, 1, 2]) {
      parts.metal.push(only(block(-1.12, 1.12, 0, 0.03, -0.025, 0.025, 0x9da2a0), 'up', 'front', 'back').rotateY((turn * Math.PI) / 3).translate(cx, high + 0.27, z));
    }
  }
  // 包著白色保溫帶的冷媒管，走到屋頂上的小穿牆箱。
  const sides = detail === 'low' ? 5 : 8;
  const box = [x + 5.2, z - 0.9] as const;
  for (const lane of [0, 1]) {
    const from: Point = [x + 3.44, low + 0.55 + 0.4 * lane, z - 0.7 - 0.35 * lane];
    parts.matte.push(pipe(
      bent(
        [from, [x + 4.2, from[1], from[2]], [x + 4.2, STORE.deck + 0.42 + 0.3 * lane, from[2]], [box[0], STORE.deck + 0.42 + 0.3 * lane, from[2]]], 0.3,
        detail === 'low' ? 1 : 3,
      ),
      0.12, 0xd9d6ca, sides, 'open',
    ));
  }
  parts.stone.push(only(block(box[0] - 0.1, box[0] + 1.3, STORE.deck, STORE.deck + 1.3, box[1] - 0.8, box[1] + 0.8, 0xaeaba0), 'front', 'back', 'left', 'right', 'up'));
}

export function storeShell(parts: Parts, faces: SignFace[], { detail }: BuildingOptions): void {
  roof(parts, detail);
  westWall(parts, faces, detail);
  eastWall(parts, faces, detail);
  backWall(parts, detail);
  for (const [x, z] of [[-20.35, -22], [-2.35, -26], [15.65, -20]] as const) {
    roofUnits(parts, x, z, detail);
  }
  // 後門上的燈：白天是關的，只看得到燈罩。
  parts.inside.push(glowing(only(block(-STORE.half - 0.29, -STORE.half - 0.27, 6.66, 6.94, -15.45, -14.95, 0xffffff), 'left'), [0.75, 0.74, 0.7]));
}
