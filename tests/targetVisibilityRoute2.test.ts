// 目標車位看得到、或有指標（targetVisibilitySuite.ts）：沿平地各關另外一半的參考路線。
import { FLAT_LEVELS } from './flatLevels';
import { targetAlongRoute } from './targetVisibilitySuite';

targetAlongRoute(FLAT_LEVELS.filter((_, index) => index % 2 === 1));
