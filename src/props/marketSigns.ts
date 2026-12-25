// 樣板關 1-1 的標示：出口的停車再開（地面字與八角牌）、無障礙車格的圖案與立牌、入口的店名矮牌。
// 地面字的畫法與別關相同（groundMarkings.ts），招牌用同一張文字表。位置是英尺，照基地平面圖。
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Texture,
} from 'three';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import { PROP_SIGNS, signText } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { createPaintPlane, drawRoadText, paintTexture } from './groundMarkings';
import { LOT_CENTERS_FT, MARKET_FT as M } from './marketLot';
import { createSignMesh } from './signs';

const STOP_RED = '#a8231c';
const ACCESS_BLUE = '#1f56a0';
const WHITE = '#f2f0e8';

/**
 * 無障礙標誌：頭、身體與腿、手臂、輪子。畫在邊長 size 的方塊裡，(left, top) 是左上角。
 * 顏色用畫布目前的 strokeStyle 與 fillStyle。
 */
function drawAccessSymbol(context: CanvasRenderingContext2D, left: number, top: number, size: number): void {
  const at = (x: number, y: number): [number, number] => [left + x * size, top + y * size];
  const line = (width: number, ...points: readonly (readonly [number, number])[]): void => {
    context.lineWidth = width * size;
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) {
        context.moveTo(...at(x, y));
      } else {
        context.lineTo(...at(x, y));
      }
    });
    context.stroke();
  };
  context.lineCap = 'butt';
  context.lineJoin = 'round';
  context.beginPath();
  context.arc(...at(0.4, 0.13), 0.075 * size, 0, Math.PI * 2);
  context.fill();
  line(0.095, [0.41, 0.23], [0.45, 0.54], [0.66, 0.54], [0.77, 0.82], [0.87, 0.78]);
  line(0.065, [0.42, 0.37], [0.64, 0.37]);
  context.lineWidth = 0.075 * size;
  context.beginPath();
  context.arc(...at(0.44, 0.65), 0.245 * size, degToRad(28), degToRad(248));
  context.stroke();
}

