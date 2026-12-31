// 5-4 投幣停車場（coinLot*.ts）的牌面：P、空/満、價目、繳費機、販賣機、圍籬上的小牌子、反光鏡裡的街景。
// 字都是停車場與行業的通稱，沒有真的店家與電話。
import { createRng } from '../core/rng';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { spread, tubes } from './neonSigns';

const [YELLOW, INK, RED, BLUE] = ['#ffd21a', '#17171a', '#d81f1a', '#1f3a8a'] as const;

/** 沿著邊往裡一點的一圈線。 */
function rim(pen: Pen, w: number, h: number, color: string, inset: number, thick: number): void {
  [pen.strokeStyle, pen.lineWidth] = [color, thick];
  pen.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
}

// ── 入口的看板 ───────────────────────────────────────────────────────────

export const letterP: SignPainter = (pen, w, h) => {
  fillBox(pen, YELLOW, 0, 0, w, h);
  write(pen, 'P', [w * 0.14, h * 0.05, w * 0.72, h * 0.9], { color: INK, outline: INK, outlineWidth: 0.03 });
  rim(pen, w, h, INK, w * 0.045, w * 0.018);
  tubes(pen, w, h);
};

/** LED 點陣：空亮著綠的；満沒亮，只看得到燈珠是紅的。 */
export const vacancy: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0a0b10', 0, 0, w, h);
  pen.save();
  [pen.shadowColor, pen.shadowBlur] = ['#1c8a3c', h * 0.12];
  write(pen, '空', [w * 0.05, h * 0.04, w * 0.42, h * 0.92], { color: '#3dff70' });
  pen.restore();
  write(pen, '満', [w * 0.53, h * 0.04, w * 0.42, h * 0.92], { color: '#260f0d' });
  const pitch = h / 22;
  for (let at = 0; at < w; at += pitch) {
    fillBox(pen, 'rgba(6,7,10,.5)', at, 0, pitch * 0.24, h);
    fillBox(pen, 'rgba(6,7,10,.5)', 0, at, w, pitch * 0.24);
  }
  fillBox(pen, '#22252c', w * 0.496, 0, w * 0.008, h);
};

/** 價目；arrow 是入口在哪一邊，從哪一面看都要指對。 */
export const prices =
  (arrow: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, YELLOW, 0, 0, w, h);
    fillBox(pen, INK, 0, 0, w, h * 0.17);
    write(pen, 'コインパーキング', [w * 0.05, h * 0.03, w * 0.9, h * 0.12], { color: YELLOW });
    write(pen, '20分', [w * 0.05, h * 0.22, w * 0.37, h * 0.17], { color: INK });
    write(pen, '¥300', [w * 0.44, h * 0.185, w * 0.52, h * 0.235], { color: RED });
    fillBox(pen, INK, w * 0.05, h * 0.435, w * 0.9, h * 0.006);
    fillBox(pen, '#fbf9f0', w * 0.04, h * 0.46, w * 0.92, h * 0.2);
    write(pen, '夜間最大', [w * 0.07, h * 0.5, w * 0.37, h * 0.12], { color: BLUE });
    write(pen, '¥1,200', [w * 0.46, h * 0.475, w * 0.47, h * 0.17], { color: BLUE });
    write(pen, '精算は出庫の前に', [w * 0.08, h * 0.69, w * 0.84, h * 0.085], { color: INK, weight: 700 });
    fillBox(pen, RED, 0, h * 0.81, w, h * 0.19);
    write(pen, '24時間', [w * 0.05, h * 0.84, w * 0.4, h * 0.13], { color: '#ffffff' });
    write(pen, arrow, [w * 0.52, h * 0.84, w * 0.42, h * 0.13], { color: YELLOW });
    tubes(pen, w, h);
  };

