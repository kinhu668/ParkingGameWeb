// 第五批（第 4 世界）七個基地：會擋車的東西（跟遊戲的關卡 JSON 同一個格式）＋參考路線。單位英尺，北（紙面上方）是 −Z。
// 每個基地是一個函式：g = 幾何參數（掃描時改），回傳 { level, plan, route, params }。plan = 給「最少幾把」搜尋用的範圍與目標。
export const DIM = { midsize: [15, 6], crossover: [15, 6], hatchback: [13.8, 5.8], suv: [17, 6.8], minivan: [16.5, 6.5], pickup: [18, 6.9], sedan: [15, 6], widebody: [15, 6], fastback: [15, 5.9], rally: [14.5, 5.9], roadster: [13, 5.7] };
const box = (type, x0, z0, x1, z1, kind) => ({ type, pos: [+((x0 + x1) / 2).toFixed(3), 0, +((z0 + z1) / 2).toFixed(3)], heading: 0, size: [+Math.abs(x1 - x0).toFixed(3), +Math.abs(z1 - z0).toFixed(3)], kind });
/** 路緣圍起來的地方（人行道、島、花圃）；牆；棧板。 */
export const isl = (x0, z0, x1, z1, kind = 'curb') => box('lamp_island', x0, z0, x1, z1, kind);
export const wall = (x0, z0, x1, z1, kind = 'wall') => box('wall', x0, z0, x1, z1, kind);
export const car = (model, x, z, heading, kind) => ({ type: 'parked_car', model, pos: [x, 0, z], heading: (heading + 360) % 360, ...(kind ? { kind } : {}) });
export const at = (type, x, z, heading = 0, size, kind) => ({ type, pos: [x, 0, z], heading: (heading + 360) % 360, ...(size ? { size } : {}), ...(kind ? { kind } : {}) });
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
const base = { world: 4, max_collisions: 5 }, out = { ...base, goal: 'exit' };
/** 圓弧路緣（圓心 cx, cz、半徑 r、角度 a0 → a1，0 = 東、90 = 南）：一段一段 1.2 ft 厚的路緣，擺在弧的外側（side 1）或內側（−1）。 */
export const bend = (cx, cz, r, a0, a1, side = 1, n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * rad * r) / 4))) => Array.from({ length: n }, (_, i) => { const a = (a0 + ((a1 - a0) * (i + 0.5)) / n) * rad, half = (Math.abs(a1 - a0) * rad) / n / 2, q = side > 0 ? r + 0.6 : r * Math.cos(half) - 0.6, len = 2 * (r + 1.2) * Math.tan(half) + 0.1; return { type: 'lamp_island', pos: [+(cx + q * Math.cos(a)).toFixed(2), 0, +(cz + q * Math.sin(a)).toFixed(2)], heading: +(((a / rad) % 360 + 360) % 360).toFixed(2), size: [1.2, +len.toFixed(2)], kind: 'arc' }; });
/** 一排車：[車款, 格子的位置, 車頭朝外?, 歪幾度, 離格底多遠]。格底在 wallAt、開口朝 dir（1 = 往 +，−1 = 往 −）。 */
const row = (axis, wallAt, dir, list) => list.map(([m, u, back = 0, crook = 0, gap = 1.6]) => { const c = +(wallAt + dir * (gap + DIM[m][0] / 2)).toFixed(2), h = (axis === 'x' ? (dir > 0 ? 270 : 90) : dir > 0 ? 0 : 180) + (back ? 180 : 0) + crook; return axis === 'x' ? car(m, c, u, h) : car(m, u, c, h); });

