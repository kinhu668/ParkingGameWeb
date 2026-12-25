// 三門掀背車的車頭：水箱罩、保險桿上的開口與導風口、透明燈罩的頭燈、下擾流。右半邊。
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl } from './fittings';
import { DUCT, hothatchBumperField, hothatchChinField } from './hothatchAddons';
import { GAP_M, LAMP_WRAP, NOSE_WRAP, type HothatchLines } from './hothatchPanels';
import { apron } from './hothatchParts';
import { Skin, type FlatKnot, type Loop, type SurfaceLine } from './panels';
import { blob, pathOf, slab, sweep } from './parts';
import { FRONT_VIEW, SIDE_VIEW, type Field } from './surface';

/** 水箱罩、保險桿開口的側壁是車身色的，折進去多深；裡面的黑洞再多深。 */
const GRILLE_WALL_M = 0.03;
const INTAKE_WALL_M = 0.045;
const HOLE_M = 0.07;
/** 水箱罩的網子：45° 交叉的細條，間距。 */
const MESH_PITCH_M = 0.014;
/** 導風口盡頭的黑縫多深。 */
const SLOT_M = 0.055;
/** 頭燈裡面那片灰色的面罩離燈罩多深。 */
const MASK_M = 0.02;

export function buildHothatchNose(
  skin: Skin,
  lines: HothatchLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  buildGrille(skin, lines, body);
  buildBumper(skin, lines, body);
  buildHeadlamp(skin, lines, body, lampsOn);
  buildChin(new Skin(hothatchChinField, skin.grain), lines, body);
}

/** 正對車頭量的一圈角，中線那一邊也算；rounds 是每個角的圓角。 */
function frontLoop(
  skin: Skin,
  corners: readonly FlatKnot[],
  rounds: number | readonly number[],
): Loop {
  return skin.loop(
    corners.map((corner, i) => skin.trace(FRONT_VIEW, [corner, corners[(i + 1) % corners.length]!])),
    rounds,
  );
}

function buildGrille(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const dark = body.of('dark');
  const slot = frontLoop(
    skin,
    [
      [0, 0.5325],
      [0.284, 0.5525],
      [0.324, 0.602],
      [0, 0.5975],
    ],
    [0, 0.014, 0.004, 0],
  );
  skin.panel(body.of('paint'), dark, FRONT_VIEW, lines.grille, [{ loop: slot, edge: GRILLE_WALL_M }], GAP_M);
  skin.recess(dark, FRONT_VIEW, slot, GRILLE_WALL_M, GRILLE_WALL_M + HOLE_M);
  if (!skin.fine) {
    return;
  }
  const wire = slab(0.0028, 0.003, 0, 0);
  const [low, high] = [0.533, 0.603];
  const at = (x: number, y: number): Point => [x, y, skin.spot(FRONT_VIEW, Math.max(x, 0), y).z + 0.03];
  for (let x = low - high; x < 0.325; x += MESH_PITCH_M) {
    const far = x + high - low;
    sweep(body.of('trim'), pathOf([at(x, low), at(far, high)], [0, 0, -1]), () => wire);
    sweep(body.of('trim'), pathOf([at(far, low), at(x, high)], [0, 0, -1]), () => wire);
  }
}

function buildBumper(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const dark = body.of('dark');
  const intake = frontLoop(
    skin,
    [
      [0, 0.251],
      [0.363, 0.249],
      [0.3745, 0.345],
      [0.3695, 0.394],
      [0, 0.3945],
    ],
    [0, 0.018, 0.02, 0.012, 0],
  );
  // 導風口盡頭的黑縫。靠中間那一邊開在導風口的底上，上下斜著切過那兩道斜面，其他的邊在車身的表面。
  const { topYM, topEdgeM, lowYM, lowEdgeM } = DUCT;
  const slot: FlatKnot[] = [
    [0.612, lowYM(0.612) + lowEdgeM],
    [0.634, lowYM(0.634) - 0.002],
    [0.673, lowYM(0.673) - 0.002],
    [0.687, topYM + 0.002],
    [0.634, topYM + 0.002],
    [0.612, topYM - topEdgeM],
  ];
  // 遠看只有黑縫看得出來，導風口就不挖。
  const scooped = skin.fine ? new Skin(hothatchBumperField, skin.grain) : skin;
  const slotRing = frontLoop(scooped, slot, [0, 0, 0.012, 0.014, 0, 0]);
  /** 斜面的摺線：每道斜面的頭、中、尾各一條。 */
  const folds = [0, 0.5, 1].flatMap((share) => [
    scooped.trace(FRONT_VIEW, [
      [0.386, topYM - share * topEdgeM],
      [0.66, topYM - share * topEdgeM],
    ]),
    scooped.trace(
      FRONT_VIEW,
      [0.386, 0.5, 0.56, 0.61, 0.66].map((x) => [x, lowYM(x) + share * lowEdgeM] as const),
    ),
  ]);
  scooped.panel(
    body.of('paint'),
    dark,
    NOSE_WRAP,
    lines.frontBumper,
    [
      { loop: intake, edge: INTAKE_WALL_M },
      { loop: slotRing, edge: 0.003 },
    ],
    GAP_M,
    folds,
  );
  skin.recess(dark, FRONT_VIEW, intake, INTAKE_WALL_M, INTAKE_WALL_M + HOLE_M);
  bowl(dark, ahead(slotRing, 0.0025, 0.003), 0, SLOT_M);
  if (skin.fine) {
    // 開口裡三條橫的葉片。
    const blade = slab(0.03, 0.007, 0.002, 1);
    for (const y of [0.285, 0.32, 0.355]) {
      const across = [0, 0.13, 0.26, 0.372].map((x): Point => [
        x,
        y,
        skin.spot(FRONT_VIEW, x, y).z + 0.075,
      ]);
      sweep(body.of('trim'), pathOf(across, [0, 1, 0]), () => blade);
    }
  }
}

