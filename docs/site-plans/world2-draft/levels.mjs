// 草稿（docs/web-rollout-plan.md §9）：五條街蓋進 src 之後，這個資料夾就刪掉。
// 第三批五條街：會擋車的東西（跟遊戲的關卡 JSON 同一個格式）＋參考路線。單位英尺，北（紙面上方）是 −Z，街道都是東西向。
const box = (type, x0, z0, x1, z1) => ({ type, pos: [(x0 + x1) / 2, 0, (z0 + z1) / 2], heading: 0, size: [x1 - x0, z1 - z0] });
const isl = (...r) => box('lamp_island', ...r);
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
const DIM = { midsize: [15, 6], crossover: [15, 6], hatchback: [13.8, 5.8], suv: [17, 6.8], minivan: [16.5, 6.5], pickup: [18, 6.9], sedan: [15, 6], widebody: [15, 6], fastback: [15, 5.9], rally: [14.5, 5.9], roadster: [13, 5.7] };
const base = { world: 2, angle_tolerance: 8, environment: 'city_street', weather: 'clear' };
const S = Math.SQRT1_2;
/** 整塊轉 180°（街道兩側是點對稱的）。 */
const turned = (o) => ({ ...o, pos: [-o.pos[0], 0, -o.pos[2]], heading: (o.heading + 180) % 360 });

// ---- 2-1：45° 斜角車格。路緣 z = ±32；格子沿路緣 12.73 ft、深 19.1 ft。
export const P45 = 9 / S, D45 = 27 * S;
/** 北側、往西開的車停的格子：a 是格子在路緣上的西端。 */
export const stall45 = (a) => ({ x: a + P45 / 2 + 13.5 * S, z: -32 + 13.5 * S });
/** 車頭離路緣 m ft 停在格子的中線上。 */
const park45 = (model, a, m, crooked = 0) => { const [l, w] = DIM[model], c = stall45(a), z = -32 + m + ((l + w) / 2) * S; return car(model, +(c.x + z - c.z).toFixed(2), +z.toFixed(2), 315 + crooked); };
/** 45° 的路緣：從 (x, −32) 斜到車道邊；solid 在哪一側（−1 = 西南、1 = 東北）。 */
const edge45 = (x, solid) => { const to = solid < 0 ? 14.4 : 18.7, u = 1.4; return { type: 'lamp_island', pos: [+(x + to / 2 + S * solid * u).toFixed(2), 0, +(to / 2 - 32 - S * solid * u).toFixed(2)], heading: 135, size: [2 * u, +(to / S).toFixed(2)] }; };
/** 北側的格子由西往東：綠色 ×3、無障礙、8 ft 通道、一般 ×6。 */
export const MAIN = { west: -80, ada: -80 + 3 * P45, aisle: -80 + 4 * P45, rest: -80 + 4 * P45 + 8 / S, walk: 12, curb: 32, lane: 13 };
const A = (k) => (k < 3 ? MAIN.west + P45 * k : MAIN.rest + P45 * (k - 3));
export const eastEnd = A(9);
const north = [
  isl(-126, -54, 126, -32),
  // 西邊的路口：路緣外推（往前 45° 收進來）
  isl(-126, -32, -80, -13), edge45(-80, -1), isl(-80, -27, -75, -13), isl(-75, -22, -70, -13), isl(-70, -17.6, -65.6, -13),
  // 東邊的路口
  isl(eastEnd + D45, -32, 126, -13), edge45(eastEnd, 1), isl(eastEnd + 5, -32, eastEnd + D45, -27), isl(eastEnd + 10, -27, eastEnd + D45, -22), isl(eastEnd + 14.5, -22, eastEnd + D45, -17.6),
];

const parallelNorth = (list, z = -15.1) => list.map(([m, x]) => car(m, x, z, 270));
const parallelSouth = (list, z = 15.1) => list.map(([m, x]) => car(m, x, z, 90));

