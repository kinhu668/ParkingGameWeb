// 3-2 磚造車庫的南邊：出口與入口的車道、捲起來的鐵門、儲藏室的木板拉門、候車室的門窗、街上看到的正面。單位是英尺，y = 0 是地面。
// 車道兩邊與 z = 50 的牆，車都到得了：6 ft 以下最多凸出 0.05 ft。
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { AlleyParts } from './alleyKit';
import { timber } from './backyardHouses';
import { archBricks, at, BLACK_IRON, BRICK, brickFace, coated, dado, dadoRows, frosted, hang, looked, mottle, oldTone, reveal, roundel, SIDES, spandrel, STONE, wallFaces, type Arch, type Frame, type Look, type Patch } from './brickGarageKit';
import { CEILING, CUT, DOORWAYS, FRONT, LEFT, LINTEL, LINTELS, RIGHT, ROOF, WAITING_ROOM, WALLS } from './brickGarageLayout';
import { rolledHood } from './brickGarageShop';
import { marks } from './brickGarageWalls';
import { block, only, shade } from './partShapes';
import { lettering } from './signLetters';
import { gooseneck, panel, tube, type BuildingOptions } from './storefrontKit';

/** z = 50 那一面：儲藏室與候車室朝車庫的牆。 */
const INNER: Frame = { plane: 'z', at: 50, side: -1 };
/** 朝街的正面砌的是壓得實的紅磚，兩旁與裡面才是普通磚。 */
const STREET = { plane: 'z', at: FRONT, side: 1, clay: 0x74402f } as const satisfies Frame;
/** 儲藏室拉門後面淺淺凹進去的一格：門掛在裡面，不會凸出牆面。 */
const RECESS = { x0: -44.6, x1: -28.8, y1: 8.75, depth: 0.3 } as const;
/** 拉門上面一盞亮著的鵝頸燈：西南角離天窗最遠。 */
export const DOOR_LAMP = { x: -33.2, y: 9.7 } as const;
/** 候車室：朝車庫的窗與門、朝街的拱窗。 */
const { window: WINDOW, door: DOOR, street: STREET_ARCH } = WAITING_ROOM;
const WARM = [1.15, 0.8, 0.42] as const;

/** 房間裡面一路刷到屋頂的白磚，腳邊與頂上髒一點。 */
const limewash: Look = (u, y) => [oldTone(u, y), 0.95 - 0.16 * mottle(u / 3, y / 2), 0.08 + 0.3 * Math.max(0, 1 - y) + 0.3 * Math.max(0, (y - 13) / 6.5)];
/** 街上的灰塵；天花板下面的煤煙只在裡面。 */
const street: Look = (u, y) => [oldTone(u, Math.min(y, 13)), 0, 0.32 + 0.25 * Math.max(0, 1 - y / 1.5)];

const inside = (plane: 'x' | 'z', level: number, side: 1 | -1): Frame => ({ plane, at: level, side });
/** 兩個房間裡面的八面牆：[哪一面、從、到]。 */
const ROOM_FACES = [[LEFT, -28], [-10, 27]].flatMap(([from = 0, to = 0]) => [[inside('z', 52, 1), from, to], [inside('z', 67, -1), from, to], [inside('x', from, 1), 52, 67], [inside('x', to, -1), 52, 67]] as const);

/** 牆的下半截：[哪一面、從、到、樣子、挖掉的洞]。 */
function lowerFaces(parts: AlleyParts, detail: BuildingOptions['detail']): void {
  const openings: readonly Patch[] = [
    [RECESS.x0, RECESS.x1, 0, RECESS.y1],
    [WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y1],
    [DOOR.x0, DOOR.x1, 0, DOOR.y1],
  ];
  const arch: Patch = [STREET_ARCH.x0, STREET_ARCH.x1, STREET_ARCH.base, STREET_ARCH.crown + 0.05];
  for (const [frame, from, to, look, holes = []] of [
    [INNER, LEFT, -26, dado, openings],
    [INNER, -12, 29, dado, openings],
    [INNER, 42, RIGHT, dado],
    [inside('x', -26, 1), 50, FRONT, dado],
    [inside('x', -12, -1), 50, FRONT, dado],
    [inside('x', 29, 1), 50, FRONT, dado],
    [inside('x', 42, -1), 50, FRONT, dado],
    ...ROOM_FACES.map(([frame, from, to]) => [frame, from, to, limewash, from !== -10 ? [] : frame.at === 52 ? openings : frame.at === 67 ? [arch] : []] as const),
    // 街上看到的正面。
    [STREET, -50, -26, street],
    [STREET, -12, 29, street, [arch]],
    [STREET, 42, 45, street],
  ] as const satisfies readonly (readonly [Frame, number, number, Look, (readonly Patch[])?])[]) {
    parts.brick.push(brickFace(frame, [from, to], [0, CUT], look, 'low', { cuts: [[], look === dado ? dadoRows(detail) : []], holes }));
  }
}

