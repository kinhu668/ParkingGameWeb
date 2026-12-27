// 樓梯間後面的旅館：1920 年代的磚樓，屋頂往後退一截的高樓層，前緣的鐵架上立著五個紅色的霓虹字。
// 從坡道開進車位時，字正好在車位的上面、樓梯間的左邊：車位的路標。字的紅光照在後面那面牆上（cityWindows.ts 的 nightLight）。
import { Vector3, type BufferGeometry } from 'three';
import { bare, shining, type Windows } from '../materials/cityWindows';
import type { VehicleDetail } from '../render/quality';
import { glowing } from './interiorKit';
import { bar, polygons, shade, type Point } from './partShapes';
import { belt, cornice } from './rooftopCityFronts';
import { flatRoof, lump, mass, STREET, UPRIGHT, type Rect } from './rooftopCityKit';
import { bulkhead, chimney, vents, waterTank } from './rooftopCityRoofs';
import { lettering } from './signLetters';
import { pipe, strokesOf } from './tubes';

/** 屋頂上的一排字，與東南角直掛的招牌：左、右、下、上、它的 z、照在牆上的紅光多強（cityWindows.ts）。 */
const [ROOF_SIGN, BLADE] = [[-15.6, 8.4, 24, 31, -85.6, 21], [32.6, 32.6, 7.4, 27, -83.6, 9]] as const;
export const HOTEL_NEON = [ROOF_SIGN, BLADE] as const;

const BRICK = 0x776359;
const STONE = 0xa39880;
/** 下面那一截與往後退的高樓層。 */
const FRONT: Rect = [-24, -150, 34, -86];
const UPPER: Rect = [-13, -150, 23, -95.5];
const EAVE = 22;
const TOP = 47;

/** 紅字：鐵皮的字盒、裡面兩圈燈管、後面的鐵架，架子的腳站在屋頂的前緣。 */
function sign(city: BufferGeometry[], word: string, detail: VehicleDetail): void {
  const [x0, x1, y0, y1, z] = ROOF_SIGN;
  const [middle, high] = [(x0 + x1) / 2, y1 - y0];
  const steel = 0x3a3736;
  // 這麼大的 O，半圈只有四段看得出折角：低細節也用圓的字，省掉字盒的側面。
  const letters = (depth: number, at: number): BufferGeometry => lettering(word, { x: middle, y: y0, z: at, height: high, depth, color: 0x3c1512 }, 'high');
  // 字盒的底：被燈管照紅的鐵皮。
  const tin = (geometry: BufferGeometry): BufferGeometry => shining(glowing(geometry, [0.32, 0.016, 0.01]));
  city.push(tin(letters(0, z + 0.02)), ...(detail === 'low' ? [] : [bare(letters(0.7, z - 0.7))]));
  const sides = detail === 'low' ? 4 : 7;
  for (const { points, closed } of strokesOf(letters(0, z + 0.32), 0.5)) {
    city.push(shining(glowing(pipe(points.map(({ x, y, z: out }) => [x, y, out]), 0.2, 0, sides, closed ? 'joined' : 'capped'), [3, 0.26, 0.16])));
    const [next, seam] = [points[0], points[points.length - 1]];
    if (closed && next !== undefined && seam !== undefined) {
      // O 的一圈頭尾相接的地方，外側差一個角（signLetters.ts 的筆畫兩頭各收各的邊）：補上。
      const long = seam.distanceTo(next);
      const at = (across: number, up: number): Vector3 => new Vector3(seam.x + 0.105 * high * across, seam.y + 0.09 * high * up, z + 0.02);
      city.push(tin(polygons([[at(0, 0), at(1, 0), at((next.y - seam.y) / long, (seam.x - next.x) / long)]], 0)));
    }
  }
  const back = z - 1.1;
  for (const y of [y0 - 0.4, y0 + high * 0.5, y1 + 0.3]) {
    city.push(lump(x0 - 0.6, x1 + 0.6, y - 0.18, y + 0.18, back - 0.18, back + 0.18, steel, 'front', 'up', 'down', 'left', 'right'));
  }
  const posts = detail === 'low' ? 4 : 6;
  for (let post = 0; post <= posts; post += 1) {
    const x = x0 + ((x1 - x0) * post) / posts;
    city.push(
      lump(x - 0.16, x + 0.16, EAVE - 3, y1 + 0.5, back - 0.16, back + 0.16, steel, ...UPRIGHT),
      bare(bar([x, y0 + high * 0.55, back], [x, EAVE - 3, back - 6], 0.24, steel)),
    );
    if (detail === 'high' && post < posts) {
      const next = x + (x1 - x0) / posts;
      const [low, up] = post % 2 === 0 ? [x, next] : [next, x];
      city.push(bare(bar([low, EAVE, back], [up, y0 - 0.5, back], 0.16, steel)));
    }
  }
}

