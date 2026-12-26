// 郵局大廳（northPostOffice.ts 玻璃後面）：西邊一整面黃銅的郵政信箱、東邊木框的櫃檯窗口、上方一幅 1930 年代風格的壁畫、
// 磨石子地、奶白玻璃的吊燈、站著寫字的高桌與幾個人。零件與材質在 interiorKit.ts。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { dot, face, glowing, item, lightRoom, plain, roomShell, type Rgb } from './interiorKit';
import { customer } from './northShopRooms';
import { block, only } from './partShapes';
import { quad, spread, type Spot } from './plazaStores';
import { polygons, shade } from './victorianHouse';

const LIGHT: Rgb = [1.46, 1.16, 0.78];
const [FRONT_Z, BACK_Z, CEILING] = [-2.3, -18, 17.3];
const OAK = 0x7a5230;
const BRASS = 0xb58c46;

/** 一面信箱：黃銅的小門一格一格，每一格上半是小玻璃窗；外圍是木框。 */
function boxes([x0, x1]: Spot, [y0, y1]: Spot, columns: number, rows: number, detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(0xb0c5);
  const z = BACK_Z + 0.32;
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const [column, left] of xs.slice(0, -1).entries()) {
    const right = xs[column + 1] ?? left;
    for (const [row, low] of ys.slice(0, -1).entries()) {
      const high = ys[row + 1] ?? low;
      faces.push(quad(left + 0.03, right - 0.03, low + 0.03, high - 0.03, z));
      colors.push(shade(BRASS, 0.82 + 0.4 * rng()));
      if (detail === 'high') {
        faces.push(quad(left + 0.13, right - 0.13, low + (high - low) * 0.5, high - 0.1, z + 0.01));
        colors.push(rng() < 0.4 ? 0x8f8a78 : 0x3a3023);
      }
    }
  }
  return [item(x0 - 0.4, x1 + 0.4, 0, y1 + 0.5, BACK_Z, z - 0.03, shade(OAK, 0.8)), item(x0 - 0.5, x1 + 0.5, y1 + 0.4, y1 + 0.75, BACK_Z, z + 0.16, OAK), plain(polygons(faces, colors))];
}

/** 櫃檯的一個窗口：後面明亮的工作間、黃銅的格柵、木框與檯面。 */
function wicket(x: number, detail: VehicleDetail): BufferGeometry[] {
  const [half, low, high, z] = [1.7, 3.5, 7.1, BACK_Z + 0.5];
  return [
    face(x - half, x + half, low, high, z - 0.4, 0xd9cfae),
    ...[-0.9, 0.1, 0.9].map((dx) => face(x + dx - 0.32, x + dx + 0.32, low + 1.5, high - 0.5, z - 0.38, 0x8f7a58)),
    ...spread(x - half, x + half, detail === 'low' ? 4 : 8).map((bar) => face(bar - 0.035, bar + 0.035, low + 1.7, high, z, BRASS)),
    face(x - half, x + half, low + 1.62, low + 1.74, z + 0.01, BRASS),
    item(x - half - 0.35, x + half + 0.35, low - 0.18, low, z - 0.3, z + 0.95, 0x6b655b),
  ];
}

