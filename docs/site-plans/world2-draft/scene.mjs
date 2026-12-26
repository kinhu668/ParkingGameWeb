// 草稿（docs/web-rollout-plan.md §9）：五條街蓋進 src 之後，這個資料夾就刪掉。
// 五條街的樣子：路面、路緣、人行道、房子、樹、標線；平面圖就是照這份畫的。單位英尺；y 是離「那裡的地面」多高。
import { MAIN, P45, stall45, eastEnd, BAY, SITES } from './levels.mjs';
const S = Math.SQRT1_2;
const make = () => ({ areas: [], curb: [], paint: [], bld: [], tree: [], thing: [], label: [] });
const R = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
class Scene {
  constructor() { Object.assign(this, make()); }
  area(kind, poly, o = {}) { this.areas.push({ kind, poly, ...o }); return this; }
  line(kind, pts, w, o = {}) { this.paint.push({ kind, pts, w, ...o }); return this; }
  curbs(paint, ...lines) { for (const pts of lines) this.curb.push({ paint, pts }); return this; }
  b(rect, h, o = {}) { this.bld.push({ rect, h, ...o }); return this; }
  trees(...list) { for (const [x, z, r, h = r * 2.6] of list) this.tree.push({ x, z, r, h }); return this; }
  put(type, ...list) { for (const [x, z, o] of list) this.thing.push({ type, x, z, ...(o ?? {}) }); return this; }
  /**
   * 一條東西向的街的一側：路緣在 z = c，人行道往外 w（dir −1 = 北側）。spec：由西往東 [從, 到, 漆]；漆 = 'drive' 是降下來的開口（wing = 兩側斜坡多長）。
   * corner：路口橫街的路緣在 x = corner，轉角半徑 r（路口轉角禁停，漆紅）。
   */
  side(c, dir, w, spec, { corner, r = 15, wing = 1.5, ramp = [99.5, 105] } = {}) {
    const e = corner ? Math.sign(corner) : 0, end = corner ? corner - e * r : 125, far = c + dir * 70, x0 = e < 0 ? end : -125, x1 = e < 0 ? 125 : end;
    this.area('walk', corner ? [[-e * 125, c], [corner, c, r], [corner, far], [corner - e * w, far], [corner - e * w, c + dir * w], [-e * 125, c + dir * w]] : R(-125, c, 125, c + dir * w));
    let at = x0; const plain = (to) => { if (to > at + 0.01) this.curbs('plain', [[at, c], [to, c]]); };
    for (const [a, b, paint] of [...spec].sort((p, q) => p[0] - q[0])) {
      plain(a);
      if (paint === 'drive') { this.area('apron', R(a, c, b, c + dir * w)); for (const [q, k] of [[a, -1], [b, 1]]) this.area('dip', [[q, c], [q + k * wing, c], [q, c + dir * Math.min(w, 4)]]); this.curbs('low', [[a, c], [b, c]]); }
      else this.curbs(paint, [[a, c], [b, c]]);
      at = b;
    }
    plain(x1);
    if (corner) { this.curbs('red', [[end, c], [corner, c, r], [corner, c + dir * (r + 5)]]).curbs('plain', [[corner, c + dir * (r + 5)], [corner, far]]); this.landing(ramp.map((x) => x * e), (x) => c + dir * (r - Math.sqrt(Math.max(0, r * r - Math.max(0, (x - end) * e) ** 2))), dir); }
    return this;
  }
  /** 行人穿越道兩端：降到路面的斜坡，最下面 3 ft 是黃色的導盲磚。at(x) 是路緣在那裡的 z。 */
  landing([a, b], at, dir) { const xs = Array.from({ length: 7 }, (_, i) => a + ((b - a) * i) / 6), low = xs.map((x) => [x, at(x)]); this.area('ramp', [...low, [b, at(b) + dir * 6.5], [a, at(a) + dir * 6.5]]); this.area('tiles', [...low, ...xs.map((x) => [x, at(x) + dir * 3]).reverse()]); return this; }
  /** 橫跨整條街的行人穿越道：白條順著車的方向。 */
  crosswalk(xa, xb, z0, z1, skip) { for (let z = z0 + 1.6; z < z1 - 1; z += 4) if (!skip || z + 1 < skip[0] || z - 1 > skip[1]) this.line('white', [[xa, z + 0.4], [xb, z + 0.4]], 2); return this; }
  /** 路邊停車格的 T 形標線。 */
  tees(c, dir, xs) { for (const x of xs) this.line('white', [[x, c + dir * 8], [x, c + dir * 4.6]], 0.33).line('white', [[x - 1.2, c + dir * 8], [x + 1.2, c + dir * 8]], 0.33); return this; }
  yellow(x0, x1) { for (const z of [-0.36, 0.36]) this.line('yellow', [[x0, z], [x1, z]], 0.33); return this; }
  text(x, z, t, o = {}) { this.label.push({ x, z, t, ...o }); return this; }
}
const turn = (pts) => pts.map(([x, z, ...r]) => [-x, -z, ...r]);

