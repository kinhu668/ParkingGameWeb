// 目標車位看得到、或有指標（targetVisibilitySuite.ts）：沿第 3 世界四座車庫的參考路線。
import { worldLevels } from '../src/level/levelCatalog';
import { targetAlongRoute } from './targetVisibilitySuite';

targetAlongRoute(worldLevels(3));