/** 壁畫：遠山、果園、河與一輛郵車；只有色塊，沒有字。 */
function mural(x0: number, x1: number, y0: number, y1: number, detail: VehicleDetail): BufferGeometry[] {
  const z = BACK_Z + 0.06;
  const [wide, tall] = [x1 - x0, y1 - y0];
  const at = ([u, v]: Spot, out: number): Vector3 => new Vector3(x0 + wide * u, y0 + tall * v, z + out);
  const shapes: readonly (readonly [color: number, points: readonly Spot[]])[] = [
    [0xc9b98d, [[0, 0], [1, 0], [1, 1], [0, 1]]],
    [0xdcc58f, [[0, 0.62], [1, 0.62], [1, 0.8], [0, 0.8]]],
    [0x7f8a80, [[0, 0.45], [0.34, 0.45], [0.2, 0.86], [0.08, 0.7]]],
    [0x6d7b78, [[0.16, 0.45], [0.62, 0.45], [0.47, 0.75], [0.33, 0.95]]],
    [0x8b917c, [[0.5, 0.45], [1, 0.45], [1, 0.66], [0.84, 0.88], [0.68, 0.7]]],
    [0x8d8a4e, [[0, 0.3], [1, 0.3], [1, 0.5], [0.7, 0.54], [0.3, 0.46], [0, 0.55]]],
    [0x5c7f86, [[0.42, 0], [0.62, 0], [0.55, 0.28], [0.6, 0.48], [0.56, 0.48], [0.5, 0.28]]],
    [0xa9854a, [[0, 0], [0.4, 0], [0.47, 0.28], [0, 0.34]]],
    [0x9d7a45, [[0.64, 0], [1, 0], [1, 0.33], [0.6, 0.29]]],
    [0x6b3328, [[0.12, 0.1], [0.3, 0.1], [0.3, 0.42], [0.21, 0.55], [0.12, 0.42]]],
    [0x38502f, [[0.74, 0.12], [0.98, 0.12], [0.98, 0.2], [0.74, 0.2]]],
  ];
  const parts = shapes.map(([color, points], index) => plain(polygons([points.map((point) => at(point, index * 0.004))], color)));
  // 果園：兩排樹，前面一排大。
  for (const [row, count, v, size] of [[0, 6, 0.4, 0.09], [1, 4, 0.24, 0.15]] as const) {
    for (let tree = 0; tree < count; tree += 1) {
      const u = 0.66 + (0.32 * (tree + 0.5)) / count;
      const crown = spread(0, Math.PI * 2, detail === 'low' ? 5 : 8).slice(0, -1);
      parts.push(plain(polygons([crown.map((angle) => at([u + (Math.cos(angle) * size * tall) / wide, v + Math.sin(angle) * size], 0.05 + row * 0.01))], row === 0 ? 0x5d6f45 : 0x47603a)));
    }
  }
  return [item(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, BACK_Z, z - 0.01, shade(OAK, 0.75)), ...parts];
}

/** 站著寫字的高桌：厚檯面、兩支腳、一盞綠燈罩的檯燈。 */
function desk(x: number, z: number): BufferGeometry[] {
  return [
    item(x - 2.5, x + 2.5, 3.35, 3.55, z - 1, z + 1, shade(OAK, 1.1)),
    ...[-2, 2].map((dx) => item(x + dx - 0.18, x + dx + 0.18, 0, 3.35, z - 0.7, z + 0.7, shade(OAK, 0.75))),
    item(x - 0.04, x + 0.04, 3.55, 4.75, z - 0.04, z + 0.04, BRASS),
    item(x - 0.6, x + 0.6, 4.7, 4.98, z - 0.2, z + 0.2, 0x2f5a43),
    item(x + 0.9, x + 1.7, 3.55, 3.6, z - 0.2, z + 0.5, 0xeee8da),
  ];
}

/** 側翼銅門後面的樓梯間：一段木梯往裡、往上，盡頭一盞壁燈。 */
export function stairHall([x0, x1]: Spot, front: number, detail: VehicleDetail): BufferGeometry[] {
  const back = front - 8;
  const steps = detail === 'low' ? 5 : 9;
  const [rise, run] = [5.4 / steps, 5.2 / steps];
  const stairs = Array.from({ length: steps }, (_, index) => {
    const nose = front - 2.4 - index * run;
    return plain(only(block(x0 + 0.5, x1, index * rise, (index + 1) * rise, nose - run, nose, index % 2 === 0 ? 0x8a6240 : 0x7f5939), 'front', 'up', 'left'));
  });
  const solid = [
    ...roomShell({ x0, x1, frontZ: front, backZ: back, ceiling: 9.4, floorColor: 0x8f8470, wallColor: 0xc9b993, ceilingColor: 0xd3c8ac }),
    face(x0, x1, 0, 9.4, back + 0.02, 0xb6a37c),
    ...stairs,
  ];
  return [...lightRoom(solid, [1.05, 0.84, 0.56], back), glowing(dot((x0 + x1) / 2, 7.4, back + 0.1, 0.3, 0xffffff, 8), [1.7, 1.4, 0.9])];
}