/**
 * 頭燈：整片透明的燈罩，裡面是霧灰的面罩（鏡面的話整片都是天空的藍），內側淺、外側深；
 * 近光的大反光碗、一個黑色的橢圓孔、外側的小燈室與琥珀色燈泡。開了燈兩個碗都在發光。
 */
function buildHeadlamp(
  skin: Skin,
  { headlamp }: HothatchLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const line = (...knots: FlatKnot[]): SurfaceLine => skin.trace(LAMP_WRAP, knots);
  const main = skin.loop(
    [
      line([0.5, 0.522], [0.657, 0.527]),
      line([0.657, 0.527], [0.724, 0.643]),
      line([0.724, 0.643], [0.64, 0.644], [0.58, 0.634], [0.53, 0.617]),
      line([0.53, 0.617], [0.496, 0.585], [0.484, 0.552], [0.5, 0.522]),
    ],
    [0.012, 0.012, 0.012, 0.016],
  );
  const side = skin.loop(
    [
      line([0.742, 0.534], [0.836, 0.544]),
      line([0.836, 0.544], [0.852, 0.61]),
      line([0.852, 0.61], [0.8, 0.638], [0.772, 0.639]),
      line([0.772, 0.639], [0.742, 0.534]),
    ],
    [0.014, 0.018, 0.018, 0.014],
  );
  const outer = skin.loop(
    [
      line([0.662, 0.5235], [0.75, 0.527], [0.8, 0.5295], [0.842, 0.538]),
      line([0.842, 0.538], [0.856, 0.57], [0.861, 0.61]),
      line([0.861, 0.61], [0.846, 0.633], [0.815, 0.645], [0.737, 0.6555]),
      line([0.737, 0.6555], [0.662, 0.5235]),
    ],
    [0.004, 0.012, 0.016, 0.004],
  );
  const { fine } = skin;
  const depthM = fine ? MASK_M : 0.004;
  const mask = body.of('headliner');
  const white = body.of('headlight');
  const facets = [white, lampsOn ? white : body.of('chrome')] as const;
  const oval = skin.rect(LAMP_WRAP, [0.701, 0.737], [0.548, 0.602], 0.018);
  skin.fill(mask, LAMP_WRAP, headlamp, [main, outer], [fine ? 0.004 : 0, 0, 0], depthM);
  skin.fill(body.of('cabinTrim'), LAMP_WRAP, outer, fine ? [oval, side] : [side], 0, depthM);
  facetBowl(facets, ahead(main, depthM, 0), 0.055, fine ? 5 : 2);
  facetBowl(facets, ahead(side, depthM, 0), 0.045, fine ? 5 : 2);
  if (!fine) {
    return;
  }
  bowl(body.of('dark'), ahead(oval, MASK_M, 0), 0, 0.02);
  skin.border(body.of('trim'), headlamp, [
    [0.006, 0.0015, 0],
    [0.0015, 0.0005, 10],
    [0, 0.003, 90],
    [0, 0.014, 90],
  ]);
  skin.border(mask, headlamp, [
    [0.004, MASK_M, -90],
    [0.004, 0.0015, -90],
  ]);
  for (const [bucket, u, v, half] of [
    [facets[1], 0.64, 0.59, [0.011, 0.011, 0.014]],
    [body.of('indicator'), 0.796, 0.592, [0.012, 0.009, 0.014]],
  ] as const) {
    const { x, y, z, nx, ny, nz } = skin.spot(LAMP_WRAP, u, v);
    const bulb: Point = [x - 0.045 * nx, y - 0.045 * ny, z - 0.045 * nz];
    const pill: Field = (px, py, pz) =>
      (Math.hypot((px - bulb[0]) / half[0], (py - bulb[1]) / half[1], (pz - bulb[2]) / half[2]) - 1) *
      half[1];
    blob(bucket, pill, bulb, half, 4);
  }
  skin.fill(body.of('lens'), LAMP_WRAP, headlamp, [], 0.004, 0.001);
}

