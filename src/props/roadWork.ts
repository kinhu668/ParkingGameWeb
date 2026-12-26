// 停車道上挖開的水管工地：撐著擋土板的坑、坑底的藍色水管與止漏夾、旁邊的鋼板、人行道上的一堆土，與工具。
// 坑是真的往下挖的：parts.openings 只寫深度，路面在那裡蓋不上去（streetFurniture.ts）。
// 單位是英尺，y = 0 是路面。擺的時候正面（+Z）朝人行道：路緣的正面在 z = 4.4，後面的人行道高 0.5；−Z 是車道，+X 是下坡。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { bent, blot, smear, turned } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { cloth, createFurnitureParts, skin, solid, strap, tapered, type FurnitureParts } from './furnitureShapes';
import { bar, block, lerp, only, rod, type Point } from './partShapes';
import { addParts, disc, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { mixed, polygons, prism, shade } from './victorianHouse';

type Detail = BuildingOptions['detail'];

const PIT = { x: 3.4, z: 1.8, floor: -3.35 } as const;
const PLATE = { x0: -3.8, x1: 1.8, z0: -5.4, z1: -2.4, top: 0.085 } as const;
/** 人行道的高度。 */
const WALK = 0.5;
const [ASPHALT, BASE_ROCK, CLAY] = [0x47484a, 0x9a917f, 0x8a6847] as const;
const STEEL = 0xa7acaa;

/** 坑壁由上往下的三層：[上緣, 下緣, 往外退多少, 凹凸, 顏色, high 的列數]。切口是直的，底下的碎石與土會掉一點下來。 */
const LAYERS = [
  [0.02, -0.42, 0, 0, ASPHALT, 1],
  [-0.42, -1, 0.05, 0.06, BASE_ROCK, 2],
  [-1, PIT.floor - 0.1, 0.03, 0.13, CLAY, 3],
] as const;

/** 越深越暗：坑裡只有上面照得到光。 */
const depthLight = (y: number): number => lerp(1, 0.36, Math.min(1, Math.max(0, -y / 3.3)));

/** 有稜有角的小石塊、土塊。 */
function clod(x: number, y: number, z: number, size: number, color: number, rng: Rng): BufferGeometry {
  const at = (dx: number, dy: number, dz: number): Vector3 => new Vector3(x + dx * size * (0.7 + 0.6 * rng()), y + dy * size * (0.5 + 0.5 * rng()), z + dz * size * (0.7 + 0.6 * rng()));
  const [top, bottom] = [at(0.2, 0.9, 0.1), at(0, -0.5, 0)];
  const waist = [at(1, 0, 0.2), at(0.1, 0.1, 1), at(-1, 0, -0.1), at(-0.2, 0.1, -1)];
  return polygons(
    waist.flatMap((point, index) => {
      const next = waist[(index + 1) % 4] ?? point;
      return [[top, point, next], [bottom, next, point]];
    }),
    shade(color, 0.8 + 0.4 * rng()),
    new Vector3(x, y, z),
  );
}

/** 一塊敲下來的柏油：厚 4 吋、邊緣不規則，歪歪地躺著；y 是它最低的角。 */
function slab(x: number, y: number, z: number, size: number, tilt: number, rng: Rng): BufferGeometry {
  const outline = [0, 1, 2, 3, 4].map((corner) => {
    const [angle, out] = [(corner / 5) * Math.PI * 2 + rng(), size * (0.75 + 0.4 * rng())];
    return [Math.cos(angle) * out, Math.sin(angle) * out] as const;
  });
  return prism(outline, 0, 0.32, shade(ASPHALT, 0.9 + 0.25 * rng())).rotateX(tilt).rotateZ(tilt * 0.6).rotateY(rng() * 6).translate(x, y + Math.abs(tilt) * size * 1.6, z);
}

// ── 坑 ───────────────────────────────────────────────────────────────────

function pit(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const { x: X, z: Z, floor } = PIT;
  parts.openings.push(only(block(-X, X, 0, 0.012, -Z, Z, 0), 'up'));
  // 四面坑壁：順著坑口走一圈，每一面朝裡。
  const corners = [[-X, Z], [-X, -Z], [X, -Z], [X, Z]] as const;
  corners.forEach(([ax, az], index) => {
    const [bx, bz] = corners[(index + 1) % 4] ?? [ax, az];
    const length = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
    for (const [top, bottom, back, rough, color, rows] of LAYERS) {
      const columns = low ? 1 : rough === 0 ? 1 : Math.round(length * 2);
      // 下面兩層往外退，兩頭各多出一截，轉角才不會有縫。
      const spare = back + rough;
      const wall = cloth(
        columns,
        low ? 1 : rows,
        (u, v) => {
          const [along, out] = [-spare + (length + 2 * spare) * u, back + (low ? 0 : rough * (rng() - 0.35))];
          return new Vector3(ax + dx * along + dz * out, bottom + (top - bottom) * v, az + dz * along - dx * out);
        },
        color,
        false,
      );
      parts.gravel.push(tinge(wall, (_x, y) => depthLight(y) * (rough === 0 ? 1 : 0.86 + 0.28 * rng())));
    }
  });
  // 坑底下面再墊一塊暗的：牆與坑底之間有縫的話，看到的是土，不是天空。
  parts.gravel.push(only(block(-X - 0.3, X + 0.3, floor - 0.25, floor - 0.2, -Z - 0.35, Z + 0.35, 0x2a2119), 'up'));
  parts.gravel.push(
    tinge(
      cloth(low ? 1 : 10, low ? 1 : 5, (u, v) => new Vector3((u * 2 - 1) * (X + 0.2), floor + (low ? 0 : 0.3 * (rng() - 0.4)) + 0.25 * (v - 0.5) ** 2, (1 - v * 2) * (Z + 0.2)), mixed(CLAY, 0x9b8a6a, 0.4), false),
      () => 0.42 + 0.12 * rng(),
    ),
  );
  // 坑底的積水：從管子滲出來的。
  parts.enamel.push(polygons([[[-3.5, 1.7], [0.9, 1.9], [2.2, 0.9], [1.6, -0.5], [-0.6, -1.5], [-3.5, -1.2]].map(([x = 0, z = 0]) => new Vector3(x, floor + 0.16, z))], 0x3a3426));
  // 藍色的 8 吋水管與不鏽鋼止漏夾：一片箍住管子的鋼板、一排鎖緊的螺栓。
  const [y, radius] = [floor + 0.86, 0.36];
  parts.trim.push(tinge(rod([-X - 0.2, y, -0.1], [X + 0.2, y, -0.1], radius, radius, 0x3f78b4, low ? 7 : 16), (_x, py) => 0.5 + 0.35 * ((py - y) / radius + 1) * 0.6));
  const [c0, c1] = [-1.55, -0.35];
  parts.rust.push(rod([c0, y, -0.1], [c1, y, -0.1], radius + 0.035, radius + 0.035, shade(STEEL, 0.72), low ? 7 : 16));
  if (!low) {
    parts.rust.push(only(block(c0 + 0.02, c1 - 0.02, y + 0.3, y + 0.42, -0.42, -0.3, shade(STEEL, 0.55)), 'up', 'front', 'back', 'left', 'right'));
    for (const x of [-1.42, -1.13, -0.8, -0.48]) {
      parts.rust.push(rod([x, y + 0.36, -0.62], [x, y + 0.36, -0.16], 0.035, 0.035, shade(STEEL, 0.8), 5), rod([x, y + 0.36, -0.56], [x, y + 0.36, -0.46], 0.07, 0.07, shade(STEEL, 0.66), 6));
    }
    parts.trim.push(turned([[radius, 0], [radius + 0.1, 0.06], [radius + 0.1, 0.5], [radius, 0.55]], 0, 0, 0, 0x34679d, 16).rotateZ(Math.PI / 2).translate(2.2, y, -0.1));
  }
  shoring(parts, detail, rng);
  ladder(parts, low);
}

/** 擋土板：兩片合板面對面，中間各一根鋁槽，兩根油壓撐桿頂著。 */
function shoring(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const [x0, x1, middle] = [-1.75, 0.55, -0.6];
  for (const side of [-1, 1]) {
    const [near, far] = [side * (PIT.z - 0.09), side * PIT.z];
    const board = only(block(x0, x1, PIT.floor + 0.1, 0.2, Math.min(near, far), Math.max(near, far), 0x9c7f58), 'up', 'left', 'right', side < 0 ? 'front' : 'back');
    parts.wood.push(grain(tinge(board, (_x, y) => lerp(0.42, 1, Math.min(1, (y + 3.3) / 3.4))), Math.PI / 2, rng));
    parts.rust.push(only(block(middle - 0.16, middle + 0.16, -2.9, 0.42, Math.min(near, near - side * 0.14), Math.max(near, near - side * 0.14), shade(STEEL, 0.8)), 'up', 'left', 'right', side < 0 ? 'front' : 'back'));
  }
  const reach = PIT.z - 0.23;
  for (const [y, light] of [[-0.5, 1], [-2.05, 0.62]] as const) {
    parts.rust.push(rod([middle, y, -reach], [middle, y, reach], 0.075, 0.075, shade(STEEL, light), low ? 5 : 9));
    if (!low) {
      parts.trim.push(rod([middle, y, -reach], [middle, y, -0.1], 0.115, 0.115, shade(0xb2371f, light), 9));
      parts.rust.push(rod([middle, y, -reach], [middle, y, -reach + 0.08], 0.17, 0.17, shade(STEEL, light * 0.8), 8), rod([middle, y, reach - 0.08], [middle, y, reach], 0.17, 0.17, shade(STEEL, light * 0.8), 8));
    }
  }
}

/** 下到坑裡的梯子：靠在下坡那一頭的坑口，高出路面 2.8 ft。 */
function ladder(parts: FurnitureParts, low: boolean): void {
  const at = (t: number, z: number): Point => [lerp(2.68, 3.86, t), lerp(PIT.floor + 0.1, 2.8, t), z];
  const [near, far] = [0.4, 1.55];
  for (const z of [near, far]) {
    parts.trim.push(tinge(bar(at(0, z), at(1, z), 0.11, 0xc86a22), (_x, y) => lerp(0.45, 1, Math.min(1, (y + 3.3) / 3.4))));
  }
  for (let rung = 1; rung < 7; rung += low ? 2 : 1) {
    const [a, b] = [at(rung / 6.6, near), at(rung / 6.6, far)];
    parts.rust.push(rod(a, b, 0.045, 0.045, shade(STEEL, 0.5 + 0.08 * rung), low ? 3 : 6));
  }
}

/** 坑口四周：鋸片帶出來的灰漿、四個角鋸過頭的細縫、掉出來的土與碎石。 */
function pitEdge(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const { x: X, z: Z } = PIT;
  for (const [ax, az, bx, bz] of [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]] as const) {
    const [outX, outZ] = [Math.sign(bz - az), -Math.sign(bx - ax)];
    const steps = low ? 1 : 10;
    const strip = cloth(
      steps,
      1,
      (u, v) => {
        const wide = v === 0 ? 0 : 0.1 + 0.16 * rng();
        // 轉角那裡往外多一點，兩條才接得起來。
        const spread = v === 0 ? 0 : (u - 0.5) * 2 * 0.12;
        const [dx, dz] = [Math.sign(bx - ax), Math.sign(bz - az)];
        return new Vector3(lerp(ax, bx, u) + outX * wide + dx * spread, v === 0 ? 0.024 : 0.01, lerp(az, bz, u) + outZ * wide + dz * spread);
      },
      0x8d8578,
      false,
    );
    parts.gravel.push(tinge(strip, () => 0.75 + 0.35 * rng()));
  }
  for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]] as const) {
    const [sx, sz] = [Math.sign(x), Math.sign(z)];
    parts.matte.push(only(block(Math.min(x, x + sx * 0.5), Math.max(x, x + sx * 0.5), 0.026, 0.028, z - 0.018, z + 0.018, 0x151515), 'up'), only(block(x - 0.018, x + 0.018, 0.026, 0.028, Math.min(z, z + sz * 0.4), Math.max(z, z + sz * 0.4), 0x151515), 'up'));
  }
  // 往人行道那一側運土，掉得最多；車道那一側有泥腳印。
  for (let index = 0; index < (low ? 5 : 22); index += 1) {
    const [x, z] = [(rng() * 2 - 1) * 3.6, rng() < 0.75 ? Z + 0.15 + 1.6 * rng() ** 1.6 : -Z - 0.1 - 0.35 * rng()];
    const size = 0.035 + 0.075 * rng() ** 2;
    parts.gravel.push(clod(x, size * 0.5, z, size, rng() < 0.7 ? CLAY : BASE_ROCK, rng));
  }
  parts.stains.push(smear([-3.6, 3.7], [Z + 0.02, 3.8], 0.016, 0.5, 0.7), blot(2.9, -2.6, 0.9, 0.016, 0.35, rng), ...(low ? [] : [blot(-3, -2.1, 0.7, 0.016, 0.3, rng), blot(0.6, 2.8, 1, 0.018, 0.4, rng)]));
}

