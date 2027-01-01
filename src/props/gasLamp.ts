// 5-5 的瓦斯燈：黑色的鑄鐵柱、掛梯子的橫桿、上寬下窄的四面玻璃，鐵皮頂上一頂雪帽子。橋頭、河邊、前庭的籬笆都是這一種。
// 一盞一個實例：擋在鏡頭與車之間的那一盞自己淡掉。單位是英尺，原點在柱腳。
import { Group, InstancedMesh, Matrix4, MeshNormalMaterial, MeshStandardMaterial, NoBlending, SphereGeometry, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { bent, turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, lampLight, ringsAlong, skin } from './furnitureShapes';
import { createInteriorMaterial, plain } from './interiorKit';
import { tinted } from './lotProps';
import { occluderBox, registerOccluders } from './occluders';
import { bar, block, lerp, polygons, rod, type Point } from './partShapes';
import { snowDome } from './onsenSnowbanks';
import { createSnowMaterial } from './snowKit';
import type { BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const IRON = 0x2b2e33;
/** 玻璃：下緣與上緣的半寬，上下各離燈的中心多遠。 */
const PANE = { low: 0.37, high: 0.58, half: 0.6 } as const;
const UP = new Vector3(0, 1, 0);

/** 四面的斜頂：底邊半寬 wide、頂邊半寬 narrow。 */
const hipped = (y0: number, wide: number, y1: number, narrow: number): BufferGeometry =>
  polygons(
    [0, 1, 2, 3].map((side) =>
      ([[-wide, y0, wide], [wide, y0, wide], [narrow, y1, narrow], [-narrow, y1, narrow]] as const).map((point) => new Vector3(...point).applyAxisAngle(UP, (side * Math.PI) / 2)),
    ),
    IRON,
  );

/** 花瓶形的柱腳：[半徑, 高]。 */
const VASE = {
  low: [[0.24, 0], [0.22, 0.6], [0.11, 1.05]],
  high: [[0.26, 0], [0.27, 0.07], [0.2, 0.17], [0.17, 0.34], [0.23, 0.54], [0.24, 0.66], [0.17, 0.82], [0.13, 0.92], [0.17, 0.97], [0.17, 1.03], [0.11, 1.09]],
} as const;

/** 鑄鐵的部分；tall 是燈的中心離柱腳多高。 */
function ironwork(tall: number, low: boolean): BufferGeometry {
  const [neck, floor, eave] = [tall - 1.42, tall - PANE.half, tall + PANE.half];
  const sides = low ? 6 : 14;
  const lathe = (outline: readonly (readonly [number, number])[], y: number, around = sides): BufferGeometry => turned(outline, 0, y, 0, IRON, around);
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
  const pieces = [
    block(-0.29, 0.29, 0, 0.14, -0.29, 0.29, IRON),
    lathe(low ? VASE.low : VASE.high, 0.14),
    // 有凹槽的柱身，往上細一點。
    skin(ringsAlong([[0, 1.2, 0], [0, neck, 0]], (index, side) => (low || side % 2 === 0 ? 0.105 : 0.084) * (index === 0 ? 1 : 0.82), low ? 5 : 16), IRON, 'open'),
    // 柱頂的花瓶；low 沒有托著燈的彎臂，直接一根細柱接到燈的底盤。
    lathe(low ? [[0.08, 0], [0.2, 0.2], [0.07, 0.42], [0.07, 0.86]] : [[0.08, 0], [0.16, 0.06], [0.2, 0.2], [0.13, 0.32], [0.12, 0.42]], neck - 0.06),
    // 點燈的人靠梯子的橫桿。
    rod([-0.92, neck - 0.32, 0], [0.92, neck - 0.32, 0], 0.034, 0.034, IRON, low ? 3 : 6),
    // 燈的底盤、簷口、斜頂、煙囪。
    block(-PANE.low - 0.05, PANE.low + 0.05, floor - 0.09, floor, -PANE.low - 0.05, PANE.low + 0.05, IRON),
    block(-PANE.high - 0.07, PANE.high + 0.07, eave, eave + 0.1, -PANE.high - 0.07, PANE.high + 0.07, IRON),
    hipped(eave + 0.1, PANE.high + 0.04, eave + 0.46, 0.17),
    ...(low ? [] : [lathe([[0.15, 0], [0.15, 0.2], [0.23, 0.23], [0.08, 0.36], [0.05, 0.42], [0.075, 0.5], [0.001, 0.62]], eave + 0.44, 10)]),
    ...corners.map(([x, z]) => {
      const [from, to]: [Point, Point] = [[x * PANE.low, floor, z * PANE.low], [x * PANE.high, eave, z * PANE.high]];
      return low ? rod(from, to, 0.036, 0.036, IRON, 3, 0.01) : bar(from, to, 0.062, IRON);
    }),
  ];
  if (!low) {
    const cradle = (x: number, z: number): Point[] => [[x * 0.08, neck + 0.1, z * 0.08], [x * 0.36, neck + 0.24, z * 0.36], [x * PANE.low, floor - 0.04, z * PANE.low]];
    pieces.push(
      ...[-1, 1].map((side) => tinted(new SphereGeometry(0.062, 8, 6).translate(side * 0.94, neck - 0.32, 0), IRON)),
      // 托著燈的四根彎臂，與橫桿下面的兩道卷花。
      ...corners.map(([x, z]) => pipe(bent(cradle(x, z), 0.3, 4), 0.034, IRON, 5, 'open')),
      ...[-1, 1].map((side) => pipe(bent([[side * 0.62, neck - 0.34, 0], [side * 0.36, neck - 0.42, 0], [side * 0.09, neck - 0.78, 0]], 0.3, 4), 0.026, IRON, 5, 'open')),
    );
  }
  return mergeGeometries(pieces);
}

/** 四面玻璃：紗罩那裡最亮，越往邊上越暗越橘。 */
function panes(tall: number, options: BuildingOptions): BufferGeometry {
  const low = options.detail === 'low';
  const core = lampLight({ day: [0.62, 0.62, 0.58], night: [7.4, 5.3, 2.9], nightLow: [1.5, 1.22, 0.86] }, options);
  const edge = lampLight({ day: [0.42, 0.42, 0.4], night: [2.1, 1.15, 0.44], nightLow: [0.98, 0.66, 0.34] }, options);
  const [columns, rows] = low ? [2, 2] : [6, 6];
  const sides = [0, 1, 2, 3].map((side) =>
    cloth(columns, rows, (u, v) => {
      const half = lerp(PANE.low, PANE.high, v);
      return new Vector3(lerp(-half, half, u), tall + lerp(-PANE.half, PANE.half, v), half).applyAxisAngle(UP, (side * Math.PI) / 2);
    }, 0xffffff, false),
  );
  const stride = columns + 1;
  return plain(
    mergeGeometries(
      sides.map((side) =>
        tinge(side, (_x, _y, _z, index) => {
          const [u, v] = [(index % stride) / columns, Math.floor(index / stride) / rows];
          const heat = Math.exp(-((u - 0.5) ** 2) / 0.05 - (v - 0.52) ** 2 / 0.075);
          return [0, 1, 2].map((channel) => lerp(edge[channel] ?? 0, core[channel] ?? 0, heat)) as [number, number, number];
        }),
      ),
    ),
  );
}

/**
 * 一排一樣高的瓦斯燈。
 * @param name 網格叫 `name:iron`、`name:inside`、`name:snow`
 * @param feet 柱腳的位置
 * @param tall 燈的中心離柱腳多高
 */
export function createGasLamps(name: string, feet: readonly Point[], tall: number, options: BuildingOptions): Group {
  const low = options.detail === 'low';
  const group = new Group();
  const scale = ftToM(1);
  // 兩盞兩盞轉半圈，雪帽子才不會每一頂都一樣。
  const places = feet.map(([x, y, z], index) => new Matrix4().makeRotationY(index % 2 === 0 ? 0 : Math.PI).setPosition(ftToM(x), ftToM(y), ftToM(z)));
  const add = (kind: string, geometry: BufferGeometry, material: Material, solid: boolean): InstancedMesh => {
    const mesh = new InstancedMesh(geometry.scale(scale, scale, scale), material, feet.length);
    places.forEach((place, index) => mesh.setMatrixAt(index, place));
    mesh.name = `${name}:${kind}`;
    [mesh.castShadow, mesh.receiveShadow] = [solid, solid];
    group.add(mesh);
    return mesh;
  };
  const eave = tall + PANE.half + 0.1;
  // 雪帽子就在燈的正上方：透著一點自己的光。
  const hat = createSnowMaterial(options.detail);
  hat.emissive.setHex(options.lampsLit ? 0x2a2015 : 0);
  const glow = add('inside', panes(tall, options), createInteriorMaterial(options.detail), false);
  glow.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  const meshes = [
    glow,
    add('iron', ironwork(tall, low), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.3, vertexColors: true }), true),
    add('snow', snowDome({ low, rng: createRng(0x6a5) }, [0, eave - 0.02, 0], [0.86, 0.86], 0.78, 22), hat, true),
  ];
  registerOccluders(
    group,
    feet.map(([x, y, z], index) => ({
      boxes: ([[0, eave - 1.3, 0.6], [eave - 1.3, eave + 0.7, 1.3]] as const).map(([from, to, wide]) =>
        occluderBox({ x: ftToM(x), y: ftToM(y + (from + to) / 2), z: ftToM(z) }, { x: ftToM(wide), y: ftToM(to - from), z: ftToM(wide) }),
      ),
      parts: meshes.map((mesh) => ({ mesh, index })),
      passable: true,
    })),
  );
  return group;
}
