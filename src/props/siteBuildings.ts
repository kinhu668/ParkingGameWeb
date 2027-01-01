// 基地上的建築與大件佈景：資料檔用名字指定（SitePlan.buildings）。每一個的本地座標：正面在 z = 0、朝 +Z（南），
// y = 0 是人行道的頂面；加油站站在柏油上，原點是棚子的中心；籬笆後面的房子朝 −Z。
// 車開得進去的（電影院樓下、後巷的車庫）直接用關卡的座標，y = 0 是柏油。
import type { Group } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { Terrain } from '../level/terrain';
import type { LightPanel } from '../render/lightBake';
import { turnDegOf, type SiteBuilding } from '../sites/sitePlan';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

interface Model {
  readonly create: (options: BuildingOptions) => Group;
  /** 燈光算出來的關：燈具發的光、擋光的盒子（render/lightBake.ts），用這一棟的本地座標。 */
  readonly light?: BuildingLight;
}

interface Builder {
  readonly baseFt: number;
  readonly load: () => Promise<Model>;
}

interface BuildingLight {
  readonly lights: readonly LightPanel[];
  readonly solids: readonly BuildingBlock[];
  /** 牆很薄、裡面亮著燈的房間。 */
  readonly rooms?: readonly BuildingBlock[];
}

