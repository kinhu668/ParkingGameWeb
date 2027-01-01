// 5-6 窄巷兩側（towerWest*.ts、towerEast*.ts）店裡的東西：都放在玻璃後面，店裡的燈光由 interior()（riverShopsKit.ts）照上去。
// 回傳零件，放在哪裡由各間決定；單位是英尺，y 是東西的底。
import { SphereGeometry, type BufferGeometry } from 'three';
import { face, item, plain, turned as lathe } from './interiorKit';
import { tinted } from './lotProps';
import { bar, only, roller, shade, type Point } from './partShapes';
import { spread } from './plazaStores';

const ball = (radius: number, x: number, y: number, z: number, color: number, low: boolean, flat = 1): BufferGeometry =>
  plain(tinted(new SphereGeometry(radius, low ? 5 : 9, low ? 3 : 6).scale(1, flat, 1).translate(x, y, z), color));

/** 小學生的硬書包，正面朝外：頂上是圓的，蓋子翻到下面扣住。 */
export function schoolBag(x: number, y: number, z: number, color: number, low: boolean): BufferGeometry[] {
  const [half, tall] = [0.43, 1];
  return [
    item(x - half, x + half, y, y + tall - 0.2, z - 0.3, z + 0.28, shade(color, 0.72)),
    plain(roller(0.31, 2 * half + 0.05, x, y + tall - 0.26, z, color)),
    item(x - half - 0.03, x + half + 0.03, y + 0.14, y + tall - 0.24, z + 0.2, z + 0.33, color),
    face(x - 0.08, x + 0.08, y + 0.06, y + 0.16, z + 0.34, 0xc9c6b8),
    ...(low ? [] : [
      face(x - half + 0.03, x + half - 0.03, y + 0.2, y + 0.225, z + 0.335, shade(color, 1.35)),
      face(x - half + 0.03, x + half - 0.03, y + tall - 0.42, y + tall - 0.4, z + 0.335, shade(color, 1.35)),
    ]),
  ];
}

const DISHES = {
  /** 拿坡里麵：盤子、一團橘紅的麵、青椒。 */
  napolitan: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.02, y + 0.03], [0.3, y + 0.03], [0.42, y + 0.09]], x, z, 0xece8dd, low ? 7 : 14),
    ball(0.3, x, y + 0.1, z, 0xd8602a, low, 0.55),
    ...(low ? [] : [ball(0.07, x - 0.1, y + 0.26, z + 0.08, 0x4f7f3a, true), ball(0.06, x + 0.12, y + 0.24, z + 0.1, 0xc83a28, true)]),
  ],
  /** 哈密瓜蘇打：高的杯子、一球冰淇淋、一顆櫻桃。 */
  soda: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.17, y], [0.17, y + 0.05], [0.05, y + 0.1], [0.06, y + 0.2], [0.17, y + 0.34], [0.19, y + 0.86]], x, z, 0x4fbf5a, low ? 6 : 12),
    ball(0.17, x, y + 0.9, z, 0xf6efdc, low),
    ...(low ? [] : [ball(0.055, x + 0.05, y + 1.09, z + 0.03, 0xd02a2a, true)]),
  ],
  /** 布丁：高腳盤、焦糖。 */
  pudding: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.2, y], [0.04, y + 0.06], [0.04, y + 0.24], [0.34, y + 0.32]], x, z, 0xd3dde0, low ? 7 : 12),
    lathe([[0.22, y + 0.32], [0.17, y + 0.56]], x, z, 0xeebf52, low ? 6 : 12),
    lathe([[0.175, y + 0.56], [0.02, y + 0.575]], x, z, 0x6a3214, low ? 6 : 12),
  ],
  /** 百匯。 */
  parfait: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.18, y], [0.05, y + 0.06], [0.05, y + 0.2], [0.14, y + 0.5], [0.2, y + 0.82]], x, z, 0xe79aa8, low ? 6 : 12),
    ball(0.19, x, y + 0.88, z, 0xf8f3e6, low),
    ...(low ? [] : [ball(0.08, x - 0.1, y + 1.02, z + 0.1, 0xd23238, true), ball(0.07, x + 0.12, y + 1, z + 0.05, 0xf0c23a, true)]),
  ],
  /** 咖哩飯。 */
  curry: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.02, y + 0.03], [0.32, y + 0.03], [0.44, y + 0.09]], x, z, 0xe6e9ea, low ? 7 : 14),
    ball(0.22, x - 0.12, y + 0.08, z, 0xf4efe0, low, 0.6),
    ball(0.24, x + 0.12, y + 0.07, z + 0.02, 0x8a4c1c, low, 0.4),
  ],
  /** 一杯咖啡與碟子。 */
  coffee: (x: number, y: number, z: number, low: boolean): BufferGeometry[] => [
    lathe([[0.02, y + 0.03], [0.24, y + 0.05]], x, z, 0xe9e4d6, low ? 6 : 12),
    lathe([[0.08, y + 0.05], [0.14, y + 0.26]], x, z, 0xf0ebdf, low ? 6 : 12),
    lathe([[0.13, y + 0.23], [0.01, y + 0.232]], x, z, 0x3a1e10, low ? 6 : 12),
  ],
} as const;
/** 食品模型：一排，每一個底下一張小價目。 */
export function foodModels(kinds: readonly (keyof typeof DISHES)[], [x0, x1]: readonly [number, number], y: number, z: number, low: boolean): BufferGeometry[] {
  return spread(x0, x1, kinds.length).flatMap((x, index) => [
    ...(kinds[index] === undefined || (low && index % 2 === 1) ? [] : DISHES[kinds[index]](x, y, z, low)),
    ...(low ? [] : [face(x - 0.2, x + 0.2, y + 0.01, y + 0.16, z + 0.45, 0xf2ecd8)]),
  ]);
}

