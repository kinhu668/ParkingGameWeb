// 5-5 出來散步的住宿客：浴衣外面披著短棉襖（半纏）、赤腳穿木屐，撐著紙傘。兩個站在北邊的木橋上看河，兩個往徒步街裡面走。
// 身體是 5-4 撐傘的人那一套（umbrellaPeopleBody.ts，照 5.6 ft 高、朝 +Z 做好再縮放），這裡加上木屐與紙傘。單位是英尺。
import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { mToFt } from '../core/units';
import { tinge } from './backyardHouses';
import { cloth } from './furnitureShapes';
import { createBuild, placed, type Build } from './neonKit';
import { footbridgeDeck } from './onsenFootbridge';
import { block, only, rod, shade, type Point } from './partShapes';
import { snowCap } from './snowKit';
import type { BuildingOptions, Parts } from './storefrontKit';
import { body, type Person } from './umbrellaPeopleBody';

/** 一個客人：站在哪裡（y 是腳下的高度）、臉朝哪裡、棉襖與浴衣的顏色；umbrella 是他撐的紙傘，不給就跟旁邊的人共用。 */
interface Guest {
  readonly at: Point;
  readonly facing: number;
  readonly tall: number;
  readonly woman: boolean;
  readonly coat: number;
  readonly robe: number;
  readonly sway: number;
  readonly look: number;
  readonly holds: -1 | 1;
  readonly umbrella?: number;
}

const onBridge = (x: number, z: number): Point => [x, footbridgeDeck(x), z];
const [LOOKING, STROLLING] = [mToFt(-29.05), mToFt(-14.4)];
const GUESTS: readonly Guest[] = [
  { at: onBridge(15.1, LOOKING), facing: 176, tall: 5.62, woman: false, coat: 0x33456e, robe: 0xb9b6a8, sway: 0.05, look: -0.35, holds: 1, umbrella: 0xa3302a },
  { at: onBridge(17.7, LOOKING - 0.2), facing: 190, tall: 5.2, woman: true, coat: 0x80505c, robe: 0xc9bfb2, sway: -0.05, look: 0.4, holds: -1 },
  { at: [-10.6, 0, STROLLING], facing: 12, tall: 5.7, woman: false, coat: 0x3f4d72, robe: 0xaeb3b6, sway: 0.06, look: 0.45, holds: 1, umbrella: 0x33456f },
  { at: [-7.9, 0, STROLLING - 0.6], facing: -4, tall: 5.2, woman: true, coat: 0x74555f, robe: 0xc4b9ae, sway: -0.06, look: -0.4, holds: -1 },
];

/** 木屐把人墊高這麼多。 */
const GETA = 0.17;

const personOf = ({ woman, coat, robe, sway, look, holds, umbrella }: Guest): Person => ({
  at: [0, 0], facing: 0, tall: 5.6, woman, skin: 0xc79a78, hair: 0x1d1917, cut: woman ? 'tied' : 'short',
  top: { cut: 'hanten', color: coat, hem: 2.42, loose: 0.9, flare: 0.05, under: robe },
  skirt: { hem: 0.36, color: robe, pleats: false }, legs: { color: 0xc79a78, bare: true }, shoes: { color: 0xd8d6cf },
  sway, nod: 0.06, look, umbrella: umbrella ?? 'clear', holds, tilt: [holds * -0.1, 0.06], other: 'pocket',
});

/** 一雙木屐：板子與兩根齒，跟著身體的腳站的地方。 */
function geta({ parts }: Build, { sway }: Person): void {
  for (const side of [-1, 1]) {
    const eases = Math.sign(sway) !== side;
    const put = (piece: BufferGeometry): BufferGeometry => piece.rotateY(eases ? side * 0.5 : side * 0.16).translate(eases ? side * 0.35 : side * 0.19, 0, eases ? 0.17 : 0);
    parts.matte.push(
      put(block(-0.18, 0.18, -0.06, 0.01, -0.34, 0.58, 0x7d5a3a)),
      ...[-0.16, 0.28].map((z) => put(only(block(-0.17, 0.17, -GETA, -0.06, z, z + 0.09, 0x5f4229), 'front', 'back', 'left', 'right'))),
    );
  }
}

/** 紙傘（蛇目傘）：二十四根竹骨、淺淺的傘面、一圈白，傘頂積著雪。 */
function paperUmbrella({ parts, low }: Build, { tilt }: Person, color: number, grip: Vector3, seed: number): void {
  const stand = new Matrix4().compose(grip, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(tilt[0], 1, tilt[1]).normalize()), new Vector3(1, 1, 1));
  const put = (piece: BufferGeometry): BufferGeometry => piece.applyMatrix4(stand);
  const [apex, radius, ribs] = [2.42, 1.92, low ? 12 : 24];
  const rings = [0.03, 0.5, 0.52, 0.72, 0.74, 1];
  const canopy = cloth(ribs, rings.length - 1, (u, v) => {
    const out = rings[Math.round(v * (rings.length - 1))] ?? 1;
    const angle = -u * Math.PI * 2;
    return new Vector3(Math.sin(angle) * out * radius, apex - 0.62 * out ** 1.15, Math.cos(angle) * out * radius);
  }, 0xffffff);
  const [paper, white] = [shade(color, 1), 0xd9d0bd];
  const normals = canopy.getAttribute('normal');
  parts.matte.push(put(tinge(canopy, (_x, _y, _z, index) => {
    const row = Math.floor((index % ((ribs + 1) * rings.length)) / (ribs + 1));
    const rgb = row === 2 || row === 3 ? white : paper;
    // 一根一根的傘骨把紙繃出稜線；燈光透過紙，裡面也是亮的。
    const tone = (index % 2 === 0 ? 0.82 : 1.05) * (normals.getY(index) > 0 ? 1 : 0.7);
    return [16, 8, 0].map((shift) => (((rgb >> shift) & 255) / 255) ** 2.2 * tone) as [number, number, number];
  })));
  parts.matte.push(put(rod([0, -0.45, 0], [0, apex + 0.1, 0], 0.035, 0.03, 0x8f7345, low ? 3 : 6)));
  parts.gravel.push(put(snowCap({ low: true, rng: createRng(seed) }, [[-0.2, apex - 0.16, 0.1], [0.25, apex - 0.15, -0.05]], 1.5, 0.24)));
}

export function guests(parts: Parts, options: BuildingOptions): void {
  const build = { ...createBuild(options), parts };
  GUESTS.forEach((guest, index) => {
    const { at: [x, y, z], facing, tall, umbrella } = guest;
    const size = tall / 5.6;
    placed(build, facing, [x, y + GETA * size, z], (side) => {
      // 橋上的兩個離車道最近也有 70 ft。
      const inner = createBuild(y > 0 ? { ...options, detail: 'low' } : options);
      const person = personOf(guest);
      const hands = body(inner, person, index * 1.7 + 0.4);
      geta(inner, person);
      if (umbrella !== undefined) {
        paperUmbrella(inner, person, umbrella, hands.grip, 0x3e1 + index);
      }
      // 橋在預先算好的光的範圍外面：燈照在他們身上的光直接乘在顏色裡。赤腳、頭髮都不亮，全部放進同一種材質。
      const lit = (piece: BufferGeometry): BufferGeometry => (y > 0 ? tinge(piece, () => [2.6, 2.1, 1.5]) : piece).scale(size, size, size);
      side.parts.matte.push(...inner.parts.matte.map(lit), ...inner.parts.enamel.map(lit));
      side.parts.gravel.push(...inner.parts.gravel.map(lit));
    });
  });
}
