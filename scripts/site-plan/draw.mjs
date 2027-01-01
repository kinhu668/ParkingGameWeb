// 把基地資料（src/sites）與關卡 JSON 畫成平面圖：看到的尺寸就是遊戲裡的尺寸，車走的是用遊戲的物理實際開過的官方路線。
//
// 用法：node scripts/site-plan/draw.mjs [關卡 id…]      # 不給 id = 有基地資料的每一關
// 畫到 docs/site-plans/<編號>.jpg，數字印在終端機。CHROME=<路徑> 可以換瀏覽器。
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const OUT = 'docs/site-plans';
const PX_PER_FT = 9;
/** 街道的圖往兩側的房子多畫一點；車庫四面多畫一圈牆；海邊畫到水裡。 */
const STREET_HALF_FT = 58;
const GARAGE_EDGE_FT = 5;
const SEA_EDGE_FT = 14;
/** 離障礙物比這個遠就不寫（公尺）。 */
const FAR_M = 10;

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (file) => vite.ssrLoadModule(`/src/${file}`);
const { sitePlanOf } = await load('sites/index.ts');
const { DIP_RUN_FT, RAMP_RUN_FT, STREET_GUTTER_FT, sectionOf } = await load('sites/sitePlan.ts');
const { traceCurb } = await load('sites/curbPath.ts');
const { SITE_BUILDING_IDS, createSiteBuilding, lightOf, loadSiteBuildings } = await load('props/siteBuildings.ts');
await loadSiteBuildings(SITE_BUILDING_IDS);
const { createStreetFurniture } = await load('props/streetFurniture.ts');
const { cameraBlockerBoxesOf } = await load('props/occluders.ts');
const { LEVELS } = await load('level/levelCatalog.ts');
const { LEVEL_ORDER } = await load('level/levelOrder.ts');
const { routeForLevel } = await load('level/levelRoutes.ts');
const { autoDrive, INITIAL_DRIVER_STATE } = await load('level/autoDriver.ts');
const { startSession, stepSession } = await load('level/session.ts');
const { rampSlope } = await load('level/terrain.ts');
const { obbCorners, vehicleObb, vehicleWithin } = await load('level/collision.ts');
const { WHEEL_STOP_FT } = await load('level/obstacleOutlines.ts');
const { PHYSICS_HZ } = await load('core/gameConfig.ts');
const { ftToM, mToFt } = await load('core/units.ts');
const { CAR_MODEL_DIMS_FT } = await load('vehicle/carModels.ts');
const { Box3, Vector3 } = await import('three');
const names = JSON.parse(fs.readFileSync('src/locale/zh-TW.json', 'utf8'));

const COLOR = {
  asphalt: '#6b6966', cover: '#dedbd0', bed: '#92ab76', concrete: '#d0cbc0', joint: '#b3aca0', gutter: '#bab5aa', curb: '#8e887c', red: '#c42822',
  white: '#f3f3ee', blue: '#4a78d8', yellow: '#e8bc3c', wall: '#a59b8c', car: '#9aa0a8', scenery: '#83878d', obstacle: '#f0a23c', water: '#6fb1d8', sand: '#e6d6ae', earth: '#93806a',
  deck: '#a3a099', upperDeck: '#bcb9b1', ramp: '#8f8b83', column: '#4c4842', sky: '#cfe1ee',
};
const OBSTACLE_COLOR = { parked_car: COLOR.car, wall: 'rgba(120, 104, 84, 0.45)', garage_column: COLOR.column, snow_bank: '#eaf2f7' };
const CURB_COLOR = { plain: '#b9b3a6', red: COLOR.red, white: '#ffffff', green: '#1f9a4c', blue: '#2456c4' };
const POST_COLOR = { stop: COLOR.red, access: '#2456c4', vanAccess: '#2456c4' };
/** 街上的設備：細長的畫一點，其他的照模型的佔地畫框；大件的寫名字。 */
const POLE_COLOR = { hydrant: COLOR.yellow, meter: '#2e3238', signal: '#1d1f22', signalPost: '#1d1f22', utilityPole: '#6b4a2c' };
const FURNITURE_COLOR = { mailbox: '#2f5fc0', bench: '#7a5230', litterBin: '#3c5a40', newsBoxes: '#b8902c', bikeRack: '#77797c', cafeTable: '#a07850' };
const FURNITURE_NAME = { roadWork: '挖馬路', fallenBranch: '斷掉的樹枝', fullSign: '客滿' };
const MARK_TEXT = { stop: 'STOP', access: '♿', noParking: 'NO PARKING' };
const LEGEND = ['藍線 = 前進', '紫虛線 = 倒車', '淡藍 = 車身掃過', '紅、白、綠、藍線 = 漆了顏色的路緣', '細虛線 = 車開得到的範圍', '粗虛線 = 樓上、屋頂', '橘 = 目標車位與障礙物', '褐 = 牆與圍起來的地方'];
const f = (value) => value.toFixed(2);
const path = (points) => `M${points.map(({ x, z }) => `${f(x)} ${f(z)}`).join('L')}`;
const rect = ([x0, z0, x1, z1], attributes) => `<rect x="${f(x0)}" y="${f(z0)}" width="${f(x1 - x0)}" height="${f(z1 - z0)}" ${attributes}/>`;
const line = ([x0, z0, x1, z1], color, width) => `<path d="M${f(x0)} ${f(z0)}L${f(x1)} ${f(z1)}" stroke="${color}" stroke-width="${width}"/>`;
const label = (x, z, text, size = 4, color = '#222', more = '') =>
  `<text x="${f(x)}" y="${f(z)}" font-size="${size}" fill="${color}" text-anchor="middle" dominant-baseline="central" ${more}>${text}</text>`;