/** 圓的椅面、一根腳；cushion 是椅面的顏色。 */
export const stool = (x: number, z: number, high: number, cushion: number, low: boolean): BufferGeometry[] => [
  lathe([[0.5, high - 0.22], [0.52, high - 0.05], [0.02, high]], x, z, cushion, low ? 6 : 12),
  lathe([[0.42, 0], [0.4, 0.06], [0.07, 0.12], [0.07, high - 0.2]], x, z, 0x8d9294, low ? 5 : 8),
];
/** 湯碗，裡面是湯與麵。 */
export const bowl = (x: number, y: number, z: number, color: number, broth: number, low: boolean): BufferGeometry[] => [
  lathe([[0.16, y], [0.18, y + 0.05], [0.36, y + 0.3]], x, z, color, low ? 6 : 12),
  lathe([[0.33, y + 0.26], [0.01, y + 0.27]], x, z, broth, low ? 6 : 12),
];
/** 茶葉罐：鐵皮的身體、套上去的蓋子、中間一圈和紙的標籤。 */
export const canister = (x: number, y: number, z: number, tall: number, color: number, low: boolean): BufferGeometry[] => [
  lathe([[0.26, y], [0.26, y + tall * 0.78]], x, z, color, low ? 6 : 12),
  lathe([[0.275, y + tall * 0.74], [0.275, y + tall * 0.97], [0.24, y + tall], [0.02, y + tall]], x, z, shade(color, 1.25), low ? 6 : 12),
  ...(low ? [] : [lathe([[0.266, y + tall * 0.2], [0.266, y + tall * 0.6]], x, z, 0xe6dcc0, 12)]),
];
/** 麻布的咖啡豆袋：鼓鼓的，開口捲下來，看得到豆子。 */
export const beanSack = (x: number, y: number, z: number, tall: number, low: boolean): BufferGeometry[] => {
  const jute = 0xb0925f;
  return [
    lathe(
      [[0.42, y], [0.56, y + tall * 0.24], [0.54, y + tall * 0.6], [0.46, y + tall * 0.86], [0.55, y + tall * 0.9], [0.55, y + tall], [0.44, y + tall]], x, z, jute, low ? 6 : 11,
    ),
    lathe([[0.45, y + tall * 0.95], [0.02, y + tall * 1.02]], x, z, 0x3c2113, low ? 6 : 11),
  ];
};
/** 理髮椅：厚的椅墊與椅背、扶手、圓盤的底座；面向 +Z。 */
export const barberChair = (x: number, z: number, leather: number, low: boolean): BufferGeometry[] => [
  lathe([[1, 0], [0.98, 0.12], [0.22, 0.2], [0.2, 1.2]], x, z, 0xa9aeb0, low ? 7 : 14),
  item(x - 0.85, x + 0.85, 1.35, 1.85, z - 0.8, z + 0.85, leather),
  item(x - 0.8, x + 0.8, 1.85, 3.9, z - 1.05, z - 0.72, leather),
  item(x - 0.45, x + 0.45, 4, 4.7, z - 1, z - 0.72, leather),
  ...[-1, 1].flatMap((side) => [
    item(x + side * 0.98 - 0.14, x + side * 0.98 + 0.14, 2.4, 2.62, z - 0.8, z + 0.6, 0xd9d6cb),
    item(x + side * 0.98 - 0.07, x + side * 0.98 + 0.07, 1.4, 2.4, z - 0.1, z + 0.1, 0xa9aeb0),
  ]),
  item(x - 0.6, x + 0.6, 0.5, 0.62, z + 0.95, z + 1.5, 0xa9aeb0),
];
/** 靠牆立著的東西：掃帚、梯子、木框。 */
export const leaning = (from: Point, to: Point, thick: number, color: number): BufferGeometry => plain(only(bar(from, to, thick, color), 'left', 'right', 'up', 'down', 'front'));
