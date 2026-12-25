// 四門渦輪房車的車頭：頭燈、水箱罩的網、保險桿裡的散熱器與網、霧燈。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl } from './fittings';
import { around, Skin, type FlatKnot, type ProfilePoint } from './panels';
import { blob, boxField, pathOf, slab, stud, sweep } from './parts';
import { FRONT_VIEW, type Field } from './surface';
import { FOG, RAISED_RIM, type FrontOpenings } from './turbosedanBumpers';
import { NOSE_WALL, type TurbosedanLines } from './turbosedanLines';
import { HALF_GAP_M, loft, prisms, turned, wireMesh } from './turbosedanParts';
import { turbosedanField } from './turbosedanShape';

/** 開口後面的一片：網子、散熱器鋪在上面。中線上的位置、往兩側退多少、往上往後倒多少。 */
const behind =
  (zM: number, bow: number, lean: number, yM: number): Field =>
  (x, y, z) =>
    zM + bow * x * x + lean * (y - yM) - z;
const GRILLE_BACK = behind(-2.07, 0.29, 0.35, 0.6);
const INTAKE_BACK = behind(-2.085, 0.17, 0, 0.37);
/** 進氣口兩側那根柱子的正面：斜斜地朝外。 */
const PILLAR_FACE = behind(-2.1824, 0.543, 0, 0);

export function buildTurbosedanNose(
  skin: Skin,
  lines: TurbosedanLines,
  openings: FrontOpenings,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  buildHeadlamp(skin, lines, body, lampsOn);
  buildGrille(skin, openings, body);
  buildIntake(skin, openings, body);
  buildFog(skin, body);
}

/** 主燈的反光碗：橢圓的範圍（x, y, z 是上面大概的一點）。 */
const BOWL_INNER: Point = [0.386, 0.613, -2.035];
const BOWL_OUTER: Point = [0.612, 0.62, -1.955];
const BOWL_Y: FlatKnot = [0.577, 0.656];
/** 反光面離燈罩多深、反光碗再深多少。 */
const PLATE_DEPTH_M = 0.016;
const BOWL_DEPTH_M = 0.04;

/** 燈殼的黑邊：從燈罩底下到反光面。 */
const LAMP_WALL: readonly ProfilePoint[] = [
  [0, PLATE_DEPTH_M, -90],
  [0, 0.004, -90],
];

/** 頭燈：透明的平燈罩；主燈裡一個橢圓的反光碗，方向燈裡是直的細稜、縫裡透出一點琥珀色。 */
function buildHeadlamp(
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const [main, indicator] = lines.headlamp;
  const chrome = body.of('chrome');
  const along = ([x, y, z]: Point): number => NOSE_WALL.flat(x, y, z)[0];
  const [inner, outer] = [along(BOWL_INNER), along(BOWL_OUTER)];
  const oval = skin.rect(NOSE_WALL, [inner, outer], BOWL_Y, 0.036);
  if (!skin.fine) {
    skin.fill(chrome, NOSE_WALL, main, [], 0.005, 0.004);
    skin.fill(chrome, NOSE_WALL, indicator, [], 0.005, 0.004);
    skin.fill(body.of('headlight'), NOSE_WALL, oval, [], 0.012, 0.002);
    return;
  }
  for (const loop of lines.headlamp) {
    skin.border(body.of('dark'), loop, LAMP_WALL);
    skin.border(chrome, loop, [
      [0.007, PLATE_DEPTH_M, -60],
      [0.005, 0.003, -60],
    ]);
    skin.fill(body.of('lens'), NOSE_WALL, loop, [], 0.004, 0.001);
  }
  skin.fill(chrome, NOSE_WALL, main, [oval], [0.007, 0], PLATE_DEPTH_M);
  prisms(skin, chrome, turned(NOSE_WALL), indicator, 0.0075, 0.003, PLATE_DEPTH_M);
  // 反光碗是一道兩頭圓的槽，整片直的稜；開燈的時候整個碗都亮。
  const radius = (BOWL_Y[1] - BOWL_Y[0]) / 2;
  const [middleU, middleV] = [(inner + outer) / 2, (BOWL_Y[0] + BOWL_Y[1]) / 2];
  const straight = Math.abs(outer - inner) / 2 - radius;
  const dish = new Skin((x, y, z) => {
    const [u, v] = NOSE_WALL.flat(x, y, z);
    const out = Math.hypot(Math.max(Math.abs(u - middleU) - straight, 0), v - middleV) / radius;
    return turbosedanField(x, y, z) + PLATE_DEPTH_M + BOWL_DEPTH_M * Math.max(1 - out * out, 0);
  }, skin.grain);
  const mouth = dish.rect(NOSE_WALL, [inner, outer], BOWL_Y, radius - 0.0005);
  prisms(dish, body.of(lampsOn ? 'headlight' : 'chrome'), turned(NOSE_WALL), mouth, 0.013, 0.003, 0);
  for (const [part, share, radiusM, proudM] of [
    ['chrome', 0.66, 0.013, 0.02],
    ['headlight', 0.27, 0.009, 0.014],
  ] as const) {
    const bulb = dish.spot(NOSE_WALL, inner + (outer - inner) * share, middleV);
    const { nx, ny, nz } = skin.spot(NOSE_WALL, middleU, middleV);
    stud(body.of(part), { ...bulb, nx, ny, nz }, radiusM, proudM, 14);
  }
  const { x, y, z, nx, ny, nz } = skin.spot(FRONT_VIEW, 0.745, 0.63);
  const at: Point = [x - 0.0255 * nx, y - 0.0255 * ny, z - 0.0255 * nz];
  const half: Point = [0.013, 0.01, 0.008];
  blob(body.of('indicator'), boxField(at, half, 0.007), at, half, 5);
}

