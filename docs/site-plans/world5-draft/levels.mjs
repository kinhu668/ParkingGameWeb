// 日本第二批三關：會擋車的東西（跟遊戲的關卡 JSON 同一個格式）。尺寸先寫公尺，輸出英尺。北（紙面上方）是 −Z。
export const M = 1 / 0.3048;
const r3 = (v) => +v.toFixed(3);
/** 公尺的長方形 x0…x1 × z0…z1。 */
const box = (type, x0, z0, x1, z1, kind) => ({ type, pos: [r3(((x0 + x1) / 2) * M), 0, r3(((z0 + z1) / 2) * M)], heading: 0, size: [r3(Math.abs(x1 - x0) * M), r3(Math.abs(z1 - z0) * M)], kind });
export const isl = (x0, z0, x1, z1, kind = 'curb') => box('lamp_island', x0, z0, x1, z1, kind);
export const wall = (x0, z0, x1, z1, kind = 'wall') => box('wall', x0, z0, x1, z1, kind);
/** 斜的牆：從 a 到 b，厚 t。 */
const slant = ([ax, az], [bx, bz], t, kind) => { const len = Math.hypot(bx - ax, bz - az), deg = (Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI; return { type: 'wall', pos: [r3(((ax + bx) / 2) * M), 0, r3(((az + bz) / 2) * M)], heading: r3((deg + 360) % 180), size: [r3(t * M), r3(len * M)], kind }; };
const post = (x, z, d, kind = 'pole') => ({ type: 'bollard', pos: [r3(x * M), 0, r3(z * M)], heading: 0, size: [r3(d * M), r3(d * M)], kind });
export const car = (model, x, z, heading, kind) => ({ type: 'parked_car', model, pos: [r3(x * M), 0, r3(z * M)], heading: (heading + 360) % 360, ...(kind ? { kind } : {}) });
const rad = Math.PI / 180;
export const facing = (deg, tol, test) => (x, z, th) => Math.abs(Math.atan2(Math.sin(th - deg * rad), Math.cos(th - deg * rad))) < tol * rad && test(x, z);
const unit = (to, from) => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]); return [(to[0] - from[0]) / d, (to[1] - from[1]) / d]; };
/** 轉角點 [x, z, 圓弧半徑]（英尺）→ 折線。 */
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
/** 停好＝車身中心離車格中心夠近（公尺）、車頭朝 deg。 */
const parked = (deg, cx, cz, tol, along, across) => facing(deg, tol, (x, z) => { const dx = x / M - cx, dz = z / M - cz, s = Math.sin(deg * rad), c = Math.cos(deg * rad); return Math.abs(dx * s - dz * c) < along && Math.abs(dx * c + dz * s) < across; });
const ft = (v) => r3(v * M), at = (x, z) => [ft(x), 0, ft(z)];
const base = { world: 5, max_collisions: 4 };

/**
 * 5-5 雪夜溫泉街（公尺；原點 = 石橋西端的中線）。河往北看過去在右手邊；西岸是街，東岸是旅館的前庭。
 * 橋：橋長 11.4、全寬 3.9（城崎 1926 年的三座弧形石橋就是這個尺寸），欄杆各 0.3，淨寬 3.3。
 */