/** 寫在車與標線上面的白字：描一圈深色才看得清楚。 */
const outlined = (x, z, text, size) => label(x, z, text, size, '#fff', `stroke="#333" stroke-width="${size * 0.2}" paint-order="stroke"`);
/** 寬 width、長 length、車頭朝 heading 的矩形；nose 在車頭畫一條擋風玻璃。 */
const box = (x, z, width, length, heading, fill, nose = false) =>
  `<g transform="translate(${f(x)} ${f(z)}) rotate(${f(heading)})">${rect([-width / 2, -length / 2, width / 2, length / 2], `rx="${nose ? 1.2 : 0.2}" fill="${fill}" stroke="#333" stroke-width="0.25"`)}${nose ? rect([-width / 2 + 0.7, -length * 0.24, width / 2 - 0.7, -length * 0.1], 'fill="#2c3138"') : ''}</g>`;
/** 地上往車頭方向的箭頭（heading 0 = 朝北）。 */
const ARROW = '<path d="M0 -4.4L1.7 -1.2H0.5V4.4H-0.5V-1.2H-1.7Z" fill="#fff"/>';
const markShape = ({ kind, x, z, headingDeg }) =>
  `<g transform="translate(${x} ${z}) rotate(${headingDeg})">${kind === 'arrow' ? ARROW : label(0, 0, MARK_TEXT[kind], kind === 'noParking' ? 1.6 : 3.4, '#fff')}</g>`;
/** 剖面圖裡車的側面，車頭朝左；(x, y) 是車底下的地面。 */
const sideCar = (x, y, degrees, fill) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(degrees)})">${rect([-7, -3, 7, -1], `rx="0.6" fill="${fill}" stroke="#333" stroke-width="0.25"`)}<path d="M-4 -3L-2.4 -4.7L2.6 -4.7L4.6 -3Z" fill="#2c3138"/>${[-4.4, 4.4].map((at) => `<circle cx="${at}" cy="-1" r="1.05" fill="#222"/>`).join('')}</g>`;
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

const outlineOf = (points, attributes) => `<path d="${path(points)}Z" ${attributes}/>`;

/** 街道本身就能開的關：人行道照街廓的外框鋪，路緣外面一條溝緣。 */
function blocks(plan) {
  return plan.blocks.flatMap(({ curbs, back = [] }) => {
    const edge = curbs.map(({ points }) => traceCurb(points));
    const outline = [...edge.flat(), ...back];
    return [
      ...edge.map((points) => `<path d="${path(points)}" fill="none" stroke="${COLOR.gutter}" stroke-width="${STREET_GUTTER_FT * 2}"/>`),
      outlineOf(outline, `fill="${COLOR.concrete}"`),
      outlineOf(outline, 'fill="url(#joints)"'),
    ];
  });
}

const curbLine = ({ paint, points }) => `<path d="${path(traceCurb(points))}" fill="none" stroke="${CURB_COLOR[paint]}" stroke-width="0.9"/>`;