/** 方洞的四周：側面、上緣、窗台，往牆裡 depth 深。 */
function squareReveal(parts: AlleyParts, frame: Frame, { x0, x1, y0, y1 }: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }, depth: number): void {
  parts.brick.push(
    looked(
      frame,
      [
        [[x0, y0], [x0, y0, -depth], [x0, y1, -depth], [x0, y1]],
        [[x1, y0, -depth], [x1, y0], [x1, y1], [x1, y1, -depth]],
        [[x0, y1, -depth], [x1, y1, -depth], [x1, y1], [x0, y1]],
      ],
      (u, y) => [0.7 * oldTone(u, y), y < 4 ? 0.8 : 0, 0.1],
    ),
  );
}

/** 儲藏室：一扇木板拉門，掛在鐵軌上，關著。 */
function slidingDoor(parts: AlleyParts, low: boolean, rng: Rng): void {
  const { x0, x1, y1, depth } = RECESS;
  const back: Frame = { ...INNER, at: INNER.at + depth };
  parts.brick.push(brickFace(back, [x0, x1], [0, y1], dado, 'low', { cuts: [[], dadoRows('low')] }));
  // 四周包著鐵框：這一圈太淺，畫成磚會變成一格一格的。
  const z = INNER.at;
  parts.trim.push(
    only(block(x0 - 0.1, x0, 0, y1, z, z + depth, BLACK_IRON), 'right'),
    only(block(x1, x1 + 0.1, 0, y1, z, z + depth, BLACK_IRON), 'left'),
    only(block(x0, x1, y1, y1 + 0.1, z, z + depth, BLACK_IRON), 'down'),
  );
  hang(parts, INNER, (x0 + x1) / 2, (side) => {
    const half = (x1 - x0) / 2;
    const [green, face] = [0x4a5f51, -0.12];
    // 門板靠左邊那一半；直的木板，三道橫檔。板縫後面是暗的。
    const [left, right, wide] = [-half + 0.5, -half + 8.3, low ? 1.3 : 0.65];
    side.matte.push(panel(left, right, 0.12, 8.05, -depth + 0.03, 0x0e0c0a));
    for (let x = left; x < right - 0.1; x += wide) {
      side.wood.push(timber([x + 0.012, x + wide - 0.012], [0.12, 8.05], [-depth + 0.04, face], shade(green, 0.9 + 0.2 * rng()), rng, 'front', 'left', 'right', 'up'));
    }
    for (const y of [0.6, 3.9, 7.1]) {
      side.wood.push(timber([left + 0.05, right - 0.05], [y, y + 0.55], [face, face + 0.09], shade(green, 0.86), rng, 'front', 'up', 'down', 'left', 'right'));
    }
    side.trim.push(
      only(block(-half + 0.1, half - 0.1, 8.32, 8.52, -depth + 0.02, -0.06, BLACK_IRON), 'front', 'up', 'down'),
      ...[left + 1, right - 1].flatMap((x) => [
        only(block(x - 0.09, x + 0.09, 7.2, 8.42, face + 0.02, -0.02, 0x2c2a28), 'front', 'left', 'right'),
        tube(0.16, 0.16, 0.06, 0, 0, 0, 0x3a3836, low ? 6 : 12).rotateX(Math.PI / 2).translate(x, 8.6, -0.1),
        roundel(0.16, x, 8.6, -0.07, 0x4a4744, low ? 6 : 12),
      ]),
      only(block(right - 0.5, right - 0.38, 3.4, 4.6, face + 0.09, 0.02, 0x2c2a28), 'front', 'left', 'right', 'up', 'down'),
    );
  });
}

