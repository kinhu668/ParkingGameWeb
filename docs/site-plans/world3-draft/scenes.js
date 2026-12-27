// 四座車庫的 3D 草模：會擋車的東西從 levels.mjs 來，其餘（樓上、招牌、燈、窗）在這裡加。
import * as T from 'three';
import { F, M, kit, windows, pattern } from './kit.js';
const PAINT = ['#d8d8d2', '#8f959c', '#54585f', '#7a3038', '#39485c', '#b9ad92', '#3f5e4c', '#c9ccd0'], TALL = { midsize: 4.8, crossover: 5.4, hatchback: 4.9, suv: 6, minivan: 5.8, pickup: 6, sedan: 4.7 }, DIM = { midsize: [15, 6], crossover: [15, 6], hatchback: [13.8, 5.8], suv: [17, 6.8], minivan: [16.5, 6.5], pickup: [18, 6.9] };
const sun = (s, c, i, az, el, box = 70, at = [0, 0]) => { const l = new T.DirectionalLight(c, i), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; l.position.set(at[0] * F + Math.sin(a) * Math.cos(e) * 90, Math.sin(e) * 90, at[1] * F - Math.cos(a) * Math.cos(e) * 90); l.target.position.set(at[0] * F, 0, at[1] * F); l.castShadow = true; Object.assign(l.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far: 260 }); l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.05; s.add(l, l.target); return l; };
/** 停著的車與會擋車的盒子。 */
const cars = (k, site, o = {}) => { let n = 0; for (const c of site.level.obstacles) if (c.type === 'parked_car') { const [l, w] = DIM[c.model], moving = o.moving?.some(([x, z]) => Math.hypot(x - c.pos[0], z - c.pos[2]) < 2); k.car(c.pos[0], c.pos[2], c.heading, l, w, PAINT[(n++ * 5 + Math.abs(Math.round(c.pos[0]))) % 8], { h: TALL[c.model], kind: c.model, brake: moving, lamps: moving, y: o.y?.(c.pos[0], c.pos[2]) }); } };
const target = (k, site, c = '#ffae1c', edge = '#e06a00') => { const { pos: [x, , z], heading: h, size: [w, l] } = site.level.target, v = h % 180 === 0, a = v ? w / 2 : l / 2, b = v ? l / 2 : w / 2; k.floor(x - a, z - b, x + a, z + b, c, { lift: 0.02, o: { emissive: c, emissiveIntensity: 0.35 } }); for (const [p, q, r, s] of [[x - a, z - b, x + a, z - b], [x - a, z + b, x + a, z + b], [x - a, z - b, x - a, z + b], [x + a, z - b, x + a, z + b]]) k.line(p, q, r, s, 0.4, edge, 0.05); };
const list = (site, kind) => site.level.obstacles.filter((o) => o.kind === kind).map((o) => [o.pos[0] - o.size[0] / 2, o.pos[2] - o.size[1] / 2, o.pos[0] + o.size[0] / 2, o.pos[2] + o.size[1] / 2]);

