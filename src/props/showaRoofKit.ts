// 5-3 昭和商店街兩側共用的屋頂：桟瓦、簷口的軒瓦、脊瓦與鬼瓦、簷下的椽子、天溝與落水管、店面上面的鐵皮小屋簷、浪板。
// 單位是英尺；正面朝 +Z，屋脊沿著本地的 x。山牆朝街的房子用 showaKit.ts 的 facing 整個轉過去。
import { Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import type { Rng } from '../core/rng';
import { extend, PATTERNS, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { bent, raked, RIDGED } from './alleyKit';
import { grain, timber, tinge, type Slope } from './backyardHouses';
import { cutout, oval, rim } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { whole, type ShowaShop } from './showaKit';
import { pipe } from './tubes';

// ── 瓦 ───────────────────────────────────────────────────────────────────

/** 一片桟瓦露出來的寬與高（26.5 × 23.5 公分）。 */
export const [TILE, COURSE] = [0.87, 0.77] as const;
/** 煙燻過的銀灰色。 */
const SMOKED = 0x5b6166;
const LIME = 0xc9c3b2;

/**
 * 瓦畫在平的面上。貼圖座標：x 是第幾片、y 是第幾排（簷口是 0）；y 是負的就是素的面，x 沿著它數片數，只畫片與片的縫（負的連縫都沒有）。
 * 一片的左邊是隆起來的桟，右邊是淺淺的谷；上一排的前緣跟著波浪壓在下一排上面。遠到一片不到兩個像素就淡掉，不會閃。
 */
const KAWARA = /* glsl */ `
if ( vTile.y >= 0.0 ) {
  vec2 kWide = fwidth( vTile );
  float kWave = 1.0 - smoothstep( 0.25, 0.75, kWide.x );
  float kRows = 1.0 - smoothstep( 0.2, 0.65, kWide.y );
  float kU = fract( vTile.x );
  bool kRoll = kU < 0.32;
  float kT = 3.14159265 * ( kRoll ? kU / 0.32 : ( kU - 0.32 ) / 0.68 );
  float kHigh = kRoll ? sin( kT ) : - 0.42 * sin( kT );
  float kTilt = kRoll ? cos( kT ) : - 0.36 * cos( kT );
  float kUp = vTile.y + 0.13 * kHigh * kWave;
  float kIn = fract( kUp );
  vec2 kPiece = floor( vec2( vTile.x, kUp ) );
  vec3 kAlong = normalize( vec3( sN.z, 0.0, - sN.x ) + vec3( 0.0001, 0.0, 0.0 ) );
  vec3 kRise = cross( sN, kAlong );
  float kLip = kRows * ( 1.0 - smoothstep( 0.03, 0.12, kIn ) );
  float kShade = kRows * smoothstep( 0.72, 1.0, kIn );
  normal = normalize( normal + ( viewMatrix * vec4( - 0.85 * kWave * kTilt * kAlong - 0.9 * kLip * kRise, 0.0 ) ).xyz );
  // 每一片窯變的深淺，與一大塊一大塊曬得比較白、長了青苔的地方。
  float kKiln = mix( 1.0, 0.8 + 0.4 * hash( kPiece + 3.0 ), kRows );
  float kOld = noise( vTile * vec2( 0.11, 0.16 ) + 9.0 );
  diffuseColor.rgb *= kKiln * ( 1.0 + 0.2 * kWave * kHigh ) * ( 1.0 - 0.62 * kShade ) * ( 0.84 + 0.32 * kOld );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.1, 0.105, 0.07 ), 0.4 * smoothstep( 0.62, 0.9, noise( vTile * 0.31 + 40.0 ) ) );
} else if ( vTile.x > 0.0 ) {
  float kWide = max( fwidth( vTile.x ), 0.0001 );
  diffuseColor.rgb *= 1.0 - 0.6 * cover( fract( vTile.x ), 0.0, 0.055, kWide ) * ( 1.0 - smoothstep( 0.3, 0.8, kWide ) );
}
vec3 sBase =`;

export function createKawara(): MeshStandardMaterial {
  const material = createScenerySurface(
    'pavement',
    { color: 0xffffff, roughness: 0.55, normalScale: 0.35, overlays: { dirt: 0.2, streaks: 0, oil: 0, tireMarks: 0 }, parameters: { vertexColors: true } },
  );
  const declared = '#include <common>\nvarying vec2 vTile;';
  extend(material, 'kawara', (shader) => {
    const vertex = replaceOnce(shader.vertexShader, '#include <common>', declared);
    shader.vertexShader = replaceOnce(vertex, '#include <fog_vertex>', '#include <fog_vertex>\nvTile = uv;');
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, '#include <common>', `${declared}\n${PATTERNS}`), 'vec3 sBase =', KAWARA);
  });
  return material;
}

