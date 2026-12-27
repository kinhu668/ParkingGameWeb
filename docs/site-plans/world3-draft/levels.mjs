// 第四批四座車庫：會擋車的東西（跟遊戲的關卡 JSON 同一個格式）＋參考路線＋地形。單位英尺，北（紙面上方）是 −Z。
import { decks } from './terrain.mjs';
const box = (type, x0, z0, x1, z1, kind) => ({ type, pos: [(x0 + x1) / 2, 0, (z0 + z1) / 2], heading: 0, size: [+(x1 - x0).toFixed(3), +(z1 - z0).toFixed(3)], kind });
/** 路緣、島（貼著開沒關係）；牆；矮牆；柱子。 */
const isl = (x0, z0, x1, z1) => box('lamp_island', x0, z0, x1, z1, 'curb');
const wall = (x0, z0, x1, z1, kind = 'wall') => box('wall', x0, z0, x1, z1, kind);
const para = (x0, z0, x1, z1) => box('wall', x0, z0, x1, z1, 'parapet');
const post = (x, z, kind = 'column', s = 2) => box('wall', x - s / 2, z - s / 2, x + s / 2, z + s / 2, kind);
const car = (model, x, z, heading) => ({ type: 'parked_car', model, pos: [x, 0, z], heading });
const at = (type, x, z, heading = 0, size) => ({ type, pos: [x, 0, z], heading, ...(size ? { size } : {}) });
const unit = (to, from) => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]); return [(to[0] - from[0]) / d, (to[1] - from[1]) / d]; };
/** 轉角點 [x, z, 圓弧半徑] → 折線。 */
export const fillet = (pts) => {
  const out = [];
  pts.forEach(([x, z, r = 0], i) => {
    if (!r || i === 0 || i === pts.length - 1) { out.push([x, z]); return; }
    const u = unit(pts[i - 1], [x, z]), v = unit(pts[i + 1], [x, z]);
    if (Math.abs(u[0] * v[1] - u[1] * v[0]) < 1e-3) { out.push([x, z]); return; }
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2, t = r / Math.tan(half), d = r / Math.sin(half);
    const m = Math.hypot(u[0] + v[0], u[1] + v[1]), c = [x + ((u[0] + v[0]) / m) * d, z + ((u[1] + v[1]) / m) * d];
    const a0 = Math.atan2(z + u[1] * t - c[1], x + u[0] * t - c[0]), a1 = Math.atan2(z + v[1] * t - c[1], x + v[0] * t - c[0]);
    const da = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, n = 8;
    for (let k = 0; k <= n; k += 1) out.push([c[0] + r * Math.cos(a0 + (da * k) / n), c[1] + r * Math.sin(a0 + (da * k) / n)]);
  });
  return out.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]).filter(([x, z], i, a) => i === 0 || Math.hypot(x - a[i - 1][0], z - a[i - 1][1]) > 0.05);
};
export const DIM = { midsize: [15, 6], crossover: [15, 6], hatchback: [13.8, 5.8], suv: [17, 6.8], minivan: [16.5, 6.5], pickup: [18, 6.9], sedan: [15, 6], widebody: [15, 6], fastback: [15, 5.9], rally: [14.5, 5.9], roadster: [13, 5.7] };
const base = { world: 3, angle_tolerance: 8, environment: 'city_street', weather: 'clear', max_collisions: 5, parking: 'bay' };
/** 停在格子裡的車：格子的底（頂著牆的那一端）在 wallAt，朝 dir（1 或 −1）是開口；車頭離牆 gap。 */
const nose = (model, along, wallAt, dir, axis, back = false, gap = 1.6, crooked = 0) => { const c = wallAt + dir * (gap + DIM[model][0] / 2); const h = axis === 'x' ? (dir > 0 ? 270 : 90) : (dir > 0 ? 0 : 180); const heading = (h + (back ? 180 : 0) + crooked + 360) % 360; return axis === 'x' ? car(model, c, along, heading) : car(model, along, c, heading); };

// ---- 3-1：街在南邊；z = 0 是坡道頂，坡道往南下去 45.7 ft（14%，頭尾各 10 ft 的 7%）
export const UP = { rise: 5, ramp: 45.7, ease: 10, half: 13, face: 90, curb: 102, north: -67, wall: 31, west: (k) => -5.5 - 9 * k, east: (k) => -12.5 - 9 * k };
// ---- 3-4：z = 0 是上下兩個半層的分界，坡道 36 ft（18%，頭尾各 8 ft 的 9%）；單向、順時針
export const ROOF = { rise: 5, ease: 8, inner: 18, west: -78, east: 34.5, down: [-6, 6], from: [8, 20], up: [-62, -50], out: [-76, -64] };

