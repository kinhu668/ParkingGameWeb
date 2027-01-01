// 5-6 單行小巷裡的東西：嵌在東側牆縫裡的四根電線桿與拉滿天空的電線、接到兩邊每一戶的線、轉向來車的標誌、
// 空地對面的反射鏡、防犯燈、町名牌，與巷子深處的三個人（towerStreetsidePeople.ts）。
// 原點是關卡的原點，y = 0 是路面。單位是英尺；位置照圖用公尺寫（docs/web-japan-2-plan.md §4）。
import { CircleGeometry, CylinderGeometry, Group, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { degToRad, mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { LANE_E, LANE_W } from '../sites/towerAlley';
import { arc, bent, turned } from './alleyKit';
import { cloth } from './furnitureShapes';
import { createPoles, onPole, strungWires, type PoleRow } from './japanPoles';
import { createSigns, fillBox, flat, write, type SignFace, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { bar, block, cylinder, only, type Point } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { people } from './towerStreetsidePeople';
import { pipe } from './tubes';
import { wire } from './wires';

const NAME = 'towerStreetside';
const [STEEL, ORANGE, BACK] = [0x9da2a0, 0xd9651f, 0xa9aeb0] as const;

/** 牆縫裡的四根（最南邊的在起點後面，做簡單的）；巷子的兩頭之外各一根遠的，線才有地方去。 */
const POLE_X = mToFt(13.84);
const ROW: PoleRow = {
  style: 'lane',
  road: 'west',
  places: [
    { x: POLE_X, z: mToFt(-63.5), far: true }, { x: POLE_X, z: mToFt(-34) }, { x: POLE_X, z: mToFt(-8), transformer: true },
    { x: POLE_X, z: mToFt(20) }, { x: POLE_X, z: mToFt(44), transformer: true, plain: true }, { x: POLE_X, z: mToFt(66), far: true },
  ],
};
const poleRadius = (y: number): number => 0.49 - 0.005 * y;

/** 接戶線：從哪一根桿子、接到路的哪一邊、離地多高、在哪裡（公尺）；都接在兩戶的交界，避開窗。 */
const SERVICES = [
  [44, 'west', 7.6, 51.2], [44, 'west', 5.6, 43.9], [44, 'east', 5.7, 47.6], [44, 'east', 6.1, 40.8],
  [20, 'west', 5.5, 28.9], [20, 'west', 5.6, 12.3], [20, 'east', 6.9, 25.9], [20, 'east', 5.6, 18.9], [20, 'west', 5.3, 19.2],
  [-8, 'west', 9.4, -12.4], [-8, 'west', 7.5, -4.4], [-8, 'east', 6.5, -3.9], [-8, 'east', 5.7, -10.6],
  [-34, 'west', 8.2, -27.9], [-34, 'west', 9.2, -35.4], [-34, 'east', 6.3, -32.6], [-34, 'east', 5.6, -40.2],
] as const;

/** 一戶兩條：粗的是電、細的是電話；牆上一支鐵件、兩顆小礙子。 */
function services(things: Parts, detail: VehicleDetail): BufferGeometry[] {
  const low = detail === 'low';
  return SERVICES.filter((_, index) => !low || index % 2 === 0).flatMap(([poleZ, side, y, z], index) => {
    const pole = { x: POLE_X, z: mToFt(poleZ) };
    const [wall, out] = side === 'west' ? [LANE_W, 1] : [LANE_E, -1];
    const end = new Vector3(wall + 0.3 * out, mToFt(y), mToFt(z));
    if (!low) {
      const color = 0x57534a;
      things.metal.push(
        only(bar([wall - 0.1 * out, end.y - 0.12, end.z], [end.x, end.y - 0.12, end.z], 0.07, color), 'left', 'right', 'up', 'down', 'front', 'back'),
        only(bar([end.x, end.y - 0.5, end.z], [end.x, end.y - 0.08, end.z], 0.06, color), 'left', 'right', 'front', 'back', 'down'),
        ...[0, -0.42].map((up) => turned([[0.1, 0], [0.11, 0.18], [0.02, 0.24]], end.x, end.y - 0.1 + up, end.z, 0xdedbd0, 5)),
      );
    }
    const run = (from: Point, drop: number, radius: number, slack: number): BufferGeometry => {
      const [start, to] = [new Vector3(...onPole(ROW, pole, from)), end.clone().setY(end.y - drop)];
      return wire(start, to, radius, start.distanceTo(to) * slack, detail);
    };
    const spool = [3.9, 4.55, 5.2][index % 3] ?? 3.9;
    return [run([0.45, 26.98, spool], 0, 0.036, 0.03), ...(low ? [] : [run([0.45, 21.94, 3.05], 0.42, 0.024, 0.042)])];
  });
}

/** 桿子座標的零件（馬路在 +Z）搬到第幾公尺的那一根。 */
const onPoleAt = (z: number, piece: BufferGeometry): BufferGeometry => piece.rotateY(-Math.PI / 2).translate(POLE_X, 0, mToFt(z));

/** 防犯燈：彎頸的鐵管，扁的燈頭，底面是白的燈罩。 */
function streetLamp(low: boolean): BufferGeometry[] {
  return [
    pipe(bent([[0, 15.3, 0.3], [0, 16.7, 1], [0, 17.05, 2.7]], 0.9, low ? 2 : 5), 0.07, STEEL, low ? 4 : 7, 'open'),
    block(-0.25, 0.25, 16.95, 17.17, 2.4, 3.9, 0xc4c8c6),
    only(block(-0.19, 0.19, 16.9, 16.93, 2.55, 3.8, 0xe9eae4), 'down', 'front', 'left', 'right'),
    only(block(-0.16, 0.16, 15.1, 15.5, 0.3, 0.52, 0x7e8482), 'front', 'left', 'right', 'up', 'down'),
  ];
}

// ── 標誌與反射鏡 ─────────────────────────────────────────────────────────

/** 朝 +Z 做好的東西轉到朝 facingDeg，中心搬到（公尺）。 */
const turnTo = (facingDeg: number, [x, y, z]: Point) => (piece: BufferGeometry): BufferGeometry =>
  piece.rotateY(degToRad(180 - facingDeg)).translate(mToFt(x), mToFt(y), mToFt(z));

const oneWay: SignPainter = (pen, w, h) => {
  fillBox(pen, '#eef2f4', 0, 0, w, h);
  fillBox(pen, '#1c4f9f', 0.035 * w, 0.035 * w, 0.93 * w, h - 0.07 * w);
  pen.fillStyle = '#f4f6f7';
  pen.beginPath();
  for (const [x, y] of [[0.5, 0.09], [0.83, 0.33], [0.62, 0.33], [0.62, 0.91], [0.38, 0.91], [0.38, 0.33], [0.17, 0.33]] as const) {
    pen.lineTo(x * w, y * h);
  }
  pen.fill();
};
const speed20: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c4202a', 0, 0, w, h);
  pen.fillStyle = '#f2f3f1';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.385, 0, Math.PI * 2);
  pen.fill();
  write(pen, '20', [w * 0.2, h * 0.27, w * 0.6, h * 0.5], { color: '#1d4aa0' });
};
const address: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e9eee9', 0, 0, w, h);
  fillBox(pen, '#1f7a4a', 0.05 * w, 0.05 * w, 0.9 * w, h - 0.1 * w);
  write(pen, '汐見町', [w * 0.16, h * 0.05, w * 0.68, h * 0.6], { color: '#ffffff', vertical: true, weight: 700 });
  write(pen, '2-7', [w * 0.12, h * 0.72, w * 0.76, h * 0.2], { color: '#ffffff', weight: 700 });
};

