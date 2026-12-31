// 基地上的建築與大件佈景：資料檔用名字指定（SitePlan.buildings）。每一個的本地座標：正面在 z = 0、朝 +Z（南），
// y = 0 是人行道的頂面；加油站站在柏油上，原點是棚子的中心；籬笆後面的房子朝 −Z。
// 車開得進去的（電影院樓下、後巷的車庫）直接用關卡的座標，y = 0 是柏油。
import type { Group } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { Terrain } from '../level/terrain';
import type { LightPanel } from '../render/lightBake';
import { turnDegOf, type SiteBuilding } from '../sites/sitePlan';
import { AIRFIELD_LIGHTS, AIRFIELD_SOLIDS, createAirfield } from './airfield';
import { AIRPORT_BOOTH_LIGHTS, AIRPORT_BOOTH_SOLIDS, createAirportBooth } from './airportBooth';
import { ALLEY_HOMES_LIGHTS, ALLEY_HOMES_SOLIDS, HOME_GARAGE_ROOM, createAlleyHomes } from './alleyHomes';
import { ALLEY_WEST_LIGHTS, ALLEY_WEST_SOLIDS, createAlleyWest } from './alleyWest';
import { APARTMENT_BASEMENT_LIGHTS, APARTMENT_BASEMENT_SOLIDS, createApartmentBasement } from './apartmentBasement';
import { createBackyards } from './backyards';
import { createBayNorth, createBaySouth } from './bayHomes';
import { createBeachBluff } from './beachBluff';
import { createBeachShore } from './beachShore';
import { BRICK_GARAGE_LIGHTS, BRICK_GARAGE_SOLIDS, createBrickGarage } from './brickGarage';
import { CINEMA_FRONT_LIGHTS, CINEMA_FRONT_SOLIDS, createCinemaFront } from './cinemaFront';
import { CINEMA_HALL_LIGHTS, CINEMA_HALL_SOLIDS, createCinemaHall } from './cinemaHall';
import { CITY_GARAGE_LIGHTS, CITY_GARAGE_ROOM, CITY_GARAGE_SOLIDS, createCityGarage } from './cityGarage';
import { createClubFront } from './clubFront';
import { createClubSide } from './clubSide';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { createDiner } from './diner';
import { DINING_NORTH_LIGHTS, DINING_NORTH_SOLIDS, createDiningNorth } from './diningNorth';
import { DINING_PARKLET_LIGHTS, DINING_PARKLET_SOLIDS, createDiningParklet } from './diningParklet';
import { DINING_SOUTH_LIGHTS, DINING_SOUTH_SOLIDS, createDiningSouth } from './diningSouth';
import { createDuskNorth, createDuskSouth } from './duskHomes';
import { GARAGE_ROOFTOP_LIGHTS, GARAGE_ROOFTOP_SOLIDS, createGarageRooftop } from './garageRooftop';
import { createGasStation } from './gasStation';
import { createMainNorth } from './mainNorth';
import { createMainSouth } from './mainSouth';
import { NIGHT_NORTH_LIGHTS, NIGHT_NORTH_SOLIDS, createNightNorth } from './nightNorth';
import { NIGHT_SOUTH_LIGHTS, NIGHT_SOUTH_SOLIDS, createNightSouth } from './nightSouth';
import { NEON_WEST_LIGHTS, NEON_WEST_SOLIDS, createNeonWest } from './neonWest';
import { createNurseryYard } from './nurseryYard';
import { ORDER_ISLAND_LIGHTS, ORDER_ISLAND_SOLIDS, createOrderIsland } from './orderIsland';
import { createOtterbyMarket } from './otterbyMarket';
import { PICKLE_ROCKET_LIGHTS, PICKLE_ROCKET_SOLIDS, createPickleRocket } from './pickleRocket';
import { createPlazaRow } from './plazaStores';
import { PUBLIC_GARAGE_LIGHTS, PUBLIC_GARAGE_SOLIDS, createPublicGarage } from './publicGarage';
import { createPublicStreet } from './publicStreet';
import { createRainNorth, createRainPark } from './rainHomes';
import { SHUTTLE_BUS_LIGHTS, SHUTTLE_BUS_SOLIDS, createShuttleBus } from './shuttleBus';
import { createStorefrontRow } from './storefront';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';
import { createHinodeMart } from './hinodeMart';
import {
  ONSEN_BRIDGE_LIGHTS, ONSEN_INN_LIGHTS, ONSEN_INN_SOLIDS, ONSEN_SHOPS_LIGHTS, ONSEN_SHOPS_SOLIDS, ONSEN_STREETSIDE_LIGHTS, REST_LOT_LIGHTS, REST_STOP_LIGHTS, REST_STOP_SOLIDS,
  createOnsenBridge, createOnsenEast, createOnsenHills, createOnsenInn, createOnsenShops, createOnsenStreetside, createParkingTower, createRestLot, createRestRamps,
  createRestSkyline, createRestStop, createTowerEast, createTowerSkyline, createTowerStreetside, createTowerWest,
} from './japanDrafts';
import { createFujiView } from './fujiView';
import { createTeaFields } from './teaFields';
import { createCherryTrees } from './cherryTrees';
import { createRiverBanks } from './riverBanks';
import { SHOWA_NORTH_LIGHTS, SHOWA_NORTH_SOLIDS, createShowaNorth } from './showaNorth';
import { NEON_CROSSING_LIGHTS, NEON_CROSSING_SOLIDS, createNeonCrossing } from './neonCrossing';
import { NEON_EAST_LIGHTS, NEON_EAST_SOLIDS, createNeonEast } from './neonEast';
import { SHOWA_STREETSIDE_LIGHTS, SHOWA_STREETSIDE_SOLIDS, createShowaStreetside } from './showaStreetside';
import { createHinodeRoadside } from './hinodeRoadside';
import { COIN_LOT_LIGHTS, COIN_LOT_SOLIDS, createCoinLot } from './coinLot';
import { NEON_STREETSIDE_LIGHTS, NEON_STREETSIDE_SOLIDS, createNeonStreetside } from './neonStreetside';
import { createUmbrellaPeople } from './umbrellaPeople';
import { createRiverShops } from './riverShops';
import { createRiverStreet } from './riverStreet';
import { SHOWA_SOUTH_LIGHTS, SHOWA_SOUTH_SOLIDS, createShowaSouth } from './showaSouth';

