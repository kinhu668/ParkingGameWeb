// 停車塔會動的三樣東西（鐵板、門、字幕燈），各自一個網格；遊戲照名字找到它們，停妥以後自己搬（只動 position.y）。
// 門上面的紅綠燈跟著門換。單位是公尺，y = 0 是地面。
import { DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { TOWER_PARTS } from '../effects/parkingTower';
import { PATTERNS, extend, replaceOnce } from '../materials/shaderPatch';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { hazard } from './cityGarageKit';
import { fillBox, write } from './japanSigns';
import { block, only, polygons, shade } from './partShapes';
import { DOOR, PAINT, PALLET, ROOM, SHAFT, SIGNAL, TEXT_SIGN, folded, framing, picture, rolled, slab } from './parkingTowerKit';
import { entrySignal } from './parkingTowerSigns';
import { flatNumber } from './signLetters';
import { panel, wall, type Opening } from './storefrontKit';

// ── 鐵板 ─────────────────────────────────────────────────────────────────

/** 輪槽的底與凸紋、中間那一條的頂面：車開得上去的地方都低於 1.5 公分。 */
const [TRACK_Y, DECK_Y] = [0.0105, 0.0152];
/** 兩側的擋邊從哪裡到哪裡、多高；進來的那一頭是斜的。 */
const RIM = { x: [1.02, 1.114], z: [-2.6, 2.3], top: 0.13, nose: 0.16 } as const;

/** 一道擋邊：鋼板摺成的矮牆，內側被輪胎磨黑，漆深淺不一。 */
function rim(side: 1 | -1, low: boolean): BufferGeometry[] {
  const rng = createRng(side > 0 ? 71 : 72);
  const [inner, outer] = RIM.x;
  const section = (top: number): (readonly [number, number])[] => {
    const right = [[inner, 0.006], [inner + 0.007, top - 0.014], [inner + 0.02, top], [outer - 0.02, top], [outer - 0.007, top - 0.014], [outer, -0.02]] as const;
    return side > 0 ? [...right] : right.map(([x, y]) => [-x, y] as const).reverse();
  };
  const worn = [0.66, 0.92, 1, 0.96, 0.84];
  const tones = side > 0 ? worn : [...worn].reverse();
  const [from, to, pieces] = [RIM.z[0], RIM.z[1] - RIM.nose, low ? 1 : 11];
  const body = Array.from({ length: pieces }, (_, index) => {
    const at = (step: number): number => from + ((to - from) * step) / pieces;
    const tone = low ? 1 : 0.9 + 0.14 * rng();
    return rolled(section(RIM.top), [at(index), at(index + 1)], PAINT.yellow, tones.map((each) => each * tone));
  });
  return [...body, rolled(section(0.03), [to, RIM.z[1]], shade(PAINT.yellow, 0.9), tones, section(RIM.top))];
}

/** 盡頭摺起來的擋板：斜面上黃黑斜紋，上緣一道平的邊。 */
function frontStop(): BufferGeometry[] {
  const { half, long } = PALLET;
  const [foot, lip] = [-long + 0.075, -long + 0.024];
  const lean = Math.atan2(foot - lip, 0.1);
  return [
    hazard([-half, half, 0, 0.115], 0, 0.27).rotateX(-lean).translate(0, DECK_Y, foot),
    slab(-half, half, -long, lip + 0.004, 0.128, PAINT.yellow),
    only(block(-half, half, -0.02, 0.128, -long, -long + 0.004, shade(PAINT.yellow, 0.7)), 'back'),
    ...[-half, half].map((x) => {
      const side = [new Vector3(x, DECK_Y, foot), new Vector3(x, 0.128, lip), new Vector3(x, 0.128, -long), new Vector3(x, 0, -long)];
      return polygons([side], shade(PAINT.yellow, 0.75), new Vector3(0, 0.05, -long + 0.03));
    }),
  ];
}

/** 輪槽裡一根一根橫的凸紋：輪胎天天壓，磨得比較亮。 */
function treads(low: boolean): BufferGeometry[] {
  const [step, half, slope] = low ? [0.2, 0.026, 0] : [0.1, 0.013, 0.007];
  const count = Math.floor((2 * PALLET.long - 0.2) / step);
  return [-1, 1].flatMap((side) =>
    Array.from({ length: count }, (_, index) => {
      const z = -PALLET.long + 0.16 + index * step;
      const [x0, x1] = side > 0 ? [0.55, 0.985] : [-0.985, -0.55];
      const edge = half + slope;
      const at = (x: number, y: number, out: number): Vector3 => new Vector3(x, y, z + out);
      const top = [at(x0, DECK_Y, half), at(x1, DECK_Y, half), at(x1, DECK_Y, -half), at(x0, DECK_Y, -half)];
      const front = [at(x0, TRACK_Y, edge), at(x1, TRACK_Y, edge), at(x1, DECK_Y, half), at(x0, DECK_Y, half)];
      const back = [at(x1, TRACK_Y, -edge), at(x0, TRACK_Y, -edge), at(x0, DECK_Y, -half), at(x1, DECK_Y, -half)];
      return low ? polygons([top], 0x9ba2a2) : polygons([top, front, back], [0xa2a9a9, 0x8d9494, 0x8d9494]);
    }),
  );
}

/** 載車的鐵板：鍍鋅鋼板，兩道輪槽、中間高一點點的一條。底下的型鋼平常在地面以下，升上去才看得到。 */
export function createPallet(low: boolean): Mesh {
  const { half, long } = PALLET;
  const [zinc, worn] = [0x949c9d, 0x7d8485];
  const deck: readonly (readonly [number, number])[] = [[-RIM.x[0], TRACK_Y], [-0.5, TRACK_Y], [-0.46, DECK_Y], [0.46, DECK_Y], [0.5, TRACK_Y], [RIM.x[0], TRACK_Y]];
  const parts = [
    rolled(deck, [-long + 0.07, long], zinc, [worn / zinc, 0.92, 1, 0.92, worn / zinc]),
    only(block(-half, half, -0.012, DECK_Y - 0.002, long - 0.004, long, shade(zinc, 0.8)), 'front'),
    ...treads(low),
    ...rim(1, low),
    ...rim(-1, low),
    ...frontStop(),
    // 底面與型鋼：從門上的窗看出去，鐵板經過的時候看得到。
    only(block(-1.1, 1.1, -0.03, -0.012, -long, long, 0x5f6668), 'down'),
    ...[-1.06, -0.5, 0.5, 1.06].map((x) => only(block(x - 0.035, x + 0.035, -0.13, -0.03, -long, long, 0x737b7d), 'left', 'right', 'down', 'front')),
    ...[-2.4, -1.45, -0.5, 0.45, 1.4, 2.35].map((z) => only(block(-1.06, 1.06, -0.1, -0.03, z - 0.04, z + 0.04, 0x666d6f), 'front', 'back', 'down')),
  ];
  if (!low) {
    parts.push(
      // 中間那一條：兩道壓出來的筋、排水孔。
      ...[-0.24, 0.24].map((x) => slab(x - 0.012, x + 0.012, -long + 0.2, long - 0.55, DECK_Y + 0.001, shade(zinc, 0.72))),
      ...Array.from({ length: 9 }, (_, index) => slab(-0.03, 0.03, -2.3 + index * 0.52, -2.264 + index * 0.52, DECK_Y + 0.001, 0x202425)),
    );
  }
  // 鐵板的編號：從門口看是正的。
  parts.push(flatNumber(12, 0, 0, 0, 0.2, 0xd8b23a).rotateX(-Math.PI / 2).translate(0, DECK_Y + 0.0015, long - 0.28));
  const mesh = new Mesh(
    mergeGeometries(parts),
    createSurfaceMaterial('galvanized', { space: 'local', color: 0xffffff, roughness: 0.58, metalness: 0.25, tileM: 0.7, parameters: { vertexColors: true } }),
  );
  mesh.name = TOWER_PARTS.pallet;
  [mesh.castShadow, mesh.receiveShadow] = [true, true];
  return mesh;
}

// ── 門 ───────────────────────────────────────────────────────────────────

/** 門扇夾在正面那片牆的中間；開著的時候整片收在門楣裡。 */
const [LEAF_Z, LEAF_HALF_THICK] = [3.69, 0.03];
/** 上下兩片的接縫；上片並排的兩扇窗。 */
const SEAM = 0.92;
const PANES: readonly Opening[] = [[-1.13, -0.08, 1.13, 1.58], [0.08, 1.13, 1.13, 1.58]];

/** 鐵絲玻璃：斜的鐵絲網夾在玻璃裡，網子比一個像素細就淡掉。 */
function createWireGlass(): MeshStandardMaterial {
  const glass = new MeshStandardMaterial({ color: 0x9fb8b6, roughness: 0.12, transparent: true, opacity: 0.14, depthWrite: false });
  extend(glass, 'wireGlass', (shader) => {
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vPane;'),
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPane = position.xy;',
    );
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, '#include <common>', `#include <common>\n${PATTERNS}\nvarying vec2 vPane;`),
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      /* glsl */ `vec4 diffuseColor = vec4( diffuse, opacity );
	{
		vec2 mesh = vec2( vPane.x + vPane.y, vPane.x - vPane.y ) / 0.05;
		vec2 wide = max( fwidth( mesh ), vec2( 1e-4 ) );
		vec2 off = fract( mesh ) - 0.5;
		vec2 wire = vec2( cover( off.x, -0.022, 0.022, wide.x ), cover( off.y, -0.022, 0.022, wide.y ) );
		diffuseColor = mix( diffuseColor, vec4( 0.11, 0.12, 0.12, 0.9 ), max( wire.x, wire.y ) );
	}`,
    );
  });
  return glass;
}