// ============================ 2-1 ============================
const main = new Scene();
{
  const s = main, W = MAIN.west, E = eastEnd, D = 27 * S, L = 13;
  s.area('asphalt', R(-125, -32, 125, 32));
  for (const f of [(p) => p, turn]) {
    // 北側：路緣從外推的路口斜進來，經過車格，再斜出去
    s.area('walk', f([[-120, -100], [-120, -L, 12], [W + D - 0.6, -L, 3], [W, -32], [E, -32], [E + D + 1, -L, 3], [120, -L, 12], [120, -100], [108, -100], [108, -44], [-108, -44], [-108, -100]]));
    s.curbs('red', f([[-120, -30], [-120, -L, 12], [W + D - 0.6, -L, 3], [W, -32]]), f([[E, -32], [E + D + 1, -L, 3], [120, -L, 12], [120, -30]])).curbs('plain', f([[-120, -30], [-120, -100]]), f([[120, -30], [120, -100]]));
    s.put('inlet', ...f([[W + 2.4, -31.2], [E - 2.4, -31.2]]));
    for (const e of [-1, 1]) { const g = f === turn ? 1 : -1, q = f === turn ? -e : e; s.landing([108.5 * q, 113.5 * q], (x) => g * (L + 12 - Math.sqrt(Math.max(0, 144 - Math.max(0, Math.abs(x) - 108) ** 2))), g); }
    // 種東西的地方（路口的行人穿越道兩側留空）
    s.area('bed', f([[-99, -29.5], [W - 3.5, -29.5], [W + 9, -16.5, 2], [-99, -16.5]])).area('bed', f([[E + 5, -29.5], [99, -29.5], [99, -16.5], [E + 17.5, -16.5, 2]]));
    s.trees(...f([[-88, -23], [92, -23]]).map(([x, z]) => [x, z, 7]), ...f([[-52, -36], [2, -36], [38, -36]]).map(([x, z]) => [x, z, 6.4]));
    s.put('well', ...f([[-52, -36], [2, -36], [38, -36]])).put('lamp', ...f([[-76, -34.6], [20, -34.6]]));
    for (const z of [-9, -5, 5, 9]) s.line('white', f([[-116, z], [-106, z]]), 2);
  }
  // 車格的線：從路緣斜到車道邊，27 ft
  const lineAt = (x) => [[x, -32], [x + D, -32 + D]];
  for (let k = 0; k <= 4; k += 1) s.line(k >= 3 ? 'blue' : 'white', lineAt(W + P45 * k), 0.33);
  for (let k = 0; k <= 6; k += 1) s.line(k === 0 ? 'blue' : 'white', lineAt(MAIN.rest + P45 * k), 0.33);
  for (let k = 0; k <= 10; k += 1) s.line('white', turn(lineAt(E - P45 * k)), 0.33);
  s.area('blue', [lineAt(MAIN.ada)[0], lineAt(MAIN.aisle)[0], lineAt(MAIN.aisle)[1], lineAt(MAIN.ada)[1]]);
  s.area('aisle', [lineAt(MAIN.aisle)[0], lineAt(MAIN.rest)[0], lineAt(MAIN.rest)[1], lineAt(MAIN.aisle)[1]]);
  s.curbs('green', [[W, -32], [MAIN.ada, -32]]).curbs('blue', [[MAIN.ada, -32], [MAIN.aisle + 2.6, -32]]).curbs('plain', [[MAIN.rest - 2.6, -32], [E, -32]], turn([[W, -32], [E, -32]]));
  s.landing([MAIN.aisle + 2.6, MAIN.rest - 2.6], () => -32, -1);
  for (const [x0, x1] of [[-119, -72], [70, 119]]) { const o = [[x0, -3, 2.9], [x1, -3, 2.9], [x1, 3, 2.9], [x0, 3, 2.9]]; s.area('island', o).curbs('red', [[(x0 + x1) / 2, -3], ...[o[1], o[2], o[3], o[0]], [(x0 + x1) / 2, -3]]); }
  s.area('cut', R(-116, -3.2, -106, 3.2)).area('cut', R(106, -3.2, 116, 3.2)); for (const x of [-116, 106]) for (const z of [-3.2, 1.2]) s.area('tiles', R(x, z, x + 10, z + 2));
  s.yellow(-71, 69).line('white', [[-102, -12.4], [-102, -3.6]], 1.5).line('white', [[102, 3.6], [102, 12.4]], 1.5);
  s.put('hydrant', [-91, -15]).put('stopSign', [-102, -15.4, { deg: 90 }], [102, 15.4, { deg: 270 }]).put('mailbox', [-84, -34.6], [-80.6, -34.6]).put('bench', [-60, -42.2], [-20, -42.2]).put('flag', [-36, -41.6]);
  s.put('meter', ...Array.from({ length: 6 }, (_, k) => [MAIN.rest + P45 * (k + 0.5), -33.4]), ...Array.from({ length: 10 }, (_, k) => [-(E - P45 * (k + 0.5)), 33.4]));
  s.b(R(-108, -90, -80, -44), 17, { t: '咖啡店', c: 'brick' }).b(R(-80, -100, 0, -44), 24, { t: '郵　局', c: 'stone', big: 1 }).b(R(0, -90, 28, -44), 18, { t: '五金行', c: 'plaster' }).b(R(28, -90, 52, -44), 26, { t: '理髮店', c: 'brick' }).b(R(52, -90, 82, -44), 16, { t: '冰淇淋', c: 'cream' }).b(R(82, -90, 108, -44), 28, { t: '銀行', c: 'stone' });
  s.b(R(-108, 44, -72, 90), 20, { t: '書店', c: 'cream' }).b(R(-72, 44, -38, 90), 15, { t: '餐館', c: 'brick' }).b(R(-38, 44, -4, 90), 16, { t: '花店', c: 'plaster' }).b(R(-4, 44, 34, 90), 18, { t: '麵包店', c: 'cream' }).b(R(34, 44, 72, 90), 15, { t: '唱片行', c: 'stone' }).b(R(72, 44, 108, 90), 20, { t: '藥局', c: 'brick' });
  s.area('door', R(-42, -45.2, -30, -43.4));
}

