// 3-3 的地：磨光、上過保護漆的水泥地；柱子之間的伸縮縫、地漏、車格口的門牌號碼、輪擋、轉進車格壓出來的胎痕、滴下來的機油。
// 車開得到的地方，地上的東西都不能高過 0.05 ft；關卡畫的白線在 0.02 ft，這裡的都疊在它上面。
import { Mesh, PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { blot, film, smear, type AlleyParts } from './alleyKit';
import { COLUMN_ROWS_Z, COLUMN_X } from './apartmentBasementKit';
import { tinge } from './backyardHouses';
import { crack } from './cityGarageKit';
import { block, only } from './partShapes';
import { lettering } from './signLetters';

const FILM_Y = 0.045;

/** 每一格的門牌與中心的 z；東邊最北的 1A 是空的那一格。 */
const EAST_STALLS = [['1A', -22.25], ['1B', -11.75], ['2A', -3.25], ['3A', 7.25], ['3B', 15.75], ['4A', 26.25], ['4B', 34.75], ['5A', 45.25]] as const;
const WEST_STALLS = [['1C', -11.75], ['2C', -3.25], ['2D', 7.25], ['3C', 15.75], ['4C', 26.25], ['4D', 34.75], ['5C', 45.25]] as const;

/** 走道中間的兩個地漏。 */
const DRAINS = [[-0.4, 11.4], [0.3, -13.2]] as const;

/**
 * 磨光、上過保護漆的水泥地：燈管會映在上面。胎痕與機油自己畫，庫裡的每隔一段就重複一次。
 * 低畫質沒有拍車庫裡的倒影、映的是天空，斜斜看過去比白漆還亮：地磨粗一點。
 */
export function createFloor(detail: VehicleDetail): Mesh {
  const floor = new Mesh(
    new PlaneGeometry(ftToM(58), ftToM(98)).rotateX(-Math.PI / 2).translate(0, 0, ftToM(17)),
    createScenerySurface('epoxy', { color: 0x7f7f7c, roughness: detail === 'low' ? 0.6 : 0.3, clearcoat: 0, overlays: { dirt: 0.35, oil: 0, tireMarks: 0 } }),
  );
  floor.name = 'basementFloor';
  floor.castShadow = true;
  floor.receiveShadow = true;
  floor.renderOrder = DRAW_ORDER.paving;
  return floor;
}

/** 噴在地上的門牌：從走道看過去是正的；被輪胎磨過的地方比較灰。筆畫會重疊，所以不能半透明，深淺畫在顏色裡。 */
function unitNumber(text: string, x: number, z: number, detail: VehicleDetail): BufferGeometry {
  const letters = lettering(text, { x: 0, y: -1.2, z: 0, height: 2.4, depth: 0, color: 0xffffff, tracking: 0.3 }, detail)
    .rotateX(-Math.PI / 2)
    .rotateY(-Math.sign(x) * (Math.PI / 2))
    .translate(x, FILM_Y, z);
  const at = letters.getAttribute('position');
  const points = Array.from({ length: at.count }, (_, index) => [at.getX(index), FILM_Y, at.getZ(index), 1] as const);
  return tinge(film(points, [0, 1, 0], [...(letters.getIndex()?.array ?? [])]), (px, _y, pz) => {
    // stains 的底色是暗褐：頂點顏色調高成舊的白漆。
    const left = 0.86 + 0.16 * Math.sin(1.7 * px + 2.9 * pz) * Math.cos(2.3 * px - 1.1 * pz);
    return [25 * left, 31 * left, 39 * left];
  });
}

/** 一條筆直的縫。 */
const joint = ([x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number]): BufferGeometry =>
  film([[x0, FILM_Y, z0, 0.8], [x1, FILM_Y, z0, 0.8], [x0, FILM_Y, z1, 0.8], [x1, FILM_Y, z1, 0.8]], [0, 1, 0], [0, 2, 3, 0, 3, 1]);

/** 一道胎痕：沿著 path 的帶子，兩邊與頭尾淡掉。 */
export function tread(path: readonly (readonly [x: number, z: number])[], strength: number): BufferGeometry {
  const points = path.flatMap(([x, z], index) => {
    const [[ax, az], [bx, bz]] = [path[index - 1] ?? [x, z], path[index + 1] ?? [x, z]];
    const long = Math.hypot(bx - ax, bz - az);
    const [outX, outZ] = [(bz - az) / long, (ax - bx) / long];
    const dark = strength * Math.sin((Math.PI * index) / (path.length - 1));
    return [-0.31, -0.22, 0.22, 0.31].map((out) => [x + outX * out, FILM_Y, z + outZ * out, Math.abs(out) > 0.3 ? 0 : dark] as const);
  });
  const cells = path.slice(1).flatMap((_, row) => [0, 1, 2].map((column) => row * 4 + column));
  return film(points, [0, 1, 0], cells.flatMap((at) => [at, at + 4, at + 5, at, at + 5, at + 1]));
}

/** 從走道轉進車格的兩道後輪；side 1 是東邊的車格，way 1 從南邊來、−1 從北邊倒。 */
function turnIn(side: 1 | -1, z: number, radius: number, way: 1 | -1, strength: number, steps: number): BufferGeometry[] {
  return [-2.35, 2.35].map((wheel) => {
    const path = Array.from({ length: steps + 1 }, (_, index) => {
      const angle = 0.45 + (0.95 * index) / steps;
      const reach = radius + wheel;
      return [side * (radius + 0.4 - reach * Math.cos(angle)), z + way * (radius - reach * Math.sin(angle))] as const;
    });
    return tread(path, strength);
  });
}

/** 走道中間的地漏：生鐵的框與格柵。 */
export function drain(x: number, z: number): BufferGeometry[] {
  const plate = (halfX: number, z0: number, z1: number, y: number, color: number): BufferGeometry => only(block(x - halfX, x + halfX, 0, y, z + z0, z + z1, color), 'up');
  return [plate(0.56, -0.56, 0.56, 0.022, 0x4b4a45), ...Array.from({ length: 7 }, (_, index) => plate(0.44, -0.43 + index * 0.13, -0.355 + index * 0.13, 0.046, 0x0b0b0a))];
}

export function basementFloor(parts: AlleyParts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const rng = createRng(0xf33);
  parts.stains.push(
    // 每天開進開出壓暗的兩道輪跡、牆腳掃不到的灰。
    ...[-2.6, 2.4].map((x) => smear([x - 0.9, x + 0.9], [-20, 66], FILM_Y, 0.1, 0.8)),
    ...[-1, 1].map((side) => smear([side > 0 ? 25 : -28.6, side > 0 ? 28.6 : -25], [-30, 51], FILM_Y, 0.4, 1.7)),
    ...COLUMN_ROWS_Z.map((z) => joint([-27, 27], [z - 0.025, z + 0.025])),
    ...[-COLUMN_X, COLUMN_X].map((x) => joint([x - 0.025, x + 0.025], [-30, 62])),
    ...(
      [[1, 7.25, 13, 1, 0.36], [-1, 34.75, 12.5, 1, 0.32], [1, -22.25, 11.5, -1, 0.36], [-1, 15.75, 13.8, 1, 0.28], [1, 26.25, 14.2, 1, 0.32], [-1, -3.25, 14.5, 1, 0.3], [-1, 45.25, 12, -1, 0.22]] as const
    )
      .slice(0, low ? 3 : 7)
      .flatMap(([side, z, radius, way, strength]) => turnIn(side, z, radius, way, strength, low ? 6 : 12)),
    // 機油：引擎停過的地方一灘，旁邊幾滴。
    ...([[14.4, -22.7, 0.8, 0.6], [1.2, 30.6, 0.55, 0.5], [-0.8, 52.4, 0.9, 0.42], [13.2, -21.6, 0.22, 0.6], [-1.6, 4.2, 0.36, 0.5], [0.5, -9.8, 0.62, 0.36], [2.1, 29.7, 0.16, 0.6], [-14.6, -21.2, 0.5, 0.42], [-3.4, 18.8, 0.28, 0.45]] as const)
      .slice(0, low ? 3 : 9)
      .map(([x, z, radius, strength]) => blot(x, z, radius, FILM_Y, strength, rng)),
    // 地漏周圍排不掉的水漬。
    ...DRAINS.map(([x, z]) => blot(x, z, 1.7, FILM_Y, 0.32, rng)),
    ...EAST_STALLS.map(([text, z]) => unitNumber(text, 7.6, z, detail)),
    ...WEST_STALLS.map(([text, z]) => unitNumber(text, -7.6, z, detail)),
  );
  parts.matte.push(...DRAINS.flatMap(([x, z]) => drain(x, z)));
  if (!low) {
    // 一條橫過走道的裂縫。
    parts.matte.push(crack([[-10.4, -26.6], [-7.9, -27.4], [-5.6, -27.1], [-3.8, -28.3], [-1.2, -28.6], [0.9, -29.9], [3.8, -30.2], [6.1, -31.7]], FILM_Y, 0.03, 0x33312d).rotateX(-Math.PI / 2));
  }
  // 輪擋：預鑄水泥塊，車輪頂著；放得有點歪。空的那一格沒有，兩邊靠迴車空地的 1B、1C 也沒有（車尾掃得到）。
  const stops = [...EAST_STALLS.slice(2).map(([, z]) => [1, z] as const), ...WEST_STALLS.slice(1).map(([, z]) => [-1, z] as const)];
  parts.matte.push(
    ...stops.map(([side, z]) => {
      const tone = [0x98958a, 0x8b887d, 0xa29e92][Math.floor(3 * rng())] ?? 0x98958a;
      return only(block(0, 0.46, 0, 0.42, -3 + 0.5 * rng(), 3 - 0.5 * rng(), tone), 'left', 'up', 'front', 'back')
        .rotateY((side > 0 ? 0 : Math.PI) + 0.05 * (rng() - 0.5))
        .translate(side * (24.12 + 0.2 * rng()), 0, z);
    }),
  );
}