/** 從 y0 到 y1 的一片門板：橫的加強筋一條一條壓出來，兩邊是斜的。 */
function ribbed(y0: number, y1: number, ribs: readonly number[]): BufferGeometry {
  const [z, out, tall] = [LEAF_HALF_THICK, 0.012, 0.05];
  const profile = [[y0, z], ...ribs.flatMap((y) => [[y, z], [y + 0.012, z + out], [y + tall - 0.012, z + out], [y + tall, z]]), [y1, z]] as const;
  const tones = [1, ...ribs.flatMap(() => [0.8, 1.05, 0.86, 1])];
  return folded(profile.map(([y = 0, depth = 0]) => [y, depth] as const), -DOOR.half, DOOR.half, PAINT.door, tones).rotateZ(Math.PI / 2);
}

/** 門的正面（轉過去就是背面）：鋼板、窗洞、黑膠條、下緣的黃黑條。 */
function leaf(): BufferGeometry[] {
  const z = LEAF_HALF_THICK;
  const { half, top } = DOOR;
  return [
    ribbed(0.09, SEAM - 0.005, [0.17, 0.32, 0.47, 0.62, 0.77]),
    ribbed(SEAM + 0.005, 1.08, [0.985]),
    wall([-half, half, 1.08, 1.62], z, PAINT.door, PANES, z),
    ribbed(1.62, top, [1.67, 1.77]),
    panel(-half, half, SEAM - 0.02, SEAM + 0.02, z - 0.01, 0x15191b),
    hazard([-half, half, 0, 0.09], z + 0.004, 0.2),
    ...PANES.flatMap(([x0, x1, y0, y1]) => framing([x0 - 0.028, x1 + 0.028, y0 - 0.028, y1 + 0.028], 0.028, z, z + 0.008, 0x1c2022)),
  ];
}

