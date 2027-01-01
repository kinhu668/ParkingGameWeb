// 雙座轉子跑車側面板子上的開口：側窗的玻璃、前輪後面的出風口、油箱蓋。只做右半邊。
import type { Skin, FlatKnot, SurfaceLine } from './panels';
import { SIDE_VIEW } from './surface';

export function rotaryOpenings(skin: Skin) {
  const line = (...knots: readonly FlatKnot[]): SurfaceLine => skin.trace(SIDE_VIEW, knots);

  // 側窗的玻璃：上緣的黑框比下緣寬，前面一塊三角形、後面一塊藏著門把的都是黑的塑膠。
  const glassFrontLow: FlatKnot = [-0.214, 0.8165];
  const glassFrontTop: FlatKnot = [-0.188, 0.925];
  const glassRearTop: FlatKnot = [0.634, 1.041];
  const glassRearLow: FlatKnot = [0.573, 0.8585];
  const sideGlass = skin.loop(
    [
      line(glassFrontLow, [-0.11, 0.8175], [0.04, 0.8205], [0.2, 0.827], [0.315, 0.833], [0.414, 0.8405], [0.51, 0.851], glassRearLow),
      line(glassRearLow, [0.595, 0.912], [0.62, 0.975], glassRearTop),
      line(
        glassFrontTop,
        [-0.107, 0.975],
        [-0.03, 1.019],
        [0.035, 1.053],
        [0.09, 1.0765],
        [0.157, 1.0975],
        [0.23, 1.111],
        [0.305, 1.116],
        [0.38, 1.116],
        [0.45, 1.111],
        [0.51, 1.1015],
        [0.565, 1.084],
        glassRearTop,
      ),
      line(glassFrontTop, glassFrontLow),
    ],
    [0.012, 0.01, 0.014, 0.008],
  );

  // 前輪後面的出風口：一片 D 字形的飾板，前半是往外包的唇，後半是斜斜凹進去的口。
  const insertTop: FlatKnot = [-0.686, 0.483];
  const insertLow: FlatKnot = [-0.598, 0.274];
  const insert = skin.loop(
    [
      line(
        insertTop,
        [-0.72, 0.487],
        [-0.757, 0.481],
        [-0.787, 0.46],
        [-0.797, 0.43],
        [-0.79, 0.394],
        [-0.773, 0.353],
        [-0.746, 0.316],
        [-0.704, 0.278],
        [-0.662, 0.258],
        [-0.624, 0.256],
        insertLow,
      ),
      line(insertLow, [-0.609, 0.308], [-0.634, 0.342], [-0.655, 0.384], [-0.668, 0.43], insertTop),
    ],
    0.012,
  );
  const ventTop: FlatKnot = [-0.7, 0.468];
  const ventLow: FlatKnot = [-0.626, 0.277];
  const vent = skin.loop(
    [
      line(ventTop, [-0.744, 0.4685], [-0.763, 0.453], [-0.7675, 0.43], [-0.763, 0.397], [-0.747, 0.353], [-0.722, 0.317], [-0.684, 0.284], [-0.652, 0.2705], ventLow),
      line(ventLow, [-0.624, 0.309], [-0.646, 0.344], [-0.666, 0.384], [-0.68, 0.43], ventTop),
    ],
    0.01,
  );
  const fuelLid = skin.loop(
    Array.from({ length: 4 }, (_, i) =>
      line(
        ...[0, 1, 2, 3].map((k): FlatKnot => {
          const angle = ((i + k / 3) * Math.PI) / 2;
          return [1.541 + 0.069 * Math.cos(angle), 0.64 + 0.073 * Math.sin(angle)];
        }),
      ),
    ),
    0,
  );

  return { sideGlass, insert, vent, fuelLid };
}
