// 4-6 票亭島上的機器：出場的收費機（朝北，就在駕駛的窗邊）、進場的取票機（朝南）、監視器的桿子、垃圾桶。
import { Vector3, type BufferGeometry } from 'three';
import { bent, place, type AlleyParts } from './alleyKit';
import { arrow, AROUND, BLACK, BLUE, GRAPHITE, lit, PANEL_WHITE, PAY_X, REFLECTIVE, round, SHOWN, TICKET_X, YELLOW } from './airportBoothKit';
import { grime, smudge } from './cityGarageKit';
import type { Rgb } from './interiorKit';
import { block, only, polygons } from './partShapes';
import { rounded } from './publicGarageIsland';
import { lettering } from './signLetters';
import { panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

export interface MachineWords {
  readonly insert: string;
  readonly help: string;
  readonly take: string;
  readonly cameras: string;
}

/** 機器的正面離島的中線多遠；半寬。 */
const FRONT_Z = 1.42;
const HALF = 0.72;
const DEEP = -1.06;
/** 面板往後仰：下緣與上緣的高度，上緣退多少。 */
const FACE = { low: 2.35, high: 4.45, back: 0.32 } as const;

/** 機身照朝 +Z 做，正面的下半截在 z = 0。側面是一片折線：腳、往後仰的面板、往前伸的帽簷。 */
function body(side: AlleyParts, accent: number, low: boolean): void {
  side.metal.push(only(block(-HALF - 0.08, HALF + 0.08, 0, 0.08, DEEP - 0.08, 0.06, 0x686b69), ...AROUND, 'up'));
  side.trim.push(
    ...rounded({ x0: -HALF, x1: HALF, back: DEEP, front: 0, top: 0 }, 0.12, low ? 1 : 4, [[0.03, 0.08], [0.03, 0.34]], GRAPHITE),
    ...rounded({ x0: -HALF, x1: HALF, back: DEEP, front: 0, top: 0 }, 0.12, low ? 1 : 4, [[0, 0.34], [0, FACE.low]], PANEL_WHITE),
  );
  // 上半截：兩片側板與背板；正面是另外貼上去的、往後仰的面板。
  const outline = [[0, FACE.low], [-FACE.back, FACE.high + 0.12], [DEEP, FACE.high + 0.12], [DEEP, FACE.low]] as const;
  const at = (x: number, [z, y]: readonly [number, number]): Vector3 => new Vector3(x, y, z);
  const inside = new Vector3(0, 3.4, DEEP / 2);
  side.trim.push(
    polygons([-HALF, HALF].map((x) => outline.map((point) => at(x, point))), PANEL_WHITE, inside),
    polygons([[at(-HALF, outline[3]), at(HALF, outline[3]), at(HALF, outline[2]), at(-HALF, outline[2])]], PANEL_WHITE, inside),
    // 帽簷：一片彎下來的鐵皮，顏色分得出是哪一種機器。
    ...rounded({ x0: -HALF - 0.1, x1: HALF + 0.1, back: DEEP - 0.06, front: 0.24, top: 0 }, 0.1, low ? 1 : 4, [[0.06, FACE.high + 0.1], [0, FACE.high + 0.14], [0, FACE.high + 0.42], [0.07, FACE.high + 0.5], [0.3, FACE.high + 0.52]], accent),
    only(block(-HALF - 0.04, HALF + 0.04, FACE.high + 0.1, FACE.high + 0.12, DEEP, 0.2, 0xb9bbb7), 'down'),
  );
  place(side, Math.PI, 0, DEEP, (back) => { serviceDoor(back, low); });
}

/** 背面的檢修門：另一條車道開過去就在窗邊。門縫、鎖、散熱的百葉、保養的貼紙。 */
function serviceDoor(back: AlleyParts, low: boolean): void {
  const [x0, x1, y0, y1] = [-0.6, 0.6, 0.5, 4.3];
  back.trim.push(panel(x0, x1, y0, y1, 0.02, 0x5c605f), panel(x0 + 0.025, x1 - 0.025, y0 + 0.025, y1 - 0.025, 0.04, 0xc6c7c2));
  back.metal.push(only(block(x1 - 0.2, x1 - 0.1, 2.35, 2.62, 0.04, 0.085, 0x565c5e), ...SHOWN));
  for (let slat = 0; slat < (low ? 3 : 7); slat += 1) {
    const pitch = low ? 0.2 : 0.085;
    back.trim.push(...[0.72, 3.45].map((y) => panel(-0.36, 0.36, y + slat * pitch, y + (slat + 0.5) * pitch, 0.06, 0x3a3f41)));
  }
  back.trim.push(panel(-0.4, -0.05, 2.35, 2.85, 0.06, 0xe4dfcf), panel(-0.36, -0.09, 2.68, 2.8, 0.08, 0xb5422e), ...[2.44, 2.51, 2.58].map((y) => panel(-0.36, -0.12, y, y + 0.03, 0.08, 0x6b6a64)));
  back.stains.push(grime([-HALF + 0.12, HALF - 0.12], 0.36, 1.1, 0.07, 0.3));
}

/** 面板上的東西照平的做：y 是沿著面板往上多少，再整片往後仰貼上去。 */
function onFace(piece: BufferGeometry): BufferGeometry {
  const tilt = Math.atan2(FACE.back, FACE.high - FACE.low);
  return piece.rotateX(-tilt).translate(0, FACE.low, 0);
}

function machine(side: AlleyParts, pays: boolean, words: readonly string[], options: BuildingOptions): void {
  const low = options.detail === 'low';
  const sides = low ? 10 : 20;
  const accent = pays ? YELLOW : 0x2f8a5d;
  body(side, accent, low);
  const plate = (x0: number, x1: number, y0: number, y1: number, out: number, color: number): BufferGeometry => onFace(panel(x0, x1, y0, y1, out, color));
  const on = (geometry: BufferGeometry, color: Rgb): void => { side.inside.push(lit(onFace(geometry), options, color)); };
  const text = (word: string, x: number, y: number, height: number, out: number): BufferGeometry => lettering(word, { x, y, z: out, height, depth: 0, color: 0xffffff, tracking: 0.18 }, options.detail);

  // 帽簷底下一條燈，照著整片面板；面板是黑玻璃，四周一圈不鏽鋼。
  side.inside.push(lit(only(block(-0.6, 0.6, FACE.high + 0.06, FACE.high + 0.1, 0.06, 0.14, 0), 'down', 'front', 'back'), options, [2.6, 2.75, 2.9]));
  side.steel.push(plate(-HALF, HALF, 0, 2.12, 0.004, 0xaeb2b1));
  side.enamel.push(plate(-0.62, 0.62, 0.08, 2.02, 0.02, 0x15191c));

  // 螢幕。
  on(panel(-0.5, 0.5, 1.28, 1.92, 0.035, 0), pays ? [0.05, 0.14, 0.27] : [0.03, 0.2, 0.15]);
  on(panel(-0.5, 0.5, 1.76, 1.92, 0.045, 0), pays ? [0.75, 0.48, 0.05] : [0.1, 0.55, 0.32]);
  on(text(words[0] ?? '', 0, 1.79, 0.09, 0.055), [1.5, 1.5, 1.45]);
  if (pays) {
    // 金額與兩個按鍵。
    for (const [x0, x1, y0, y1, color] of [[-0.42, 0.12, 1.52, 1.66, [1.1, 1.25, 1.35]], [-0.42, -0.06, 1.44, 1.47, [0.5, 0.62, 0.7]], [0.2, 0.42, 1.52, 1.66, [0.1, 0.75, 0.3]], [0.2, 0.42, 1.34, 1.46, [0.7, 0.13, 0.08]]] as const) {
      on(panel(x0, x1, y0, y1, 0.05, 0), color);
    }
  } else {
    on(arrow(0, 1.32, 0.05, 0.36, 0, 0), [0.5, 1.5, 0.9]);
  }

  // 票口：一圈亮的框、黑的縫；取票機吐出半張票。
  const slot = pays ? 0.86 : 0.42;
  on(panel(-0.44, 0.44, slot, slot + 0.16, 0.035, 0), pays ? [1.7, 1.05, 0.12] : [0.15, 1.7, 0.6]);
  side.trim.push(plate(-0.39, 0.39, slot + 0.045, slot + 0.115, 0.05, 0x050607));
  if (pays) {
    // 刷卡機：感應區的四顆綠燈、插卡的縫、密碼鍵；對講的圓孔與藍色的按鈕。
    side.trim.push(plate(-0.52, 0.06, 0.16, 0.74, 0.045, 0x2b3033), plate(-0.44, -0.02, 0.22, 0.26, 0.065, 0x050607));
    for (let light = 0; light < 4; light += 1) {
      on(panel(-0.42 + 0.11 * light, -0.36 + 0.11 * light, 0.65, 0.69, 0.065, 0), light < 2 ? [0.1, 1.6, 0.5] : [0.05, 0.2, 0.1]);
    }
    on(round(0.33, 0.32, 0.04, 0.115, 0, sides), [0.2, 0.75, 1.9]);
    side.trim.push(onFace(round(0.33, 0.32, 0.055, 0.085, 0xcfd3d4, sides)));
    on(text(words[1] ?? '', 0.33, 0.14, 0.07, 0.04), [1.1, 1.15, 1.2]);
  } else {
    // 一顆大的綠按鈕，外面一圈光。
    on(round(0, 0.97, 0.035, 0.21, 0, sides), [0.12, 1.9, 0.62]);
    side.trim.push(onFace(round(0, 0.97, 0.05, 0.165, 0x1d7c4c, sides)));
    on(round(0, 0.97, 0.06, 0.12, 0, sides), [0.3, 1.15, 0.6]);
    side.trim.push(polygons([[new Vector3(-0.33, 2.83, 0.0), new Vector3(0.33, 2.83, 0.0), new Vector3(0.33, 2.74, 0.24), new Vector3(-0.33, 2.74, 0.24)].reverse()], 0xf0ead6, new Vector3(0, 0, 0)));
  }
  if (!low) {
    keypad(side, pays, plate);
    // 按鍵四周手摸出來的髒。
    side.stains.push(onFace(smudge([0.05, 0.5, 0.075], [0.5, 0, 0], [0, 0.4, 0], 0.3)));
  }
}

/** 數字鍵與喇叭的小孔。 */
function keypad(side: AlleyParts, pays: boolean, plate: (x0: number, x1: number, y0: number, y1: number, out: number, color: number) => BufferGeometry): void {
  for (let key = 0; pays && key < 12; key += 1) {
    const [x, y] = [-0.42 + 0.14 * (key % 3), 0.55 - 0.085 * Math.floor(key / 3)];
    side.trim.push(plate(x, x + 0.1, y, y + 0.055, 0.06, key === 11 ? 0x3f8a55 : key === 9 ? 0xa33a2c : 0xb9bdbd));
  }
  for (let hole = 0; hole < 16; hole += 1) {
    const [x, y] = [0.22 + 0.07 * (hole % 4), (pays ? 0.5 : 0.12) + 0.06 * Math.floor(hole / 4)];
    side.trim.push(plate(x, x + 0.035, y, y + 0.03, 0.04, 0x4a5053));
  }
}

export function machines(parts: AlleyParts, words: MachineWords, options: BuildingOptions): void {
  const low = options.detail === 'low';
  place(parts, Math.PI, PAY_X, -FRONT_Z, (side) => { machine(side, true, [words.insert, words.help], options); });
  place(parts, 0, TICKET_X, FRONT_Z, (side) => { machine(side, false, [words.take], options); });
  cameraPole(parts, 12.3, words.cameras, options);
  plateReader(parts, 11.1, options);
  bin(parts, 16.55, 0.5, low);
}

/** 監視器的桿子：一支朝車道的槍型、一顆往下看的半球，桿子上一塊告示。 */
function cameraPole(parts: AlleyParts, x: number, words: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const sides = low ? 6 : 12;
  const height = 10.4;
  const grey = 0xa9adab;
  parts.metal.push(
    only(block(x - 0.36, x + 0.36, 0, 0.07, -0.36, 0.36, 0x6f7371), ...AROUND, 'up'),
    tube(0.12, 0.16, height, x, 0.07, 0, grey, sides),
    tube(0.001, 0.13, 0.08, x, height + 0.07, 0, grey, sides),
    pipe(bent([[x, 9.5, 0], [x, 9.7, -0.6], [x, 9.7, -1.25]], 0.25, low ? 1 : 3), 0.05, grey, low ? 4 : 8, 'capped'),
    pipe([[x, 8.6, 0], [x + 0.55, 8.6, 0]], 0.05, grey, low ? 4 : 8, 'capped'),
  );
  // 半球：白的座、黑的玻璃球。
  parts.trim.push(tube(0.24, 0.27, 0.2, x, 9.46, -1.25, 0xa9aca8, sides));
  const dome = low ? ([[0.22, 0], [0.13, -0.17], [0.001, -0.22]] as const) : ([[0.22, 0], [0.2, -0.09], [0.15, -0.16], [0.08, -0.21], [0.001, -0.225]] as const);
  for (const [index, [radius, y]] of dome.slice(1).entries()) {
    const [above, high] = dome[index] ?? [0, 0];
    parts.enamel.push(tube(above, radius, high - y, x, 9.46 + y, -1.25, 0x0c0f12, sides));
  }
  // 槍型：機身、遮陽罩、鏡頭與一圈暗紅的燈；朝東往下看。
  const camera = (piece: BufferGeometry): BufferGeometry => piece.rotateZ(-0.22).translate(x + 0.62, 8.62, 0);
  parts.trim.push(camera(only(block(0, 0.75, -0.13, 0.13, -0.13, 0.13, 0xa9aca8), ...AROUND, 'up', 'down')), camera(only(block(-0.04, 0.9, 0.14, 0.17, -0.16, 0.16, 0xc3c5c1), ...AROUND, 'up', 'down')));
  parts.enamel.push(camera(round(0, 0, 0.752, 0.1, 0x0c0f12, sides).rotateY(Math.PI / 2)));
  parts.inside.push(lit(camera(round(0.09, 0.09, 0.756, 0.018, 0, 6).rotateY(Math.PI / 2)), options, [1.4, 0.05, 0.03]));
  // 告示：朝東，開過來的人看得到。
  place(parts, Math.PI / 2, x + 0.17, 0, (side) => {
    side.trim.push(
      only(block(-0.62, 0.62, 5.2, 6, 0, 0.03, REFLECTIVE), ...SHOWN),
      panel(-0.57, 0.57, 5.25, 5.95, 0.045, BLUE),
      lettering(words, { x: 0.02, y: 5.32, z: 0.06, height: 0.105, depth: 0, color: REFLECTIVE, tracking: 0.16 }, options.detail),
      // 一支監視器的圖案。
      panel(-0.24, 0.14, 5.62, 5.8, 0.06, REFLECTIVE),
      polygons([[new Vector3(0.14, 5.68, 0.06), new Vector3(0.28, 5.6, 0.06), new Vector3(0.28, 5.82, 0.06), new Vector3(0.14, 5.74, 0.06)]], REFLECTIVE),
      panel(-0.12, -0.05, 5.5, 5.62, 0.06, REFLECTIVE),
    );
  });
}

/** 認車牌的矮相機：一根短柱、一個斜罩的盒子，朝開過來的車。 */
function plateReader(parts: AlleyParts, x: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const z = -1.3;
  parts.metal.push(tube(0.09, 0.09, 2.6, x, 0, z, 0x8d918f, low ? 5 : 10), tube(0.2, 0.22, 0.05, x, 0, z, 0x6f7371, low ? 6 : 12));
  parts.trim.push(only(block(x - 0.3, x + 0.42, 2.55, 3.05, z - 0.27, z + 0.27, GRAPHITE), ...AROUND, 'up', 'down'), only(block(x - 0.34, x + 0.62, 3.07, 3.1, z - 0.31, z + 0.31, 0xc3c5c1), ...AROUND, 'up', 'down'));
  place(parts, Math.PI / 2, x + 0.42, z, (side) => {
    side.enamel.push(panel(-0.23, 0.23, 2.59, 3.01, 0.01, 0x0b0d10));
    side.trim.push(round(0, 2.8, 0.022, 0.1, 0x262b30, low ? 8 : 16));
    for (const [index, dx] of [-0.17, 0.17].entries()) {
      side.inside.push(lit(panel(dx - 0.035, dx + 0.035, 2.64, 2.96, 0.022, 0), options, index === 0 ? [0.5, 0.02, 0.02] : [0.42, 0.02, 0.02]));
    }
  });
}

/** 收費機旁邊的垃圾桶：圓角的方桶、往內斜的投入口。 */
function bin(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const box = { x0: x - 0.48, x1: x + 0.48, back: z - 0.48, front: z + 0.48, top: 0 };
  parts.trim.push(
    ...rounded(box, 0.14, low ? 1 : 4, [[0.05, 0], [0.05, 0.1], [0, 0.14], [0, 2.55]], 0x4b5356),
    ...rounded(box, 0.14, low ? 1 : 4, [[-0.04, 2.55], [-0.04, 2.68], [0.02, 3.05], [0.2, 3.22], [0.3, 3.24]], 0x2c3133),
  );
  for (const turn of [0, Math.PI]) {
    place(parts, turn, x, z, (side) => { side.trim.push(panel(-0.27, 0.27, 2.74, 2.98, 0.49, BLACK)); });
  }
}
