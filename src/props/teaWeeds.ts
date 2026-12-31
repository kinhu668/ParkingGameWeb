// 5-1 路邊與田邊的草：一叢一叢細長的葉片，長在人行道後緣、茶園的邊上與石牆頂。單位是英尺，實例的幾何換成公尺。
import { BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type DataTexture } from 'three';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { cardGeometry, finishLeaves, type LeafCard } from './foliage';
import { landHeight } from './teaLand';
import { once, paintedTexture } from './teaTextures';

/** 一叢草的貼圖：從底下的中間往上散開的葉片，尖端往外彎。 */
const paintBlades = (size: number): DataTexture =>
  once(`blades ${size}`, () => {
    const rng = createRng(0xb1ade);
    const data = new Uint8Array(4 * size * size);
    for (let at = 0; at < data.length; at += 4) {
      data.set([150, 150, 150, 0], at);
    }
    for (let blade = 0; blade < 46; blade += 1) {
      const [foot, lean, tall, tone] = [0.5 + 0.34 * (rng() - 0.5), 0.8 * (rng() - 0.5), 0.45 + 0.52 * rng(), 130 + 110 * rng()];
      for (let t = 0; t < 1; t += 0.6 / size) {
        const x = (foot + lean * t ** 1.8) * size;
        const half = 0.013 * size * (1 - t ** 1.6);
        for (let column = Math.floor(x - half); column <= x + half; column += 1) {
          const light = tone * (0.55 + 0.45 * t);
          if (column >= 0 && column < size) {
            data.set([light, light, light, 255], 4 * (Math.floor(t * tall * size) * size + column));
          }
        }
      }
    }
    return paintedTexture(data, size, true);
  });

/** 草長在哪裡：從一點到另一點的一條，寬多少、幾叢、多高。 */
const STRIPS: readonly (readonly [x0: number, z0: number, x1: number, z1: number, wide: number, count: number, tall: number])[] = [
  [-186, 41.7, -55.5, 41.7, 3, 120, 0.62],
  [75.8, 41.7, 204, 41.7, 3, 90, 0.62],
  [-200, 86.5, -20, 86.5, 3.4, 110, 0.66],
  [-10, 86.5, 200, 86.5, 3.4, 110, 0.66],
  [-55.2, -40, -55.2, 38, 0.8, 26, 0.7],
  [75.6, -40, 75.6, 38, 0.8, 22, 0.7],
  [-184, -47.6, -56, -47.6, 0.8, 30, 0.8],
  [78, -47.6, 200, -47.6, 0.8, 24, 0.8],
  [-53.4, -51.8, 73.4, -51.8, 1.4, 44, 0.8],
  [-53, -46, -53, -31, 2.2, 14, 0.8],
  [72.6, -46, 72.6, -31, 2.2, 14, 0.8],
];

export function createWeeds(detail: VehicleDetail): InstancedMesh {
  const rng = createRng(0x3eed);
  const upright = (turn: number): LeafCard => {
    const across = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    return {
      middle: new Vector3(0, 0.46, 0),
      across: across.clone().multiplyScalar(0.62),
      up: new Vector3(0, 0.5, 0),
      // 草地整片朝上受光，不分哪一片朝哪邊。
      normal: new Vector3(0, 1, 0),
      light: ({ y }) => 0.82 + 0.34 * y,
      warm: 0.06,
    };
  };
  const geometry: BufferGeometry = cardGeometry([0.2, 1.25, 2.3].slice(0, detail === 'high' ? 3 : 2).map(upright));
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: paintBlades(128), alphaTest: 0.4, side: DoubleSide, vertexColors: true });
  // 兩面都用同一個朝上的法線，背面才不會變黑。
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );');
  };
  material.customProgramCacheKey = () => 'teaWeeds';
  const share = detail === 'high' ? 1 : 0.4;
  const spots = STRIPS.flatMap(([x0, z0, x1, z1, wide, count, tall]) =>
    Array.from({ length: Math.round(count * share) }, () => {
      const [t, out] = [rng(), wide * (rng() - 0.5)];
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      return { x: x0 + (x1 - x0) * t + (alongX ? 0 : out), z: z0 + (z1 - z0) * t + (alongX ? out : 0), size: tall * (0.6 + 0.8 * rng()) };
    }),
  );
  const mesh = new InstancedMesh(geometry, material, spots.length);
  mesh.name = 'teaFields:weeds';
  spots.forEach(({ x, z, size }, index) => {
    const wide = ftToM(size * (0.9 + 0.5 * rng()));
    mesh.setMatrixAt(
      index,
      new Matrix4().compose(
        new Vector3(x, landHeight(x, z) - 0.06, z).multiplyScalar(ftToM(1)),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 2 * Math.PI * rng()),
        new Vector3(wide, ftToM(size), wide),
      ),
    );
    mesh.setColorAt(index, new Color([0x8a9a4c, 0x98a256, 0x7f9146, 0xa8a266][Math.floor(4 * rng())]).multiplyScalar(1.3));
  });
  finishLeaves(mesh as InstancedMesh<BufferGeometry, MeshStandardMaterial>);
  return mesh;
}
