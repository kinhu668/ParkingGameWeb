// 5-4 夜街盡頭的高架鐵路：鉚釘的鋼板樑漆一條綠帶、隔音牆、碎石道床、電車線的門型架，
// 上面停著一列等著開的通勤電車——一整排亮著的車窗，腰上一道綠線。座標就是關卡的座標，橋面在 y = 21.5。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { glowing, sheet } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import type { Build } from './neonKit';
import { board } from './neonCrossingGlow';
import { COLUMNS, FRONT } from './neonCrossingShops';
import { block, only, strip } from './partShapes';
import { wire } from './wires';

/** 樑的正面、樑的上下、橋面、隔音牆的頂、軌道的中心。 */
const [WEB, SOFFIT, DECK, WALL_TOP, TRACK] = [FRONT + 1.7, 15.5, 21.5, 24.4, -170] as const;
const SPAN = 22;

/** 一格鋼板樑：上下兩排鉚釘、中間一條綠帶、雨水流下來的鏽。下面的店把下緣照亮。 */
const girder: SignPainter = (pen, w, h) => {
  const steel = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#5a6163'], [0.5, '#6c7273'], [1, '#a3967e']] as const) {
    steel.addColorStop(stop, color);
  }
  pen.fillStyle = steel;
  pen.fillRect(0, 0, w, h);
  fillBox(pen, '#1f7a44', 0, h * 0.3, w, h * 0.27);
  fillBox(pen, '#2c9656', 0, h * 0.3, w, h * 0.04);
  const rng = createRng(631);
  for (let streak = 0; streak < 26; streak += 1) {
    const [x, top] = [rng() * w, h * (rng() < 0.5 ? 0 : 0.57)];
    fillBox(pen, `rgba(${rng() < 0.4 ? '96,52,24' : '20,22,24'},${0.1 + 0.18 * rng()})`, x, top, 1 + 2 * rng(), h * (0.12 + 0.3 * rng()));
  }
  // 鉚釘：上下翼板各一排，加勁板兩側各一排。
  for (const y of [0.05, 0.94]) {
    for (let x = 2; x < w; x += 4) {
      fillBox(pen, 'rgba(12,14,16,.6)', x, h * y, 2, 2);
      fillBox(pen, 'rgba(220,220,205,.5)', x, h * y - 1, 1, 1);
    }
  }
  for (let post = 0; post < 4; post += 1) {
    for (let y = h * 0.1; y < h * 0.9; y += 4) {
      fillBox(pen, 'rgba(12,14,16,.45)', ((post + 0.5) / 4) * w - 5, y, 2, 2);
      fillBox(pen, 'rgba(12,14,16,.45)', ((post + 0.5) / 4) * w + 4, y, 2, 2);
    }
  }
};
/** 站名的燈箱：掛在車站入口上方的樑上，下緣是這條線的綠色。 */
const stationName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f2f4ee', 0, 0, w, h);
  fillBox(pen, '#1f8a4a', 0, h * 0.84, w, h * 0.16);
  write(pen, 'ゆうひ通り駅', [w * 0.05, h * 0.1, w * 0.58, h * 0.66], { color: '#16181a' });
  write(pen, 'Yuhi-dori Sta.', [w * 0.68, h * 0.28, w * 0.27, h * 0.36], { color: '#3a4044', weight: 700 });
};

