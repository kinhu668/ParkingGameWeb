// 5-6 停車塔的招牌與標示：塔上的大字、料金表、尺寸限制、操作盤，與裡面給駕駛人看的注意事項。都是一般的用語，沒有真的店名與電話。
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

const [BLUE, PALE, INK, SUN, RED, GREEN] = ['#2f7b90', '#eceee9', '#1b2226', '#f3c21c', '#c4231b', '#0f8a4a'] as const;

/** 四周的一圈線：離邊 inset、粗 thick（高的幾成）。 */
function border(pen: Pen, color: string, w: number, h: number, inset: number, thick: number): void {
  pen.strokeStyle = color;
  pen.lineWidth = thick * h;
  pen.strokeRect(inset * h, inset * h, w - 2 * inset * h, h - 2 * inset * h);
}

/** 塔的名字：白底的 P 在左邊，右邊兩行字。 */
export const nameBoard: SignPainter = (pen, w, h) => {
  fillBox(pen, BLUE, 0, 0, w, h);
  fillBox(pen, PALE, h * 0.17, h * 0.15, h * 0.7, h * 0.7);
  write(pen, 'P', [h * 0.17, h * 0.13, h * 0.7, h * 0.76], { color: BLUE });
  write(pen, 'タワーパーキング', [h * 1.02, h * 0.16, w - h * 1.17, h * 0.34]);
  write(pen, '汐見', [h * 1.02, h * 0.5, h * 0.82, h * 0.38]);
};

/** 正面直的大招牌。 */
export const hourly: SignPainter = (pen, w, h) => {
  fillBox(pen, BLUE, 0, 0, w, h);
  fillBox(pen, '#d9e6ea', w * 0.06, w * 0.06, w * 0.035, h - w * 0.12);
  fillBox(pen, '#d9e6ea', w * 0.905, w * 0.06, w * 0.035, h - w * 0.12);
  write(pen, '時間貸駐車場', [w * 0.14, h * 0.025, w * 0.72, h * 0.95], { vertical: true });
};

/** 路邊的燈箱：P、空、時間貸、入口的箭頭。 */
export const laneBox = (arrow: '←' | '→'): SignPainter => (pen, w, h) => {
  fillBox(pen, BLUE, 0, 0, w, h);
  fillBox(pen, PALE, w * 0.14, h * 0.045, w * 0.72, w * 0.72);
  write(pen, 'P', [w * 0.14, h * 0.035, w * 0.72, w * 0.78], { color: BLUE });
  fillBox(pen, '#06100b', w * 0.1, h * 0.345, w * 0.8, h * 0.265);
  write(pen, '空', [w * 0.16, h * 0.35, w * 0.68, h * 0.26], { color: '#46ff90' });
  write(pen, '時間貸', [w * 0.08, h * 0.64, w * 0.84, h * 0.14]);
  write(pen, arrow === '←' ? '← 入口' : '入口 →', [w * 0.08, h * 0.81, w * 0.84, h * 0.13], { color: '#ffe14a' });
};

/** 門上面的字幕：門開著亮綠燈，門一關就亮紅燈，叫下一台車等。 */
export const entrySignal = (open: boolean): SignPainter => (pen, w, h) => {
  fillBox(pen, '#101416', 0, 0, w, h);
  for (const [x, color] of [[0.13, open ? '#2cf582' : '#12301f'], [0.89, open ? '#3a1512' : '#d8140a']] as const) {
    pen.fillStyle = '#23292c';
    pen.beginPath();
    pen.arc(x * w, h * 0.5, h * 0.36, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x * w, h * 0.5, h * 0.29, 0, Math.PI * 2);
    pen.fill();
  }
  write(pen, open ? '入庫できます' : 'お待ちください', [w * 0.255, h * 0.2, w * 0.51, h * 0.6], { color: open ? '#d3ffe2' : '#ffdccb', weight: 800 });
};

