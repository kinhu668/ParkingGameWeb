// 5-1 四周的茶園：茶列、田埂與農路、防霜的風扇、農家與後面的雜木林。單位是英尺，座標與關卡相同。
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { assembleBuilding, type BuildingOptions } from './storefrontKit';
import { createFarms } from './teaFarm';
import { createLand } from './teaLand';
import { createTeaRows } from './teaRows';
import { paintKawara } from './teaTextures';
import { createTeaTrees } from './teaTrees';
import { createWeeds } from './teaWeeds';

export function createTeaFields({ detail, lampsLit }: BuildingOptions): Group {
  const { parts, blocks } = createFarms(detail);
  const fields = assembleBuilding('teaFields', parts, { detail, lampsLit, blocks });
  const map = paintKawara(detail === 'high' ? 256 : 128);
  const scale = ftToM(1);
  const tiles = new Mesh(
    mergeGeometries(parts.tiles).scale(scale, scale, scale),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, vertexColors: true, map, ...(detail === 'high' ? { bumpMap: map, bumpScale: 1.2 } : {}) }),
  );
  tiles.name = 'teaFields:tiles';
  tiles.castShadow = true;
  tiles.receiveShadow = true;
  return fields.add(tiles, createLand(detail), ...createTeaRows(detail), ...createTeaTrees(detail), createWeeds(detail));
}
