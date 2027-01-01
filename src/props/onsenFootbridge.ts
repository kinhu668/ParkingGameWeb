// 5-5 南北兩座給人走的木橋：微微拱起來，紅褐色的橫樑、黑褐色的欄杆，橋面是踩實的雪，扶手上積著一條，四個角各一盞瓦斯燈。
// 單位是英尺，座標是關卡的。
import { Vector3 } from 'three';
import { cloth } from './furnitureShapes';
import type { Mason } from './onsenStone';
import { arched, block, lerp, only, shade, type Arch, type ArchFace, type Point } from './partShapes';
import { PACKED_SNOW, snowCap } from './snowKit';
import { tube, type Parts } from './storefrontKit';

/** 橋的中線（z）；半寬；兩端。 */
export const FOOTBRIDGES = [-95.14, 131.23] as const;
const HALF = 4.1;
const [WEST, EAST] = [-0.7, 38.1] as const;
/** 四個角的燈柱：東西、離中線多遠、柱頂離橋面多高。 */
const LAMP_POSTS = [3.4, 34] as const;
const POST_TOP = 3.3;
const GIRDER = 0x6b2f1c;
const TIMBER = 0x35231a;

/** 橋面的高度：人站在這上面。 */
export const footbridgeDeck = (x: number): number => 0.12 + 1.7 * Math.sin((Math.PI * (x - WEST)) / (EAST - WEST));

/** 每一座橋四盞燈的柱腳。 */
export const FOOTBRIDGE_LAMPS: readonly Point[] = FOOTBRIDGES.flatMap((z) =>
  LAMP_POSTS.flatMap((x) => [-1, 1].map((side): Point => [x, footbridgeDeck(x) + POST_TOP, z + side * HALF])),
);

const BRIDGE: Arch = { west: WEST, east: EAST, deckAt: footbridgeDeck };

/** 一座橋：木料進 matte，雪進 gravel。 */
export function footbridgeParts({ matte, gravel }: Parts, z: number, mason: Mason): void {
  const { low, rng } = mason;
  const segments = low ? 6 : 16;
  const wood = (color: number) => (): number => shade(color, 0.84 + 0.32 * rng());
  matte.push(arched(BRIDGE, [z - HALF + 0.2, z + HALF - 0.2], [-0.3, 0], segments, wood(shade(TIMBER, 0.7)), ['down']));
  // 踩實的雪：中間薄、兩邊厚。
  const [columns, rows] = [low ? 6 : 20, low ? 4 : 10];
  gravel.push(
    cloth(columns, rows, (u, v) => {
      const [x, across] = [lerp(WEST, EAST, u), 2 * v - 1];
      const trodden = Math.min(1, Math.abs(across + 0.12 * Math.sin(x * 0.7)) ** 2.4 * 1.15);
      return new Vector3(x, footbridgeDeck(x) + 0.05 + 0.42 * trodden, z - across * (HALF - 0.2));
    }, PACKED_SNOW, false),
  );
  for (const side of [-1, 1]) {
    const at = z + side * HALF;
    const [outer, inner]: [ArchFace, ArchFace] = side > 0 ? ['front', 'back'] : ['back', 'front'];
    // 外側的橫樑比橋面低一截，露出來最紅的就是它。
    matte.push(arched(BRIDGE, [at - 0.25, at + 0.25], [-1.75, 0.3], segments, wood(GIRDER), [outer, inner, 'down', 'up']));
    for (const [bottom, top, half] of [[0.95, 1.15, 0.07], [1.75, 1.95, 0.07], [2.75, 3, 0.15]] as const) {
      matte.push(arched(BRIDGE, [at - half, at + half], [bottom, top], segments, wood(TIMBER), top === 3 ? ['front', 'back', 'down'] : ['front', 'back', 'up', 'down']));
    }
    const posts = low ? 6 : 12;
    for (let post = 0; post <= posts; post += 1) {
      const x = lerp(WEST + 0.5, EAST - 0.5, post / posts);
      const [y, half] = [footbridgeDeck(x), 0.15];
      matte.push(only(block(x - half, x + half, y + 0.2, y + 3.05, at - half, at + half, wood(TIMBER)()), 'left', 'right', 'front', 'back'));
    }
    for (const x of LAMP_POSTS) {
      const y = footbridgeDeck(x);
      matte.push(only(block(x - 0.34, x + 0.34, y - 0.4, y + POST_TOP, at - 0.34, at + 0.34, wood(TIMBER)()), 'left', 'right', 'front', 'back', 'up'));
    }
    // 扶手上的雪；燈柱那裡斷開。
    for (const [from, to] of [[WEST + 0.2, LAMP_POSTS[0] - 0.4], [LAMP_POSTS[0] + 0.4, LAMP_POSTS[1] - 0.4], [LAMP_POSTS[1] + 0.4, EAST - 0.2]] as const) {
      const steps = Math.max(1, Math.round((to - from) / (low ? 7 : 2.4)));
      gravel.push(snowCap(mason, Array.from({ length: steps + 1 }, (_, step): Point => {
        const x = lerp(from, to, step / steps);
        return [x, footbridgeDeck(x) + 3, at];
      }), 0.42, 0.34));
    }
    // 河裡的橋腳。
    for (const x of [12.4, 25]) {
      matte.push(tube(0.36, 0.4, footbridgeDeck(x) + 7.4, x, -8.8, at - side * 0.3, wood(TIMBER)(), low ? 5 : 10));
    }
  }
  for (const x of [12.4, 25]) {
    const y = footbridgeDeck(x);
    matte.push(block(x - 0.35, x + 0.35, y - 2.1, y - 1.5, z - HALF - 0.5, z + HALF + 0.5, wood(TIMBER)()));
  }
}