/** 候車室朝車庫的窗與門：窗的上半拉著暖黃的捲簾，門上面是搪瓷的門牌。 */
function officeFront(parts: AlleyParts, options: BuildingOptions): void {
  const wood = 0x2f4a3f;
  squareReveal(parts, INNER, WINDOW, 1);
  squareReveal(parts, INNER, { x0: DOOR.x0, x1: DOOR.x1, y0: 0, y1: DOOR.y1 }, 1);
  const frame = (side: AlleyParts, x0: number, x1: number, y0: number, y1: number, columns: number, rows: number): void => {
    const [edge, bar] = [0.14, 0.05];
    const [wide, high] = [(x1 - x0) / columns, (y1 - y0) / rows];
    for (let column = 0; column <= columns; column += 1) {
      const half = column % columns === 0 ? edge : bar;
      const x = Math.min(x1 - half, Math.max(x0 + half, x0 + column * wide));
      side.trim.push(only(block(x - half, x + half, y0, y1, -1.07, -0.93, wood), ...SIDES));
    }
    for (let row = 0; row <= rows; row += 1) {
      const half = row % rows === 0 ? edge : bar;
      const y = Math.min(y1 - half, Math.max(y0 + half, y0 + row * high));
      side.trim.push(only(block(x0, x1, y - half, y + half, -1.06, -0.94, wood), 'front', 'back', 'up', 'down'));
    }
    side.glass.push(panel(x0, x1, y0, y1, -1, 0xffffff));
  };
  hang(parts, INNER, (WINDOW.x0 + WINDOW.x1) / 2, (side) => {
    const half = (WINDOW.x1 - WINDOW.x0) / 2;
    frame(side, -half, half, WINDOW.y0, WINDOW.y1, 3, 2);
    side.stone.push(only(block(-half - 0.3, half + 0.3, WINDOW.y0 - 0.3, WINDOW.y0, -1.1, 0.04, shade(STONE, 0.9)), ...SIDES, 'up', 'down'));
    // 捲簾：室內的燈透出來。
    for (const [index, drop] of [1.05, 1.5, 0.95].entries()) {
      const x = -half + (index * 2 * half) / 3;
      side.inside.push(frosted(x + 0.16, x + (2 * half) / 3 - 0.16, WINDOW.y1 - drop, WINDOW.y1 - 0.1, WARM, options.detail === 'low').translate(0, 0, -1.1));
      side.matte.push(only(block(x + 0.16, x + (2 * half) / 3 - 0.16, WINDOW.y1 - drop - 0.06, WINDOW.y1 - drop, -1.12, -1.08, 0x6b5136), 'front', 'down'));
    }
  });
  hang(parts, INNER, (DOOR.x0 + DOOR.x1) / 2, (side) => {
    const half = (DOOR.x1 - DOOR.x0) / 2;
    frame(side, -half + 0.16, half - 0.16, 2.6, DOOR.y1 - 0.16, 2, 3);
    side.trim.push(
      only(block(-half + 0.16, half - 0.16, 0.06, 2.61, -1.07, -0.93, wood), 'front', 'back'),
      only(block(-half + 0.5, half - 0.5, 0.5, 2.15, -0.93, -0.89, shade(wood, 1.2)), ...SIDES, 'up', 'down'),
      ...[-half, half - 0.16].map((x) => only(block(x, x + 0.16, 0, DOOR.y1, -1.15, -0.85, shade(wood, 0.85)), ...SIDES)),
      only(block(-half, half, DOOR.y1 - 0.16, DOOR.y1, -1.15, -0.85, shade(wood, 0.85)), 'front', 'back', 'down'),
    );
    side.metal.push(tube(0.07, 0.07, 0.12, 0, 0, 0, 0xa8863a, 8).rotateX(Math.PI / 2).translate(half - 0.36, 3.2, -0.88), roundel(0.07, half - 0.36, 3.2, -0.82, 0xc9a552, 8));
    side.stone.push(only(block(-half, half, 0, 0.045, -2, 0, 0x8f897c), 'up'));
    side.enamel.push(only(block(-1.55, 1.55, DOOR.y1 + 0.16, DOOR.y1 + 0.96, 0, 0.045, 0x1f3f58), 'front', ...SIDES, 'up', 'down'));
    side.enamel.push(lettering(signText('parking_garage', 'OFFICE'), { x: 0, y: DOOR.y1 + 0.32, z: 0.066, height: 0.48, depth: 0, color: 0xd8d2c0 }, options.detail));
  });
}

