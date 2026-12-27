// 4-7 下雨的傍晚：1960 年代的漢堡得來速 PICKLE ROCKET——折板屋頂、大片的玻璃、頂著酸黃瓜火箭的高招牌。
// 屋頂 pickleRoof.ts、屋頂上的招牌 pickleSigns.ts、外牆 pickleWalls.ts 與 pickleBack.ts、店裡 pickleInterior.ts、
// 高招牌 picklePylon.ts、走道上的東西 pickleYard.ts、燈 pickleLights.ts。座標見 pickleKit.ts。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { thinned } from './nightSouthKit';
import { backSides } from './pickleBack';
import { interior } from './pickleInterior';
import { createPaintedSteel } from './pickleKit';
import { PICKLE_ROCKET_SOLIDS } from './pickleLights';
import { rocketPylon } from './picklePylon';
import { foldedRoof } from './pickleRoof';
import { roofSigns } from './pickleSigns';
import { walls } from './pickleWalls';
import { yard } from './pickleYard';
import { dimGlassAtNight, resurface, type BuildingOptions } from './storefrontKit';

export { PICKLE_ROCKET_LIGHTS, PICKLE_ROCKET_SOLIDS } from './pickleLights';

export function createPickleRocket(options: BuildingOptions): Group {
  const parts = createAlleyParts();
  foldedRoof(parts, options);
  roofSigns(parts, signText('open_lot', 'PICKLE ROCKET'), options);
  walls(parts, signText('open_lot', 'OPEN'), options);
  backSides(parts, signText('open_lot', 'PICK UP'), options);
  interior(parts, options);
  rocketPylon(parts, signText('open_lot', 'DRIVE THRU'), options);
  yard(parts, options);
  if (options.detail === 'low') {
    for (const pieces of Object.values(parts)) {
      pieces.forEach(thinned);
    }
  }
  const building = assembleAlley('pickleRocket', parts, { ...options, blocks: PICKLE_ROCKET_SOLIDS });
  return dimGlassAtNight(resurface(building, 'trim', createPaintedSteel()), options);
}