/** 多面反光碗的花樣：靠車頭中線那一大瓣是鏡面，其餘是白的，下半每隔 everyRad 夾一條細的鏡面。 */
const FACETS = { wideRad: 0.36, everyRad: Math.PI / 6.5, share: 0.36, stepRad: 0.12 } as const;

/**
 * 朝正前方的多面反光碗（opening 是 ahead 給的）：拋物面，一瓣一瓣用兩種材質。
 * 白的像照到天空的那幾面，鏡面的才有倒影，整個碗看起來才是銀色的。
 */
function facetBowl(
  [white, mirror]: readonly [Bucket, Bucket],
  opening: Loop,
  depthM: number,
  rings: number,
): void {
  const count = opening.length;
  const [cx, cy, cz] = (['x', 'y', 'z'] as const).map(
    (axis) => opening.reduce((sum, { at }) => sum + at[axis], 0) / count,
  ) as [number, number, number];
  /** 從碗底看，(x, y) 在哪個方向；0 是車頭中線那一邊。 */
  const turnOf = (x: number, y: number): number => Math.atan2(y - cy, cx - x);
  // 開口的直線上點很少，照角度補幾個，細的那幾瓣才切得出來。
  const ring = opening.flatMap(({ at }, i): Point[] => {
    const next = opening[(i + 1) % count]!.at;
    // 兩倍的半角正弦：跨過 ±180° 的那一段也量得對。
    const turn = 2 * Math.sin((turnOf(next.x, next.y) - turnOf(at.x, at.y)) / 2);
    const steps = Math.ceil(Math.abs(turn) / FACETS.stepRad);
    return Array.from({ length: steps }, (_, k) => {
      const share = k / steps;
      return [
        at.x + (next.x - at.x) * share,
        at.y + (next.y - at.y) * share,
        at.z + (next.z - at.z) * share,
      ];
    });
  });
  ring.forEach((from, i) => {
    const to = ring[(i + 1) % ring.length]!;
    const turn = turnOf((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    const streak = turn < 0 && (-turn / FACETS.everyRad) % 1 < FACETS.share;
    const bucket = Math.abs(turn) < FACETS.wideRad || streak ? mirror : white;
    const [here, next] = [from, to].map(([x, y, z]) => {
      const [dx, dy, dz] = [x - cx, y - cy, z - cz];
      const steep = (2 * depthM) / (dx * dx + dy * dy + dz * dz);
      return Array.from({ length: rings + 1 }, (_, k) => {
        const share = 1 - k / rings;
        const slope = steep * share;
        return bucket.vertex(
          cx + dx * share,
          cy + dy * share,
          cz + dz * share + depthM * (1 - share * share),
          -dx * slope,
          -dy * slope,
          -1 - dz * slope,
        );
      });
    }) as [number[], number[]];
    for (let k = 0; k < rings; k += 1) {
      bucket.quad(here[k]!, next[k]!, next[k + 1]!, here[k + 1]!);
    }
  });
}

/** 一圈開口往裡沉 sinkM、往外放大 growM，整圈改成朝正前方：碗才會往前開，不是往車角外面開。 */
function ahead(opening: Loop, sinkM: number, growM: number): Loop {
  return opening.map((edge) => {
    const { x, y, z, nx, ny, nz } = edge.at;
    const at = {
      x: x - nx * sinkM - edge.inX * growM,
      y: y - ny * sinkM - edge.inY * growM,
      z: z - nz * sinkM - edge.inZ * growM,
      nx: 0,
      ny: 0,
      nz: -1,
    };
    return { ...edge, at };
  });
}

/** 下擾流：中間一段離地高一點，兩端到輪拱為止。 */
function buildChin(skin: Skin, { chin }: HothatchLines, body: Buckets<HeroPart>): void {
  const top = chin[0]!;
  const middle = chin.at(-1)!;
  const corner = skin.spot(SIDE_VIEW, -1.588, 0.17);
  const low = skin.spot(FRONT_VIEW, 0, 0.181);
  const outline = skin.loop(
    [
      chin,
      skin.trace(SIDE_VIEW, [top, corner]),
      skin.trace(NOSE_WRAP, [
        corner,
        ...(
          [
            [0.76, 0.164],
            [0.6, 0.161],
            [0.43, 0.162],
            [0.33, 0.174],
            [0.24, 0.18],
          ] as const
        ).map(([x, y]) => skin.spot(FRONT_VIEW, x, y)),
        low,
      ]),
      skin.trace(FRONT_VIEW, [low, middle]),
    ],
    [0, 0, 0.004, 0],
  );
  apron(skin, body.of('paint'), NOSE_WRAP, outline, 0.02);
}