/** 不是長方形的瓦面（歇山、唐破風）：第一條邊是簷口；座標照簷口的方向與往上的方向量。 */
export function tileFace(outline: readonly Vector3[], color: number): BufferGeometry {
  const [from, to, next] = outline as readonly [Vector3, Vector3, Vector3];
  const along = to.clone().sub(from).normalize();
  const up = next.clone().sub(to).addScaledVector(along, -next.clone().sub(to).dot(along)).normalize();
  const face = polygons([outline], color);
  const uv = face.getAttribute('uv');
  outline.forEach((point, index) => {
    const out = point.clone().sub(from);
    uv.setXY(index, 60 + out.dot(along) / TILE, Math.max(0, out.dot(up) / COURSE));
  });
  return face;
}

/** 一片瓦面：從外面看的左下、右下（簷口）、右上、左上。片數取整，兩端才不會剩半片。 */
function tileSlope([a, b, c, d]: Slope, color: number): BufferGeometry {
  const [columns, rows] = [Math.max(1, Math.round(a.distanceTo(b) / TILE)), Math.max(1, Math.round(a.distanceTo(d) / COURSE))];
  const face = polygons([[a, b, c, d]], color);
  const uv = face.getAttribute('uv');
  [[0, 0], [columns, 0], [columns, rows], [0, rows]].forEach(([u = 0, v = 0], index) => uv.setXY(index, u, v));
  return face;
}

/** 沒有波浪的瓦（脊瓦、袖瓦、鬼瓦）；給了 from、to 就沿著 x 一片一片畫縫。 */
export function smooth(geometry: BufferGeometry, from = 0, to = 0): BufferGeometry {
  const [uv, positions] = [geometry.getAttribute('uv'), geometry.getAttribute('position')];
  const each = (to - from) / Math.max(1, Math.round((to - from) / 0.95));
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, to > from ? 0.5 + (positions.getX(index) - from) / each : -1, -1);
  }
  return geometry;
}

/** 一整排軒瓦，朝 +Z、從 x = 0 往右：每一片左邊一個圓頭，右邊垂下來一截。 */
export function eaveTiles(length: number, color: number, rng: Rng): BufferGeometry {
  const columns = Math.round(length / TILE);
  const each = length / columns;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let index = 0; index < columns; index += 1) {
    const [left, tone] = [index * each, 0.78 + 0.34 * rng()];
    faces.push(oval(left + 0.16 * each, 0.02, 0.145, 0.145, 0, 315, 7).map(([x, y]) => new Vector3(x, y, 0.05)));
    faces.push(quad(left + 0.3 * each, left + 1.04 * each, -0.11, 0.02, 0.02));
    colors.push(shade(color, tone * 1.12), shade(color, tone * 0.9));
  }
  return smooth(polygons(faces, colors));
}