// ============================ 2-2 ============================
const night = new Scene();
{
  const s = night;
  s.area('asphalt', R(-125, -19, 125, 19));
  s.side(-19, -1, 12, [], { corner: 109 }).side(19, 1, 12, [[-71, -66, 'red'], [-66, -42, 'drive'], [-42, -9, 'red'], [77, 94, 'red']], { wing: 3, corner: 109 });
  s.crosswalk(97, 107, -19, 19).yellow(-125, 95).line('white', [[93, 0.8], [93, 11]], 1.5);
  s.tees(19, -1, [-112, -90, -9, 13, 35, 57]).tees(-19, 1, [-108, -86, -64, -42, -20, 2, 24, 46, 68, 90]);
  s.put('hydrant', [-24, 21]).put('meter', ...[-10, 12, 34, 56].map((x) => [x + 1.6, 20.2]), ...[-86, -64, -42, -20, 2, 24, 46, 68].map((x) => [x + 1.6, -20.2]));
  s.put('lamp', [-31, 20.8], [57, 20.8], [-75, -20.8], [2, -20.8], [79, -20.8]).put('signal', [95.6, 21.4, { deg: 270 }], [108, -24, { deg: 90 }]).put('inlet', [92, 18.2], [92, -18.2]);
  s.trees([46, 22.4, 4.8], [68, 22.4, 4.8], [-97, 22.4, 4.6], [-97, -22.4, 4.8], [-53, -22.4, 4.6], [-9, -22.4, 4.8], [35, -22.4, 4.8]).put('well', [46, 22.4], [68, 22.4], [-97, 22.4], [-97, -22.4], [-53, -22.4], [-9, -22.4], [35, -22.4]);
  s.b(R(-125, 31, -84, 80), 24, { t: '二手書店', c: 'brick' }).b(R(-84, 31, -66, 80), 46, { c: 'garage' }).b(R(-42, 31, -30, 80), 46, { c: 'garage' }).b(R(-66, 31, -42, 80), 34, { c: 'garage', y: 12, t: '停車場（客滿）' }).b(R(-30, 31, -4, 80), 20, { t: '自助洗衣', c: 'cream' }).b(R(-4, 31, 26, 80), 18, { t: '拉麵店', c: 'wood' }).b(R(26, 31, 58, 80), 26, { t: '唱片行', c: 'brick' }).b(R(58, 31, 97, 80), 22, { t: '轉角的酒吧', c: 'plaster' });
  s.b(R(-125, -80, -72, -31), 30, { t: '公寓', c: 'stone' }).b(R(-72, -80, -34, -31), 24, { t: '小戲院', c: 'plaster' }).b(R(-34, -80, 2, -31), 20, { t: '撞球間', c: 'brick' }).b(R(2, -80, 36, -31), 28, { t: '樂器行', c: 'cream' }).b(R(36, -80, 66, -31), 18, { t: '宵夜', c: 'wood' }).b(R(66, -80, 97, -31), 26, { t: '旅館', c: 'brick' });
}

