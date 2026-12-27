// 4-1 OTTERBY'S MARKET：一九六〇年代的社區超市。一整片木頭拱撐著的弧形屋頂橫跨整棟，底下整面玻璃，前面一道白色的平雨遮，
// 上面立著紅字。玩家的車頭一開始就正對著它。各部分在旁邊的檔案：屋頂與外殼、正面、店內、走道上的東西；尺寸在 otterbyMarketKit.ts。
import { Mesh, MeshPhysicalMaterial, Vector3, type Group } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { marketFront } from './otterbyMarketFront';
import { marketHall } from './otterbyMarketInterior';
import { arcY, CANOPY, PIER, ROOF } from './otterbyMarketKit';
import { marketShell } from './otterbyMarketRoof';
import { walkGoods } from './otterbyMarketWalk';
import type { BuildingOptions } from './storefrontKit';

const SEED = 4120;

/** 鏡頭不能鑽進弧形的屋頂：用幾塊越往中間越高的方塊代替。 */
const roofBlock = (half: number): { x0: number; x1: number; front: number; back: number; base: number; top: number } => ({
  x0: -half,
  x1: half,
  front: ROOF.front,
  back: ROOF.back,
  base: CANOPY.low,
  top: arcY(half, 0),
});

/**
 * 這家店要看得到裡面的木頭弧頂：玻璃的倒影比別家淡。玩家斜斜往上看，照鏡子的話整片都是亮的天空，
 * 所以法線往下傾，映到的是柏油與車子。
 */
const GLASS = {
  low: { ior: 1.6, specularIntensity: 0.6, roughness: 0.1, opacity: 0.12 },
  high: { ior: 2.5, specularIntensity: 1, roughness: 0.06, opacity: 0.34 },
} as const;

function clearGlass(building: Group, detail: VehicleDetail): Group {
  const glass = building.getObjectByName('otterby:glass');
  if (glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    glass.material.setValues(GLASS[detail]);
    const normals = glass.geometry.getAttribute('normal');
    const tilted = new Vector3(0, -0.3, 1).normalize();
    for (let index = 0; index < normals.count; index += 1) {
      normals.setXYZ(index, tilted.x, tilted.y, tilted.z);
    }
  }
  return building;
}

export function createOtterbyMarket(options: BuildingOptions): Group {
  const { detail } = options;
  const parts = createAlleyParts();
  marketShell(parts, options, createRng(SEED));
  marketFront(parts, options, createRng(SEED + 1));
  parts.inside.push(...marketHall(detail, createRng(SEED + 2)));
  walkGoods(parts, options, createRng(SEED + 3));
  const building = assembleAlley('otterby', parts, {
    ...options,
    // 比雨遮的底面低一點：底面照得到走道反射上來的陽光，不用再暗一層；兩旁的石牆三面開敞，也不用。
    covers: [{ x0: -PIER[0], x1: PIER[0], y: CANOPY.low - 0.1 }],
    blocks: [{ x0: -61, x1: 61, front: 0, back: -104.4, top: 13 }, ...[60, 46, 30].map(roofBlock)],
  });
  return clearGlass(building, detail);
}
