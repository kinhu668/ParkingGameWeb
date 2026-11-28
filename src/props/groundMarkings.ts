// 地面標示（不會撞到、不進判定、純視覺）。exit 關的出口帶：靠車那一邊的出口線、地上的 EXIT 字與箭頭、帶子右側的 EXIT 牌。
// 線、字、箭頭用 2D canvas 畫成一張貼圖，貼在一片平貼地面的平面上（舊漆：略透、有剝落的斑點，每次都一樣）。
// 沒有 DOM 的環境（單元測試）畫不了貼圖：那片平面退回成素色的漆，位置與大小不變。
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { forward, headingToRotationY, right } from '../core/heading';
import { createRng } from '../core/rng';
import { ftToM, mToFt } from '../core/units';
import { PROP_SIGNS } from '../level/environmentSigns';
import type { ParkingSpot } from '../level/parkingJudge';
import { GROUND_MARKING_CONFIG as CONFIG, SPOT_MARKING_CONFIG } from '../render/renderConfig';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import { createSignMesh } from './signs';

/** 出口帶的位置與大小（判定用的那一個矩形）。 */
export type ExitBand = Pick<ParkingSpot, 'x' | 'z' | 'widthM' | 'lengthM' | 'headingRad'>;

/**
 * 出口帶地面漆的版面（英尺；along = 從出口線往開出去的方向量，across = 以帶子中線為 0）。
 * 帶子比 `fullDepthFt` 淺時，字與箭頭等比例縮短（線寬不變）；不會畫出帶子。
 */
export function exitPaintLayout(
  widthFt: number,
  depthFt: number,
): {
  /** 出口線：橫跨整個帶寬，從 along = 0 到 lineFt。 */
  readonly lineFt: number;
  /** EXIT 字的範圍。 */
  readonly text: { readonly fromFt: number; readonly toFt: number; readonly widthFt: number };
  /** 箭頭：尾端到尖端（指向開出去的方向）與整體寬度。 */
  readonly arrow: { readonly fromFt: number; readonly toFt: number; readonly widthFt: number };
} {
  const scale = Math.min(1, depthFt / CONFIG.exit.fullDepthFt);
  const { lineFt, textFromFt, textToFt, arrowFromFt, arrowToFt } = CONFIG.exit;
  return {
    lineFt,
    text: {
      fromFt: textFromFt * scale,
      toFt: textToFt * scale,
      widthFt: Math.min(CONFIG.exit.textWidthFt, widthFt * CONFIG.exit.maxWidthFraction),
    },
    arrow: {
      fromFt: arrowFromFt * scale,
      toFt: arrowToFt * scale,
      widthFt: Math.min(CONFIG.exit.arrowWidthFt, widthFt * CONFIG.exit.maxWidthFraction),
    },
  };
}

