// 5-4 夜街西側的遊樂場一樓：整面打開，一台一台的夾娃娃機朝著街，紫色與青色的燈。x 從左邊的牆角量起，正面在 z = 0。
import { SphereGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { face, glowing, item, lightRoom, plain, type Rgb } from './interiorKit';
import { fillBox, write, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { dim, placed, type Build } from './neonKit';
import { card, plate, shopRoom, standSign, board } from './neonShop';
import { ledLine, spread, wallSign } from './neonSigns';
import { MASSES } from './neonWestTowers';
import { bar, block, only } from './partShapes';
import { panel, wall } from './storefrontKit';

const [PINK, CYAN, VIOLET, YELLOW] = [0xe8489a, 0x22a8d8, 0x7a4ad8, 0xf0b820];
const PLUSH = [0xf4f0e8, 0xf0a0b8, 0x8ac0e8, 0xf4d060, 0xb88a5a, 0xa8d890, 0xd8c0f0, 0xf08a50] as const;

const headline: SignPainter = (pen, w, h) => {
  fillBox(pen, '#12102c', 0, 0, w, h);
  const bits = [['クレーン', '#ff4a9a'], ['メダル', '#ffd23a'], ['音楽ゲーム', '#4ae0ff'], ['シール写真', '#b48aff']] as const;
  bits.forEach(([word, color], index) => {
    const x = (index / bits.length) * w;
    fillBox(pen, color, x + w * 0.008, h * 0.12, w / bits.length - w * 0.016, h * 0.76);
    spread(pen, word, [x + w * 0.02, h * 0.18, w / bits.length - w * 0.04, h * 0.64], { color: '#14102c' });
  });
};
const MARQUEES = [
  plate('とれる！', '#ffe22e', '#d8185a'),
  plate('ぬいぐるみ', '#e8489a', '#ffffff'),
  plate('お菓子', '#22a8d8', '#ffffff'),
  plate('新景品', '#ffffff', '#7a2ad8'),
  plate('1回100円', '#d81f2a', '#ffe22e'),
] as const;
/** 機台的背板：放射的彩條與圓點。 */
const machineBack: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fff2fa', 0, 0, w, h);
  for (let ray = 0; ray < 12; ray += 1) {
    pen.fillStyle = ray % 2 === 0 ? 'rgba(255,120,190,.55)' : 'rgba(120,200,255,.5)';
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.4);
    pen.arc(w / 2, h * 0.4, w, (ray * Math.PI) / 6, ((ray + 0.6) * Math.PI) / 6);
    pen.fill();
  }
  write(pen, 'GET!', [w * 0.12, h * 0.1, w * 0.76, h * 0.34], { color: '#ffe22e', outline: '#d8185a' });
};
/** 一面牆的轉蛋機：一格一格，上半是裝蛋的透明箱。 */
const capsules: SignPainter = (pen, w, h) => {
  const rng = createRng(61);
  const egg = ['#ff5a7a', '#5ac8ff', '#ffe05a', '#8ae07a', '#c08aff', '#ffffff'];
  fillBox(pen, '#c8ccd0', 0, 0, w, h);
  for (let cell = 0; cell < 9; cell += 1) {
    const [x, y, wide, tall] = [((cell % 3) / 3) * w, (Math.floor(cell / 3) / 3) * h, w / 3, h / 3];
    fillBox(pen, ['#d8281a', '#1f6ad8', '#f0f0f0'][(cell * 2) % 3] ?? '#f0f0f0', x + wide * 0.06, y + tall * 0.04, wide * 0.88, tall * 0.92);
    fillBox(pen, '#dff2fa', x + wide * 0.14, y + tall * 0.1, wide * 0.72, tall * 0.44);
    for (let ball = 0; ball < 14; ball += 1) {
      pen.fillStyle = egg[Math.floor(rng() * egg.length)] ?? '#ffffff';
      pen.beginPath();
      pen.arc(x + wide * (0.2 + 0.6 * rng()), y + tall * (0.3 + 0.2 * rng()), wide * 0.07, 0, Math.PI * 2);
      pen.fill();
    }
    fillBox(pen, '#fdfdf6', x + wide * 0.14, y + tall * 0.6, wide * 0.42, tall * 0.26);
    pen.fillStyle = '#3a3d40';
    pen.beginPath();
    pen.arc(x + wide * 0.72, y + tall * 0.72, wide * 0.1, 0, Math.PI * 2);
    pen.fill();
  }
};

