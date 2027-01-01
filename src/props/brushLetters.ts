// 毛筆字：各家電腦與手機不一定有行書的字型，旅館的名字與告示就一筆一筆自己寫。
// 每個字畫在 100 × 100 的格子裡（x 往右、y 往下）；一筆是幾個點，最後的字母是收筆：t 停住、s 撇出去、h 鉤起來；大寫的轉彎是圓的。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Pen } from './japanSigns';

const STROKES: Readonly<Record<string, string>> = {
  綿:
    '25 4 11 25 30 28 t/37 15 9 47 38 43 t/32 34 40 48 t/24 46 24 95 h/14 60 7 79 t/34 60 40 72 t/75 2 68 15 s/56 16 58 47 t/56 17 90 14 88 46 t/59 31 87 29 t/' +
    '58 45 87 43 t/49 58 51 85 t/50 59 95 56 94 82 85 78 h/73 46 73 98 s',
  雪: '25 9 77 7 t/15 22 9 39 t/14 24 90 21 81 38 h/50 8 50 49 t/27 31 38 34 t/25 42 37 45 t/62 29 73 32 t/62 41 75 45 t/21 58 79 55 78 94 t/27 75 76 73 t/17 93 79 91 t',
  楼:
    '4 31 38 28 t/22 5 22 96 t/21 33 3 65 S/24 42 36 55 t/53 8 61 18 t/87 6 78 18 s/46 25 96 22 t/70 3 70 50 t/68 26 45 47 s/72 26 95 44 t/67 50 53 75 87 95 t/' +
    '84 60 74 82 45 98 S/43 69 98 65 t',
  バ: '30 28 26 56 8 84 S/56 26 72 50 91 80 T/76 6 82 19 t/91 3 97 15 t',
  ッ: '24 46 30 62 t/46 42 52 58 t/79 42 70 70 38 94 S',
  ク: '40 6 30 32 10 54 S/36 22 82 20 66 62 26 95 S',
  駐:
    '11 10 10 61 t/11 11 43 9 t/12 26 40 25 t/12 42 40 41 t/26 11 26 59 t/10 60 47 57 44 91 34 86 h/10 73 4 88 t/18 73 20 84 t/26 72 29 82 t/35 70 39 78 t/71 4 78 14 t/' +
    '54 27 95 24 t/57 55 92 53 t/74 26 74 90 t/52 92 98 89 t',
  車: '18 17 83 14 t/23 31 26 67 t/23 32 78 29 76 66 t/27 48 75 47 t/26 65 75 64 t/6 83 95 80 t/50 2 50 99 s',
  に: '18 12 11 50 17 90 28 74 H/46 28 88 25 t/43 62 52 82 91 80 T',
  ご: '20 24 74 21 63 33 h/18 66 36 87 84 82 T/79 6 85 18 t/92 3 98 14 t',
  協: '4 38 39 35 t/21 7 21 95 t/47 18 90 15 83 47 73 42 h/68 3 64 28 44 48 S/38 63 63 60 60 93 52 88 h/51 51 48 74 34 96 S/69 62 96 59 92 94 83 89 h/82 51 79 74 63 97 S',
  力: '12 34 85 30 76 90 58 81 h/48 4 43 48 10 96 S',
  く: '68 5 26 49 72 96 T',
  だ: '8 29 58 25 t/37 7 28 48 8 90 S/57 52 88 50 t/52 73 62 91 93 87 T/78 9 84 21 t/91 5 97 17 t',
  さ: '12 33 87 27 t/42 5 56 36 71 60 T/27 62 36 88 74 91 T',
  い: '14 22 18 64 34 86 44 68 H/70 27 84 44 89 68 T',
  御:
    '25 4 6 27 S/27 28 4 55 S/17 46 17 97 t/43 5 31 25 s/39 18 63 16 t/28 35 66 32 t/48 18 48 80 t/34 52 34 85 t/50 59 64 57 t/27 90 67 78 t/73 14 93 12 89 58 80 51 h/' +
    '74 14 74 98 s',
  宿: '50 2 50 13 t/14 18 9 36 t/15 21 89 18 79 34 h/31 32 8 63 S/21 51 21 98 t/39 41 93 38 t/64 40 57 54 s/45 55 45 93 t/46 56 87 54 85 92 t/47 73 84 72 t/47 91 85 90 t',
  貸:
    '25 3 6 29 S/16 19 16 43 t/33 19 80 14 t/51 3 63 29 92 41 84 30 H/74 3 83 10 t/27 47 27 84 t/28 48 75 46 73 84 t/29 59 72 58 t/29 71 72 70 t/28 82 73 81 t/' +
    '38 86 13 99 s/62 86 87 98 t',
  切: '4 43 45 31 t/23 8 23 72 47 60 t/48 22 91 19 83 90 65 82 h/68 22 62 60 36 97 S',
  風: '19 8 18 55 4 97 S/20 9 80 6 79 60 97 95 97 74 H/64 19 36 27 s/33 37 33 61 t/34 38 67 36 65 60 t/35 59 65 58 t/50 26 50 85 t/27 89 69 81 t/62 71 73 89 t',
  呂: '29 8 31 40 t/30 9 73 7 70 39 t/32 38 70 37 t/53 40 45 54 s/19 57 22 97 t/20 58 83 56 79 96 t/23 94 79 93 t',
  内: '19 26 19 97 t/20 27 83 24 82 93 69 87 h/50 3 49 34 29 69 S/50 41 71 65 t',
  湯:
    '12 7 24 17 t/4 34 16 43 t/5 93 23 62 s/42 6 42 42 t/43 7 84 5 82 41 t/44 24 81 23 t/44 40 82 39 t/33 54 97 50 t/48 56 29 82 S/45 66 90 62 83 97 70 91 h/' +
    '62 66 38 98 S/77 65 54 98 S',
};

