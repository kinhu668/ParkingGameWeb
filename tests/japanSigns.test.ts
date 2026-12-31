// 日本世界的招牌（src/props/japanSigns.ts）：排進大圖、分成網格、寫字；還有店名一律虛構。
import { MeshBasicMaterial, SphereGeometry, type Mesh } from 'three';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ftToM } from '../src/core/units';
import { createSigns, flat, packRegions, write, type Pen, type SignFace, type SignPainter } from '../src/props/japanSigns';

const DAY = { detail: 'high', lampsLit: false } as const;
const NIGHT = { detail: 'high', lampsLit: true } as const;
const red: SignPainter = (pen, width, height) => {
  pen.fillRect(0, 0, width, height);
};
const face = (extra: Partial<SignFace> = {}): SignFace => ({ size: [10, 2], shape: flat([10, 2], [0, 10, 0]), paint: red, ...extra });
const kinds = (meshes: readonly Mesh[]): string[] => meshes.map(({ name }) => name);

/** 只記下畫了什麼的假畫布。 */
function fakeCanvas() {
  const calls: { readonly name: string; readonly args: readonly unknown[] }[] = [];
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (own, name) =>
      typeof name === 'string' && !(name in own)
        ? (...args: unknown[]) => {
            calls.push({ name, args });
            return { width: 100 };
          }
        : own[name as string],
    set: (own, name, value) => {
      calls.push({ name: `${String(name)}=`, args: [value] });
      own[name as string] = value;
      return true;
    },
  }) as unknown as Pen;
  const canvas = { width: 0, height: 0, lang: '', getContext: () => pen };
  return { calls, pen, canvas };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('排進大圖', () => {
  const sizes = Array.from({ length: 60 }, (_, index) => [40 + ((index * 137) % 700), 20 + ((index * 71) % 300)] as const);

  test('一塊都沒漏、不重疊、中間留空隙，全部在圖裡；放不下就縮小，長寬比不變', () => {
    const regions = packRegions(sizes, 1024);
    expect(regions).toHaveLength(sizes.length);
    regions.forEach((a, index) => {
      expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(8);
      expect(Math.max(a.x + a.width, a.y + a.height)).toBeLessThanOrEqual(1024 - 8);
      const [width, height] = sizes[index] ?? [1, 1];
      expect(a.width / a.height / (width / height)).toBeCloseTo(1, 0);
      for (const b of regions.slice(index + 1)) {
        const apart = a.x + a.width + 16 <= b.x || b.x + b.width + 16 <= a.x || a.y + a.height + 16 <= b.y || b.y + b.height + 16 <= a.y;
        expect(apart).toBe(true);
      }
    });
  });

  test('放得下就照原來的大小', () => {
    expect(packRegions([[300, 100], [50, 200]], 1024).map(({ width, height }) => [width, height])).toEqual([[300, 100], [50, 200]]);
  });
});

describe('一個模組的招牌', () => {
  test('照場景的光、燈箱、螢幕、布與鏤空的字分開；沒有的不畫。白天只有螢幕自己發光，網格不變', () => {
    const faces = [face(), face({ glow: 2 }), face({ glow: 1.5, always: true }), face({ cloth: true }), face({ cloth: true, glow: 3 })];
    const selfLit = (meshes: readonly Mesh[]): string[] => kinds(meshes.filter(({ material }) => material instanceof MeshBasicMaterial));
    const [day, night] = [createSigns('shop', faces, DAY), createSigns('shop', faces, NIGHT)];
    expect(kinds(night)).toEqual(['shop:signs', 'shop:glow', 'shop:screens', 'shop:cloth', 'shop:neon']);
    expect(kinds(day)).toEqual(kinds(night));
    expect(selfLit(night)).toEqual(['shop:glow', 'shop:screens', 'shop:neon']);
    expect(selfLit(day)).toEqual(['shop:screens']);
    expect(kinds(createSigns('shop', [face()], NIGHT))).toEqual(['shop:signs']);
  });

  test('亮度在頂點顏色裡；座標換成公尺；貼圖座標都在圖裡面', () => {
    const [mesh] = createSigns('shop', [face({ glow: 2.5 }), { ...face(), shape: new SphereGeometry(1), glow: 2.5 }], NIGHT);
    expect(mesh?.material).toBeInstanceOf(MeshBasicMaterial);
    const { position, uv, color } = mesh?.geometry.attributes ?? {};
    expect(color?.getX(0)).toBe(2.5);
    mesh?.geometry.computeBoundingBox();
    expect(mesh?.geometry.boundingBox?.max.y).toBeCloseTo(ftToM(11), 5);
    expect(position?.count).toBe(uv?.count);
    for (let index = 0; index < (uv?.count ?? 0); index += 1) {
      expect(Math.min(uv?.getX(index) ?? -1, uv?.getY(index) ?? -1)).toBeGreaterThan(0);
      expect(Math.max(uv?.getX(index) ?? 2, uv?.getY(index) ?? 2)).toBeLessThan(1);
    }
  });

  test('flat：預設朝南（模型的正面），90 = 朝東，270 = 朝西', () => {
    for (const [facing, x, z] of [[undefined, 0, 1], [90, 1, 0], [270, -1, 0], [0, 0, -1]] as const) {
      const normal = flat([4, 2], [0, 0, 0], facing).getAttribute('normal');
      expect(normal.getX(0)).toBeCloseTo(x);
      expect(normal.getZ(0)).toBeCloseTo(z);
    }
  });

  test('畫在標了日文的畫布上；同一個畫法、同樣大小的只畫一次', () => {
    const { canvas } = fakeCanvas();
    vi.stubGlobal('document', { createElement: () => canvas });
    const paint = vi.fn<SignPainter>();
    createSigns('shop', [face({ paint }), face({ paint }), face({ paint, size: [5, 2] }), face()], DAY);
    expect(canvas.lang).toBe('ja');
    expect(paint).toHaveBeenCalledTimes(2);
    expect(paint).toHaveBeenCalledWith(expect.anything(), 480, 96);
  });
});