/** 往下關的門：原點是關上時下緣的正中央，開著的時候 y = DOOR.top。 */
export function createDoor(): Mesh {
  const { half, top } = DOOR;
  const edges = only(block(-half, half, 0, top, -LEAF_HALF_THICK, LEAF_HALF_THICK, shade(PAINT.door, 0.7)), 'left', 'right', 'up');
  const rubber = only(block(-half, half, 0, 0.09, -LEAF_HALF_THICK, LEAF_HALF_THICK, 0x1b1d1e), 'down');
  const mesh = new Mesh(
    mergeGeometries([...leaf(), ...leaf().map((piece) => piece.rotateY(Math.PI)), edges, rubber]),
    createSurfaceMaterial('plastic', { space: 'local', color: 0xffffff, roughness: 0.6, normalScale: 0.3, parameters: { vertexColors: true, shadowSide: DoubleSide } }),
  );
  mesh.name = TOWER_PARTS.door;
  mesh.position.set(0, top, LEAF_Z);
  [mesh.castShadow, mesh.receiveShadow] = [true, true];
  const glass = new Mesh(mergeGeometries(PANES.map(([x0, x1, y0, y1]) => panel(x0, x1, y0, y1, 0, 0xffffff))), createWireGlass());
  glass.name = 'parkingTowerDoor:glass';
  glass.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh.add(glass);
}

/** 門上面的紅綠燈：看門現在在哪裡，門一往下關就從「入庫できます」換成「お待ちください」。 */
export function createSignal(door: Mesh): Mesh {
  // 一張圖：上半是綠燈、下半是紅燈。
  const map = picture(384, 240, (pen, width, height) => {
    entrySignal(true)(pen, width, height / 2);
    pen.translate(0, height / 2);
    entrySignal(false)(pen, width, height / 2);
  });
  const material = new MeshBasicMaterial({ map });
  material.color.setScalar(1.5);
  const mesh = new Mesh(new PlaneGeometry(1, 0.31), material);
  mesh.name = 'parkingTower:signal';
  mesh.position.set(0, SIGNAL.y, SHAFT.front + SIGNAL.out);
  if (map !== null) {
    map.repeat.y = 0.5;
    mesh.onBeforeRender = () => {
      map.offset.y = door.position.y < DOOR.top ? 0 : 0.5;
    };
  }
  return mesh;
}

// ── 字幕燈 ───────────────────────────────────────────────────────────────

/** 後牆上的字幕燈：一片朝門口的平面，貼圖座標 0–1。遊戲會換成自己的畫面，這裡只先寫著「前進」。 */
export function createTextSign(): Mesh {
  const map = picture(296, 128, (pen, width, height) => {
    fillBox(pen, '#060807', 0, 0, width, height);
    write(pen, '前進', [width * 0.24, height * 0.1, width * 0.52, height * 0.8], { color: '#3cff86' });
  });
  const mesh = new Mesh(new PlaneGeometry(1.64, 0.72), new MeshBasicMaterial({ map, color: 0xffffff }));
  mesh.name = TOWER_PARTS.sign;
  mesh.position.set(0, (TEXT_SIGN.bottom + TEXT_SIGN.top) / 2, ROOM.back - 0.012);
  return mesh;
}