interface Builder {
  readonly create: (options: BuildingOptions) => Group;
  readonly baseFt: number;
  /** 燈光算出來的關：燈具發的光、擋光的盒子（render/lightBake.ts），用這一棟的本地座標。 */
  readonly light?: BuildingLight;
}

interface BuildingLight {
  readonly lights: readonly LightPanel[];
  readonly solids: readonly BuildingBlock[];
  /** 牆很薄、裡面亮著燈的房間。 */
  readonly rooms?: readonly BuildingBlock[];
}

const BUILDERS = {
  marketRow: { create: createStorefrontRow, baseFt: CURB_HEIGHT_FT },
  plazaRow: { create: createPlazaRow, baseFt: CURB_HEIGHT_FT },
  diner: { create: createDiner, baseFt: CURB_HEIGHT_FT },
  clubFront: { create: createClubFront, baseFt: CURB_HEIGHT_FT },
  gasStation: { create: createGasStation, baseFt: 0 },
  backyards: { create: createBackyards, baseFt: CURB_HEIGHT_FT },
  alleyWest: { create: createAlleyWest, baseFt: 0, light: { lights: ALLEY_WEST_LIGHTS, solids: ALLEY_WEST_SOLIDS } },
  alleyHomes: {
    create: createAlleyHomes,
    baseFt: 0,
    light: { lights: ALLEY_HOMES_LIGHTS, solids: ALLEY_HOMES_SOLIDS, rooms: [HOME_GARAGE_ROOM] },
  },
  cinemaHall: { create: createCinemaHall, baseFt: 0, light: { lights: CINEMA_HALL_LIGHTS, solids: CINEMA_HALL_SOLIDS } },
  mainNorth: { create: createMainNorth, baseFt: CURB_HEIGHT_FT },
  mainSouth: { create: createMainSouth, baseFt: CURB_HEIGHT_FT },
  cityGarage: { create: createCityGarage, baseFt: 0, light: { lights: CITY_GARAGE_LIGHTS, solids: CITY_GARAGE_SOLIDS, rooms: [CITY_GARAGE_ROOM] } },
  nightNorth: { create: createNightNorth, baseFt: CURB_HEIGHT_FT, light: { lights: NIGHT_NORTH_LIGHTS, solids: NIGHT_NORTH_SOLIDS } },
  nightSouth: { create: createNightSouth, baseFt: CURB_HEIGHT_FT, light: { lights: NIGHT_SOUTH_LIGHTS, solids: NIGHT_SOUTH_SOLIDS } },
  bayNorth: { create: createBayNorth, baseFt: CURB_HEIGHT_FT },
  baySouth: { create: createBaySouth, baseFt: CURB_HEIGHT_FT },
  duskNorth: { create: createDuskNorth, baseFt: CURB_HEIGHT_FT },
  duskSouth: { create: createDuskSouth, baseFt: CURB_HEIGHT_FT },
  rainNorth: { create: createRainNorth, baseFt: CURB_HEIGHT_FT },
  rainPark: { create: createRainPark, baseFt: CURB_HEIGHT_FT },
  cinemaFront: { create: createCinemaFront, baseFt: 0, light: { lights: CINEMA_FRONT_LIGHTS, solids: CINEMA_FRONT_SOLIDS } },
  publicGarage: { create: createPublicGarage, baseFt: 0, light: { lights: PUBLIC_GARAGE_LIGHTS, solids: PUBLIC_GARAGE_SOLIDS } },
  publicStreet: { create: createPublicStreet, baseFt: CURB_HEIGHT_FT },
  brickGarage: { create: createBrickGarage, baseFt: 0, light: { lights: BRICK_GARAGE_LIGHTS, solids: BRICK_GARAGE_SOLIDS } },
  apartmentBasement: { create: createApartmentBasement, baseFt: 0, light: { lights: APARTMENT_BASEMENT_LIGHTS, solids: APARTMENT_BASEMENT_SOLIDS } },
  garageRooftop: { create: createGarageRooftop, baseFt: 0, light: { lights: GARAGE_ROOFTOP_LIGHTS, solids: GARAGE_ROOFTOP_SOLIDS } },
  otterbyMarket: { create: createOtterbyMarket, baseFt: CURB_HEIGHT_FT },
  nurseryYard: { create: createNurseryYard, baseFt: CURB_HEIGHT_FT },
  beachBluff: { create: createBeachBluff, baseFt: CURB_HEIGHT_FT },
  beachShore: { create: createBeachShore, baseFt: CURB_HEIGHT_FT },
  clubSide: { create: createClubSide, baseFt: 0 },
  diningNorth: { create: createDiningNorth, baseFt: CURB_HEIGHT_FT, light: { lights: DINING_NORTH_LIGHTS, solids: DINING_NORTH_SOLIDS } },
  diningSouth: { create: createDiningSouth, baseFt: CURB_HEIGHT_FT, light: { lights: DINING_SOUTH_LIGHTS, solids: DINING_SOUTH_SOLIDS } },
  diningParklet: { create: createDiningParklet, baseFt: 0, light: { lights: DINING_PARKLET_LIGHTS, solids: DINING_PARKLET_SOLIDS } },
  airfield: { create: createAirfield, baseFt: CURB_HEIGHT_FT, light: { lights: AIRFIELD_LIGHTS, solids: AIRFIELD_SOLIDS } },
  airportBooth: { create: createAirportBooth, baseFt: CURB_HEIGHT_FT, light: { lights: AIRPORT_BOOTH_LIGHTS, solids: AIRPORT_BOOTH_SOLIDS } },
  shuttleBus: { create: createShuttleBus, baseFt: 0, light: { lights: SHUTTLE_BUS_LIGHTS, solids: SHUTTLE_BUS_SOLIDS } },
  pickleRocket: { create: createPickleRocket, baseFt: CURB_HEIGHT_FT, light: { lights: PICKLE_ROCKET_LIGHTS, solids: PICKLE_ROCKET_SOLIDS } },
  orderIsland: { create: createOrderIsland, baseFt: CURB_HEIGHT_FT, light: { lights: ORDER_ISLAND_LIGHTS, solids: ORDER_ISLAND_SOLIDS } },
  hinodeMart: { create: createHinodeMart, baseFt: CURB_HEIGHT_FT },
  hinodeRoadside: { create: createHinodeRoadside, baseFt: 0 },
  teaFields: { create: createTeaFields, baseFt: 0 },
  fujiView: { create: createFujiView, baseFt: 0 },
  riverShops: { create: createRiverShops, baseFt: CURB_HEIGHT_FT },
  riverBanks: { create: createRiverBanks, baseFt: 0 },
  cherryTrees: { create: createCherryTrees, baseFt: 0 },
  riverStreet: { create: createRiverStreet, baseFt: 0 },
  showaNorth: { create: createShowaNorth, baseFt: 0, light: { lights: SHOWA_NORTH_LIGHTS, solids: SHOWA_NORTH_SOLIDS } },
  showaSouth: { create: createShowaSouth, baseFt: 0, light: { lights: SHOWA_SOUTH_LIGHTS, solids: SHOWA_SOUTH_SOLIDS } },
  showaStreetside: { create: createShowaStreetside, baseFt: 0, light: { lights: SHOWA_STREETSIDE_LIGHTS, solids: SHOWA_STREETSIDE_SOLIDS } },
  neonWest: { create: createNeonWest, baseFt: CURB_HEIGHT_FT, light: { lights: NEON_WEST_LIGHTS, solids: NEON_WEST_SOLIDS } },
  neonEast: { create: createNeonEast, baseFt: CURB_HEIGHT_FT, light: { lights: NEON_EAST_LIGHTS, solids: NEON_EAST_SOLIDS } },
  neonCrossing: { create: createNeonCrossing, baseFt: 0, light: { lights: NEON_CROSSING_LIGHTS, solids: NEON_CROSSING_SOLIDS } },
  coinLot: { create: createCoinLot, baseFt: 0, light: { lights: COIN_LOT_LIGHTS, solids: COIN_LOT_SOLIDS } },
  neonStreetside: { create: createNeonStreetside, baseFt: 0, light: { lights: NEON_STREETSIDE_LIGHTS, solids: NEON_STREETSIDE_SOLIDS } },
  umbrellaPeople: { create: createUmbrellaPeople, baseFt: CURB_HEIGHT_FT },
  onsenShops: { create: createOnsenShops, baseFt: 0, light: { lights: ONSEN_SHOPS_LIGHTS, solids: ONSEN_SHOPS_SOLIDS } },
  onsenInn: { create: createOnsenInn, baseFt: 0, light: { lights: ONSEN_INN_LIGHTS, solids: ONSEN_INN_SOLIDS } },
  onsenBridge: { create: createOnsenBridge, baseFt: 0, light: { lights: ONSEN_BRIDGE_LIGHTS, solids: [] } },
  onsenStreetside: { create: createOnsenStreetside, baseFt: 0, light: { lights: ONSEN_STREETSIDE_LIGHTS, solids: [] } },
  onsenEast: { create: createOnsenEast, baseFt: 0 },
  onsenHills: { create: createOnsenHills, baseFt: 0 },
  parkingTower: { create: createParkingTower, baseFt: 0 },
  towerWest: { create: createTowerWest, baseFt: 0 },
  towerEast: { create: createTowerEast, baseFt: 0 },
  towerStreetside: { create: createTowerStreetside, baseFt: 0 },
  towerSkyline: { create: createTowerSkyline, baseFt: 0 },
  restStop: { create: createRestStop, baseFt: 0, light: { lights: REST_STOP_LIGHTS, solids: REST_STOP_SOLIDS } },
  restLot: { create: createRestLot, baseFt: 0, light: { lights: REST_LOT_LIGHTS, solids: [] } },
  restRamps: { create: createRestRamps, baseFt: 0 },
  restSkyline: { create: createRestSkyline, baseFt: 0 },
} satisfies Record<string, Builder>;

