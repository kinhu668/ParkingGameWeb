// 街邊的木頭電線桿：兩道橫擔與礙子、貼著桿子的電線管、往上爬的鐵釘、釘滿舊釘書針的桿身與編號牌；三根裡大約兩根掛著變壓器。
// 單位是英尺，原點在桿腳，橫擔沿著 x；變壓器在 +Z 側。桿子之間與接到房子的電線在最後面。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { PROP_SIGNS } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { GALVANISED, solid, type FurnitureParts } from './furnitureShapes';
import { tinted } from './lotProps';
import { bar, block, lerp, only, polygons, rod, shade, type Point } from './partShapes';
import { climbingPeg, pinInsulator, spoolInsulator, transformerCan } from './poleParts';
import { lettering } from './signLetters';
import { panel, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { wire } from './wires';

const WOOD = 0x6f6254;
const POLE = { top: 38, foot: 0.55, tip: 0.37 } as const;
/** 高壓與低壓的橫擔；上面的礙子離桿子多遠。 */
const PRIMARY = { y: 36.3, half: 4, pins: [-3.7, -1.6, 1.6, 3.7] } as const;
const SECONDARY = { y: 32.1, half: 3, pins: [-2.7, 1.1, 2.7] } as const;
/** 橫擔釘在桿子 −Z 側，中心線的 z。 */
const ARM_Z = -0.52;
const CAN = { y: 27.2, z: 1.42 } as const;
/** 電話與有線電視的線夾在桿子的哪裡。 */
const PHONE_Y = 23.4;

const radiusAt = (y: number): number => lerp(POLE.foot, POLE.tip, y / POLE.top);

/** 貼在桿子正面、繞著桿子轉 angle 的一片：先在 z = 0 的平面上做好。 */
const wrapped = (piece: BufferGeometry, y: number, angle: number, lift: number): BufferGeometry => piece.translate(0, y, radiusAt(y) + lift).rotateY(angle);

/** 人看得到的高度：釘書針、撕剩的海報、鋁牌與編號。 */
function postings(parts: FurnitureParts, detail: BuildingOptions['detail'], seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 71);
  const tag = [-0.16, 0.16, -0.42, 0.42] as const;
  parts.trim.push(wrapped(panel(...tag, 0, 0xb9a23f), 6.1, 0.15, 0.03));
  if (low) {
    parts.matte.push(wrapped(panel(-0.09, 0.09, -0.34, 0.34, 0, 0x2b2a24), 6.1, 0.15, 0.036));
    return;
  }
  [...PROP_SIGNS.poleTag].forEach((digit, index) => {
    parts.matte.push(wrapped(lettering(digit, { x: 0, y: 0.22 - index * 0.2, z: 0, height: 0.15, depth: 0, color: 0x23221d }, 'low'), 6.1, 0.15, 0.036));
  });
  const staples = Array.from({ length: 36 }, () => {
    const [y, angle, tilt] = [3.3 + 3.9 * rng(), (rng() - 0.5) * 2.4, (rng() - 0.5) * 2];
    return wrapped(panel(-0.022, 0.022, -0.005, 0.005, 0, rng() < 0.4 ? 0x8d5b3a : 0xa9adab).rotateZ(tilt), y, angle, 0.012);
  });
  const scraps = [[4.6, -0.35, 0xc9c4b4], [5.05, 0.55, 0xb7a77f], [4.1, 0.3, 0xa9b3b0], [5.6, -0.7, 0xbfbab0]].map(([y = 0, angle = 0, color = 0]) => {
    const corners = [[-0.1, -0.08], [0.02, -0.11], [0.11, -0.03], [0.08, 0.09], [-0.07, 0.1]].map(([x = 0, up = 0]) => new Vector3(x * (0.7 + 0.6 * rng()), up * (0.7 + 0.8 * rng()), 0));
    return wrapped(polygons([corners], color), y, angle, 0.012);
  });
  parts.matte.push(...staples, ...scraps);
}

/** 一道橫擔：木頭、兩根斜撐與穿過桿子的螺栓。 */
function crossArm(parts: FurnitureParts, { y, half }: { readonly y: number; readonly half: number }, low: boolean): void {
  const sides = ['left', 'right', 'up', 'down'] as const;
  parts.wood.push(grain(block(-half, half, y - 0.2, y + 0.2, ARM_Z - 0.16, ARM_Z + 0.16, shade(WOOD, 1.06)), 0, createRng(Math.round(y))));
  for (const side of [-1, 1]) {
    parts.rust.push(only(bar([side * half * 0.55, y - 0.12, ARM_Z - 0.18], [side * 0.08, y - half * 0.52, ARM_Z + 0.06], 0.075, GALVANISED), ...sides));
    if (!low) {
      parts.rust.push(rod([side * 0.2, y, ARM_Z - 0.16], [side * 0.2, y, ARM_Z - 0.23], 0.05, 0.05, 0x7d817f, 6));
    }
  }
}