/** 屋脊：白灰泥、三層熨斗瓦、一排圓的冠瓦；兩端各一塊鬼瓦。 */
export function ridge({ parts, low }: ShowaShop, [x0, x1]: Spot, y: number, z: number, tone: number): void {
  // low 的兩端有鬼瓦擋著。
  const ends = low ? [] : (['left', 'right'] as const);
  const layer = (half: number, from: number, to: number, color: number): BufferGeometry => smooth(
    only(block(x0, x1, y + from, y + to, z - half, z + half, color), 'front', 'back', 'up', ...ends), x0, x1,
  );
  const steps = low ? 3 : 6;
  const cap = oval(0, 0, 0.27, 0.27, 0, 180, steps).map(([across, up]) => [z + across, y + 0.56 + up] as const);
  parts.kawara.push(
    layer(0.36, -0.3, 0.16, LIME),
    ...(low ? [layer(0.46, 0.16, 0.57, shade(tone, 0.95))] : [layer(0.5, 0.16, 0.29, tone), layer(0.46, 0.31, 0.43, shade(tone, 0.9)), layer(0.42, 0.45, 0.57, shade(tone, 1.06))]),
    smooth(polygons(cap.slice(1).map(([bz, by], index) => {
      const [az, ay] = cap[index] ?? [bz, by];
      return [new Vector3(x0, ay, az), new Vector3(x1, ay, az), new Vector3(x1, by, bz), new Vector3(x0, by, bz)];
    }), tone), x0, x1),
  );
  for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
    if (low) {
      parts.kawara.push(smooth(only(block(x - 0.12, x + 0.12, y - 0.3, y + 1.25, z - 0.5, z + 0.5, shade(tone, 0.85)), 'front', 'back', 'up', out < 0 ? 'left' : 'right')));
      continue;
    }
    // 鬼瓦：往外撇的腳、圓的肩膀、中間一顆珠子。
    const outline: readonly Spot[] = [[-0.72, -0.42], [0.72, -0.42], [0.6, 0], [0.48, 0.4], [0.5, 0.75], [0.3, 1.2], [0, 1.36], [-0.3, 1.2], [-0.5, 0.75], [-0.48, 0.4], [-0.6, 0]];
    const pieces = [
      cutout(outline, 0.2, shade(tone, 0.95)), rim(outline, -0.12, 0.2, shade(tone, 0.8)),
      cutout(oval(0, 0.5, 0.26, 0.26, 0, 324, 9), 0.26, shade(tone, 1.2)), rim(oval(0, 0.5, 0.26, 0.26, 0, 324, 9), 0.2, 0.26, tone),
    ];
    parts.kawara.push(...pieces.map((piece) => smooth(piece).rotateY((out * Math.PI) / 2).translate(x, y, z)));
  }
}

export interface TiledRoof {
  /** 左右兩端，含伸出山牆的。 */
  readonly x: Spot;
  /** 後、前兩道簷口的 z，與後、前兩面牆的 z。 */
  readonly eaves: Spot;
  readonly walls: Spot;
  /** 簷口的瓦面多高；每往上 1 ft 升多少（四寸五分的斜度）。 */
  readonly eave: number;
  readonly pitch?: number;
  readonly tone?: number;
  /** 近看得到的屋簷：軒瓦一片一片、椽子、天溝。 */
  readonly near?: readonly ('front' | 'back')[];
  readonly gutter?: number;
}
const PITCH = 0.45;
/** 瓦面到簷底的板子。 */
const DEEP = 0.34;
const RAFTER = 0x5a4230;

/** z 那裡的瓦面多高。 */
export const roofAt = ({ eaves: [back, front], eave, pitch = PITCH }: TiledRoof, z: number): number => eave + pitch * Math.min(z - back, front - z);
/** 牆頂：頂到簷底的板子。 */
export const wallTop = (roof: TiledRoof, z: number): number => roofAt(roof, z) - DEEP;
/** 山牆：從 base 往上到簷底的一整片；toward 1 朝東、−1 朝西。 */
export function gableEnd(roof: TiledRoof, x: number, toward: 1 | -1, base: number, color: number): BufferGeometry {
  const [back, front] = roof.walls;
  const middle = (roof.eaves[0] + roof.eaves[1]) / 2;
  const outline = ([
    [back, base], [front, base], [front, wallTop(roof, front)], [middle, wallTop(roof, middle)], [back, wallTop(roof, back)],
  ] as const).map(([z, y]) => [-toward * z, y] as const);
  return cutout(outline, 0, color).rotateY((toward * Math.PI) / 2).translate(x, 0, 0);
}