function furnitureShape(item) {
  const { kind, x, z } = item;
  if (kind in POLE_COLOR) {
    return `<circle cx="${x}" cy="${z}" r="0.9" fill="${POLE_COLOR[kind]}" stroke="#fff" stroke-width="0.2"/>`;
  }
  const { min, max } = new Box3().setFromObject(createStreetFurniture([item], { detail: 'low', lampsLit: false }, () => 0));
  const area = [min.x, min.z, max.x, max.z].map(mToFt);
  const name = FURNITURE_NAME[kind];
  return `${rect(area, `fill="${FURNITURE_COLOR[kind] ?? COLOR.obstacle}" fill-opacity="${name === undefined ? 1 : 0.35}" stroke="#333" stroke-width="0.2"`)}${name === undefined ? '' : label((area[0] + area[2]) / 2, (area[1] + area[3]) / 2, name, 2.6, '#fff')}`;
}

/** 一排店面、一排房子裡每一棟的佔地與高度：照擋鏡頭的方塊（跟牆一樣大）；懸在半空中的招牌不算。 */
function housesOf(building, terrain) {
  const model = createSiteBuilding(building, { detail: 'low', lampsLit: false }, terrain);
  model.updateMatrixWorld(true);
  return cameraBlockerBoxesOf(model).flatMap((matrix) => {
    const { min, max } = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)).applyMatrix4(matrix.clone().premultiply(model.matrixWorld));
    const foot = terrain?.heightAt((min.x + max.x) / 2, (min.z + max.z) / 2) ?? 0;
    return min.y - foot > ftToM(4) ? [] : [{ x0: mToFt(min.x), x1: mToFt(max.x), z0: mToFt(min.z), z1: mToFt(max.z), top: mToFt(max.y) }];
  });
}

/** 斜坡：從南邊往北看的縱剖面，跟平面圖對齊，水平與垂直同一個比例。頂端在 top。 */
function section(level, plan, view, top) {
  const { terrain } = level.layout;
  const heightFt = (x, z = 0) => mToFt(terrain.heightAt(ftToM(x), ftToM(z)));
  const north = plan.buildings
    .filter(({ turned }) => !turned)
    .flatMap((building) => housesOf(building, terrain))
    .filter(({ x0, x1 }) => x1 > view.minXFt && x0 < view.maxXFt);
  const highest = Math.max(...north.map(({ top: roof }) => roof));
  const lowest = Math.min(heightFt(view.minXFt), heightFt(view.maxXFt));
  const y = (height) => top + 6 + highest - height;
  const bottom = y(lowest) + 10;
  const { startFt, spotFt } = level;
  const degrees = (Math.atan((heightFt(view.maxXFt) - heightFt(view.minXFt)) / (view.maxXFt - view.minXFt)) * 180) / Math.PI;
  const drop = heightFt(startFt.xFt, startFt.zFt) - heightFt(spotFt.centerXFt, spotFt.centerZFt);
  const percent = Math.round(Math.tan((Math.abs(degrees) * Math.PI) / 180) * 100);
  const facts = `${percent}%：每 100 ft ${degrees < 0 ? '往東降' : '往東升'} ${percent} ft・起點比車位${drop > 0 ? '高' : '低'} ${Math.floor(Math.abs(drop))} ft ${Math.round((Math.abs(drop) % 1) * 12)} in・往北看，水平與垂直同一個比例`;
  return {
    bottom,
    svg: [
      rect([view.minXFt, top, view.maxXFt, bottom], `fill="${COLOR.sky}"`),
      ...north.map(({ x0, x1, top: roof }) => rect([x0, y(roof), x1, bottom], `fill="${COLOR.cover}" stroke="#7d7466" stroke-width="0.3"`)),
      outlineOf([{ x: view.minXFt, z: y(heightFt(view.minXFt)) }, { x: view.maxXFt, z: y(heightFt(view.maxXFt)) }, { x: view.maxXFt, z: bottom }, { x: view.minXFt, z: bottom }], `fill="${COLOR.earth}"`),
      sideCar(startFt.xFt, y(heightFt(startFt.xFt)), -degrees, '#e03028'),
      sideCar(spotFt.centerXFt, y(heightFt(spotFt.centerXFt)), -degrees, '#ffba34'),
      `<text x="${f(view.minXFt + 4)}" y="${f(bottom - 2.6)}" font-size="3.6" fill="#fff">${facts}</text>`,
    ].join(''),
  };
}

