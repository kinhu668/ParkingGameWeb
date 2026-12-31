// 轉子跑車：1990 年代的雙門斜背跑車。先用拉過的敞篷跑車頂著，等正式的模型。
import type { CarBuilder } from '../carMesh';
import { PLAYER_CARS, japaneseCar } from '../playerCars';
import { createSofttop } from './softtop';

export const createRotary: CarBuilder = (car, detail, look) => {
  const base = car.japan === undefined ? PLAYER_CARS.softtop : japaneseCar(PLAYER_CARS.softtop, car.japan);
  const mesh = createSofttop(base, detail, { ...look, paint: look.paint === 'white' ? 'silver' : look.paint });
  mesh.root.scale.set(car.widthM / base.widthM, car.heightM / base.heightM, car.lengthM / base.lengthM);
  return mesh;
};