/** 兩面斜的瓦屋頂：瓦、屋脊、簷底的板子與椽子、兩端的封簷板與袖瓦。 */
export function tiledRoof(shop: ShowaShop, roof: TiledRoof): void {
  const { parts, low, rng } = shop;
  const { x: [x0, x1], eaves: [back, front], walls, tone = SMOKED, near = ['front'], gutter } = roof;
  const middle = (back + front) / 2;
  const at = (x: number, z: number, under = 0): Vector3 => new Vector3(x, roofAt(roof, z) - under, z);
  parts.kawara.push(
    tileSlope([at(x0, front), at(x1, front), at(x1, middle), at(x0, middle)], tone),
    tileSlope([at(x1, back), at(x0, back), at(x0, middle), at(x1, middle)], tone),
  );
  ridge(shop, [x0 + 0.1, x1 - 0.1], roofAt(roof, middle), middle, tone);
  for (const side of ['front', 'back'] as const) {
    const [edge, wall, out] = side === 'front' ? [front, walls[1], 1] : [back, walls[0], -1];
    const close = !low && near.includes(side);
    const soffit = [at(x0, wall - out * 0.3, DEEP), at(x1, wall - out * 0.3, DEEP), at(x1, edge - out * 0.14, DEEP), at(x0, edge - out * 0.14, DEEP)];
    const top = roof.eave;
    parts.wood.push(
      grain(polygons([out > 0 ? soffit : soffit.reverse()], shade(RAFTER, 0.8)), 0, rng),
      timber([x0, x1], [top - 0.36, top - 0.04], out > 0 ? [edge - 0.2, edge - 0.08] : [edge + 0.08, edge + 0.2], RAFTER, rng, side, 'down'),
    );
    if (close) {
      parts.kawara.push(eaveTiles(x1 - x0, tone, rng).rotateY(out > 0 ? 0 : Math.PI).translate(out > 0 ? x0 : x1, top, edge));
      for (const x of spread(x0 + 0.35, x1 - 0.35, Math.round((x1 - x0) / 1.49))) {
        const end = edge - out * 0.24;
        parts.wood.push(grain(
          only(
            raked(x, [wall - out * 0.1, roofAt(roof, wall) - DEEP], [end, roofAt(roof, end) - DEEP], 0.19, 0.26, shade(RAFTER, 0.85 + 0.35 * rng())),
            'left', 'right', 'down', side,
          ),
          0, rng,
        ));
      }
    } else {
      parts.kawara.push(smooth(only(block(x0, x1, top - 0.12, top + 0.03, edge - 0.02, edge + 0.02, shade(tone, 0.86)), side), x0, x1));
    }
    if (gutter !== undefined) {
      eaveGutter(shop, [x0, x1], top - 0.14, edge + out * 0.12, gutter);
    }
  }
  for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
    for (const [from, to] of [[front, middle], [middle, back]] as const) {
      // 封簷板與上面垂下來的袖瓦：朝外的一面，與伸出山牆的那一條底面。封簷板頂到瓦下面，從底下往上看才沒有縫。
      const band = (over: number, under: number, reach: number): Vector3[] => {
        const face = [at(x + reach, from, under), at(x + reach, to, under), at(x + reach, to, over), at(x + reach, from, over)];
        return out > 0 ? face : face.reverse();
      };
      // 只到牆為止：再出去是前後的簷底，疊在同一個平面上會閃爍。
      const inner = x - out * 2.1;
      const [a, b] = from === front ? [walls[1] - 0.3, middle] : [middle, walls[0] + 0.3];
      const below = [at(inner, a, DEEP), at(inner, b, DEEP), at(x, b, DEEP), at(x, a, DEEP)];
      parts.wood.push(grain(polygons([band(0.02, 0.72, 0), out > 0 ? below : below.reverse()], [shade(RAFTER, 0.9), shade(RAFTER, 0.7)]), 0, rng));
      if (near.length > 0 && (!low || from === front)) {
        // 封簷板比簷底低，站在簷下看得到它的背面。
        parts.wood.push(grain(polygons([band(DEEP, 0.72, 0).reverse()], shade(RAFTER, 0.6)), 0, rng));
      }
      parts.kawara.push(smooth(polygons([band(-0.12, 0.2, out * 0.05)], shade(tone, 0.94))));
    }
  }
}

interface TiledPent {
  /** 靠牆的那一邊、簷口多高，伸出多少。 */
  readonly high: number;
  readonly foot: number;
  readonly out: number;
  readonly wood: number;
  readonly tone?: number;
}

