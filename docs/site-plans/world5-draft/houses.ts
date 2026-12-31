import { onsenHouses } from './onsen.ts';
import { paHouses } from './pa.ts';
import { towerHouses } from './tower.ts';
export const HOUSES: any = { ...paHouses, ...onsenHouses, ...towerHouses };