/** 直掛的招牌：朝西的一面，字一個一個往下排；從走道的起點看得到。 */
function blade(city: BufferGeometry[], word: string, detail: VehicleDetail): void {
  const [x, , low, high, z] = BLADE;
  const [half, pitch, tall] = [2.1, (high - low - 0.6) / word.length, 2.9];
  const maroon = 0x451a16;
  // 照「牆面是 z = 0、朝 +Z」做好，再轉成朝西。
  const west = (geometry: BufferGeometry): BufferGeometry => geometry.rotateY(-Math.PI / 2).translate(x, 0, z);
  const tube = (points: readonly Point[], ends: 'joined' | 'capped'): BufferGeometry => west(shining(glowing(pipe(points, 0.13, 0, detail === 'low' ? 3 : 6, ends), [2.6, 0.22, 0.13])));
  city.push(
    lump(x, x + 0.9, low, high, z - half, z + half, maroon, ...UPRIGHT, 'up', 'down'),
    tube([[-half + 0.2, low + 0.2, 0.12], [half - 0.2, low + 0.2, 0.12], [half - 0.2, high - 0.2, 0.12], [-half + 0.2, high - 0.2, 0.12]], 'joined'),
    ...[low + 2.5, high - 2.5].map((y) => lump(x + 0.3, x + 0.6, y - 0.15, y + 0.15, FRONT[3], z - half, 0x3a3736, 'left', 'right', 'up', 'down')),
  );
  [...word].forEach((letter, index) => {
    const face = lettering(letter, { x: 0, y: high - 0.3 - (index + 1) * pitch + (pitch - tall) / 2, z: 0.15, height: tall, depth: 0, color: 0 }, detail);
    city.push(...strokesOf(face, 0.2).map(({ points, closed }) => tube(points.map(({ x: px, y, z: out }) => [px, y, out] as const), closed ? 'joined' : 'capped')));
  });
}

export function hotel(city: BufferGeometry[], word: string, sash: Windows, shop: Windows, detail: VehicleDetail): void {
  const sides = ['south', 'east', 'west'] as const;
  // 一樓是店面與大廳。
  mass(city, { rect: FRONT, base: STREET, top: -34, paint: STONE, sides, windows: shop, corner: 2, seed: 11 });
  const fronts = mass(city, { rect: FRONT, base: -34, top: EAVE, paint: BRICK, skin: 'brick', sides, windows: { ...sash, lit: 0.55 }, corner: 3.1, head: 6.6, seed: 23 });
  const uppers = mass(city, { rect: UPPER, base: EAVE - 3, top: TOP, paint: BRICK, skin: 'brick', sides, windows: { ...sash, lit: 0.5 }, corner: 2.4, head: 5, foot: 1, seed: 57 });
  for (const front of fronts) {
    cornice(city, front, EAVE, 1.7, STONE, detail);
    belt(city, front, -34, 1.1, 0.5, STONE);
    belt(city, front, 4.6, 0.55, 0.3, STONE);
  }
  for (const front of uppers) {
    cornice(city, front, TOP, 1.1, STONE, detail);
  }
  flatRoof(city, FRONT, EAVE, 3, BRICK, 0x4b4845);
  flatRoof(city, UPPER, TOP, 3, BRICK, 0x4b4845);
  sign(city, word, detail);
  blade(city, word, detail);
  waterTank(city, 14, TOP - 3, -118, detail);
  bulkhead(city, -3, TOP - 3, -112, 11, 12, shade(BRICK, 0.9));
  chimney(city, -10.4, TOP - 3, -100, 9, BRICK);
  vents(city, [[-19, -96], [-20, -108], [29, -98], [28, -112]], EAVE - 3, detail);
}
