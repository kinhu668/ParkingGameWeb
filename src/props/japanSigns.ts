// 日本世界的招牌（docs/web-japan-plan.md）：漢字假名沒有立體字型，用系統字型畫在畫布上，專案裡不放字型檔。
// 一個模組的招牌排進同一張大圖，照會不會亮、看不看得穿分成幾個網格。店名都是虛構的；測試裡沒有 DOM，就只有形狀、沒有貼圖。
import {
  BufferAttribute,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  MeshStandardMaterial,
  NoBlending,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { degToRad, ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { BuildingOptions } from './storefrontKit';

export type Pen = CanvasRenderingContext2D;
/** 畫一塊招牌：原點在左上角，寬高是像素。同一個函式、同樣大小的招牌只畫一次。 */
export type SignPainter = (pen: Pen, width: number, height: number) => void;

export interface SignFace {
  /** 寬、高（英尺）：決定要畫多細。 */
  readonly size: readonly [width: number, height: number];
  /** 貼在哪裡：模型自己的座標（英尺），貼圖座標 0–1 對著整塊畫面。平的用 flat()；燈籠、飄著的旗子給自己的形狀。 */
  readonly shape: BufferGeometry;
  readonly paint: SignPainter;
  /** 天黑以後自己發光的亮度（燈箱、霓虹）；不給 = 只照場景的光。 */
  readonly glow?: number;
  /** 白天也自己發光：螢幕、玻璃後面畫出來的店內。 */
  readonly always?: true;
  /** 布、鏤空的字：兩面都看得到，沒畫的地方看穿。 */
  readonly cloth?: true;
  /** 每英尺幾個像素。 */
  readonly px?: number;
}

const PX_PER_FT = 48;
/** 大圖的邊長；兩塊之間留的空隙，招牌的邊緣往外畫滿它，縮小時才不會滲進隔壁的顏色。 */
const SIDE_PX = { low: 1024, high: 2048 } as const;
const GAP_PX = 8;

/** 朝 facingDeg（0 = 北 −Z、90 = 東、180 = 南 +Z = 模型的正面）的一塊平面，中心在 (x, y, z)；leanDeg > 0 = 上緣往前傾。 */
export function flat([width, height]: SignFace['size'], [x, y, z]: readonly [number, number, number], facingDeg = 180, leanDeg = 0): BufferGeometry {
  return new PlaneGeometry(width, height).rotateX(degToRad(leanDeg)).rotateY(degToRad(180 - facingDeg)).translate(x, y, z);
}

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** 由高到矮，一排一排放進 side × side 的大圖；放不下就整批縮小一點再放。 */
export function packRegions(sizes: readonly (readonly [width: number, height: number])[], side: number): Region[] {
  const order = sizes.map((_, index) => index).sort((a, b) => (sizes[b]?.[1] ?? 0) - (sizes[a]?.[1] ?? 0));
  for (let scale = 1; ; scale *= 0.95) {
    const regions: Region[] = [];
    let [x, y, row] = [0, 0, 0];
    for (const index of order) {
      const [width, height] = (sizes[index] ?? [0, 0]).map((size) => Math.max(1, Math.round(size * scale))) as [number, number];
      if (x + width + 2 * GAP_PX > side) {
        [x, y, row] = [0, y + row, 0];
      }
      regions[index] = { x: x + GAP_PX, y: y + GAP_PX, width, height };
      x += width + 2 * GAP_PX;
      row = Math.max(row, height + 2 * GAP_PX);
    }
    if (regions.every((region) => region.x + region.width + GAP_PX <= side && region.y + region.height + GAP_PX <= side)) {
      return regions;
    }
  }
}

/** 把每一塊畫到大圖上，邊緣的顏色往外延伸到空隙裡。 */
function paintAtlas(cells: readonly AtlasCell[], regions: readonly Region[], side: number): CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [side, side];
  // 同一個漢字，日文與中文的字形不一樣。
  canvas.lang = 'ja';
  const pen = canvas.getContext('2d');
  if (pen === null) {
    return null;
  }
  cells.forEach(({ paint }, index) => {
    const { x, y, width, height } = regions[index] ?? { x: 0, y: 0, width: 1, height: 1 };
    pen.save();
    pen.beginPath();
    pen.rect(x, y, width, height);
    pen.clip();
    pen.translate(x, y);
    paint(pen, width, height);
    pen.restore();
  });
  // 從一份拷貝拿邊緣的顏色：畫布每畫自己一次，瀏覽器就要整張複製一次。
  const copy = document.createElement('canvas');
  [copy.width, copy.height] = [side, side];
  copy.getContext('2d')?.drawImage(canvas, 0, 0);
  for (const { x, y, width, height } of regions) {
    for (const [fromX, wide, toX, acrossPx] of [[x, 1, x - GAP_PX, GAP_PX], [x, width, x, width], [x + width - 1, 1, x + width, GAP_PX]] as const) {
      pen.drawImage(copy, fromX, y, wide, 1, toX, y - GAP_PX, acrossPx, GAP_PX);
      pen.drawImage(copy, fromX, y + height - 1, wide, 1, toX, y + height, acrossPx, GAP_PX);
    }
    pen.drawImage(copy, x, y, 1, height, x - GAP_PX, y, GAP_PX, height);
    pen.drawImage(copy, x + width - 1, y, 1, height, x + width, y, GAP_PX, height);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export interface AtlasCell {
  readonly width: number;
  readonly height: number;
  readonly paint: SignPainter;
}

/** 幾塊畫面排進一張 side × side 的大圖（像素）；on 複製一個形狀，把它的貼圖座標（0–1）換到第 index 塊上。 */
export function createAtlas(cells: readonly AtlasCell[], side: number): { map: CanvasTexture | null; on: (shape: BufferGeometry, index: number) => BufferGeometry } {
  const regions = packRegions(cells.map(({ width, height }) => [width, height]), side);
  return {
    map: paintAtlas(cells, regions, side),
    on: (shape, index) => {
      const { x, y, width, height } = regions[index] ?? { x: 0, y: 0, width: 1, height: 1 };
      const geometry = shape.clone();
      const uv = geometry.getAttribute('uv');
      if (geometry.index === null) {
        geometry.setIndex(Array.from({ length: uv.count }, (_, vertex) => vertex));
      }
      for (let vertex = 0; vertex < uv.count; vertex += 1) {
        uv.setXY(vertex, (x + uv.getX(vertex) * width) / side, 1 - (y + (1 - uv.getY(vertex)) * height) / side);
      }
      return geometry;
    },
  };
}

/** 布的輪廓。擋到鏡頭而淡掉的替身：alpha 已經乘上不透明度，先除回來才能挖洞；它又混色又算覆蓋率，所以開根號（與 blossoms.ts 的花瓣一樣）。 */
const CLOTH_CUT = /* glsl */ `
float cloth = diffuseColor.a / opacity;
cloth = smoothstep( alphaTest, alphaTest + max( fwidth( cloth ), 0.02 ), cloth );
if ( cloth < 0.05 ) discard;
diffuseColor.a = cloth * sqrt( opacity );
`;

/**
 * 一個模組的全部招牌。開燈只換材質與亮度，哪一塊在哪個網格不變。
 * @param name 模組的名字；網格叫 `name:signs`、`name:glow`（燈箱）、`name:screens`（白天也亮）、`name:cloth`、`name:neon`（鏤空的燈箱）
 * @param side 貼圖的邊長；只有一兩塊小的，用小一點的就夠
 */
export function createSigns(name: string, faces: readonly SignFace[], { detail, lampsLit }: BuildingOptions, side: number = SIDE_PX[detail]): Mesh[] {
  // 同一個畫法、同樣大小：共用一格。
  const kept: SignFace[] = [];
  const cells = faces.map((face) => {
    const same = kept.findIndex(({ paint, size, px }) => paint === face.paint && px === face.px && size.join() === face.size.join());
    return same === -1 ? kept.push(face) - 1 : same;
  });
  const { map, on } = createAtlas(kept.map(({ size: [width, height], px = PX_PER_FT, paint }) => ({ width: width * px, height: height * px, paint })), side);

  const groups = new Map<string, BufferGeometry[]>();
  faces.forEach((face, index) => {
    const { shape, glow, always = false, cloth = false } = face;
    const kind = glow === undefined ? (cloth ? 'cloth' : 'signs') : cloth ? 'neon' : always ? 'screens' : 'glow';
    const geometry = on(shape, cells[index] ?? 0);
    // 多亮寫在頂點顏色裡。
    const brightness = lampsLit || always ? (glow ?? 1) : 1;
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(geometry.getAttribute('uv').count * 3).fill(brightness), 3));
    groups.set(kind, [...(groups.get(kind) ?? []), geometry]);
  });

  const scale = ftToM(1);
  return [...groups].map(([kind, geometries]) => {
    const [selfLit, cloth] = [kind === 'screens' || (lampsLit && (kind === 'glow' || kind === 'neon')), kind === 'cloth' || kind === 'neon'];
    const common = { map, vertexColors: true, ...(cloth ? { side: DoubleSide, alphaTest: 0.5, alphaToCoverage: true } : {}) };
    const material: Material = selfLit ? new MeshBasicMaterial(common) : new MeshStandardMaterial({ ...common, roughness: cloth ? 0.9 : 0.55 });
    if (cloth) {
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', CLOTH_CUT);
      };
      material.customProgramCacheKey = () => 'japanCloth';
    }
    const mesh = new Mesh(mergeGeometries(geometries).scale(scale, scale, scale), material);
    mesh.name = `${name}:${kind}`;
    // 牌子的影子由後面的板子投；布自己投。
    mesh.castShadow = kind === 'cloth';
    mesh.receiveShadow = !selfLit;
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = cloth;
    if (selfLit && !cloth) {
      // 自己發光的不吃環境光遮蔽（與 storefrontKit.ts 的 inside 一樣）。
      mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
    }
    return mesh;
  });
}

