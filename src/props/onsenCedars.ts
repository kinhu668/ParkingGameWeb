// 5-5 四周山上的樹：一層一層枝條上積著雪的杉木，矮坡上蓋著雪的闊葉樹。一棵是一張立著的紙片，朝著溫泉街；
// 樹畫在同一張貼圖裡（算出來的，不是圖檔）。近處的樹幹在庭園（onsenGarden.ts）與河邊（onsenWillows.ts）。
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, RGBAFormat, SRGBColorSpace, type Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { replaceOnce } from '../materials/shaderPatch';
import { lerp } from './partShapes';

/** 一種樹一格（像素）：杉木、闊葉樹；最後一格全白，給只有頂點顏色的山稜。 */
const [WIDE, HIGH] = [128, 256];
const CEDARS = 5;
const CELLS = 8;

/** 樹的輪廓：離地 t（0–1）的地方枝條伸多遠（像素），幾層枝，上面有幾成是雪。 */
interface Species {
  readonly reach: (t: number) => number;
  readonly layers: number;
  readonly tall: readonly [spray: number, crown: number];
  readonly snow: number;
}

const cedar = (rng: Rng): Species => {
  const [wide, waist] = [31 + 9 * rng(), 0.75 + 0.3 * rng()];
  return { reach: (t) => wide * (1 - t) ** waist * (0.72 + 0.5 * rng()) + 1, layers: 25 + Math.floor(5 * rng()), tall: [17, 246], snow: 0.3 + 0.14 * rng() };
};
const broadleaf = (rng: Rng): Species => ({
  reach: (t) => 52 * Math.sqrt(Math.max(0.02, 1 - (1.7 * t - 0.62) ** 2)) * (0.8 + 0.3 * rng()), layers: 13, tall: [24, 170], snow: 0.5 + 0.12 * rng(),
});

/** 一叢往外垂的枝葉：上緣積著雪，下緣是參差的葉尖。 */
function spray(page: Uint8Array, cell: number, [x, y]: readonly [number, number], [wide, high]: readonly [number, number], lit: number, snow: number, rng: Rng): void {
  for (let column = Math.max(2, Math.floor(x - wide)); column <= Math.min(WIDE - 3, x + wide); column += 1) {
    const [u, ragged] = [(column - x) / wide, rng()];
    const [top, foot] = [y - 0.66 * high * Math.abs(u) ** 1.4, y - high * (0.62 + 0.55 * ragged) * (1 - 0.25 * Math.abs(u))];
    for (let row = Math.max(1, Math.floor(foot)); row <= Math.min(HIGH - 2, top); row += 1) {
      const down = (top - row) / high;
      const white = down < snow * (0.55 + 0.9 * rng());
      const tone = lit * (white ? 1 - 0.35 * down : 1.25 - 0.8 * down);
      const at = 4 * (row * WIDE * CELLS + cell * WIDE + column);
      (white ? [188, 200, 220] : [30, 41, 46]).forEach((value, channel) => {
        page[at + channel] = Math.min(255, value * tone);
      });
      page[at + 3] = 255;
    }
  }
}

/** 一棵樹：由下往上一層一層疊，同一層先畫兩邊的、再畫朝著我們的。 */
function paintTree(page: Uint8Array, cell: number, { reach, layers, tall: [thick, crown], snow }: Species, rng: Rng): void {
  for (let layer = 0; layer < layers; layer += 1) {
    const t = layer / (layers - 1);
    const [far, y] = [reach(t), lerp(thick, crown, t ** 0.92)];
    const count = Math.max(1, Math.round(far / 6));
    const sides = Array.from({ length: count }, (_, index) => ((index + 0.15 + 0.7 * rng()) / count) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const side of sides) {
      const size = 0.45 + 0.55 * Math.min(1, far / 24);
      const spot = [WIDE / 2 + side * far, y - 0.16 * far * Math.abs(side) + 3 * (rng() - 0.5)] as const;
      spray(page, cell, spot, [(7 + 5 * rng()) * size, thick * size * (0.85 + 0.3 * rng())], 1.12 - 0.42 * Math.abs(side) - 0.12 * rng(), snow, rng);
    }
  }
}

