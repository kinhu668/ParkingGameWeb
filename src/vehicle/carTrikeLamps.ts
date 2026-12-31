// 三輪貨車的燈：燈臂前端的大圓頭燈——鍍鉻的燈殼半埋在船頭裡，靠中線那一側的鈑金往前挖成一彎勺子——以及擋風玻璃下的小白燈。
import type { VehicleDetail } from '../render/quality';
import { aroundLamp } from './carBubbleLamps';
import { steps } from './carFittings';
import { bothSides, type Place } from './carModelKit';
import type { Uv } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { armSkin, boredAt, cheekAt, LAMP, LAMP_ZM } from './carTrikeShape';
import { ARM_NET, TRIKE_VIEWS } from './carTrikeSkin';
import { createLip, createPad, inset, roundedBox, sheetGeometry, type Outline, type Pieces } from './vanSheet';

/** 燈座的孔一圈有哪些點（度，從正外側往上）：燈臂露在外面的那一段接著燈臂的網，其餘挖在船頭上。 */
const SLEEVE_DEG = [-66, 136] as const;
const SCOOP_DEG = { high: [150, 164, 178, 192, 206, 220, 234, 248, 262, 278], low: [150, 180, 210, 244, 278] } as const satisfies Record<VehicleDetail, readonly number[]>;
const isSleeve = (turnDeg: number): boolean => turnDeg >= SLEEVE_DEG[0] && turnDeg <= SLEEVE_DEG[1];
const socketTurns = (detail: VehicleDetail): number[] => [...ARM_NET[detail].turns.filter(isSleeve), ...SCOOP_DEG[detail]];
/** 孔的半徑：靠中線那一側往前越張越開。 */
const boreM = (turnDeg: number): number => 0.1 + (isSleeve(turnDeg) ? 0 : 0.016 * Math.max(-Math.cos((turnDeg * Math.PI) / 180), 0));
/** 孔緣外面這麼寬是修圓的邊。 */
const EDGE_M = 0.008;

/** 船頭要切掉的一塊（船頭那一片的座標）：勺子的邊緣，加上燈殼背後的一道切口——再往後的鈑金藏在燈殼後面。 */
export function socketOutline(detail: VehicleDetail): Outline {
  const { u, v } = TRIKE_VIEWS.nose;
  const rim = SCOOP_DEG[detail].map((turnDeg) => boredAt(boreM(turnDeg) + EDGE_M, (turnDeg * Math.PI) / 180));
  const behind = [0.69, 0.73, 0.77, 0.81].map((y) => cheekAt(y, LAMP_ZM + 0.02));
  return [...rim, ...behind].map((at) => [at.dot(u), at.dot(v)]);
}

/** 燈殼與燈面，由後往前、由外往內的每一圈：[半徑, 在燈面前面多遠]。 */
const BUCKET = {
  high: [[0.0985, -0.062], [0.0983, -0.024], [0.0945, -0.007], [0.0868, 0.004], [0.0805, 0.0015]],
  low: [[0.0985, -0.062], [0.0955, -0.011], [0.0805, 0.004]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;
const DOME = { high: [[0.0805, 0.0015], [0.071, 0.0085], [0.041, 0.0155], [0, 0.018]], low: [[0.0805, 0.004], [0.052, 0.014], [0, 0.018]] } as const satisfies Record<VehicleDetail, readonly Uv[]>;

/** 右邊的頭燈；nose 是船頭那一片，已經照著 socketOutline 切了一個洞。 */
export function createTrikeHeadlamp(nose: Place, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const at: Point3 = [LAMP.xM, LAMP.yM, LAMP.zM];
  const turns = socketTurns(detail);
  const { u, v } = TRIKE_VIEWS.nose;
  const { closed } = aroundLamp(at, []);
  /** 離燈軸 radiusM、在 zM 的一點。 */
  const around = (turnDeg: number, radiusM: number, zM: number): Point3 => [LAMP.xM + radiusM * Math.cos((turnDeg * Math.PI) / 180), LAMP.yM + radiusM * Math.sin((turnDeg * Math.PI) / 180), zM];
  const rows = turns.map((turnDeg): Point3[] => {
    const turnRad = (turnDeg * Math.PI) / 180;
    const ownM = boreM(turnDeg);
    // 孔底埋在燈殼背後。
    const base = around(turnDeg, 0.094, LAMP_ZM + 0.012);
    if (isSleeve(turnDeg)) {
      return [armSkin(LAMP_ZM, turnRad).at.toArray(), around(turnDeg, 0.1035, LAMP_ZM - 0.0035), around(turnDeg, 0.1005, LAMP_ZM - 0.002), base];
    }
    const rim = boredAt(ownM + EDGE_M, turnRad);
    const [edge, wall] = [boredAt(ownM + 0.002, turnRad).z + 0.0015, boredAt(ownM, turnRad).z + 0.008];
    return [nose(rim.dot(u), rim.dot(v), 0), around(turnDeg, ownM + 0.002, edge), around(turnDeg, ownM - 0.0005, wall), base];
  });
  const socket = (rows[0] ?? []).map((_, ring) => rows.map((row) => row[ring] ?? at));
  const lamp = aroundLamp(at, steps(0, 2 * Math.PI, high ? 24 : 14).slice(1));
  const rings = (own: readonly Uv[]): Point3[][] => own.map(([radiusM, aheadM]) => lamp.ring(radiusM, aheadM));
  return [
    // 第一片是燈臂前緣翻過來的邊：朝外、朝前。
    ['paint', closed(socket, ({ x, y }) => [x - LAMP.xM, y - LAMP.yM, -0.1], 60)],
    ['chrome', lamp.closed(rings(BUCKET[detail]), lamp.away, 50)],
    ['headlight', lamp.closed(rings(DOME[detail]), lamp.ahead, 60)],
  ];
}

/** 擋風玻璃底下左右各一個小白燈：黑色的座貼在前圍上，乳白的燈罩往前鼓。 */
const BLINKER = { box: [0.322, 0.424, 0.914, 0.972], zM: -0.655 } as const;

export function createBlinkers(detail: VehicleDetail): Pieces {
  const place: Place = (x, y, aheadM) => [x, y, BLINKER.zM - aheadM];
  const outline = roundedBox(...BLINKER.box, 0.014, detail === 'high' ? 3 : 1);
  return [
    ['trim', bothSides(sheetGeometry([...createLip(place, outline, inset(outline, 0.003), -0.03, 0.008), ...createLip(place, inset(outline, 0.003), inset(outline, 0.006), 0.008, 0.006)]))],
    ['reverseLight', bothSides(sheetGeometry(createPad(place, inset(outline, 0.005), 0.004, 0.038, 0.007)))],
  ];
}
