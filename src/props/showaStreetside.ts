// 5-3 昭和商店街，店面以外的東西：北邊一排電線桿與拉滿天空的電線、拱門「ゆうひ銀座」、鈴蘭燈、三角旗，
// 還有擺在街邊的郵筒、菜攤、木箱、花盆與水桶。原點是關卡的原點，y = 0 是柏油；單位是英尺。
import { Group, Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { createAlleyParts, assembleAlley, turned } from './alleyKit';
import { createPoles, isFullPole, onPole, poleLamp, strungWires, type PolePlace, type PoleRow } from './japanPoles';
import { createSigns, type SignFace } from './japanSigns';
import { only, bar, type Point } from './partShapes';
import { ARCH_LIGHTS, LAMP_LIGHTS, arch, lampFlags, lampLight, pennants, suzuranLamps } from './showaStreetsideArch';
import { streetThings } from './showaStreetsideThings';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { wire } from './wires';

const NAME = 'showaStreetside';

const ROW: PoleRow = {
  style: 'dense',
  road: 'south',
  places: [{ x: -176, z: -9.1, far: true }, { x: -92, z: -9.1, plain: true }, { x: -4.89, z: -9.1, transformer: true }, { x: 94, z: -9.1 }, { x: 150, z: -9.1, far: true }],
};
/** 從每一根桿子接到對面（南邊）的牆上：往東幾英尺；避開那一邊的鈴蘭燈。 */
const ACROSS = [-31, -21, -14.5, 1, 8, 16, 27] as const;
/** 南邊那一排房子從哪裡到哪裡；錢湯只有一層，接到那裡的線壓低，藏進屋簷底下。 */
const SOUTH = { from: -194, to: 150, bath: [-95.5, -61.5] } as const;
/** 接到北邊的屋簷、女兒牆上的哪一點，照桿子的 x 排。 */
const NEXT_DOOR: Readonly<Record<number, readonly Point[]>> = {
  [-176]: [[-187, 18.9, -8], [-160, 18.4, -8]],
  [-92]: [[-105, 18.7, -8], [-79.5, 20.1, -8]],
  [-4.89]: [[-18, 18.8, -7.9], [13.4, 20.4, -10.02]],
  94: [[84.6, 20.6, -10.02], [108, 19.3, -8]],
  150: [[124, 19.3, -8], [164, 19, -8]],
};

/** 牆上接線的小礙子，與從牆裡伸出來的鐵件。wall 是牆在南邊（1）還是北邊（-1）。 */
const insulator = ([x, y, z]: Point, wall: 1 | -1): BufferGeometry[] => [
  turned([[0.1, 0], [0.11, 0.18], [0.02, 0.24]], x, y - 0.13, z - wall * 0.06, 0xdedbd0, 5),
  only(bar([x, y - 0.12, wall * 10.2], [x, y - 0.12, z - wall * 0.1], 0.06, 0x57534a), 'left', 'right', 'up', 'down', 'front'),
];

/** 接戶線：一戶兩條，粗的是電、細的是電話。 */
function services({ detail }: BuildingOptions): { readonly lines: BufferGeometry[]; readonly ends: BufferGeometry[] } {
  const low = detail === 'low';
  const [lines, ends]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const run = (place: PolePlace, from: Point, [x, y, z]: Point, phone: boolean): void => {
    const start = new Vector3(...onPole(ROW, place, from));
    const long = Math.hypot(x - start.x, z - start.z);
    lines.push(wire(start, new Vector3(x, y, z), phone ? 0.022 : 0.034, long * (phone ? 0.034 : 0.026), place.far === true ? 'low' : detail));
  };
  // low 不接最西邊的那一根。
  for (const place of low ? ROW.places.slice(1) : ROW.places) {
    ACROSS.forEach((along, order) => {
      // low 只接一半，遠的桿子更少。
      if ((low && order % 2 === 0) || (place.far === true && order % 3 !== 1)) {
        return;
      }
      const x = place.x + along + 1.3 * Math.sin(order * 2.7 + place.x);
      if (x < SOUTH.from || x > SOUTH.to) {
        return;
      }
      const eave = x > SOUTH.bath[0] && x < SOUTH.bath[1];
      const end: Point = eave ? [x, 13.1, 8.05] : [x, 17 + 0.45 * Math.sin(order * 1.3 + place.x), 10.02];
      run(place, [0.45, 26.4, [1.75, 2.75, 0.75][order % 3] ?? 0], end, false);
      if (!low) {
        run(place, [0.45, order % 2 === 0 ? 22.7 : 20, order % 2 === 0 ? 2.8 : 1.16], [end[0] + 0.5, end[1] - 0.4, end[2]], true);
        ends.push(...(eave ? [] : insulator(end, 1)));
      }
    });
    for (const [order, end] of (NEXT_DOOR[place.x] ?? []).entries()) {
      run(place, [0.45, 26.4, order === 0 ? -1.9 : 0.75], end, false);
      if (!low) {
        run(place, [0.45, 22.7, order === 0 ? -0.8 : 1.4], [end[0] + 0.6, end[1] - 0.1, end[2]], true);
        // 接在女兒牆上的；接在屋簷的那幾條藏在簷口後面。
        if (end[2] < -10) {
          ends.push(...insulator(end, -1));
        }
      }
    }
  }
  return { lines, ends };
}

const poleLamps = ROW.places.filter(isFullPole).map((place) => poleLamp(ROW, place));
export const SHOWA_STREETSIDE_LIGHTS: readonly LightPanel[] = [...LAMP_LIGHTS, ...ARCH_LIGHTS, ...poleLamps.map(lampLight)];
/** 這裡的東西都細，沒有大到擋得住燈光的。 */
export const SHOWA_STREETSIDE_SOLIDS: readonly BuildingBlock[] = [];

export function createShowaStreetside(options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const [things, gate, ropes, air] = [createAlleyParts(), createParts(), createParts(), createParts()];
  const faces: SignFace[] = lampFlags(low);
  streetThings(things, faces, low);
  const gateBlocks = arch(gate, faces, options);
  const ropeBlocks = pennants(ropes, detail);
  const { lines, ends } = services(options);
  things.metal.push(...ends);
  air.wires.push(...strungWires(ROW, detail), ...lines);

  const ground = assembleAlley(NAME, things, { ...options, blocks: [] });
  const overhead = assembleBuilding(NAME, gate, { ...options, blocks: gateBlocks, thin: true });
  const group = new Group();
  group.name = NAME;
  group.add(
    createPoles(NAME, ROW, detail), assembleBuilding(NAME, air, { ...options, blocks: [] }), ground, overhead,
    assembleBuilding(NAME, ropes, { ...options, blocks: ropeBlocks, thin: true }),
  );
  // 地上的牌子留在地上；發光的牌面都是拱門的，跟拱門一起淡；布只有鈴蘭燈的旗子，換成一盞一面。
  for (const mesh of createSigns(NAME, faces, options)) {
    if (mesh.name.endsWith('cloth')) {
      group.add(suzuranLamps(NAME, mesh, poleLamps, options));
    } else {
      (mesh.name.endsWith('glow') ? overhead : ground).add(mesh);
    }
  }
  return group;
}