/** 標誌朝哪裡：桿子在牆縫裡，正對南邊會有一半被牆角擋住；往路中間轉過來，整塊都在牆面外，從起點開過來剛好正對著。 */
const TURNED = 240;
/** z = 20 的桿子：單行道，與底下的速限；背面是鋁板，兩支橫桿抱住桿子。 */
function roadSigns(things: Parts, faces: SignFace[], low: boolean): void {
  const [tall, radius] = [[0.42, 0.84].map(mToFt) as [number, number], mToFt(0.3)];
  const [arrow, limit] = [turnTo(TURNED, [13.47, 3.3, 20.02]), turnTo(TURNED, [13.475, 2.5, 19.97])];
  const [half, high] = [tall[0] / 2, tall[1] / 2];
  faces.push(
    { size: tall, shape: arrow(flat(tall, [0, 0, 0.02])), paint: oneWay, px: 90 },
    { size: [2 * radius, 2 * radius], shape: limit(new CircleGeometry(radius, low ? 18 : 32).translate(0, 0, 0.02)), paint: speed20, px: 90 },
  );
  things.metal.push(
    arrow(only(block(-half, half, -high, high, -0.03, 0, BACK), 'back', 'left', 'right', 'up', 'down')),
    limit(cylinder(radius, radius, 0.03, 0, 0, 0, BACK, low ? 18 : 32).rotateX(Math.PI / 2).translate(0, 0, -0.03)),
  );
  for (const [up, x, z] of [[3.05, 13.47, 20.02], [3.56, 13.47, 20.02], [2.4, 13.475, 19.97], [2.62, 13.475, 19.97]] as const) {
    const y = mToFt(up);
    things.metal.push(
      only(bar([mToFt(x), y, mToFt(z)], [POLE_X, y, mToFt(20)], 0.1, STEEL), 'left', 'right', 'up', 'down'),
      cylinder(poleRadius(y) + 0.03, poleRadius(y) + 0.03, 0.09, POLE_X, y, mToFt(20), STEEL, low ? 6 : 12),
    );
  }
}