/** 住宅：[西, 東, 屋頂高, 顏色, 車庫開口的西端（沒有 = null）]。dir −1 = 北側；face = 正面的 z。 */
const homes = (s, dir, face, list, back = 46) => { for (const [a, b, h, c, g, o] of list) { s.b(R(a + 0.4, Math.min(face, face + dir * back), b - 0.4, Math.max(face, face + dir * back)), h, { c, home: 1, ...(o ?? {}) }); if (g !== null && g !== undefined) s.area('door', R(g + 1.2, face - 0.5, g + 8.8, face + 0.7)); } };

// ============================ 2-3 ============================
const bay = new Scene();
{
  const s = bay;
  s.area('asphalt', R(-125, -19, 125, 19));
  const drive = (g) => [[g - 2, g, 'red'], [g, g + 10, 'drive'], [g + 10, g + 12, 'red']];
  s.side(-19, -1, 15, [...drive(-111), ...drive(-36), ...drive(29), ...drive(81)], { corner: 109 }).side(19, 1, 15, [...drive(-25), ...drive(42), [73, 94, 'red']], { corner: 109 }).put('inlet', [91, 18.2], [95.5, -17.8]);
  s.crosswalk(97, 107, -19, 19).yellow(-125, 95).line('white', [[93, 0.8], [93, 11]], 1.5);
  // 挖開的溝和鋼板
  s.area('trench', R(-39.4, 12.8, -32.6, 16.4)).area('steel', R(-39.8, 9.2, -34.2, 12.2));
  s.put('hydrant', [88, 21]).put('stopSign', [94.5, 21.2, { deg: 270 }]).put('lamp', [-73, 20.8], [58, 20.8], [-14, -20.8], [102, -20.8]).put('pole', [-88, -21.4], [2, -21.4], [90, -21.4]);
  s.trees([-103, 23, 6], [-58, 23, 5.8], [69, 23, 6.2], [-76, -23, 6.2], [-48, -23, 5.6], [16, -23, 6.4], [62, -23, 6]).put('well', [-103, 23], [-58, 23], [69, 23], [-76, -23], [-48, -23], [16, -23], [62, -23]);
  homes(s, -1, -34, [[-126, -99, 30, 'pink', -111], [-99, -74, 33, 'blue'], [-74, -49, 31, 'yellow'], [-49, -24, 34, 'mint', -36], [-24, 1, 30, 'violet'], [1, 41, 33, 'peach', 29], [41, 66, 31, 'sky'], [66, 94, 34, 'cream', 81]]);
  homes(s, 1, 34, [[-126, -89, 31, 'cream'], [-89, -64, 33, 'mint'], [-64, -39, 30, 'peach'], [-39, -14, 33, 'sky', -25], [-14, 9, 31, 'pink'], [29, 54, 32, 'yellow', 42], [54, 78, 30, 'violet'], [78, 94, 31, 'blue']]);
  s.area('garden', R(9, 34, 29, 80)).area('stairs', R(16.5, 34, 22.5, 80)).trees([12.6, 43, 4], [26, 51, 4.4]);
}