/** 料金表。 */
export const prices: SignPainter = (pen, w, h) => {
  fillBox(pen, SUN, 0, 0, w, h);
  fillBox(pen, INK, 0, 0, w, h * 0.15);
  write(pen, '料金', [w * 0.2, h * 0.02, w * 0.6, h * 0.115], { color: '#ffd84a' });
  write(pen, '入庫から', [w * 0.07, h * 0.172, w * 0.4, h * 0.055], { color: INK });
  write(pen, '30分', [w * 0.05, h * 0.235, w * 0.34, h * 0.09], { color: INK });
  write(pen, '300', [w * 0.05, h * 0.33, w * 0.68, h * 0.2], { color: RED });
  write(pen, '円', [w * 0.74, h * 0.415, w * 0.22, h * 0.1], { color: INK });
  fillBox(pen, INK, w * 0.05, h * 0.55, w * 0.9, h * 0.005);
  write(pen, '最大料金（24時間）', [w * 0.06, h * 0.565, w * 0.88, h * 0.055], { color: INK });
  write(pen, '1,800', [w * 0.05, h * 0.625, w * 0.68, h * 0.125], { color: RED });
  write(pen, '円', [w * 0.74, h * 0.665, w * 0.2, h * 0.08], { color: INK });
  fillBox(pen, PALE, w * 0.04, h * 0.775, w * 0.92, h * 0.205);
  write(pen, '営業 7:00〜23:00', [w * 0.08, h * 0.79, w * 0.84, h * 0.055], { color: INK });
  write(pen, '現金・カード・電子マネー', [w * 0.08, h * 0.85, w * 0.84, h * 0.05], { color: INK, weight: 700 });
  write(pen, '月極 受付中', [w * 0.08, h * 0.91, w * 0.84, h * 0.055], { color: RED });
};

/** 停得進去的車多大：高度最大，下面三行是長、寬、重。 */
export const limits: SignPainter = (pen, w, h) => {
  fillBox(pen, PALE, 0, 0, w, h);
  border(pen, RED, w, h, 0.02, 0.018);
  fillBox(pen, RED, w * 0.05, h * 0.035, w * 0.9, h * 0.125);
  write(pen, '入庫できる車', [w * 0.12, h * 0.045, w * 0.76, h * 0.105]);
  write(pen, '高さ', [w * 0.09, h * 0.19, w * 0.36, h * 0.125], { color: INK });
  write(pen, '1.55', [w * 0.07, h * 0.3, w * 0.68, h * 0.245], { color: RED });
  write(pen, 'm', [w * 0.77, h * 0.39, w * 0.16, h * 0.15], { color: RED });
  [['長さ', '5.3m'], ['幅', '2.05m'], ['重さ', '2.0t']].forEach(([label = '', value = ''], row) => {
    const y = h * (0.575 + row * 0.13);
    fillBox(pen, '#a9aeb0', w * 0.09, y, w * 0.82, h * 0.005);
    write(pen, label, [w * 0.09, y + h * 0.015, w * 0.3, h * 0.1], { color: INK });
    write(pen, value, [w * 0.45, y + h * 0.01, w * 0.46, h * 0.112], { color: INK });
  });
};

/** 門兩邊、門楣上面的小告示：第一行大、第二行小。 */
export const notice = (ground: string, ink: string, first: string, second: string): SignPainter => (pen, w, h) => {
  fillBox(pen, ground, 0, 0, w, h);
  border(pen, ink, w, h, 0.05, 0.035);
  write(pen, first, [w * 0.07, h * 0.12, w * 0.86, h * 0.48], { color: ink });
  write(pen, second, [w * 0.07, h * 0.62, w * 0.86, h * 0.26], { color: ink, weight: 700 });
};
export const heightLimit = notice(SUN, INK, '高さ 1.55m まで', 'ルーフキャリア付きの車は入庫できません');
export const passengers = notice(PALE, '#1d5f9a', '同乗者は外で降車', 'お荷物も ここで お降ろしください');

