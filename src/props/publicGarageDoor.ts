// 3-1 的車道口：門楣、藍色的 PUBLIC PARKING、進出兩塊牌子、用鍊子吊著的限高桿、鐵捲門的箱子、
// 兩邊牆角包的鋼板、出口的反射鏡與提醒行人的黃燈。車會開過去，6 ft 以下不能凸出牆面 0.05 ft 以上。
import { CircleGeometry, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { bent, place, type AlleyParts } from './alleyKit';
import { convexMirror } from './apartmentBasementThings';
import { scratches } from './apartmentBasementWalls';
import { tinge } from './backyardHouses';
import { hazard } from './cityGarageKit';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import { AROUND, BLACK, BLUE, boxOf, CEILING, chain, CLEARANCE_BAR, CONCRETE, DOOR, FRONT, INSIDE, LINTEL_WALL, onWall, YELLOW, type Words } from './publicGarageKit';
import { cornerGuard } from './publicGarageWalls';
import { lettering } from './signLetters';
import { panel, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const WHITE = 0xece9e0;
const GALVANISED = 0xa9adab;
/** 藍色的大招牌：一整塊往外 2.6 ft 的箱子，限高桿的鍊子掛在它底下。 */
const FASCIA = { half: 12.6, y0: 13.5, y1: 16.3, z: 92.6 } as const;

const disc = (radius: number, x: number, y: number, z: number, color: number, sides: number): BufferGeometry => tinted(new CircleGeometry(radius, sides).translate(x, y, z), color);

/** 一塊進出的牌子：鋁框、漆色的面、字，兩邊各一個 mark。 */
function plate(roof: AlleyParts, text: string, x: number, color: number, low: boolean, mark: (x: number, y: number, z: number) => readonly BufferGeometry[]): void {
  const [wide, y0, y1, z] = [4.2, 11.6, 13.1, FRONT + 0.5];
  const detail = low ? 'low' : 'high';
  roof.trim.push(
    only(block(x - wide, x + wide, y0, y1, FRONT, z, 0x9ea2a1), ...AROUND, 'down'),
    panel(x - wide + 0.09, x + wide - 0.09, y0 + 0.09, y1 - 0.09, z + 0.02, color),
    lettering(text, { x, y: y0 + 0.28, z: z + 0.05, height: 0.94, depth: 0, color: WHITE }, detail),
    ...[-1, 1].flatMap((side) => mark(x + side * 3.1, (y0 + y1) / 2, z + 0.05)),
  );
}

function fascia(roof: AlleyParts, words: Words, low: boolean): void {
  const { half, y0, y1, z } = FASCIA;
  const detail = low ? 'low' : 'high';
  roof.trim.push(
    only(block(-half, half, y0 + 0.14, y1 - 0.14, FRONT, z, BLUE), 'front', 'left', 'right'),
    // 上下兩道鋁收邊、底板。
    ...[[y0, y0 + 0.14], [y1 - 0.14, y1]].map(([a = 0, b = 0]) => only(block(-half - 0.05, half + 0.05, a, b, FRONT, z + 0.05, 0xc9ccca), 'front', 'left', 'right', 'up', 'down')),
    lettering(words.name, { x: 0, y: y0 + 0.6, z, height: 1.62, depth: low ? 0.12 : 0.2, color: WHITE }, detail),
  );
  // 接縫：四片烤漆板拼起來的。
  if (!low) {
    roof.trim.push(...[-6.3, 0, 6.3].map((x) => panel(x - 0.018, x + 0.018, y0 + 0.14, y1 - 0.14, z + 0.012, 0x0f2b4c)));
  }
  // 兩頭各一個圓圈裡的 P。
  for (const side of [-1, 1]) {
    const x = side * (half - 1.45);
    const y = (y0 + y1) / 2;
    roof.trim.push(disc(1.06, x, y, z + 0.03, WHITE, low ? 16 : 36), lettering('P', { x: x + 0.03, y: y - 0.62, z: z + 0.05, height: 1.24, depth: 0, color: BLUE }, detail));
  }
}

/** 限高桿：方管漆成黃黑，中間寫高度，兩條鍊子掛在招牌底下。 */
function clearance(roof: AlleyParts, words: Words, low: boolean): void {
  const { x0, x1, back, front, top } = CLEARANCE_BAR;
  const base = CLEARANCE_BAR.base ?? top;
  const [middle, rng] = [(back + front) / 2, createRng(0x82)];
  const cut = 0.07;
  const section = [[back, base + cut], [back + cut, base], [front - cut, base], [front, base + cut], [front, top - cut], [front - cut, top], [back + cut, top], [back, top - cut]] as const;
  const faces = section.map(([z, y], index) => {
    const [nextZ, nextY] = section[(index + 1) % section.length] ?? [z, y];
    return [new Vector3(x0, y, z), new Vector3(x1, y, z), new Vector3(x1, nextY, nextZ), new Vector3(x0, nextY, nextZ)];
  });
  const ends = [x0, x1].map((x) => section.map(([z, y]) => new Vector3(x, y, z)));
  const stripes = (z: number): BufferGeometry[] => [[x0 + 0.02, x0 + 2.2], [x1 - 2.2, x1 - 0.02]].map(([a = 0, b = 0]) => hazard([a, b, base + cut, top - cut], z, 0.74));
  roof.trim.push(
    polygons(faces, YELLOW, new Vector3((x0 + x1) / 2, (base + top) / 2, middle)),
    polygons(ends, BLACK, new Vector3((x0 + x1) / 2, (base + top) / 2, middle)),
    ...stripes(front + 0.012),
    ...(low ? [] : stripes(0).map((piece) => piece.rotateY(Math.PI).translate(x0 + x1, 0, back - 0.012))),
    lettering(words.clearance, { x: (x0 + x1) / 2, y: base + 0.1, z: front + 0.014, height: 0.33, depth: 0, color: BLACK }, low ? 'low' : 'high'),
  );
  if (!low) {
    // 被太高的車刮過。
    roof.trim.push(scratches(rng, [x0 + 2.6, x1 - 2.6], base + 0.05, 0.1, [0x7d6a35, 0x55524a], 6).translate(0, 0, front - 0.006));
  }
  for (const x of [x0 + 0.45, x1 - 0.45]) {
    roof.trim.push(chain(new Vector3(x, FASCIA.y0, middle), new Vector3(x, top, middle), 0, low ? 0.6 : 0.26, 0x8f9493));
  }
}

/** 門楣後面的鐵捲門：鍍鋅的箱子、捲在裡面只露出黃黑邊的門尾、一頭的馬達。 */
function shutter(roof: AlleyParts, low: boolean): void {
  const [half, y0, y1, back, front] = [DOOR - 0.02, 12.06, 14.1, 86.95, LINTEL_WALL.back];
  const zinc = 0xa7acab;
  roof.rust.push(only(block(-half, half, y0, y1, back, front, zinc), 'back', 'down', 'up'));
  for (let x = -half; x < half; x += low ? 6.5 : 3.25) {
    roof.rust.push(only(block(x, x + 0.09, y0 - 0.02, y1, back - 0.05, back, shade(zinc, 0.86)), 'back', 'left', 'right'));
  }
  roof.trim.push(
    only(block(-half, half, y0 - 0.32, y0, 87.5, 87.68, 0x55595b), 'front', 'back', 'down'),
    hazard([-half, half, y0 - 0.32, y0 - 0.12], 87.69, low ? 2.6 : 1.1),
    hazard([-half, half, y0 - 0.32, y0 - 0.12], 0, low ? 2.6 : 1.1).rotateY(Math.PI).translate(0, 0, 87.49),
    only(block(half - 2.1, half - 0.7, 12.5, 13.6, back - 0.62, back, 0x3b4a55), 'back', 'left', 'right', 'up', 'down'),
  );
}

export function garageDoor(below: AlleyParts, above: AlleyParts, words: Words, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0xd0);
  // 牆角：朝街的一面、朝車道的一面。
  place(below, 0, 0, FRONT, (wall) => {
    cornerGuard(wall, rng, -DOOR, -1, 0, 4.4, low);
    cornerGuard(wall, rng, DOOR, 1, 0, 4.4, low);
  });
  for (const side of [-1, 1] as const) {
    onWall(below, side, FRONT, false, (wall) => {
      cornerGuard(wall, rng, 0, side < 0 ? 1 : -1, 0, 4.4, low);
      // 捲門的導軌：嵌在牆裡的一道槽。
      const x = -side * 2.4;
      wall.rust.push(only(block(x - 0.2, x + 0.2, 0, 9.6, 0, 0.03, 0x9ba09f), ...AROUND));
      wall.trim.push(panel(x - 0.06, x + 0.06, 0, 9.6, 0.045, 0x0c0d0e));
    });
  }
  // 出口的反射鏡：掛在西邊的牆角，開出去的人看得到人行道。
  const { glass, shell } = convexMirror(options.detail);
  const mirrorAt = new Vector3(-14.5, 8.55, 91.5);
  const hang = (piece: BufferGeometry): BufferGeometry => piece.scale(1.9, 1.9, 1.9).rotateX(0.34).rotateY(2.5).translate(mirrorAt.x, mirrorAt.y, mirrorAt.z);
  // 街上看到的是背面：淺灰的塑膠殼，中間一個座接到牆上的彎管。
  const [ring, cover] = shell;
  const back = tinted(new CircleGeometry(0.33, low ? 10 : 20).rotateY(Math.PI).translate(0, 0, -0.12), GALVANISED);
  below.steel.push(hang(glass));
  below.trim.push(
    ...[ring, cover === undefined ? undefined : tinge(cover, () => 4), back].flatMap((piece) => (piece === undefined ? [] : [hang(piece)])),
    pipe(bent([[-15.3, 9.3, FRONT], [-15.3, 9.3, 92.1], [mirrorAt.x - 0.15, mirrorAt.y + 0.06, mirrorAt.z + 0.24]], 0.3, low ? 1 : 3), 0.06, GALVANISED, low ? 4 : 7, 'open'),
    only(block(-15.52, -15.08, 9.08, 9.52, FRONT, FRONT + 0.06, GALVANISED), ...AROUND, 'up', 'down'),
  );
  // 東邊牆角的黃燈：有車要出來就閃。
  const [x, y] = [14.5, 8.2];
  below.trim.push(only(block(x - 0.34, x + 0.34, y, y + 0.5, FRONT, FRONT + 0.55, 0x3a3f42), ...AROUND, 'up', 'down'));
  below.inside.push(glowing(tinted(new CylinderGeometry(0.2, 0.24, 0.42, low ? 8 : 16).translate(x, y + 0.71, FRONT + 0.28), 0), options.lampsLit ? [1.5, 0.62, 0.04] : [0.5, 0.2, 0.02]));

  // 門楣：外面的一面、底面、裡面的一面。
  above.stone.push(boxOf({ ...LINTEL_WALL, top: 13 }, CONCRETE, 'front', 'down'), boxOf({ ...LINTEL_WALL, front: 89, top: CEILING }, INSIDE, 'back'));
  fascia(above, words, low);
  const arrow = (px: number, py: number, pz: number): readonly BufferGeometry[] => {
    const at = (u: number, v: number): Vector3 => new Vector3(px + u, py + v, pz);
    return [polygons([[at(-0.11, 0.5), at(-0.11, 0), at(0.11, 0), at(0.11, 0.5)], [at(-0.42, 0.02), at(0, -0.5), at(0.42, 0.02)]], WHITE)];
  };
  const barred = (px: number, py: number, pz: number): readonly BufferGeometry[] => [disc(0.54, px, py, pz, WHITE, low ? 12 : 26), panel(px - 0.36, px + 0.36, py - 0.1, py + 0.1, pz + 0.02, 0xa3221b)];
  plate(above, words.enter, 7.2, 0x1c6b3a, low, arrow);
  plate(above, words.exit, -7.2, 0xa3221b, low, barred);
  clearance(above, words, low);
  shutter(above, low);
}
