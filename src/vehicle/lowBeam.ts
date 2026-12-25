// 近光燈的配光，做成一張貼圖給 SpotLight.map。真的車頭燈照在牆上不是一個圓，是一片寬扁的光，上緣有一條平的
// 明暗截止線（右邊稍高：看得到路牌，又不刺對向的眼睛）；照在地上是從車前鋪開的一片。
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import { radToDeg } from '../core/units';
import { HEADLIGHT_CONFIG } from '../render/renderConfig';

const CONFIG = HEADLIGHT_CONFIG.lowBeam;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/** 截止線在這個方向的高度（度；燈的水平線 = 0）。 */
export function cutoffDeg(rightDeg: number): number {
  return CONFIG.cutoffLeftDeg + (CONFIG.cutoffRightDeg - CONFIG.cutoffLeftDeg) * smoothstep(0, CONFIG.kinkDeg, rightDeg);
}

/**
 * 往這個方向有多亮（0–1）。
 * @param rightDeg 正前方往右幾度
 * @param upDeg 燈的水平線往上幾度
 */
export function lowBeamBrightness(rightDeg: number, upDeg: number): number {
  const below = cutoffDeg(rightDeg) - upDeg;
  const bell = (value: number, spread: number): number => Math.exp(-((value / spread) ** 2));
  const across =
    CONFIG.centerShare * bell(rightDeg, CONFIG.centerSpreadDeg) + (1 - CONFIG.centerShare) * bell(rightDeg, CONFIG.wideSpreadDeg);
  const down = below > 0 ? bell(below, CONFIG.downSpreadDeg) : 1;
  // 截止線以上不是全黑：燈罩的散光讓牆的上半也有一點亮。
  const stray = CONFIG.strayLight * bell(Math.min(below, 0), CONFIG.straySpreadDeg);
  return across * down * Math.max(smoothstep(-CONFIG.cutoffSoftnessDeg, CONFIG.cutoffSoftnessDeg, below), stray);
}

/** 光錐的半角是 halfAngleRad 時的配光圖：u 往右、v 往上，中心是燈的正前方。 */
export function createLowBeamTexture(halfAngleRad: number): DataTexture {
  const size = CONFIG.textureSize;
  const reach = Math.tan(halfAngleRad);
  const angleDeg = (index: number): number => radToDeg(Math.atan(((2 * (index + 0.5)) / size - 1) * reach));
  const data = new Uint16Array(size * size * 4);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const value = DataUtils.toHalfFloat(lowBeamBrightness(angleDeg(column), angleDeg(row)));
      data.fill(value, (row * size + column) * 4, (row * size + column) * 4 + 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, HalfFloatType);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