/** 寫一行（或一直排）毛筆字，塞滿 [x, y, 寬, 高]；weight 是筆畫多粗（格子的單位）。 */
export function brush(pen: Pen, text: string, [x, y, width, height]: readonly [number, number, number, number], color: string, weight = 10, vertical = false): void {
  const letters = [...text];
  const [stepX, stepY] = vertical ? [0, height / letters.length] : [width / letters.length, 0];
  const size = vertical ? Math.min(width, stepY * 0.94) : Math.min(height, stepX * 0.94);
  const lean = (-28 * Math.PI) / 180;
  pen.fillStyle = color;
  pen.beginPath();
  letters.forEach((letter, index) => {
    const [left, top] = vertical ? [x + (width - size) / 2, y + stepY * (index + 0.5) - size / 2] : [x + stepX * (index + 0.5) - size / 2, y + (height - size) / 2];
    for (const stroke of (STROKES[letter] ?? '').split('/').filter(Boolean)) {
      const words = stroke.split(' ');
      const [end, numbers] = [words.at(-1) ?? 't', words.slice(0, -1).map(Number)];
      const points = Array.from({ length: numbers.length / 2 }, (_, at) => new Vector3(numbers[at * 2], numbers[at * 2 + 1], 0));
      const path = new CatmullRomCurve3(points, false, 'catmullrom', end < 'a' ? 0.5 : 0);
      const [long, kind] = [path.getLength(), end.toLowerCase()];
      const dabs = Math.ceil(long / 1.4);
      for (let dab = 0; dab <= dabs; dab += 1) {
        const [gone, spot] = [(long * dab) / dabs, path.getPointAt(dab / dabs)];
        const rest = long - gone;
        // 起筆頓一下；停住的收筆再頓一下，撇與鉤越來越細。
        const press = (0.84 + 0.3 * Math.exp(-gone / 6) + (kind === 't' ? 0.24 * Math.exp(-rest / 6) : 0))
          * (kind === 't' ? 1 : Math.min(1, 0.12 + rest / (kind === 's' ? long * 0.62 : 9)));
        const radius = (weight * press * size) / 200;
        const [cx, cy] = [left + (spot.x * size) / 100, top + (spot.y * size) / 100];
        pen.moveTo(cx + radius * Math.cos(lean), cy + radius * Math.sin(lean));
        pen.ellipse(cx, cy, radius, radius * 0.62, lean, 0, Math.PI * 2);
      }
    }
  });
  pen.fill();
}
