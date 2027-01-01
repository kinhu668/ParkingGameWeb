// 每台跑車的車艙各長什麼樣子。尺寸是公尺，位置從駕駛的眼睛量（cabinTypes.ts）；沒有字、沒有廠徽。
import type { PlayerCarId } from '../playerCars';
import type { CabinStyle } from './cabinTypes';
import { GRAIN, look } from './partMesh';

const { plastic, cloth, leather, carpet, zebra } = GRAIN;

const PAD = look(0x4a4b4e, 0.6, 0, plastic);
const LOWER = look(0x3f4145, 0.68, 0, plastic);
const BLACK_CLOTH = look(0x232427, 0.92, 0, cloth);
const BLACK_LEATHER = look(0x212225, 0.46, 0, leather);
const GRIP = look(0x1f2023, 0.42, 0, leather);
const SHELL = look(0x2a2b2e, 0.6, 0, plastic);
const ZEBRA = look(0x7d7b76, 0.95, 0, zebra);
const GREY_SEAM = look(0x5a5c60, 0.9);
const BLACK_CARPET = look(0x242528, 1, 0, carpet);
const GREY_METAL = look(0x55585d, 0.36, 0.7);
const SILVER = look(0xa4a7ab, 0.3, 0.9);

const WHITE_FACE = { face: look(0xdedcd4, 0.5), ink: look(0x17181a, 0.6), needle: look(0xd2301c, 0.5) };
const BLACK_FACE = { face: look(0x0f1012, 0.45), ink: look(0xd9dbdd, 0.6), needle: look(0xff5a1f, 0.5) };