/** 過河的橋：兩頭的橋口往外張開。 */
function bridge({ x0, x1, half, mouths: [west, east] }) {
  const side = [[x0, half + west], [x0 + west, half], [x1 - east, half], [x1, half + east]];
  const outline = [...side, ...side.map(([x, z]) => [x, -z]).reverse()].map(([x, z]) => ({ x, z }));
  return `<path d="${path(outline)}Z" fill="${COLOR.concrete}" stroke="${COLOR.joint}" stroke-width="0.3"/>`;
}

/** 錯層的車庫：上半層淺一點；坡道深一點，在坡底寫最陡的坡度（都往北爬）。 */
function decks({ ramps, riseM, edgeZ }, [x0, z0, x1]) {
  return [
    rect([x0, z0, x1, mToFt(edgeZ)], `fill="${COLOR.upperDeck}"`),
    ...ramps.map((ramp) => {
      const [left, back, right, front] = [ramp.minX, ramp.minZ, ramp.maxX, ramp.maxZ].map(mToFt);
      return `${rect([left, back, right, front], `fill="${COLOR.ramp}"`)}${outlined((left + right) / 2, front - 4, `↑${Math.round(rampSlope(ramp, riseM) * 100)}%`, 3.2)}`;
    }),
  ];
}

/** 錯層的車庫：沿著第一條坡道的中線往東看的縱剖面，左邊是北（上半層），水平與垂直同一個比例。頂端在 top。 */
function rampSection(level, plan, view, top) {
  const { terrain } = level.layout;
  const { ramps: [ramp], riseM } = terrain.split;
  const xM = (ramp.minX + ramp.maxX) / 2;
  const heightFt = (z) => mToFt(terrain.heightAt(xM, ftToM(z)));
  const [back, front, ease] = [ramp.minZ, ramp.maxZ, ramp.easeM].map(mToFt);
  const reach = (view.maxXFt - view.minXFt - (front - back)) / 2;
  const [from, to] = [Math.max(back - reach, level.boundsFt.minZFt), Math.min(front + reach, level.boundsFt.maxZFt)];
  const middle = (view.minXFt + view.maxXFt - from - to) / 2;
  const overhead = plan.buildings
    .flatMap((building) => lightOf(building)?.solids ?? [])
    .filter(({ x0, x1, back: b, front: a, base = 0 }) => x0 < mToFt(xM) && x1 > mToFt(xM) && a > from && b < to && base > heightFt((a + b) / 2) + 5);
  const highest = Math.max(12, ...overhead.map(({ top: roof }) => roof));
  const y = (height) => top + 4 + highest - height;
  const bottom = y(0) + 12;
  const at = (z) => middle + z;
  const ground = Array.from({ length: 121 }, (_, index) => from + ((to - from) * index) / 120);
  const percent = rampSlope(ramp, riseM) * 100;
  const pitch = (z) => (-Math.atan(terrain.gradientAt(xM, ftToM(z)).z) * 180) / Math.PI;
  const parts = [[back, back + ease, percent / 2], [back + ease, front - ease, percent], [front - ease, front, percent / 2]].filter(([a, b]) => b > a);
  const facts = `坡道升 ${f(mToFt(riseM)).replace(/\.?0+$/, '')} ft，最陡 ${Math.round(percent)}%，頭尾各 ${Math.round(ease)} ft 只有一半・往東看，水平與垂直同一個比例`;
  return {
    bottom,
    svg: [
      rect([view.minXFt, top, view.maxXFt, bottom], `fill="${COLOR.sky}"`),
      outlineOf([{ x: view.minXFt, z: y(heightFt(from)) }, ...ground.map((z) => ({ x: at(z), z: y(heightFt(z)) })), { x: view.maxXFt, z: y(heightFt(to)) }, { x: view.maxXFt, z: bottom }, { x: view.minXFt, z: bottom }], `fill="${COLOR.earth}"`),
      ...overhead.map(({ back: b, front: a, base, top: roof }) => rect([at(Math.max(b, from)), y(roof), at(Math.min(a, to)), y(base)], `fill="${COLOR.wall}" stroke="#4a443a" stroke-width="0.2"`)),
      sideCar(at((back + front) / 2), y(heightFt((back + front) / 2)), pitch((back + front) / 2), '#4696ff'),
      ...parts.flatMap(([a, b, slope]) => [line([at(a), y(0) + 2.4, at(b), y(0) + 2.4], '#fff', 0.3), ...[a, b].map((z) => line([at(z), y(0) + 1.6, at(z), y(0) + 3.2], '#fff', 0.3)), label(at((a + b) / 2), y(0) + 5, `${Math.round(slope)}%・${Math.round(b - a)} ft`, 2.4, '#fff')]),
      `<text x="${f(view.minXFt + 4)}" y="${f(bottom - 2)}" font-size="${f(Math.min(3.4, (view.maxXFt - view.minXFt - 8) / 46))}" fill="#fff">${facts}</text>`,
    ].join(''),
  };
}

