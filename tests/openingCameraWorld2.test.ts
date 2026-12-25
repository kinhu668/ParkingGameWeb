// 開場鏡頭（openingCameraSuite.ts）：第 2、3 世界。
import { LEVELS } from '../src/level/levelCatalog';
import { openingViews } from './openingCameraSuite';

openingViews(LEVELS.filter(({ world }) => world === 2 || world === 3));
