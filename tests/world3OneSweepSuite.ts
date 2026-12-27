// 第 3 世界各關「一把停不進去」的掃描（比照第 4 世界，附拿掉擋路東西的對照組）。每一關幾千種開法，
// 分成幾個檔案跑（world3OneSweep*.test.ts）：一個檔案只用得到一個核心。
import { describe, expect, test } from 'vitest';
import { levelById } from '../src/level/levelCatalog';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { cleanSweeps } from './sweeps';

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w3_*.json', {
  import: 'default',
  eager: true,
});

interface RawObstacle {
  readonly type: string;
  readonly pos: readonly [number, number, number];
  readonly model?: string;
}

interface RawLevel {
  readonly start: { readonly pos: readonly [number, number, number]; readonly heading: number };
  readonly bounds: { readonly min: readonly [number, number]; readonly max: readonly [number, number] };
  readonly obstacles: readonly RawObstacle[];
}

/** 對照組：同一關改掉擋路的東西。 */
function control(id: string, change: (raw: RawLevel) => RawLevel): LevelDefinition {
  return parseLevel(change(RAW_FILES[`../src/levels/${id}.json`] as RawLevel), `${id}（對照組）`);
}

/** 這幾關的掃描。 */
export function oneSweepNeverParks(ids: readonly string[]): void {
  describe('一把停不進去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或停不進格子', () => {
    /** w3_l02：轉得進去的直走距離只有 1 ft 多寬，每 1 ft 掃一次。 */
    const SIDE_BAY_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => index);

    /** w3_l03 的目標在起點前方 58 ft 的死路盡頭：直走的距離要掃到那裡。 */
    const DEAD_END_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 28 + index);

    /** w3_l04 的目標在起點前方 38 ft 的轉角。 */
    const CORNER_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 10 + index);

    /** w3_l05 的目標在上半層，起點前方 70 ft。 */
    const UPPER_DECK_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 45 + index);

    /** w3_l06 的目標在起點前方 16 ft，正對坡道口。 */
    const RAMP_MOUTH_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => index);

    /** w3_l03 從走道左側（離目標最遠的一側，快要貼著停好的車）進場。 */
    const wideApproach = (raw: RawLevel): RawLevel => ({
      ...raw,
      start: { ...raw.start, pos: [-5.5, raw.start.pos[1], raw.start.pos[2]] },
    });

    /** 每一關的對照組改掉什麼：改掉之後同一套掃描找得到零碰撞的一把（掃描本身沒有把解漏掉）。 */
    const CONTROLS: readonly (readonly [string, string, (raw: RawLevel) => RawLevel, (readonly number[])?])[] = [
      // 18 ft 走道旁的小車位：車頭一把轉進去，外側的車頭角一定掃到塞在隔壁小車位裡的大休旅。
      [
        'w3_l02',
        '拿掉隔壁小車位裡的大休旅',
        (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.model !== 'suv') }),
        SIDE_BAY_STRAIGHTS_FT,
      ],
      // 死路盡頭緊貼著牆的車位：車頭一把轉進去，外側的車頭角會多甩出去幾英尺，一定掃到車位旁邊那道厚牆。
      // 對照組從走道的另一側進場（轉彎的空間最大），再拿掉那道牆。
      [
        'w3_l03',
        '從走道左側進場、拿掉車位旁邊的牆',
        (raw) => ({ ...wideApproach(raw), obstacles: raw.obstacles.filter(({ pos: [x, , z] }) => !(x === 18.5 && z === -28.25)) }),
        DEAD_END_STRAIGHTS_FT,
      ],
      // 轉角的車位：車頭一把轉進去，外側的車頭角一定掃到立在入口外側那一角的柱子。
      [
        'w3_l04',
        '拿掉入口那一角的柱子',
        (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.pos[0] !== 20) }),
        CORNER_STRAIGHTS_FT,
      ],
      // 坡道在起點的左前方：直走會撞上坡道旁的矮牆，要先靠過去對正才上得了坡。
      [
        'w3_l05',
        '起點就對正坡道',
        (raw) => ({ ...raw, start: { ...raw.start, pos: [0, 0, raw.start.pos[2]] } }),
        UPPER_DECK_STRAIGHTS_FT,
      ],
      // 坡道口對面的車位：14 ft 的走道太窄，車頭一把轉進去一定掃到入口那一角的柱子；要借坡道調頭。
      [
        'w3_l06',
        '拿掉入口那一角的柱子',
        (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.pos[0] !== 5.5) }),
        RAMP_MOUTH_STRAIGHTS_FT,
      ],
    ];

    for (const [id, what, change, straightsFt] of CONTROLS.filter(([id]) => ids.includes(id))) {
      test(`${id}：沒有任何一把能零碰撞停妥`, () => {
        const level = levelById(id);
        expect(level).toBeDefined();
        expect(level === undefined ? [] : cleanSweeps(level, straightsFt)).toEqual([]);
      });

      test(`${id} 的對照組（${what}）：一把就停得進去`, () => {
        expect(cleanSweeps(control(id, change), straightsFt).length).toBeGreaterThan(0);
      });
    }

    test.runIf(ids.includes('w3_l03'))('w3_l03 就算先靠到走道左側再轉（底牆還在）：還是沒有任何一把能停妥', () => {
      expect(cleanSweeps(control('w3_l03', wideApproach), DEAD_END_STRAIGHTS_FT)).toEqual([]);
    });
  });
}