// ── 鋼板 ─────────────────────────────────────────────────────────────────

/** 平躺的鋼板：鏽色不均勻、輪子壓過的地方磨亮，兩個吊孔；四周用冷拌瀝青抹出斜邊。 */
function roadPlate(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const { x0, x1, z0, z1, top } = PLATE;
  const sheet = cloth(low ? 4 : 12, low ? 3 : 7, (u, v) => new Vector3(lerp(x0, x1, u), top, lerp(z1, z0, v)), 0x57504a, false);
  parts.trim.push(
    tinge(sheet, (x, _y, z) => {
      // 輪子常壓的兩道磨得比較亮，其餘是一片一片深淺不同的鏽。
      const worn = Math.exp(-(((z + 4.6) / 0.35) ** 2)) + 0.6 * Math.exp(-(((z + 2.9) / 0.3) ** 2));
      const rusty = (0.5 + 0.5 * Math.sin(x * 1.3 + 1.7 * Math.sin(z * 1.4)) * Math.sin(z * 1.9 + x)) * (1 - 0.8 * Math.min(1, worn));
      const tone = 0.86 + 0.08 * rng() + 0.38 * worn;
      return [tone * (1 + 0.34 * rusty), tone, tone * (1 - 0.24 * rusty)];
    }),
    only(block(x0, x1, 0, top, z0, z1, 0x5e4a3c), 'front', 'back', 'left', 'right'),
  );
  for (const x of [x0 + 0.45, x1 - 0.45]) {
    parts.matte.push(disc(0.1, x, top + 0.004, -3.9, 0x0d0d0c, low ? 6 : 12));
  }
  // 斜邊：靠鋼板的一側與它同高，外緣貼地，邊線不整齊。
  for (const [ax, az, bx, bz, wide] of [[x0, z0, x1, z0, 0.19], [x1, z0, x1, z1, 0.46], [x1, z1, x0, z1, 0.4], [x0, z1, x0, z0, 0.19]] as const) {
    const [dx, dz] = [Math.sign(bx - ax), Math.sign(bz - az)];
    const steps = low ? 2 : Math.round(Math.hypot(bx - ax, bz - az) * 1.8);
    const ramp = cloth(
      steps,
      low ? 1 : 2,
      (u, v) => {
        const out = v === 0 ? 0 : wide * v * (v === 1 ? 0.72 + 0.28 * rng() : 1);
        const spread = (u - 0.5) * 2 * v * 0.18;
        return new Vector3(lerp(ax, bx, u) + dz * out + dx * spread, lerp(top + 0.004, 0.008, v ** 1.4) + (v === 0.5 ? 0.012 * rng() : 0), lerp(az, bz, u) - dx * out + dz * spread);
      },
      0x2f2f2f,
      false,
    );
    parts.gravel.push(tinge(ramp, () => 0.8 + 0.4 * rng()));
  }
}