/** 2-4 的垂直車格：兩個車庫開口（x −35…−25、31…41）中間六格，第 0 格在最西邊；6 之後在東邊那一段、−4…−1 在西邊那一段。 */
export const BAY = (k) => (k < 0 ? -40.5 + 9 * (k + 1) : k < 6 ? -24 + 4.5 + 9 * k : 42 + 4.5 + 9 * (k - 6));
const DUSK_CARS = [[-4, 'midsize', 0], [-3, 'crossover', 180], [-2, 'suv', 0], [-1, 'hatchback', 0], [0, 'crossover', 0], [1, 'suv', 0, 0.4], [3, 'midsize', 1, -0.3], [4, 'pickup', 0], [5, 'hatchback', 180], [6, 'crossover', 0], [7, 'suv', 0], [8, 'midsize', 0], [9, 'crossover', 0], [10, 'hatchback', 180], [11, 'midsize', 0], [12, 'pickup', 0]];

export const SITES = {
  // ================= 2-1 斜著停：郵局前的大街，64 ft，兩側 45° 斜角車格 =================
  main: {
    level: { ...base, id: 'main', name_key: 'level.w1_l05.name', vehicle: 'boxersedan', paint: 'blue', time_limit: 100, target_time: 35, max_collisions: 3, parking: 'bay', head_in_heading: 315,
      bounds: { min: [-124, -34], max: [124, 34] }, start: { pos: [58, 0, -6.5], heading: 270 },
      target: { pos: [+stall45(A(1)).x.toFixed(2), 0, +stall45(A(1)).z.toFixed(2)], heading: 315, size: [9, 18] },
      obstacles: [
        ...north, ...north.map(turned), isl(-119, -3, -72, 3), isl(70, -3, 119, 3),
        // 前面在等停車標誌的車、剛過路口的車；後面跟著的車、對向在等的車
        car('midsize', -91, -8, 270), car('crossover', -86, 8, 90), car('hatchback', -56, 6.6, 90), car('suv', 83, -8, 270), car('hatchback', 91, 8, 90),
        at('delivery_van', 14, -7.5, 270),
        park45('minivan', A(0), 1.2), park45('pickup', A(2), 0.9, 1), park45('midsize', A(3), 1.4, -1), park45('crossover', A(4), 1.1), park45('hatchback', A(5), 1.5, 1), park45('suv', A(6), 1), park45('midsize', A(7), 1.6), park45('crossover', A(8), 1.2, -1),
        ...['crossover', 'midsize', 'pickup', 'hatchback', 'suv', 'midsize', 'minivan', 'crossover', 'midsize', 'hatchback'].map((m, i) => turned(park45(m, eastEnd - P45 * (i + 1), 1.1 + ((i * 7) % 5) * 0.15, ((i * 5) % 3) - 1))),
      ] },
    route: (p) => { const c = { x: stall45(A(1)).x, z: stall45(A(1)).z }; return { level: 'main', segments: [{ type: 'path', gear: 'forward', speed_mph: 8, points: fillet([[64, -6.5], [p.x1, -6.5, p.r], [p.x2, p.z, p.r], [c.x + (p.z - c.z), p.z, p.R], [c.x - p.e, c.z - p.e]]) }] }; },
    params: { x1: 52, x2: 28.3, z: 1.4, r: 15, R: 26.6, e: 0 },
  },
  // ================= 2-2 夾縫：晚上的市區，38 ft，咪錶車格 22 ft；停車場客滿，先倒出來 =================
  night: {
    level: { ...base, id: 'night', name_key: 'level.w1_l09.name', weather: 'night', vehicle: 'turbosedan', paint: 'white', time_limit: 120, target_time: 45, max_collisions: 2, parking: 'parallel',
      bounds: { min: [-113, -31], max: [113, 48] }, start: { pos: [-60, 0, 19.9], heading: 180 }, target: { pos: [24, 0, 15], heading: 90, size: [8, 22] },
      obstacles: [
        isl(-115, -40, 115, -19), isl(-115, 19, -66, 50), isl(-42, 19, 115, 50),
        // 入口擋著「客滿」的牌子（柵欄在更裡面），中間是票亭島，出口有一台車等著出來
        at('barrier', -60, 30.4, 0, [9, 0.8]), car('crossover', -47.3, 38.3, 0), isl(-55.5, 27, -52.5, 33),
        // 兩邊停下來讓我倒車的車、等紅燈的車、剛轉進來的車
        car('midsize', -98, 5.5, 90), car('crossover', -101, -5.5, 270), car('hatchback', -29, -5.5, 270), car('suv', 67, 5.7, 90), car('midsize', 85.5, 5.5, 90), car('crossover', 88, -5.5, 270),
        ...parallelSouth([['crossover', -102], ['midsize', -78.5], ['hatchback', 6], ['pickup', 44.2], ['crossover', 67]]),
        ...parallelNorth([['midsize', -97], ['crossover', -75], ['suv', -53], ['midsize', -31], ['hatchback', -9], ['minivan', 13], ['midsize', 35], ['crossover', 57], ['hatchback', 78]]),
      ] },
    route: (p) => ({ level: 'night', segments: [
      { type: 'path', gear: 'reverse', speed_mph: 3, points: [[-60, 24], [-60, p.zs]] }, { type: 'arc', gear: 'reverse', steer: p.s0, distance_ft: p.d0, speed_mph: 3 },
      { type: 'path', gear: 'forward', speed_mph: 8, points: fillet([[p.x0, p.z0], [p.x1, p.z0, p.r], [p.x2, p.zb, p.r], [p.xe, p.zb]]) },
      { type: 'arc', gear: 'reverse', steer: p.s1, distance_ft: p.d1, speed_mph: 3 }, { type: 'arc', gear: 'reverse', steer: -p.s2, distance_ft: p.d2, speed_mph: 3 }] }),
    params: { zs: 13, s0: 1, d0: 26, x0: -84, z0: -5, x1: -64, x2: -46, zb: 6.9, r: 22, xe: 40, s1: 1, d1: 10.06, s2: 0.99, d2: 10.24 },
  },
  // ================= 2-3 緩坡：住宅街，往東下坡 8%，38 ft；挖馬路、垃圾日 =================
  bay: {
    level: { ...base, id: 'bay', name_key: 'level.w2_l01.name', vehicle: 'softtop', paint: 'silver', time_limit: 120, target_time: 40, max_collisions: 5, parking: 'parallel', grade: { downhill: 90, percent: 8 }, curb: { side: 'right' },
      bounds: { min: [-113, -34], max: [113, 34] }, start: { pos: [-88, 0, 5.5], heading: 90 }, target: { pos: [18, 0, 15], heading: 90, size: [8, 24] },
      obstacles: [
        isl(-115, -40, 115, -19), isl(-115, 19, 115, 40),
        car('midsize', -107, 5.5, 90), car('minivan', -103, -5.5, 270), car('crossover', 83.5, 5.5, 90), car('midsize', 87, -5.5, 270),
        // 挖馬路：三角錐一路收進來；工程車停在來車那一側，擋在溝前面
        ...[[-70, 16.6], [-65.5, 13.8], [-61, 11], [-56.5, 8.4], [-50, 7.2], [-43.5, 7.2], [-37, 7.2], [-31, 8.6], [-28.8, 12], [-28, 16]].map(([x, z]) => at('cone', x, z)),
        car('pickup', -50, 14.6, 90), at('barrier', -31.4, 14.4, 90),
        ...parallelSouth([['crossover', -99], ['midsize', -81], ['minivan', -4], ['crossover', 65]]),
        ...[31.6, 34.6, 37.6].map((x) => at('trash_bin', x, 17.5)),
        ...parallelNorth([['midsize', -88], ['crossover', -62], ['hatchback', -46], ['suv', -7], ['midsize', 15], ['crossover', 55], ['hatchback', 70]]),
      ] },
    route: (p) => ({ level: 'bay', segments: [
      { type: 'path', gear: 'forward', speed_mph: 8, points: fillet([[-94, 5.5], [p.x1, 5.5, p.r], [p.x2, p.z, p.r], [p.x3, p.z, p.r], [p.x4, p.zb, p.r], [p.xe, p.zb]]) },
      { type: 'arc', gear: 'reverse', steer: p.s1, distance_ft: p.d1, speed_mph: 3 }, { type: 'arc', gear: 'reverse', steer: -p.s2, distance_ft: p.d2, speed_mph: 3 }], final_steer: 1 }),
    params: { x1: -82.9, x2: -68.8, z: 1.46, x3: -31.1, x4: 2.35, zb: 6.2, r: 31, xe: 36.2, s1: 1, d1: 10.3, s2: 0.97, d2: 10.7 },
  },
  // ================= 2-4 橫著停：往西下坡 20%，52 ft；北側垂直車格 9 × 18、南側路邊停車。z：北路緣 −31、車格到 −13、雙黃線 0、南路緣 21 =================
  dusk: {
    level: { ...base, id: 'dusk', name_key: 'level.w2_l03.name', weather: 'dusk', vehicle: 'gtcoupe', paint: 'purple', time_limit: 140, target_time: 45, max_collisions: 5, parking: 'bay', head_in_heading: 0, grade: { downhill: 270, percent: 20 },
      bounds: { min: [-113, -50], max: [113, 40] }, start: { pos: [84, 0, -6.5], heading: 270 }, target: { pos: [BAY(2), 0, -22], heading: 0, size: [9, 18] },
      obstacles: [
        isl(-115, -50, 115, -31), isl(-115, 21, 115, 40), isl(-115, -31, -73.4, -13),
        car('midsize', 105, -5.2, 270), car('suv', 102, 5.8, 90), at('ambulance', -83.5, -5.5, 270), car('suv', -80, 5.8, 90), car('hatchback', -54, 6.5, 90),
        ...DUSK_CARS.map(([k, m, h, dx = 0]) => car(m, BAY(k) + dx, -31 + 1.3 + DIM[m][0] / 2, h)),
        ...[['midsize', 96], ['hatchback', 74], ['crossover', 53], ['suv', 12], ['midsize', -9], ['pickup', -31], ['crossover', -73]].map(([m, x]) => car(m, x, 17.1, 90)),
      ] },
    route: (p) => ({ level: 'dusk', segments: [
      { type: 'path', gear: 'forward', speed_mph: 7, points: fillet([[90, -6.5], [p.x3, -6.5, p.r], [p.x4, p.zb, p.r], [p.xe, p.zb]]) },
      { type: 'arc', gear: 'reverse', steer: p.s, distance_ft: p.d, speed_mph: 3 }, { type: 'path', gear: 'reverse', speed_mph: 3, points: [[BAY(2), -13], [BAY(2), -22]] }] }),
    params: { x3: 40, x4: 14, zb: -1.5, r: 26, xe: -18.8, s: 0.97, d: 20.1 },
  },
  // ================= 2-5 陡坡夾縫：往東上坡 18%，38 ft，下雨；樹枝擋住半邊路 =================
  rain: {
    level: { ...base, id: 'rain', name_key: 'level.w2_l04.name', weather: 'rain', vehicle: 'liftback', paint: 'panda', time_limit: 150, target_time: 45, max_collisions: 3, parking: 'parallel', grade: { downhill: 270, percent: 18 }, curb: { side: 'right' },
      bounds: { min: [-113, -27], max: [113, 27] }, start: { pos: [-86, 0, 5.5], heading: 90 }, target: { pos: [12, 0, 15], heading: 90, size: [8, 20] },
      obstacles: [
        isl(-115, -40, 115, -19), isl(-115, 19, 115, 40),
        car('suv', -107.2, 5.5, 90), car('midsize', -101, -5.5, 270), car('midsize', 82, 5.2, 90), car('crossover', 86, -5.3, 270),
        // 斷掉的樹枝和三角錐
        at('barrier', -48, 11.4, 352, [15, 5]), ...[[-61, 9], [-57.5, 5.6], [-37, 5.6]].map(([x, z]) => at('cone', x, z)),
        ...parallelSouth([['crossover', -101], ['midsize', -80], ['hatchback', -5.2], ['suv', 30.7], ['crossover', 65]]),
        ...parallelNorth([['crossover', -84], ['midsize', -62], ['minivan', -40], ['hatchback', -2], ['midsize', 18], ['pickup', 52], ['midsize', 73]]),
      ] },
    route: (p) => ({ level: 'rain', segments: [
      { type: 'path', gear: 'forward', speed_mph: 8, points: fillet([[-92, 5.5], [p.x1, 5.5, p.r], [p.x2, p.z, p.r], [p.x3, p.z, p.r], [p.x4, p.zb, p.r], [p.xe, p.zb]]) },
      { type: 'arc', gear: 'reverse', steer: p.s1, distance_ft: p.d1, speed_mph: 3 }, { type: 'arc', gear: 'reverse', steer: -p.s2, distance_ft: p.d2, speed_mph: 3 }, { type: 'arc', gear: 'forward', steer: 0, distance_ft: p.d3, speed_mph: 2 }], final_steer: -1 }),
    params: { x1: -72.95, x2: -63.5, z: -0.47, x3: -39.9, x4: -20.4, zb: 6.88, r: 13.25, xe: 27.1, s1: 1, d1: 10.05, s2: 1, d2: 9.98, d3: 2.44 },
  },
};