describe('寫字', () => {
  test('橫排一次寫完、太寬就壓扁，不管多大都用同一個字級；直排一個字一格，長音轉過來', () => {
    const row = fakeCanvas();
    write(row.pen, '喫茶', [0, 0, 50, 20]);
    write(row.pen, '喫茶', [0, 0, 50, 200]);
    const args = (wanted: string): (readonly unknown[])[] => row.calls.filter(({ name }) => name === wanted).map((call) => call.args);
    expect(args('fillText').map(([text]) => text)).toEqual(['喫茶', '喫茶']);
    expect(args('scale')).toEqual([[0.18, 0.18], [0.5, 1.8]]);
    expect(new Set(args('font=').flat()).size).toBe(1);
    const column = fakeCanvas();
    write(column.pen, 'ラーメン', [0, 0, 20, 80], { vertical: true });
    expect(column.calls.filter(({ name }) => name === 'fillText').map(({ args }) => args[0])).toEqual(['ラ', 'ー', 'メ', 'ン']);
    expect(column.calls.filter(({ name }) => name === 'rotate')).toHaveLength(1);
  });
});

test('日本世界的店名、車上的字都是虛構的：程式裡沒有真的品牌', () => {
  const sources: Record<string, string> = import.meta.glob(['../src/props/*.ts', '../src/sites/*.ts', '../src/vehicle/**/*.ts'], { query: '?raw', import: 'default', eager: true });
  const real =
    /セブン|イレブン|ローソン|ファミリーマート|ファミマ|ミニストップ|デイリーヤマザキ|タイムズ|リパーク|コカ・?コーラ|サントリー|キリン|アサヒ|サッポロ|ポカリ|ダイドー|伊藤園|マクドナルド|スターバックス|ドトール|すき家|吉野家|松屋|なか卯|日高屋|鳥貴族|ビックカメラ|ヨドバシ|ヤマダ電機|ドン・?キホーテ|マツモトキヨシ|TOHO|SEGA|セガ|タイトー|ナムコ|カラオケ館|ビッグエコー|SONY|ソニー|パナソニック|ナショナル|東芝|日立|三菱|トヨタ|日産|ニッサン|ホンダ|スズキ|ダイハツ|マツダ|スバル|いすゞ|日野|クロネコ|ヤマト運輸|佐川|日本郵便|藤原|オロナミン|ボンカレー|金鳥|カルピス|明治|森永|雪印|グリコ|ほろよい|JR|LAWSON|Lawson|(?:7|SEVEN|Seven).?(?:ELEVEN|Eleven)|FAMILY ?MART|Family ?Mart|MINI ?STOP|TIMES ?24|Times ?24|COCA|Coca|SUNTORY|Suntory|KIRIN|ASAHI|SAPPORO|POCARI|DyDo|McDonald|STARBUCKS|Starbucks|DOUTOR|YODOBASHI|BIC ?CAMERA|QUIJOTE|PANASONIC|Panasonic|NATIONAL|TOSHIBA|HITACHI|MITSUBISHI|TOYOTA|NISSAN|HONDA|SUZUKI|DAIHATSU|MAZDA|SUBARU|ISUZU|HINO\b|NINTENDO|TAITO|NAMCO|GLICO|UNIQLO|MUJI|DAISO/;
  for (const [path, source] of Object.entries(sources)) {
    expect(real.exec(source)?.[0], path).toBeUndefined();
  }
});
