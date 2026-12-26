// 把基地資料（src/sites）與關卡 JSON 畫成平面圖：看到的尺寸就是遊戲裡的尺寸，車走的是用遊戲的物理實際開過的官方路線。
//
// 用法：node scripts/site-plan/draw.mjs [關卡 id…]      # 不給 id = 有基地資料的每一關
// 畫到 docs/site-plans/<編號>.jpg，數字印在終端機。CHROME=<路徑> 可以換瀏覽器。
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const OUT = 'docs/site-plans';
const PX_PER_FT = 9;
/** 圖的上方留給標題與圖例。 */
const HEADER_FT = 20;

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (file) => vite.ssrLoadModule(`/src/${file}`);
const { sitePlanOf } = await load('sites/index.ts');
const { DIP_RUN_FT, RAMP_RUN_FT, STREET_GUTTER_FT, sectionOf } = await load('sites/sitePlan.ts');
const { traceCurb } = await load('props/curbs.ts');
const { createSiteBuilding, nightOf } = await load('props/siteBuildings.ts');
const { LEVELS } = await load('level/levelCatalog.ts');
const { LEVEL_ORDER } = await load('level/levelOrder.ts');
const { routeForLevel } = await load('level/levelRoutes.ts');
const { autoDrive, INITIAL_DRIVER_STATE } = await load('level/autoDriver.ts');
const { startSession, stepSession } = await load('level/session.ts');
const { obbDistanceM, obbCorners, vehicleObb } = await load('level/collision.ts');
const { carOf } = await load('vehicle/playerCars.ts');
const { PHYSICS_HZ } = await load('core/gameConfig.ts');
const { mToFt } = await load('core/units.ts');
const { CAR_MODEL_DIMS_FT } = await load('vehicle/carModels.ts');
const { Box3 } = await import('three');
const names = JSON.parse(fs.readFileSync('src/locale/zh-TW.json', 'utf8'));

const COLOR = {
  asphalt: '#6b6966', cover: '#dedbd0', bed: '#92ab76', concrete: '#d0cbc0', joint: '#b3aca0', gutter: '#bab5aa', curb: '#8e887c', red: '#c42822',
  white: '#f3f3ee', blue: '#4a78d8', yellow: '#e8bc3c', wall: '#a59b8c', car: '#9aa0a8', scenery: '#83878d', obstacle: '#f0a23c',
};
const OBSTACLE_COLOR = { parked_car: COLOR.car, wall: 'rgba(120, 104, 84, 0.45)' };
const CURB_COLOR = { plain: '#b9b3a6', red: COLOR.red, white: '#ffffff' };
const MARK_TEXT = { stop: 'STOP', access: '♿', noParking: 'NO PARKING' };
const f = (value) => value.toFixed(2);
const path = (points) => `M${points.map(({ x, z }) => `${f(x)} ${f(z)}`).join('L')}`;
const rect = ([x0, z0, x1, z1], attributes) => `<rect x="${f(x0)}" y="${f(z0)}" width="${f(x1 - x0)}" height="${f(z1 - z0)}" ${attributes}/>`;
const line = ([x0, z0, x1, z1], color, width) => `<path d="M${f(x0)} ${f(z0)}L${f(x1)} ${f(z1)}" stroke="${color}" stroke-width="${width}"/>`;
const label = (x, z, text, size = 4, color = '#222') =>
  `<text x="${f(x)}" y="${f(z)}" font-size="${size}" fill="${color}" text-anchor="middle" dominant-baseline="central">${text}</text>`;
/** 寬 width、長 length、車頭朝 heading 的矩形；nose 在車頭畫一條擋風玻璃。 */
const box = (x, z, width, length, heading, fill, nose = false) =>
  `<g transform="translate(${f(x)} ${f(z)}) rotate(${f(heading)})">${rect([-width / 2, -length / 2, width / 2, length / 2], `rx="${nose ? 1.2 : 0.2}" fill="${fill}" stroke="#333" stroke-width="0.25"`)}${nose ? rect([-width / 2 + 0.7, -length * 0.24, width / 2 - 0.7, -length * 0.1], 'fill="#2c3138"') : ''}</g>`;
const car = ({ x, z, headingDeg, model }, fill) =>
  box(x, z, CAR_MODEL_DIMS_FT[model].widthFt, CAR_MODEL_DIMS_FT[model].lengthFt, headingDeg, fill, true);