/** 畫在柏油上的字：車輪磨掉了一點一點。 */
const wornInk = (seed: number, count: number): SignPainter => (pen, w, h) => {
  const rng = createRng(seed);
  pen.globalCompositeOperation = 'destination-out';
  for (let speck = 0; speck < count; speck += 1) {
    pen.beginPath();
    pen.ellipse(rng() * w, rng() * h, w * (0.004 + 0.02 * rng() ** 3), h * (0.004 + 0.02 * rng() ** 3), 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.globalCompositeOperation = 'source-over';
};
/** 車格的號碼（地上）與牆上的小牌子。 */
export const stallNumber = [1, 2, 3, 4, 5].map((stall): SignPainter => (pen, w, h) => {
  write(pen, String(stall), [w * 0.08, 0, w * 0.84, h], { color: '#e2b22a', outline: '#e2b22a', outlineWidth: 0.03 });
  wornInk(stall * 71, 260)(pen, w, h);
});
export const stallPlate = [1, 2, 3, 4, 5].map((stall): SignPainter => (pen, w, h) => {
  fillBox(pen, YELLOW, 0, 0, w, h);
  write(pen, String(stall), [w * 0.2, h * 0.02, w * 0.6, h * 0.96], { color: INK });
  rim(pen, w, h, INK, h * 0.06, h * 0.04);
});

// ── 繳費機 ───────────────────────────────────────────────────────────────

export const payHeader: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1450b8', 0, 0, w, h);
  write(pen, '精算機', [w * 0.05, h * 0.1, w * 0.58, h * 0.8], { color: '#ffffff' });
  write(pen, '¥', [w * 0.68, h * 0.12, w * 0.24, h * 0.76], { color: YELLOW });
};
export const payScreen: SignPainter = (pen, w, h) => {
  fillBox(pen, '#06281c', 0, 0, w, h);
  write(pen, '車室番号を', [w * 0.08, h * 0.08, w * 0.84, h * 0.2], { color: '#8affb4', weight: 600 });
  write(pen, '押してください', [w * 0.08, h * 0.31, w * 0.84, h * 0.2], { color: '#8affb4', weight: 600 });
  fillBox(pen, '#0d4a34', w * 0.06, h * 0.58, w * 0.88, h * 0.34);
  write(pen, '¥ 600', [w * 0.1, h * 0.61, w * 0.8, h * 0.28], { color: '#d8ffe4' });
};
/** 操作的說明：三個步驟，與收哪些錢。 */
export const paySteps: SignPainter = (pen, w, h) => {
  fillBox(pen, '#eef0ea', 0, 0, w, h);
  fillBox(pen, '#1450b8', 0, 0, w, h * 0.16);
  write(pen, 'ご精算の手順', [w * 0.05, h * 0.02, w * 0.9, h * 0.12], { color: '#ffffff' });
  ['車室番号を押す', '料金を入れる', 'ロック板が下がる'].forEach((step, index) => {
    const y = h * (0.21 + index * 0.17);
    pen.beginPath();
    pen.arc(w * 0.1, y + h * 0.065, h * 0.062, 0, Math.PI * 2);
    pen.fillStyle = RED;
    pen.fill();
    write(pen, String(index + 1), [w * 0.05, y + h * 0.01, w * 0.1, h * 0.11], { color: '#ffffff' });
    write(pen, step, [w * 0.2, y, w * 0.75, h * 0.13], { color: INK, weight: 700 });
  });
  fillBox(pen, '#ffe89a', w * 0.04, h * 0.74, w * 0.92, h * 0.22);
  write(pen, '千円札・硬貨のみ', [w * 0.08, h * 0.78, w * 0.84, h * 0.14], { color: RED });
};
export const cameraStrip: SignPainter = (pen, w, h) => {
  fillBox(pen, YELLOW, 0, 0, w, h);
  write(pen, '防犯カメラ作動中', [w * 0.1, h * 0.03, w * 0.8, h * 0.94], { color: INK, vertical: true });
};

// ── 販賣機 ───────────────────────────────────────────────────────────────

/** 一瓶或一罐的外皮：蓋子、飲料的顏色、標籤、標籤上的字與字的顏色。 */
type Drink = readonly [cap: string, body: string, label: string, word: string, ink: string];
const COLD: readonly Drink[] = [
  ['#e8efe6', '#5f9a3a', '#2f7a34', '緑茶', '#ffffff'], ['#f2f4f4', '#a9cfe6', '#2f7fc4', '水', '#ffffff'], ['#d8dcd8', '#8a5a22', '#f0e6c4', '麦茶', '#6a3a12'],
  ['#e8902a', '#f0a23a', '#fff2cc', 'みかん', '#c85a12'], ['#c8d0d4', '#c4dbe6', '#e8f2f8', '炭酸', '#2a5ca8'], ['#c03a2a', '#d8b26a', '#c2382c', 'りんご', '#fff2dc'],
  ['#e6e2da', '#b4622a', '#f6ecd8', '紅茶', '#a8341c'], ['#5a3a8a', '#6a4a96', '#efe6f8', 'ぶどう', '#5a2a8a'],
];
const HOT: readonly Drink[] = [
  ['#b9bcbc', '#2a1a12', '#d8b25a', '珈琲', '#2a1a12'], ['#c6c8c6', '#8a5a34', '#f4ead6', '微糖', '#6a3a1a'], ['#b9bcbc', '#1b1c20', '#e8e8e4', '無糖', '#1b1c20'],
  ['#d8a03a', '#e8b83a', '#fff4cc', 'コーン', '#a86a0a'], ['#c6c8c6', '#7a1f24', '#f0d8c8', '汁粉', '#7a1f24'], ['#e8efe6', '#4a7a34', '#e8f0d8', '緑茶', '#2f6a2a'],
  ['#c6c8c6', '#c8a484', '#fbf2e6', 'ココア', '#6a3a20'],
];
const drink =
  ([cap, body, label, word, ink]: Drink): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, body, 0, 0, w, h);
    fillBox(pen, cap, 0, 0, w, h * 0.13);
    fillBox(pen, 'rgba(0,0,0,.3)', 0, h * 0.13, w, h * 0.02);
    fillBox(pen, label, 0, h * 0.36, w, h * 0.46);
    write(pen, word, [w * 0.2, h * 0.38, w * 0.6, h * 0.42], { color: ink, vertical: true });
    // 圓的：左右兩邊暗，偏左一道反光。
    const round = pen.createLinearGradient(0, 0, w, 0);
    const curve = [
      [0, 'rgba(10,10,14,.6)'], [0.24, 'rgba(10,10,14,0)'], [0.32, 'rgba(255,255,255,.35)'],
      [0.42, 'rgba(255,255,255,0)'], [0.7, 'rgba(10,10,14,0)'], [1, 'rgba(10,10,14,.65)'],
    ] as const;
    for (const [stop, tone] of curve) {
      round.addColorStop(stop, tone);
    }
    pen.fillStyle = round;
    pen.fillRect(0, 0, w, h);
  };