export const CABIN_STYLES: Readonly<Record<Exclude<PlayerCarId, 'sedan'>, CabinStyle>> = {
  // 方方正正的八〇年代：平的儀表板、盒子一樣的儀表罩、拉桿式的空調。
  liftback: {
    open: false,
    dash: {
      ahead: 0.62, drop: 0.215, round: 0.014, height: 0.2, tuck: 0.045, wrap: 0.01,
      pad: PAD, lower: LOWER, accent: look(0x26272a, 0.5), sideVent: 'square', airbag: false,
    },
    hood: { ahead: 0.595, drop: 0.175, halfWidth: 0.208, power: 8, length: 0.21, overhang: 0.012 },
    gauges: {
      dials: [
        { at: [-0.08, 0], radius: 0.046, needle: 0.12, marks: 8, step: 1, red: 0.88 },
        { at: [0.08, 0], radius: 0.046, needle: 0, marks: 9, step: 20, red: 1 },
        { at: [0, 0.024], radius: 0.019, needle: 0.7, marks: 2, step: 0, red: 1 },
        { at: [0, -0.024], radius: 0.019, needle: 0.45, marks: 2, step: 0, red: 1 },
      ],
      bars: false, ...BLACK_FACE, ring: look(0x3a3c40, 0.4, 0.5), glow: [0.12, 0.5],
    },
    stack: {
      halfWidth: 0.125, raise: 0.014, lean: 0.045, panel: LOWER,
      items: [['vents', 0.056], ['sliders', 0.042], ['radio', 0.05], ['tray', 0.036]],
    },
    wheel: { radius: 0.186, grip: 0.0135, spokes: [0, 180, 270], spokeHalf: 0.02, holes: true, pad: [0.062, 0.05, 3.4], arm: 0, rim: GRIP, spoke: look(0x3a3c40, 0.42, 0.4), seam: GREY_SEAM },
    seats: { kind: 'sport', center: look(0x64625f, 0.95, 0, cloth), side: look(0x2f3135, 0.94, 0, cloth), shell: look(0x26272a, 0.9, 0, cloth) },
    trim: {
      doors: 2, doorEndM: 0.48, door: look(0x33353a, 0.66, 0, plastic), insert: look(0x535250, 0.94, 0, cloth), carpet: look(0x2b2c30, 1, 0, carpet), tunnel: 0.19,
      lever: { length: 0.15, radius: 0.021, knob: look(0x1a1b1d, 0.3), boot: BLACK_LEATHER },
    },
  },
  // 兩人座：低低地包向駕駛的儀表板、琥珀色弧形數位錶、高高的中央通道、紅皮椅。
  softtop: {
    open: true,
    dash: {
      ahead: 0.6, drop: 0.235, round: 0.05, height: 0.19, tuck: 0.07, wrap: 0.07,
      pad: look(0x3d3e41, 0.6, 0, plastic), lower: LOWER, accent: GREY_METAL, sideVent: 'square', airbag: true,
    },
    hood: { ahead: 0.585, drop: 0.17, halfWidth: 0.158, power: 2.5, length: 0.17, overhang: 0.024 },
    gauges: { dials: [], bars: true, ...BLACK_FACE, ring: GREY_METAL, glow: [0.75, 0.9] },
    stack: {
      halfWidth: 0.115, raise: 0.02, lean: 0.1, panel: look(0x2a2b2f, 0.6, 0, plastic),
      items: [['vents', 0.046], ['cover', 0.056], ['knobs', 0.046], ['buttons', 0.016]],
    },
    wheel: { radius: 0.18, grip: 0.016, spokes: [8, 172, 270], spokeHalf: 0.024, holes: false, pad: [0.064, 0.056, 2.3], arm: 0.012, rim: GRIP, spoke: GREY_METAL, seam: look(0x86181a, 0.9) },
    seats: { kind: 'bucket', center: look(0x6a1f20, 0.52, 0, leather), side: look(0x742223, 0.46, 0, leather), shell: BLACK_LEATHER },
    trim: {
      doors: 2, doorEndM: 0.72, door: look(0x2a2b2f, 0.55, 0, leather), insert: look(0x6c1f20, 0.5, 0, leather), carpet: look(0x411a1b, 1, 0, carpet), tunnel: 0.3,
      lever: { length: 0.045, radius: 0.021, knob: look(0xb5b7ba, 0.22, 1), boot: BLACK_LEATHER },
    },
  },
  // 大氣的 GT：深灰的車艙、中控台頂上一塊螢幕、三個圓錶、比儀表板淺一點的大運動椅。
  gtcoupe: {
    open: false,
    dash: {
      ahead: 0.63, drop: 0.222, round: 0.04, height: 0.21, tuck: 0.055, wrap: 0.04,
      pad: look(0x2a2c2f, 0.62, 0, plastic), lower: look(0x292b2e, 0.68, 0, plastic), accent: GREY_METAL, sideVent: 'round', airbag: true,
    },
    hood: { ahead: 0.6, drop: 0.177, halfWidth: 0.205, power: 3.2, length: 0.3, overhang: 0.022 },
    gauges: {
      dials: [
        { at: [-0.132, -0.004], radius: 0.034, needle: 0.55, marks: 4, step: 0, red: 0.8 },
        { at: [-0.032, 0], radius: 0.05, needle: 0.1, marks: 10, step: 1, red: 0.8 },
        { at: [0.094, 0], radius: 0.05, needle: 0, marks: 9, step: 20, red: 1 },
      ],
      bars: false, ...BLACK_FACE, ring: GREY_METAL, glow: [0.12, 0.5],
    },
    stack: {
      halfWidth: 0.13, raise: 0.034, lean: 0.07, panel: look(0x232528, 0.55, 0, plastic),
      items: [['display', 0.09], ['vents', 0.05], ['knobs', 0.046], ['radio', 0.05], ['buttons', 0.016]],
    },
    wheel: { radius: 0.186, grip: 0.0165, spokes: [10, 170, 270], spokeHalf: 0.023, holes: false, pad: [0.074, 0.058, 2.6], arm: 0.014, rim: GRIP, spoke: look(0x33363a, 0.42, 0.5), seam: GREY_SEAM },
    seats: { kind: 'sport', center: look(0x434447, 0.94, 0, cloth), side: look(0x323438, 0.93, 0, cloth), shell: BLACK_CLOTH },
    trim: {
      doors: 2, doorEndM: 0.567, door: look(0x25272a, 0.62, 0, plastic), insert: look(0x3a3b3e, 0.93, 0, cloth), carpet: BLACK_CARPET, tunnel: 0.24,
      lever: { length: 0.085, radius: 0.0225, knob: look(0x232427, 0.4, 0, leather), boot: BLACK_LEATHER },
    },
  },
  // 紅的賽車椅、紅的地毯、鈦色的圓球排檔頭、小而粗的方向盤、白底的錶。
  hothatch: {
    open: false,
    dash: {
      ahead: 0.625, drop: 0.228, round: 0.06, height: 0.19, tuck: 0.065, wrap: 0.05,
      pad: look(0x3e3f42, 0.62, 0, plastic), lower: LOWER, accent: look(0x2b2c30, 0.34, 0.3), sideVent: 'square', airbag: true,
    },
    hood: { ahead: 0.6, drop: 0.177, halfWidth: 0.188, power: 2.4, length: 0.25, overhang: 0.02 },
    gauges: {
      dials: [
        { at: [-0.1, -0.006], radius: 0.037, needle: 0.6, marks: 4, step: 0, red: 1 },
        { at: [0, 0], radius: 0.048, needle: 0.09, marks: 10, step: 1, red: 0.84 },
        { at: [0.1, -0.006], radius: 0.037, needle: 0, marks: 9, step: 20, red: 1 },
      ],
      bars: false, ...WHITE_FACE, ring: look(0x3a3c40, 0.4, 0.5), glow: [0.05, 0.22],
    },
    stack: {
      halfWidth: 0.12, raise: 0.022, lean: 0.075, panel: look(0x303236, 0.55, 0, plastic),
      items: [['vents', 0.05], ['radio', 0.05], ['sliders', 0.042], ['buttons', 0.016], ['tray', 0.034]],
    },
    wheel: { radius: 0.176, grip: 0.0185, spokes: [16, 164, 270], spokeHalf: 0.022, holes: false, pad: [0.057, 0.054, 2.1], arm: 0.01, rim: GRIP, spoke: look(0x2f3135, 0.4, 0.4), seam: look(0xa3161b, 0.9) },
    seats: { kind: 'harness', center: look(0x7a2124, 0.95, 0, cloth), side: look(0x222326, 0.93, 0, cloth), shell: SHELL },
    trim: {
      doors: 2, doorEndM: 0.53, door: look(0x2c2d31, 0.62, 0, plastic), insert: look(0x6e2022, 0.94, 0, cloth), carpet: look(0x4b1a1c, 1, 0, carpet), tunnel: 0.19,
      lever: { length: 0.075, radius: 0.0245, knob: look(0xb3aca0, 0.24, 1), boot: BLACK_LEATHER },
    },
  },
  // 拉力房車：樸素的深色儀表板、白底的錶、深藍的賽車椅。
  turbosedan: {
    open: false,
    dash: {
      ahead: 0.63, drop: 0.23, round: 0.045, height: 0.21, tuck: 0.055, wrap: 0.03,
      pad: look(0x414245, 0.64, 0, plastic), lower: LOWER, accent: look(0x43464b, 0.38, 0.6), sideVent: 'round', airbag: true,
    },
    hood: { ahead: 0.605, drop: 0.18, halfWidth: 0.2, power: 3, length: 0.25, overhang: 0.02 },
    gauges: {
      dials: [
        { at: [-0.118, -0.006], radius: 0.034, needle: 0.6, marks: 4, step: 0, red: 1 },
        { at: [-0.016, 0], radius: 0.048, needle: 0.1, marks: 9, step: 1, red: 0.78 },
        { at: [0.1, -0.002], radius: 0.044, needle: 0, marks: 9, step: 20, red: 1 },
      ],
      bars: false, ...WHITE_FACE, ring: GREY_METAL, glow: [0.05, 0.22],
    },
    stack: {
      halfWidth: 0.125, raise: 0.022, lean: 0.07, panel: look(0x303236, 0.55, 0, plastic),
      items: [['vents', 0.054], ['radio', 0.052], ['buttons', 0.016], ['knobs', 0.048], ['tray', 0.034]],
    },
    wheel: { radius: 0.184, grip: 0.017, spokes: [14, 166, 270], spokeHalf: 0.022, holes: false, pad: [0.064, 0.056, 2.2], arm: 0.012, rim: GRIP, spoke: look(0x2f3135, 0.4, 0.4), seam: look(0x74767a, 0.9) },
    seats: { kind: 'harness', center: look(0x2b3142, 0.95, 0, cloth), side: look(0x222429, 0.93, 0, cloth), shell: SHELL },
    trim: {
      doors: 4, doorEndM: 0.29, door: look(0x303236, 0.64, 0, plastic), insert: look(0x2c3039, 0.94, 0, cloth), carpet: BLACK_CARPET, tunnel: 0.2,
      lever: { length: 0.09, radius: 0.0235, knob: look(0x9ea1a5, 0.26, 1), boot: BLACK_LEATHER },
    },
  },
  // 三個圓錶、中間的轉速表最大；銀色的中控台、三個大旋鈕；深藍的賽車椅。
  boxersedan: {
    open: false,
    dash: {
      ahead: 0.63, drop: 0.23, round: 0.04, height: 0.21, tuck: 0.05, wrap: 0.03,
      pad: look(0x3f4043, 0.63, 0, plastic), lower: LOWER, accent: look(0x85888d, 0.36, 0.7), sideVent: 'round', airbag: true,
    },
    hood: { ahead: 0.605, drop: 0.18, halfWidth: 0.198, power: 2.7, length: 0.23, overhang: 0.024 },
    gauges: {
      dials: [
        { at: [-0.111, -0.006], radius: 0.039, needle: 0, marks: 9, step: 20, red: 1 },
        { at: [0, 0], radius: 0.051, needle: 0.1, marks: 9, step: 1, red: 0.86 },
        { at: [0.111, -0.006], radius: 0.039, needle: 0.55, marks: 4, step: 0, red: 1 },
      ],
      bars: false, ...BLACK_FACE, needle: look(0xe0301f, 0.5), ring: SILVER, glow: [0.12, 0.5],
    },
    stack: {
      halfWidth: 0.13, raise: 0.03, lean: 0.07, panel: look(0x6e7176, 0.42, 0.5),
      items: [['vents', 0.054], ['radio', 0.056], ['buttons', 0.016], ['knobs', 0.058], ['tray', 0.03]],
    },
    wheel: { radius: 0.184, grip: 0.017, spokes: [12, 168, 270], spokeHalf: 0.023, holes: false, pad: [0.068, 0.057, 2.4], arm: 0.013, rim: GRIP, spoke: GREY_METAL, seam: look(0x35549c, 0.9) },
    seats: { kind: 'bucket', center: look(0x2a3457, 0.95, 0, cloth), side: look(0x202126, 0.9, 0, cloth), shell: SHELL },
    trim: {
      doors: 4, doorEndM: 0.305, door: look(0x2f3135, 0.64, 0, plastic), insert: look(0x2b3142, 0.94, 0, cloth), carpet: BLACK_CARPET, tunnel: 0.22,
      lever: { length: 0.09, radius: 0.0235, knob: look(0x26272a, 0.4, 0, leather), boot: BLACK_LEATHER },
    },
  },
  // 輕型敞篷車：窄窄的兩人座，灰色的儀表板前面立著三個像機車儀表的白底圓錶，斑馬紋的布椅和腳踏墊，短短的排檔。
  keiroadster: {
    open: true,
    dash: {
      ahead: 0.66, drop: 0.195, round: 0.05, height: 0.2, tuck: 0.06, wrap: 0.05,
      pad: look(0x595c60, 0.6, 0, plastic), lower: look(0x3b3d40, 0.68, 0, plastic), accent: look(0x2b2d30, 0.55, 0, plastic), sideVent: 'square', airbag: false, roll: true, droop: 0.05,
    },
    hood: { ahead: 0.555, drop: 0.158, halfWidth: 0.17, power: 2.4, length: 0.16, overhang: 0.018, pods: look(0x1d1e20, 0.55, 0, plastic) },
    gauges: {
      dials: [
        { at: [-0.106, -0.016], radius: 0.032, needle: 0.6, marks: 4, step: 0, red: 1 },
        { at: [0, 0.008], radius: 0.046, needle: 0.09, marks: 10, step: 1, red: 0.86 },
        { at: [0.112, -0.004], radius: 0.041, needle: 0, marks: 7, step: 20, red: 1 },
      ],
      bars: false, ...WHITE_FACE, ring: look(0x2a2b2e, 0.4, 0.4), glow: [0.12, 0.5],
    },
    stack: {
      halfWidth: 0.1, raise: 0.02, lean: 0.075, panel: look(0x45484c, 0.6, 0, plastic),
      items: [['vents', 0.05], ['hazard', 0.044], ['buttons', 0.014], ['radio', 0.052]],
    },
    wheel: { radius: 0.172, grip: 0.0145, spokes: [0, 180, 270], spokeHalf: 0.024, holes: false, pad: [0.058, 0.05, 2.4], arm: 0.012, rim: GRIP, spoke: look(0x2c2d30, 0.55, 0, plastic), seam: BLACK_CLOTH },
    seats: { kind: 'highback', center: ZEBRA, side: ZEBRA, shell: look(0x242528, 0.5, 0, leather) },
    trim: {
      doors: 2, doorEndM: 0.553, door: look(0x646669, 0.62, 0, plastic), insert: look(0x595b5e, 0.7, 0, plastic), carpet: BLACK_CARPET, mat: look(0x434341, 1, 0, zebra), tunnel: 0.22,
      lever: { length: 0.07, radius: 0.02, knob: look(0x1a1b1d, 0.3), boot: BLACK_LEATHER },
    },
  },
  // 轉子跑車：整片黑的、從門一路包到中控台的駕駛艙；轉速錶旁邊擠著三個小錶，三個大旋鈕，高高的通道上短短的皮排檔。
  rotary: {
    open: false,
    coupe: true,
    dash: {
      ahead: 0.62, drop: 0.215, round: 0.062, height: 0.2, tuck: 0.065, wrap: 0.075,
      pad: look(0x303134, 0.62, 0, plastic), lower: look(0x2a2b2e, 0.68, 0, plastic), accent: look(0x1c1d1f, 0.45), sideVent: 'square', airbag: true,
    },
    hood: { ahead: 0.59, drop: 0.165, halfWidth: 0.2, power: 2.2, length: 0.24, overhang: 0.02 },
    gauges: {
      dials: [
        { at: [-0.15, -0.02], radius: 0.022, needle: 0.55, marks: 4, step: 0, red: 1 },
        { at: [-0.1, 0.017], radius: 0.024, needle: 0.6, marks: 4, step: 0, red: 1 },
        { at: [-0.096, -0.035], radius: 0.024, needle: 0.5, marks: 4, step: 0, red: 1 },
        { at: [-0.02, 0], radius: 0.05, needle: 0.11, marks: 9, step: 1, red: 0.84 },
        { at: [0.088, 0], radius: 0.05, needle: 0, marks: 10, step: 20, red: 1 },
      ],
      bars: false, ...BLACK_FACE, ring: look(0x2a2b2e, 0.4, 0.4), glow: [0.14, 0.55],
    },
    stack: {
      halfWidth: 0.115, raise: 0.028, lean: 0.09, panel: look(0x27282b, 0.55, 0, plastic),
      items: [['vents', 0.056], ['knobs', 0.056], ['buttons', 0.016], ['radio', 0.05], ['tray', 0.03]],
    },
    wheel: { radius: 0.184, grip: 0.0155, spokes: [12, 168, 228, 312], spokeHalf: 0.019, holes: false, pad: [0.072, 0.06, 2.6], arm: 0.01, rim: GRIP, spoke: look(0x26272a, 0.5, 0.2), seam: BLACK_LEATHER },
    seats: { kind: 'bucket', center: look(0x26272a, 0.5, 0, leather), side: BLACK_LEATHER, shell: BLACK_LEATHER },
    trim: {
      doors: 2, doorEndM: 0.73, door: look(0x25262a, 0.6, 0, plastic), insert: look(0x2e2f33, 0.55, 0, leather), carpet: BLACK_CARPET, visor: look(0x35363a, 0.9, 0, plastic), tunnel: 0.28,
      lever: { length: 0.055, radius: 0.0215, knob: look(0x1c1d1f, 0.42, 0, leather), boot: BLACK_LEATHER },
    },
  },
};