/** 一台夾娃娃機：下面是投幣的檯子，中間的玻璃箱裡堆著娃娃，上面一塊亮牌。 */
function crane(side: Build, x: number, z: number, hue: number, seed: number): void {
  const { parts, options, low } = side;
  const rng = createRng(seed);
  const power = options.lampsLit ? 1 : 0.5;
  const [half, back] = [1.58, z - 2.9];
  const body: BufferGeometry[] = [
    item(x - half, x + half, 0, 2.6, back, z, hue),
    item(x - half, x + half, 2.6, 2.86, back, z + 0.42, 0xf2f2f4),
    face(x - 0.5, x + 0.5, 0.5, 1.6, z + 0.01, 0x1c1e24),
    item(x - half, x + half, 6.3, 7.4, back, z + 0.1, hue),
    ...[-half + 0.07, half - 0.07].map((dx) => item(x + dx - 0.07, x + dx + 0.07, 2.86, 6.3, z - 0.14, z, 0xf4f4f8)),
  ];
  // 前排的娃娃有耳朵；後排只看得到圓圓的一堆。
  const near = !low && z > -3;
  const heap = low ? 3 : near ? 9 : 5;
  for (let toy = 0; toy < heap; toy += 1) {
    const [tx, tz] = [x + (rng() * 2 - 1) * 1.15, z - 0.5 - 2 * rng()];
    const size = (low ? 0.62 : 0.36) + 0.14 * rng();
    const color = PLUSH[Math.floor(rng() * PLUSH.length)] ?? 0xffffff;
    const y = 3.1 + 0.5 * rng();
    const ball = (radius: number, dx: number, dy: number, sides: number): BufferGeometry =>
      plain(tinted(new SphereGeometry(radius, sides, low ? 2 : sides - 2).translate(tx + dx, y + dy, tz), color));
    body.push(ball(size, 0, 0, 6), ...(near ? [-1, 1].map((ear) => ball(size * 0.4, ear * size * 0.64, size * 0.8, 4)) : []));
  }
  // 吊著的爪子。
  body.push(item(x - 0.24, x + 0.24, 5.5, 6, z - 1.7, z - 1.2, 0xd0d4d8));
  if (!low) {
    body.push(...[-0.34, 0, 0.34].map((dx) => plain(only(bar([x + dx * 0.5, 5.5, z - 1.45], [x + dx, 4.85, z - 1.45], 0.07, 0xe8ecf0), 'left', 'right', 'up', 'down'))));
  }
  parts.inside.push(...lightRoom(body, dim([1.5, 1.4, 1.62], power), -40));
  card(side, [x, 4.6, back + 0.12], [3, 3.4], machineBack, { glow: 1.05, px: 26 });
  card(side, [x, 6.85, z + 0.13], [2.9, 0.9], MARQUEES[seed % MARQUEES.length] ?? MARQUEES[0], { glow: 1.5, px: 34 });
  const line = (rect: readonly [number, number, number, number], light: Rgb): void => {
    parts.inside.push(glowing(panel(...rect, z + 0.02, 0xffffff), dim(light, power)));
  };
  line([x - half, x + half, 2.2, 2.32], [3.6, 0.8, 2.6]);
  line([x - half, x + half, 6.16, 6.28], [0.8, 3, 4]);
  parts.glass.push(panel(x - half, x + half, 2.86, 6.3, z - 0.02, 0xffffff));
}

export function arcade(build: Build): void {
  const { x0, x1 } = MASSES.arcade;
  placed(build, 180, [x0, 0, 0], (side) => {
    const { parts, low } = side;
    const wide = x1 - x0;
    parts.enamel.push(wall([0, wide, 0, 23], 0, 0x2a2d3a, [[1.2, 22.8, 0, 10.6]], 0.8));
    shopRoom(side, { x0: 1, x1: 23, back: -18, ceiling: 11, colors: [0x4a3a78, 0x6a5ab8, 0x3a3460], light: [1.15, 1, 1.6], lamps: [low ? 2 : 4, 3, 5.4], lamp: [2.1, 1.5, 4] }, [
      // 裡面那一排遊戲機：機身、亮著的畫面。
      ...[3.6, 7.2, 10.8, 14.4, 18, 21.2].flatMap((x, index) => [
        item(x - 1.1, x + 1.1, 0, 5.8, -15.6, -13, [0x2a2d44, 0x3a2a5a][index % 2] ?? 0x2a2d44),
        face(x - 0.9, x + 0.9, 3.1, 4.9, -12.96, [0x5ad8ff, 0xff7ab8, 0xffe07a][index % 3] ?? 0xffffff),
      ]),
    ]);
    [3.2, 6.7, 10.2, 13.7, 17.2, 20.7].forEach((x, index) => {
      crane(side, x, -1.1 - (index % 2) * 0.2, [PINK, CYAN, YELLOW, VIOLET][index % 4] ?? PINK, 100 + index);
    });
    if (!low) {
      [5, 8.6, 15.6, 19.2].forEach((x, index) => {
        crane(side, x, -7.4, [CYAN, VIOLET, PINK, YELLOW][index] ?? CYAN, 121 + index);
      });
    }
    // 門口的轉蛋機、直立的燈箱。
    parts.enamel.push(only(block(11, 14.2, 0, 4.9, 0.5, 1.9, 0xb8bcc0), 'left', 'right', 'up'));
    card(side, [12.6, 2.5, 1.92], [3.2, 4.8], capsules, { glow: 0.85, px: 44 });
    standSign(side, 21.8, 0.6, [2, 4], board(['100円', '#e8489a', '#ffffff'], ['ぬいぐるみ', 'お菓子 山盛り', '夜12時まで'], '#fff2fa', '#5a1a5a'), 1.25);
    wallSign(side, [0.6, wide - 0.6, 11.2, 14.4], [0, 0.7], headline, { glow: 1.6, px: 28 });
    ledLine(side, [1, 23, 10.62, 10.8], 0.05, [4.4, 0.9, 3]);
    ledLine(side, [0.9, 1.06, 0.2, 10.6], 0.05, [0.5, 3.4, 4.6]);
    ledLine(side, [22.94, 23.1, 0.2, 10.6], 0.05, [0.5, 3.4, 4.6]);
  });
}
