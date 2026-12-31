// 日本世界好幾個模組都用得到的小東西：紙燈籠、冷氣室外機。座標是模型自己的英尺。
import { CircleGeometry, LatheGeometry, RingGeometry, Vector2, type BufferGeometry } from 'three';
import { degToRad } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { bar, block, shade, type Point } from './partShapes';
import { fillBox, write, type SignFace, type SignPainter } from './japanSigns';
import { disc, tube, type Parts } from './storefrontKit';

/** 燈籠的紙：竹骨一圈一圈，中間透光、上下暗；字在前後兩面各寫一次。一排一樣的燈籠共用同一個。 */
export const lanternPaint =
  (text: string, paper: string, ink: string): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, paper, 0, 0, width, height);
    const light = pen.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, 'rgba(50,8,0,0.5)');
    light.addColorStop(0.5, 'rgba(255,238,200,0.22)');
    light.addColorStop(1, 'rgba(50,8,0,0.5)');
    pen.fillStyle = light;
    pen.fillRect(0, 0, width, height);
    for (const side of [0.25, 0.75]) {
      write(pen, text, [width * (side - 0.12), height * 0.12, width * 0.24, height * 0.76], { color: ink, ...([...text].length > 1 ? { vertical: true } : {}) });
    }
    const ribs = 13;
    for (let rib = 1; rib < ribs; rib += 1) {
      fillBox(pen, 'rgba(40,10,0,0.2)', 0, (rib / ribs) * height, width, Math.max(1, height * 0.008));
    }
  };

export interface Lantern {
  /** 紙的部分最寬的半徑、高度。 */
  readonly radius: number;
  readonly height: number;
  readonly paint: SignPainter;
  readonly glow: number;
  /** 字朝哪邊（0 = 北、90 = 東、180 = 南）；背面也有。 */
  readonly facingDeg?: number;
}

/** 掛著的紙燈籠：[x, y, z] 是上面黑圈的頂端。紙放進 faces，黑圈與掛鉤放進 parts。 */
export function lantern(parts: Parts, faces: SignFace[], [x, y, z]: Point, { radius, height, paint, glow, facingDeg = 180 }: Lantern, detail: VehicleDetail): void {
  const [rows, sides] = detail === 'high' ? [26, 24] : [6, 12];
  const [ring, black] = [height * 0.09, 0x17120f];
  const low = y - ring - height;
  const profile = Array.from({ length: rows + 1 }, (_, row) => {
    const from = Math.abs((2 * row) / rows - 1);
    // 竹骨撐出來的一圈一圈。
    const rib = detail === 'high' && row % 2 === 1 ? 0.985 : 1;
    return new Vector2(radius * (1 - 0.4 * from ** 3.2) * rib, low + (row / rows) * height);
  });
  // 貼圖的一圈從 +Z 往 +X 走；字畫在四分之一與四分之三的地方，把 +X 那一面轉到正面。
  const shape = new LatheGeometry(profile, sides).rotateY(degToRad(90 - facingDeg)).translate(x, 0, z);
  faces.push({ size: [2 * Math.PI * radius, height], shape, paint, glow, px: 72 });
  const end = radius * 0.62;
  parts.enamel.push(
    tube(end, end, ring, x, y - ring, z, black, sides),
    disc(end, x, y, z, black, sides),
    tube(end, end, ring, x, low - ring, z, black, sides),
  );
  parts.matte.push(tinted(new CircleGeometry(end, sides).rotateX(Math.PI / 2).translate(x, low - ring + 0.01, z), 0x2a2019));
}

/**
 * 分離式冷氣的室外機（80 × 29 × 60 公分）：[x, y, z] 是背面底邊的中間，背後留了散熱的空隙；facingDeg 是風扇朝的方向。
 * 站在地上、陽台上或牆上的架子都行，架子另外做。
 */
export function outdoorUnit(parts: Parts, [x, y, z]: Point, facingDeg: number, detail: VehicleDetail, color = 0xdcd9cd): void {
  const [half, tall, front] = [1.31, 1.95, 1.25];
  const [fanX, fanY, fan] = [-0.36, 1.02, 0.76];
  const sides = detail === 'high' ? 28 : 12;
  const ring = (inner: number, outer: number, out: number, tint: number): BufferGeometry =>
    tinted(new RingGeometry(inner, outer, sides).translate(fanX, fanY, front + out), tint);
  const metal = [
    block(-half, half, 0.12, tall, 0.3, front, color),
    ring(fan, fan + 0.07, 0.03, shade(color, 0.86)),
    ...(detail === 'high' ? [0.2, 0.38, 0.56].map((radius) => ring(radius, radius + 0.03, 0.05, shade(color, 0.82))) : []),
    // 右邊的檢修蓋、側面的接管蓋。
    block(0.62, half - 0.05, 0.3, tall - 0.14, front, front + 0.03, shade(color, 0.96)),
    block(half, half + 0.12, 0.3, 1.1, 0.5, 1, shade(color, 0.9)),
  ];
  const matte = [
    tinted(new CircleGeometry(fan, sides).translate(fanX, fanY, front + 0.02), 0x2b2e2f),
    ...[-0.85, 0.85].map((foot) => block(foot - 0.16, foot + 0.16, 0, 0.12, 0.2, front + 0.1, 0x2a2b2b)),
    // 白色包帶的冷媒管，往後彎進牆裡。
    bar([half + 0.06, 0.75, 0.75], [half + 0.06, 0.75, 0], 0.16, 0xcfcabb),
  ];
  const turn = (piece: BufferGeometry): BufferGeometry => piece.rotateY(degToRad(180 - facingDeg)).translate(x, y, z);
  parts.metal.push(...metal.map(turn));
  parts.matte.push(...matte.map(turn));
}