/** 4-1 社區超市的小停車場：店在北、街在南；後面一台大休旅停在走道中間等車位。只有一個車道口，東邊是盡頭。 */
export const shop = (g = {}) => { const { gap = 10.8, sx = 0, right = 'midsize' } = g; return {
  level: { ...out, id: 'shop', name_key: 'level.w4_l01.name', environment: 'open_lot', weather: 'clear', vehicle: 'boxersedan', paint: 'white', time_limit: 130, target_time: 50, max_moves: 4,
    bounds: { min: [-72, -20], max: [68, 80] }, start: { pos: [0, 0, 8.9], heading: 0 }, target: { pos: [-55.4, 0, 54], heading: 180, size: [13, 20] },
    obstacles: [
      // 店門口的人行道；西北角的花圃；東西兩邊的花圃
      isl(-68, -14, 62, 0), isl(-68, 0, -31.5, 18), isl(-68, 18, -62, 74.5), ...bend(-50, 30, 12, 180, 270), isl(57.5, 0, 62, 60),
      // 車道口東邊的島；街邊的花圃與人行道（x −62…−36 是 26 ft 的車道口）
      isl(-36, 42, -31.5, 60), isl(-36, 60, 62, 74.5),
      ...row('z', 0, 1, [['midsize', -27, 1], ['suv', -18], ['crossover', -9, 0, 0.6], [right, 9, 0, -0.5], ['hatchback', 18, 1], ['midsize', 27], ['minivan', 53]]),
      ...row('z', 60, -1, [['hatchback', -27], ['crossover', -18, 1], ['pickup', -9, 0, 0, 1], ['midsize', 0, 0, 1], ['suv', 9], ['midsize', 18, 1], ['crossover', 27], ['hatchback', 45]]), at('cart_corral', 36, 51, 0),
      // 停在走道中間等車位的大休旅；要進來的車卡在車道口
      car('suv', sx, 18 + gap + 3.4, 90, 'stopped'), car('crossover', -42.4, 53, 0, 'waiting'),
    ] },
  plan: { area: [-60, 0, 40, 43], goal: facing(270, 15, (x) => x < -24), meet: [-38, 25, 268], exit: ([x, z]) => fillet([[x, z], [-55, z, 15], [-55, 66]]) } }; };

/** 4-2 園藝中心：單行道，西邊進、東邊出；剛卸下來的棧板佔掉走道的一大半，車頭朝外停在園藝公司的廂型車旁邊。 */
export const nursery = (g = {}) => { const { W = 15.25, van = 9, stick = 4.5 } = g; return {
  level: { ...out, id: 'nursery', name_key: 'level.w4_l02.name', environment: 'open_lot', weather: 'wet', vehicle: 'turbosedan', paint: 'red', time_limit: 130, target_time: 45, max_moves: 3,
    bounds: { min: [-66, -46], max: [72, 40] }, start: { pos: [0, 0, 9.4], heading: 0 }, target: { pos: [45, 0, -8], heading: 90, size: [13, 20] },
    obstacles: [
      // 走道北邊的路緣（後面是盆栽區、溫室）；南邊車格後面的花圃；東邊出口（開口 z −16…0，16 ft，只出不進）；西邊的大門（開口 z −20…−4）
      isl(-60, -42, 28, -24), isl(28, -42, 66.5, -16), isl(-60, 18, 66.5, 24), isl(22.5, 0, 66.5, 18), isl(-60, -24, -56, -20), isl(-60, -4, -56, 0), isl(-60, 0, -31.5, 18),
      // 剛卸下來的土和樹皮：兩排棧板
      ...[-24, -19.4, -14.8, -10.2, -5.6, -1, 3.6, 8.2, 12.8, 17.4, 22].flatMap((x, i) => [at('pallet_stack', x, -W - 1.7, 90, undefined, 'soil'), ...(i < 10 ? [at('pallet_stack', x, -W - 5.6, 90, undefined, 'soil')] : [])]),
      // 送貨的貨車停在大門口
      at('delivery_van', -46, -12, 90, undefined, 'truck'),
      ...row('z', 18, -1, [['pickup', -27, 0, 0, 1], ['midsize', -18, 1], ['crossover', -9, 1, 0.5], ['hatchback', 18]]), at('delivery_van', van, 10 - stick, 0, undefined, 'neighbour'),
    ] },
  plan: { area: [-34, -24, 40, 18], goal: facing(90, 15, (x) => x > 26), meet: [null, -7.4, 90], exit: ([x, z]) => [[x, z], [44, -8], [64, -8]] } }; };

