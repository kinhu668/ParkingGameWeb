// 5-6 窄巷兩側（towerWest*.ts、towerEast*.ts）店裡的光：燈管旁邊亮，牆角、櫃台腳與桌子底下暗下來；白天從外面看，店裡比曬到太陽的牆暗。
// 店裡不受場景的光影響，明暗烘在頂點顏色裡，所以地板與牆切成格子，漸層才畫得出來。單位是英尺。
import { Box3, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { item, lightRoom, plain, roomShell, type Rgb, type Room } from './interiorKit';
import { tinted } from './lotProps';
import type { Span } from './mainSouthKit';
import { block, only } from './partShapes';
import type { Shop } from './riverShopsKit';

const DAY = 0.8;

/** 房間朝裡的五面，地板的格子細一點：影子落在地板上。 */
function gridded({ x0, x1, frontZ, backZ, ceiling, floorColor, wallColor, ceilingColor }: Room, floor: number): BufferGeometry[] {
  const [wide, high, deep] = [x1 - x0, ceiling - floor, frontZ - backZ];
  const [x, y, z] = [(x0 + x1) / 2, (ceiling + floor) / 2, (frontZ + backZ) / 2];
  const sheet = (across: number, up: number, cell: number, color: number): BufferGeometry =>
    plain(tinted(new PlaneGeometry(across, up, Math.ceil(across / cell), Math.ceil(up / cell)), color));
  return [
    sheet(wide, deep, 1.1, floorColor).rotateX(-Math.PI / 2).translate(x, floor + 0.02, z),
    sheet(wide, deep, 2.4, ceilingColor).rotateX(Math.PI / 2).translate(x, ceiling, z),
    sheet(wide, high, 2.4, wallColor).translate(x, y, backZ),
    sheet(deep, high, 2.4, wallColor).rotateY(Math.PI / 2).translate(x0, y, z),
    sheet(deep, high, 2.4, wallColor).rotateY(-Math.PI / 2).translate(x1, y, z),
  ];
}

/** 離擋住光的東西越近越暗：reach 是影子散開多遠，depth 是最暗的地方少掉多少。 */
const near = (distance: number, reach: number, depth: number): number => 1 - depth * Math.exp(-Math.max(0, distance) / reach);

/** 亮著燈的店：房間、擺在裡面的東西、自己發光的 lamps；floor 是地坪多高。 */
export function litRoom({ parts, low }: Shop, room: Room, [red, green, blue]: Rgb, goods: readonly BufferGeometry[], lamps: readonly BufferGeometry[], floor = 0): void {
  const light: Rgb = [red * DAY, green * DAY, blue * DAY];
  if (low) {
    const ground = floor > 0 ? [item(room.x0, room.x1, 0, floor, room.backZ, room.frontZ, room.floorColor)] : [];
    parts.inside.push(...lightRoom([...roomShell(room), ...ground, ...goods], light, room.backZ), ...lamps);
    return;
  }
  const boxes = (shapes: readonly BufferGeometry[]): Box3[] =>
    shapes.map((shape) => {
      shape.computeBoundingBox();
      return shape.boundingBox ?? new Box3();
    });
  // 站在地上的、離地不高的桌面：小東西的影子看不出來，不算。
  const stands = boxes(goods).filter(({ min, max }) => min.y < floor + 3.2 && max.y > floor + 0.3 && ((max.x - min.x) * (max.z - min.z) > 0.6 || max.y - min.y > 2.4));
  const tubes = boxes(lamps).map((box) => box.getCenter(new Vector3()));
  const shell = gridded(room, floor);
  parts.inside.push(...lightRoom([...shell, ...goods], light, room.backZ), ...lamps);
  const at = new Vector3();
  for (const shape of [...shell, ...goods]) {
    const [positions, normals, colors] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getAttribute('color')];
    const wall = shell.includes(shape);
    for (let index = 0; index < positions.count; index += 1) {
      at.fromBufferAttribute(positions, index);
      const [nx, ny, nz] = [Math.abs(normals.getX(index)), normals.getY(index), Math.abs(normals.getZ(index))];
      let tone = ny > 0.5 ? 1 : near(at.y - floor, 1.1, wall ? 0.3 : 0.45);
      if (wall) {
        tone *= (nx > 0.5 ? 1 : near(Math.min(at.x - room.x0, room.x1 - at.x), 0.9, 0.32)) * (nz > 0.5 ? 1 : near(at.z - room.backZ, 0.9, 0.32));
        if (ny > 0.5) {
          for (const { min, max } of stands) {
            const gap = Math.max(0, min.y - floor);
            const away = Math.hypot(Math.max(min.x - at.x, 0, at.x - max.x), Math.max(min.z - at.z, 0, at.z - max.z));
            tone *= near(away, 0.5 + 0.25 * gap, 0.6 / (1 + 0.45 * gap));
          }
        } else {
          const glow = tubes.reduce((sum, tube) => sum + Math.exp(-((at.distanceTo(tube) / 2.6) ** 2)), 0);
          tone *= ny < -0.5 ? 0.85 + 1.1 * glow : 1 + 0.3 * glow;
        }
      }
      tone = Math.max(0.2, tone);
      colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone);
    }
  }
}

/** 凹進去的門口從店裡看到的那兩面：沒有它們，櫥窗裡會看到門口沒有燈的背面。 */
export const boxed = ([x0, x1]: Span, deep: number, head: number, color: number): BufferGeometry[] => [
  plain(only(block(x0 - 0.14, x0 - 0.08, 0, head, -deep, -0.56, color), 'left')), plain(only(block(x1 + 0.08, x1 + 0.14, 0, head, -deep, -0.56, color), 'right')),
];
