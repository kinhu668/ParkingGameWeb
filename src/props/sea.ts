// 4-3 的海：從濕沙一直到天邊的一片網格。水邊以上照沙灘的斜面、浪區的每一排頂點跟著浪一起走、外海越遠越疏。
// 顏色、泡沫、波紋與水舌都在著色器裡（seaShader.ts）；材質還是標準材質，太陽、霧與色調分級照常作用。
// 座標是關卡的英尺（z 往南變大），網格是公尺。
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, type IUniform } from 'three';
import { ftToM } from '../core/units';
import { replaceOnce } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { SEA_LEVEL, WASH_FROM_Z, sandHeight, shoreColumns, trodden } from './beachProfile';
import { sandNormal } from './beachSand';
import { sandTexture, seaTexture } from './beachTextures';
import { SEA_FRAGMENT, SEA_FRAGMENT_HEAD, SEA_REFLECTION, SEA_VERTEX, SEA_VERTEX_HEAD, SURF_FT, WAVE_FT } from './seaShader';

/** 一道浪上的幾排頂點（從浪頭算起幾個浪長）：前面陡，排得密。 */
const CREST_ROWS = {
  low: [-0.42, -0.07, -0.018, 0.02, 0.12, 0.3],
  high: [-0.42, -0.2, -0.1, -0.066, -0.042, -0.022, -0.006, 0.014, 0.045, 0.095, 0.17, 0.29, 0.42],
} as const;
/** 濕沙的幾排，與浪區外面的幾排（離水邊多遠）。 */
const WASH_ROWS = { low: 3, high: 9 } as const;
const OPEN_SEA = [SURF_FT, 360, 440, 560, 740, 1000, 1700];

/** 一排頂點：固定的在哪裡（離水邊多遠），或在浪的哪裡。 */
interface Row {
  readonly out: number;
  readonly beat: number;
}

function rowsOf(detail: VehicleDetail, shoreZ: number): Row[] {
  const wash = WASH_ROWS[detail];
  const waves = Array.from({ length: SURF_FT / WAVE_FT + 2 }, (_, wave) => CREST_ROWS[detail].map((at) => wave + at)).flat();
  return [
    ...Array.from({ length: wash }, (_, index) => ({ out: ((WASH_FROM_Z - shoreZ) * (wash - 1 - index)) / (wash - 1), beat: -1 })),
    ...waves.filter((beat) => beat >= 0).map((beat) => ({ out: Math.min(SURF_FT, beat * WAVE_FT), beat })),
    ...OPEN_SEA.map((out) => ({ out, beat: -1 })),
  ];
}

function seaGeometry(detail: VehicleDetail, shoreZ: number): BufferGeometry {
  const [columns, rows] = [shoreColumns(detail), rowsOf(detail, shoreZ)];
  const [positions, normals, beats, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const { out, beat } of rows) {
    const z = shoreZ + out;
    for (const x of columns) {
      positions.push(x, out < 0 ? sandHeight(x, z) : Math.max(SEA_LEVEL, sandHeight(x, z)), z);
      normals.push(...(out < 0 ? sandNormal(x, z) : [0, 1, 0]));
      beats.push(beat, out < 0 ? trodden(x, z) : 0);
    }
  }
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let column = 0; column + 1 < columns.length; column += 1) {
      const a = row * columns.length + column;
      const b = a + columns.length;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('beat', new BufferAttribute(new Float32Array(beats), 2));
  geometry.setIndex(indices);
  return geometry.scale(ftToM(1), ftToM(1), ftToM(1));
}

function createSeaMaterial(detail: VehicleDetail, time: IUniform<number>): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['seaMap'] = { value: seaTexture(detail) };
    shader.uniforms['sandMap'] = { value: sandTexture(detail) };
    shader.uniforms['time'] = time;
    shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', `${SEA_VERTEX_HEAD}\nvoid main() {`), '#include <begin_vertex>', SEA_VERTEX);
    const head = detail === 'high' ? `#define SEA_HIGH\n${SEA_FRAGMENT_HEAD}` : SEA_FRAGMENT_HEAD;
    const fragment = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', `${head}\nvoid main() {`), '#include <normal_fragment_maps>', SEA_FRAGMENT);
    shader.fragmentShader = replaceOnce(fragment, '#include <lights_fragment_maps>', SEA_REFLECTION);
  };
  material.customProgramCacheKey = () => `sea ${detail}`;
  return material;
}

/**
 * @param shoreZ 水邊在哪裡（英尺）
 * @param time 累積的時間（秒）；定格就停住
 */
export function createSea(shoreZ: number, detail: VehicleDetail, time: IUniform<number>): Mesh {
  const sea = new Mesh(seaGeometry(detail, shoreZ), createSeaMaterial(detail, time));
  sea.name = 'sea';
  // 頂點自己會動，遮蔽那一遍不知道；水面本來也不該有遮蔽。
  sea.userData[SKIP_AMBIENT_OCCLUSION] = true;
  // 大片又遠：讓近的東西先畫。
  sea.renderOrder = DRAW_ORDER.backdrop;
  return sea;
}
