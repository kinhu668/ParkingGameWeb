// 室內車庫的外殼（純視覺，沒有碰撞）：環氧地坪，以及天花板和吊在上面的東西。
// 四周的牆、場內的牆、柱子、限高桿是關卡的障礙物與邊界（obstacleMeshes.ts），不在這裡。
// 天花板那一組（roof）在鏡頭高過天花板時整組藏起來，看到的是剖面；它不投影（主光代替的就是天花板上的燈），
// 也不登記成鏡頭的擋塊或會淡掉的擺設。
import { Group, Mesh, PlaneGeometry } from 'three';
import { ftToM } from '../core/units';
import type { BoundsFt, ObbFt } from '../level/collision';
import type { ObstacleType } from '../level/obstacleTypes';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { PropsQualitySettings } from '../render/quality';
import { GARAGE_CONFIG } from '../render/renderConfig';
import { BOUNDS_STYLES } from './obstacleMeshes';

/** 蓋外殼要用到的關卡資料。LevelDefinition（有 bounds 的）本身就符合這個形狀。 */
export interface GarageShellSource {
  readonly boundsFt: BoundsFt;
  /** 柱子（garage_column）、牆與其他障礙物：樑與燈管照著柱位排。 */
  readonly obstaclesFt: readonly (ObbFt & { readonly type: ObstacleType })[];
}

export interface GarageShell {
  /** 整個外殼；roof 是它的子物件。 */
  readonly root: Group;
  /** 天花板與吊在上面的東西（樑、燈管、管線）。 */
  readonly roof: Group;
}

/**
 * 建立車庫的外殼（世界座標）。
 * @param props 這個畫質級別的擺設密度
 * @param hdr 這個級別是不是走高動態範圍的後製鏈（決定燈管的亮度）
 */
export function createGarageShell(
  source: GarageShellSource,
  _props: PropsQualitySettings,
  _hdr: boolean,
): GarageShell {
  const { minXFt, maxXFt, minZFt, maxZFt } = source.boundsFt;
  // 地坪與天花板都蓋到牆的外緣。
  const wallFt = BOUNDS_STYLES.parking_garage.depthFt;
  const widthM = ftToM(maxXFt - minXFt + 2 * wallFt);
  const lengthM = ftToM(maxZFt - minZFt + 2 * wallFt);
  const centerX = ftToM((minXFt + maxXFt) / 2);
  const centerZ = ftToM((minZFt + maxZFt) / 2);

  const root = new Group();
  root.name = 'garageShell';

  const floor = new Mesh(
    new PlaneGeometry(widthM, lengthM).rotateX(-Math.PI / 2),
    createScenerySurface('epoxy'),
  );
  floor.name = 'garageFloor';
  floor.position.set(centerX, 0, centerZ);
  floor.receiveShadow = true;
  root.add(floor);

  const roof = new Group();
  roof.name = 'garageRoof';
  // 天花板只有朝下的那一面。
  const ceiling = new Mesh(
    new PlaneGeometry(widthM, lengthM).rotateX(Math.PI / 2),
    createScenerySurface('concrete'),
  );
  ceiling.name = 'garageCeiling';
  ceiling.position.set(centerX, ftToM(GARAGE_CONFIG.ceilingFt), centerZ);
  roof.add(ceiling);
  root.add(roof);

  return { root, roof };
}