/** 只有一行字的牌子。 */
export const plate = (ground: string, ink: string, text: string): SignPainter => (pen, w, h) => {
  fillBox(pen, ground, 0, 0, w, h);
  write(pen, text, [w * 0.06, h * 0.12, w * 0.88, h * 0.76], { color: ink });
};
export const emergencyExit = plate(GREEN, '#f4fff8', '非常口');
export const staffOnly = plate(SUN, INK, '関係者以外立入禁止');
export const fireBox = plate('#a92018', '#fbf3ee', '消火設備');
export const cameraNote = plate('#1c2d63', '#f3f5f8', '防犯カメラ作動中');

/** 車要出來時亮的警示燈下面那一塊。 */
export const carsLeaving: SignPainter = (pen, w, h) => {
  fillBox(pen, PALE, 0, 0, w, h);
  border(pen, RED, w, h, 0.045, 0.03);
  write(pen, '出庫注意', [w * 0.07, h * 0.1, w * 0.86, h * 0.48], { color: RED });
  write(pen, '車が出ます', [w * 0.13, h * 0.6, w * 0.74, h * 0.28], { color: INK });
};

/** 操作盤的面板：按鍵、讀卡的位置、收據口；螢幕與紅色的緊急停止鈕是另外的東西。 */
export const controls: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d5d8d6', 0, 0, w, h);
  fillBox(pen, BLUE, 0, 0, w, h * 0.095);
  write(pen, '操作盤', [w * 0.2, h * 0.012, w * 0.6, h * 0.07]);
  fillBox(pen, '#2a3134', w * 0.08, h * 0.13, w * 0.84, h * 0.265);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '取消', '0', '確認'];
  keys.forEach((key, index) => {
    const [x, y] = [w * (0.1 + 0.155 * (index % 3)), h * (0.44 + 0.066 * Math.floor(index / 3))];
    fillBox(pen, key === '取消' ? '#b8501f' : key === '確認' ? '#1f8a48' : '#596367', x, y, w * 0.135, h * 0.054);
    write(pen, key, [x + w * 0.012, y + h * 0.006, w * 0.111, h * 0.042]);
  });
  write(pen, '非常停止', [w * 0.62, h * 0.44, w * 0.32, h * 0.036], { color: RED });
  fillBox(pen, '#1a2a52', w * 0.61, h * 0.63, w * 0.31, h * 0.085);
  write(pen, 'カード', [w * 0.64, h * 0.637, w * 0.25, h * 0.034]);
  write(pen, 'ここにタッチ', [w * 0.625, h * 0.673, w * 0.28, h * 0.03], { weight: 700 });
  [['入庫', '#1f8a48'], ['出庫', '#d07a1c']].forEach(([text = '', color = ''], index) => {
    fillBox(pen, color, w * (0.1 + 0.42 * index), h * 0.755, w * 0.38, h * 0.075);
    write(pen, text, [w * (0.14 + 0.42 * index), h * 0.762, w * 0.3, h * 0.062]);
  });
  write(pen, '領収書', [w * 0.12, h * 0.865, w * 0.2, h * 0.034], { color: INK });
  write(pen, '呼出', [w * 0.68, h * 0.865, w * 0.2, h * 0.034], { color: INK });
};
export const screen: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0b2831', 0, 0, w, h);
  fillBox(pen, '#0f4250', 0, 0, w, h * 0.2);
  write(pen, 'いらっしゃいませ', [w * 0.12, h * 0.03, w * 0.76, h * 0.14], { color: '#cfeef0' });
  write(pen, '入庫', [w * 0.24, h * 0.23, w * 0.52, h * 0.42], { color: '#7ff0c0' });
  write(pen, '車内の無人を確認してください', [w * 0.05, h * 0.71, w * 0.9, h * 0.17], { color: '#d3eee8' });
};