export const SITES = {
  up: {
    level: { ...base, id: 'up', name_key: 'level.w3_l01.name', vehicle: 'softtop', paint: 'red', time_limit: 120, target_time: 40, head_in_heading: 270,
      bounds: { min: [-91, -72], max: [90, 142] }, start: { pos: [50, 0, 115.5], heading: 270 }, target: { pos: [-22, 0, UP.west(1)], heading: 270, size: [9, 18] },
      obstacles: [
        // 街：南邊的人行道、北邊的人行道（中間是 26 ft 的車道口，兩邊各 2 ft 斜翼）
        isl(-102, 140, 102, 150), isl(-102, 90, -13, 99), isl(13, 90, 102, 99), isl(-102, 99, -15, 102), isl(15, 99, 102, 102),
        // 樓的前半：車道兩邊是實心的（西：機房、廁所；東：大廳、電梯、樓梯）；中間的票亭島
        wall(-33, 0, -13, 90), wall(13, 0, 33, 90), isl(-2, 48, 2, 84),
        // 停車的那半層：兩邊的外牆、北牆；西北角是往樓上的坡道（樓上客滿，鐵鍊拉起來）
        wall(-33, -37, -31, 0), wall(-33, -41, -13, -37), wall(-33, -69, 33, UP.north), wall(31, -67, 33, 0), wall(-33, -67, -31, -41, 'chain'),
        // 出口的閘桿放下來；樓的東西兩邊（隔壁的房子、往樓上的坡道、防火巷）
        wall(-11.5, 54, -2, 54.5, 'arm'), wall(-102, -74, -33, 90), wall(33, -74, 102, 90),
        ...[['crossover', 0], ['midsize', 2, true], ['pickup', 3]].map(([m, k, b]) => nose(m, UP.west(k), -UP.wall, 1, 'x', b)),
        ...[['minivan', 0], ['midsize', 1], ['suv', 2, true], ['hatchback', 3], ['crossover', 4], ['midsize', 5]].map(([m, k, b]) => nose(m, UP.east(k), UP.wall, -1, 'x', b)),
        // 正要出去的車（停在停止線）；街上的車
        car('midsize', -7.5, 80.5, 180), car('crossover', 78, 115.5, 270), car('suv', -44, 115.5, 270), car('midsize', -62, 126.5, 90), car('hatchback', 62, 126.5, 90),
        ...[['midsize', 35.6], ['pickup', 58], ['hatchback', 77.4], ['crossover', -38], ['midsize', -59], ['suv', -80.5]].map(([m, x]) => car(m, x, 106, 270)),
        ...[['crossover', -80], ['midsize', -57.5], ['minivan', -36], ['hatchback', -13], ['midsize', 8.4], ['suv', 30], ['midsize', 53], ['crossover', 74.5]].map(([m, x]) => car(m, x, 136, 90)),
      ] },
    terrain: decks({ rise: UP.rise, edge: 0, ramps: [{ x0: -13, x1: 13, top: 0, bottom: UP.ramp, ease: UP.ease }] }),
    route: (p) => ({ level: 'up', segments: [{ type: 'path', gear: 'forward', speed_mph: 8, points: fillet([[56, 115.5], [p.x0, 115.5, p.r], [p.x0, 60], [p.x1, 20, 40], [p.x1, UP.west(1), p.R], [p.xe, UP.west(1)]]) }] }),
    params: { x0: 7.55, r: 22, x1: 7.62, R: 14, xe: -22 },
  },
  brick: {
    level: { ...base, id: 'brick', name_key: 'level.w3_l04.name', vehicle: 'hothatch', paint: 'white', time_limit: 150, target_time: 50, head_in_heading: 0,
      bounds: { min: [-49, -68], max: [44, 69] }, start: { pos: [35.5, 0, 14], heading: 0 }, target: { pos: [5, 0, -58.25], heading: 0, size: [8, 16.5] },
      obstacles: [
        // 四面磚牆；南邊兩個門，中間是候車室
        wall(-50, -69, 45, -66.5, 'brick'), wall(-50, -66.5, -48, 69, 'brick'), wall(43, -66.5, 45, 69, 'brick'), wall(-48, 50, -26, 69, 'brick'), wall(-12, 50, 29, 69, 'brick'), wall(42, 50, 43, 69, 'brick'),
        // 正中間：改裝店（以前的修車間）
        wall(10, -28, 28, 30, 'brick'), wall(12, -31, 22, -28, 'rack'),
        // 木柱：x = −30、−8、10、28 四條線，z = −51、−27、−9、9、27、45 六條線
        ...[-30, -8, 10, 28].map((x) => post(x, -51, 'post')), ...[-27, -9, 9, 27, 45].map((z) => post(-30, z, 'post')), ...[-27, -9, 9, 27].map((z) => post(-8, z, 'post')),
        // 北排
        ...[['midsize', -43.7], ['hatchback', -35.3], ['crossover', -24], ['suv', -14], ['pickup', -2.9], ['hatchback', 15.2], ['midsize', 23], ['crossover', 35]].map(([m, x], i) => nose(m, x, -66.5, 1, 'z', i % 3 === 1, 1.2)),
        // 西排、中間那排
        ...[['midsize', -22], ['suv', -14], ['hatchback', -4], ['crossover', 4], ['midsize', 14], ['pickup', 22], ['crossover', 32], ['hatchback', 40]].map(([m, z], i) => nose(m, z, -48, 1, 'x', i % 4 === 2, 1.2)),
        ...[['crossover', -22], ['midsize', -14], ['hatchback', -4], ['midsize', 4], ['minivan', 14], ['crossover', 22]].map(([m, z], i) => nose(m, z, 10, -1, 'x', i % 4 === 1, 1.2)),
        // 後面又進來一台、另一邊有一台正要出去
        car('crossover', 35.5, 57, 0), car('midsize', -19, 57, 180),
      ] },
    route: (p) => ({ level: 'brick', segments: [
      { type: 'path', gear: 'forward', speed_mph: 7, points: fillet([[35.5, 20], [35.5, p.z, p.r], [p.xe, p.z]]) },
      { type: 'arc', gear: 'reverse', steer: p.s1, distance_ft: p.d1, speed_mph: 3 }, { type: 'path', gear: 'reverse', speed_mph: 3, points: [[p.xp, p.zp], [5, -58.25]] }] }),
    params: { z: -36.15, r: 16.13, xe: -12.9, s1: 0.95, d1: 20.98, xp: 5.23, zp: -33.71 },
  },
  dead: {
    level: { ...base, id: 'dead', name_key: 'level.w3_l03.name', vehicle: 'boxersedan', paint: 'blue', time_limit: 180, target_time: 60, head_in_heading: 90,
      bounds: { min: [-28, -31], max: [28, 66] }, start: { pos: [0, 0, 36], heading: 0 }, target: { pos: [18, 0, -22.25], heading: 90, size: [8.5, 18] },
      obstacles: [
        // 北牆（走道比最後一格多 3 ft）、兩邊的牆、南邊的電動捲門
        wall(-29, -32, 29, -30), wall(9, -30, 29, -26.5), wall(-29, -30, -27, 66), wall(27, -26.5, 29, 66), wall(-27, 62, 27, 66, 'gate'), wall(-27, 50, -9, 62), wall(9, 50, 27, 62),
        // 柱子：每兩格一根，19 ft
        ...[-17, 2, 21, 40].flatMap((z) => [post(-12, z), post(12, z)]),
        ...[['midsize', -11.75], ['suv', -3.25], ['hatchback', 7.25], ['crossover', 15.75], ['midsize', 26.25], ['pickup', 34.75], ['hatchback', 45.25]].map(([m, z], k) => nose(m, z, 27, -1, 'x', k % 3 === 1, 1.4)),
        ...[['crossover', -11.75], ['hatchback', -3.25], ['midsize', 7.25], ['minivan', 15.75], ['crossover', 26.25], ['midsize', 34.75], ['suv', 45.25]].map(([m, z], k) => nose(m, z, -27, 1, 'x', k % 4 === 2, 1.4)),
      ] },
    route: (p) => ({ level: 'dead', segments: [
      { type: 'path', gear: 'forward', speed_mph: 6, points: fillet([[0, 40], [0, 28, 20], [p.x0, 12, 20], [p.x0, p.z1]]) },
      { type: 'arc', gear: 'forward', steer: -p.s1, distance_ft: p.d1, speed_mph: 4 },
      { type: 'path', gear: 'reverse', speed_mph: 3, points: [[p.xr, p.zr], [18, -22.25]] }] }),
    params: { x0: 3.32, z1: -13.81, s1: 0.94, d1: 19.84, xr: -5.42, zr: -22.25 },
  },
  roof: roofSite(),
};
/** 錯層車庫的屋頂。aisle：走道的寬；left：目標左邊那台車。 */
export function roofSite({ aisle = 18, left = 'pickup', inner = 'pickup', pitch = 8.5 } = {}) {
  const A = 18 + aisle, O = A + 18, W = ROOF.west, E = ROOF.east;
  return {
    level: { ...base, id: 'roof', name_key: 'level.w3_l06.name', weather: 'night', vehicle: 'gtcoupe', paint: 'silver', time_limit: 150, target_time: 50, head_in_heading: 0,
      bounds: { min: [W - 1.5, -O - 1.5], max: [E + 1.5, O + 1.5] }, start: { pos: [-34, 0, -18 - aisle / 2], heading: 90 }, target: { pos: [0, 0, -A - 9], heading: 0, size: [pitch, 18] },
      obstacles: [
        para(W - 1.5, -O - 1.5, E + 1.5, -O), para(W - 1.5, O, E + 1.5, O + 1.5), para(E, -O, E + 1.5, O), para(W - 1.5, -O, W, O),
        // 兩個半層中間的矮牆；四條坡道旁邊的矮牆；到樓下的兩條坡道在北半層是開口，朝走道的那一邊也要圍
        para(-50, -0.35, -6, 0.35), para(20, -0.35, E, 0.35), para(W, -0.35, -76, 0.35),
        ...[-50.7, 6, -62.7, -6.7].map((x) => para(x, -18, x + 0.7, 18)),
        // 到樓下的兩個坡道口整個當成一塊：南邊的口有車停著，開不進去
        para(-76, -18.7, -62.7, 18), para(6.7, -18.7, 20.7, 18),
        // 北排（目標右邊是樓梯間）、北邊的內排；南邊的內排、南排
        // 樓梯間的門往裡退 3 ft，走出來不會直接踩進車道
        wall(pitch / 2 + 0.5, -O, 8, -A, 'tower'), wall(15, -O, 23, -A, 'tower'), wall(8, -O, 15, -A - 3, 'tower'),
        ...[['suv', -8], ['midsize', -7], ['crossover', -6], ['midsize', -5], ['hatchback', -4], ['midsize', -3], ['crossover', -2], [left, -1], ['hatchback', 3.3]].map(([m, k], i) => nose(m, pitch * k, -O, 1, 'z', i % 4 === 1, 1.5)),
        ...[['crossover', -45], ['midsize', -36.5], ['minivan', -28], ['hatchback', -19.5], [inner, -11, 2.5], ['suv', 27.5]].map(([m, x, gap = 1.5], i) => nose(m, x, -0.35, -1, 'z', i % 4 === 2, gap)),
        ...[['hatchback', -45], ['pickup', -36.5], ['midsize', -28], ['suv', -19.5], ['crossover', -11], ['midsize', 27.5]].map(([m, x], i) => nose(m, x, 0.35, 1, 'z', i % 4 === 3, 1.5)),
        ...[['midsize', -8], ['crossover', -7], ['midsize', -6], ['minivan', -5], ['midsize', -4], ['suv', -3], ['hatchback', -2], ['crossover', -1], ['midsize', 0], ['pickup', 1], ['midsize', 2], ['suv', 3]].map(([m, k], i) => nose(m, pitch * k, O, -1, 'z', i % 3 === 1, 1.5)),
        // 剛從樓下上來的車、正要開下去的車
        car('crossover', 14, 26, 180), car('midsize', -70, 26, 0),
      ] },
    terrain: decks({ rise: ROOF.rise, edge: 0, ramps: [{ x0: -6, x1: 6, top: -18, bottom: 18, ease: ROOF.ease }, { x0: -62, x1: -50, top: -18, bottom: 18, ease: ROOF.ease }] }),
    route: (p) => ({ level: 'roof', segments: [
      { type: 'path', gear: 'forward', speed_mph: 7, points: fillet([[-40, -18 - aisle / 2], [p.x0, -18 - aisle / 2, 30], [p.x1, p.z, 30], [p.xe, p.z]]) },
      { type: 'arc', gear: 'reverse', steer: p.s1, distance_ft: p.d1, speed_mph: 3 },
      { type: 'path', gear: 'forward', speed_mph: 4, points: [[p.xf, -24], [0, -A + 2], [0, -A - 9]] }] }),
    params: { x0: -18.97, x1: -13.53, z: -28, xe: 18.04, s1: 0.97, d1: 20.97, xf: 0.34 },
  };
}