// ── 人行道上的土 ─────────────────────────────────────────────────────────

/** 帆布上的土堆：一道沿著 x 的脊；挖出來的柏油塊與石頭混在裡面，一支鏟子插在上面。 */
function spoil(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const [cx, cz, halfX, halfZ, high] = [-0.2, 7.2, 3.2, 1.85, 1.75];
  parts.trim.push(
    cloth(
      low ? 3 : 12,
      low ? 2 : 7,
      (u, v) => {
        const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
        const wrinkle = low ? 0 : 0.09 * rng() * (edge > 0.7 ? 1 : 0.2);
        return new Vector3(lerp(-3.8, 3.5, u) + 0.12 * Math.sin(v * 9), WALK + 0.02 + wrinkle, lerp(9.35, 5.02, v) + 0.1 * Math.sin(u * 11));
      },
      0x3f566c,
      false,
    ),
  );
  const [sectors, rings] = low ? [9, 3] : [24, 8];
  const lobes = Array.from({ length: sectors }, (_, sector) => 1 + 0.07 * Math.sin(sector * 1.9) + 0.06 * (rng() - 0.5));
  const surface = Array.from({ length: rings + 1 }, (_, ring) => {
    const reach = 1 - ring / (rings + 0.6);
    return lobes.map((lobe, sector) => {
      const angle = (sector / sectors) * Math.PI * 2;
      const lump = ring === 0 || low ? 0 : 0.16 * (rng() - 0.5);
      // 中間是一段平的脊，不是尖的。
      const ridge = Math.sign(Math.cos(angle)) * Math.min(1, Math.abs(Math.cos(angle)) * 1.4) * 1.1;
      return new Vector3(cx + ridge * (1 - reach) + Math.cos(angle) * halfX * reach * lobe, WALK + 0.02 + high * (1 - reach ** 1.25) + lump, cz + Math.sin(angle) * halfZ * reach * lobe + lump * 0.5);
    });
  });
  parts.gravel.push(
    tinge(skin(surface, CLAY), (_x, y) => {
      const dry = Math.max(0, 1 - (y - WALK) / 0.5);
      const tone = 0.74 + 0.34 * rng();
      return [tone * (1 + 0.12 * dry), tone * (1 + 0.14 * dry), tone * (1 + 0.2 * dry)];
    }),
  );
  /** 土堆表面大約的高度。 */
  const heightAt = (x: number, z: number): number => WALK + high * Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(x - cx) - 0.9) / (halfX - 0.9), (z - cz) / halfZ) ** 1.25);
  for (let index = 0; index < (low ? 4 : 30); index += 1) {
    const [angle, out] = [rng() * Math.PI * 2, 0.25 + 0.75 * Math.sqrt(rng())];
    const [x, z] = [cx + Math.cos(angle) * out * halfX * 0.98, cz + Math.sin(angle) * out * halfZ * 0.98];
    const size = 0.05 + 0.16 * rng() ** 2;
    parts.gravel.push(clod(x, heightAt(x, z) + size * 0.2, z, size, rng() < 0.55 ? CLAY : rng() < 0.6 ? BASE_ROCK : ASPHALT, rng));
  }
  for (const [x, z, size, tilt] of low ? ([[-2.5, 6.1, 0.55, 0.35]] as const) : ([[-2.6, 6.1, 0.55, 0.35], [-1.7, 5.75, 0.45, -0.3], [-0.4, 5.85, 0.5, 0.42], [1.5, 6, 0.42, 0.3], [2.4, 6.7, 0.4, -0.25]] as const)) {
    parts.gravel.push(slab(x, heightAt(x, z) - 0.2, z, size, tilt, rng));
  }
  shovel(parts, [-1.15, 1.35, 6.35], low);
}