export type SiteBuildingId = keyof typeof BUILDERS;
export const SITE_BUILDING_IDS = Object.keys(BUILDERS) as readonly SiteBuildingId[];

/** 這一棟的燈與牆，換成關卡的座標。 */
export function lightOf(building: SiteBuilding): BuildingLight | undefined {
  const { light, baseFt } = BUILDERS[building.id] as Builder;
  if (light === undefined) {
    return undefined;
  }
  const turnDeg = turnDegOf(building);
  const [cos, sin] = [Math.round(Math.cos(degToRad(turnDeg))), Math.round(Math.sin(degToRad(turnDeg)))];
  /** 模型的 (x, z) 在基地的哪裡。 */
  const place = (x: number, z: number): readonly [number, number] => [building.x + x * cos - z * sin, building.z + x * sin + z * cos];
  const block = ({ x0, x1, front, back, base = 0, top }: BuildingBlock): BuildingBlock => {
    const [[xa, za], [xb, zb]] = [place(x0, back), place(x1, front)];
    return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), front: Math.max(za, zb), back: Math.min(za, zb), base: baseFt + base, top: baseFt + top };
  };
  return {
    lights: light.lights.map(({ at, facing, size, ...panel }) => {
      const [x, z] = place(at[0], at[2]);
      return {
        ...panel,
        at: [x, baseFt + at[1], z],
        // 朝上、朝下的燈，寬與深跟著房子轉。
        size: typeof facing !== 'number' && cos === 0 ? [size[1], size[0]] : size,
        facing: typeof facing === 'number' ? facing + turnDeg : facing,
      };
    }),
    solids: light.solids.map(block),
    ...(light.rooms === undefined ? {} : { rooms: light.rooms.map(block) }),
  };
}

/** @param terrain 斜坡關（街沿著 X）：原點站在那裡的地面上，坡度交給模型自己一階一階站 */
export function createSiteBuilding(site: SiteBuilding, options: BuildingOptions, terrain?: Terrain): Group {
  const { id, x, z } = site;
  const { create, baseFt } = BUILDERS[id];
  const [atX, atZ] = [ftToM(x), ftToM(z)];
  // 坡上的兩排房子都朝南或朝北。
  const rise = (terrain?.gradientAt(atX, atZ).x ?? 0) * (site.facing === 'north' ? -1 : 1);
  const building = create({ ...options, rise });
  building.position.set(atX, ftToM(baseFt) + (terrain?.heightAt(atX, atZ) ?? 0), atZ);
  building.rotation.y = -degToRad(turnDegOf(site));
  return building;
}