export const ONSEN = { SHOPS: -5.2, SNOW_W: -4.5, SNOW_E: -0.85, RAIL: -0.25, RECESS: [-6.9, -4.9, 5.2], HALF: 1.65, PAR: 0.3, EAST: 11.4, YARD: [11.65, -7.4, 22.6, 8.5], INN: 22.6, PORCH: [20.7, 2.5], LINE: 3.4, DEEP: 5, FLARE: [1.5, 3.5], STALLS: [12.5, 15, 17.5, 20], CLOSED: -7.4 };
export const onsen = (g = {}) => { const { s = 23, rec = ONSEN.RECESS[0], heap = 3.4, end = 5.8 } = g, K = ONSEN, cx = (K.STALLS[1] + K.STALLS[2]) / 2, cz = K.LINE + K.DEEP / 2 + 0.05, H = K.HALF, P = K.PAR, [fx, fz] = K.FLARE; return {
  level: { ...base, id: 'onsen', name_key: 'level.w5_l01.name', environment: 'city_street', weather: 'rain_night', vehicle: 'turbosedan', paint: 'red', time_limit: 160, target_time: 55, max_moves: 4, parking: 'bay', head_in_heading: 180,
    bounds: { min: [ft(-7.4), ft(-12)], max: [ft(K.INN), ft(34)] }, start: { pos: at(-2.7, s), heading: 0 }, target: { pos: at(cx, K.LINE + K.DEEP / 2), heading: 0, size: [ft(2.5), ft(K.DEEP)] },
    obstacles: [
      // 西岸的店（碰到就算）；橋頭的店退進去，留一塊空地；街兩側剷起來的雪堤。
      wall(-7.4, K.RECESS[2], K.SHOPS, 34, 'shops'), wall(-7.4, -12, rec, K.RECESS[2], 'shops'), wall(rec, -12, K.SHOPS, K.RECESS[1], 'shops'),
      wall(K.SHOPS, K.RECESS[2] + 0.4, K.SNOW_W, 34, 'snow'), wall(K.SNOW_E, end, K.RAIL, 34, 'snow'), wall(K.SHOPS, K.CLOSED - 0.7, K.RAIL, K.CLOSED, 'snow'),
      // 河岸的石欄杆與橋的欄杆（兩頭往外張開）。
      wall(K.RAIL, fz - 0.05, 0, 34, 'parapet'), wall(K.RAIL, -12, 0, 0.05 - fz, 'parapet'), wall(fx - 0.1, H, K.EAST - 0.9, H + P, 'parapet'), wall(fx - 0.1, -H - P, K.EAST - 0.9, -H, 'parapet'),
      slant([fx, H + 0.15], [-0.12, fz], P, 'parapet'), slant([fx, -H - 0.15], [-0.12, -fz], P, 'parapet'), slant([K.EAST - 1, H + 0.15], [K.EAST + 0.12, 2.95], P, 'parapet'), slant([K.EAST - 1, -H - 0.15], [K.EAST + 0.12, -2.95], P, 'parapet'),
      wall(K.EAST, 2.9, K.YARD[0], 12, 'parapet'), wall(K.EAST, -12, K.YARD[0], -2.9, 'parapet'),
      // 前庭：旅館的玄關、北側的庭園、東北角推成一堆的雪、車位後面的樹籬。
      wall(K.PORCH[0], -K.PORCH[1], K.INN, K.PORCH[1], 'porch'), wall(K.YARD[0], -12, K.INN, K.YARD[1], 'garden'), wall(K.INN - heap, K.YARD[1], K.INN, K.YARD[1] + 2.6, 'heap'), wall(K.YARD[0], K.YARD[3], K.INN, 12, 'garden'), wall(K.STALLS[3], K.LINE + 0.4, K.INN, K.YARD[3], 'heap'),
      car('boxvan', 13.72, K.LINE + 2.45, 0), car('keiwagon', 18.8, K.LINE + 2, 180),
    ] },
  plan: { area: [ft(-7.4), ft(-8), ft(K.INN), ft(12)], pre: [[ft(-2.7), ft(s)], [ft(-2.7), ft(9)]], goal: parked(0, cx, cz, 5, 0.42, 0.24), meet: [ft(cx), ft(cz), 0] } }; };

/**
 * 5-6 機械停車塔（公尺；原點 = 鐵板的中心）。塔朝東；街往北單行，左轉進塔。
 * 塔、門、鐵板照「大型車（ワイド）」型：外牆 6.57 × 7.58、門 2.60 × 1.85、鐵板 5.35 × 2.16、停 30 台高 27.98。
 */
