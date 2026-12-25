// 開場鏡頭（openingCameraSuite.ts）：原型關與第 1 世界。
import { LEVELS } from '../src/level/levelCatalog';
import { openingViews } from './openingCameraSuite';

openingViews(LEVELS.filter(({ world }) => world <= 1));