function paintTrees(): Uint8Array {
  const rng = createRng(0xced);
  const page = new Uint8Array(4 * WIDE * CELLS * HIGH);
  for (let at = 0; at < page.length; at += 4) {
    // 樹外面透明的地方也要有樹的顏色：縮小的時候邊緣才不會變白或變黑。
    const blank = Math.floor(at / 4 / WIDE) % CELLS === CELLS - 1;
    page.set(blank ? [255, 255, 255, 255] : [70, 80, 92, 0], at);
  }
  for (let cell = 0; cell < CELLS - 1; cell += 1) {
    paintTree(page, cell, cell < CEDARS ? cedar(rng) : broadleaf(rng), rng);
  }
  return page;
}

// ── 種樹 ─────────────────────────────────────────────────────────────────

export interface Tree {
  readonly foot: Vector3;
  readonly tall: number;
  /** 紙片朝哪裡（弧度，0 是南）。 */
  readonly turn: number;
  readonly kind: 'cedar' | 'broadleaf';
  readonly tone: number;
}

/** 一片一片立著的樹，合成一個網格；ridge 是只有顏色的山稜（顏色在頂點上）。 */
export function woods(trees: readonly Tree[], ridge: readonly BufferGeometry[], rng: Rng): BufferGeometry {
  const [positions, normals, uvs, colors, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  for (const { foot, tall, turn, kind, tone } of trees) {
    const cell = kind === 'cedar' ? Math.floor(rng() * CEDARS) : CEDARS + Math.floor(rng() * (CELLS - 1 - CEDARS));
    const [half, mirrored, first] = [tall * (0.23 + 0.05 * rng()), rng() < 0.5, positions.length / 3];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
      positions.push(foot.x + side * half * cos, foot.y + up * tall, foot.z - side * half * sin);
      normals.push(sin, 0, cos);
      uvs.push((cell + (side > 0 !== mirrored ? 0.99 : 0.01)) / CELLS, up);
      // 樹腳在前一排的影子裡：一排一排才分得開。
      const light = tone * (up === 0 ? 0.42 : 1.06);
      colors.push(light, light, light);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  for (const piece of ridge) {
    const first = positions.length / 3;
    positions.push(...piece.getAttribute('position').array);
    normals.push(...piece.getAttribute('normal').array);
    colors.push(...piece.getAttribute('color').array);
    uvs.push(...Array.from({ length: piece.getAttribute('position').count }, () => [1 - 0.5 / CELLS, 0.5]).flat());
    indices.push(...Array.from(piece.getIndex()?.array ?? [], (index) => first + index));
  }
  const geometry = new BufferGeometry();
  const set = (name: string, values: readonly number[], size: number): void => {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  };
  set('position', positions, 3);
  set('normal', normals, 3);
  set('uv', uvs, 2);
  set('color', colors, 3);
  return geometry.setIndex(indices);
}

/** 樹的邊緣交給 MSAA 一點一點淡掉，遠處的樹梢才不會變成一粒一粒的雜點。 */
const SOFT_EDGE = /* glsl */ `
float needles = smoothstep( alphaTest, alphaTest + max( fwidth( diffuseColor.a ), 0.02 ), diffuseColor.a );
if ( needles < 0.05 ) discard;
diffuseColor.a = needles;
`;

let sheet: DataTexture | undefined;
/** 光已經在顏色裡：夜裡的雪光很暗，照遊戲裡山坡上的雪調的；霧照常。 */
export function createWoodsMaterial(): MeshBasicMaterial {
  if (sheet === undefined) {
    sheet = new DataTexture(paintTrees(), WIDE * CELLS, HIGH, RGBAFormat);
    sheet.colorSpace = SRGBColorSpace;
    sheet.minFilter = LinearMipmapLinearFilter;
    sheet.magFilter = LinearFilter;
    sheet.generateMipmaps = true;
    sheet.anisotropy = 4;
    sheet.needsUpdate = true;
  }
  const material = new MeshBasicMaterial({ map: sheet, vertexColors: true, alphaTest: 0.4, alphaToCoverage: true });
  material.color.setRGB(0.062, 0.077, 0.112);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <alphatest_fragment>', SOFT_EDGE);
  };
  material.customProgramCacheKey = () => 'cedars';
  return material;
}
