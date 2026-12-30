// 街道本身就能開的關：街廓的路緣、溝緣與人行道，跟著同一條路線走（街角的圓弧、外推的路口、斜著收進來的車格）；
// 坡道與車道開口那裡，路緣和鋪面一起降到路面。人行道上的花圃與樹穴也在這裡。單位是英尺。
import { Vector2, type BufferGeometry } from 'three';
import { CURB_BACK_FT, type BlockPlan, type CurbRun, type SitePlan } from '../sites/sitePlan';
import { CURB_PAINTS, curbProfile, fillOutline, insetLine, sweepProfile, type ProfilePoint } from './curbs';
import { CURB_FLUSH_FT, CURB_HEIGHT_FT, drapeCurb, traceCurb, type CurbPoint, type CurbSample } from '../sites/curbPath';
import { CONCRETE, paveOutline } from './paving';
import { STREET_GUTTER, type GroundParts } from './siteStreet';
import { rampCuts, walkHeight } from '../sites/walkRamps';

/** 伸縮縫的間距（路緣 10 ft、人行道 5 ft 見方）。 */
const CURB_JOINT_FT = 10;
const WALK_JOINT_FT = 5;

/** 花圃與樹穴的矮邊：4 吋寬、比人行道高 2 吋多；土比邊低一點。 */
const EDGE = { width: 0.33, rise: 0.2, soil: 0.13 } as const;

/** 人行道上的樹穴：四尺見方（走向同花圃，從上面看逆時針）。 */
export const treePits = ({ trees }: SitePlan): CurbPoint[][] =>
  trees
    .filter(({ pit }) => pit === true)
    .map(({ x, z }) => ([[-2, -2], [-2, 2], [2, 2], [2, -2]] as const).map(([dx, dz]) => ({ x: x + dx, z: z + dz, radius: 0 })));

/** 街廓的一段路緣，高度跟著坡道。 */
export function blockCurb({ ramps }: SitePlan, { points }: CurbRun, jointFt?: number): CurbSample[] {
  const { breaksX, breaksZ } = rampCuts(ramps);
  return drapeCurb(traceCurb(points, jointFt === undefined ? {} : { jointFt }), (x, z) => walkHeight(ramps, x, z), breaksX, breaksZ);
}

/** 降到跟路面齊平的地方（坡道底、車道開口）不漆：漆的與沒漆的各切成一段一段。 */
function splitPaint(samples: readonly CurbSample[]): { readonly painted: CurbSample[][]; readonly bare: CurbSample[][] } {
  const [painted, bare]: [CurbSample[][], CurbSample[][]] = [[], []];
  let last: CurbSample[][] | undefined;
  samples.slice(1).forEach((to, index) => {
    const from = samples[index] ?? to;
    const spans = Math.max(from.height, to.height) > CURB_FLUSH_FT + 0.01 ? painted : bare;
    if (spans === last) {
      spans.at(-1)?.push(to);
    } else {
      spans.push([from, to]);
    }
    last = spans;
  });
  return { painted, bare };
}

/** 人行道的外框：路緣的背面走一趟，再從背後繞回來。 */
function walkOutline(plan: SitePlan, { curbs, back = [] }: BlockPlan): Vector2[] {
  return [...curbs.flatMap((run) => insetLine(blockCurb(plan, run), CURB_BACK_FT)), ...back.map(({ x, z }) => new Vector2(x, z))];
}

const EDGE_PROFILE: readonly (readonly ProfilePoint[])[] = (
  [
    [[0, 0], [0, EDGE.rise]],
    [[0, EDGE.rise], [EDGE.width, EDGE.rise]],
    [[EDGE.width, EDGE.rise], [EDGE.width, 0]],
  ] as const
).map((strip) => strip.map(([inFt, y]) => ({ inFt, rise: 1, y, color: CONCRETE })));

export function createBlockParts(plan: SitePlan, mulchColor: number): GroundParts {
  const { blocks, planters, ramps } = plan;
  const heightAt = (x: number, z: number): number => walkHeight(ramps, x, z);
  const curb = curbProfile(CONCRETE);
  const concrete: BufferGeometry[] = [];
  const paintedCurbs: BufferGeometry[] = [];
  for (const block of blocks) {
    // 島的路緣直接立在柏油上，沒有溝緣。
    const gutter = block.back === undefined ? [] : [STREET_GUTTER];
    for (const run of block.curbs) {
      const samples = blockCurb(plan, run, CURB_JOINT_FT);
      const { paint } = run;
      if (paint === 'plain') {
        concrete.push(sweepProfile(samples, [...gutter, ...curb]));
        continue;
      }
      const { painted, bare } = splitPaint(samples);
      concrete.push(...gutter.map((strip) => sweepProfile(samples, [strip])), ...bare.map((span) => sweepProfile(span, curb)));
      paintedCurbs.push(...painted.map((span) => sweepProfile(span, curbProfile(CURB_PAINTS[paint]))));
    }
    // 只切這個街廓自己的坡道：別的街廓的切點會把整條人行道切碎。
    const outline = walkOutline(plan, block);
    const own = ramps.filter(({ x, z }) => outline.some((point) => Math.hypot(point.x - x, point.y - z) < WALK_JOINT_FT));
    concrete.push(paveOutline(outline, { heightAt, jointX: WALK_JOINT_FT, jointZ: WALK_JOINT_FT, ...rampCuts(own) }));
  }
  const loops = [...planters, ...treePits(plan)].map((outline) => traceCurb(outline, { closed: true }));
  return {
    concrete: [...concrete, ...loops.map((loop) => sweepProfile(loop, EDGE_PROFILE))],
    paintedCurbs,
    mulch: loops.map((loop) => fillOutline(insetLine(loop, EDGE.width), CURB_HEIGHT_FT + EDGE.soil, mulchColor)),
    paint: [],
    groundCover: [],
  };
}