/** 水箱罩：往後斜的平台上面立著一片網。 */
function buildGrille(skin: Skin, { grille }: FrontOpenings, body: Buckets<HeroPart>): void {
  const back = new Skin(GRILLE_BACK, skin.grain);
  const screen = back.rect(FRONT_VIEW, [0, 0.335], [0.545, 0.672], 0);
  back.fill(body.of('dark'), FRONT_VIEW, screen, [], 0, 0.03);
  if (skin.fine) {
    wireMesh(back, body.of('trim'), FRONT_VIEW, screen, 0.0125, 0);
  }
  skin.border(body.of('paint'), grille, OPENING_WALL);
  shelf(skin, back, body, [0, 0.07, 0.14, 0.21, 0.265, 0.3], (x) => [0.5298 + 0.11 * x * x, 0.565]);
}

/** 開口的壁：接著保險桿折進去的邊，再往裡走。 */
const OPENING_WALL: readonly ProfilePoint[] = [
  [-HALF_GAP_M, 0.03, -90],
  [-HALF_GAP_M, 0.01, -90],
];

/** 開口下緣的烤漆平台：從外皮往後往上，到後面那一片為止；range 給前緣、後緣的高度。 */
function shelf(
  skin: Skin,
  back: Skin,
  body: Buckets<HeroPart>,
  across: readonly number[],
  range: (x: number) => FlatKnot,
): void {
  const front = across.map((x): Point => {
    const { y, z } = skin.spot(FRONT_VIEW, x, range(x)[0]);
    return [x, y, z + 0.003];
  });
  const rear = across.map((x): Point => {
    const { y, z } = back.spot(FRONT_VIEW, x, range(x)[1]);
    return [x, y, z];
  });
  loft(body.of('paint'), [front, rear], () => [0, 1, 0]);
}