/** 4-3 海邊的停車場：海在西、垂直車格面海，走道南邊是盡頭；兩台衝浪客的車併排停在後面，兩台中間的縫正對隔壁的空格。 */
export const beach = (g = {}) => { const { d = 6, e = 8.5, w = 10, road = 26 } = g; return {
  level: { ...out, id: 'beach', name_key: 'level.w4_l03.name', environment: 'open_lot', weather: 'clear', vehicle: 'softtop', paint: 'yellow', time_limit: 160, target_time: 60, max_moves: 4, max_collisions: 6,
    bounds: { min: [-36, -80], max: [44, 84] }, start: { pos: [-9.6, 0, 0], heading: 270 }, target: { pos: [19.8, 0, -56], heading: 0, size: [13, 20] },
    obstacles: [
      // 海邊步道；東邊的花圃（後面是海岸公路）；南邊盡頭；北邊車道口西側的花圃與人行道
      isl(-32, -74.5, -18, 72), isl(road, -74.5, road + 12, 72), isl(-18, 67.5, road, 72), isl(-18, -74.5, 0, -49.5),
      ...row('x', -18, 1, [['minivan', -45], ['midsize', -36, 1], ['pickup', -27, 0, 0, 1], ['crossover', -18, 0, -0.7], ['hatchback', 9, 0, 0.5], ['suv', 18], ['midsize', 27, 1], ['crossover', 36], ['hatchback', 54]]),
      at('surf_suv', d + 3.3, -(e - w / 2) + 9.5, 180, undefined, 'surf'), at('surf_suv', d + 3.3, -(e + w / 2) - 9.5, 180, undefined, 'surf'),
      // 剛進來的車卡在後面
      car('midsize', 6.7, -57, 180, 'waiting'),
    ] },
  plan: { area: [-18, -46, road, 34], goal: facing(0, 18, (x, z) => z < -34 && x > 12), meet: [road - 6.6, null, 0], exit: ([x, z]) => [[x, z], [road - 6.8, -50], [road - 6.8, -72]] } }; };

/** 4-4 量販店側面：店在西、車格在東；繞過併排的廂型車與停在消防通道的貨車，停進最後一格小車位。 */
export const side = (g = {}) => { const { truck = 4.5, box: bx = 9.5, tz = 0, suv = 8.25, post = -4.6 } = g; return {
  level: { ...base, angle_tolerance: 8, parking: 'bay', id: 'side', name_key: 'level.w4_l04.name', environment: 'warehouse_club', weather: 'clear', vehicle: 'gtcoupe', paint: 'purple', time_limit: 150, target_time: 60, max_moves: 4, head_in_heading: 90,
    bounds: { min: [-14, -50], max: [56, 114] }, start: { pos: [18, 0, 78], heading: 0 }, target: { pos: [32, 0, 0], heading: 90, size: [8, 16] },
    obstacles: [
      isl(-10, -46, 0, 110), isl(42, 4.2, 52, 110), isl(40.2, -46, 52, 4.2), wall(0, -45.5, 40.2, -44.5, 'gate'),
      // 變壓器的水泥座與防撞柱：最後一格因為它只剩 8 ft
      isl(26, -15, 40.2, -6), ...[24.8, 32.4, 39.6].map((x) => at('bollard', x, post, 0, undefined, 'bollard')), at('bollard', 24.8, -15.4, 0, undefined, 'bollard'),
      ...row('x', 42, -1, [['midsize', 17, 1], ['crossover', 26], ['hatchback', 35, 0, 1], ['pickup', 44, 0, 0, 1], ['midsize', 53], ['crossover', 62, 1], ['minivan', 71], ['midsize', 80], ['hatchback', 89], ['crossover', 98]]), car('suv', 32.3, suv, 90),
      // 停在消防通道卸貨的貨車與旁邊的棧板；併排等人的廂型車；後面排隊的兩台
      at('delivery_van', truck, tz, 180, undefined, 'truck'), at('pallet', bx, tz + 5, 0, undefined, 'load'), at('pallet', bx, tz - 4, 0, undefined, 'load'), car('minivan', 19.9, 38, 0, 'stopped'), car('suv', 17.6, 98, 0, 'waiting'), car('pickup', 6.6, 96, 180, 'waiting'),
    ] },
  plan: { area: [0, -34, 42, 32], pre: [[18, 78], [18, 73, 22], [9.4, 53, 22], [9.4, 36, 22], [14.5, 22, 16], [14.5, 17]], from: [14.5, 18, 0], goal: (x, z, th) => { const a = Math.abs(Math.atan2(Math.sin(th - Math.PI / 2), Math.cos(th - Math.PI / 2))); return Math.min(a, Math.PI - a) < 5 * rad && Math.abs(x - 32) < 0.4 && Math.abs(z) < 0.8; } } }; };