/** 車身離一個障礙物多遠（跟遊戲算碰撞用同一個外形）；比 limit 遠就回傳 limit。 */
function gapM(vehicle, solid, limit) {
  if (!vehicleWithin(vehicle, solid, limit)) {
    return limit;
  }
  let [near, far] = [0, limit];
  for (let step = 0; step < 16; step += 1) {
    const middle = (near + far) / 2;
    [near, far] = vehicleWithin(vehicle, solid, middle) ? [near, middle] : [middle, far];
  }
  return far;
}

/** 照官方路線開一遍：每一步的位置，與離路緣、離其他障礙物最近的時候（可以開的範圍的邊界不算）。 */
function drive(level) {
  const route = routeForLevel(level.id);
  const solids = level.layout.obstacles.slice(0, level.obstaclesFt.length);
  const [curbs, others] = [true, false].map((curb) => solids.filter((_, index) => (level.obstaclesFt[index].type === 'lamp_island') === curb));
  let session = startSession(level.layout);
  let driver = INITIAL_DRIVER_STATE;
  const closestM = { curb: FAR_M, other: FAR_M };
  const trace = [session.vehicle];
  while (route !== undefined && session.status !== 'parked' && session.status !== 'failed') {
    const decision = autoDrive(route, driver, session.vehicle);
    driver = decision.state;
    session = stepSession(session, decision.input);
    trace.push(session.vehicle);
    closestM.curb = curbs.reduce((closest, solid) => gapM(session.vehicle, solid, closest), closestM.curb);
    closestM.other = others.reduce((closest, solid) => gapM(session.vehicle, solid, closest), closestM.other);
  }
  const feet = trace.reduce((sum, at, index) => sum + (index === 0 ? 0 : mToFt(Math.hypot(at.x - trace[index - 1].x, at.z - trace[index - 1].z))), 0);
  return { trace, feet, seconds: session.elapsedSteps / PHYSICS_HZ, collisions: session.collisions, closestM, status: session.status };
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

/** 建築：擋得住鏡頭的大塊就是牆（跟遊戲裡一樣大），名字寫在圖裡看得到的最大一塊中間；屋頂與樓上畫虛線。都沒有登記的量模型的外框。車庫的車開得進去，只畫樓上。 */
function footprint(building, view, garage) {
  // 車庫的梁和屋頂很多：線畫細一點，才看得到底下。
  const upstairs = garage ? 'fill="none" stroke="#4a443a" stroke-width="0.2"' : `fill="${COLOR.wall}" fill-opacity="0.2" stroke="#4a443a" stroke-width="0.5"`;
  const light = lightOf(building);
  const roofs = (light?.solids ?? [])
    .filter(({ base = 0 }) => base > 0)
    .map(({ x0, x1, back, front }) => rect([x0, back, x1, front], `${upstairs} stroke-dasharray="3 1.6"`));
  if (garage) {
    return roofs.join('');
  }
  const areas = housesOf(building).map(({ x0, z0, x1, z1 }) => [x0, z0, x1, z1]);
  if (areas.length === 0 && light === undefined) {
    const { min, max } = new Box3().setFromObject(createSiteBuilding(building, { detail: 'low', lampsLit: false }));
    areas.push([min.x, min.z, max.x, max.z].map(mToFt));
  }
  const seen = ([x0, z0, x1, z1]) => [Math.max(x0, view.minXFt), Math.max(z0, view.minZFt), Math.min(x1, view.maxXFt), Math.min(z1, view.maxZFt)];
  const size = ([x0, z0, x1, z1]) => Math.max(x1 - x0, 0) * Math.max(z1 - z0, 0);
  const [x0, z0, x1, z1] = areas.map(seen).reduce((a, b) => (size(b) > size(a) ? b : a), [0, 0, 0, 0]);
  return [
    ...areas.map((area) => rect(area, `fill="${COLOR.wall}" fill-opacity="0.55" stroke="#4a443a" stroke-width="0.5"`)),
    ...roofs,
    size([x0, z0, x1, z1]) === 0 ? '' : label((x0 + x1) / 2, (z0 + z1) / 2, building.id),
  ].join('');
}

const inches = (meters) => {
  const whole = Math.round(mToFt(meters) * 12);
  return whole < 24 ? `${whole} 吋` : `${Math.floor(whole / 12)} 呎 ${whole % 12} 吋`;
};

/** 坡上的房子之間是花園、公園：模型的佔地先鋪成綠色。 */
function yard(building) {
  const { min, max } = new Box3().setFromObject(createSiteBuilding(building, { detail: 'low', lampsLit: false }));
  return rect([min.x, min.z, max.x, max.z].map(mToFt), `fill="${COLOR.bed}"`);
}

/** 圖要畫哪一塊。 */
function viewOf({ environment, boundsFt }, { street: road, shadow, sea, japan }) {
  if (environment === 'parking_garage') {
    const { farCurb = 0, farWalk = 0 } = road === null ? {} : sectionOf(road);
    return {
      minXFt: Math.min(shadow.minXFt, boundsFt.minXFt - GARAGE_EDGE_FT),
      maxXFt: Math.max(shadow.maxXFt, boundsFt.maxXFt + GARAGE_EDGE_FT),
      minZFt: Math.min(shadow.minZFt, boundsFt.minZFt - GARAGE_EDGE_FT),
      maxZFt: road === null ? Math.max(shadow.maxZFt, boundsFt.maxZFt + GARAGE_EDGE_FT) : road.curb + farCurb + farWalk,
    };
  }
  if (sea !== undefined) {
    return { ...shadow, maxZFt: sea.shoreZ + SEA_EDGE_FT };
  }
  return road === null && japan === undefined ? { ...shadow, minZFt: -STREET_HALF_FT, maxZFt: STREET_HALF_FT } : shadow;
}

/** 一串話排成幾行，每行最多 length 個字：窄的圖多排幾行，字才看得清楚。 */
function wrap(items, length) {
  const lines = [''];
  for (const item of items) {
    const joined = lines.at(-1) === '' ? item : `${lines.at(-1)}　${item}`;
    if (joined.length > length && lines.at(-1) !== '') {
      lines.push(item);
    } else {
      lines[lines.length - 1] = joined;
    }
  }
  return lines;
}

function draw(level, plan) {
  const garage = level.environment === 'parking_garage';
  const view = viewOf(level, plan);
  const { minXFt, maxXFt, minZFt, maxZFt } = view;
  const { terrain } = level.layout;
  const slope = terrain === undefined ? undefined : (terrain.split === undefined ? section : rampSection)(level, plan, view, maxZFt);
  const width = maxXFt - minXFt;
  const run = drive(level);
  const { spotFt, startFt, boundsFt } = level;
  // 遊戲裡畫成街上設備的障礙物（斷掉的樹枝、客滿的牌子）：寫設備的名字。
  const dressed = ({ centerXFt, centerZFt }) => plan.furniture.some(({ x, z }) => x === centerXFt && z === centerZFt);
  const title = `${numberOf(level.id)} ${names[level.nameKey]}`;
  const curbGap = run.closestM.curb < FAR_M ? `、離路緣 ${inches(run.closestM.curb)}` : '';
  const facts = `${Math.round(run.feet)} ft・${run.seconds.toFixed(1)} 秒・碰撞 ${run.collisions} 次・最近離障礙物 ${inches(run.closestM.other)}${curbGap}・${run.status === 'parked' ? '' : '沒有'}${level.goal === 'exit' ? '開出去' : '停進去'}`;
  // 夠寬的圖標題與數字同一行（名字太長的分兩行）、圖例一行；窄的一行一行往下排。
  const small = width >= 150 ? Math.min(3.4, width / 88) : 2.4;
  const wide = width >= 150 && title.length <= 11;
  const legend = level.obstaclesFt.some(({ type }) => type === 'snow_bank') ? [...LEGEND, '雪白 = 雪堤（擋得住車，不算碰撞）'] : LEGEND;
  const notes = [...(wide ? [] : wrap(facts.split('・'), (width - 8) / small)), ...(width >= 150 ? [legend.join('　')] : wrap(legend, (width - 8) / small))];
  const headerFt = wide ? 20 : 14 + notes.length * small * 1.5;
  const height = (slope?.bottom ?? maxZFt) - minZFt + headerFt;
  const barX = minXFt + 6;
  const barZ = maxZFt - 6;
  const svg = [
    rect([-420, -420, 420, 420], `fill="${COLOR.asphalt}"`),
    ...(garage ? [rect(plan.light.area, `fill="${COLOR.deck}"`)] : []),
    ...(terrain?.split === undefined ? [] : decks(terrain.split, plan.light.area)),
    ...plan.groundCover.map((area) => rect(area, `fill="${COLOR.cover}"`)),
    ...(plan.hill === undefined ? [] : plan.buildings.map(yard)),
    ...(plan.sea === undefined ? [] : [rect([-420, boundsFt.maxZFt, 420, plan.sea.shoreZ], `fill="${COLOR.sand}"`), rect([-420, plan.sea.shoreZ, 420, 420], `fill="${COLOR.water}"`)]),
    ...(plan.river === undefined ? [] : [rect([plan.river.x0, -420, plan.river.x1, 420], `fill="${COLOR.water}"`)]),
    ...(plan.snow === undefined ? [] : [bridge(plan.snow.bridge)]),
    ...(plan.street === null ? blocks(plan) : [street(plan.street)]),
    ...(plan.runoff ?? []).map(({ line: ends, width: across = 3 }) => line(ends, COLOR.water, across)),
    ...plan.walks.flatMap(({ rect: area, jointX, jointZ, color }) => {
      const [x0, z0, x1, z1] = area;
      const every = (step, from, to) => (step === undefined ? [] : Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => (Math.floor(from / step) + 1 + index) * step).filter((at) => at < to));
      return [
        rect(area, `fill="${color === undefined ? COLOR.concrete : `#${color.toString(16)}`}"`),
        ...every(jointX, x0, x1).map((x) => line([x, z0, x, z1], COLOR.joint, 0.12)),
        ...every(jointZ, z0, z1).map((z) => line([x0, z, x1, z], COLOR.joint, 0.12)),
      ];
    }),
    ...plan.gutters.map(({ line: ends, width: across = 3 }) => line(ends, COLOR.gutter, across)),
    ...plan.inlets.map(({ x, z, depth = 3, southward }) => {
      const [halfX, halfZ] = southward ? [depth / 2, 1.5] : [1.5, depth / 2];
      return rect([x - halfX, z - halfZ, x + halfX, z + halfZ], 'fill="#2c2c2c"');
    }),
    ...[...plan.beds, ...plan.planters].map((bed) => `<path d="${path(traceCurb(bed, { closed: true }))}Z" fill="${COLOR.bed}" stroke="${COLOR.curb}" stroke-width="0.4"/>`),
    // 往兩側斜的坡道只畫坡底那一塊：斜的那兩段就是人行道本身。
    ...plan.ramps.map(({ x, z, half }) => rect([x - half, z - RAMP_RUN_FT, x + half, z], `fill="${COLOR.concrete}" stroke="${COLOR.joint}" stroke-width="0.3"`)),
    ...[...plan.warningTiles, ...(plan.tactile ?? [])].map((area) => rect(area, `fill="${COLOR.yellow}"`)),
    ...(plan.gutterLids ?? []).map(({ line: along, wide = 1.35 }) => line(along, COLOR.gutter, wide)),
    ...plan.stripes.map((stripe) => line(stripe.line, COLOR[stripe.color], stripe.width)),
    ...(plan.curvedLines ?? []).map(({ points, width: across, color }) => `<path d="${path(points)}" fill="none" stroke="${COLOR[color]}" stroke-width="${across}"/>`),
    ...(plan.wheelStops ?? []).map(({ x, z, headingDeg }) => box(x, z, WHEEL_STOP_FT.length, WHEEL_STOP_FT.depth, headingDeg, COLOR.concrete)),
    ...plan.marks.map(markShape),
    ...[...plan.curbs, ...plan.blocks.flatMap(({ curbs }) => curbs)].map(curbLine),
    ...(plan.street === null
      ? plan.buildings.flatMap((building) => housesOf(building, level.layout.terrain)).map(({ x0, z0, x1, z1 }) => rect([x0, z0, x1, z1], `fill="${COLOR.wall}" stroke="#4a443a" stroke-width="0.4"`))
      : plan.buildings.map((building) => footprint(building, view, garage))),
    ...plan.bollards.map(({ x, z }) => `<circle cx="${x}" cy="${z}" r="0.6" fill="${COLOR.yellow}" stroke="#444" stroke-width="0.2"/>`),
    ...plan.posts.map(({ kind, x, z }) => rect([x - 0.9, z - 0.9, x + 0.9, z + 0.9], `rx="0.5" fill="${POST_COLOR[kind]}" stroke="#fff" stroke-width="0.25"`)),
    ...plan.cars.map((at) => car(at, COLOR.scenery)),
    box(spotFt.centerXFt, spotFt.centerZFt, spotFt.widthFt, spotFt.lengthFt, spotFt.headingDeg, '#ffba34'),
    routeShapes(run.trace),
    // 花圃的碰撞盒（lamp_island）就是上面的花圃，不再畫一次。
    ...level.obstaclesFt.filter(({ type }) => type !== 'lamp_island').map((it) =>
      box(it.centerXFt, it.centerZFt, it.widthFt, it.lengthFt, it.headingDeg, OBSTACLE_COLOR[it.type] ?? COLOR.obstacle, it.type === 'parked_car') +
      (it.type in OBSTACLE_COLOR || dressed(it) || Math.max(it.widthFt, it.lengthFt) < 12 ? '' : label(it.centerXFt, it.centerZFt, it.type, 2.2)),
    ),
    ...plan.furniture.map(furnitureShape),
    box(startFt.xFt, startFt.zFt, mToFt(vehicleObb(run.trace[0]).halfWidthM * 2), mToFt(vehicleObb(run.trace[0]).halfLengthM * 2), startFt.headingDeg, '#e03028', true),
    ...plan.trees.map(({ x, z, crown }) => `<circle cx="${x}" cy="${z}" r="${crown / 2}" fill="#48743a" opacity="0.45" stroke="#38602e" stroke-width="0.3"/>`),
    ...plan.lamps.map(({ x, z }) => rect([x - 0.9, z - 0.9, x + 0.9, z + 0.9], 'fill="#fce246" stroke="#444" stroke-width="0.25"')),
    // 車開得到的範圍。
    rect([boundsFt.minXFt, boundsFt.minZFt, boundsFt.maxXFt, boundsFt.maxZFt], 'fill="none" stroke="#1d1d1d" stroke-width="0.35" stroke-dasharray="2.5 2"'),
    rect([minXFt, minZFt - headerFt, maxXFt, minZFt], 'fill="#f8f7f3"'),
    `<text x="${minXFt + 4}" y="${f(minZFt - headerFt + 9)}" font-size="7" font-weight="bold">${title}</text>`,
    ...(wide ? [`<text x="${maxXFt - 4}" y="${minZFt - 11.5}" font-size="${f(Math.min(3.6, width / 48))}" text-anchor="end">${facts}</text>`] : []),
    ...notes.map((text, index) => `<text x="${minXFt + 4}" y="${f(minZFt - 4 - (notes.length - 1 - index) * small * 1.5)}" font-size="${f(small)}" fill="#444">${text}</text>`),
    line([barX - 0.4, barZ, barX + 50.4, barZ], '#333', 1.6),
    line([barX, barZ, barX + 50, barZ], '#fff', 0.8),
    ...[0, 25, 50].map((at) => line([barX + at, barZ - 1.4, barX + at, barZ + 1.4], '#fff', 0.8)),
    outlined(barX + 25, barZ - 4, '50 ft', 4),
    ...(width < 80 ? [outlined(barX + 25, barZ - 10, '↑ 北', 4.6)] : [outlined(barX + 60, barZ - 2, '↑ 北', 4.6)]),
    slope?.svg ?? '',
  ].join('\n');
  console.log(title, facts);
  return { width: Math.round(width * PX_PER_FT), height: Math.round(height * PX_PER_FT), svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minXFt} ${f(minZFt - headerFt)} ${width} ${f(height)}" width="100%" font-family="Microsoft JhengHei, PingFang TC, Noto Sans CJK TC, sans-serif"><defs><pattern id="joints" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0H5M0 0V5" stroke="${COLOR.joint}" stroke-width="0.24"/></pattern></defs>${svg}</svg>` };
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