/** 操作盤上面的螢幕：四個角落的攝影機拍到的門廳，出來以後看裡面還有沒有人。 */
export const roomMonitor: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0a0d0e', 0, 0, w, h);
  for (const camera of [0, 1, 2, 3]) {
    const [wide, tall] = [w * 0.485, h * 0.48];
    const [left, top] = [(camera % 2) * w * 0.515, Math.floor(camera / 2) * h * 0.52];
    // 左右兩個角落看到的是相反的。
    const lean = camera % 2 === 0 ? 1 : -1;
    const area = (color: string, corners: readonly (readonly [number, number])[]): void => {
      pen.fillStyle = color;
      pen.beginPath();
      corners.forEach(([x, y]) => {
        pen.lineTo(left + wide * (0.5 + lean * x), top + tall * y);
      });
      pen.fill();
    };
    fillBox(pen, '#83918f', left, top, wide, tall);
    area('#a3b0ad', [[-0.5, 0], [0.14, 0], [0.14, 0.34], [-0.5, 0.5]]);
    area('#5b6664', [[-0.5, 0.5], [0.14, 0.34], [0.5, 0.48], [0.5, 1], [-0.5, 1]]);
    area('#c59a2b', [[-0.34, 0.96], [0, 0.42], [0.15, 0.42], [0.2, 0.96]]);
    area('#a5b3b0', [[-0.27, 0.96], [0.025, 0.44], [0.125, 0.44], [0.13, 0.96]]);
    write(pen, String(camera + 1), [left + wide * 0.03, top + tall * 0.05, wide * 0.12, tall * 0.24], { color: '#eef6f3' });
  }
};

// ── 塔裡面 ───────────────────────────────────────────────────────────────

/** 後牆左右的說明板：標題一條、下面一行一行，前面是編號或打勾的格子。 */
const board = (color: string, title: string, rows: readonly string[], numbered: boolean): SignPainter => (pen, w, h) => {
  fillBox(pen, '#e3e5e1', 0, 0, w, h);
  fillBox(pen, color, 0, 0, w, h * 0.2);
  write(pen, title, [w * 0.08, h * 0.03, w * 0.84, h * 0.14]);
  const step = 0.76 / rows.length;
  rows.forEach((row, index) => {
    const y = h * (0.225 + step * index);
    const box = h * step * 0.66;
    fillBox(pen, color, w * 0.05, y + h * step * 0.17, box, box);
    if (numbered) {
      write(pen, String(index + 1), [w * 0.05, y + h * step * 0.17, box, box]);
    } else {
      fillBox(pen, '#e3e5e1', w * 0.05 + box * 0.12, y + h * step * 0.17 + box * 0.12, box * 0.76, box * 0.76);
      write(pen, '✓', [w * 0.05, y + h * step * 0.12, box, box], { color: RED });
    }
    write(pen, row, [w * 0.08 + box, y + h * step * 0.14, w * 0.88 - box, h * step * 0.72], { color: INK });
    fillBox(pen, '#aeb4b4', w * 0.05, y + h * step * 0.985, w * 0.9, h * 0.004);
  });
};
export const howTo = board('#1d5f9a', 'ご利用方法', ['前向きで入庫', '前進の表示で進む', '停車の表示で止まる', '降りて操作盤へ'], true);
export const checks = board(RED, '降りる前に確認', ['エンジン停止', 'サイドブレーキ', 'ミラーをたたむ', '車内 無人確認'], false);

/** 側牆的長條標示：左邊一個色塊。 */
const strip = (color: string, mark: string, text: string): SignPainter => (pen, w, h) => {
  fillBox(pen, '#e3e5e1', 0, 0, w, h);
  fillBox(pen, color, 0, 0, h, h);
  write(pen, mark, [h * 0.14, h * 0.12, h * 0.72, h * 0.76]);
  write(pen, text, [h * 1.12, h * 0.14, w - h * 1.24, h * 0.72], { color: INK });
};
export const engineOff = strip(RED, '!', 'エンジン停止');
export const handBrake = strip(RED, '!', 'サイドブレーキ');
export const nobodyInside = strip('#1d5f9a', 'i', '無人確認');
export const stopButton = plate(SUN, RED, '非常停止');
export const highVoltage = plate(SUN, INK, '高電圧注意');
export const cabinetName = plate('#e3e5e1', INK, '制御盤');