/** 街道：跟 props/siteStreet.ts 一樣先當成街在南邊，西邊的街整組轉過去。 */
function street(plan) {
  const { side, curb, driveways, redCurbs = [] } = plan;
  const { walk, farWalk, median, yellowLines, whiteLines, farCurb } = sectionOf(plan);
  const far = 400;
  const band = (from, to, color) => rect([-far, curb + from, far, curb + to], `fill="${color}"`);
  const along = (out, color, width) => line([-far, curb + out, far, curb + out], color, width);
  const parts = [
    band(-walk, 0, COLOR.concrete),
    ...Array.from({ length: 160 }, (_, index) => line([index * 5 - far, curb - walk, index * 5 - far, curb], COLOR.joint, 0.12)),
    band(0, farCurb, COLOR.asphalt),
    band(0, STREET_GUTTER_FT, COLOR.gutter),
    ...(median === undefined ? [] : [band(...median, COLOR.bed), ...median.map((out) => along(out, COLOR.red, 0.5))]),
    ...yellowLines.map((out) => along(out, COLOR.yellow, 0.33)),
    ...whiteLines.map((out) => along(out, COLOR.white, 0.33)),
    band(farCurb, farCurb + farWalk, COLOR.concrete),
    along(farCurb, COLOR.curb, 0.5),
    along(0, COLOR.curb, 0.5),
    ...redCurbs.map(([from, to]) => line([from, curb, to, curb], COLOR.red, 0.9)),
    ...driveways.map(([from, to]) => rect([from - DIP_RUN_FT, curb - walk, to + DIP_RUN_FT, curb], 'fill="#e2d2a8" opacity="0.6"')),
  ];
  return `<g${side === 'west' ? ' transform="rotate(90)"' : ''}>${parts.join('')}</g>`;
}

/** 車身（圓角矩形，同 level/collision.ts 的 vehicleWithin）離一個障礙物多遠。 */
function gapM(vehicle, solid) {
  const { cornerRadiusM: radius } = carOf(vehicle);
  const body = vehicleObb(vehicle);
  return obbDistanceM({ ...body, halfWidthM: body.halfWidthM - radius, halfLengthM: body.halfLengthM - radius }, solid) - radius;
}

/** 照官方路線開一遍：每一步的位置，與離障礙物最近的時候（可以開的範圍的邊界不算）。 */
function drive(level) {
  const route = routeForLevel(level.id);
  const solids = level.layout.obstacles.slice(0, level.obstaclesFt.length);
  let session = startSession(level.layout);
  let driver = INITIAL_DRIVER_STATE;
  let closestM = Infinity;
  const trace = [session.vehicle];
  while (route !== undefined && session.status !== 'parked' && session.status !== 'failed') {
    const decision = autoDrive(route, driver, session.vehicle);
    driver = decision.state;
    session = stepSession(session, decision.input);
    trace.push(session.vehicle);
    closestM = Math.min(closestM, ...solids.map((solid) => gapM(session.vehicle, solid)));
  }
  const feet = trace.reduce((sum, at, index) => sum + (index === 0 ? 0 : mToFt(Math.hypot(at.x - trace[index - 1].x, at.z - trace[index - 1].z))), 0);
  return { trace, feet, seconds: session.elapsedSteps / PHYSICS_HZ, collisions: session.collisions, closestFt: mToFt(closestM), status: session.status };
}

/** 車身掃過的範圍與走過的線；倒車的地方換一種顏色。 */
function routeShapes(trace) {
  const point = ({ x, z }) => ({ x: mToFt(x), z: mToFt(z) });
  const swept = trace.filter((_, index) => index % 2 === 0).map((at) => `${path(obbCorners(vehicleObb(at)).map(point))}Z`).join('');
  const runs = [];
  trace.forEach((at) => {
    const gear = at.speedMps < 0 ? 'reverse' : at.speedMps > 0 ? 'forward' : (runs.at(-1)?.gear ?? 'forward');
    if (runs.at(-1)?.gear !== gear) {
      runs.push({ gear, points: runs.length > 0 ? [runs.at(-1).points.at(-1)] : [] });
    }
    runs.at(-1).points.push(point(at));
  });
  return `<path d="${swept}" fill="#4696ff" fill-rule="nonzero" opacity="0.3"/>${runs
    .map(({ gear, points }) => `<path d="${path(points)}" fill="none" stroke="${gear === 'reverse' ? '#c02ab0' : '#1268e2'}" stroke-width="0.7"${gear === 'reverse' ? ' stroke-dasharray="2.2 1.4"' : ''}/>`)
    .join('')}`;
}

