// 3-1 停車場西鄰一樓的店內：左邊兩個開間賣皮箱，最右邊是兩張椅子的理髮店。
// 這一排的正面整天曬得到太陽，屋裡的燈比對街的店暗。座標與 publicStreetNear.ts 相同。
import type { BufferGeometry } from 'three';
import { clockHands, dot, face, glowing, item, lightRoom, roomShell, type Rgb } from './interiorKit';
import type { Shop, Spot } from './nightNorthKit';
import { customer } from './northShopRooms';
import { shade } from './partShapes';
import { spread } from './plazaStores';
import { patch } from './publicStreetKit';

const LIGHT: Rgb = [1, 0.85, 0.64];
const [CEILING, FRONT] = [11, -1.15];

/** 乳白的玻璃球燈：隔著馬路看只是一個發亮的圓。 */
const globe = (x: number, z: number): BufferGeometry[] => [face(x - 0.025, x + 0.025, 8.7, CEILING, z, 0x1b1816), glowing(dot(x, 8.4, z + 0.02, 0.42, 0xffffff, 10), [1.9, 1.62, 1.15])];

/** 皮箱：箱身、兩條皮帶、提把；low 只有正面。 */
function suitcase([x, y, wide, high, color]: readonly [number, number, number, number, number], z: number, low: boolean): BufferGeometry[] {
  return [
    low ? face(x, x + wide, y, y + high, z, color) : item(x, x + wide, y, y + high, z - 0.75, z, color),
    ...[0.2, 0.8].map((t) => face(x + wide * t - 0.08, x + wide * t + 0.08, y, y + high, z + 0.02, shade(color, 0.5))),
    ...(low ? [] : [face(x + wide / 2 - 0.3, x + wide / 2 + 0.3, y + high, y + high + 0.15, z - 0.3, shade(color, 0.45))]),
  ];
}

/** 賣皮箱的店：櫥窗裡一疊一疊的箱子，後牆的層板上也排滿。 */
export function luggageRoom({ parts, low }: Shop, [x0, x1]: Spot, sill: number): void {
  const [back, tan, brown, green, wine, sand, navy] = [-9, 0xa8743f, 0x5f3e2a, 0x45614f, 0x7f322c, 0xcdb78c, 0x33485c];
  const shown = [
    [-115.5, sill, 3.4, 2.1, tan],
    [-115.1, sill + 2.1, 2.7, 1.6, brown],
    [-110.9, sill, 2.4, 2.9, green],
    [-101.9, sill, 3, 2, navy],
    [-97.8, sill, 2.3, 2.7, brown],
    [-114.9, sill + 3.7, 2.1, 1.1, sand],
    [-107.9, sill, 2.3, 1.8, wine],
    [-107.7, sill + 1.8, 1.8, 1.2, sand],
    [-101.6, sill + 2, 2.4, 1.5, tan],
  ] as const;
  const shelves = low ? [6.4] : [3.4, 6.4];
  const solid = [
    ...roomShell({ x0, x1, frontZ: FRONT, backZ: back, ceiling: CEILING, floorColor: 0x7a5a3c, wallColor: 0xb9a883, ceilingColor: 0xa89f8a }),
    ...shelves.flatMap((y, row) => [
      face(x0 + 1, x1 - 1, y - 0.14, y, back + 1.2, 0x6b4a2c),
      ...spread(x0 + 1.6, x1 - 1.8, low ? 6 : 9).slice(0, -1).map((x, index) => face(x, x + 1.9 + 0.35 * ((index + row) % 3), y, y + 1.5 + 0.25 * ((index * 5 + row) % 4), back + 1.1, [tan, navy, brown, sand, wine, green][(index * 5 + row * 2) % 6] ?? tan)),
    ]),
    ...(low ? shown.slice(0, 5) : shown).flatMap((box, index) => suitcase(box, FRONT - 0.5 - 0.1 * (index % 2), low)),
  ];
  parts.inside.push(...lightRoom(solid, LIGHT, back), ...(low ? [] : [-110, -98].flatMap((x) => globe(x, -5))));
}

/** 理髮椅的椅背與頭枕；椅面以下被窗上的半截簾子擋住，不畫。 */
const barberChair = (x: number, z: number): BufferGeometry[] => [item(x - 0.75, x + 0.75, 2.5, 4.7, z - 0.95, z - 0.7, 0x8a2f2a), item(x - 0.38, x + 0.38, 4.85, 5.45, z - 0.95, z - 0.72, 0x9f3630)];

/** 理髮店：窗上半截的白簾子，後牆兩面鏡子與掛鐘；一位客人圍著白布，師傅站在旁邊。 */
export function barberRoom({ parts, low }: Shop, [x0, x1]: Spot, window: Spot): void {
  const [back, oak] = [-9.5, 0x6b4127];
  const seats = [-69.6, -65.3];
  const solid = [
    ...roomShell({ x0, x1, frontZ: FRONT, backZ: back, ceiling: CEILING, floorColor: 0x8f8778, wallColor: 0xddd2b6, ceilingColor: 0xb8af9a }),
    face(x0, x1, 0, 4, back + 0.03, 0x8aa79d),
    face(-72, -62.8, 0, 2.9, back + 1.4, oak),
    ...seats.flatMap((x) => [
      face(x - 1.6, x + 1.6, 3.7, 8, back + 0.07, oak),
      face(x - 1.4, x + 1.4, 3.9, 7.8, back + 0.12, 0x8fa3a5),
      // 鏡子裡斜斜的一道窗光。
      patch([[x - 1.2, 4], [x - 0.5, 4], [x + 0.9, 7.7], [x + 0.2, 7.7]], back + 0.17, 0xc6d2d0),
      ...barberChair(x, -5.6),
    ]),
    ...customer(-69.6, -5.4, { coat: 0xf0ece0, seat: 2.45, hair: 0x4a3222 }, 'low'),
    ...(low
      ? []
      : [
          ...customer(-71.1, -6.3, { coat: 0xdfe6e2, hair: 0x8f8a80 }, 'low'),
          dot(-67.45, 8.6, back + 0.05, 0.62, 0x2c2622, 10),
          dot(-67.45, 8.6, back + 0.1, 0.52, 0xece5d2, 10),
          ...clockHands(-67.45, 8.6, back + 0.15, 0.42, 0x2c2622),
        ]),
    face(window[0], window[1], 2.1, 4.4, FRONT, 0xe9e1cc),
    face(window[0], window[1], 4.4, 4.48, FRONT + 0.02, 0xb08a48),
  ];
  parts.inside.push(...lightRoom(solid, LIGHT, back), ...(low ? [] : seats.flatMap((x) => globe(x, -4.6))));
}
