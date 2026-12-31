// 輕型敞篷車：兩座、中置引擎。先用縮小的敞篷跑車頂著，等正式的模型。
import type { CarBuilder } from '../carMesh';
import { PLAYER_CARS, japaneseCar } from '../playerCars';
import { createSofttop } from './softtop';

export const createKeiroadster: CarBuilder = (car, detail, look) => {
  const base = car.japan === undefined ? PLAYER_CARS.softtop : japaneseCar(PLAYER_CARS.softtop, car.japan);
  const mesh = createSofttop(base, detail, look);
  mesh.root.scale.set(car.widthM / base.widthM, car.heightM / base.heightM, car.lengthM / base.lengthM);
  return mesh;
};