// ============================ 2-4 ============================
const dusk = new Scene();
{
  const s = dusk;
  s.area('asphalt', R(-125, -31, 125, 21));
  const drive = (g) => [[g - 2, g, 'red'], [g, g + 10, 'drive'], [g + 10, g + 1 + 10, 'red']];
  s.area('walk', [[-111, -100], [-111, -13, 15], [-73.4, -13, 3], [-73.4, -31], [125, -31], [125, -46], [-96, -46], [-96, -100]]).side(21, 1, 15, [[-96, -89, 'red'], ...drive(-58), ...drive(26)], { corner: -111, ramp: [101.5, 107] });
  { let x = -73.4; for (const g of [-35, 31]) { s.curbs('plain', [[x, -31], [g - 1, -31]]).curbs('red', [[g - 1, -31], [g, -31]], [[g + 10, -31], [g + 11, -31]]).curbs('low', [[g, -31], [g + 10, -31]]).area('apron', R(g, -46, g + 10, -31)); for (const [q, k] of [[g, -1], [g + 10, 1]]) s.area('dip', [[q, -31], [q + k * 1.5, -31], [q, -35]]); x = g + 11; } s.curbs('plain', [[x, -31], [125, -31]]); }
  s.curbs('red', [[-111, -36], [-111, -13, 15], [-73.4, -13, 3], [-73.4, -31]]).curbs('plain', [[-111, -36], [-111, -100]]).area('bed', [[-94, -28.5], [-76.5, -28.5], [-76.5, -15.5, 2], [-94, -15.5]]).landing([-107, -101.5], (x) => -13 - (15 - Math.sqrt(225 - Math.max(0, -96 - x) ** 2)), -1).put('inlet', [-92, 20.2], [-70.6, -30.2]);
  s.crosswalk(-109, -99, -13, 21).yellow(-97, 125).line('white', [[-95, -12.6], [-95, -0.8]], 1.5);
  for (const x of [...[0, 1, 2, 3, 4].map((k) => -72 + 9 * k), ...[0, 1, 2, 3, 4, 5, 6].map((k) => -24 + 9 * k), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => 42 + 9 * k)]) s.line('white', [[x, -31], [x, -13]], 0.33);
  s.put('hydrant', [-88, -15]).put('stopSign', [-97, -15.4, { deg: 90 }]).put('lamp', [-40, -32.8], [36, -32.8], [-14, 22.8], [80, 22.8]).put('pole', [-66, 23.4], [44, 23.4]);
  s.trees([-85, -22, 6.4], [-50, -35, 5.4], [22, -35, 5.4], [70, -35, 5.6], [106, -35, 5.4], [-30, 25, 5.4], [8, 25, 5.4], [64, 25, 5.4]).put('well', [-50, -35], [22, -35], [70, -35], [106, -35], [-30, 25], [8, 25], [64, 25]);
  homes(s, -1, -46, [[-96, -62, 24, 'plaster', null, { t: '轉角咖啡店' }], [-62, -12, 42, 'stucco', -35, { t: '公寓' }], [-12, 26, 38, 'cream', null, { t: '公寓' }], [26, 78, 44, 'peach', 31, { t: '公寓' }], [78, 126, 40, 'stucco', null, { t: '公寓' }]]);
  homes(s, 1, 36, [[-96, -62, 30, 'cream'], [-62, -34, 33, 'mint', -58], [-34, -6, 31, 'stucco'], [-6, 22, 34, 'pink'], [22, 50, 32, 'sky', 26], [50, 78, 34, 'yellow'], [78, 126, 31, 'plaster']]);
}