/** 街上的拱窗：上半透明，下半是毛玻璃。 */
function streetWindow(parts: AlleyParts, detail: BuildingOptions['detail'], rng: Rng): void {
  const arch: Arch = STREET_ARCH;
  const steps = detail === 'low' ? 5 : 8;
  const { x0, x1, base, spring, crown } = STREET_ARCH;
  const rows = [base, (base + spring) / 2, spring];
  parts.brick.push(looked(STREET, spandrel(arch, crown + 0.05, steps), street), reveal(STREET, arch, rows, 1, street, steps));
  const inner: Frame = { plane: 'z', at: 67, side: -1 };
  parts.brick.push(looked(inner, spandrel(arch, crown + 0.05, steps), limewash), reveal(inner, arch, rows, 1, limewash, steps));
  // 拱磚是素色的材質，沒有牆面那一層灰塵：顏色先暗一點。
  parts.matte.push(archBricks({ ...STREET, clay: shade(STREET.clay, 0.85) }, arch, 0.68, rng, detail));
  parts.stone.push(only(block(x0 - 0.3, x1 + 0.3, base - 0.3, base, 66.9, FRONT + 0.14, shade(STONE, 0.9)), ...SIDES, 'up', 'down'));
  const z = FRONT - 1;
  const [columns, wide] = [4, (x1 - x0) / 4];
  const middle = base + 0.45 * (crown - base);
  for (let column = 0; column < columns; column += 1) {
    const [a, b] = [x0 + column * wide, x0 + (column + 1) * wide];
    parts.inside.push(frosted(a, b, base, middle, [1, 1.02, 1], detail === 'low').rotateY(Math.PI).translate(a + b, 0, z));
    parts.glass.push(panel(a, b, middle, crown, z, 0xffffff));
  }
  for (let column = 0; column <= columns; column += 1) {
    const x = x0 + column * wide;
    parts.trim.push(only(block(x - 0.06, x + 0.06, base, crown, z - 0.08, z + 0.08, BLACK_IRON), ...SIDES));
  }
  for (const y of [base, middle, (middle + crown) / 2]) {
    parts.trim.push(only(block(x0, x1, y - 0.05, y + 0.05, z - 0.08, z + 0.08, BLACK_IRON), 'front', 'back', 'up', 'down'));
  }
}

/** 兩扇大門：門楣的鋼樑、捲在上面的鐵門、兩邊的導軌、轉角的護角。 */
function gates(room: AlleyParts, roof: AlleyParts): void {
  const guard = 0xb18a26;
  for (const [index, { x0, x1 }] of DOORWAYS.entries()) {
    roof.trim.push(
      only(block(x0, x1, LINTEL - 0.02, LINTEL + 0.75, 66.94, FRONT + 0.04, 0x3a3532), 'front', 'back', 'down'),
      rolledHood({ x0: x0 + 0.05, x1: x1 - 0.05, y0: LINTEL + 0.2, y1: LINTEL + 1.95, z0: 65.1, z1: 66.9 }, [0x55605f, 0x6a6257][index] ?? 0x55605f),
      only(block(x0 + 0.2, x1 - 0.2, LINTEL - 0.28, LINTEL + 0.2, 66.3, 66.42, 0x80888a), 'front', 'back', 'down'),
    );
    for (const [x, side] of [[x0, 1], [x1, -1]] as const) {
      const wall: Frame = { plane: 'x', at: x, side };
      const strip = (from: number, to: number, high: number, color: number): void => void room.trim.push(wallFaces(wall, [[[from, 0, 0.04], [to, 0, 0.04], [to, high, 0.04], [from, high, 0.04]]], color));
      strip(66.1, 66.6, CUT, 0x4a4f50);
      // 牆角的角鋼：漆成黃的，兩面都包到。
      strip(50, 50.4, 4, guard);
      strip(FRONT - 0.4, FRONT, 4, guard);
      room.trim.push(
        wallFaces(INNER, [[[x - (side > 0 ? 0.4 : 0), 0, 0.04], [x + (side > 0 ? 0 : 0.4), 0, 0.04], [x + (side > 0 ? 0 : 0.4), 4, 0.04], [x - (side > 0 ? 0.4 : 0), 4, 0.04]]], shade(guard, 0.92)),
      );
    }
  }
}

