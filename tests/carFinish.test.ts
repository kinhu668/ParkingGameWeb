// 車子的光澤（materials/carFinish.ts）：著色器插得進這一版 three、每台車的亂數固定、車窗的車艙對得上玻璃、low 不變重。
// 不開 WebGL：畫面由截圖比對。
import {
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  ShaderLib,
  type Group,
  type Material,
} from 'three';
import { describe, expect, test } from 'vitest';
import { FINISH } from '../src/materials/carFinish';
import { replaceOnce } from '../src/materials/shaderPatch';
import { createParkedCars } from '../src/props/parkedCars';
import { createOcclusionFade } from '../src/render/occlusionFade';
import { createCarMesh } from '../src/vehicle/carMesh';
import { CAR_MODEL_IDS, type CarModelId } from '../src/vehicle/carModels';

const FRAME_SECONDS = 1 / 60;

function compiled(material: Material): { vertexShader: string; fragmentShader: string } {
  const { vertexShader, fragmentShader } = ShaderLib.physical;
  const shader = { vertexShader, fragmentShader, uniforms: {}, defines: {} };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

function parked(model: CarModelId, count: number, detail: 'low' | 'high' = 'high'): Group {
  return createParkedCars(
    Array.from({ length: count }, (_, index) => ({ x: index * 4, y: 0, z: 0, headingRad: 0, variant: 0.3, model })),
    detail,
  );
}

function instancedPart(cars: Group, name: string): InstancedMesh {
  const mesh = cars.getObjectByName(name);
  if (!(mesh instanceof InstancedMesh)) {
    throw new Error(`沒有 ${name}`);
  }
  return mesh;
}

test('停放的車：前輪的每個頂點記著自己的輪心（打方向時繞著它轉），其他部位是 0', () => {
  const { geometry } = instancedPart(parked('suv', 1, 'low'), 'parkedCars:suv:rest');
  const [position, kingpin] = [geometry.getAttribute('position'), geometry.getAttribute('kingpin')];
  const pins = new Set<string>();
  for (let vertex = 0; vertex < kingpin.count; vertex += 1) {
    const [x, z] = [kingpin.getX(vertex), kingpin.getY(vertex)];
    if (x === 0 && z === 0) {
      continue;
    }
    pins.add(`${x > 0 ? '右' : '左'}${z < 0 ? '前' : '後'}`);
    // 輪胎的半徑不到 0.5 公尺。
    expect(Math.hypot(position.getX(vertex) - x, position.getZ(vertex) - z)).toBeLessThan(0.5);
  }
  expect([...pins].sort()).toEqual(['右前', '左前'].sort());
});

describe('著色器', () => {
  test('找不到插入點就丟錯，不會悄悄變回沒改過的樣子', () => {
    expect(replaceOnce('a b', 'b', '$&c')).toBe('a $&c');
    expect(() => replaceOnce('a b', 'z', 'c')).toThrow('z');
  });

  test('停放的車讀每台一個的亂數，玩家的車是固定值；路塵、倒影、水珠、車窗、直紋都接上', () => {
    const cars = parked('suv', 1);
    const paint = compiled(instancedPart(cars, 'parkedCars:suv:paint').material as Material);
    expect(paint.vertexShader).toContain('#define PARKED_CAR');
    expect(paint.fragmentShader).toContain('float dust = carDust();');
    expect(paint.fragmentShader).toContain('radiance *= streetShade');
    const rest = compiled(instancedPart(cars, 'parkedCars:suv:rest').material as Material);
    expect(rest.vertexShader).toContain('vFluteAxis =');
    expect(rest.fragmentShader).toContain('seeCabin( diffuseColor.rgb, carThrough );');
    expect(rest.fragmentShader).toContain('getIBLRadiance( geometryViewDir');
    const own = compiled(createCarMesh('sedan', 'low').body.material as Material);
    expect(own.vertexShader).not.toContain('#define PARKED_CAR');
    expect(own.fragmentShader).toContain('float dust = carDust();');
    // 水珠只在晚上下雨的場地（SITE_RAIN 由 render/siteLight.ts 給）：清漆的法線換成水珠的，再加上映出來的燈。
    for (const { fragmentShader } of [paint, rest, own]) {
      const [, normals = '', glint = ''] = fragmentShader.split('#ifdef SITE_RAIN').slice(-3);
      expect(normals).toContain('clearcoatNormal = drop.w > 0.0');
      expect(glint).toContain('siteLamp( siteAt, lampWay )');
    }
  });
});

describe('工作車的駕駛室（vehicle/cabSeats.ts）', () => {
  test('快遞車、露營車、兩台平頭貨車換成有形狀的座椅；其他車款的著色器照舊', () => {
    const cabs = CAR_MODEL_IDS.filter((model) => {
      const { fragmentShader } = compiled(instancedPart(parked(model, 1, 'low'), `parkedCars:${model}:rest`).material as Material);
      const [shaped, plain] = ['seeCab', 'seeCabin'].map((name) => fragmentShader.includes(`${name}( diffuseColor.rgb, carThrough );`));
      expect(shaped, model).toBe(!plain);
      return shaped;
    });
    expect([...cabs].sort()).toEqual(['boxtruck', 'camper', 'flatbed', 'keitruck', 'landscaper', 'van']);
  });
});

describe('每台車的亂數', () => {
  test('各台不同，和車的位置無關（被撞得晃動時不會閃）；淡掉時的替身拿到同一個值', () => {
    const cars = parked('suv', 3);
    const paint = instancedPart(cars, 'parkedCars:suv:paint');
    const seeds = Array.from(paint.geometry.getAttribute('carSeed').array);
    expect(new Set(seeds).size).toBe(3);
    for (const seed of seeds) {
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(1);
    }
    // 鏡頭與玩家的車隔著第 1 台（x = 4）。
    const fade = createOcclusionFade(cars);
    fade.update({ x: 4, y: 1.4, z: 8 }, { x: 4, z: -8, headingRad: 0, steerRad: 0 }, true, FRAME_SECONDS);
    expect(fade.fadedCount()).toBe(1);
    for (const part of ['paint', 'rest']) {
      const source = instancedPart(cars, `parkedCars:suv:${part}`);
      const standIn = source.children.find((child): child is Mesh => child instanceof Mesh && child.visible);
      const seed = standIn?.geometry.getAttribute('carSeed');
      expect(seed).toBeInstanceOf(InstancedBufferAttribute);
      expect(Array.from(seed?.array ?? [])).toEqual([seeds[1]]);
      // 頂點是同一份，不多佔記憶體。
      expect(standIn?.geometry.getAttribute('position')).toBe(source.geometry.getAttribute('position'));
    }
  });
});

test('日本的停放車座椅與方向盤在右邊，擋住鏡頭淡掉時也是；加州的照舊在左邊', () => {
  const [here, there] = ['東都', undefined].map((japan) => {
    const cars = createParkedCars([{ x: 0, y: 0, z: 0, headingRad: 0, variant: 0.3, model: 'jptaxi' }], 'high', undefined, 0, japan);
    const source = instancedPart(cars, 'parkedCars:jptaxi:rest');
    createOcclusionFade(cars).update({ x: 0, y: 1.4, z: 8 }, { x: 0, z: -8, headingRad: 0, steerRad: 0 }, true, FRAME_SECONDS);
    const standIn = source.children.find((child): child is Mesh => child instanceof Mesh && child.visible);
    return [source.material, standIn?.material].map((material) => 'RIGHT_HAND_DRIVE' in ((material as Material).defines ?? {}));
  });
  expect(here).toEqual([true, true]);
  expect(there).toEqual([false, false]);
});

describe('車窗後面的車艙', () => {
  test.each(CAR_MODEL_IDS.flatMap((model) => (['low', 'high'] as const).map((detail) => [model, detail] as const)))(
    '%s（%s）：範圍就是玻璃的範圍',
    (model, detail) => {
      const { geometry } = instancedPart(parked(model, 1, detail), `parkedCars:${model}:rest`);
      const cabin = geometry.getAttribute('cabin');
      const [sill, roof, front, rear] = [cabin.getX(0), cabin.getY(0), cabin.getZ(0), cabin.getW(0)];
      // 敞篷的車看得到做好的座椅，玻璃後面不必另外算。
      if (['roadster', 'show_softtop', 'show_keiroadster'].includes(model)) {
        expect([sill, roof, front, rear]).toEqual([0, 0, 0, 0]);
        return;
      }
      const gloss = geometry.getAttribute('gloss');
      const position = geometry.getAttribute('position');
      const heights: number[] = [];
      for (const vertex of geometry.getIndex()?.array ?? []) {
        if (gloss.getZ(vertex) === FINISH.glass) {
          heights.push(position.getY(vertex));
        }
      }
      expect(sill).toBeCloseTo(Math.min(...heights), 5);
      expect(roof).toBeCloseTo(Math.max(...heights), 5);
      expect(sill).toBeGreaterThan(0.6);
      // 三輪貨車的駕駛室只有一排座位，從擋風玻璃到後窗 0.8 公尺。
      expect(rear - front).toBeGreaterThan(model === 'trike' ? 0.8 : 1.5);
      expect(rear - front).toBeLessThan(4.5);
    },
  );
});

describe('玩家車的重量', () => {
  const weigh = (detail: 'low' | 'high'): { meshes: number; triangles: number } => {
    let meshes = 0;
    let triangles = 0;
    createCarMesh('sedan', detail).root.traverse((object) => {
      if (object instanceof Mesh) {
        meshes += 1;
        const geometry = (object as Mesh<Mesh['geometry'], MeshStandardMaterial>).geometry;
        triangles += (geometry.getIndex()?.count ?? geometry.getAttribute('position').count) / 3;
      }
    });
    return { meshes, triangles };
  };

  test('不比加上寫實化之前多：網格 66 個，low 16,890 個三角形', () => {
    expect(weigh('low').meshes).toBeLessThanOrEqual(66);
    expect(weigh('high').meshes).toBeLessThanOrEqual(66);
    expect(weigh('low').triangles).toBeLessThanOrEqual(16_890);
  });
});