// ============================ 2-5 ============================
const rain = new Scene();
{
  const s = rain;
  s.area('asphalt', R(-125, -19, 125, 19));
  const drive = (g) => [[g - 2, g, 'red'], [g, g + 10, 'drive'], [g + 10, g + 12, 'red']];
  s.side(-19, -1, 8, [...drive(-24), ...drive(29)], { corner: 109 }).side(19, 1, 8, [[73, 94, 'red']], { corner: 109 });
  s.crosswalk(97, 107, -19, 19).yellow(-125, 95).line('white', [[93, 0.8], [93, 11]], 1.5);
  s.line('water', [[-125, 17.9], [93, 17.9]], 2.2).line('water', [[-125, -17.9], [93, -17.9]], 2.2);
  s.put('hydrant', [88, 21]).put('stopSign', [94.5, 21.2, { deg: 270 }]).put('lamp', [-70, 20.8], [46, 20.8], [-12, -20.8], [90, -20.8]).put('pole', [-96, -21.4], [-30, -21.4], [44, -21.4]).put('inlet', [-93, 18.2], [-93, -18.2]);
  // 南側的公園：擋土牆、樓梯、大樹
  s.area('park', R(-125, 28.5, 101, 80)).b(R(-125, 27, 38, 28.5), 5, { c: 'wall' }).b(R(50, 27, 101, 28.5), 5, { c: 'wall' }).area('stairs', R(38, 27, 50, 75));
  s.trees([-86, 38, 11, 34], [-47, 33, 12, 38], [-16, 40, 11, 32], [22, 36, 12, 36], [66, 38, 11, 34], [-66, 54, 11, 34], [2, 56, 11, 34], [84, 52, 10, 30]);
  // 北側：擋土牆上的木屋，樓梯上去；車庫挖在牆裡
  homes(s, -1, -33, [[-126, -92, 34, 'cedar'], [-92, -58, 32, 'sage'], [-58, -24, 35, 'slate'], [-24, 10, 33, 'cedar'], [10, 44, 35, 'cream'], [44, 76, 32, 'sage'], [76, 101, 34, 'slate']], 40);
  for (const [a, b] of [[-125, -84], [-78, -50], [-44, -24], [-14, -4], [2, 29], [39, 52], [58, 101]]) s.b(R(a, -28.5, b, -27), 6, { c: 'wall' });
  s.area('garden', R(-125, -33, 101, -28.5));
  for (const x of [-84, -50, -4, 52]) s.area('stairs', R(x, -33, x + 6, -27));
  for (const g of [-24, 29]) s.b(R(g, -33.5, g + 10, -27.4), 9, { c: 'garageBox' }).area('door', R(g + 1.2, -27.8, g + 8.8, -26.9));
}


night.put('car', [-121, 15.1, { m: 'midsize', deg: 90 }], [-119, -15.1, { m: 'hatchback', deg: 270 }]);
bay.put('car', [-120, -15.1, { m: 'suv', deg: 270 }]);
dusk.put('car', ...[[13, 'crossover'], [14, 'hatchback']].map(([k, m]) => [BAY(k), -31 + 1.3 + (m === 'hatchback' ? 6.9 : 7.5), { m, deg: 0 }]), [118, 17.1, { m: 'midsize', deg: 90 }]);
rain.put('car', [-120.5, 15.1, { m: 'midsize', deg: 90 }], [-106, -15.1, { m: 'hatchback', deg: 270 }]);
export const SCENES = Object.fromEntries(Object.entries({ main, night, bay, dusk, rain }).map(([k, s]) => [k, { ...s }]));
export const GRADE = { main: [0, 0], night: [0, 0], bay: [-0.08, 0], dusk: [0.2, 0], rain: [0.18, 0] };