/** x 是大廳的左右兩端；center 是門口的中線。 */
export function postLobby([x0, x1]: Spot, center: number, detail: VehicleDetail): BufferGeometry[] {
  const low = detail === 'low';
  const solid = [
    ...roomShell({ x0, x1, frontZ: FRONT_Z, backZ: BACK_Z, ceiling: CEILING, floorColor: 0x9c8f79, wallColor: 0xd3c4a2, ceilingColor: 0xded2b6 }),
    // 大理石牆裙與天花板下的線腳。
    item(x0, x1, 0, 4.4, BACK_Z, BACK_Z + 0.12, 0x5d6a58),
    item(x0, x1, 4.4, 4.62, BACK_Z, BACK_Z + 0.2, 0x39453a),
    item(x0, x1, 14.6, 15, BACK_Z, BACK_Z + 0.35, 0xe6dabd),
    ...boxes([x0 + 1.4, -48.6], [1.5, 6.3], low ? 14 : 30, low ? 6 : 10, detail),
    // 櫃檯：木頭的隔屏，三個窗口。
    item(-30.6, -4.6, 0, 7.9, BACK_Z, BACK_Z + 0.42, OAK),
    item(-31, -4.2, 7.8, 8.2, BACK_Z, BACK_Z + 0.7, shade(OAK, 1.15)),
    ...[-27, -17.6, -8.2].flatMap((x) => wicket(x, detail)),
    ...mural(x0 + 6, -47.4, 8, 12.6, detail),
    ...mural(-29.4, -5.8, 9.2, 13.4, detail),
    // 正對門口的木門與兩旁的布告欄。
    item(center - 2.4, center + 2.4, 0, 8.6, BACK_Z, BACK_Z + 0.3, shade(OAK, 0.85)),
    face(center - 1.9, center - 0.1, 3.3, 7.7, BACK_Z + 0.32, 0xb9b59e),
    face(center + 0.1, center + 1.9, 3.3, 7.7, BACK_Z + 0.32, 0xb9b59e),
    ...[-44.6, -40.6].flatMap((x, index) => [
      face(x - 1.3, x + 1.3, 3.2, 6.6, BACK_Z + 0.24, 0x5b3d24),
      ...[x - 0.65, x + 0.65].flatMap((note) => [
        face(note - 0.5, note + 0.5, 4.9, 6.3, BACK_Z + 0.26, index === 0 ? 0xe4dcc6 : 0xc9b27a),
        face(note - 0.5, note + 0.4, 3.5, 4.6, BACK_Z + 0.26, 0xd9d2bd),
      ]),
    ]),
    ...desk(-55, -7),
    ...desk(-20.6, -7.4),
    ...customer(-61.5, -15.4, { coat: 0x6f7f86, away: true }, detail),
    ...customer(-53.6, -8.9, { coat: 0x9c4b3a }, detail),
    ...customer(-26.8, -14.2, { coat: 0x46583f, away: true, hair: 0x6a4a2c }, detail),
    ...customer(-17.4, -14.6, { coat: 0xb39a6c, away: true }, detail),
    ...customer(-33.4, -8.4, { coat: 0x3f4f6b, hair: 0x8a7a68 }, detail),
  ];
  // 天花板的梁，一根一根架在窗與窗之間的柱子上。
  for (const x of [-23.3, -15.1, -6.3, 6.3, 15.1, 23.3].map((from) => center + from)) {
    solid.push(plain(polygons([[new Vector3(x - 0.5, 16.5, BACK_Z), new Vector3(x + 0.5, 16.5, BACK_Z), new Vector3(x + 0.5, 16.5, FRONT_Z), new Vector3(x - 0.5, 16.5, FRONT_Z)]], 0xc9bb99)));
    solid.push(item(x - 0.5, x + 0.5, 16.5, CEILING, BACK_Z, FRONT_Z - 0.1, 0xcdbf9d));
  }
  const lamps: BufferGeometry[] = [];
  for (const x of [-66, -56, -46, -36, -26, -16, -6]) {
    solid.push(face(x - 0.04, x + 0.04, 11.2, CEILING, -9, 0x4a3a28), item(x - 0.34, x + 0.34, 10.95, 11.25, -9.3, -8.7, 0x4a3a28));
    lamps.push(glowing(low ? dot(x, 10.35, -8.4, 0.72, 0xffffff, 8) : new SphereGeometry(0.72, 14, 9, 0, Math.PI).translate(x, 10.35, -9), [1.55, 1.38, 1.04]));
  }
  return [...lightRoom(solid, LIGHT, BACK_Z), ...lamps];
}