/** 一節車廂的側面：銀色的車身、綠線，四扇門、門之間的大窗，裡面是站著與坐著的乘客。 */
const CAR = [64, 9.8] as const;
const carSide =
  (seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    const steel = pen.createLinearGradient(0, 0, 0, h);
    for (const [stop, color] of [[0, '#4e5457'], [0.2, '#6a7072'], [0.62, '#595f62'], [1, '#2f3437']] as const) {
      steel.addColorStop(stop, color);
    }
    pen.fillStyle = steel;
    pen.fillRect(0, 0, w, h);
    fillBox(pen, '#2f9a4a', 0, h * 0.075, w, h * 0.06);
    fillBox(pen, '#2f9a4a', 0, h * 0.62, w, h * 0.13);
    const [top, sill, foot] = [h * 0.2, h * 0.59, h * 0.95];
    const inside = (x: number, wide: number, bottom: number): void => {
      const light = pen.createLinearGradient(0, top, 0, bottom);
      light.addColorStop(0, '#fffef2');
      light.addColorStop(0.35, '#f3ecd2');
      light.addColorStop(1, '#b8ab8c');
      pen.fillStyle = light;
      pen.fillRect(x, top, wide, bottom - top);
      // 車廂裡的廣告與扶手，乘客的頭與肩膀。
      fillBox(pen, ['#8ac0e0', '#f0a8a0', '#f4d870'][Math.floor(rng() * 3)] ?? '#8ac0e0', x + wide * 0.12, top + 1, wide * 0.3, h * 0.045);
      for (let at = x + wide * 0.1 * rng(); at < x + wide - 2; at += h * (0.12 + 0.16 * rng())) {
        const [tall, half] = [h * (0.2 + 0.07 * rng()), h * 0.05];
        pen.fillStyle = ['#2a2620', '#3a3430', '#23303a', '#5a4a3a'][Math.floor(rng() * 4)] ?? '#2a2620';
        pen.beginPath();
        pen.arc(Math.min(at + half, x + wide - half * 0.7), sill - tall + half * 0.7, half * 0.62, 0, Math.PI * 2);
        pen.fill();
        pen.fillRect(at, sill - tall + half * 1.3, Math.min(half * 2, x + wide - at), bottom - sill + tall - half * 1.3);
      }
    };
    for (let door = 0; door < 4; door += 1) {
      const x = w * (0.085 + door * 0.243);
      const wide = w * 0.062;
      fillBox(pen, '#747b7d', x - 1, h * 0.17, wide + 2, foot - h * 0.17);
      inside(x + wide * 0.08, wide * 0.36, sill);
      inside(x + wide * 0.56, wide * 0.36, sill);
      fillBox(pen, '#3a3f41', x + wide * 0.48, h * 0.17, wide * 0.05, foot - h * 0.17);
      if (door < 3) {
        inside(x + wide + w * 0.02, w * 0.141, sill);
        fillBox(pen, '#6a7072', x + wide + w * 0.088, top, w * 0.004, sill - top);
      }
    }
    // 車門上的指示燈、車號、種別。
    fillBox(pen, '#ffb02a', w * 0.42, h * 0.145, w * 0.05, h * 0.045);
    fillBox(pen, 'rgba(20,24,28,.7)', 0, h * 0.95, w, h * 0.05);
  };
const CARS = [carSide(641), carSide(643), carSide(647)] as const;

function train({ parts, faces, low }: Build): void {
  const [half, floor] = [4.8, 24] as const;
  for (let car = 0; car < 10; car += 1) {
    const x = -262 + car * 66;
    const size = CAR;
    faces.push({ size, shape: flat(size, [x + 33, floor + CAR[1] / 2, TRACK + half]), paint: CARS[car % 3] ?? CARS[0], glow: 1.4, px: 11 });
    const [x0, x1, top] = [x + 1, x + 65, floor + CAR[1]];
    // 圓弧的車頂；兩節之間的走道是黑的。
    for (let part = 0; part < (low ? 1 : 4); part += 1) {
      const wide = (x1 - x0) / (low ? 1 : 4);
      parts.metal.push(strip(x0 + part * wide, x0 + (part + 1) * wide, [[TRACK + half, top], [TRACK + 3.2, top + 0.9], [TRACK - 3.2, top + 0.9], [TRACK - half, top]], 0x9aa0a2));
    }
    parts.metal.push(only(block(x0, x1, floor, top, TRACK - half, TRACK + half - 0.3, 0x6c7375), 'left', 'right', 'back'));
    parts.trim.push(only(block(x - 1, x + 1, floor + 0.4, top - 0.4, TRACK - 3, TRACK + 3, 0x141618), 'front', 'up'));
    for (const at of low ? [33] : [17, 49]) {
      parts.trim.push(only(block(x + at - 6, x + at + 6, top + 0.9, top + 1.9, TRACK - 3, TRACK + 3, 0x7c8486), 'front', 'left', 'right', 'up'));
    }
    if (car % 3 === 1) {
      // 集電弓。
      for (const [z0, z1, y0, y1] of [[TRACK - 1.6, TRACK + 1.6, top + 4.9, top + 5.1], [TRACK - 0.2, TRACK + 0.2, top + 1, top + 5]] as const) {
        parts.trim.push(only(block(x + 7.6, x + 8.4, y0, y1, z0, z1, 0x2c3032), 'front', 'left', 'right'));
      }
    }
  }
}