/** z = −8 的桿子：對著塔前面的空地，開出來的車看得到兩頭。橘色的框與遮簷，凸面的鏡子映著天空。 */
function roadMirror(things: Parts, low: boolean): void {
  const [radius, sides, curve] = [0.98, low ? 12 : 28, 2.6];
  const cap = Math.asin((radius - 0.03) / curve);
  const [facing, at] = [215, [13.25, 4.78, -8.05]] as const;
  const put = turnTo(facing, at);
  const visor = cloth(low ? 6 : 14, 1, (u, v) => {
    const angle = 2.3 * (u - 0.5);
    return new Vector3((radius + 0.1) * Math.sin(angle), (radius + 0.1) * Math.cos(angle), 0.6 * v - 0.1);
  }, ORANGE);
  things.trim.push(
    put(pipe(arc(0, 0, 0, radius, 0, 360 - 360 / sides, sides - 1), 0.075, ORANGE, low ? 4 : 7, 'joined')),
    put(cylinder(radius, radius * 0.55, 0.24, 0, 0, 0, ORANGE, sides).rotateX(Math.PI / 2).translate(0, 0, -0.26)),
    put(visor),
  );
  const bowl = new SphereGeometry(curve, sides, low ? 3 : 6, 0, Math.PI * 2, 0, cap).rotateX(Math.PI / 2).translate(0, 0, 0.12 - curve * Math.cos(cap));
  things.steel.push(put(tinted(bowl, 0xe4ecf0)));
  const [x, y, z] = at.map(mToFt) as [number, number, number];
  for (const up of [-0.35, 0.35]) {
    things.trim.push(only(bar([x + 0.1, y + up, z - 0.2], [POLE_X, y + up, mToFt(-8)], 0.11, ORANGE), 'left', 'right', 'up', 'down'));
  }
}

/** 町名牌：薄薄的一片鐵皮，彎著貼在桿子上。 */
const addressPlate = (z: number, facingDeg: number): SignFace => {
  const [size, y] = [[0.42, 1.66] as const, mToFt(1.88)];
  const radius = poleRadius(y) + 0.02;
  const half = size[0] / 2 / radius;
  const shape = new CylinderGeometry(radius, radius, size[1], 6, 1, true, -half, 2 * half).rotateY(degToRad(180 - facingDeg)).translate(POLE_X, y, mToFt(z));
  return { size, shape, paint: address, px: 150 };
};

export function createTowerStreetside(options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const [things, air] = [createParts(), createParts()];
  const faces: SignFace[] = [addressPlate(20, 240), addressPlate(-8, 262)];
  air.wires.push(...strungWires(ROW, detail), ...services(things, detail));
  things.metal.push(...[-34, 20].flatMap((z) => streetLamp(low).map((piece) => onPoleAt(z, piece))));
  roadSigns(things, faces, low);
  roadMirror(things, low);

  // 鏡頭轉到標誌後面的時候，標誌與鏡子自己淡掉。
  const [west, east] = [mToFt(13.3), mToFt(13.95)];
  const blocks: readonly BuildingBlock[] = [
    { x0: west, x1: east, front: mToFt(20.3), back: mToFt(19.7), base: mToFt(2.1), top: mToFt(3.8) },
    { x0: mToFt(12.8), x1: east, front: mToFt(-7.6), back: mToFt(-8.4), base: mToFt(4.3), top: mToFt(5.4) },
  ];
  const fittings = assembleBuilding(NAME, things, { ...options, blocks, thin: true });
  fittings.add(...createSigns(NAME, faces, options));
  const group = new Group();
  group.name = NAME;
  return group.add(createPoles(NAME, ROW, detail), assembleBuilding(NAME, air, { ...options, blocks: [] }), fittings, people(NAME, options));
}
