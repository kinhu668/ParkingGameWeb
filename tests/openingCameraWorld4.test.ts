// 開場鏡頭（openingCameraSuite.ts）：第 4 世界。
import { LEVELS } from '../src/level/levelCatalog';
import { openingViews } from './openingCameraSuite';

openingViews(LEVELS.filter(({ world }) => world >= 4));