/** 下面的進氣口：網子後面，中間是散熱器的鰭片；兩側的柱子靠中間那邊幾乎和外皮齊平，外側退進去。 */
function buildIntake(skin: Skin, { intake }: FrontOpenings, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const trim = body.of('trim');
  const back = new Skin(INTAKE_BACK, skin.grain);
  // 外側的網子到霧燈窩的外壁為止。
  const corners: readonly FlatKnot[] = [
    [0, 0.275],
    [0.64, 0.275],
    [0.64, 0.317],
    [0.613, 0.348],
    [0.6, 0.3975],
    [0.613, 0.447],
    [0.64, 0.478],
    [0, 0.478],
  ];
  const screen = back.loop(
    corners.map((corner, i) => back.trace(FRONT_VIEW, [corner, corners[(i + 1) % corners.length]!])),
    0,
  );
  back.fill(body.of('dark'), FRONT_VIEW, screen, [], 0, 0.04);
  if (skin.fine) {
    // 散熱器是霧面的深灰色；兩頭各一根圓筒。
    const cooler = body.of('cabinTrim');
    back.ribs(cooler, FRONT_VIEW, [0, 0.285], [0.287, 0.467], 0.0125, 0.007, 0.016);
    const tank = slab(0.05, 0.03, 0.012, 3);
    const at = (y: number): Point => [0.313, y, back.spot(FRONT_VIEW, 0.313, y).z + 0.012];
    sweep(cooler, pathOf([at(0.287), at(0.467)], [0, 0, 1]), () => tank);
    wireMesh(back, trim, FRONT_VIEW, screen, 0.0125, 0);
  } else {
    back.fill(trim, FRONT_VIEW, screen, [], 0, 0);
  }
  skin.border(paint, intake, OPENING_WALL);
  shelf(skin, back, body, [0, 0.12, 0.24, 0.335, 0.345, 0.45, 0.55, 0.645], (x) => [
    x < 0.34 ? 0.2805 : 0.2785 + 0.068 * (x - 0.333),
    0.307 + 0.03 * x,
  ]);
  const pillar = new Skin(PILLAR_FACE, skin.grain);
  const sides = (
    [
      [0.343, 0.268],
      [0.487, 0.268],
      [0.492, 0.48],
      [0.367, 0.48],
    ] as const
  ).map((corner, i, all) => pillar.trace(FRONT_VIEW, [corner, all[(i + 1) % 4]!]));
  const outline = pillar.loop(sides, 0);
  const soft = skin.fine ? 0.004 : 0;
  pillar.fill(paint, FRONT_VIEW, outline, [], soft, 0);
  pillar.border(paint, outline, [
    ...(skin.fine
      ? ([
          [soft, 0, 0],
          [0.3 * soft, 0.3 * soft, 45],
        ] as const)
      : []),
    [0, soft, 90],
    [0, 0.08, 90],
  ]);
}

/** 霧燈：窩底是平的、朝正前方；燈在中間，玻璃微凸；窩口有一圈隆起的邊。 */
const FOG_FLOOR_Z_M = -2.004;
const FOG_GLASS_Z_M = -2.018;
const FOG_LAMP_M = 0.052;
function buildFog(skin: Skin, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const chrome = body.of('chrome');
  const { xM, yM, radiusM } = FOG;
  const lampX = xM + 0.006;
  const mouth = skin.disc(FRONT_VIEW, xM, yM, radiusM);
  if (skin.fine) {
    skin.border(paint, around(mouth), RAISED_RIM);
  }
  const ring = [...mouth, mouth[0]!].map(({ at }): Point => [
    at.x - at.nx * 0.003,
    at.y - at.ny * 0.003,
    at.z - at.nz * 0.003,
  ]);
  const floor = ring.map(([x, y]): Point => [
    xM + 0.94 * (x - xM),
    yM + 0.94 * (y - yM),
    FOG_FLOOR_Z_M,
  ]);
  loft(paint, [ring, floor], ([x, y]) => [xM - x, yM - y, 0]);
  const plane = new Skin((_x, _y, z) => FOG_FLOOR_Z_M - z, skin.grain);
  const well = plane.disc(FRONT_VIEW, lampX, yM, FOG_LAMP_M - 0.004);
  plane.fill(paint, FRONT_VIEW, plane.disc(FRONT_VIEW, xM, yM, radiusM), [well], 0, 0);

  const face = new Skin(
    (x, y, z) => FOG_GLASS_Z_M + 1.6 * ((x - lampX) ** 2 + (y - yM) ** 2) - z,
    skin.grain,
  );
  const rim = face.disc(FRONT_VIEW, lampX, yM, FOG_LAMP_M);
  if (!skin.fine) {
    face.fill(chrome, FRONT_VIEW, rim, [], 0, 0);
    return;
  }
  face.border(chrome, rim, [
    [0.006, 0.004, -40],
    [0.004, 0.0005, 0],
    [0.0015, 0.001, 40],
    [0, 0.004, 90],
    [0, 0.014, 90],
  ]);
  const glass = face.disc(FRONT_VIEW, lampX, yM, FOG_LAMP_M - 0.006);
  bowl(chrome, glass, 0.004, 0.034);
  stud(body.of('trim'), { x: lampX, y: yM, z: FOG_GLASS_Z_M + 0.036, nx: 0, ny: 0, nz: -1 }, 0.009, 0.02, 12);
  face.fill(body.of('lens'), FRONT_VIEW, glass, [], 0, 0.002);
}