/** 一樓與二樓中間的瓦庇：一面瓦、靠牆的熨斗瓦與白灰泥、軒瓦、簷下的椽子、腕木撐著的出桁、兩端的封簷板。 */
export function tiledPent({ parts, low, rng }: ShowaShop, [x0, x1]: Spot, { high, foot, out, wood, tone = SMOKED }: TiledPent): void {
  const pitch = (high - foot) / out;
  const at = (x: number, z: number, under = 0): Vector3 => new Vector3(x, high - pitch * z - under, z);
  const deep = 0.26;
  parts.kawara.push(
    tileSlope([at(x0, out), at(x1, out), at(x1, 0), at(x0, 0)], tone),
    smooth(only(block(x0, x1, high - 0.12, high + 0.18, 0, 0.44, shade(tone, 0.95)), 'front', 'up', 'left', 'right'), x0, x1),
    smooth(only(block(x0, x1, high + 0.18, high + 0.44, 0, 0.15, LIME), 'front', 'up', 'left', 'right')),
  );
  parts.wood.push(
    grain(polygons([[at(x0, 0, deep), at(x1, 0, deep), at(x1, out - 0.1, deep), at(x0, out - 0.1, deep)]], shade(wood, 0.75)), 0, rng),
    timber([x0, x1], [foot - 0.3, foot - 0.03], [out - 0.18, out - 0.06], wood, rng, 'front', 'down'),
    timber([x0, x1], [foot - 0.36 + pitch * 0.85, foot - 0.1 + pitch * 0.85], [out - 0.95, out - 0.75], wood, rng, 'front', 'down'),
    ...spread(x0 + 0.4, x1 - 0.4, Math.max(1, Math.round((x1 - x0) / (low ? 9 : 4.6)))).map((x) => whole(
      timber([x - 0.12, x + 0.12], [foot - 0.62 + pitch * 0.85, foot - 0.34 + pitch * 0.85], [0, out - 0.6], shade(wood, 0.9), rng, 'front', 'down', 'left', 'right'),
    )),
  );
  // 兩頭的封板比屋脊磚凸出一點點：同一個平面會閃。
  for (const [x, side] of [[x0 - 0.015, -1], [x1 + 0.015, 1]] as const) {
    const board = [at(x, out, 0.5), at(x, 0, 0.5), at(x, 0, -0.1), at(x, out, -0.1)];
    parts.wood.push(grain(polygons([side > 0 ? board : [...board].reverse()], shade(wood, 0.9)), 0, rng));
  }
  if (low) {
    parts.kawara.push(smooth(only(block(x0, x1, foot - 0.12, foot + 0.03, out - 0.02, out + 0.02, shade(tone, 0.86)), 'front'), x0, x1));
    return;
  }
  parts.kawara.push(eaveTiles(x1 - x0, tone, rng).translate(x0, foot, out));
  for (const x of spread(x0 + 0.3, x1 - 0.3, Math.round((x1 - x0) / 1.49))) {
    parts.wood.push(grain(
      only(raked(x, [0, high - deep], [out - 0.2, high - pitch * (out - 0.2) - deep], 0.17, 0.2, shade(wood, 0.8 + 0.35 * rng())), 'left', 'right', 'down', 'front'), 0, rng,
    ));
  }
}

// ── 天溝與落水管 ─────────────────────────────────────────────────────────

/** 半圓的天溝：外面、裡面與兩端；[y, z] 是溝口的中心。 */
export function eaveGutter({ parts, low }: ShowaShop, [x0, x1]: Spot, y: number, z: number, color: number): void {
  const radius = 0.17;
  const arc = oval(0, 0, radius, radius, 180, 360, low ? 2 : 4).map(([across, up]) => [z + across, y + up] as const);
  const faces = arc.slice(1).flatMap(([bz, by], index) => {
    const [az, ay] = arc[index] ?? [bz, by];
    const outer = [new Vector3(x0, by, bz), new Vector3(x0, ay, az), new Vector3(x1, ay, az), new Vector3(x1, by, bz)];
    return low ? [outer] : [outer, [...outer].reverse()];
  });
  parts.metal.push(polygons(faces, faces.map((_, index) => shade(color, low || index % 2 === 0 ? 1 : 0.5))));
}

/** 圓的落水管：從溝底彎回牆邊再往下；points 是折線，轉角自己會彎。 */
export function rainPipe({ parts, low }: ShowaShop, points: readonly Point[], color: number, radius = 0.1): void {
  parts.metal.push(pipe(low ? points : bent(points, 0.35, 3), radius, color, low ? 4 : 7, 'open'));
}

// ── 鐵皮 ─────────────────────────────────────────────────────────────────

/** 浪板一道波多寬（7.6 公分）。 */
const WAVE = 0.25;

