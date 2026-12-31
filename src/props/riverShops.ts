// 5-2 櫻花河街的一排店：七間由南往北，一樓是店、樓上住人，每一間的材質、招牌與高度都不一樣。
// 自己的座標：正面朝 +Z（街），x 往北，y = 0 是人行道；各間在 riverShops*.ts，這裡合起來、做木頭與瓦的網格、調玻璃。單位是英尺。
import { DoubleSide, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { extend, replaceOnce } from '../materials/shaderPatch';
import { createWoodMaterial } from './backyardHouses';
import { createSigns } from './japanSigns';
import { smallTiles } from './neonKit';
import { bakery } from './riverShopsBakery';
import { books } from './riverShopsBooks';
import { cafe } from './riverShopsCafe';
import { florist } from './riverShopsFlorist';
import { goods } from './riverShopsGoods';
import { BACK, createShop, LOTS, type Lot, type Shop } from './riverShopsKit';
import { sweets } from './riverShopsSweets';
import { western } from './riverShopsWestern';
import { assembleBuilding, panel, resurface, type BuildingOptions, type Cover } from './storefrontKit';
import { paintKawara } from './teaTextures';

/** 店裡要看得清楚：倒影比一般的店面淡（與 hinodeMart.ts 相同）。low 只映得到天空，再淡一點。 */
const GLASS = {
  low: { ior: 1.6, specularIntensity: 0.45, roughness: 0.1, opacity: 0.12 },
  high: { ior: 2.5, specularIntensity: 1, roughness: 0.05, opacity: 0.3 },
} as const;

/** 改玻璃的法線：樓上的微微仰著，映著天空；一樓的往下傾，映的是暗的馬路，店裡才看得清楚。 */
function clearGlass(row: Group, detail: BuildingOptions['detail']): void {
  const glass = row.getObjectByName(`${row.name}:glass`);
  if (glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    glass.material.setValues(GLASS[detail]);
    const [positions, normals] = [glass.geometry.getAttribute('position'), glass.geometry.getAttribute('normal')];
    for (let index = 0; index < normals.count; index += 1) {
      const upper = positions.getY(index) > ftToM(12);
      normals.setXYZ(index, ...new Vector3(normals.getX(index), upper ? 0.12 : -0.3, normals.getZ(index)).normalize().toArray());
    }
  }
}

/** 染色的板子沒有漆可以剝：露出來的舊木頭壓暗，不然黑板子上一道一道白的刮痕。 */
function stainedWood(): MeshStandardMaterial {
  const material = createWoodMaterial();
  extend(material, 'riverStain', (shader) => {
    shader.fragmentShader = replaceOnce(shader.fragmentShader, 'sC.rgb * uSurfOverTint', 'sC.rgb * 0.2');
  });
  return material;
}

/** storefrontKit 沒有的兩種料，各一個網格。 */
function extra(kind: 'wood' | 'tiles', pieces: readonly BufferGeometry[], material: Material): Mesh {
  const scale = ftToM(1);
  const mesh = new Mesh(mergeGeometries([...pieces]).scale(scale, scale, scale), material);
  mesh.name = `riverShops:${kind}`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  material.shadowSide = DoubleSide;
  return mesh;
}
function kawara(detail: BuildingOptions['detail']): MeshStandardMaterial {
  const map = paintKawara(detail === 'high' ? 256 : 128);
  return new MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, vertexColors: true, map, ...(detail === 'high' ? { bumpMap: map, bumpScale: 1.2 } : {}) });
}

const SHOPS: readonly ((shop: Shop) => void)[] = [bakery, florist, cafe, books, sweets, goods, western];
/** 雨棚、披簷與陽台底下的牆與東西照到的天光比較少。 */
const COVERS: readonly Cover[] = [
  { x0: -103.5, x1: -74.5, y: 8.4 }, { x0: -73, x1: -48, y: 8.4 }, { x0: -46.5, x1: -15.5, y: 8.4 }, { x0: -14.4, x1: 13.4, y: 8.9 },
  { x0: 14, x1: 44, y: 9.7 }, { x0: 45, x1: 78, y: 8.4 }, { x0: 85, x1: 106.6, y: 8.4 },
];

export function createRiverShops(options: BuildingOptions): Group {
  const shop = createShop(options);
  for (const build of SHOPS) {
    build(shop);
  }
  const { parts, faces } = shop;
  const lots: readonly Lot[] = Object.values(LOTS);
  // 兩間之間的縫：往裡一點就封起來，才不會看穿到後面的天空。
  lots.slice(1).forEach((lot, index) => {
    const other = lots[index] ?? lot;
    const height = Math.min(...[lot, other].map(({ top, eave = top }) => eave)) - 0.5;
    parts.matte.push(panel(other.x1 - 0.1, lot.x0 + 0.1, 0, height, -1.2, 0x1d1a17));
  });
  const row = assembleBuilding('riverShops', parts, { ...options, covers: COVERS, blocks: lots.map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: BACK, top })) });
  resurface(row, 'brick', smallTiles());
  clearGlass(row, options.detail);
  row.add(extra('wood', parts.wood, stainedWood()), extra('tiles', parts.tiles, kawara(options.detail)));
  // 樓上的室外機是借來的零件，牌面沒有給亮度：給一個，才不會多一個網格。
  const lit = faces.map((face) => (face.cloth === true || face.glow !== undefined ? face : { ...face, glow: 0.4 }));
  return row.add(...createSigns('riverShops', lit, options));
}