/** 4-5 餐廳街：前面是戶外座位、後面貼著一台車、左邊併排一台送貨的廂型車。路緣在 z = 0（南）。 */
export const dine = (g = {}) => { const { room = 18.6, back = 1.5, tail = 3.5, off = 1.6 } = g, L = 13.73, n = L / 2, stop = -n - back + room; return {
  level: { ...out, id: 'dine', name_key: 'level.w4_l05.name', environment: 'city_street', weather: 'dusk', vehicle: 'hothatch', paint: 'black', time_limit: 150, target_time: 55, max_moves: 4,
    bounds: { min: [-78, -52], max: [112, 14] }, start: { pos: [0, 0, -3.7], heading: 90 }, target: { pos: [70, 0, -13.6], heading: 90, size: [11.6, 20] },
    obstacles: [
      isl(-82, 0, 116, 12), isl(-82, -50, 116, -38),
      // 前面：兩格車位改成戶外座位（擋車塊、4 ft 空地、32 ft 的平台、4 ft、擋車塊）；後面：貼得很近的車
      wall(stop, -4.1, stop + 0.5, -1.1, 'wheelstop'), wall(stop + 4, -6, stop + 36, 0, 'parklet'), wall(stop + 39.5, -4.1, stop + 40, -1.1, 'wheelstop'),
      car('midsize', -n - back - 7.5, -3.8, 90), car('crossover', stop - 49.6, -3.9, 90), car('suv', stop - 70.4, -4.2, 90), car('hatchback', stop + 49.4, -3.8, 90), car('midsize', stop + 70.4, -3.8, 90), car('crossover', stop + 90, -3.9, 90),
      at('delivery_van', n + tail + 10, -8 - off - 3.5, 90, undefined, 'truck'),
      ...[['midsize', -66], ['pickup', -44], ['crossover', -22], ['midsize', 0], ['suv', 21], ['hatchback', 43], ['midsize', 64], ['crossover', 86]].map(([m, x]) => car(m, x, -34.1, 270)),
      car('midsize', 71, -24.6, 270, 'waiting'), car('crossover', -47, -13.4, 90, 'waiting'), car('minivan', -57, -24.4, 270, 'waiting'),
    ] },
  plan: { area: [-34, -30.6, 52, 0], goal: facing(90, 18, (x) => x > n + tail + 21), meet: [null, -15, 90], exit: ([x, z]) => [[x, z], [x + 16, -13.6], [84, -13.6]] } }; };

/** 4-6 機場的長期停車場：小車位兩邊各一台大車，右邊那台還停歪；對面一台長廂型車凸出來。圍籬在北，出口在西。 */
export const airport = (g = {}) => { const { crook = 5, px = 7.95, sx = -7.7, van = 1.5, vo = 4.5 } = g; return {
  level: { ...out, id: 'airport', name_key: 'level.w4_l06.name', environment: 'open_lot', weather: 'night', vehicle: 'turbosedan', paint: 'blue', time_limit: 150, target_time: 55, max_moves: 4, max_collisions: 6,
    bounds: { min: [-100, -24], max: [78, 76] }, start: { pos: [0, 0, 8.6], heading: 0 }, target: { pos: [-70, 0, 21.8], heading: 270, size: [13, 20] },
    obstacles: [
      // 圍籬腳下的路緣、南邊的島；出口（z 15…28.6）與入口（z 32.4…44）中間的票亭島
      isl(-96, -10, 74, 0), isl(-96, 56, 74, 66), isl(-96, 0, -36, 15), isl(-96, 44, -36, 56), isl(-92, 28.6, -54, 32.4), isl(70, 0, 74, 56),
      car('suv', sx, 9.6, 0), car('pickup', px, 10, crook), ...row('z', 0, 1, [['midsize', -16.2, 1], ['crossover', -24], ['hatchback', -32], ['midsize', 16.6], ['hatchback', 24, 1], ['crossover', 32], ['midsize', 40], ['midsize', 48, 1], ['hatchback', 56], ['crossover', 64]]),
      ...row('z', 56, -1, [['hatchback', -32], ['midsize', -24], ['crossover', -16, 1], ['pickup', -7.6, 0, 0, 0.6], ['midsize', 10], ['hatchback', 18], ['suv', 26], ['midsize', 34, 1], ['crossover', 42], ['midsize', 50], ['hatchback', 58], ['midsize', 65]]),
      at('delivery_van', van, 40 - vo + 10, 180, undefined, 'neighbour'),
      // 剛進來找車位的車（往東）與等你出來的接駁車（往西）；下一台要進來的車在票亭
      at('food_truck', 47, 22, 270, [8, 25], 'shuttle'), car('midsize', 52, 34, 90, 'waiting'), car('midsize', -70, 38, 90, 'waiting'),
    ] },
  plan: { area: [-44, 0, 34, 40], goal: facing(270, 15, (x) => x < -24), meet: [null, 22, 270], exit: ([x, z]) => [[x, z], [-48, 21.8], [-84, 21.8]] } }; };

