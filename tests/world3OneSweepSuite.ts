// 第 3 世界「一把停不進去」的掃描（比照第 4 世界，附拿掉擋路東西的對照組）。每一關幾千種開法，
// 分成幾個檔案跑（world3OneSweep*.test.ts）：一個檔案只用得到一個核心。
import { describe, expect, test } from 'vitest';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { cleanSweeps } from './sweeps';

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w3_*.json', {
  import: 'default',
  eager: true,
});

interface RawLevel {
  readonly start: { readonly pos: readonly [number, number, number]; readonly heading: number };
  readonly obstacles: readonly { readonly type: string; readonly pos: readonly [number, number, number] }[];
}

type Change = (raw: RawLevel) => RawLevel;

/** 同一關改掉一點東西：起點換到車道上，或是拿掉擋路的。 */
function changed(id: string, what: string, change: Change): LevelDefinition {
  return parseLevel(change(RAW_FILES[`../src/levels/${id}.json`] as RawLevel), `${id}（${what}）`);
}

const startAt = (x: number, z: number, heading: number): Change => (raw) => ({ ...raw, start: { pos: [x, 0, z], heading } });
const without = (x: number, z: number): Change => (raw) => ({ ...raw, obstacles: raw.obstacles.filter(({ pos }) => pos[0] !== x || pos[2] !== z) });

interface Sweeps {
  readonly id: string;
  /** 從哪裡開始掃；不給 = 關卡的起點。 */
  readonly from?: Change;
  /** 直走多遠之後才轉（英尺）：從 first 開始，每 1 ft 掃一次，共 31 種。 */
  readonly first: number;
  /** 對照組改掉什麼：改掉之後同一套掃描找得到零碰撞的一把（掃描本身沒有把解漏掉）。 */
  readonly control: string;
  readonly change: Change;
}

const asBuilt: Change = (raw) => raw;

const LEVELS: readonly Sweeps[] = [
  // 死路盡頭緊貼著牆的車位：車頭一把轉進去，外側的車頭角會多甩出去幾英尺，一定掃到車位旁邊那道厚牆。
  // 對照組從走道的另一側進場（轉彎的空間最大），再拿掉那道牆。
  {
    id: 'w3_l03',
    first: 28,
    control: '從走道左側進場、拿掉車位旁邊的牆',
    change: (raw) => without(18.5, -28.25)(startAt(-5.5, raw.start.pos[2], raw.start.heading)(raw)),
  },
  // 木柱後面的車位：從北邊的車道右轉進去，車頭過得了皮卡，車身就掃到格子口的木柱。
  { id: 'w3_l04', from: startAt(32, -34.5, 270), first: 0, control: '拿掉格子口的木柱', change: without(10, -51) },
  // 坡道口對面的車位：走道只有 18 ft，車頭往左轉進去，外側一定掃到樓梯間；要借坡道調頭。
  { id: 'w3_l06', first: 0, control: '拿掉樓梯間', change: (raw) => ({ ...raw, obstacles: raw.obstacles.filter(({ type, pos: [x, , z] }) => type !== 'wall' || x < 5 || x > 20 || z > -40) }) },
];

/** 這幾關的掃描。 */
export function oneSweepNeverParks(ids: readonly string[]): void {
  describe('一把停不進去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或停不進格子', () => {
    for (const { id, from = asBuilt, first, control, change } of LEVELS.filter((level) => ids.includes(level.id))) {
      const straightsFt = Array.from({ length: 31 }, (_, index) => first + index);

      test(`${id}：沒有任何一把能零碰撞停妥`, () => {
        expect(cleanSweeps(changed(id, '掃描的起點', from), straightsFt)).toEqual([]);
      });

      test(`${id} 的對照組（${control}）：一把就停得進去`, () => {
        expect(cleanSweeps(changed(id, '對照組', (raw) => change(from(raw))), straightsFt).length).toBeGreaterThan(0);
      });
    }

    test.runIf(ids.includes('w3_l03'))('w3_l03 就算先靠到走道左側再轉（牆還在）：還是沒有任何一把能停妥', () => {
      const wide = changed('w3_l03', '走道左側', (raw) => startAt(-5.5, raw.start.pos[2], raw.start.heading)(raw));
      expect(cleanSweeps(wide, Array.from({ length: 31 }, (_, index) => 28 + index))).toEqual([]);
    });
  });
}
