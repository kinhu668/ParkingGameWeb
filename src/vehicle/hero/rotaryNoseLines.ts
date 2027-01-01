// 雙座轉子跑車的前保險桿：車牌的底座，以及燈、中央的大嘴、兩側進氣口的外框。右半邊。
import { slantChart } from './gtcoupeParts';
import { Skin, type FlatKnot, type Loop } from './panels';
import { rotaryField } from './rotaryShape';
import { FRONT_VIEW, softMax, softMin, type Field } from './surface';

/** 車牌的底座：和車身同色、從保險桿凸出來的方台，兩旁微微攤開；下緣就是大嘴的上緣。 */
const PLINTH = { halfXM: 0.173, topYM: 0.503, lowYM: 0.34, faceZM: -2.084, flare: 0.3 } as const;
/** 正面上方兩個角、正面四周的稜的圓角，和腳邊接到保險桿的凹圓角多寬。 */
const PLINTH_CORNER_M = 0.034;
const PLINTH_EDGE_M = 0.014;
const PLINTH_FOOT_M = 0.02;

export const rotaryBumperField: Field = (x, y, z) => {
  const field = rotaryField(x, y, z);
  const { halfXM, topYM, lowYM, faceZM, flare } = PLINTH;
  const behind = z - faceZM;
  if (x > 0.32 || y > 0.56 || behind > 0.16) {
    return field;
  }
  const side = (x - halfXM - flare * behind) / Math.hypot(1, flare);
  const block = softMax(softMax(side, y - topYM - 0.06 * behind, PLINTH_CORNER_M), -behind, PLINTH_EDGE_M);
  return softMin(field, Math.max(block, lowYM - y), PLINTH_FOOT_M);
};

/** 正對著複合燈看：同時朝前、朝外、微微朝上。 */
export const LAMP_VIEW = slantChart([0.435, 0.455, -1.535], [0.4, 0.05, -0.915], 0.4);

export type RotaryNoseLines = ReturnType<typeof rotaryNoseLines>;

/** cover 是連著車牌底座的保險桿。 */
export function rotaryNoseLines(cover: Skin) {
  const line = (...knots: readonly FlatKnot[]) => cover.trace(FRONT_VIEW, knots);
  const closed = (roundM: readonly number[], ...sides: readonly (readonly FlatKnot[])[]): Loop =>
    cover.loop(
      sides.map((side, i) => line(...side, sides[(i + 1) % sides.length]![0]!)),
      roundM,
    );
  return {
    /** 複合燈：裡面那一頭尖、外面那一頭寬。 */
    lamp: closed(
      [0.014, 0.018, 0.02],
      [[0.453, 0.4205], [0.51, 0.4215], [0.59, 0.4275], [0.655, 0.436], [0.7, 0.45]],
      [[0.7345, 0.4935]],
      [[0.7275, 0.5165], [0.69, 0.519], [0.645, 0.518], [0.59, 0.512], [0.545, 0.4995], [0.505, 0.4805], [0.474, 0.4535]],
    ),
    /** 中央的大嘴：上緣被車牌的底座蓋掉一截。 */
    mouth: cover.loop(
      [
        line([0, 0.361], [0.18, 0.361], [0.343, 0.36]),
        line([0.343, 0.36], [0.346, 0.325], [0.342, 0.292], [0.329, 0.262], [0.3, 0.241]),
        line([0.3, 0.241], [0.25, 0.232], [0.17, 0.2275], [0.08, 0.226], [0, 0.226]),
        line([0, 0.226], [0, 0.361]),
      ],
      [0, 0.022, 0.03, 0],
    ),
    /** 兩側的進氣口。 */
    intake: closed(
      [0.02, 0.022, 0.03, 0.03],
      [[0.452, 0.344], [0.53, 0.3555], [0.61, 0.362]],
      [[0.712, 0.3665], [0.7155, 0.32], [0.709, 0.28]],
      [[0.688, 0.24], [0.63, 0.2245], [0.54, 0.2175]],
      [[0.424, 0.2135], [0.4305, 0.26], [0.4405, 0.305]],
    ),
  };
}