const BUILDERS = {
  marketRow: { baseFt: CURB_HEIGHT_FT, load: () => import('./storefront').then((m) => ({ create: m.createStorefrontRow })) },
  plazaRow: { baseFt: CURB_HEIGHT_FT, load: () => import('./plazaStores').then((m) => ({ create: m.createPlazaRow })) },
  diner: { baseFt: CURB_HEIGHT_FT, load: () => import('./diner').then((m) => ({ create: m.createDiner })) },
  clubFront: { baseFt: CURB_HEIGHT_FT, load: () => import('./clubFront').then((m) => ({ create: m.createClubFront })) },
  gasStation: { baseFt: 0, load: () => import('./gasStation').then((m) => ({ create: m.createGasStation })) },
  backyards: { baseFt: CURB_HEIGHT_FT, load: () => import('./backyards').then((m) => ({ create: m.createBackyards })) },
  alleyWest: { baseFt: 0, load: () => import('./alleyWest').then((m) => ({ create: m.createAlleyWest, light: { lights: m.ALLEY_WEST_LIGHTS, solids: m.ALLEY_WEST_SOLIDS } })) },
  alleyHomes: { baseFt: 0, load: () => import('./alleyHomes').then((m) => ({ create: m.createAlleyHomes, light: { lights: m.ALLEY_HOMES_LIGHTS, solids: m.ALLEY_HOMES_SOLIDS, rooms: [m.HOME_GARAGE_ROOM] } })) },
  cinemaHall: { baseFt: 0, load: () => import('./cinemaHall').then((m) => ({ create: m.createCinemaHall, light: { lights: m.CINEMA_HALL_LIGHTS, solids: m.CINEMA_HALL_SOLIDS } })) },
  mainNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./mainNorth').then((m) => ({ create: m.createMainNorth })) },
  mainSouth: { baseFt: CURB_HEIGHT_FT, load: () => import('./mainSouth').then((m) => ({ create: m.createMainSouth })) },
  cityGarage: { baseFt: 0, load: () => import('./cityGarage').then((m) => ({ create: m.createCityGarage, light: { lights: m.CITY_GARAGE_LIGHTS, solids: m.CITY_GARAGE_SOLIDS, rooms: [m.CITY_GARAGE_ROOM] } })) },
  nightNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./nightNorth').then((m) => ({ create: m.createNightNorth, light: { lights: m.NIGHT_NORTH_LIGHTS, solids: m.NIGHT_NORTH_SOLIDS } })) },
  nightSouth: { baseFt: CURB_HEIGHT_FT, load: () => import('./nightSouth').then((m) => ({ create: m.createNightSouth, light: { lights: m.NIGHT_SOUTH_LIGHTS, solids: m.NIGHT_SOUTH_SOLIDS } })) },
  bayNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./bayHomes').then((m) => ({ create: m.createBayNorth })) },
  baySouth: { baseFt: CURB_HEIGHT_FT, load: () => import('./bayHomes').then((m) => ({ create: m.createBaySouth })) },
  duskNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./duskHomes').then((m) => ({ create: m.createDuskNorth })) },
  duskSouth: { baseFt: CURB_HEIGHT_FT, load: () => import('./duskHomes').then((m) => ({ create: m.createDuskSouth })) },
  rainNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./rainHomes').then((m) => ({ create: m.createRainNorth })) },
  rainPark: { baseFt: CURB_HEIGHT_FT, load: () => import('./rainHomes').then((m) => ({ create: m.createRainPark })) },
  cinemaFront: { baseFt: 0, load: () => import('./cinemaFront').then((m) => ({ create: m.createCinemaFront, light: { lights: m.CINEMA_FRONT_LIGHTS, solids: m.CINEMA_FRONT_SOLIDS } })) },
  publicGarage: { baseFt: 0, load: () => import('./publicGarage').then((m) => ({ create: m.createPublicGarage, light: { lights: m.PUBLIC_GARAGE_LIGHTS, solids: m.PUBLIC_GARAGE_SOLIDS } })) },
  publicStreet: { baseFt: CURB_HEIGHT_FT, load: () => import('./publicStreet').then((m) => ({ create: m.createPublicStreet })) },
  brickGarage: { baseFt: 0, load: () => import('./brickGarage').then((m) => ({ create: m.createBrickGarage, light: { lights: m.BRICK_GARAGE_LIGHTS, solids: m.BRICK_GARAGE_SOLIDS } })) },
  apartmentBasement: { baseFt: 0, load: () => import('./apartmentBasement').then((m) => ({ create: m.createApartmentBasement, light: { lights: m.APARTMENT_BASEMENT_LIGHTS, solids: m.APARTMENT_BASEMENT_SOLIDS } })) },
  garageRooftop: { baseFt: 0, load: () => import('./garageRooftop').then((m) => ({ create: m.createGarageRooftop, light: { lights: m.GARAGE_ROOFTOP_LIGHTS, solids: m.GARAGE_ROOFTOP_SOLIDS } })) },
  otterbyMarket: { baseFt: CURB_HEIGHT_FT, load: () => import('./otterbyMarket').then((m) => ({ create: m.createOtterbyMarket })) },
  nurseryYard: { baseFt: CURB_HEIGHT_FT, load: () => import('./nurseryYard').then((m) => ({ create: m.createNurseryYard })) },
  beachBluff: { baseFt: CURB_HEIGHT_FT, load: () => import('./beachBluff').then((m) => ({ create: m.createBeachBluff })) },
  beachShore: { baseFt: CURB_HEIGHT_FT, load: () => import('./beachShore').then((m) => ({ create: m.createBeachShore })) },
  clubSide: { baseFt: 0, load: () => import('./clubSide').then((m) => ({ create: m.createClubSide })) },
  diningNorth: { baseFt: CURB_HEIGHT_FT, load: () => import('./diningNorth').then((m) => ({ create: m.createDiningNorth, light: { lights: m.DINING_NORTH_LIGHTS, solids: m.DINING_NORTH_SOLIDS } })) },
  diningSouth: { baseFt: CURB_HEIGHT_FT, load: () => import('./diningSouth').then((m) => ({ create: m.createDiningSouth, light: { lights: m.DINING_SOUTH_LIGHTS, solids: m.DINING_SOUTH_SOLIDS } })) },
  diningParklet: { baseFt: 0, load: () => import('./diningParklet').then((m) => ({ create: m.createDiningParklet, light: { lights: m.DINING_PARKLET_LIGHTS, solids: m.DINING_PARKLET_SOLIDS } })) },
  airfield: { baseFt: CURB_HEIGHT_FT, load: () => import('./airfield').then((m) => ({ create: m.createAirfield, light: { lights: m.AIRFIELD_LIGHTS, solids: m.AIRFIELD_SOLIDS } })) },
  airportBooth: { baseFt: CURB_HEIGHT_FT, load: () => import('./airportBooth').then((m) => ({ create: m.createAirportBooth, light: { lights: m.AIRPORT_BOOTH_LIGHTS, solids: m.AIRPORT_BOOTH_SOLIDS } })) },
  shuttleBus: { baseFt: 0, load: () => import('./shuttleBus').then((m) => ({ create: m.createShuttleBus, light: { lights: m.SHUTTLE_BUS_LIGHTS, solids: m.SHUTTLE_BUS_SOLIDS } })) },
  pickleRocket: { baseFt: CURB_HEIGHT_FT, load: () => import('./pickleRocket').then((m) => ({ create: m.createPickleRocket, light: { lights: m.PICKLE_ROCKET_LIGHTS, solids: m.PICKLE_ROCKET_SOLIDS } })) },
  orderIsland: { baseFt: CURB_HEIGHT_FT, load: () => import('./orderIsland').then((m) => ({ create: m.createOrderIsland, light: { lights: m.ORDER_ISLAND_LIGHTS, solids: m.ORDER_ISLAND_SOLIDS } })) },
  hinodeMart: { baseFt: CURB_HEIGHT_FT, load: () => import('./hinodeMart').then((m) => ({ create: m.createHinodeMart })) },
  hinodeRoadside: { baseFt: 0, load: () => import('./hinodeRoadside').then((m) => ({ create: m.createHinodeRoadside })) },
  teaFields: { baseFt: 0, load: () => import('./teaFields').then((m) => ({ create: m.createTeaFields })) },
  fujiView: { baseFt: 0, load: () => import('./fujiView').then((m) => ({ create: m.createFujiView })) },
  riverShops: { baseFt: CURB_HEIGHT_FT, load: () => import('./riverShops').then((m) => ({ create: m.createRiverShops })) },
  riverBanks: { baseFt: 0, load: () => import('./riverBanks').then((m) => ({ create: m.createRiverBanks })) },
  cherryTrees: { baseFt: 0, load: () => import('./cherryTrees').then((m) => ({ create: m.createCherryTrees })) },
  riverStreet: { baseFt: 0, load: () => import('./riverStreet').then((m) => ({ create: m.createRiverStreet })) },
  showaNorth: { baseFt: 0, load: () => import('./showaNorth').then((m) => ({ create: m.createShowaNorth, light: { lights: m.SHOWA_NORTH_LIGHTS, solids: m.SHOWA_NORTH_SOLIDS } })) },
  showaSouth: { baseFt: 0, load: () => import('./showaSouth').then((m) => ({ create: m.createShowaSouth, light: { lights: m.SHOWA_SOUTH_LIGHTS, solids: m.SHOWA_SOUTH_SOLIDS } })) },
  showaStreetside: { baseFt: 0, load: () => import('./showaStreetside').then((m) => ({ create: m.createShowaStreetside, light: { lights: m.SHOWA_STREETSIDE_LIGHTS, solids: m.SHOWA_STREETSIDE_SOLIDS } })) },
  neonWest: { baseFt: CURB_HEIGHT_FT, load: () => import('./neonWest').then((m) => ({ create: m.createNeonWest, light: { lights: m.NEON_WEST_LIGHTS, solids: m.NEON_WEST_SOLIDS } })) },
  neonEast: { baseFt: CURB_HEIGHT_FT, load: () => import('./neonEast').then((m) => ({ create: m.createNeonEast, light: { lights: m.NEON_EAST_LIGHTS, solids: m.NEON_EAST_SOLIDS } })) },
  neonCrossing: { baseFt: 0, load: () => import('./neonCrossing').then((m) => ({ create: m.createNeonCrossing, light: { lights: m.NEON_CROSSING_LIGHTS, solids: m.NEON_CROSSING_SOLIDS } })) },
  coinLot: { baseFt: 0, load: () => import('./coinLot').then((m) => ({ create: m.createCoinLot, light: { lights: m.COIN_LOT_LIGHTS, solids: m.COIN_LOT_SOLIDS } })) },
  neonStreetside: { baseFt: 0, load: () => import('./neonStreetside').then((m) => ({ create: m.createNeonStreetside, light: { lights: m.NEON_STREETSIDE_LIGHTS, solids: m.NEON_STREETSIDE_SOLIDS } })) },
  umbrellaPeople: { baseFt: CURB_HEIGHT_FT, load: () => import('./umbrellaPeople').then((m) => ({ create: m.createUmbrellaPeople })) },
  onsenShops: { baseFt: 0, load: () => import('./onsenShops').then((m) => ({ create: m.createOnsenShops, light: { lights: m.ONSEN_SHOPS_LIGHTS, solids: m.ONSEN_SHOPS_SOLIDS } })) },
  onsenInn: { baseFt: 0, load: () => import('./onsenInn').then((m) => ({ create: m.createOnsenInn, light: { lights: m.ONSEN_INN_LIGHTS, solids: m.ONSEN_INN_SOLIDS } })) },
  onsenBridge: { baseFt: 0, load: () => import('./onsenBridge').then((m) => ({ create: m.createOnsenBridge, light: { lights: m.ONSEN_BRIDGE_LIGHTS, solids: [] } })) },
  onsenStreetside: { baseFt: 0, load: () => import('./onsenStreetside').then((m) => ({ create: m.createOnsenStreetside, light: { lights: m.ONSEN_STREETSIDE_LIGHTS, solids: [] } })) },
  onsenEast: { baseFt: 0, load: () => import('./onsenEast').then((m) => ({ create: m.createOnsenEast, light: { lights: m.ONSEN_EAST_LIGHTS, solids: m.ONSEN_EAST_SOLIDS } })) },
  onsenHills: { baseFt: 0, load: () => import('./onsenHills').then((m) => ({ create: m.createOnsenHills })) },
  parkingTower: { baseFt: 0, load: () => import('./parkingTower').then((m) => ({ create: m.createParkingTower, light: { lights: m.PARKING_TOWER_LIGHTS, solids: m.PARKING_TOWER_SOLIDS } })) },
  towerWest: { baseFt: 0, load: () => import('./japanDrafts').then((m) => ({ create: m.createTowerWest })) },
  towerEast: { baseFt: 0, load: () => import('./japanDrafts').then((m) => ({ create: m.createTowerEast })) },
  towerStreetside: { baseFt: 0, load: () => import('./towerStreetside').then((m) => ({ create: m.createTowerStreetside })) },
  towerSkyline: { baseFt: 0, load: () => import('./towerSkyline').then((m) => ({ create: m.createTowerSkyline })) },
  restStop: { baseFt: 0, load: () => import('./restStop').then((m) => ({ create: m.createRestStop, light: { lights: m.REST_STOP_LIGHTS, solids: m.REST_STOP_SOLIDS } })) },
  restLot: { baseFt: 0, load: () => import('./restLot').then((m) => ({ create: m.createRestLot, light: { lights: m.REST_LOT_LIGHTS, solids: [] } })) },
  restRamps: { baseFt: 0, load: () => import('./restRamps').then((m) => ({ create: m.createRestRamps })) },
  restSkyline: { baseFt: 0, load: () => import('./restSkyline').then((m) => ({ create: m.createRestSkyline })) },
} satisfies Record<string, Builder>;

