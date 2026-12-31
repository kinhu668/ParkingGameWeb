// 日本第一批四關：會擋車的東西（跟遊戲的關卡 JSON 同一個格式）。單位英尺，北（紙面上方）是 −Z。
export const M = 1 / 0.3048;
const box = (type, x0, z0, x1, z1, kind) => ({ type, pos: [+((x0 + x1) / 2).toFixed(3), 0, +((z0 + z1) / 2).toFixed(3)], heading: 0, size: [+Math.abs(x1 - x0).toFixed(3), +Math.abs(z1 - z0).toFixed(3)], kind });
/** 路緣圍起來的地方（人行道、花圃、店門口）：車不能去、不算碰撞；牆：碰到就算。 */
export const isl = (x0, z0, x1, z1, kind = 'curb') => box('lamp_island', x0, z0, x1, z1, kind);
export const wall = (x0, z0, x1, z1, kind = 'wall') => box('wall', x0, z0, x1, z1, kind);
const post = (x, z, d, kind = 'pole') => ({ type: 'bollard', pos: [x, 0, z], heading: 0, size: [d, d], kind });
export const car = (model, x, z, heading, kind) => ({ type: 'parked_car', model, pos: [x, 0, z], heading: (heading + 360) % 360, ...(kind ? { kind } : {}) });
const rad = Math.PI / 180;
export const facing = (deg, tol, test) => (x, z, th) => Math.abs(Math.atan2(Math.sin(th - deg * rad), Math.cos(th - deg * rad))) < tol * rad && test(x, z);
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
/** 停好＝車身中心離車格中心夠近、車頭朝 deg。 */
const parked = (deg, cx, cz, tol, dx, dz) => facing(deg, tol, (x, z) => Math.abs(x - cx) < dx && Math.abs(z - cz) < dz);
const base = { world: 5, max_collisions: 4 };

/** 5-1 富士山便利商店：店在北、街在南；靠左走往東，左轉進西邊的開口，車頭朝店停。尺寸都是公尺換算來的。 */
export const KONBINI = { WEST: [-44, -18], EAST: [40, 66], LOT: [-50, 70], BED: 41, WALK: 44, KERB: 52.2, EDGE: 54.66, LANE: 60, MID: 65.32, BACK: 70.65, EDGE2: 75.98, FAR: 78.44, YARD: -26, LINES: [-22, -13.8, -5.6, 2.6, 10.8, 22.3, 30.5, 38.7], DEEP: 16.4, STORE: [-22, 38.7] };
export const konbini = (g = {}) => { const { x = -1.5 } = g, K = KONBINI; return {
  level: { ...base, id: 'konbini', name_key: 'level.w4_l01.name', environment: 'open_lot', weather: 'clear', vehicle: 'boxersedan', paint: 'blue', time_limit: 120, target_time: 35, max_moves: 3, parking: 'bay', head_in_heading: 0,
    bounds: { min: [-120, -46], max: [100, K.FAR] }, start: { pos: [-92, 0, K.LANE], heading: 90 }, target: { pos: [x, 0, 8.2], heading: 0, size: [8.2, K.DEEP] },
    obstacles: [
      // 店（連門口的走道）；西邊、東邊的田；店兩側的後院。
      isl(K.STORE[0], -46, K.STORE[1], 0), isl(-120, -46, K.LOT[0], K.KERB), isl(K.LOT[1], -46, 100, K.KERB), isl(K.LOT[0], -46, K.STORE[0], K.YARD), isl(K.STORE[1], -46, K.LOT[1], K.YARD),
      // 街邊的植栽帶與人行道，中間兩個 8 公尺的開口。
      isl(K.LOT[0], K.BED, K.WEST[0], K.KERB), isl(K.WEST[1], K.BED, K.EAST[0], K.KERB), isl(K.EAST[1], K.BED, K.LOT[1], K.KERB),
      car('hatchback', -17.9, 7.6, 0), car('keiwagon', -9.7, 6.6, 0), car('boxvan', 6.7, 8.4, 0), car('jptaxi', 26.4, 8, 0), car('keitruck', 34.6, 6.4, 0),
      car('keitruck', -43.4, -5.4, 270), car('keiwagon', -43.6, -15, 270), car('boxtruck', 62.6, -6, 0),
    ] },
  plan: { area: [-76, -2, 41, 78], pre: [[-92, K.LANE], [-62, K.LANE]], goal: parked(0, x, 8.6, 6, 0.8, 1.6), meet: [x, 8.6, 0] } }; };

/** 5-2 櫻花河岸：往北的單行道，左邊是限時停車格，右邊是河。 */
export const SAKURA = { BAY: 16.4, X: -9.84, LANE: [-6.56, 6.56], KERB: -13.9, SHOPS: -23.7, EAST: 7.4, RAIL: 13.5, WATER: [14.6, 56], FARRAIL: 57 };
export const sakura = (g = {}) => { const { s = 54 } = g, K = SAKURA, X = K.X; return {
  level: { ...base, id: 'sakura', name_key: 'level.w4_l01.name', environment: 'city_street', weather: 'clear', vehicle: 'kei', paint: 'yellow', time_limit: 130, target_time: 40, max_moves: 4, parking: 'parallel',
    bounds: { min: [-34, -92], max: [18, 96] }, start: { pos: [0.6, 0, s], heading: 0 }, target: { pos: [X, 0, 0], heading: 0, size: [6.56, K.BAY] },
    obstacles: [
      isl(-34, -92, K.KERB, 96), isl(K.EAST, -92, 18, 96),
      car('boxvan', X, -16.4, 0), car('hatchback', X + 0.1, 15.6, 0), car('keiwagon', X - 0.1, 33.4, 0), car('midsize', X, 65.4, 0), car('hatchback', X, -33.2, 0), car('keiwagon', X, -50.4, 0), car('jptaxi', X, -82, 0),
    ] },
  plan: { area: [-14, -34, 8, 70], goal: parked(0, X, 0, 4, 0.45, 1.8), meet: [X - 0.25, 0, 0] } }; };