/** 建築的外框：照遊戲裡的模型量；名字寫在圖裡看得到的那一塊中間。把基地圍起來的（籬笆）只畫框，車開得進去的只畫樓上（虛線）。 */
function footprint(building, view, spot) {
  const night = nightOf(building.id);
  if (night !== undefined) {
    return night.solids
      .filter(({ base = 0 }) => base > 0)
      .map(({ x0, x1, back, front }) => rect([x0, back, x1, front], `fill="${COLOR.wall}" fill-opacity="0.2" stroke="#4a443a" stroke-width="0.5" stroke-dasharray="3 1.6"`))
      .join('');
  }
  const { min, max } = new Box3().setFromObject(createSiteBuilding(building, { detail: 'low', lampsLit: false }));
  const [x0, z0, x1, z1] = [min.x, min.z, max.x, max.z].map(mToFt);
  const around = spot.centerXFt > x0 && spot.centerXFt < x1 && spot.centerZFt > z0 && spot.centerZFt < z1;
  if (around) {
    return rect([x0, z0, x1, z1], 'fill="none" stroke="#7a5230" stroke-width="0.6"');
  }
  return `${rect([x0, z0, x1, z1], `fill="${COLOR.wall}" fill-opacity="0.55" stroke="#4a443a" stroke-width="0.5"`)}${label((Math.max(x0, view.minXFt) + Math.min(x1, view.maxXFt)) / 2, (Math.max(z0, view.minZFt) + Math.min(z1, view.maxZFt)) / 2, building.id)}`;
}

