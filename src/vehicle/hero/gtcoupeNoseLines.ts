// 雙門四驅跑車車頭的線：引擎蓋前緣、頭燈、保險桿上的口子與下緣，都是照片上量的。只做右半邊。
import { slantChart, splitAt, upward } from './gtcoupeParts';
import { gtcoupeField } from './gtcoupeShape';
import { Skin, type FlatKnot, type Loop, type SurfaceLine } from './panels';
import {
  cornerWay,
  FRONT_VIEW,
  ramp,
  settle,
  SIDE_VIEW,
  softMax,
  TOP_VIEW,
  wallChart,
  type Chart,
  type Field,
  type SurfacePoint,
} from './surface';

/** 繞過車頭的角。 */
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.56, zM: -1.72 }, 0.3), 0.45);
/** 正對著頭燈看。 */
export const LAMP_VIEW = slantChart([0.5, 0.6, -1.6], [0.45, 0.35, -0.82], 0.5);

/** 保險桿下緣往外翻的檯面：從導風口底下斜出來，照得到天空；到中線的進氣口和輪拱收掉。 */
export const CHIN_LEDGE = { highYM: 0.281, outYM: 0.26, deepM: 0.02 } as const;

export const chinField: Field = (x, y, z) => {
  const field = gtcoupeField(x, y, z);
  if (y > 0.3 || z > -1.7 || x < 0.35) {
    return field;
  }
  const { highYM, outYM, deepM } = CHIN_LEDGE;
  const slope = (highYM - y) / (highYM - outYM);
  const step = softMax(0, slope, 0.12) - softMax(0, slope - 1, 0.12);
  return field - deepM * step * ramp((x - 0.35) / 0.08) * ramp((-1.7 - z) / 0.13);
};

export function noseLines(skin: Skin) {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  /** 量到的點拉到曲面上。 */
  const near = (x: number, y: number, z: number): SurfacePoint => settle(gtcoupeField, x, y, z);

  // 引擎蓋的前緣、頭燈的外框。
  const noseTop = skin.spot(FRONT_VIEW, 0, 0.724);
  const lampInTop = skin.spot(FRONT_VIEW, 0.413, 0.697);
  const lampInLow = skin.spot(FRONT_VIEW, 0.403, 0.593);
  const lampCorner = skin.spot(TOP_VIEW, 0.687, -1.93);
  const lampOutLow = skin.spot(SIDE_VIEW, -1.906, 0.604);
  const bonnetFront = line(FRONT_VIEW, noseTop, [0.2, 0.7185], [0.33, 0.7095], lampInTop);
  const lampTop = line(
    LAMP_VIEW,
    lampInTop,
    near(0.473, 0.71, -2.096),
    near(0.566, 0.7245, -2.05),
    near(0.64, 0.734, -1.995),
    lampCorner,
    near(0.731, 0.729, -1.878),
    near(0.757, 0.704, -1.867),
    near(0.771, 0.666, -1.875),
    lampOutLow,
  );
  const [lampTopIn, lampTopOut] = splitAt(lampTop, lampCorner);
  const lampSide = line(FRONT_VIEW, lampInTop, lampInLow);
  const lampBot = line(
    LAMP_VIEW,
    lampInLow,
    near(0.535, 0.596, -2.132),
    near(0.676, 0.5975, -2.042),
    near(0.744, 0.6, -1.967),
    lampOutLow,
  );

  // 保險桿上的口子。
  const grille = skin.loop(
    [
      line(FRONT_VIEW, [0, 0.676], [0.16, 0.671], [0.329, 0.657]),
      line(FRONT_VIEW, [0.329, 0.657], [0.356, 0.557]),
      line(FRONT_VIEW, [0.356, 0.557], [0.18, 0.5565], [0, 0.558]),
      line(FRONT_VIEW, [0, 0.558], [0, 0.676]),
    ],
    [0, 0.02, 0.012, 0],
  );
  const intake = skin.loop(
    [
      line(FRONT_VIEW, [0, 0.485], [0.146, 0.4825], [0.336, 0.4695]),
      line(FRONT_VIEW, [0.336, 0.4695], [0.3475, 0.268]),
      line(FRONT_VIEW, [0.3475, 0.268], [0.185, 0.269], [0, 0.272]),
      line(FRONT_VIEW, [0, 0.272], [0, 0.485]),
    ],
    [0, 0.018, 0.02, 0],
  );
  const box = (corners: readonly FlatKnot[], roundM: readonly number[]): Loop =>
    skin.loop(
      corners.map((corner, i) => line(FRONT_VIEW, corner, corners[(i + 1) % 4]!)),
      roundM,
    );
  const lipRear = skin.spot(SIDE_VIEW, -1.692, 0.247);
  const lipCentre = skin.spot(FRONT_VIEW, 0, 0.245);
  const chin = new Skin(chinField, skin.grain);
  const lip = chin.trace(NOSE_WALL, [
    lipRear,
    NOSE_WALL.flat(0.85, 0.248, -1.795),
    NOSE_WALL.flat(0.816, 0.248, -1.895),
    NOSE_WALL.flat(0.748, 0.246, -1.973),
    NOSE_WALL.flat(0.6, 0.245, -2.058),
    NOSE_WALL.flat(0.402, 0.245, -2.138),
    NOSE_WALL.flat(0.2, 0.245, -2.19),
    lipCentre,
  ]);

  return {
    noseTop,
    bonnetFront,
    lampCorner,
    lampTopIn,
    lampTopOut,
    lampSide,
    lampBot,
    lampOutLow,
    /** 保險桿的下緣，由輪拱往中線。 */
    lip,
    lipRear,
    grilleEdge: upward(grille),
    intakeEdge: upward(intake),
    openings: {
      grille,
      intake,
      lamp: skin.loop([lampTop, lampBot, lampSide], [0.008, 0.008, 0.014]),
      indicator: box(
        [
          [0.5745, 0.515],
          [0.7045, 0.5245],
          [0.7045, 0.4395],
          [0.5735, 0.4375],
        ],
        [0.012, 0.012, 0.014, 0.012],
      ),
      duct: box(
        [
          [0.402, 0.389],
          [0.7155, 0.393],
          [0.7165, 0.295],
          [0.404, 0.294],
        ],
        [0.004, 0.022, 0.014, 0.004],
      ),
    },
  };
}