/** 5-3 昭和商店街：往西開進夕陽，倒車進豆腐店旁邊的窄車位。 */
export const SHOWA = { FRONT: 10.2, HALF: 9.85, SLOT: 3.94, FENCE: -28 };
export const showa = (g = {}) => { const { tx = -21, w = SHOWA.SLOT, tz = 7.2 } = g, K = SHOWA; return {
  level: { ...base, id: 'showa', name_key: 'level.w4_l01.name', environment: 'city_street', weather: 'dusk', vehicle: 'liftback', paint: 'panda', time_limit: 150, target_time: 50, max_moves: 5, parking: 'bay', head_in_heading: 180,
    bounds: { min: [-74, -30], max: [96, 14] }, start: { pos: [58, 0, 1.6], heading: 270 }, target: { pos: [0, 0, -18.8], heading: 180, size: [2 * w, 17.4] },
    obstacles: [
      // 南北兩排店面（碰到就算）；車位後面的木板圍籬；左右是店的側牆，左前角一根電線桿。
      wall(-74, K.FRONT, 96, 14, 'shops'), wall(-74, -30, -w, -K.FRONT, 'shops'), wall(w, -30, 96, -K.FRONT, 'shops'), wall(-w, -29, w, K.FENCE, 'fence'),
      post(-w - 0.95, -9.1, 1.05), post(24.6, K.FRONT - 0.85, 1.44, 'postbox'), car('trike', tx, tz, 270), car('bubble', 34, -7.1, 270),
    ] },
  plan: { area: [-46, -28, 26, 11], pre: [[58, 1.6], [16, 1.6]], goal: parked(180, 0, -18.4, 5, 0.6, 1.4), meet: [0, -18.4, 180] } }; };

/** 5-4 東京不夜街：四線道靠左走，左轉進兩棟細長大樓中間的投幣停車場，倒車進有擋板的車格。 */
export const NEON = { KERB: 30, WALK: 16, FENCE: 14.4, L1: 36.9, L2: 47.6, MID: 52.95, S2: 58.3, S1: 69, EAST: 75.9, FARWALK: 92, AISLE: [-2, 14.4], BACK: -18.4, LINES: [-27, -18.8, -10.6, -2.4, 5.8, 14], MOUTH: [15, 31.4], THROAT: 32 };
export const neon = (g = {}) => { const { t = 1.7, s = 74 } = g, K = NEON; return {
  level: { ...base, id: 'neon', name_key: 'level.w4_l01.name', environment: 'city_street', weather: 'rain_night', vehicle: 'gtcoupe', paint: 'silver', time_limit: 160, target_time: 55, max_moves: 4, parking: 'bay', head_in_heading: 90,
    bounds: { min: [-22, -78], max: [K.EAST, 100] }, start: { pos: [K.L1, 0, s], heading: 0 }, target: { pos: [-10.2, 0, t], heading: 90, size: [8.2, 16.4] },
    obstacles: [
      // 北邊、南邊的大樓（碰到就算）；停車場與人行道之間的護欄；人行道，中間一個 5 公尺的開口；後面的矮牆；繳費機與販賣機。
      wall(-22, -78, K.WALK, K.LINES[0], 'tower'), wall(-22, K.THROAT, K.WALK, 100, 'tower'), wall(K.FENCE, K.LINES[0], K.FENCE + 0.5, K.MOUTH[0], 'rail'), isl(K.FENCE + 0.5, K.LINES[0], K.KERB, K.MOUTH[0]), isl(K.WALK, -78, K.KERB, K.LINES[0]), isl(K.WALK, K.MOUTH[1], K.KERB, 100), wall(-19.4, K.LINES[0], K.BACK - 0.5, K.THROAT, 'backwall'),
      wall(-18.7, 24.6, -14.6, K.THROAT, 'machines'),
      car('hatchback', -10.6, -22.9, 90), car('keiwagon', -12.4, -14.7, 90), car('jptaxi', -10.4, -6.5, 90), car('boxvan', -10, 9.9, 90),
      car('jptaxi', K.L1, -58, 0), car('hatchback', K.L2, -56, 0), car('boxvan', K.L2, -36, 0), car('jptaxi', K.L2, 12, 0), car('midsize', K.L2, 40, 0),
      car('jptaxi', K.S2, -20, 180), car('hatchback', K.S2, 30, 180), car('boxvan', K.S1, 4, 180), car('jptaxi', K.S1, 62, 180),
    ] },
  plan: { area: [-19, -27, 31, 33], pre: [[K.L1, s], [K.L1, 23.2, 17], [21, 23.2]], goal: parked(90, -10.2, t, 5, 1.2, 0.7), meet: [-10.4, t, 90] } }; };
export const MAKE = { konbini, sakura, showa, neon };
export const SITES = Object.fromEntries(Object.entries(MAKE).map(([k, f]) => [k, f()]));