function draw(level, plan) {
  const { minXFt, maxXFt, minZFt, maxZFt } = plan.shadow;
  const [width, height] = [maxXFt - minXFt, maxZFt - minZFt + HEADER_FT];
  const run = drive(level);
  const { spotFt, startFt, boundsFt } = level;
  const title = `${numberOf(level.id)} ${names[level.nameKey]}`;
  const facts = `${Math.round(run.feet)} ft・${run.seconds.toFixed(1)} 秒・碰撞 ${run.collisions} 次・最窄的地方離障礙物 ${Math.round(run.closestFt * 12)} 吋・${run.status === 'parked' ? '停進去' : '沒有停進去'}`;
  const barX = minXFt + 6;
  const barZ = maxZFt - 6;
  const svg = [
    rect([-420, -420, 420, 420], `fill="${COLOR.asphalt}"`),
    ...plan.groundCover.map((area) => rect(area, `fill="${COLOR.cover}"`)),
    street(plan.street),
    ...plan.walks.flatMap(({ rect: area, jointX, jointZ }) => {
      const [x0, z0, x1, z1] = area;
      const every = (step, from, to) => (step === undefined ? [] : Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => (Math.floor(from / step) + 1 + index) * step).filter((at) => at < to));
      return [
        rect(area, `fill="${COLOR.concrete}"`),
        ...every(jointX, x0, x1).map((x) => line([x, z0, x, z1], COLOR.joint, 0.12)),
        ...every(jointZ, z0, z1).map((z) => line([x0, z, x1, z], COLOR.joint, 0.12)),
      ];
    }),
    ...plan.gutters.map(({ line: ends, width: across = 3 }) => line(ends, COLOR.gutter, across)),
    ...plan.inlets.map(({ x, z }) => rect([x - 1.5, z - 1.5, x + 1.5, z + 1.5], 'fill="#2c2c2c"')),
    ...plan.beds.map((bed) => `<path d="${path(traceCurb(bed, { closed: true }))}Z" fill="${COLOR.bed}" stroke="${COLOR.curb}" stroke-width="0.4"/>`),
    // 往兩側斜的坡道只畫坡底那一塊：斜的那兩段就是人行道本身。
    ...plan.ramps.map(({ x, z, half }) => rect([x - half, z - RAMP_RUN_FT, x + half, z], `fill="${COLOR.concrete}" stroke="${COLOR.joint}" stroke-width="0.3"`)),
    ...plan.warningTiles.map((area) => rect(area, `fill="${COLOR.yellow}"`)),
    ...plan.stripes.map((stripe) => line(stripe.line, COLOR[stripe.color], stripe.width)),
    ...plan.marks.map(({ kind, x, z, headingDeg }) => `<g transform="translate(${x} ${z}) rotate(${headingDeg})">${label(0, 0, MARK_TEXT[kind], kind === 'noParking' ? 1.6 : 3.4, '#fff')}</g>`),
    ...plan.curbs.map(({ paint, points }) => `<path d="${path(traceCurb(points))}" fill="none" stroke="${CURB_COLOR[paint]}" stroke-width="0.9"/>`),
    ...plan.buildings.map((building) => footprint(building, plan.shadow, spotFt)),
    ...plan.cars.map((at) => car(at, COLOR.scenery)),
    box(spotFt.centerXFt, spotFt.centerZFt, spotFt.widthFt, spotFt.lengthFt, spotFt.headingDeg, '#ffba34'),
    routeShapes(run.trace),
    // 花圃的碰撞盒（lamp_island）就是上面的花圃，不再畫一次。
    ...level.obstaclesFt.filter(({ type }) => type !== 'lamp_island').map((it) =>
      box(it.centerXFt, it.centerZFt, it.widthFt, it.lengthFt, it.headingDeg, OBSTACLE_COLOR[it.type] ?? COLOR.obstacle, it.type === 'parked_car') +
      (it.type in OBSTACLE_COLOR || Math.max(it.widthFt, it.lengthFt) < 12 ? '' : label(it.centerXFt, it.centerZFt, it.type, 2.2)),
    ),
    box(startFt.xFt, startFt.zFt, mToFt(vehicleObb(run.trace[0]).halfWidthM * 2), mToFt(vehicleObb(run.trace[0]).halfLengthM * 2), startFt.headingDeg, '#e03028', true),
    ...plan.trees.map(({ x, z, crown }) => `<circle cx="${x}" cy="${z}" r="${crown / 2}" fill="#48743a" opacity="0.45" stroke="#38602e" stroke-width="0.3"/>`),
    ...plan.lamps.map(({ x, z }) => rect([x - 0.9, z - 0.9, x + 0.9, z + 0.9], 'fill="#fce246" stroke="#444" stroke-width="0.25"')),
    // 車開得到的範圍。
    rect([boundsFt.minXFt, boundsFt.minZFt, boundsFt.maxXFt, boundsFt.maxZFt], 'fill="none" stroke="#1d1d1d" stroke-width="0.35" stroke-dasharray="2.5 2"'),
    rect([minXFt, minZFt - HEADER_FT, maxXFt, minZFt], 'fill="#f8f7f3"'),
    `<text x="${minXFt + 4}" y="${minZFt - 11}" font-size="7" font-weight="bold">${title}</text>`,
    `<text x="${maxXFt - 4}" y="${minZFt - 11.5}" font-size="${f(Math.min(3.6, width / 48))}" text-anchor="end">${facts}</text>`,
    `<text x="${minXFt + 4}" y="${minZFt - 4}" font-size="${f(Math.min(3.4, width / 88))}" fill="#444">藍線 = 前進　紫虛線 = 倒車　淡藍 = 車身掃過　紅線、白線 = 漆了顏色的路緣　細虛線 = 車開得到的範圍　粗虛線 = 樓上、屋頂　橘 = 目標車位與障礙物　褐 = 牆與圍起來的地方</text>`,
    line([barX, barZ, barX + 50, barZ], '#fff', 0.8),
    ...[0, 25, 50].map((at) => line([barX + at, barZ - 1.4, barX + at, barZ + 1.4], '#fff', 0.8)),
    label(barX + 25, barZ - 4, '50 ft', 4, '#fff'),
    label(barX + 60, barZ - 2, '↑ 北', 4.6, '#fff'),
  ].join('\n');
  console.log(title, facts);
  return { width: Math.round(width * PX_PER_FT), height: Math.round(height * PX_PER_FT), svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minXFt} ${minZFt - HEADER_FT} ${width} ${height}" width="100%" font-family="Microsoft JhengHei, PingFang TC, Noto Sans CJK TC, sans-serif">${svg}</svg>` };
}

/** 選關畫面上的編號。 */
function numberOf(id) {
  const [world, ids] = Object.entries(LEVEL_ORDER).find(([, order]) => order.includes(id));
  return `${world}-${ids.indexOf(id) + 1}`;
}

const wanted = process.argv.slice(2);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
fs.mkdirSync(OUT, { recursive: true });
for (const level of LEVELS) {
  const plan = sitePlanOf(level);
  if (plan === undefined || (wanted.length > 0 && !wanted.includes(level.id))) {
    continue;
  }
  const { width, height, svg } = draw(level, plan);
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: `${OUT}/${numberOf(level.id)}.jpg`, type: 'jpeg', quality: 82 });
  await page.close();
}
await browser.close();
await vite.close();