export const TOWER = { DOOR: 3.92, BACK: -3.3, SIDE: 3.05, HALF: 3.285, OPEN: 1.3, PLATE: [5.35, 2.16], RIM: 1.02, FORE: 4.2, NOTCH: 4, ROAD: 5.5 };
export const tower = (g = {}) => { const { s = 24, f = TOWER.FORE, w = TOWER.ROAD, lane = 0.5, n = TOWER.NOTCH } = g, K = TOWER, E = K.DOOR + f, F = E + w, X = E + w * lane, [L, W] = K.PLATE; return {
  level: { ...base, id: 'tower', name_key: 'level.w5_l01.name', environment: 'city_street', weather: 'clear', vehicle: 'hothatch', paint: 'white', time_limit: 130, target_time: 40, max_moves: 3, parking: 'bay', head_in_heading: 270,
    bounds: { min: [ft(-6), ft(-22)], max: [ft(F + 0.4), ft(34)] }, start: { pos: at(X, s), heading: 0 }, target: { pos: at(0, 0), heading: 270, size: [ft(W), ft(L)] },
    obstacles: [
      // 兩邊的樓（一樓緊貼著路）；塔的前牆、側牆、後牆；對街的樓。
      wall(-6, n, E, 34, 'blocks'), wall(-6, -22, E, -n, 'blocks'), wall(K.DOOR - 0.3, K.OPEN, K.DOOR, K.HALF, 'towerwall'), wall(K.DOOR - 0.3, -K.HALF, K.DOOR, -K.OPEN, 'towerwall'),
      wall(-3.66, K.SIDE, K.DOOR - 0.3, K.HALF, 'towerwall'), wall(-3.66, -K.HALF, K.DOOR - 0.3, -K.SIDE, 'towerwall'), wall(-3.66, -K.SIDE, K.BACK, K.SIDE, 'towerwall'), wall(F, -22, F + 0.4, 34, 'blocks'),
      // 鐵板兩側凸起的邊（輪胎頂到就停，不算碰撞）；門邊的操作盤、路口的警示燈。
      isl(-L / 2, K.RIM - 0.076, L / 2 - 0.3, K.RIM + 0.17, 'rim'), isl(-L / 2, -K.RIM - 0.17, L / 2 - 0.3, -K.RIM + 0.076, 'rim'),
      wall(K.DOOR, -2.5, K.DOOR + 0.35, -1.75, 'panel'), post(E - 0.3, n - 0.35, 0.3, 'beacon'),
    ] },
  plan: { area: [ft(-4), ft(-12), ft(F), ft(14)], pre: [[ft(X), ft(s)], [ft(X), ft(9)]], goal: parked(270, 0.1, 0, 1.6, 0.35, 0.09), meet: [ft(0.1), 0, 270] } }; };

/**
 * 5-7 深夜休息站車聚（公尺；原點 = 走道中線、目標車格旁）。走道往北單行；兩側 60 度斜車格，倒車停、車頭朝外。
 * 走道 4.50、車格深 5.60、沿走道 2.90（舊日本道路公團休息站設計要領：小型車 60° 後退駐車）。
 */
export const PA = { AISLE: 2.25, DEEP: 5.6, PITCH: 2.9, ANGLE: 60, X: 5.04 };
const WEST = ['show_softtop', 'show_boxersedan', 'show_hothatch', 'show_gtcoupe', null, 'show_turbosedan', 'show_liftback', 'show_softtop', 'show_gtcoupe', 'show_keiroadster'];
const EAST = ['show_liftback', 'show_gtcoupe', 'show_turbosedan', 'show_softtop', 'show_boxersedan', 'show_liftback', 'show_hothatch', 'show_turbosedan', 'show_softtop', 'show_boxersedan'];
export const pa = (g = {}) => { const { s = 21, a = PA.AISLE } = g, K = PA, X = K.X - PA.AISLE + a, back = a + K.DEEP; const row = (list, side, deg) => list.flatMap((m, i) => (m ? [car(m, side * X, (4 - i) * K.PITCH * -1 * -1, deg)] : [])); return {
  level: { ...base, id: 'pa', name_key: 'level.w5_l01.name', environment: 'open_lot', weather: 'night', vehicle: 'rotary', paint: 'yellow', time_limit: 140, target_time: 45, max_moves: 3, parking: 'bay', head_in_heading: 240,
    bounds: { min: [ft(-back - 1), ft(-26)], max: [ft(back + 1), ft(28)] }, start: { pos: at(0, s), heading: 0 }, target: { pos: at(-X, 0), heading: 60, size: [ft(2.5), ft(5)] },
    obstacles: [ ...row(WEST, -1, 60), ...row(EAST, 1, 300) ] },
  plan: { area: [ft(-back), ft(-14), ft(back), ft(16)], pre: [[0, ft(s)], [0, ft(9)]], goal: parked(60, -X, 0, 5, 0.35, 0.22), meet: [ft(-X), 0, 60] } }; };

export const MAKE = { onsen, tower, pa };
export const SITES = Object.fromEntries(Object.entries(MAKE).map(([k, f]) => [k, f()]));
