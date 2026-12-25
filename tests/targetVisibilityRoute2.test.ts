// 目標車位看得到、或有指標（targetVisibilitySuite.ts）：沿第 1 世界另外一半的參考路線。
import { worldLevels } from '../src/level/levelCatalog';
import { targetAlongRoute } from './targetVisibilitySuite';

targetAlongRoute(worldLevels(1).filter((_, index) => index % 2 === 1));