export const LOOK = {
  up: { hero: '#c4161c', sky: '#a6c8ea', ev: 1.0 }, brick: { hero: '#f1f1ee', sky: '#b9d0e4', ev: 1.05 }, dead: { hero: '#1f55c8', sky: '#0c0e10', ev: 1.0 }, roof: { hero: '#c3c9cf', sky: '#0b1024', ev: 1.15 },
};
export const BUILD = {
  up(s, site) {
    const k = kit(s, site.terrain), CON = '#b1aca0', BLUE = '#1f4f86';
    s.add(new T.HemisphereLight('#dfeaff', '#9a9184', 1.35)); sun(s, '#fff0d8', 3.6, 118, 44, 62, [10, 30]);
    // 街
    k.floor(-260, 99, 260, 143, '#5f6064', { y: 0 }); for (const z of [120.7, 121.4]) k.line(-200, z, 200, z, 0.35, '#e2a62c'); k.box(-260, 90, -15, 102, 0, 0.5, '#bdb7aa'); k.box(15, 90, 260, 102, 0, 0.5, '#bdb7aa'); k.box(-260, 140, 260, 152, 0, 0.5, '#bdb7aa');
    k.floor(-60, 84, 60, 103, '#a9a294', { y: -0.02 }); k.quad([[-13, 90], [13, 90], [15, 102], [-15, 102]], '#a9a294', 0.1); k.quad([[-15, 102], [-13, 90], [-18, 90], [-20, 102]], '#b1aa9c', 0.3); k.quad([[15, 102], [13, 90], [18, 90], [20, 102]], '#b1aa9c', 0.3);
    for (const [a, b] of [[-28, -15], [15, 27]]) k.box(a, 101.3, b, 102.1, 0, 0.56, '#c22a22'); for (let x = 27; x < 100; x += 21) { k.line(x, 102, x, 110, 0.35); k.line(-x - 1, 102, -x - 1, 110, 0.35); }
    // 地板：入口、坡道、上面半層
    k.floor(-13, 45.7, 13, 90, '#a7a298', { y: 0.05, map: null }); k.floor(-13, 0, 13, 45.7, '#a39e93', { n: 46 }); k.floor(-31, -67, 31, 0, '#aaa59a', { y: 5 }); k.floor(-33, -67, -31, -41, '#aaa59a', { y: 5 });
    for (let z = 2; z < 45; z += 1.5) { k.line(-12, z, 12, z, 0.12, '#8f8a80', 0.02); } k.line(0, 0, 0, 45, 0.35, '#e2a62c', 0.05); k.line(0, 84, 0, 90, 0.35, '#e2a62c', 0.09); k.line(-12.4, 91, -2.4, 91, 1.3, '#f0f0ea', 0.14);
    for (let i = 0; i <= 4; i += 1) if (i < 5) k.line(-31, -1 - 9 * i, -13, -1 - 9 * i, 0.33, '#f4f4ee', 0.05); for (let i = 1; i < 7; i += 1) k.line(13, -8 - 9 * (i - 1), 31, -8 - 9 * (i - 1), 0.33, '#f4f4ee', 0.05);
    k.floor(13, -8, 31, 0, '#6f7f96', { y: 5.03 }); k.hatch(13, -8, 31, 0, '#9ac0f4', 3); k.floor(13, -17, 31, -8, '#2f5cb4', { y: 5.03 }); target(k, site);
    // 前半：機房、大廳；兩邊的坡道牆
    for (const [a, , b] of [[-33, 0, -13], [13, 0, 33]]) { k.wall(a, 45.7, b, 90, 0, 9.6, CON); k.wall(a, 0, b, 45.7, 0, 9.6, CON); }
    k.wall(-33, -37, -31, 0, 5, 8.6, CON); k.wall(-33, -41, -13, -37, 5, 8.6, CON); k.wall(-33, -69, 33, -67, 5, 12.6, CON); k.wall(31, -67, 33, 0, 5, 8.6, CON); k.wall(-61, -69, -59, 90, 5, 8.6, CON);
    for (const z of [-0.6, -19, -37, -55]) { k.box(-32.8, z - 1, -30.8, z + 1, 5, 15.2, '#c1bcb0'); k.box(30.8, z - 1, 32.8, z + 1, 5, 15.2, '#c1bcb0'); k.box(30.75, z - 1.05, 32.85, z + 1.05, 5, 8, BLUE); k.box(-32.85, z - 1.05, -30.75, z + 1.05, 5, 8, BLUE); }
    for (const x of [-12.9, 12.9]) k.box(x - 0.08, 0, x + 0.08, 45, 5, 5.4, '#e2a62c', { flat: 1 });
    // 票亭島、限高桿、鐵鍊
    k.box(-2, 48, 2, 84, 0, 0.5, '#c9c3b4'); k.box(-1.6, 70, 1.6, 79, 0.5, 8.4, '#dcd8cc'); k.box(-1.7, 71, 1.7, 78, 3.6, 7, '#28323c'); k.box(1.1, 61, 2, 62.6, 0.5, 4.8, BLUE); k.box(-2, 60, -1.1, 61.6, 0.5, 4.8, BLUE); k.box(1.4, 55, 1.9, 55.5, 0.5, 3.6, '#e2a62c'); k.box(1.5, 55.05, 1.85, 55.45, 3.4, 12, '#f2efe6'); k.box(-1.9, 54, -1.4, 54.5, 0.5, 3.6, '#e2a62c'); k.box(-11.5, 54.1, -1.7, 54.4, 3.1, 3.5, '#f2efe6');
    k.box(2.4, 92.2, 12.6, 92.5, 8.1, 8.6, '#e2a62c'); k.sign(7.5, 8.35, 92.6, 8.6, 0.5, 180 - 180, 'CLEARANCE 8 FT 2 IN', { bg: '#e2a62c', fg: '#17181a' });
    for (const z of [-66, -54, -42]) k.box(-32.2, z - 0.2, -31.8, z + 0.2, 5, 8.2, '#e2a62c'); for (const y of [6.6, 7.6]) k.box(-32.1, -66, -31.9, -42, y, y + 0.14, '#e2a62c'); k.sign(-31.6, 7.4, -54, 9, 2.6, 90, '樓上已滿\nUPPER LEVELS FULL', { bg: '#b01818' });
    k.floor(-59, -41, -33, 42, '#9d988d', { y: 5 }).geometry.attributes.position.array.forEach((v, i, a) => { if (i % 3 === 1) { const z = a[i + 1] / F; a[i] = (5 + Math.max(0, Math.min(1, (z + 41) / 83)) * 10.25) * F; } }); k.floor(-59, -67, -33, -41, '#aaa59a', { y: 5 });
    k.box(33, 45, 34.2, 90, 0, 9, CON); cars(k, site, { moving: [[-7.5, 82]], y: (x, z) => (z > 90 ? 0 : undefined) });
    // 整棟：外牆、樓上四層、樓梯塔、招牌（車進去以後藏起來）
    k.into('full'); const dark = '#1a1c20'; k.box(-61, -69, 33, 86, 15.2, 16, CON);
    for (let i = 0; i < 4; i += 1) { const y = 13 + 10.25 * i; k.box(-61, 88.4, 16, 90, y, y + 3.8, '#bab4a8'); k.box(31.4, -69, 33, 86, y + 1.5, y + 5.3, '#bab4a8'); k.box(-61, 80, 16, 80.4, y + 3.8, y + 10.25, dark, { flat: 1 }); k.box(30, -69, 30.3, 80, y + 5.3, y + 11.7, dark, { flat: 1 }); for (let x = -60; x < 16; x += 19) k.box(x, 87.4, x + 1.8, 89.4, y + 3.8, y + 10.25, '#a8a296'); for (let z = -60; z < 84; z += 19) k.box(31, z, 32.8, z + 1.8, y + 5, y + 11.7, '#a8a296'); k.box(-61, -69, 33, 88, y + 1.4, y + 2.2, '#8f8a80'); }
    k.box(16, 82, 34, 92, 9.6, 56, '#c6c0b3'); k.box(21, 91.9, 29, 92.2, 12, 53, '#4a6c8c'); for (let y = 12; y < 53; y += 5) k.box(21, 92.1, 29, 92.4, y, y + 0.4, '#d8d4c8'); k.box(13, 89.6, 33, 90.2, 0.5, 9.4, '#33485a'); for (let x = 13; x < 34; x += 4) k.box(x, 90, x + 0.35, 90.5, 0.5, 9.6, '#d8d4c8');
    k.box(-61, 89.4, -13, 90.1, 0, 13, '#b3aea2'); k.box(-13, 89.4, 16, 90.1, 11.5, 13, '#b3aea2'); for (let x = -58; x < -16; x += 11) k.box(x, 89.9, x + 8, 90.3, 1.6, 8.8, '#3a4a58'); k.sign(-1, 14.9, 90.4, 25, 2.8, 0, 'PUBLIC PARKING', { bg: BLUE, px: 74 }); k.sign(7.2, 12.2, 90.4, 8.4, 1.5, 0, 'ENTER ↑', { bg: '#1d7a3c', px: 80 }); k.sign(-7.2, 12.2, 90.4, 8.4, 1.5, 0, 'EXIT', { bg: '#b01818', px: 80 });
    k.box(13.4, 90, 14.6, 98, 18, 44, BLUE); k.sign(12.7, 31, 94.4, 7.4, 25, 270, 'P\nA\nR\nK', { bg: BLUE, px: 88 }); k.sign(15.3, 31, 94.4, 7.4, 25, 90, 'P\nA\nR\nK', { bg: BLUE, px: 88 });
    const wall = (x0, x1, h, c, seed) => { const m = windows(x1 - x0, h, c, { day: 1, seed, sx: 8 }); const side = M(c); k.box(x0, 40, x1, 90, 0, h, c, { mat: [side, side, side, side, m, m] }); k.box(x0 + 1, 89.8, x1 - 1, 90.4, 1.4, 10, '#33424e'); k.box(x0 + 0.6, 90, x1 - 0.6, 94, 11, 11.5, ['#a8443a', '#3f6a58', '#c79a3a', '#456a96'][seed % 4]); };
    k.into(''); wall(-118, -62, 44, '#c08a6a', 1); wall(-190, -119, 58, '#cdbd9a', 2); wall(56, 110, 38, '#9c5f49', 4); wall(111, 180, 62, '#b9b3a4', 5); k.floor(33, -120, 56, 90, '#7a776f', { y: 0.05 }); k.box(56, -120, 57, 40, 0, 38, '#9c5f49'); k.box(-119, -120, -61, 40, 0, 34, '#b08066');
    for (const x of [-92, -70, 62, 92]) { k.box(x - 0.4, 97.6, x + 0.4, 98.4, 0, 12, '#5e4630'); const m = new T.Mesh(new T.IcosahedronGeometry(5.4 * F, 2), M('#5f8a48')); m.position.set(x * F, 15 * F, 98 * F); m.castShadow = true; s.add(m); }
    // 天花板：近鏡頭在底下才看得到
    k.into('roof'); k.box(-59, -69, 31, 4, 15.2, 16, '#b8b3a8'); for (const z of [-0.6, -19, -37, -55]) k.box(-31, z - 0.8, 31, z + 0.8, 13.4, 15.2, '#aea99d'); for (const [x, z] of [[-9, -10], [9, -10], [-9, -28], [9, -28], [-9, -46], [9, -46]]) k.tube(x, z, 14.6, 8, true, '#eef3ff', 5, 26); k.box(-13, 4, 13, 89, 15.2, 16, '#aea99d'); for (const z of [20, 40, 60, 78]) k.tube(0, z, 14.6, 8, true, '#eef3ff', 6, 30); k.box(-13, 88.4, 13, 90, 11.5, 16, '#bab4a8'); for (const x of [-14, 13]) k.box(x, 0, x + 1, 90, 9.6, 15.2, CON);
    return k;
  },
  brick(s, site) {
    const k = kit(s), W = '#a35a42', wood = '#7d5a3a', bm = (w, h) => M('#ffffff', { map: pattern('brick', w / 5.4, h / 5.4) });
    s.add(new T.HemisphereLight('#e9eef5', '#8c6e56', 1.05)); sun(s, '#ffe9c4', 1.5, 205, 58, 60, [0, 0]);
    k.floor(-48, -66.5, 43, 69, '#8d867c', { y: 0, o: { map: pattern('concrete', 6, 9) } }); k.floor(-120, 69, 120, 84, '#bdb7aa', { y: 0.05 }); k.floor(-160, 84, 160, 130, '#5f6064', { y: 0 }); k.box(-160, 83.3, -28, 84.1, 0, 0.5, '#b3ad9f'); k.box(-10, 83.3, 28, 84.1, 0, 0.5, '#c22a22'); k.box(44, 83.3, 160, 84.1, 0, 0.5, '#b3ad9f');
    const wall = (x0, z0, x1, z1, h = 9) => k.wall(x0, z0, x1, z1, 0, h, W, { mat: bm(Math.max(x1 - x0, z1 - z0), h), cap: '#5a2e22' });
    wall(-50, -69, 45, -66.5); wall(-50, -66.5, -48, 69); wall(43, -66.5, 45, 69); wall(-48, 50, -26, 52); wall(-48, 67, -26, 69); wall(-28, 52, -26, 67); wall(-12, 50, 29, 52); wall(-12, 67, 29, 69); wall(-12, 52, -10, 67); wall(27, 52, 29, 67);
    k.floor(-10, 52, 27, 67, '#b48a5a', { y: 0.05 }); k.box(-4, 55, 6, 58, 0, 3.2, '#6d4a30'); k.box(10, 62, 22, 65, 0, 2.4, '#8a3b30'); k.floor(-46, 52, -28, 67, '#9b9388', { y: 0.05 });
    // 牆腳漆一截白、車格線、車格號碼
    for (const [x0, z0, x1, z1] of [[-48, -66.4, 43, -66.2], [-47.9, -66, -47.7, 50], [42.7, -66, 42.9, 69]]) k.box(x0, z0, x1, z1, 0, 4, '#e3ddcf', { flat: 1 });
    const L = '#efece2'; for (const x of [-39.5, -31, -19, -7, 1, 9, 11, 19, 27, 29.5]) k.line(x, -66, x, -50, 0.33, L); for (const z of [-26, -18, -10, -8, 0, 8, 10, 18, 26, 28, 36, 44]) k.line(-47.6, z, -31.5, z, 0.33, L); for (const z of [-26, -18, -10, -8, 0, 8, 10, 18, 26]) k.line(-6.5, z, 9.6, z, 0.33, L);
    for (const [x, z, d] of [[35.5, 30, 0], [35.5, -14, 0], [22, -39, 270], [-22, -39, 270], [-19, -10, 180], [-19, 26, 180]]) k.ground(x, z, 5, 7, d, '↑', L); target(k, site);
    // 木柱：水泥腳＋木頭
    for (const [x0, z0, x1, z1] of list(site, 'post')) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; k.box(x0, z0, x1, z1, 0, 3, '#d8d2c4'); k.box(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, 1, 2, '#c9a02a', { flat: 1 }); k.box(x - 0.55, z - 0.55, x + 0.55, z + 0.55, 3, 15, wood); k.into('roof'); k.box(x - 3, z - 0.3, x + 3, z + 0.3, 13, 15, wood, { flat: 1 }); k.into(''); }
    // 中間的改裝店
    wall(10, -28, 28, -27, 3.4); wall(10, 29, 12.5, 30); wall(25.5, 29, 28, 30); k.box(12.5, 29.3, 25.5, 29.7, 0, 8.6, '#8b9298', { flat: 1 }); for (let y = 0.7; y < 8.6; y += 0.9) k.box(12.5, 29.7, 25.5, 29.8, y, y + 0.14, '#5f666c', { flat: 1 }); k.box(12.2, 29, 25.8, 30.2, 8.6, 9.1, '#4a4f54', { flat: 1 }); for (const x of [10.6, 27.4]) k.box(x - 0.5, 30.2, x + 0.5, 31.2, 0, 3, '#e2a62c', { flat: 1 }); wall(10, -27, 11, 29, 3.4); wall(27, -27, 28, 29, 3.4); k.floor(11, -27, 27, 29, '#c9c4b8', { y: 0.06 }); for (let i = 0; i < 8; i += 1) for (let j = 0; j < 28; j += 1) if ((i + j) % 2) k.floor(11 + 2 * i, -27 + 2 * j, 13 + 2 * i, -25 + 2 * j, '#3b3d42', { y: 0.075 });
    const sash = (x0, z0, x1, z1) => { k.box(x0, z0, x1, z1, 3.4, 9, '#ffdf9e', { m: { emissive: '#ffb95c', emissiveIntensity: 0.4, transparent: true, opacity: 0.42 }, flat: 1 }); const v = z1 - z0 > x1 - x0, n = Math.round((v ? z1 - z0 : x1 - x0) / 2); for (let i = 0; i <= n; i += 1) { const a = i / n; if (v) k.box(x0 - 0.05, z0 + (z1 - z0) * a - 0.09, x1 + 0.05, z0 + (z1 - z0) * a + 0.09, 3.4, 9, '#23282a', { flat: 1 }); else k.box(x0 + (x1 - x0) * a - 0.09, z0 - 0.05, x0 + (x1 - x0) * a + 0.09, z1 + 0.05, 3.4, 9, '#23282a', { flat: 1 }); } for (const y of [5.2, 7.1, 8.95]) k.box(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, y, y + 0.14, '#23282a', { flat: 1 }); };
    sash(10.3, -27.7, 27.7, -27.3); sash(10.3, -26, 10.7, 28); sash(27.3, -26, 27.7, 28); k.car(19, -14, 180, 13.6, 5.7, '#d8a11a', { h: 4.4, y: 4.2 }); for (const [x, z] of [[15.6, -11], [22.4, -11]]) k.box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 9, '#2e6db0'); k.box(15.6, -11.4, 22.4, -10.6, 4, 4.5, '#2e6db0', { flat: 1 }); k.box(24.4, 0, 26.6, 14, 0, 4.4, '#b01c1c'); k.car(18, 14, 0, 14.3, 5.8, '#23418f', { h: 4.5, y: 0 }); for (const z of [-20, -6, 10, 22]) k.point(19, 8.4, z, '#ffc06a', 6.5, 40);
    k.sign(19, 11, -28.3, 15, 2, 180, '山路改裝 · TUNING', { bg: '#17181a', fg: '#ffb347', glow: 1.1, px: 72 }); for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) { const t = new T.Mesh(new T.TorusGeometry(0.85 * F, 0.32 * F, 10, 22), M('#17181a')); t.position.set((13.2 + 2.4 * i) * F, (1.3 + 2.1 * j) * F, -30.2 * F); s.add(t); } k.box(12, -31, 22, -30.7, 2.1, 2.3, '#5a5e62', { flat: 1 }); for (const x of [12, 21.8]) k.box(x, -31, x + 0.2, -28, 0, 4.6, '#5a5e62', { flat: 1 });
    // 天窗投下來的光
    for (const [x, z, l, w] of [[-19, -22, 14, 9], [-19, 6, 14, 9], [-19, 34, 14, 9], [35.5, -10, 12, 7], [35.5, 22, 12, 7], [-14, -38.5, 6, 13], [21, -41, 6, 13]]) k.glowPatch(x - w / 2, z - l / 2, x + w / 2, z + l / 2, 2.4, '#ffdfa6', 0.13);
    cars(k, site, { moving: [[35.5, 57], [-19, 57]] });
    // 外面：鄰居的屋頂
    k.box(-140, -110, -50.4, 69, 0, 6, '#6f6b66'); k.box(45.4, -110, 140, 69, 0, 6, '#77726b'); k.box(-50.4, -110, 45.4, -69.4, 0, 6, '#67635f');
    k.into('full');
    // 天花板：木桁架、天窗；北牆的窗
    k.into('roof'); const hole = [[-24, -14], [30.5, 40.5]]; k.box(-50, -69, -24, 69, 17, 17.6, '#8a6a48', { flat: 1 }); k.box(-14, -69, 30.5, 69, 17, 17.6, '#8a6a48', { flat: 1 }); k.box(40.5, -69, 45, 69, 17, 17.6, '#8a6a48', { flat: 1 }); for (const [a, b] of hole) for (let z = -62; z < 60; z += 12) { k.box(a, z, b, z + 9, 17.4, 17.5, '#eaf4ff', { glow: 2.2 }); k.box(a, z + 9, b, z + 12, 17, 17.6, '#8a6a48', { flat: 1 }); } for (const z of [-51, -27, -9, 9, 27, 45]) { k.box(-48, z - 0.4, 43, z + 0.4, 14.4, 15.6, wood); } for (const [x0, z0, x1, z1] of [[-50, -69, 45, -66.6], [-50, -66.5, -48.1, 69], [43.1, -66.5, 45, 69]]) k.box(x0, z0, x1, z1, 9, 17, W, { mat: bm(Math.max(x1 - x0, z1 - z0), 8) }); for (const x of [-39, -22, -3, 15, 33]) k.box(x - 5, -66.6, x + 5, -66.4, 7.4, 14, '#e8f2ff', { glow: 1.5 }); k.box(10, -28, 28, 30, 9, 9.4, '#6a4a30', { flat: 1 });
    return k;
  },
  dead(s, site) {
    const k = kit(s), W = '#d9d8cf', G = '#3f7f72';
    s.add(new T.HemisphereLight('#dfe8ee', '#77756f', 0.95)); sun(s, '#f2f6ff', 0.55, 20, 82, 40, [0, 10]);
    k.floor(-27, -30, 27, 62, '#7f7f7c', { y: 0, o: { roughness: 0.55 } }); k.floor(-300, -300, 300, 300, '#101214', { y: -0.4 });
    const wall = (x0, z0, x1, z1) => { k.wall(x0, z0, x1, z1, 0, 8, W); const e = 0.05; k.box(x0 - e, z0 - e, x1 + e, z1 + e, 0, 3.4, G, { flat: 1 }); k.box(x0 - e, z0 - e, x1 + e, z1 + e, 3.4, 3.62, '#f1efe4', { flat: 1 }); };
    wall(-29, -32, 29, -30); wall(9, -30, 29, -26.5); wall(-29, -30, -27, 66); wall(27, -26.5, 29, 66); wall(-27, 50, -9, 62); wall(9, 50, 27, 62);
    for (const [x0, z0, x1, z1] of list(site, 'column')) { k.wall(x0, z0, x1, z1, 0, 8, '#cfcdc3'); for (let y = 0; y < 4; y += 1) k.box(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, y, y + 0.5, '#e0b020', { flat: 1 }); }
    // 捲門
    k.box(-9, 62, 9, 62.6, 0, 7.6, '#8d949a'); for (let y = 0.6; y < 7.6; y += 0.8) k.box(-9, 61.9, 9, 62, y, y + 0.12, '#5f666c', { flat: 1 }); k.box(-10, 61.6, 10, 63, 7.6, 8, '#565c62');
    const L = '#efe9d2', zs = [-18, -16, -7.5, 1, 3, 11.5, 20, 22, 30.5, 39, 41, 49.5]; for (const z of zs) { k.line(9, z, 26.6, z, 0.33, L); k.line(-26.6, z, -9, z, 0.33, L); }
    k.hatch(-27, -30, -9, -18.2, '#e0b020', 3.2, 0.5); k.ground(-18, -24, 13, 3.2, 90, 'NO PARKING', '#e0b020'); target(k, site);
    ['1B', '2A', '3A', '3B', '4A', '4B', '5A'].forEach((t, i) => k.ground(7.6, [-11.75, -3.25, 7.25, 15.75, 26.25, 34.75, 45.25][i], 3, 2.4, 90, t, L));
    // 頭頂的儲物櫃、水管、走道盡頭的電梯間
    for (const z of [-11.75, -3.25, 7.25, 15.75, 26.25, 34.75, 45.25]) for (const [a, b] of [[23.4, 26.9], [-26.9, -23.4]]) k.box(a, z - 3.9, b, z + 3.9, 4.6, 7.6, '#c8a878'); k.box(23.4, -26, 26.9, -18.6, 4.6, 7.6, '#c8a878');
    k.box(-3.4, -30.1, 3.4, -29.8, 0, 7.2, '#3c4247'); k.box(-2.9, -29.9, 2.9, -29.7, 0.3, 6.9, '#ffe2a6', { glow: 1.1 }); k.box(-0.14, -29.8, 0.14, -29.6, 0.3, 6.9, '#3c4247', { flat: 1 }); k.sign(0, 7.55, -29.6, 5, 0.75, 0, '電梯 ELEVATOR', { bg: '#1d7a3c', glow: 1 }); k.point(0, 5, -26, '#ffd38a', 5, 24); k.box(-26.9, -29.95, -22, -29.8, 0, 6.8, '#8a5a34'); k.sign(-24.4, 7.3, -29.7, 4.6, 0.8, 0, '垃圾間 TRASH', { bg: '#5a4632' });
    cars(k, site);
    for (const [x, z] of [[-4, -22], [4, -8], [-4, 8], [4, 24], [-4, 40], [4, 55]]) k.point(x, 7, z, '#eaf2ff', 5.2, 40, 1.4);
    k.into('roof'); k.box(-29, -32, 29, 66, 8, 8.8, '#c9c8c0'); for (const z of [-17, 2, 21, 40]) k.box(-27, z - 0.7, 27, z + 0.7, 7.1, 8, '#bdbcb4'); for (const [x, z] of [[-4, -22], [4, -8], [-4, 8], [4, 24], [-4, 40], [4, 55]]) k.tube(x, z, 7.6, 8, false); for (const [x, c, r] of [[-7.6, '#9b3a2c', 0.32], [7.4, '#b9bcbe', 0.42], [8.4, '#4f7d5c', 0.24]]) { const m = new T.Mesh(new T.CylinderGeometry(r * F, r * F, 92 * F, 12).rotateX(Math.PI / 2), M(c, { roughness: 0.5 })); m.position.set(x * F, 7.3 * F, 16 * F); (k.groups.roof ?? s).add(m); }
    return k;
  },
  roof(s, site) {
    const k = kit(s, site.terrain), C = '#8b8a86', y = 5;
    s.add(new T.HemisphereLight('#6f82b8', '#4a403c', 1.25)); sun(s, '#9db4e8', 0.55, 230, 48, 60, [-15, 0]);
    const D = '#77767a'; const slab = (x0, z0, x1, z1, h) => k.box(x0, z0, x1, z1, h - 1, h, D, { flat: 1 });
    // 兩個半層；到樓下的兩條坡道是開口
    slab(-78, -54, 34.5, -18, y); slab(-78, -18, -76, 0, y); slab(-64, -18, -62, 0, y); slab(-50, -18, -6, 0, y); slab(6, -18, 8, 0, y); slab(20, -18, 34.5, 0, y); slab(-78, 18, 34.5, 54, 0); slab(-78, 0, -76, 18, 0); slab(-64, 0, -62, 18, 0); slab(-50, 0, -6, 18, 0); slab(6, 0, 8, 18, 0); slab(20, 0, 34.5, 18, 0);
    for (const [a, b] of [[-6, 6], [-62, -50]]) k.floor(a, -18, b, 18, '#6f6e72', { n: 36 });
    // 樓下：燈是亮的
    for (const [a, b] of [[8, 20], [-76, -64]]) { const m = k.floor(a, -18, b, 18, '#a7a498', { y: 0, n: 36 }); m.geometry.attributes.position.array.forEach((v, i, q) => { if (i % 3 === 1) { const z = q[i + 1] / F; q[i] = (-5 + (5 * (z + 18)) / 36) * F; } }); k.point((a + b) / 2, -0.6, -10, '#eaf2ff', 9, 30); k.floor(a, -40, b, -18, '#a7a498', { y: -5 }); }
    const para = (x0, z0, x1, z1, base, h = 3.4) => { k.box(x0, z0, x1, z1, base - 4.8, base + h, C); k.box(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, base + h, base + h + 0.25, '#a3a19b', { flat: 1 }); };
    para(-79.5, -55.5, 36, -54, y); para(-79.5, 54, 36, 55.5, 0); para(34.5, -54, 36, 0, y); para(34.5, 0, 36, 54, 0); para(-79.5, -54, -78, 0, y); para(-79.5, 0, -78, 54, 0); for (const [a, b] of [[-50, -6], [20, 34.5], [-78, -76]]) para(a, -0.35, b, 0.35, y); para(-76, -18.7, -63.3, -18, y); para(7.3, -18.7, 20.7, -18, y);
    for (const x of [-76, -64, -50.7, 6, 7.3, 20, -62.7, -6.7]) { para(x, -18, x + 0.7, 0, y); para(x, 0, x + 0.7, 18, 2.2, 1.4); }
    // 標線
    const L = '#dcdcd2'; for (let i = -8; i <= 0; i += 1) k.line(8.5 * i - 4.25, -54, 8.5 * i - 4.25, -36, 0.33, L, 0.04); k.line(4.25, -54, 4.25, -36, 0.33, L, 0.04); for (const x of [-49.25, -40.75, -32.25, -23.75, -15.25, 23.25, 31.75]) { k.line(x, -18, x, -0.5, 0.33, L, 0.04); k.line(x, 0.5, x, 18, 0.33, L, 0.04); } for (let i = -9; i < 4; i += 1) k.line(8.5 * i + 4.25, 36, 8.5 * i + 4.25, 54, 0.33, L, 0.04); for (const [a, b, c, d] of [[-78, -54, -72.4, -36], [-78, 36, -72.4, 54], [29.9, 36, 34.5, 54]]) k.hatch(a, b, c, d, '#d8b040', 3);
    for (const [x, z, d] of [[-44, -27, 90], [-12, -27, 90], [0, 24, 270], [-34, 27, 270], [-56, 14, 0], [0, -12, 180]]) k.ground(x, z, 5, 7, d, '↑', L); target(k, site, '#e8961a');
    // 樓梯間、燈柱
    k.box(4.75, -54, 8, -36, y, y + 13, '#b7b2a6'); k.box(15, -54, 23, -36, y, y + 13, '#b7b2a6'); k.box(8, -54, 15, -39, y, y + 13, '#b7b2a6'); k.box(8, -39, 15, -36, y + 8.2, y + 13, '#b7b2a6'); k.box(8.8, -39.1, 14.2, -38.9, y, y + 7.4, '#ffdf9e', { glow: 1.25 }); k.box(11.4, -39.2, 11.6, -38.8, y, y + 7.4, '#3c4247', { flat: 1 }); k.box(8.6, -37.9, 14.4, -37.1, y + 8, y + 8.2, '#fff1d0', { glow: 1.6 }); k.box(16, -36.1, 21, -35.9, y + 2, y + 11.4, '#ffd48a', { glow: 0.9 }); k.box(4.65, -50, 4.85, -40, y + 3, y + 11.4, '#ffd48a', { glow: 0.8 }); k.sign(11.5, y + 9.4, -35.8, 5.6, 1.5, 0, '5F · 樓梯', { bg: '#1f4f86', glow: 1 }); k.point(11.5, y + 6, -31.5, '#ffcf80', 9, 34); k.point(2.4, y + 8, -45, '#ffcf80', 3, 18);
    for (const x of [-46, -26, 22.6]) { k.box(x - 0.25, -0.25, x + 0.25, 0.25, y + 3, y + 21, '#5a6066'); for (const z of [-4, 4]) { k.box(x - 0.5, z - 1.3, x + 0.5, z + 1.3, y + 20.6, y + 21, '#fff1d0', { glow: 2 }); const p = new T.SpotLight('#ffdba6', 95, 46 * F, 1.12, 0.7, 1.7); p.position.set(x * F, (y + 20.4) * F, z * F); p.target.position.set(x * F, 0, z * 5.2 * F); s.add(p, p.target); } k.box(x - 0.15, -4, x + 0.15, 4, y + 21, y + 21.3, '#5a6066', { flat: 1 }); }
    cars(k, site, { moving: [[14, 25.5], [-70, 25.5]] });
    // 城市
    const tower = (x0, z0, x1, z1, top, c, seed, lit = 0.42) => { const m = windows(x1 - x0, top + 70, c, { lit, seed, sx: 6.2, sy: 10, ww: 3.4, wh: 5, y0: 6 }), n = windows(z1 - z0, top + 70, c, { lit, seed: seed + 9, sx: 6.2, sy: 10, ww: 3.4, wh: 5, y0: 6 }), r = M('#23252e'); k.box(x0, z0, x1, z1, -70, top, c, { mat: [n, n, r, r, m, m], flat: 1 }); };
    k.floor(-900, -900, 900, 900, '#15161c', { y: -48 }); tower(-170, -150, -96, -84, 14, '#4a3e42', 2); tower(-92, -170, -30, -88, 40, '#3c4252', 3); tower(-24, -150, 34, -86, 22, '#54473f', 4); tower(40, -190, 100, -92, 74, '#343a4c', 5); tower(64, -80, 150, -20, 30, '#4d4a50', 6); tower(58, -8, 130, 60, 6, '#463c3a', 7); tower(-190, -70, -104, -6, 34, '#3a4050', 8); tower(-180, 6, -100, 80, 10, '#4a4244', 9); tower(-90, 90, -20, 150, 18, '#3e3a44', 10); tower(-8, 92, 60, 160, 48, '#373d4e', 11); tower(110, -300, 190, -200, 130, '#2c3246', 12, 0.5); tower(-60, -330, 10, -230, 150, '#2a3044', 13, 0.5); tower(-190, -320, -110, -220, 96, '#303648', 14, 0.5); tower(170, -140, 250, -60, 90, '#2e3448', 15, 0.5); tower(20, -420, 90, -330, 200, '#262c40', 16, 0.5); tower(-330, -200, -230, -90, 120, '#2a3044', 17, 0.5); tower(200, 0, 300, 90, 100, '#2c3246', 18, 0.5);
    k.sign(5, 34, -85.6, 26, 9, 0, 'HOTEL', { bg: '#14101a', fg: '#ff5a6e', glow: 1.7, px: 86 });
    return k;
  },
};