/** 出口牌：釘在門前那根大樑朝北的一面，往南開的時候看得到。 */
function exitSign(roof: AlleyParts, options: BuildingOptions): void {
  hang(roof, { plane: 'z', at: 50.5, side: -1 }, -19, (side) => {
    side.trim.push(
      only(block(-2.3, 2.3, 16.56, 17.84, 0, 0.08, 0xd2ccba), 'front', ...SIDES, 'up', 'down'),
      only(block(-2.14, 2.14, 16.72, 17.68, 0.08, 0.1, 0x9c1f18), 'front'),
      lettering(signText('parking_garage', 'EXIT'), { x: 0, y: 16.84, z: 0.125, height: 0.72, depth: 0, color: 0xe6e0cf }, options.detail),
    );
  });
}

export function southSide(room: AlleyParts, roof: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x3280);
  lowerFaces(room, options.detail);
  slidingDoor(room, low, rng);
  hang(roof, INNER, DOOR_LAMP.x, (side) => gooseneck(side, 0, DOOR_LAMP.y, 0, true, options.detail));
  officeFront(room, options);
  streetWindow(room, options.detail, rng);
  gates(room, roof);
  exitSign(roof, options);
  // 上半截的牆：遠遠看到的，一塊一塊就好。
  for (const wall of WALLS.filter(({ back }) => back >= 50)) {
    // 朝房間裡的那一面刷白、朝街的那一面是紅磚：另外畫。
    const { x0, x1, back, front } = wall;
    const others = [(front === 52 || front === FRONT) && 'front', back === 67 && 'back', x1 === -10 && 'right', (x0 === 27 || x0 === -28) && 'left'];
    roof.brick.push(coated(at({ ...wall, base: CUT, top: CEILING }, BRICK, ...SIDES.filter((side) => !others.includes(side)))));
  }
  for (const [frame, from, to] of ROOM_FACES) {
    roof.brick.push(looked(frame, [[[from, CUT], [to, CUT], [to, CEILING], [from, CEILING]]], limewash));
  }
  roof.brick.push(
    brickFace(STREET, [-50, 45], [CUT, CEILING], street, 'low', { holes: DOORWAYS.map(({ x0, x1 }): Patch => [x0, x1, CUT, LINTEL]) }),
    ...LINTELS.map((wall) => coated(at(wall, BRICK, 'back', 'down'))),
  );
  // 牆頂的壓頂：從街上看，牆與屋頂之間才沒有縫。
  roof.trim.push(at({ x0: -50.15, x1: 45.15, back: -69, front: FRONT + 0.15, base: CEILING - 0.1, top: ROOF + 0.1 }, shade(STONE, 0.7), 'front', 'left', 'right'));
  marks(room, { plane: 'x', at: 42, side: -1 }, [[56, 1.8, 4, 0.4, 0x8c1f1a], [62, 1, 3.4, 0.4, 0x26221f]], options, rng);
  marks(room, { plane: 'x', at: -12, side: -1 }, [[55, 1.7, 4, 0.4, 0x2c4a7c], [61, 0.9, 3, 0.4, 0x26221f]], options, rng);
  marks(room, INNER, [[-3, 1.8, 3.6, 0.4, 0x55504a], [22, 1.6, 4, 0.4, 0x26221f]], options, rng);
}
