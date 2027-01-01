// 5-6 小巷深處的三個人（towerStreetside.ts）：兩個往北走去上班，一個牽著腳踏車迎面走來。離車開得到的地方二十公尺以上，
// 用 5-4 的人（umbrellaPeopleBody.ts），只是把站著的腿拉開成一步。單位是英尺。
import { MathUtils, type BufferGeometry, type Group } from 'three';
import { degToRad, mToFt } from '../core/units';
import { arc } from './alleyKit';
import { bicycle } from './japanBicycle';
import { createBuild, placed, type Build } from './neonKit';
import { bar, block, only, rod, type Point } from './partShapes';
import { assembleBuilding, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { body, type Hands, type Person } from './umbrellaPeopleBody';

/** 沒有人撐傘；身體的做法要知道哪一隻手抬著。 */
const NO_UMBRELLA = { umbrella: 'clear', tilt: [0, 0] } as const;
/** 走路的人：step 是往前跨多大一步（正的是 +x 那一隻腳在前）；simple 是離得最遠的，永遠做簡單的。 */
type Walker = Person & { readonly step: number; readonly simple?: true };

const WALKERS: readonly Walker[] = [
  // 深藍西裝、提公事包。
  {
    ...NO_UMBRELLA, at: [mToFt(9.6), mToFt(-46)], facing: 4, tall: 5.65, woman: false, skin: 0xc99672, hair: 0x1b1512, cut: 'short', sway: 0.03, nod: 0.06, look: 0.1, step: 0.85,
    top: { cut: 'suit', color: 0x2f3f5a, hem: 2.62, loose: 0.2, flare: 0, under: 0xd4d4cf, tie: 0x7a2430 },
    legs: { color: 0x2c3a52, bare: false }, shoes: { color: 0x17130f }, holds: -1, other: 'bag', bag: 'briefcase', bagColor: 0x3a2618,
  },
  // 灰綠外套、背背包，走得比較快。
  {
    ...NO_UMBRELLA, at: [mToFt(11.6), mToFt(-52)], facing: 352, tall: 5.5, woman: false, skin: 0xd9ab88, hair: 0x231914, cut: 'short', sway: -0.03, nod: 0.1, look: 0,
    step: -1, simple: true,
    top: { cut: 'parka', color: 0x3a4a44, hem: 2.4, loose: 0.6, flare: 0.02, under: 0xb8b2a4 },
    legs: { color: 0x2b2e36, bare: false }, shoes: { color: 0x3a3a3c, sole: 0xc8c6c0 }, holds: 1, other: 'pocket', bag: 'backpack', bagColor: 0x23262c,
  },
  // 磚紅色的外套、綁馬尾，牽著腳踏車。
  {
    ...NO_UMBRELLA, at: [mToFt(12), mToFt(-44)], facing: 176, tall: 5.25, woman: true, skin: 0xd9ab88, hair: 0x33211a, cut: 'tied', sway: 0.03, nod: 0.04, look: 0.14, step: 0.7,
    top: { cut: 'coat', color: 0xa84c36, hem: 2.05, loose: 0.4, flare: 0.05, under: 0xd6cdbb },
    legs: { color: 0x2a2f3a, bare: false }, shoes: { color: 0x2a1c17 }, holds: 1, other: 'talk',
  },
];

/** 邁開步伐：兩腿從胯下往前後拉開，後腳的腳跟離地；整個人換成真的身高。 */
function walk(piece: BufferGeometry, { step, tall }: Walker): BufferGeometry {
  const positions = piece.getAttribute('position');
  const scale = tall / 5.6;
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
    const down = 1 - MathUtils.smoothstep(y, 0, 2.75);
    const swing = 0.5 * step * down * MathUtils.clamp(x / 0.15, -1, 1);
    const heel = swing < 0 && y < 0.5 ? 0.3 * MathUtils.clamp(-z, 0, 0.4) : 0;
    positions.setXYZ(index, x * scale, (y + heel) * scale, (z + swing) * scale);
  }
  return piece;
}

/** 公事包、背包；手的位置由身體給。 */
function carried({ parts }: Build, { bag, bagColor = 0x2a2320 }: Person, { other }: Hands): void {
  if (bag === 'briefcase') {
    const [x, y, z] = other.toArray();
    parts.matte.push(
      block(x - 0.13, x + 0.13, y - 1.3, y - 0.36, z - 0.62, z + 0.68, bagColor),
      only(bar([x, y - 0.2, z - 0.2], [x, y - 0.2, z + 0.26], 0.06, bagColor), 'left', 'right', 'up', 'down'),
    );
  } else if (bag === 'backpack') {
    parts.matte.push(block(-0.44, 0.44, 3.1, 4.42, -0.88, -0.36, bagColor), only(block(-0.34, 0.34, 3.2, 3.75, -1.02, -0.88, bagColor), 'back', 'left', 'right', 'up', 'down'));
  }
}

/** 遠遠的一台腳踏車，只留看得出來的：兩個輪子、車架、龍頭與籃子。用法同 japanBicycle.ts。 */
export function farBicycle(parts: Parts, at: Point, headingDeg: number, paint: number): void {
  const [dark, steel] = [0x24221f, 0xb4b8b9];
  const tube = (from: readonly [number, number], to: readonly [number, number], thick: number, color: number): BufferGeometry =>
    rod([0, from[0], from[1]], [0, to[0], to[1]], thick, thick, color, 3);
  parts.matte.push(...[
    ...[-1.82, 1.82].map((axle) => pipe(arc(0, 0, 0, 1, 0, 330, 11), 0.06, dark, 3, 'joined').rotateY(Math.PI / 2).translate(0, 1.06, axle)),
    tube([2.6, 1], [0.9, -0.3], 0.07, paint), tube([0.9, -0.3], [2.75, -1], 0.06, paint),
    tube([1.06, -1.82], [2.2, -0.8], 0.05, paint), tube([1.06, -1.82], [0.9, -0.3], 0.05, paint),
    tube([3.4, 0.7], [1.06, 1.82], 0.05, steel), rod([-0.9, 3.5, 0.3], [0.9, 3.5, 0.3], 0.05, 0.05, steel, 3),
    only(block(-0.52, 0.52, 2.46, 3.26, 1.24, 2, 0x55534e), 'front', 'back', 'left', 'right'), block(-0.2, 0.2, 2.76, 2.92, -1.5, -0.7, dark),
  ].map((piece) => piece.rotateY(degToRad(180 - headingDeg)).translate(...at)));
}

export function people(name: string, options: BuildingOptions): Group {
  const build = createBuild(options);
  WALKERS.forEach((walker, index) => {
    const [x, z] = walker.at;
    placed(build, walker.facing, [x, 0, z], (side) => {
      carried(side, walker, body({ ...side, low: side.low || walker.simple === true }, walker, index * 1.7));
      for (const pieces of Object.values(side.parts)) {
        pieces.forEach((piece) => walk(piece, walker));
      }
    });
  });
  // 牽在她左手邊（東邊）的媽媽車，車頭朝南。
  const [at, paint] = [[mToFt(12.56), 0, mToFt(-43.75)] as const, 0x4c6f7c];
  if (build.low) {
    farBicycle(build.parts, at, 178, paint);
  } else {
    bicycle(build.parts, at, 178, paint, 'low');
  }
  return assembleBuilding(`${name}People`, build.parts, { ...options, blocks: [] });
}
