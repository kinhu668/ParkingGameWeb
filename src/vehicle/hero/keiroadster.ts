// 輕型敞篷車：兩座、中置引擎。先用縮小的敞篷跑車頂著，等正式的模型。
import type { CarBuilder } from '../carMesh';
import { PLAYER_CARS, rightHandDrive } from '../playerCars';
import { createSofttop } from './softtop';

export const createKeiroadster: CarBuilder = (car, detail, look) => {
  const base = car.eyeM[0] > 0 ? rightHandDrive(PLAYER_CARS.softtop) : PLAYER_CARS.softtop;
  const mesh = createSofttop(base, detail, look);
  mesh.root.scale.set(car.widthM / base.widthM, car.heightM / base.heightM, car.lengthM / base.lengthM);
  return mesh;
};