export function utilityPole(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 7);
  const sides = low ? 7 : 13;
  // 桿身：腳邊浸過防腐油所以黑，往上曬得灰白；保險桿高度有幾處撞掉皮的淺色。
  const trunk = tinge(tinted(new CylinderGeometry(POLE.tip, POLE.foot, POLE.top, sides, low ? 2 : 9).translate(0, POLE.top / 2, 0), WOOD), (_x, y) => {
    const bumped = !low && y > 1 && y < 4 ? 0.22 * rng() : 0;
    return 0.6 + 0.48 * Math.min(1, y / 16) + bumped;
  });
  parts.wood.push(grain(trunk, Math.PI / 2, rng));
  parts.gravel.push(turned(low ? [[0.95, 0], [0.55, 0.12]] : [[1.02, 0], [0.8, 0.05], [0.54, 0.14]], 0, 0, 0, 0x55524d, low ? 7 : 11));
  crossArm(parts, PRIMARY, low);
  crossArm(parts, SECONDARY, low);
  parts.trim.push(...PRIMARY.pins.map((x) => pinInsulator(x, PRIMARY.y + 0.2, ARM_Z, detail)), ...SECONDARY.pins.map((x) => spoolInsulator(x, SECONDARY.y + 0.2, ARM_Z, 'low')));
  // 貼著桿子上去的電線管，出口在低壓橫擔下面；管子用鐵箍固定。
  const riser = (y: number): Point => [-(radiusAt(y) + 0.1) * 0.92, y, (radiusAt(y) + 0.1) * 0.4];
  parts.trim.push(pipe([riser(0), riser(13), riser(26.4)], 0.115, 0x7c817f, low ? 4 : 7, 'open'));
  for (const y of low ? [] : [2.2, 7, 12, 17, 22, 26]) {
    parts.rust.push(rod([riser(y)[0], y - 0.05, riser(y)[2]], [riser(y)[0], y + 0.05, riser(y)[2]], 0.145, 0.145, shade(GALVANISED, 0.8), 6));
  }
  // 電話與有線電視的接線盒、固定纜線的夾子。
  parts.trim.push(solid(detail)(-0.95, 0.95, PHONE_Y - 0.62, PHONE_Y - 0.3, radiusAt(PHONE_Y), radiusAt(PHONE_Y) + 0.3, 0.06, 0x3b3f40));
  parts.rust.push(only(block(-0.22, 0.22, PHONE_Y - 0.1, PHONE_Y + 0.12, radiusAt(PHONE_Y) - 0.05, radiusAt(PHONE_Y) + 0.16, 0x7d817f), 'front', 'left', 'right', 'up', 'down'));
  for (let y = 9.5, side = 1; y < 27; y += low ? 4.5 : 1.5, side = -side) {
    parts.rust.push(climbingPeg(side, y));
  }
  postings(parts, detail, seed);
  if (seed % 3 === 1) {
    return;
  }
  // 變壓器：上面兩條跳線接到高壓橫擔（中間經過熔絲開關），側面三條接到低壓橫擔。
  parts.trim.push(...transformerCan(0, CAN.y, CAN.z, detail));
  if (low) {
    return;
  }
  for (const side of [-1, 1]) {
    const cutout: Point = [side * 0.9, PRIMARY.y - 0.6, ARM_Z + 0.4];
    parts.trim.push(rod([side * 0.9, PRIMARY.y - 0.15, ARM_Z + 0.2], [side * 0.9, PRIMARY.y - 1.05, ARM_Z + 0.52], 0.07, 0.07, 0x6d4a35, 7), rod([side * 0.9, PRIMARY.y - 0.2, ARM_Z + 0.45], [side * 0.9, PRIMARY.y - 1.1, ARM_Z + 0.75], 0.03, 0.03, 0xb9b4a4, 5));
    parts.matte.push(
      pipe([[side * 1.6, PRIMARY.y + 0.85, ARM_Z], [side * 1.25, PRIMARY.y + 0.2, ARM_Z + 0.25], cutout], 0.022, 0x1d1f1f, 3, 'open'),
      pipe([[side * 0.9, PRIMARY.y - 1.05, ARM_Z + 0.75], [side * 0.8, 33.4, 0.9], [side * 0.45, 31.6, CAN.z], [side * 0.34, CAN.y + 3.55, CAN.z]], 0.022, 0x1d1f1f, 3, 'open'),
    );
  }
  for (const [index, x] of SECONDARY.pins.entries()) {
    const from = -0.3 + index * 0.3;
    parts.matte.push(pipe([[from, CAN.y + 2.3, CAN.z - 0.72], [from * 1.6, CAN.y + 3.4, 0.55], [x * 0.7, SECONDARY.y - 0.5, -0.2], [x, SECONDARY.y + 0.4, ARM_Z]], 0.032, 0x1d1f1f, 3, 'open'));
  }
}

