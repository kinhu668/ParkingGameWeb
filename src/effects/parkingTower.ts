// 機械停車塔會動的東西：後牆的字幕燈跟著車說話；停妥以後門先關上，鐵板再帶著車升上去。
// 純視覺，不進碰撞。模型在 src/props/parkingTower.ts，零件的名字與門的高度從這裡拿，這裡再照名字找會動的零件。
import { CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace, type Object3D } from 'three';
import { TOWER_TIMES } from '../core/gameConfig';
import type { ParkingSpot } from '../level/parkingJudge';
import { TOWER_SIGN, TOWER_WORDS, towerWord, type TowerWord } from '../level/towerSign';
import type { VehiclePlacement } from '../vehicle/bicycleModel';

export const TOWER_PARTS = {
  /** 往下關的門：原點是關上時的下緣，開著的時候在 DOOR_UP_M 高。 */
  door: 'parkingTower:door',
  /** 車停在上面的鐵板。 */
  pallet: 'parkingTower:pallet',
  /** 後牆上的字幕燈：一片平面，貼圖座標 0–1。 */
  sign: 'parkingTower:textSign',
} as const;

export const DOOR_UP_M = 1.85;
/** 鐵板升到這麼高，車底就過了門的上緣，外面看不到了。 */
const RISE_M = 2.6;

/** 一行字是幾乘幾顆燈、一顆燈畫幾像素。 */
const [DOTS_X, DOTS_Y, DOT_PX] = [74, 32, 6] as const;
/** 亮著的燈在算圖裡有多亮。 */
const GLOW = 2;

/** 這句話在圖上的哪裡（貼圖座標，由下往上）；還沒話說的時候先寫「前進」。 */
export const wordOffset = (word: TowerWord | null): number => 1 - (TOWER_WORDS.indexOf(word ?? 'forward') + 1) / TOWER_WORDS.length;

/** 五句話由上到下畫成一張圖：先用小畫布寫字，再一格一格換成圓圓的燈。 */
function paintWords(): CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const [letters, canvas] = [document.createElement('canvas'), document.createElement('canvas')];
  [letters.width, letters.height] = [DOTS_X, DOTS_Y];
  [canvas.width, canvas.height] = [DOTS_X * DOT_PX, DOTS_Y * DOT_PX * TOWER_WORDS.length];
  letters.lang = 'ja';
  const [write, pen] = [letters.getContext('2d', { willReadFrequently: true }), canvas.getContext('2d')];
  if (write === null || pen === null) {
    return null;
  }
  write.textAlign = 'center';
  write.textBaseline = 'middle';
  pen.fillStyle = '#060807';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  TOWER_WORDS.forEach((word, row) => {
    const { text, color } = TOWER_SIGN[word];
    write.clearRect(0, 0, DOTS_X, DOTS_Y);
    write.font = `700 ${String(text.length > 2 ? 21 : 29)}px "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif`;
    write.fillText(text, DOTS_X / 2, DOTS_Y / 2 + 1, DOTS_X - 4);
    const { data } = write.getImageData(0, 0, DOTS_X, DOTS_Y);
    for (let dot = 0; dot < DOTS_X * DOTS_Y; dot += 1) {
      pen.fillStyle = (data[dot * 4 + 3] ?? 0) > 110 ? color : '#141a17';
      pen.beginPath();
      pen.arc(((dot % DOTS_X) + 0.5) * DOT_PX, (Math.floor(dot / DOTS_X) + 0.5 + row * DOTS_Y) * DOT_PX, DOT_PX * 0.4, 0, 2 * Math.PI);
      pen.fill();
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.repeat.y = 1 / TOWER_WORDS.length;
  return texture;
}

export interface ParkingTower {
  /** 字幕燈照車的位置換一句話。 */
  guide(vehicle: VehiclePlacement, spot: ParkingSpot): void;
  /** 每個畫面幀呼叫。parked：這一局是不是已經停妥（重來就回到開著門）。 */
  run(parked: boolean, frameSeconds: number): void;
  /** 門開著多少：0 是關上、1 是全開。門口地上的光跟著它（render/siteLight.ts 的 setDoor）。 */
  doorOpen(): number;
}

/**
 * 這一關沒有停車塔就是 undefined。
 * @param car 停妥以後跟著鐵板一起升上去的車
 */
export function createParkingTower(root: Object3D, car: Object3D): ParkingTower | undefined {
  const [door, pallet, sign] = [TOWER_PARTS.door, TOWER_PARTS.pallet, TOWER_PARTS.sign].map((name) => root.getObjectByName(name));
  if (door === undefined || pallet === undefined || !(sign instanceof Mesh)) {
    return undefined;
  }
  const map = paintWords();
  const lit = new MeshBasicMaterial({ map });
  lit.color.setScalar(GLOW);
  sign.material = lit;
  let shown: TowerWord | null = null;
  let parkedS = 0;
  return {
    guide(vehicle, spot) {
      shown = towerWord(vehicle, spot, shown);
      if (map !== null) {
        map.offset.y = wordOffset(shown);
      }
    },
    run(parked, frameSeconds) {
      parkedS = parked ? parkedS + frameSeconds : 0;
      const along = (startS: number, forS: number): number => Math.min(Math.max((parkedS - startS) / forS, 0), 1);
      const { waitS, doorS, pauseS, riseS } = TOWER_TIMES;
      door.position.y = DOOR_UP_M * (1 - along(waitS, doorS));
      const rising = along(waitS + doorS + pauseS, riseS);
      pallet.position.y = RISE_M * rising * rising * (3 - 2 * rising);
      car.position.y = pallet.position.y;
    },
    doorOpen: () => door.position.y / DOOR_UP_M,
  };
}
