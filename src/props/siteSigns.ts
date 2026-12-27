// 基地的標示：出口的停車再開（地面字與八角牌）、禁止進入、無障礙車格的圖案與立牌、入口的店名矮牌。地面字的畫法與別關相同
// （groundMarkings.ts），招牌用同一張文字表。位置來自基地資料（src/sites/），單位是英尺。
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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import { PROP_SIGNS } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { GroundMark, MonumentPlan, SignPost, SitePlan } from '../sites/sitePlan';
import { createPaintPlane, drawRoadText, paintTexture } from './groundMarkings';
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

/** 白底、紅圓、中間一條白槓，槓的上下各一行字。 */
function doNotEnterTexture(): Texture | undefined {
  return plateTexture(256, 256, (context) => {
    context.fillStyle = WHITE;
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = STOP_RED;
    context.beginPath();
    context.arc(128, 128, 120, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = WHITE;
    context.fillRect(32, 108, 192, 40);
    const words = PROP_SIGNS.doNotEnter.split(' ');
    drawRoadText(context, words.slice(0, 2).join(' '), 128, 92, 138, 42);
    drawRoadText(context, words.slice(2).join(' '), 128, 206, 128, 42);
  });
}

/** 藍底白圖案的立牌，下面是罰款；廂型車格多一行字。 */
function accessTexture(van: boolean): Texture | undefined {
  return plateTexture(192, 384, (context) => {
    context.fillStyle = ACCESS_BLUE;
    context.fillRect(0, 0, 192, 232);
    context.fillStyle = WHITE;
    context.fillRect(0, 232, 192, 152);
    context.strokeStyle = WHITE;
    drawAccessSymbol(context, 8, 28, 176);
    context.fillStyle = ACCESS_BLUE;
    if (van) {
      drawRoadText(context, PROP_SIGNS.vanAccessible, 96, 292, 170, 30);
    }
    drawRoadText(context, PROP_SIGNS.minimumFine, 96, van ? 356 : 322, 170, 26);
  });
}

function solid(geometry: BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(ftToM(x), ftToM(y), ftToM(z));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const boxFt = (x: number, y: number, z: number): BoxGeometry => new BoxGeometry(ftToM(x), ftToM(y), ftToM(z));

/** 同一種標示擺到每一個位置、合成一份：在原點做好的幾何，−Z 轉到 headingDeg 的方向。 */
const spread = (geometry: BufferGeometry, spots: readonly (GroundMark | SignPost)[]): BufferGeometry =>
  mergeGeometries(
    spots.map(({ x, z, headingDeg }) =>
      geometry.clone().rotateY(headingToRotationY(degToRad(headingDeg))).translate(ftToM(x), 0, ftToM(z)),
    ),
  );

/** 立牌：方管的桿子，桿頂一片牌子，背面是鋁的原色。同一種牌面一個網格，桿子與背面全部合在一起。 */
function postSigns(posts: readonly SignPost[]): Mesh[] {
  if (posts.length === 0) {
    return [];
  }
  const accessFace = new PlaneGeometry(ftToM(1.2), ftToM(2.4));
  const plates = {
    stop: { face: new CircleGeometry(ftToM(1.35), 8, Math.PI / 8), draw: stopTexture, color: STOP_RED, topFt: 8.4, halfFt: 1.35 },
    doNotEnter: { face: new PlaneGeometry(ftToM(2.5), ftToM(2.5)), draw: doNotEnterTexture, color: STOP_RED, topFt: 8.4, halfFt: 1.25 },
    access: { face: accessFace, draw: () => accessTexture(false), color: ACCESS_BLUE, topFt: 7.6, halfFt: 1.2 },
    vanAccess: { face: accessFace, draw: () => accessTexture(true), color: ACCESS_BLUE, topFt: 7.6, halfFt: 1.2 },
  };
  const signs: Mesh[] = [];
  const metal: BufferGeometry[] = [];
  for (const [kind, { face, draw, color, topFt, halfFt }] of Object.entries(plates)) {
    const spots = posts.filter((post) => post.kind === kind);
    if (spots.length === 0) {
      continue;
    }
    const centerY = ftToM(topFt - halfFt);
    const texture = draw();
    const front = face.clone().rotateY(Math.PI).translate(0, centerY, ftToM(-0.13));
    signs.push(solid(spread(front, spots), new MeshStandardMaterial({ roughness: 0.45, ...(texture === undefined ? { color } : { map: texture }) })));
    metal.push(
      spread(boxFt(0.17, topFt, 0.17).translate(0, ftToM(topFt / 2), 0), spots),
      spread(face.clone().translate(0, centerY, ftToM(-0.11)), spots),
    );
  }
  return [...signs, solid(mergeGeometries(metal), new MeshStandardMaterial({ color: 0x9da3a6, roughness: 0.5, metalness: 0.7 }))];
}

/** 入口的店名矮牌：石材的底座、深色的牌箱、兩面都有字。 */
function monumentSign({ x: centerX, z, rows }: MonumentPlan): Group {
  const sign = new Group();
  sign.name = 'monumentSign';
  const stone = createScenerySurface('brick', { color: 0xa08a72, roughness: 0.92, metalness: 0 });
  const cap = createScenerySurface('pavement');
  const cabinet = new MeshStandardMaterial({ color: 0x3a2b22, roughness: 0.5, metalness: 0.1 });
  sign.add(
    solid(boxFt(9.4, 1.9, 1.8), stone, centerX, 1.2, z),
    solid(boxFt(9.8, 0.25, 2.2), cap, centerX, 2.27, z),
    solid(boxFt(8.6, 2.9, 1.1), cabinet, centerX, 3.85, z),
  );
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

export function createSiteSigns(plan: SitePlan): Group {
  const signs = new Group();
  signs.name = 'siteSigns';
  // 地面字：名字、寬、長（英尺）、貼圖。同一種的合成一個網格。
  const paint = {
    stop: {
      name: 'stopPaint',
      width: 6,
      length: 8,
      texture: paintTexture(6, 8, (context, width, height) => {
        drawRoadText(context, PROP_SIGNS.stop, width / 2, height * 0.98, width * 0.96, height * 0.96);
      }),
    },
    access: {
      name: 'accessPaint',
      width: 4,
      length: 4,
      texture: paintTexture(4, 4, (context, width) => {
        context.strokeStyle = context.fillStyle;
        drawAccessSymbol(context, width * 0.06, width * 0.02, width * 0.9);
      }),
    },
    noParking: {
      name: 'aislePaint',
      width: 7,
      length: 3.4,
      texture: paintTexture(7, 3.4, (context, width, height) => {
        const [no = '', parking = ''] = PROP_SIGNS.noParking.split(' ');
        drawRoadText(context, no, width / 2, height * 0.42, width * 0.3, height * 0.36);
        drawRoadText(context, parking, width / 2, height * 0.94, width * 0.94, height * 0.36);
      }),
    },
  };
  for (const [kind, { name, width, length, texture }] of Object.entries(paint)) {
    const spots = plan.marks.filter((mark) => mark.kind === kind);
    if (spots.length > 0) {
      const plane = createPaintPlane(name, 0, 0, 0, ftToM(width), ftToM(length), texture);
      plane.geometry = spread(plane.geometry, spots);
      signs.add(plane);
    }
  }
  for (const sign of postSigns(plan.posts)) {
    signs.add(sign);
  }
  if (plan.monument !== null) {
    signs.add(monumentSign(plan.monument));
  }
  return signs;
}