/** 立好的一根：桿腳、轉的角度（弧度）、接到哪幾戶牆上的點（牆都面對街，朝 ±Z）。 */
export interface StandingPole {
  readonly foot: Vector3;
  readonly turn: number;
  readonly drops: readonly Vector3[];
}

/** 接到牆上的線垂下來多少：跨距的幾分之幾。 */
const DROP_SAG = 0.022;
/** 牆上掛線的礙子離牆多遠。 */
const HOOK_FT = 0.36;

/** 電線到了牆上：鐵座與礙子，旁邊一根短管，頂上的防水彎頭接線，底下轉進牆裡。low 不做。 */
export function serviceHeads(parts: FurnitureParts, poles: readonly StandingPole[], detail: BuildingOptions['detail']): void {
  if (detail === 'low') {
    return;
  }
  for (const { foot, drops } of poles) {
    for (const { x, y, z } of drops) {
      const facing = foot.z > z ? 1 : -1;
      const box = (x0: number, x1: number, y0: number, y1: number, near: number, far: number, color: number): BufferGeometry =>
        block(x + x0, x + x1, y + y0, y + y1, Math.min(z + near * facing, z + far * facing), Math.max(z + near * facing, z + far * facing), color);
      parts.trim.push(
        box(-0.14, 0.14, -0.24, 0.24, 0, 0.06, GALVANISED),
        box(-0.05, 0.05, -0.2, -0.12, 0.06, HOOK_FT + 0.06, GALVANISED),
        spoolInsulator(x, y - 0.12, z + HOOK_FT * facing, detail),
        box(-0.58, -0.42, -2.2, 0.6, 0.05, 0.21, GALVANISED),
        box(-0.64, -0.36, 0.56, 0.84, 0.02, 0.44, GALVANISED),
        box(-0.62, -0.38, -2.6, -2.16, 0, 0.27, GALVANISED),
      );
      parts.matte.push(pipe([[x - 0.5, y + 0.58, z + 0.36 * facing], [x - 0.3, y + 0.1, z + 0.6 * facing], [x, y + 0.04, z + HOOK_FT * facing]], 0.03, 0x1d1f1f, 3, 'open'));
    }
  }
}

/** 掛在桿子上的電線：照順序一根接一根（每個礙子一條，底下是電話與有線電視），再一戶一戶接過去。 */
export function poleWires(poles: readonly StandingPole[], detail: BuildingOptions['detail']): BufferGeometry[] {
  const on = ({ foot, turn }: StandingPole, at: Point): Vector3 => new Vector3(...at).applyAxisAngle(new Vector3(0, 1, 0), turn).add(foot);
  const lines: readonly { readonly at: Point; readonly radius: number; readonly sag: number }[] = [
    ...PRIMARY.pins.map((x) => ({ at: [x, PRIMARY.y + 0.82, ARM_Z] as const, radius: 0.036, sag: 1.5 + 0.12 * x })),
    ...SECONDARY.pins.map((x) => ({ at: [x, SECONDARY.y + 0.5, ARM_Z] as const, radius: 0.042, sag: 1.7 })),
    { at: [-0.55, PHONE_Y, 0], radius: 0.075, sag: 1.5 },
    { at: [-0.5, PHONE_Y - 0.9, 0.1], radius: 0.055, sag: 1.9 },
  ];
  return poles.flatMap((pole, index) => {
    const next = poles[index + 1];
    return [
      ...(next === undefined ? [] : lines.map(({ at, radius, sag }) => wire(on(pole, at), on(next, at), radius, sag, detail))),
      // 一戶兩條：從低壓線來的電，與底下的電話線。
      ...pole.drops.flatMap((wall) => {
        const sag = DROP_SAG * Math.hypot(wall.x - pole.foot.x, wall.z - pole.foot.z);
        const hook = wall.clone().add(new Vector3(0, 0, wall.z > pole.foot.z ? -HOOK_FT : HOOK_FT));
        return [
          wire(on(pole, [0, SECONDARY.y + 0.3, 0]), hook, 0.05, sag, detail),
          wire(on(pole, [0, PHONE_Y - 0.2, 0]), wall.clone().add(new Vector3(0.5, -0.5, 0)), 0.034, sag, detail),
        ];
      }),
    ];
  });
}