/** 一張一張搭起來的浪板：從外面看的左下、右下、右上、左上，波浪由下往上走；下緣鏽得深。 */
export function corrugated([a, b, c, d]: Slope, color: number, rng: Rng, low: boolean, rusty = 0.35): BufferGeometry {
  const wide = a.distanceTo(b);
  const sheets = Math.max(1, Math.round(wide / (low ? 7 : 2.6)));
  const at = (u: number, v: number): Vector3 => a.clone().lerp(d, v).lerp(b.clone().lerp(c, v), u);
  const cuts = spread(0, 1, sheets);
  const geometry = polygons(cuts.slice(1).map((to, index) => {
    const from = cuts[index] ?? 0;
    return [at(from, 0), at(to, 0), at(to, 1), at(from, 1)];
  }), cuts.slice(1).map(() => shade(color, 0.84 + 0.3 * rng())));
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    const cut = cuts[Math.floor(index / 4) + (index % 4 === 1 || index % 4 === 2 ? 1 : 0)] ?? 0;
    uv.setXY(index, (cut * wide) / WAVE, RIDGED);
  }
  return tinge(geometry, (_x, _y, _z, index) => (index % 4 < 2 ? [1 - 0.2 * rusty, 1 - 0.75 * rusty, 1 - rusty] : 1));
}

interface Pent {
  /** 靠牆的那一邊、外緣多高，伸出多少。 */
  readonly high: number;
  readonly foot: number;
  readonly out: number;
  /** 鐵皮的漆與木頭的顏色。 */
  readonly tin: number;
  readonly wood: number;
}

/** 直板（showaKit.ts 的 upright）改成浪板：波浪沿著本地的 x，要在轉方向之前做。 */
export function ridged(geometry: BufferGeometry): BufferGeometry {
  const [uv, positions] = [geometry.getAttribute('uv'), geometry.getAttribute('position')];
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, positions.getX(index) / WAVE, RIDGED);
  }
  return geometry;
}

/** 店面上面的小屋簷：鐵皮一道一道的瓦棒、木頭的封簷板與簷底、撐著簷桁的腕木。 */
export function pentRoof({ parts, low, rng }: ShowaShop, [x0, x1]: Spot, { high, foot, out, tin, wood }: Pent): void {
  const at = (x: number, t: number, up = 0): Vector3 => new Vector3(x, high + (foot - high) * t + up, out * t);
  const top = (left: number, right: number, up: number): Vector3[] => [at(left, 1, up), at(right, 1, up), at(right, 0, up), at(left, 0, up)];
  const seams = spread(x0 + 0.06, x1 - 0.06, Math.max(2, Math.round((x1 - x0) / (low ? 3 : 1.49))));
  parts.metal.push(
    polygons(
      seams.slice(1).map((right, index) => top(index === 0 ? x0 : (seams[index] ?? x0), index === seams.length - 2 ? x1 : right, 0.1)),
      seams.slice(1).map(() => shade(tin, 0.86 + 0.26 * rng())),
    ),
    polygons(seams.flatMap((x) => {
      const [left, right] = [x - 0.07, x + 0.07];
      return [
        top(left, right, 0.24),
        quad(left, right, foot + 0.1, foot + 0.24, out),
        ...(low ? [] : [
          [at(left, 0, 0.1), at(left, 1, 0.1), at(left, 1, 0.24), at(left, 0, 0.24)],
          [at(right, 1, 0.1), at(right, 0, 0.1), at(right, 0, 0.24), at(right, 1, 0.24)],
        ]),
      ];
    }), shade(tin, 1.08)),
    only(block(x0, x1, foot - 0.04, foot + 0.12, out - 0.03, out + 0.02, shade(tin, 0.86)), 'front', 'down'),
  );
  const under = [at(x0, 0), at(x1, 0), at(x1, 1), at(x0, 1)];
  const cheek = (x: number): Vector3[] => [at(x, 0, -0.16), at(x, 1, -0.16), at(x, 1, 0.12), at(x, 0, 0.12)];
  parts.wood.push(
    grain(polygons([under, cheek(x0), cheek(x1).reverse()], [shade(wood, 0.72), wood, wood]), 0, rng),
    timber([x0, x1], [foot - 0.26, foot + 0.02], [out - 0.12, out - 0.03], wood, rng, 'front', 'down', 'back'),
    // 簷桁：腕木撐著它。
    timber([x0, x1], [foot - 0.08, foot + 0.22], [out - 0.72, out - 0.5], shade(wood, 0.9), rng, 'front', 'down'),
  );
  for (const x of spread(x0 + 0.5, x1 - 0.5, Math.max(1, Math.round((x1 - x0) / (low ? 8 : 3.6))))) {
    parts.wood.push(whole(timber([x - 0.12, x + 0.12], [foot - 0.36, foot - 0.08], [0, out - 0.42], shade(wood, 0.95), rng, 'front', 'down', 'left', 'right')));
  }
}