export function viaduct(build: Build): void {
  const { parts, faces, options, low } = build;
  const size = [SPAN, DECK - SOFFIT] as const;
  for (const x of COLUMNS.slice(0, -1)) {
    const middle = x + SPAN / 2;
    const near = x > -60 && x < 170;
    faces.push({ size, shape: flat(size, [middle, (SOFFIT + DECK) / 2, WEB]), paint: girder, glow: 0.8, px: 12 });
    // 上下翼板、加勁板、底面、隔音牆與它的立柱。
    parts.metal.push(
      only(block(x, x + SPAN, SOFFIT - 0.25, SOFFIT, FRONT, WEB + 0.8, 0x737a7b), 'front', 'down'),
      only(block(x, x + SPAN, DECK - 0.1, DECK + 0.15, WEB - 0.5, WEB + 0.9, 0x737a7b), 'front', 'up', 'down'),
    );
    parts.trim.push(only(block(x, x + SPAN, DECK + 0.15, WALL_TOP, WEB - 0.6, WEB - 0.3, 0x8f979a), 'front', 'up'));
    for (let post = 0; post < (near ? 4 : 2); post += 1) {
      const at = x + ((post + 0.5) * SPAN) / (near ? 4 : 2);
      parts.metal.push(only(block(at - 0.12, at + 0.12, SOFFIT, DECK - 0.1, WEB, WEB + 0.6, 0x6d7475), 'front', 'left', 'right'));
      if (near || post === 0) {
        parts.trim.push(only(block(at - 0.16, at + 0.16, DECK + 0.15, WALL_TOP + 0.15, WEB - 0.3, WEB + 0.05, 0x5c6467), 'front', 'left', 'right', 'up'));
      }
    }
    // 道床、鐵軌與後面的矮牆。
    parts.trim.push(
      only(block(x, x + SPAN, DECK, DECK + 0.6, TRACK - 14, TRACK + 13, 0x4c4a47), 'up'),
      only(block(x, x + SPAN, 13, WALL_TOP, TRACK - 17, TRACK - 16, 0x6a7072), 'front', 'back', 'up'),
    );
    for (const z of low ? [] : [-1.75, 1.75, -11.5, -8]) {
      parts.trim.push(only(block(x, x + SPAN, DECK + 0.6, DECK + 1.1, TRACK + z - 0.12, TRACK + z + 0.12, 0x9a948c), 'up', 'front'));
    }
  }
  board(build, [43.5, 60.5, SOFFIT + 0.45, SOFFIT + 3.25], WEB + 0.3, stationName, { glow: 1.15, px: 20, deep: 0.7 });
  train(build);
  // 電車線：一座一座的門型架，中間拉著吊線與電線。
  const frames = [-134, -68, -2, 86, 152, 218, 284] as const;
  for (const x of frames) {
    for (const z of [TRACK + 12.6, TRACK - 15.4]) {
      parts.trim.push(only(block(x - 0.4, x + 0.4, DECK, 44, z - 0.4, z + 0.4, 0x6d7678), 'front', 'left', 'right', 'up'));
    }
    parts.trim.push(only(block(x - 0.35, x + 0.35, 41.6, 43, TRACK - 15, TRACK + 12.2, 0x6d7678), 'front', 'left', 'right', 'up', 'down'));
    if (x > -100 && x < 200) {
      parts.trim.push(only(block(x - 0.12, x + 0.12, 38.4, 41.6, TRACK - 0.12, TRACK + 0.12, 0x9aa0a2), 'front', 'left', 'right'));
      const lamp = only(block(x - 0.45, x + 0.45, 40.4, 41, TRACK + 11.6, TRACK + 12.2, 0xffffff), 'front', 'down');
      parts.inside.push(glowing(lamp, options.lampsLit ? [1.6, 1.62, 1.5] : [0.4, 0.4, 0.4]));
    }
  }
  frames.slice(0, -1).forEach((x, index) => {
    const next = frames[index + 1] ?? x;
    for (const [y, sag] of [[41.2, 1.6], [38.4, 0]] as const) {
      parts.wires.push(wire(new Vector3(x, y, TRACK), new Vector3(next, y, TRACK), 0.05, sag, options.detail));
    }
  });
  // 後牆：從空中看下去，橋下的店是有屋頂的。
  parts.stucco.push(sheet(-311, 393, 0, 13, TRACK - 16.5, 0x3a3a3c, 4, 1).rotateY(Math.PI).translate(82, 0, 2 * (TRACK - 16.5)));
}