/** 在漆上打出剝落的斑點（固定種子：每次畫出來都一樣）。 */
function chipPaint(context: CanvasRenderingContext2D, width: number, height: number): void {
  const rng = createRng(CONFIG.chipSeed);
  context.globalCompositeOperation = 'destination-out';
  const chips = Math.round((width * height) / CONFIG.pxPerChip);
  for (let index = 0; index < chips; index += 1) {
    context.globalAlpha = 0.35 + 0.65 * rng();
    context.beginPath();
    context.arc(rng() * width, rng() * height, 0.6 + 2.2 * rng() * rng(), 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

/** 出口帶的地面漆貼圖（畫布的下緣是出口線、上方是開出去的方向）；沒有 DOM 就回傳 undefined。 */
function exitPaintTexture(widthFt: number, depthFt: number): Texture | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const pxPerFt = Math.min(CONFIG.maxPxPerFt, CONFIG.maxTexturePx / Math.max(widthFt, depthFt));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.round(widthFt * pxPerFt));
  canvas.height = Math.max(16, Math.round(depthFt * pxPerFt));
  const context = canvas.getContext('2d');
  if (context === null) {
    return undefined;
  }
  const layout = exitPaintLayout(widthFt, depthFt);
  /** along（英尺）→ 畫布的 y（下緣是 0）。 */
  const y = (alongFt: number): number => canvas.height - alongFt * pxPerFt;
  const centerX = canvas.width / 2;
  context.fillStyle = CONFIG.paintColor;

  // 出口線。
  context.fillRect(0, y(layout.lineFt), canvas.width, layout.lineFt * pxPerFt);

  // EXIT：路面字是拉長的（從駕駛座低角度看才不會扁掉），所以先照寬度定字級，再把高度拉到版面的範圍。
  const textWidthPx = layout.text.widthFt * pxPerFt;
  const textHeightPx = (layout.text.toFt - layout.text.fromFt) * pxPerFt;
  const fontPx = 100;
  context.font = `bold ${fontPx}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  const metrics = context.measureText(PROP_SIGNS.exit);
  const capHeightPx = metrics.actualBoundingBoxAscent;
  context.save();
  context.translate(centerX, y(layout.text.fromFt));
  context.scale(textWidthPx / metrics.width, textHeightPx / capHeightPx);
  context.fillText(PROP_SIGNS.exit, 0, 0);
  context.restore();

  // 箭頭：桿子＋三角形的頭，指向畫布上方。
  const halfHead = (layout.arrow.widthFt / 2) * pxPerFt;
  const halfStem = halfHead * CONFIG.exit.arrowStemFraction;
  const tipY = y(layout.arrow.toFt);
  const tailY = y(layout.arrow.fromFt);
  const neckY = tipY + (tailY - tipY) * CONFIG.exit.arrowHeadFraction;
  context.beginPath();
  context.moveTo(centerX, tipY);
  context.lineTo(centerX + halfHead, neckY);
  context.lineTo(centerX + halfStem, neckY);
  context.lineTo(centerX + halfStem, tailY);
  context.lineTo(centerX - halfStem, tailY);
  context.lineTo(centerX - halfStem, neckY);
  context.lineTo(centerX - halfHead, neckY);
  context.closePath();
  context.fill();

  chipPaint(context, canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * EXIT 牌立在哪裡（世界座標，公尺）：帶子的右緣（面向開出去的方向）、出口線再往裡一點。
 * 牌面朝著開過來的車。
 */
export function exitSignPosition(band: ExitBand): { readonly x: number; readonly z: number } {
  const ahead = forward(band.headingRad);
  const side = right(band.headingRad);
  const alongM = -band.lengthM / 2 + ftToM(CONFIG.sign.pastLineFt);
  const acrossM = band.widthM / 2;
  return {
    x: band.x + ahead.x * alongM + side.x * acrossM,
    z: band.z + ahead.z * alongM + side.z * acrossM,
  };
}

/**
 * exit 關出口帶的標示：地面漆（出口線、EXIT、箭頭）＋一面 EXIT 牌。只收陰影不投影的漆面不畫進濕地的倒影。
 * @param lit 牌面要不要自己亮（黃昏與夜晚）
 */
export function createExitMarking(band: ExitBand, lit: boolean): Group {
  const group = new Group();
  group.name = 'exit-marking';

  const widthFt = mToFt(band.widthM);
  const depthFt = mToFt(band.lengthM);
  const texture = exitPaintTexture(widthFt, depthFt);
  const paint = new Mesh(
    // PlaneGeometry 立在 XY 平面；繞 X 轉 −90° 躺平之後 +Y 變成本地 −Z（開出去的方向），貼圖的上方就是出口的方向。
    new PlaneGeometry(band.widthM, band.lengthM).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({
      color: SPOT_MARKING_CONFIG.color,
      roughness: SPOT_MARKING_CONFIG.roughness,
      metalness: 0,
      transparent: true,
      // 沒有貼圖（沒有 DOM）時整片都是漆，壓得很淡。
      opacity: texture === undefined ? 0.12 : SPOT_MARKING_CONFIG.opacity,
      depthWrite: false,
      ...(texture === undefined ? {} : { map: texture }),
    }),
  );
  paint.name = 'exit-paint';
  paint.position.set(band.x, SPOT_MARKING_CONFIG.liftM, band.z);
  paint.rotation.y = headingToRotationY(band.headingRad);
  paint.receiveShadow = true;
  paint.userData[SKIP_GROUND_REFLECTION] = true;
  group.add(paint);

  // 牌子：一根桿子、一片底板，正面是 EXIT（招牌的做法），背面是素面的底板。
  const { sign } = CONFIG;
  const at = exitSignPosition(band);
  const facingRad = band.headingRad + Math.PI;
  const metal = new MeshStandardMaterial({ color: sign.metalColor, roughness: 0.55, metalness: 0.6 });
  const post = new Mesh(
    new BoxGeometry(ftToM(sign.postFt), ftToM(sign.topFt), ftToM(sign.postFt)),
    metal,
  );
  post.position.set(at.x, ftToM(sign.topFt) / 2, at.z);
  post.rotation.y = headingToRotationY(band.headingRad);
  post.castShadow = true;
  const plateY = ftToM(sign.topFt - sign.heightFt / 2);
  const back = new Mesh(
    new BoxGeometry(ftToM(sign.widthFt), ftToM(sign.heightFt), ftToM(sign.plateFt)),
    metal,
  );
  // 底板在桿子朝車的那一面；牌面再往外一點，不與底板共面。
  const toward = forward(facingRad);
  const plateOutM = ftToM(sign.postFt / 2 + sign.plateFt / 2);
  back.position.set(at.x + toward.x * plateOutM, plateY, at.z + toward.z * plateOutM);
  back.rotation.y = headingToRotationY(band.headingRad);
  back.castShadow = true;
  const faceOutM = plateOutM + ftToM(sign.plateFt / 2 + 0.02);
  const face = createSignMesh({
    text: PROP_SIGNS.exit,
    style: 'street',
    x: at.x + toward.x * faceOutM,
    y: plateY,
    z: at.z + toward.z * faceOutM,
    facingRad,
    widthM: ftToM(sign.widthFt - 0.1),
    heightM: ftToM(sign.heightFt - 0.1),
    glow: lit ? sign.glow : 0,
  });
  group.add(post, back, face);
  return group;
}