export const DRINKS = { cold: COLD.map(drink), hot: HOT.map(drink) } as const;

/** 一層底下的價格條：一瓶一張價錢與一顆按鈕，底色分冷熱。 */
const priceStrip =
  (hot: boolean, price: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#dfe4e6', 0, 0, w, h);
    fillBox(pen, hot ? '#d62a1e' : '#1f62c4', 0, 0, w, h * 0.36);
    for (const x of [0.02, 0.35, 0.68]) {
      write(pen, hot ? 'あたたか〜い' : 'つめた〜い', [w * x, h * 0.03, w * 0.3, h * 0.3], { color: '#ffffff' });
    }
    for (let slot = 0; slot < 7; slot += 1) {
      const x = ((slot + 0.08) / 7) * w;
      fillBox(pen, '#fdfdf8', x, h * 0.43, w * 0.082, h * 0.5);
      write(pen, price, [x, h * 0.46, w * 0.082, h * 0.44], { color: INK });
      fillBox(pen, hot ? '#ff8a5a' : '#6ae0ff', x + w * 0.09, h * 0.52, w * 0.03, h * 0.32);
    }
  };
export const STRIPS = { cold: priceStrip(false, '¥130'), hot: priceStrip(true, '¥140') } as const;

export const drinkHeader =
  (text: string, bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    spread(pen, text, [w * 0.06, h * 0.1, w * 0.88, h * 0.8], { color: ink });
    tubes(pen, w, h);
  };
/** 下半扇門上印的畫：幾道波浪與兩行字；右邊留給投幣口。 */
export const doorPrint =
  (bg: string, waves: readonly string[], lines: readonly [string, string], ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    waves.forEach((color, index) => {
      const y = h * (0.42 + index * 0.13);
      pen.fillStyle = color;
      pen.beginPath();
      pen.moveTo(0, h);
      pen.lineTo(0, y);
      pen.bezierCurveTo(w * 0.3, y - h * 0.16, w * 0.55, y + h * 0.14, w, y - h * 0.06);
      pen.lineTo(w, h);
      pen.fill();
    });
    write(pen, lines[0], [w * 0.06, h * 0.07, w * 0.56, h * 0.12], { color: ink });
    write(pen, lines[1], [w * 0.06, h * 0.22, w * 0.56, h * 0.12], { color: ink });
    const grime = pen.createLinearGradient(0, h * 0.75, 0, h);
    grime.addColorStop(0, 'rgba(40,34,28,0)');
    grime.addColorStop(1, 'rgba(40,34,28,.45)');
    pen.fillStyle = grime;
    pen.fillRect(0, h * 0.75, w, h * 0.25);
  };