/** 圓頭鏟：刀面插在土裡，木柄往車道那一側斜。 */
function shovel(parts: FurnitureParts, [x, y, z]: Point, low: boolean): void {
  const tool = createFurnitureParts();
  tool.wood.push(grain(rod([0, 0.75, 0], [0, 4.1, 0], 0.06, 0.05, 0xa07a4c, low ? 4 : 8), Math.PI / 2, createRng(9)));
  tool.rust.push(rod([0, 0.2, 0], [0, 1, 0], 0.045, 0.075, 0x4b4e4e, low ? 4 : 8));
  tool.rust.push(cloth(low ? 1 : 4, low ? 1 : 4, (u, v) => {
    const half = 0.4 * (v < 0.5 ? 0.35 + 1.3 * v : 1);
    return new Vector3((u * 2 - 1) * half, -0.7 + v, 0.09 * (u * 2 - 1) ** 2 - 0.03);
  }, 0x5d5e5b));
  addParts(parts, tool, (piece) => piece.rotateX(-0.34).rotateZ(0.2).translate(x, y, z));
}

// ── 工具 ─────────────────────────────────────────────────────────────────

/** 平板夯：兩頭翹起來的底板、引擎、油箱、皮帶罩與往後的把手。長邊沿著 z，把手朝 +Z。 */
function compactor(parts: FurnitureParts, detail: Detail): void {
  const low = detail === 'low';
  const make = solid(detail);
  const [yellow, black, metal] = [0xbf8f26, 0x232525, 0x9a9e9b];
  parts.rust.push(strap(low ? [[-0.95, 0.34], [-0.62, 0.05], [0.62, 0.05], [0.95, 0.3]] : [[-0.98, 0.42], [-0.86, 0.2], [-0.66, 0.06], [0.62, 0.045], [0.8, 0.13], [0.92, 0.32]], 0.08, -0.66, 0.66, 0x5d5a54));
  parts.trim.push(
    make(-0.56, 0.56, 0.3, 0.42, -0.62, 0.62, 0.02, yellow),
    // 前面的激振器與皮帶罩。
    rod([-0.4, 0.26, -0.42], [0.4, 0.26, -0.42], 0.2, 0.2, shade(yellow, 0.8), low ? 5 : 12),
    make(0.36, 0.56, 0.36, 1.02, -0.52, 0.34, 0.06, yellow),
  );
  // 引擎：汽缸、散熱片、拉繩的圓蓋、空氣濾清器、排氣管、油箱。
  parts.trim.push(make(-0.36, 0.36, 0.42, 1.06, -0.26, 0.46, 0.05, 0x3b3e3f), make(-0.4, 0.34, 1.08, 1.42, -0.2, 0.46, 0.09, 0xb3b1a8), make(0.02, 0.4, 1, 1.32, -0.44, -0.18, 0.05, black));
  if (!low) {
    parts.trim.push(rod([-0.36, 0.76, 0.1], [-0.5, 0.76, 0.1], 0.3, 0.26, black, 14), rod([-0.5, 0.76, 0.1], [-0.53, 0.76, 0.1], 0.12, 0.1, 0x8f2f22, 8), tube(0.09, 0.09, 0.05, -0.02, 1.42, 0.14, black, 9));
    for (let fin = 0; fin < 5; fin += 1) {
      parts.trim.push(only(block(-0.3, 0.02, 0.56 + fin * 0.085, 0.585 + fin * 0.085, -0.42, -0.24, metal), 'back', 'left', 'right', 'up', 'down'));
    }
    parts.rust.push(rod([-0.28, 1.12, -0.32], [0, 1.12, -0.32], 0.12, 0.12, 0x7b6b58, 9));
    // 四個橡膠避震、護著引擎的鐵管。
    for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]] as const) {
      parts.trim.push(tube(0.08, 0.08, 0.2, x, 0.1, z, black, 7));
    }
    parts.trim.push(pipe(bent([[-0.5, 0.42, -0.58], [-0.5, 1.5, -0.5], [0.5, 1.5, -0.5], [0.5, 0.42, -0.58]], 0.2, 3), 0.04, black, 6, 'open'));
  }
  // 往後斜上去的把手。
  parts.trim.push(pipe(bent([[-0.5, 0.42, 0.45], [-0.5, 2.1, 1.25], [-0.46, 3, 1.62], [0.46, 3, 1.62], [0.5, 2.1, 1.25], [0.5, 0.42, 0.45]], 0.18, low ? 1 : 3), 0.05, yellow, low ? 3 : 7, 'open'));
  parts.trim.push(rod([-0.3, 3, 1.62], [0.3, 3, 1.62], 0.066, 0.066, black, low ? 4 : 8));
}

