// 雙座轉子跑車車尾的開口：燈條上的燈窗與第三煞車燈、後保險桿的車牌凹槽、反光片（連著倒車燈）、側面的紅燈。右半邊。
import type { Point } from './bucket';
import type { FlatKnot, Loop, Skin } from './panels';
import { TAIL_WALL } from './rotaryLines';
import { rotaryField } from './rotaryShape';
import { REAR_VIEW, settle, SIDE_VIEW, type Chart } from './surface';

/** 倒車燈：反光片靠車牌那一頭的透明部分。 */
const CLEAR = { across: [0.4275, 0.5075], up: [0.4555, 0.4875], roundM: 0.0155 } as const;

export type RotaryTailLines = ReturnType<typeof rotaryTailLines>;

export function rotaryTailLines(skin: Skin) {
  const around = (chart: Chart, roundM: number | readonly number[], ...sides: readonly (readonly FlatKnot[])[]): Loop =>
    skin.loop(
      sides.map((side, i) => skin.trace(chart, [...side, sides[(i + 1) % sides.length]![0]!])),
      roundM,
    );
  /** 照片上量到的點在 TAIL_WALL 的哪裡。 */
  const on = (...points: readonly Point[]): FlatKnot[] =>
    points.map((point) => {
      const { x, y, z } = settle(rotaryField, ...point);
      return TAIL_WALL.flat(x, y, z) as FlatKnot;
    });
  return {
    /** 燈窗：外面那一頭圓，裡面那一頭跟著燈條往上收。 */
    window: around(
      TAIL_WALL,
      0,
      on([0.7046, 0.6951, 1.8836], [0.6988, 0.7137, 1.8836], [0.6831, 0.7358, 1.8864], [0.6527, 0.7569, 1.8953]),
      on([0.6191, 0.7688, 1.9065], [0.5785, 0.775, 1.9225], [0.5267, 0.7807, 1.9417], [0.441, 0.788, 1.9683]),
      on([0.3806, 0.7902, 1.9816], [0.3694, 0.7828, 1.9843], [0.3648, 0.77, 1.9841], [0.3666, 0.76, 1.9826]),
      on([0.3765, 0.7474, 1.9802], [0.3868, 0.726, 1.9796], [0.3989, 0.7041, 1.98], [0.4182, 0.6936, 1.9773]),
      on([0.4698, 0.6868, 1.9677], [0.5495, 0.6816, 1.9498], [0.6122, 0.6791, 1.933], [0.6524, 0.6796, 1.9188], [0.6824, 0.681, 1.9029]),
    ),
    highBrake: around(
      TAIL_WALL,
      [0, 0.003, 0.003, 0],
      on([0, 0.803, 2.024]),
      on([0.1364, 0.8, 2.0148]),
      on([0.1361, 0.8154, 2.0118]),
      on([0, 0.8196, 2.0213]),
    ),
    /** 車牌的凹槽：兩邊往下張開，下緣到凹槽的底碰到保險桿的地方為止。 */
    plate: around(
      REAR_VIEW,
      [0, 0.014, 0.014, 0],
      [[0, 0.334], [0.1, 0.336]],
      [[0.1855, 0.342], [0.179, 0.401], [0.1735, 0.46]],
      [[0.171, 0.507], [0.085, 0.509]],
      [[0, 0.5095]],
    ),
    reflector: around(
      REAR_VIEW,
      [0.009, 0, 0, 0],
      [[0.652, 0.485], [0.644, 0.498], [0.625, 0.502]],
      [[0.583, 0.503], [0.54, 0.502], [0.495, 0.502]],
      [[0.456, 0.502], [0.424, 0.497], [0.41, 0.487], [0.404, 0.47], [0.408, 0.454], [0.424, 0.448]],
      [[0.466, 0.447], [0.511, 0.445], [0.56, 0.447], [0.609, 0.452], [0.633, 0.461], [0.647, 0.475]],
    ),
    clear: skin.rect(REAR_VIEW, CLEAR.across, CLEAR.up, CLEAR.roundM),
    marker: around(
      SIDE_VIEW,
      0,
      [[1.606, 0.477], [1.683, 0.486]],
      [[1.738, 0.487], [1.753, 0.477], [1.739, 0.461]],
      [[1.681, 0.451], [1.625, 0.452], [1.605, 0.463]],
    ),
  };
}