export const binFront: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e6e8e2', 0, 0, w, h);
  fillBox(pen, '#1f6a4a', 0, 0, w, h * 0.3);
  write(pen, 'リサイクル', [w * 0.08, h * 0.04, w * 0.84, h * 0.22], { color: '#ffffff' });
  write(pen, 'かん・びん', [w * 0.1, h * 0.36, w * 0.8, h * 0.22], { color: INK });
  write(pen, 'ペットボトル', [w * 0.1, h * 0.62, w * 0.8, h * 0.2], { color: INK });
  fillBox(pen, 'rgba(50,40,30,.16)', 0, h * 0.84, w, h * 0.16);
};

// ── 圍籬上的牌子、旗子、反光鏡 ───────────────────────────────────────────

export const usage: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f0f1ea', 0, 0, w, h);
  fillBox(pen, INK, 0, 0, w, h * 0.15);
  write(pen, 'ご利用方法', [w * 0.06, h * 0.02, w * 0.88, h * 0.11], { color: YELLOW });
  ['バックで駐車してください', 'ロック板が上がります', '精算機で車室番号を押し', '料金をお支払いください'].forEach((line, index) => {
    const y = h * (0.2 + index * 0.115);
    fillBox(pen, index === 1 ? RED : BLUE, w * 0.05, y + h * 0.02, h * 0.06, h * 0.06);
    write(pen, line, [w * 0.15, y, w * 0.8, h * 0.095], { color: INK, weight: 700 });
  });
  fillBox(pen, RED, w * 0.04, h * 0.7, w * 0.92, h * 0.25);
  write(pen, '無断駐車・荷物の放置', [w * 0.08, h * 0.725, w * 0.84, h * 0.095], { color: '#ffffff' });
  write(pen, '固くお断りします', [w * 0.08, h * 0.83, w * 0.84, h * 0.095], { color: '#ffffff' });
};
/** 一塊小牌子：上面一條色塊，下面一兩行。 */
export const notice =
  (head: readonly [text: string, bg: string, ink: string], lines: readonly string[], bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    fillBox(pen, head[1], 0, 0, w, h * 0.42);
    spread(pen, head[0], [w * 0.05, h * 0.05, w * 0.9, h * 0.32], { color: head[2] });
    lines.forEach((line, index) => {
      write(pen, line, [w * 0.06, h * (0.46 + (index * 0.5) / lines.length), w * 0.88, (h * 0.44) / lines.length], { color: ink, weight: 700 });
    });
    fillBox(pen, 'rgba(60,50,40,.12)', 0, h * 0.9, w, h * 0.1);
  };

/** のぼり旗：直的長布，左邊與上面縫著套桿子的布耳。 */
export const banner: SignPainter = (pen, w, h) => {
  fillBox(pen, YELLOW, 0, 0, w, h);
  fillBox(pen, RED, 0, 0, w, h * 0.21);
  write(pen, 'P', [w * 0.14, h * 0.015, w * 0.72, h * 0.18], { color: '#ffffff' });
  write(pen, 'コインパーキング', [w * 0.2, h * 0.23, w * 0.6, h * 0.6], { color: INK, vertical: true });
  fillBox(pen, INK, 0, h * 0.86, w, h * 0.14);
  write(pen, '24時間', [w * 0.08, h * 0.885, w * 0.84, h * 0.09], { color: YELLOW });
};

/** 反光鏡裡的街：地平線彎起來，兩旁是招牌的顏色，路面上拖著倒影。 */
export const mirrored: SignPainter = (pen, w, h) => {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0c1420');
  sky.addColorStop(0.46, '#26303e');
  sky.addColorStop(0.5, '#1a1c20');
  sky.addColorStop(1, '#090a0c');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  const rng = createRng(505);
  const signs = ['#ff4a7a', '#ffc83a', '#4ab8ff', '#ff5a2a', '#3ada7a', '#e8f0ff', '#a45aff'];
  for (let index = 0; index < 30; index += 1) {
    const across = 0.06 + 0.88 * rng();
    // 越靠邊越高、越往外斜：球面把兩旁的樓拉彎。
    const edge = Math.abs(across - 0.5) * 2;
    const [x, y, wide, tall] = [across * w, h * (0.44 - 0.2 * edge * rng()), w * (0.012 + 0.03 * rng()), h * (0.02 + 0.1 * edge * rng())];
    pen.fillStyle = signs[index % signs.length] ?? '#ffffff';
    pen.fillRect(x, y - tall, wide, tall);
    pen.globalAlpha = 0.25;
    pen.fillRect(x, h * 0.54, wide, h * (0.08 + 0.2 * rng()));
    pen.globalAlpha = 1;
  }
  const edge = pen.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.75)');
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
};