/** 捲起來的水管：幾圈疊在一起，尾巴拖出來一截；旁邊一個塑膠桶。 */
function hoseAndBucket(parts: FurnitureParts, detail: Detail, rng: Rng): void {
  const low = detail === 'low';
  const [cx, cz, red, radius] = [1.75, 2.85, 0x7f3a2d, low ? 0.075 : 0.055];
  const loops = low ? 1.9 : 4.6;
  const steps = low ? 14 : 46;
  const coil = Array.from({ length: steps + 1 }, (_, step): Point => {
    const t = step / steps;
    const angle = t * loops * Math.PI * 2;
    const out = 0.76 + 0.09 * Math.sin(angle * 0.37 + 1) - 0.1 * Math.floor(t * loops) * 0.35;
    return [cx + Math.cos(angle) * out, radius + 0.085 * Math.floor(t * loops * 0.999), cz + Math.sin(angle) * out];
  });
  const tail: Point[] = [[2.95, radius, 2.5], [2.72, radius, 2.32]];
  parts.trim.push(pipe([...tail, ...coil], radius, red, low ? 3 : 4));
  const bucket = 0xb9b4a4;
  parts.trim.push(turned(low ? [[0.36, 0], [0.45, 1.05]] : [[0.36, 0], [0.45, 1.05], [0.48, 1.05], [0.48, 1.16], [0.45, 1.16], [0.42, 1]], -2.75, 0, 3, bucket, low ? 7 : 14), disc(0.43, -2.75, 0.85, 3, 0x5a4a36, low ? 7 : 14));
  if (!low) {
    parts.rust.push(pipe([[-3.2, 1.08, 3], [-3.24, 0.8, 3.12], [-3.06, 0.6, 3.4], [-2.75, 0.55, 3.5], [-2.42, 0.62, 3.38], [-2.28, 0.82, 3.12], [-2.3, 1.08, 3]], 0.014, 0x8d918f, 4, 'open'));
  }
  for (const [x, z, size, tilt] of low ? ([[-1, 2.9, 0.5, 0.08]] as const) : ([[-1.35, 2.75, 0.55, 0.06], [-0.75, 3.15, 0.46, 0.3], [-0.55, 2.45, 0.34, -0.2]] as const)) {
    parts.gravel.push(slab(x, 0, z, size, tilt, rng));
  }
}

export function roadWork(parts: FurnitureParts, { detail }: BuildingOptions): void {
  const rng = createRng(0x2317);
  pit(parts, detail, rng);
  pitEdge(parts, detail, rng);
  roadPlate(parts, detail, rng);
  spoil(parts, detail, rng);
  const machine = createFurnitureParts();
  compactor(machine, detail);
  addParts(parts, machine, (piece) => piece.rotateY(-1.7).translate(2.85, 0, -2.95));
  hoseAndBucket(parts, detail, rng);
  // 抽水管：從坑底爬上來、翻過坑口，沿著路緣往下坡流。
  const drain: Point[] = [[-2.3, PIT.floor + 0.3, 1.1], [-2.35, -1.6, 1.62], [-2.4, -0.25, 1.72], [-2.42, 0.13, 1.9], [-2.3, 0.1, 2.3], [-1.9, 0.09, 3.55], [-0.6, 0.09, 3.66], [1.2, 0.09, 3.68], [3.9, 0.09, 3.66]];
  parts.trim.push(tapered(detail === 'low' ? drain.filter((_, index) => index % 2 === 0) : bent(drain, 0.5, 2), 0.085, 0.085, 0x44648a, detail === 'low' ? 3 : 6));
}