/** 牌面的貼圖；沒有 DOM（單元測試）就沒有。 */
function plateTexture(widthPx: number, heightPx: number, draw: (context: CanvasRenderingContext2D) => void): Texture | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const context = canvas.getContext('2d');
  if (context === null) {
    return undefined;
  }
  draw(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function stopTexture(): Texture | undefined {
  return plateTexture(256, 256, (context) => {
    const octagon = (radius: number, color: string): void => {
      context.fillStyle = color;
      context.beginPath();
      for (let corner = 0; corner < 8; corner += 1) {
        const angle = ((corner + 0.5) * Math.PI) / 4;
        context.lineTo(128 + radius * Math.cos(angle), 128 + radius * Math.sin(angle));
      }
      context.fill();
    };
    octagon(128, STOP_RED);
    octagon(122, WHITE);
    octagon(114, STOP_RED);
    context.fillStyle = WHITE;
    drawRoadText(context, PROP_SIGNS.stop, 128, 166, 172, 76);
  });
}

/** 藍底白圖案的立牌，下面兩行字。 */
function accessPlateTexture(): Texture | undefined {
  return plateTexture(192, 384, (context) => {
    context.fillStyle = ACCESS_BLUE;
    context.fillRect(0, 0, 192, 232);
    context.fillStyle = WHITE;
    context.fillRect(0, 232, 192, 152);
    context.strokeStyle = WHITE;
    drawAccessSymbol(context, 8, 28, 176);
    context.fillStyle = ACCESS_BLUE;
    drawRoadText(context, PROP_SIGNS.vanAccessible, 96, 292, 170, 30);
    drawRoadText(context, PROP_SIGNS.minimumFine, 96, 356, 170, 26);
  });
}

function solid(geometry: BufferGeometry, material: MeshStandardMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(ftToM(x), ftToM(y), ftToM(z));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const boxFt = (x: number, y: number, z: number): BoxGeometry => new BoxGeometry(ftToM(x), ftToM(y), ftToM(z));

/** 一根方管立桿，桿頂一片牌子；牌面朝 facingDeg（heading），背面是鋁的原色。 */
function postSign(face: BufferGeometry, texture: Texture | undefined, color: string, metal: MeshStandardMaterial, topFt: number, faceHalfFt: number): Group {
  const sign = new Group();
  const paint = new MeshStandardMaterial({ roughness: 0.45, color: texture === undefined ? color : 0xffffff, ...(texture === undefined ? {} : { map: texture }) });
  const front = solid(face, paint, 0, topFt - faceHalfFt, 0.13);
  const back = solid(face, metal, 0, topFt - faceHalfFt, 0.11);
  back.rotation.y = Math.PI;
  sign.add(solid(boxFt(0.17, topFt, 0.17), metal, 0, topFt / 2, 0), front, back);
  return sign;
}

/** 入口的店名矮牌：石材的底座、深色的牌箱、兩面都有字。牌面朝街道（南）。 */
function monumentSign(centerX: number, z: number): Group {
  const sign = new Group();
  sign.name = 'monumentSign';
  const stone = createScenerySurface('brick', { color: 0xa08a72, roughness: 0.92, metalness: 0 });
  const cap = createScenerySurface('pavement');
  const cabinet = createScenerySurface('paintedMetal', { color: 0x3a2b22, roughness: 0.6, metalness: 0.1 });
  sign.add(
    solid(boxFt(9.4, 1.9, 1.8), stone, centerX, 1.2, z),
    solid(boxFt(9.8, 0.25, 2.2), cap, centerX, 2.27, z),
    solid(boxFt(8.6, 2.9, 1.1), cabinet, centerX, 3.85, z),
  );
  const rows = [
    { text: signText('open_lot', 'MAPLE HOLLOW MARKET'), style: 'clubMinor', y: 4.55, height: 1.25 },
    { text: signText('open_lot', "HANK'S HARDWARE"), style: 'shopA', y: 3.1, height: 0.95 },
  ] as const;
  for (const { text, style, y, height } of rows) {
    for (const facing of [0, 1]) {
      const out = facing === 0 ? 0.57 : -0.57;
      sign.add(
        createSignMesh({
          text,
          style,
          x: ftToM(centerX),
          y: ftToM(y),
          z: ftToM(z + out),
          facingRad: facing === 0 ? Math.PI : 0,
          widthM: ftToM(8),
          heightM: ftToM(height),
          glow: 0,
        }),
      );
    }
  }
  return sign;
}

export function createMarketSigns(): Group {
  const signs = new Group();
  signs.name = 'marketSigns';
  const metal = new MeshStandardMaterial({ color: 0x9da3a6, roughness: 0.5, metalness: 0.7 });
  const octagon = new CircleGeometry(ftToM(1.35), 8, Math.PI / 8);
  const plate = new PlaneGeometry(ftToM(1.2), ftToM(2.4));
  const stop = stopTexture();
  const access = accessPlateTexture();
  const stopPaint = paintTexture(6, 8, (context, width, height) => {
    drawRoadText(context, PROP_SIGNS.stop, width / 2, height * 0.98, width * 0.96, height * 0.96);
  });
  const symbolPaint = paintTexture(4, 4, (context, width) => {
    context.strokeStyle = context.fillStyle;
    drawAccessSymbol(context, width * 0.06, width * 0.02, width * 0.9);
  });
  const aislePaint = paintTexture(7, 3.4, (context, width, height) => {
    const [no = '', parking = ''] = PROP_SIGNS.noParking.split(' ');
    drawRoadText(context, no, width / 2, height * 0.42, width * 0.3, height * 0.36);
    drawRoadText(context, parking, width / 2, height * 0.94, width * 0.94, height * 0.36);
  });
  const ground = (name: string, x: number, z: number, headingDeg: number, width: number, length: number, texture: Texture | undefined): Mesh =>
    createPaintPlane(name, ftToM(x), ftToM(z), degToRad(headingDeg), ftToM(width), ftToM(length), texture);

  for (const lot of LOT_CENTERS_FT) {
    // 出場的車道（車頭朝南的人讀的）。
    signs.add(ground('stopPaint', lot - 7, 44.5, 180, 6, 8, stopPaint));
    const stopSign = postSign(octagon, stop, STOP_RED, metal, 8.4, 1.35);
    stopSign.position.set(ftToM(lot - M.throatHalf - 2), 0, ftToM(53.4));
    stopSign.rotation.y = headingToRotationY(0) + Math.PI;
    // 車頭朝西開進車格的人讀的。
    signs.add(stopSign);
    signs.add(ground('accessPaint', lot - 15.6, -35, 270, 4, 4, symbolPaint));
    signs.add(ground('aislePaint', lot - 15.4, -44, 270, 7, 3.4, aislePaint));
    const accessSign = postSign(plate, access, ACCESS_BLUE, metal, 7.6, 1.2);
    accessSign.position.set(ftToM(lot - M.lotHalf - 1.2), 0, ftToM(-35));
    accessSign.rotation.y = Math.PI / 2;
    signs.add(accessSign);
  }
  signs.add(monumentSign(22.4, 51.6));
  return signs;
}