export type SiteBuildingId = keyof typeof BUILDERS;
export const SITE_BUILDING_IDS = Object.keys(BUILDERS) as readonly SiteBuildingId[];

const loaded = new Map<SiteBuildingId, Model>();

/** 每一棟的程式是分開的檔案，玩到那一關才下載：畫場景之前先等這個。 */
export async function loadSiteBuildings(ids: readonly SiteBuildingId[]): Promise<void> {
  await Promise.all(
    ids.map(async (id) => {
      loaded.set(id, await BUILDERS[id].load());
    }),
  );
}

function modelOf(id: SiteBuildingId): Model {
  const model = loaded.get(id);
  if (model === undefined) {
    throw new Error(`Building "${id}" is not loaded yet: call loadSiteBuildings first.`);
  }
  return model;
}

/** 這一棟的燈與牆，換成關卡的座標。 */
export function lightOf(building: SiteBuilding): BuildingLight | undefined {
  const { light } = modelOf(building.id);
  const { baseFt } = BUILDERS[building.id];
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
  const { baseFt } = BUILDERS[id];
  const [atX, atZ] = [ftToM(x), ftToM(z)];
  // 坡上的兩排房子都朝南或朝北。
  const rise = (terrain?.gradientAt(atX, atZ).x ?? 0) * (site.facing === 'north' ? -1 : 1);
  const building = modelOf(id).create({ ...options, rise });
  building.position.set(atX, ftToM(baseFt) + (terrain?.heightAt(atX, atZ) ?? 0), atZ);
  building.rotation.y = -degToRad(turnDegOf(site));
  return building;
}
