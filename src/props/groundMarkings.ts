// 地面標示（不會撞到、不進判定、純視覺）。
// 1. exit 關的出口帶：靠車那一邊的出口線、地上的 EXIT 字與箭頭、帶子右側的 EXIT 牌。
// 2. 關卡的 `markings`：出口方向的箭頭（exit_arrow：EXIT 字＋箭頭）、小車位的 COMPACT 字（compact）、
//    消防通道（fire_lane：紅色斜線、左緣的紅色路緣漆、FIRE LANE／NO PARKING 字，左緣立一面牌子）。
// 線、字、箭頭用 2D canvas 畫成貼圖，貼在平貼地面的平面上（舊漆：略透、有剝落的斑點，每次都一樣）。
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
import { degToRad, ftToM, mToFt } from '../core/units';
import { PROP_SIGNS } from '../level/environmentSigns';
import type { LevelMarkingFt } from '../level/levelSchema';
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

type Painter = (
  context: CanvasRenderingContext2D,
  widthPx: number,
  heightPx: number,
  pxPerFt: number,
) => void;

/** 畫一張地面漆的貼圖（畫布的下緣是靠近的那一邊、上方是 heading）；沒有 DOM 就回傳 undefined。 */
export function paintTexture(widthFt: number, depthFt: number, paint: Painter): Texture | undefined {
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
  context.fillStyle = CONFIG.paintColor;
  paint(context, canvas.width, canvas.height, pxPerFt);
  chipPaint(context, canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * 路面字：拉長的（從駕駛座低角度看才不會扁掉），所以先照寬度定字級，再把高度拉到指定的範圍。
 * baselineY 是字的下緣（靠近的那一邊）。
 */
export function drawRoadText(
  context: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  widthPx: number,
  heightPx: number,
): void {
  context.font = 'bold 100px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  const metrics = context.measureText(text);
  context.save();
  context.translate(centerX, baselineY);
  context.scale(widthPx / metrics.width, heightPx / metrics.actualBoundingBoxAscent);
  context.fillText(text, 0, 0);
  context.restore();
}

/** 箭頭：桿子＋三角形的頭，從 tailY 指向 tipY（畫布上方）。 */
function drawArrow(
  context: CanvasRenderingContext2D,
  centerX: number,
  tailY: number,
  tipY: number,
  halfHead: number,
): void {
  const halfStem = halfHead * CONFIG.exit.arrowStemFraction;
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
}

/** 出口帶的地面漆貼圖（畫布的下緣是出口線、上方是開出去的方向）。 */
function exitPaintTexture(widthFt: number, depthFt: number): Texture | undefined {
  return paintTexture(widthFt, depthFt, (context, widthPx, heightPx, pxPerFt) => {
    const layout = exitPaintLayout(widthFt, depthFt);
    /** along（英尺）→ 畫布的 y（下緣是 0）。 */
    const y = (alongFt: number): number => heightPx - alongFt * pxPerFt;
    context.fillRect(0, y(layout.lineFt), widthPx, layout.lineFt * pxPerFt);
    drawRoadText(
      context,
      PROP_SIGNS.exit,
      widthPx / 2,
      y(layout.text.fromFt),
      layout.text.widthFt * pxPerFt,
      (layout.text.toFt - layout.text.fromFt) * pxPerFt,
    );
    drawArrow(
      context,
      widthPx / 2,
      y(layout.arrow.fromFt),
      y(layout.arrow.toFt),
      (layout.arrow.widthFt / 2) * pxPerFt,
    );
  });
}

/**
 * 一片平貼地面的漆：中心、方向、大小（公尺），貼圖的上方朝 heading。只收陰影、不寫深度、不畫進濕地的倒影。
 * 沒有貼圖（沒有 DOM）時整片都是漆，壓得很淡。
 */
export function createPaintPlane(
  name: string,
  x: number,
  z: number,
  headingRad: number,
  widthM: number,
  lengthM: number,
  texture: Texture | undefined,
): Mesh {
  const paint = new Mesh(
    // PlaneGeometry 立在 XY 平面；繞 X 轉 −90° 躺平之後 +Y 變成本地 −Z（heading 的方向），+X 是 heading 的右手邊。
    new PlaneGeometry(widthM, lengthM).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({
      color: SPOT_MARKING_CONFIG.color,
      roughness: SPOT_MARKING_CONFIG.roughness,
      metalness: 0,
      transparent: true,
      opacity: texture === undefined ? 0.12 : SPOT_MARKING_CONFIG.opacity,
      depthWrite: false,
      ...(texture === undefined ? {} : { map: texture }),
    }),
  );
  paint.name = name;
  paint.position.set(x, SPOT_MARKING_CONFIG.liftM, z);
  paint.rotation.y = headingToRotationY(headingRad);
  paint.receiveShadow = true;
  paint.userData[SKIP_GROUND_REFLECTION] = true;
  return paint;
}

/**
 * 立牌：一根桿子，桿頂往下一片一片的牌子（每片一行字，招牌的做法；背面是素面的底板），牌面朝 facingRad。
 * @param lit 牌面要不要自己亮（黃昏與夜晚）
 */
function createPostSign(
  texts: readonly string[],
  x: number,
  z: number,
  facingRad: number,
  lit: boolean,
): Mesh[] {
  const { sign } = CONFIG;
  const metal = new MeshStandardMaterial({ color: sign.metalColor, roughness: 0.55, metalness: 0.6 });
  const post = new Mesh(new BoxGeometry(ftToM(sign.postFt), ftToM(sign.topFt), ftToM(sign.postFt)), metal);
  post.position.set(x, ftToM(sign.topFt) / 2, z);
  post.rotation.y = headingToRotationY(facingRad);
  post.castShadow = true;
  // 底板在桿子朝車的那一面；牌面再往外一點，不與底板共面。
  const toward = forward(facingRad);
  const plateOutM = ftToM(sign.postFt / 2 + sign.plateFt / 2);
  const faceOutM = plateOutM + ftToM(sign.plateFt / 2 + 0.02);
  const meshes: Mesh[] = [post];
  texts.forEach((text, index) => {
    const plateY = ftToM(sign.topFt - sign.heightFt / 2 - index * (sign.heightFt + sign.gapFt));
    const back = new Mesh(
      new BoxGeometry(ftToM(sign.widthFt), ftToM(sign.heightFt), ftToM(sign.plateFt)),
      metal,
    );
    back.position.set(x + toward.x * plateOutM, plateY, z + toward.z * plateOutM);
    back.rotation.y = headingToRotationY(facingRad);
    back.castShadow = true;
    const face = createSignMesh({
      text,
      style: 'street',
      x: x + toward.x * faceOutM,
      y: plateY,
      z: z + toward.z * faceOutM,
      facingRad,
      widthM: ftToM(sign.widthFt - 0.1),
      heightM: ftToM(sign.heightFt - 0.1),
      glow: lit ? sign.glow : 0,
    });
    meshes.push(back, face);
  });
  return meshes;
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
  const texture = exitPaintTexture(mToFt(band.widthM), mToFt(band.lengthM));
  group.add(
    createPaintPlane('exit-paint', band.x, band.z, band.headingRad, band.widthM, band.lengthM, texture),
  );
  // 牌面朝著開過來的車。
  const at = exitSignPosition(band);
  group.add(...createPostSign([PROP_SIGNS.exit], at.x, at.z, band.headingRad + Math.PI, lit));
  return group;
}

/** 出口方向的箭頭：靠近的那一頭寫 EXIT，後面一支指向 heading 的箭頭。 */
function exitArrowTexture(widthFt: number, lengthFt: number): Texture | undefined {
  const { textFrom, textTo, arrowFrom, arrowTo, widthFraction } = CONFIG.exitArrow;
  return paintTexture(widthFt, lengthFt, (context, widthPx, heightPx) => {
    const y = (fraction: number): number => heightPx * (1 - fraction);
    drawRoadText(
      context,
      PROP_SIGNS.exit,
      widthPx / 2,
      y(textFrom),
      widthPx * widthFraction,
      heightPx * (textTo - textFrom),
    );
    drawArrow(context, widthPx / 2, y(arrowFrom), y(arrowTo), (widthPx * widthFraction) / 2);
  });
}

/** 小車位口的 COMPACT 字。 */
function compactTexture(widthFt: number, lengthFt: number): Texture | undefined {
  const { margin } = CONFIG.compact;
  return paintTexture(widthFt, lengthFt, (context, widthPx, heightPx) => {
    drawRoadText(
      context,
      PROP_SIGNS.compact,
      widthPx / 2,
      heightPx * (1 - margin),
      widthPx * (1 - 2 * margin),
      heightPx * (1 - 2 * margin),
    );
  });
}

/** 消防通道一段有幾片、每片多長（英尺）：整段等分，每片最接近 tileFt。 */
export function fireLaneTiles(lengthFt: number): { readonly count: number; readonly tileFt: number } {
  const count = Math.max(1, Math.round(lengthFt / CONFIG.fireLane.tileFt));
  return { count, tileFt: lengthFt / count };
}

/** 消防通道的一片：左緣的紅色路緣漆、靠近的那一段紅色斜線、後面上下兩個字（近的先讀）。 */
function fireLaneTexture(
  widthFt: number,
  tileFt: number,
  words: readonly string[],
): Texture | undefined {
  const lane = CONFIG.fireLane;
  return paintTexture(widthFt, tileFt, (context, widthPx, heightPx, pxPerFt) => {
    const y = (fraction: number): number => heightPx * (1 - fraction);
    const curbPx = lane.curbFt * pxPerFt;
    context.fillStyle = lane.color;
    context.strokeStyle = lane.color;
    context.fillRect(0, 0, curbPx, heightPx);
    // 斜線只畫在路緣漆右邊、hatchFrom–hatchTo 的範圍裡。
    context.save();
    context.beginPath();
    context.rect(curbPx, y(lane.hatchTo), widthPx - curbPx, heightPx * (lane.hatchTo - lane.hatchFrom));
    context.clip();
    context.lineWidth = lane.stripeFt * pxPerFt;
    const stepPx = lane.stripeGapFt * pxPerFt;
    context.beginPath();
    for (let offset = -heightPx; offset < widthPx + heightPx; offset += stepPx) {
      context.moveTo(offset, heightPx);
      context.lineTo(offset + heightPx, 0);
    }
    context.stroke();
    context.restore();
    const centerX = curbPx + (widthPx - curbPx) / 2;
    const textWidthPx = (widthPx - curbPx) * lane.textWidthFraction;
    words.forEach((word, index) => {
      const [from, to] = lane.wordRows[index] ?? lane.wordRows[0];
      drawRoadText(context, word, centerX, y(from), textWidthPx, heightPx * (to - from));
    });
  });
}

/**
 * 關卡 `markings` 的地面標示。
 * @param lit 牌面要不要自己亮（黃昏與夜晚）
 */
export function createLevelMarkings(markings: readonly LevelMarkingFt[], lit: boolean): Group {
  const group = new Group();
  group.name = 'level-markings';
  for (const marking of markings) {
    const headingRad = degToRad(marking.headingDeg);
    const x = ftToM(marking.centerXFt);
    const z = ftToM(marking.centerZFt);
    const widthM = ftToM(marking.widthFt);
    const lengthM = ftToM(marking.lengthFt);
    if (marking.type === 'exit_arrow') {
      const texture = exitArrowTexture(marking.widthFt, marking.lengthFt);
      group.add(createPaintPlane('exit-arrow', x, z, headingRad, widthM, lengthM, texture));
    } else if (marking.type === 'compact') {
      const texture = compactTexture(marking.widthFt, marking.lengthFt);
      group.add(createPaintPlane('compact-paint', x, z, headingRad, widthM, lengthM, texture));
    } else {
      // 消防通道：等分成幾片，FIRE LANE 與 NO PARKING 輪流；牌子立在左緣（靠牆那一邊）的中點，面向通道。
      const ahead = forward(headingRad);
      const side = right(headingRad);
      const { count, tileFt } = fireLaneTiles(marking.lengthFt);
      const textures = [PROP_SIGNS.fireLane, PROP_SIGNS.noParking].map((text) =>
        fireLaneTexture(marking.widthFt, tileFt, text.split(' ')),
      );
      for (let index = 0; index < count; index += 1) {
        const alongM = ftToM(-marking.lengthFt / 2 + (index + 0.5) * tileFt);
        group.add(
          createPaintPlane(
            'fire-lane-paint',
            x + ahead.x * alongM,
            z + ahead.z * alongM,
            headingRad,
            widthM,
            ftToM(tileFt),
            textures[index % textures.length],
          ),
        );
      }
      group.add(
        ...createPostSign(
          [PROP_SIGNS.fireLane, PROP_SIGNS.noParking],
          x - (side.x * widthM) / 2,
          z - (side.z * widthM) / 2,
          headingRad + Math.PI / 2,
          lit,
        ),
      );
    }
  }
  return group;
}