/** 4-7 得來速：兩條點餐車道往北，合流往左繞到店後面；合流的地方有一台車拋錨，後面也有車，只能繞過點餐島從左邊那條出去。 */
export const thru = (g = {}) => { const { lane = 11, isle = 4, P = 14.5, bx = -5, turn = 335 } = g, h = isle / 2, e = h + lane; return {
  level: { ...out, id: 'thru', name_key: 'level.w4_l07.name', environment: 'open_lot', weather: 'rain', vehicle: 'liftback', paint: 'panda', time_limit: 170, target_time: 70, max_moves: 5, max_collisions: 6,
    bounds: { min: [-64, -50], max: [32, 84] }, start: { pos: [h + lane / 2, 0, 15], heading: 0 }, target: { pos: [-h - lane / 2, 0, 50], heading: 180, size: [lane, 20] },
    obstacles: [
      isl(-h, 0, h, 62, 'order'), isl(e, -8, e + 12, 66),
      // 合流外側的弧（半徑 = 兩條車道＋島）、內側的弧（12 ft）；合流以後 14 ft 寬，往西繞到取餐窗
      ...bend(-e, -8, 2 * e, 0, -90), ...bend(-e - 12, -8, 12, 0, -90, -1), isl(-60, -46, -e, -8 - 2 * e), isl(-60, -8, -e, 66), isl(-60, -20, -e - 12, -8),
      car('minivan', bx, -P - 6.6, turn, 'broken'), car('crossover', -33, -27, 270, 'waiting'),
      car('suv', h + lane / 2, 36, 0, 'waiting'), car('midsize', h + lane / 2, 57, 0, 'waiting'),
    ] },
  plan: { area: [-e, -34, e, 44], goal: facing(180, 20, (x, z) => z > 14 && x < 0), meet: [-h - lane / 2, null, 180], exit: ([x, z]) => [[x, z], [-h - lane / 2, Math.max(z + 8, 34)], [-h - lane / 2, 64]] } }; };

export const MAKE = { shop, nursery, beach, side, dine, airport, thru };
/** 定案的走法（solve.mjs＋fine.mjs 找到的）；基地搬到最後的方位：鏡射（單行道才可以，靠右行駛才不會變成靠左）或左轉 90 度。 */
const ROUTES = (await import('./routes.mjs')).default;
const r2 = (v) => +v.toFixed(3) + 0;
const TURN = {
  nursery: { at: ([x, z]) => [-x, z], deg: (h) => (360 - h) % 360, steer: -1 },
  beach: { at: ([x, z]) => [z, -x], deg: (h) => (h + 270) % 360, steer: 1, swap: true },
  /** 街的中線搬到 z = 0。 */
  dine: { at: ([x, z]) => [x, z + 19], deg: (h) => h, steer: 1 },
};
/** 兩頭、四面都一樣的東西：方塊、棧板。 */
const SAME = new Set(['lamp_island', 'wall', 'pallet', 'pallet_stack', 'cart_corral']);
const placed = (level, segments, turn) => {
  if (!turn) return { level, segments };
  const pos = ([x, y, z]) => { const [a, b] = turn.at([x, z]); return [r2(a), y, r2(b)]; }, a = turn.at(level.bounds.min), b = turn.at(level.bounds.max);
  return {
    level: {
      ...level,
      bounds: { min: [Math.min(a[0], b[0]), Math.min(a[1], b[1])], max: [Math.max(a[0], b[0]), Math.max(a[1], b[1])] },
      start: { pos: pos(level.start.pos), heading: turn.deg(level.start.heading) },
      target: { ...level.target, pos: pos(level.target.pos), heading: turn.deg(level.target.heading) },
      obstacles: level.obstacles.map((o) => (SAME.has(o.type) && o.heading % 90 === 0 ? { ...o, pos: pos(o.pos), ...(turn.swap ? (o.size ? { size: [o.size[1], o.size[0]] } : { heading: 90 - o.heading }) : {}) } : { ...o, pos: pos(o.pos), heading: turn.deg(o.heading) })),
    },
    segments: segments.map((q) => (q.type === 'arc' ? { ...q, steer: r2(q.steer * turn.steer) } : { ...q, points: q.points.map((p) => turn.at(p).map(r2)) })),
  };
};
export const SITES = Object.fromEntries(Object.entries(MAKE).map(([k, f]) => { const s = f(), { level, segments } = placed(s.level, ROUTES[k], TURN[k]); return [k, { ...s, level, route: () => ({ level: k, segments }), params: {} }]; }));