// ── 畫招牌用的筆 ─────────────────────────────────────────────

/** 黑體、明體：依序是 Windows、Mac 與 iPhone、Android 內建的日文字型。 */
const FONTS = {
  gothic: '"Yu Gothic","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","Meiryo","MS PGothic",sans-serif',
  mincho: '"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","Noto Serif JP","MS PMincho",serif',
} as const;
/** 字一律用這個字級，再縮放成要的大小：瀏覽器每遇到一個新的字級，都要重新找字型、重量一次。 */
const LETTER_PX = 100;
/** 直排時要轉過來的字、要往右上靠的小字。 */
const TURNED = /[ー〜～…（）()「」-]/;
const SMALL = /[ぁぃぅぇぉっゃゅょァィゥェォッャュョ、。]/;

export interface Lettering {
  readonly color?: string;
  readonly font?: keyof typeof FONTS;
  /** 100–900；沒有那麼粗的字型會用最接近的。 */
  readonly weight?: number;
  readonly vertical?: true;
  /** 描邊的顏色；粗細是字級的幾成。 */
  readonly outline?: string;
  readonly outlineWidth?: number;
}

/** 把字塞進一個框（像素）：照框的高度定字級，太寬就壓扁；直排時一個字一格往下。 */
export function write(
  pen: Pen,
  text: string,
  [x, y, width, height]: readonly [x: number, y: number, width: number, height: number],
  { color = '#fff', font = 'gothic', weight = 900, vertical, outline, outlineWidth = 0.16 }: Lettering = {},
): void {
  const letters = vertical === true ? [...text] : [text];
  const step = height / letters.length;
  const size = vertical === true ? Math.min(step, width) * 0.98 : height * 0.9;
  pen.save();
  [pen.textAlign, pen.textBaseline, pen.lineJoin] = ['center', 'middle', 'round'];
  pen.font = `${String(weight)} ${String(LETTER_PX)}px ${FONTS[font]}`;
  [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [color, outline ?? color, LETTER_PX * outlineWidth];
  letters.forEach((letter, index) => {
    const nudge = vertical === true && SMALL.test(letter) ? size * 0.12 : 0;
    pen.save();
    pen.translate(x + width / 2 + nudge, y + step * (index + 0.5) - nudge + size * 0.04);
    if (vertical === true && TURNED.test(letter)) {
      pen.rotate(Math.PI / 2);
    }
    pen.scale(Math.min(size / LETTER_PX, width / pen.measureText(letter).width), size / LETTER_PX);
    if (outline !== undefined) {
      pen.strokeText(letter, 0, 0);
    }
    pen.fillText(letter, 0, 0);
    pen.restore();
  });
  pen.restore();
}

/** 塗滿一個方塊（像素）。 */
export function fillBox(pen: Pen, color: string, x: number, y: number, width: number, height: number): void {
  pen.fillStyle = color;
  pen.fillRect(x, y, width, height);
}
