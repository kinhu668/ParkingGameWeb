// 河邊的石牆：一張自己畫的貼圖，RGB 是顏色、A 是高度，左右接得起來。5-2 的護岸與 5-5 的粗石共用。
import { DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, RepeatWrapping, SRGBColorSpace } from 'three';
import type { VehicleDetail } from '../render/quality';

type Pixels = readonly [wide: number, tall: number];

function dataTexture(texels: Uint8Array, [wide, tall]: Pixels): DataTexture {
  const texture = new DataTexture(texels, wide, tall, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  [texture.minFilter, texture.magFilter, texture.generateMipmaps, texture.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 8];
  texture.needsUpdate = true;
  return texture;
}

/**
 * 每一種畫質只畫一次；凹凸只有 high 才算。
 * @param paint 畫出那麼大的一張石牆
 */
export function stoneWall(
  paint: (size: Pixels) => Uint8Array,
  sizes: Readonly<Record<VehicleDetail, Pixels>>,
  { roughness, bump }: { readonly roughness: number; readonly bump: number },
): (detail: VehicleDetail) => MeshStandardMaterial {
  const made = new Map<VehicleDetail, MeshStandardMaterial>();
  return (detail) => {
    const known = made.get(detail);
    if (known !== undefined) {
      return known;
    }
    const size = sizes[detail];
    const texels = paint(size);
    const map = dataTexture(texels.map((value, index) => (index % 4 === 3 ? 255 : value)), size);
    map.colorSpace = SRGBColorSpace;
    const material = new MeshStandardMaterial({ map, roughness, vertexColors: true, shadowSide: DoubleSide });
    if (detail === 'high') {
      [material.bumpMap, material.bumpScale] = [dataTexture(texels.map((_, index) => texels[index - (index % 4) + 3] ?? 0), size), bump];
    }
    made.set(detail, material);
    return material;
  };
}
