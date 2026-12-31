// 天氣：天氣的 id、`?weather=` 的解析、以及「網址蓋過關卡 JSON」的規則。不 import three、不碰 DOM。
// 每種天氣長什麼樣子（天空、太陽、霧、地面、雨、閃電、路燈）在 render/weatherPresets.ts。
import {
  DEFAULT_LEVEL_WEATHER,
  GARAGE_ENVIRONMENT,
  OUTDOOR_WEATHERS,
  type LevelDefinition,
  type LevelWeather,
} from '../level/levelSchema';

/** 天氣的 id：與關卡 JSON 的 `weather` 欄位是同一組值（戶外的八種，加上地下車庫的 garage）。 */
export type WeatherId = LevelWeather;

/** 戶外的八種天氣（clear、dusk、rain、wet、storm、night、rain_night、snow_night）：`?weather=` 選得到的就是這幾種。地下車庫的 garage 不在裡面。 */
export const WEATHER_IDS: readonly WeatherId[] = OUTDOOR_WEATHERS;

const WEATHER_PARAM = 'weather';

/** 天黑的天氣。 */
export function isNight(weather: WeatherId): boolean {
  return weather === 'night' || weather === 'rain_night' || weather === 'snow_night';
}

function isWeatherId(value: string): value is WeatherId {
  return (WEATHER_IDS as readonly string[]).includes(value);
}

/** `?weather=<id>`（不分大小寫、去掉前後空白）；沒給或不認得回傳 undefined。 */
export function parseWeatherParam(urlSearch: string): WeatherId | undefined {
  const value = new URLSearchParams(urlSearch).get(WEATHER_PARAM)?.trim().toLowerCase();
  return value !== undefined && isWeatherId(value) ? value : undefined;
}

/**
 * 這一場要用的天氣：`?weather=` 蓋過關卡 JSON；網址沒給（或不認得）就用關卡的；沒有關卡就是 clear。
 * 車庫的燈與日光照自己的天氣算好：`?weather=` 不作用。
 */
export function resolveWeather(urlSearch: string, level?: Pick<LevelDefinition, 'environment' | 'weather'>): WeatherId {
  if (level?.environment === GARAGE_ENVIRONMENT) {
    return level.weather;
  }
  return parseWeatherParam(urlSearch) ?? level?.weather ?? DEFAULT_LEVEL_WEATHER;
}
