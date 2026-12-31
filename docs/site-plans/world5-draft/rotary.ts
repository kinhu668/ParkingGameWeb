// 轉子跑車的草模（1990 年代的雙門斜背跑車：低車頭、跳燈、圓鼓鼓的葉子板、一整條的尾燈）。車殼放樣，輪子與車艙借現有主角車的零件；真的蓋的時候整台重做。
import { BufferGeometry, MeshStandardMaterial, Matrix4, CylinderGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { assembleHero, createMirrorPair } from '/@repo/src/vehicle/hero/assemble.ts';
import { Buckets } from '/@repo/src/vehicle/hero/bucket.ts';
import { CABIN_STYLES } from '/@repo/src/vehicle/hero/cabin.ts';
import { createHeroMaterials } from '/@repo/src/vehicle/hero/finish.ts';
import { numberPlate } from '/@repo/src/vehicle/hero/fittings.ts';
import { createCarShell, spline, type Knots } from '/@repo/src/vehicle/carShell.ts';
import { alongNormal, bothSides, createLidSeams, createPatch, createQuadPatch, createRoundPatch, createShellArchLips, createSideSeam, onFace, onSide, onTop, mirrored } from '/@repo/src/vehicle/carModelKit.ts';
import { createBand, onDeck, onFlank, onWrap } from '/@repo/src/vehicle/carPanels.ts';
const PAINTS: Record<string, { color: number; roughness: number; metalness: number }> = { yellow: { color: 0xf0a800, roughness: 0.42, metalness: 0 }, red: { color: 0x9c0a12, roughness: 0.42, metalness: 0 }, white: { color: 0xe6e8e6, roughness: 0.45, metalness: 0 } };
const PART: Record<string, string> = { paint: 'paint', glass: 'glass', trim: 'trim', dark: 'dark', underbody: 'dark', accent: 'accent' };
export function createRotary(car: any, detail: any, look: any): any {
  const paint = PAINTS[look.paint]!, base = createHeroMaterials(paint, look.lampsOn), materials = { ...base, accent: base.paint } as any;
  const F = -car.lengthM / 2, R = -F, AF = -car.frontAxleM, AR = car.rearAxleM, H = car.heightM, half = 0.872, crown = 0.05;
  const belt: Knots = [[F, 0.5], [F + 0.18, 0.565], [F + 0.45, 0.64], [AF - 0.12, 0.72], [AF + 0.25, 0.755], [-0.62, 0.785], [0.1, 0.79], [0.6, 0.815], [1.05, 0.885], [1.4, 0.915], [1.75, 0.905], [R, 0.86]], beltAt = spline(belt);
  const shell = createCarShell({
    lengthM: car.lengthM, wheelbaseM: car.wheelbaseM, axleShiftM: (AF + AR) / 2, wheelRadiusM: car.tireRadiusM, archGapM: 0.035, clearanceM: 0.135,
    halfWidth: [[F, 0.66], [F + 0.3, 0.79], [AF, half - 0.012], [-0.4, half - 0.035], [0.5, half - 0.03], [AR, half - 0.004], [R - 0.35, 0.82], [R, 0.7]], flare: [[AF - 0.62, 0], [AF - 0.2, 0.012], [AF + 0.2, 0.012], [AF + 0.62, 0], [AR - 0.7, 0], [AR - 0.2, 0.012], [AR + 0.25, 0.012], [AR + 0.62, 0]],
    tuckM: 0.045, recessM: 0.014, belt, crownM: [[F, 0.03], [-1.2, 0.055], [-0.6, 0.05], [0.4, 0.04], [1.4, 0.04], [R, 0.02]], shoulderInsetM: [[F, 0.12], [AF, 0.13], [-0.5, 0.085], [0.6, 0.09], [AR, 0.15], [R, 0.1]], shoulderRoundM: [[F, 0.13], [AF, 0.19], [-0.5, 0.12], [0.5, 0.13], [AR, 0.22], [R, 0.16]], leanM: 0.02, hoodSoftness: 0.95, sweep: [[F + 0.45, 0], [-0.62, -0.13], [0, -0.05], [0.6, 0], [1.6, 0.07], [R - 0.36, 0]],
    cabin: { roof: [[-0.68, beltAt(-0.68)], [-0.3, 0.985], [0.02, H - crown - 0.055], [0.3, H - crown - 0.008], [0.48, H - crown], [0.75, H - crown - 0.03], [1.05, H - crown - 0.115], [1.35, 1.0], [1.66, beltAt(1.66)]], headerZM: 0.06, rearHeaderZM: 0.72, sideGlassEndZM: 0.94, windowTop: [[-0.42, beltAt(-0.42) + 0.03], [-0.1, 0.985], [0.2, 1.085], [0.5, 1.09], [0.72, 1.04], [0.94, beltAt(0.94) + 0.04]], pillarsZM: [0.52], pillarHalfWidthM: 0.022, tumblehomeM: 0.2, roofRailM: 0.1 },
    nose: { insetM: 0.006, depthM: 0.46, exponent: 2.35, leanTopM: 0.2, leanBottomM: 0.09, squashTop: 0.62, squashBottom: 0.42, followsLines: true }, tail: { insetM: 0.006, depthM: 0.34, exponent: 2.7, leanTopM: 0.03, leanBottomM: 0.12, squashTop: 0.4, squashBottom: 0.42, followsLines: true },
  } as any, detail);
  const body = new Buckets<any>(), put = (part: string, ...g: BufferGeometry[]): void => { for (const q of g) { if (!q.getAttribute('normal')) q.computeVertexNormals(); body.of(part).add(q); } };
  for (const [part, g] of shell.geometries) put(PART[part as string] ?? 'dark', g as BufferGeometry);
  const nose = onWrap(shell, true), tail = onWrap(shell, false), side = onSide(shell), top = onDeck(shell), face = onFace(shell, true);
  // 車頭：低低的一張嘴、兩側的導風口、細長的小燈；車頭下緣一片黑唇。
  put('dark', createBand(nose, [[-0.42, 0.2], [0.42, 0.2]], [[-0.47, 0.335], [0.47, 0.335]], 0.004, 20, 3), bothSides(createBand(nose, [[0.53, 0.215], [0.76, 0.225]], [[0.55, 0.335], [0.79, 0.325]], 0.004, 8, 3)));
  put('trim', createBand(nose, [[-0.98, 0.135], [0.98, 0.135]], [[-0.98, 0.172], [0.98, 0.172]], 0.018, 40, 2));
  put('indicator', bothSides(createBand(nose, [[0.6, 0.405], [0.8, 0.41]], [[0.61, 0.455], [0.82, 0.465]], 0.006, 10, 2))); put('headlight', bothSides(createBand(nose, [[0.83, 0.412], [0.93, 0.42]], [[0.85, 0.465], [0.95, 0.468]], 0.006, 6, 2)));
  // 跳燈：升起來是兩個車色的圓角盒，正面一塊燈；收著只有一圈縫。
  const px = 0.555, pz = F + 0.62, yTop = shell.topYM(pz, px);
  if (look.lampsOn) { const pod = new RoundedBoxGeometry(0.35, 0.2, 0.3, 5, 0.055).toNonIndexed(); pod.translate(px, yTop + 0.02, pz); put('paint', bothSides(pod)); const ring = new RoundedBoxGeometry(0.31, 0.15, 0.03, 4, 0.014).toNonIndexed(); ring.translate(px, yTop + 0.03, pz - 0.145); put('dark', bothSides(ring)); const l = new RoundedBoxGeometry(0.27, 0.115, 0.02, 4, 0.009).toNonIndexed(); l.translate(px, yTop + 0.03, pz - 0.158); put('headlight', bothSides(l)); }
  else { const q = 0.165, e = 0.004; put('trim', ...[-q, q].map((d) => bothSides(createQuadPatch(top, [[px - q, pz + d - e], [px + q, pz + d - e], [px + q, pz + d + e], [px - q, pz + d + e]], 0.002, 8, 1))), ...[-q, q].map((d) => bothSides(createQuadPatch(top, [[px + d - e, pz - q], [px + d + e, pz - q], [px + d + e, pz + q], [px + d - e, pz + q]], 0.002, 1, 8)))); }
  // 側面：門縫、門把縮在窗框後面、後輪前的小進氣、門檻。
  put('trim', bothSides(createSideSeam(shell, -0.5)), bothSides(createSideSeam(shell, 0.66)), createShellArchLips(shell, { radiusM: car.tireRadiusM, widthM: car.tireWidthM } as any, 0.002, 0.01, detail));
  put('dark', bothSides(createQuadPatch(side, [[AF + 0.44, 0.44], [AF + 0.52, 0.44], [AF + 0.56, 0.62], [AF + 0.47, 0.6]], 0.003, 2, 4)));
  // 車尾：燻黑的一整條尾燈，裡面每側兩顆圓的紅燈、一顆方向燈；牌照在保險桿中間；一片低尾翼。
  put('gloss', createBand(tail, [[-0.86, 0.63], [0.86, 0.63]], [[-0.84, 0.785], [0.84, 0.785]], 0.004, 40, 3)); const round = (x: number, y: number, r: number): BufferGeometry => createRoundPatch(tail, [x, y], [r, r], 0.012, 28);
  put('taillight', bothSides(round(0.7, 0.708, 0.062)), bothSides(round(0.545, 0.708, 0.062))); put('indicator', bothSides(round(0.4, 0.708, 0.052))); put('reverseLight', bothSides(createBand(tail, [[0.2, 0.69], [0.3, 0.69]], [[0.2, 0.728], [0.3, 0.728]], 0.01, 4, 2)));
  put('dark', createBand(tail, [[-0.72, 0.19], [0.72, 0.19]], [[-0.7, 0.285], [0.7, 0.285]], 0.004, 24, 2)); put('trim', createLidSeams(shell, -0.02 + F + 0.46, -0.76, 0.03));
  const wing = new RoundedBoxGeometry(1.42, 0.03, 0.2, 4, 0.014).toNonIndexed(); wing.applyMatrix4(new Matrix4().makeRotationX(0.1)); wing.translate(0, 1.035, R - 0.2); put('paint', wing); const post = new RoundedBoxGeometry(0.05, 0.16, 0.13, 3, 0.02).toNonIndexed(); post.translate(0.6, 0.955, R - 0.215); put('paint', bothSides(post));
  const pipe = new CylinderGeometry(0.052, 0.052, 0.2, 24, 1, true).toNonIndexed(); pipe.rotateX(Math.PI / 2); pipe.translate(0.52, 0.245, R - 0.07); put('chrome', bothSides(pipe)); const plug = new CylinderGeometry(0.046, 0.046, 0.02, 24).toNonIndexed(); plug.rotateX(Math.PI / 2); plug.translate(0.52, 0.245, R - 0.06); put('dark', bothSides(plug));
  numberPlate(body, car, [0, 0.46, shell.endZM(false, 0, 0.46) + 0.012], 1, 0.06); numberPlate(body, car, [0, 0.39, shell.endZM(true, 0, 0.39) - 0.012], -1, 0.1);
  put('headliner', new RoundedBoxGeometry(1.0, 0.01, 0.5, 1, 0.004).toNonIndexed().translate(0, H - 0.085, 0.4));
  const at = [half - 0.03, 0.86, -0.38] as const, mirrors = createMirrorPair(at as any, materials.paint, (parts: any) => { const s = new RoundedBoxGeometry(0.2, 0.125, 0.11, 5, 0.05).toNonIndexed(); s.translate(at[0] + 0.04, 0.03, 0); parts.of('shell').add(s); const m = new RoundedBoxGeometry(0.165, 0.095, 0.006, 3, 0.002).toNonIndexed(); m.translate(at[0] + 0.042, 0.03, 0.056); parts.of('glass').add(m); });
  void alongNormal; void createPatch; void onFlank; void onTop; void mirrored; void face; void MeshStandardMaterial;
  return assembleHero(car, detail, paint as any, materials, body, mirrors, { rim: 'fiveTwin', cabin: CABIN_STYLES.gtcoupe, lampsOn: look.lampsOn, shape: { cowl: { zM: -0.62, yM: 0.82 }, header: { zM: 0.06, yM: 1.13 }, rear: { zM: 0.75, yM: 1.13 }, sillYM: 0.8, floorYM: 0.2, halfWidthM: (y: number, z: number) => Math.max(0.3, Math.min(0.76, shell.sideXM(z, Math.min(y, 0.76)) - 0.07 - Math.max(0, y - 0.8) * 0.6)) } } as any);
}
