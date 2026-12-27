import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad, mToFt } from '../src/core/units';
import { obbFromFt, obbsOverlap } from '../src/level/collision';
import { worldLevels } from '../src/level/levelCatalog';
import { cameraBlockerBoxesOf, occludersOf } from '../src/props/occluders';
import { createGarageShell, type GarageShellSource } from '../src/props/garageShell';
import { roller } from '../src/props/partShapes';
import { BOUNDS_STYLES } from '../src/props/obstacleMeshes';
import { qualitySettings } from '../src/render/quality';
import { GARAGE_CONFIG } from '../src/render/renderConfig';
import { sitePlanOf } from '../src/sites';

const obstacle = (type: 'garage_column' | 'wall', centerXFt: number, centerZFt: number, widthFt = 2, lengthFt = 2) => ({
  type,
  centerXFt,
  centerZFt,
  widthFt,
  lengthFt,
  headingDeg: 0,
});

/** 60 × 126 ft 的車庫：南邊一條兩側是實牆的入口車道，北邊的大廳有兩排柱子。 */
const SOURCE: GarageShellSource = {
  boundsFt: { minXFt: -29, maxXFt: 29, minZFt: -60, maxZFt: 66 },
  obstaclesFt: [
    obstacle('wall', -20.5, 36.5, 17, 59),
    obstacle('wall', 20.5, 36.5, 17, 59),
    ...[-11, 11].flatMap((x) => [-2, -29, -56].map((z) => obstacle('garage_column', x, z))),
  ],
  // 從入口車道往北開。
  startFt: { xFt: -5.75, zFt: 44, headingDeg: 0 },
};
const EPSILON_FT = 0.01;

function meshesUnder(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}

/** 網格在世界座標的外框（英尺）。 */
function boxFt(mesh: Mesh): { min: number[]; max: number[] } {
  mesh.updateWorldMatrix(true, false);
  const box = new Box3().setFromObject(mesh);
  return { min: box.min.toArray().map(mToFt), max: box.max.toArray().map(mToFt) };
}

describe('第 3 世界每一關的外殼', () => {
  // 柱子不在規則柱網上的關（w3_l04 的轉角）：樑照最寬的柱距排，起點與車位頭上都還有燈。
  test.each(worldLevels(3).filter((level) => sitePlanOf(level) === undefined).map((level) => [level.id, level] as const))('%s：起點與目標車位 10 ft 內都有一盞燈', (_id, level) => {
    if (level.boundsFt === undefined) {
      throw new Error('室內關一定有邊界');
    }
    const shell = createGarageShell({ ...level, boundsFt: level.boundsFt }, qualitySettings('high').props, true);
    const tubes = meshesUnder(shell.root).find((mesh) => mesh.name === 'garageTubes');
    const position = tubes?.geometry.getAttribute('position');
    if (position === undefined) {
      throw new Error('沒有燈管');
    }
    for (const [xFt, zFt] of [
      [level.startFt.xFt, level.startFt.zFt],
      [level.spotFt.centerXFt, level.spotFt.centerZFt],
    ] as const) {
      let nearestFt = Infinity;
      for (let index = 0; index < position.count; index += 1) {
        nearestFt = Math.min(
          nearestFt,
          Math.hypot(mToFt(position.getX(index)) - xFt, mToFt(position.getZ(index)) - zFt),
        );
      }
      expect(nearestFt).toBeLessThan(10);
    }
  });
});

describe('第 3 世界每一關的吊牌', () => {
  const LEVELS = worldLevels(3).filter((level) => sitePlanOf(level) === undefined).map((level) => [level.id, level] as const);
  /** 每一片字：位置（英尺）與字朝的方向。 */
  const signFaces = (level: (typeof LEVELS)[number][1], quality: 'low' | 'high', folded = true) => {
    if (level.boundsFt === undefined) {
      throw new Error('室內關一定有邊界');
    }
    const shell = createGarageShell(
      { ...level, boundsFt: level.boundsFt, layout: folded ? level.layout : {} },
      qualitySettings(quality).props,
      quality === 'high',
    );
    return {
      shell,
      faces: meshesUnder(shell.roof)
        .filter((mesh) => mesh.name === 'sign')
        .map((mesh) => ({
          xFt: mToFt(mesh.position.x),
          zFt: mToFt(mesh.position.z),
          facing: new Vector3(0, 0, 1).applyQuaternion(mesh.quaternion),
        })),
    };
  };

  // 東西向車道的關（w3_l02、w3_l04）牌子要橫跨車道：以前一律朝南北，開車的人只看得到牌子的側邊。
  test.each(LEVELS)('%s：掛在起點那條車道的上方（不在車位上方），字朝車道的兩頭，起點前方至少一塊正對著車', (_id, level) => {
    const ahead = forward(degToRad(level.startFt.headingDeg));
    const { faces } = signFaces(level, 'high');
    expect(faces.length).toBeGreaterThanOrEqual(2);
    for (const face of faces) {
      // 字朝著車道的方向（正對或背對起點的車頭），不是朝旁邊。
      expect(Math.abs(face.facing.x * ahead.x + face.facing.z * ahead.z)).toBeCloseTo(1, 5);
      const plate = obbFromFt({ centerXFt: face.xFt, centerZFt: face.zFt, widthFt: 1, lengthFt: 1, headingDeg: 0 });
      for (const stall of level.stallsFt) {
        expect(obbsOverlap(plate, obbFromFt(stall)), `${face.xFt}, ${face.zFt}`).toBe(false);
      }
    }
    const readable = faces.filter(
      (face) =>
        (face.xFt - level.startFt.xFt) * ahead.x + (face.zFt - level.startFt.zFt) * ahead.z > 5 &&
        face.facing.x * ahead.x + face.facing.z * ahead.z < -0.99,
    );
    expect(readable.length).toBeGreaterThanOrEqual(1);
  });

  // 燈管一律沿 X；牌子橫跨車道：東西向的車道牌子沿 Z 寬 3.8 ft，南北向的沿 X 寬 3.8 ft。
  test.each(LEVELS)('%s：橫跨車道的牌子不切過燈管', (_id, level) => {
    const alongX = Math.abs(forward(degToRad(level.startFt.headingDeg)).x) > 0.5;
    const [halfXFt, halfZFt] = alongX ? [0, 1.9] : [1.9, 0];
    for (const quality of ['low', 'high'] as const) {
      // 位置與高低無關：錯層的關也照平面蓋來量（折過的幾何沒有索引，一根燈管的頂點數不同）。
      const { shell, faces } = signFaces(level, quality, false);
      const tubes = meshesUnder(shell.roof).find((mesh) => mesh.name === 'garageTubes');
      const position = tubes?.geometry.getAttribute('position');
      // 每根燈管的頂點數相同：一根一根取出它在 X、Z 的範圍（頂點只在燈管的兩端，要比的是整根的範圍）。
      const perTube = roller(1, 1, 0, 0, 0, 0xffffff).getAttribute('position').count;
      const tubeCount = (position?.count ?? 0) / perTube;
      expect(tubeCount).toBeGreaterThan(0);
      expect(Number.isInteger(tubeCount)).toBe(true);
      for (let tube = 0; tube < tubeCount; tube += 1) {
        const xs: number[] = [];
        const zs: number[] = [];
        for (let index = tube * perTube; index < (tube + 1) * perTube; index += 1) {
          xs.push(mToFt(position?.getX(index) ?? 0));
          zs.push(mToFt(position?.getZ(index) ?? 0));
        }
        const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        // 每一組頂點真的是一根燈管（長 7.8 ft、直徑 0.14 ft）：分組分錯了這裡就會失敗。
        expect(maxX - minX).toBeGreaterThan(5);
        expect(maxZ - minZ).toBeLessThan(0.2);
        for (const face of faces) {
          // 牌子和整根燈管在 X 或 Z 至少有一個方向隔開 0.5 ft 以上。
          const apartX = face.xFt + halfXFt < minX - 0.5 || face.xFt - halfXFt > maxX + 0.5;
          const apartZ = face.zFt + halfZFt < minZ - 0.5 || face.zFt - halfZFt > maxZ + 0.5;
          expect(apartX || apartZ, `${quality} ${face.xFt}, ${face.zFt}`).toBe(true);
        }
      }
    }
  });

  /** 牌子的位置（英尺，四捨五入到 0.5；一塊牌子兩片字算一個）。 */
  const signSpots = (source: GarageShellSource): string[] => {
    const shell = createGarageShell(source, qualitySettings('high').props, true);
    const spots = meshesUnder(shell.roof)
      .filter((mesh) => mesh.name === 'sign')
      .map((mesh) => [mesh.position.x, mesh.position.z].map((m) => Math.round(mToFt(m) * 2) / 2 + 0).join(','));
    return [...new Set(spots)].sort();
  };

  test('東西向車道的兩關：牌子掛在起點那條車道的中線上', () => {
    const [l02, l04] = ['w3_l02', 'w3_l04'].map((id) => LEVELS.find(([levelId]) => levelId === id)?.[1]);
    if (l02?.boundsFt === undefined || l04?.boundsFt === undefined) {
      throw new Error('找不到關卡');
    }
    expect(signSpots({ ...l02, boundsFt: l02.boundsFt })).toEqual(['-8,0', '18,0']);
    expect(signSpots({ ...l04, boundsFt: l04.boundsFt })).toEqual(['-27.5,0', '0.5,0']);
  });

  test('起點在兩道擠在一起的樑之間：牌子掛在旁邊夠寬的那一格，不是全場最寬的那一格', () => {
    // 橫樑在 Z = -10、-8、10：起點（Z = -8.5）在 2 ft 的窄縫裡，離 18 ft 的 [-8, 10] 比較近；最寬的是 20 ft 的 [-30, -10]。
    const source: GarageShellSource = {
      boundsFt: { minXFt: -40, maxXFt: 40, minZFt: -30, maxZFt: 28 },
      obstaclesFt: [-20, 20].flatMap((x) => [-10, -8, 10].map((z) => obstacle('garage_column', x, z))),
      startFt: { xFt: -30, zFt: -8.5, headingDeg: 90 },
    };
    const zs = signSpots(source).map((spot) => Number(spot.split(',')[1]));
    expect(zs.length).toBeGreaterThan(0);
    for (const z of zs) {
      expect(z).toBeCloseTo(1, 5);
    }
  });
});

describe('室內車庫的外殼', () => {
  const build = (level: 'low' | 'high' = 'high', source = SOURCE) =>
    createGarageShell(source, qualitySettings(level).props, level === 'high');

  test('roof 是 root 的子物件；樑、燈座、燈管、天花板上的光都在 roof 裡，地上的光暈不在', () => {
    const shell = build();
    expect(shell.roof.parent).toBe(shell.root);
    expect(meshesUnder(shell.roof).map((mesh) => mesh.name).sort()).toEqual([
      'garageCeiling',
      'garageCeilingGlow',
      'garageFixtures',
      'garageTubes',
      ...Array.from({ length: 6 }, () => 'sign'),
    ]);
    const outside = shell.root.children.filter((child) => child !== shell.roof).map((child) => child.name);
    expect(outside).toContain('garageFloor');
    expect(outside).toContain('garageFloorStains');
    expect(outside).toContain('garageMirrors');
    expect(outside).toContain('garageLightPools');
    expect(outside).toContain('garageWallTrim');
  });

  test('牆面的漆與防撞條貼著牆（離牆面不超過 0.5 ft）；牆頂的蓋板只比天花板高一點點，蓋滿四周的牆，柱子上沒有（柱頂在柱子自己的模型裡）', () => {
    const { minXFt, maxXFt, minZFt, maxZFt } = SOURCE.boundsFt;
    const wallFt = BOUNDS_STYLES.parking_garage.depthFt;
    const walls = SOURCE.obstaclesFt.filter((candidate) => candidate.type !== 'garage_column');
    const trim = meshesUnder(build().root).find((mesh) => mesh.name === 'garageWallTrim');
    expect(trim?.castShadow).toBe(false);
    const position = trim?.geometry.getAttribute('position');
    expect(position?.count).toBeGreaterThan(0);
    for (let index = 0; index < (position?.count ?? 0); index += 1) {
      const [xFt, yFt, zFt] = [position?.getX(index), position?.getY(index), position?.getZ(index)].map((value) =>
        mToFt(value ?? 0),
      ) as [number, number, number];
      if (yFt > GARAGE_CONFIG.ceilingFt) {
        expect(yFt).toBeLessThan(GARAGE_CONFIG.ceilingFt + 0.1);
      }
      const onBoundsWall =
        xFt <= minXFt + 0.5 || xFt >= maxXFt - 0.5 || zFt <= minZFt + 0.5 || zFt >= maxZFt - 0.5;
      const onWall = walls.some(
        (wall) =>
          Math.abs(xFt - wall.centerXFt) <= wall.widthFt / 2 + 0.5 &&
          Math.abs(zFt - wall.centerZFt) <= wall.lengthFt / 2 + 0.5,
      );
      expect(onBoundsWall || onWall, `${xFt}, ${yFt}, ${zFt}`).toBe(true);
    }
    const box = trim === undefined ? undefined : boxFt(trim);
    expect(box?.min[0]).toBeCloseTo(minXFt - wallFt, 5);
    expect(box?.max[0]).toBeCloseTo(maxXFt + wallFt, 5);
    expect(box?.min[2]).toBeCloseTo(minZFt - wallFt, 5);
    expect(box?.max[2]).toBeCloseTo(maxZFt + wallFt, 5);
  });

  test('roof 的網格都不投影，整個外殼不登記成會淡掉的擺設或鏡頭的擋塊', () => {
    const shell = build();
    for (const mesh of meshesUnder(shell.roof)) {
      expect(mesh.castShadow, mesh.name).toBe(false);
    }
    shell.root.traverse((object) => {
      expect(occludersOf(object), object.name).toHaveLength(0);
      expect(cameraBlockerBoxesOf(object), object.name).toHaveLength(0);
    });
  });

  test('roof 的每個網格都在樑底（6.8 ft）以上、天花板以下，而且不超出牆的外緣', () => {
    const { minXFt, maxXFt, minZFt, maxZFt } = SOURCE.boundsFt;
    const wallFt = BOUNDS_STYLES.parking_garage.depthFt;
    for (const level of ['low', 'high'] as const) {
      for (const mesh of meshesUnder(build(level).roof)) {
        const { min, max } = boxFt(mesh);
        expect(min[1], mesh.name).toBeGreaterThanOrEqual(GARAGE_CONFIG.beamClearFt - EPSILON_FT);
        expect(max[1], mesh.name).toBeLessThanOrEqual(GARAGE_CONFIG.ceilingFt + EPSILON_FT);
        expect(min[0], mesh.name).toBeGreaterThanOrEqual(minXFt - wallFt - EPSILON_FT);
        expect(max[0], mesh.name).toBeLessThanOrEqual(maxXFt + wallFt + EPSILON_FT);
        expect(min[2], mesh.name).toBeGreaterThanOrEqual(minZFt - wallFt - EPSILON_FT);
        expect(max[2], mesh.name).toBeLessThanOrEqual(maxZFt + wallFt + EPSILON_FT);
      }
    }
  });

  test('樑剛好下到 6.8 ft；地坪蓋滿可行駛範圍；地上的光暈貼地、不超出牆的外緣', () => {
    const shell = build();
    const named = (name: string): Mesh => {
      const mesh = meshesUnder(shell.root).find((candidate) => candidate.name === name);
      if (mesh === undefined) {
        throw new Error(`找不到 ${name}`);
      }
      return mesh;
    };
    expect(boxFt(named('garageCeiling')).min[1]).toBeCloseTo(GARAGE_CONFIG.beamClearFt, 5);
    expect(boxFt(named('garageCeiling')).max[1]).toBeCloseTo(GARAGE_CONFIG.ceilingFt, 5);
    const floor = boxFt(named('garageFloor'));
    expect(floor.min[0]).toBeLessThanOrEqual(SOURCE.boundsFt.minXFt);
    expect(floor.max[0]).toBeGreaterThanOrEqual(SOURCE.boundsFt.maxXFt);
    expect(floor.min[2]).toBeLessThanOrEqual(SOURCE.boundsFt.minZFt);
    expect(floor.max[2]).toBeGreaterThanOrEqual(SOURCE.boundsFt.maxZFt);
    const pools = boxFt(named('garageLightPools'));
    expect(pools.max[1]).toBeLessThan(0.2);
    expect(pools.min[1]).toBeGreaterThan(0);
  });

  test('燈管不裝在實牆裡：入口車道兩側的牆裡沒有燈，車道中央有', () => {
    const tubes = meshesUnder(build().roof).find((mesh) => mesh.name === 'garageTubes');
    const position = tubes?.geometry.getAttribute('position');
    let inTunnel = 0;
    for (let index = 0; index < (position?.count ?? 0); index += 1) {
      const xFt = mToFt(position?.getX(index) ?? 0);
      const zFt = mToFt(position?.getZ(index) ?? 0);
      if (zFt > 8) {
        expect(Math.abs(xFt)).toBeLessThan(12);
        inTunnel += 1;
      }
    }
    expect(inTunnel).toBeGreaterThan(0);
  });

  test('車道上方三塊吊牌（EXIT、LEVEL P1、SLOW），兩面都有字，字朝外；掛在車道中線上', () => {
    const signs = meshesUnder(build().roof).filter((mesh) => mesh.name === 'sign');
    expect(signs.map((sign) => sign.userData.signText as string).sort()).toEqual([
      'EXIT',
      'EXIT',
      'LEVEL P1',
      'LEVEL P1',
      'SLOW',
      'SLOW',
    ]);
    for (const text of ['EXIT', 'LEVEL P1', 'SLOW']) {
      const [first, second] = signs.filter((sign) => sign.userData.signText === text);
      if (first === undefined || second === undefined) {
        throw new Error(`少了 ${text}`);
      }
      expect(mToFt(first.position.x)).toBeCloseTo(0, 5);
      // 同一塊牌子的兩面：各自朝離開背板的方向。
      const facing = (sign: Mesh): number => new Vector3(0, 0, 1).applyQuaternion(sign.quaternion).z;
      expect(Math.sign(first.position.z - second.position.z)).toBe(Math.sign(Math.round(facing(first))));
      expect(Math.round(facing(first))).toBe(-Math.round(facing(second)));
    }
  });

  test('轉角的凸面鏡在 root、不投影，貼著牆（不超過 0.5 ft）、在樑底以下；車道口的兩個轉角與場地南邊的兩個角有，埋在牆裡的角沒有', () => {
    const { minXFt, maxXFt, minZFt, maxZFt } = SOURCE.boundsFt;
    const walls = SOURCE.obstaclesFt.filter((candidate) => candidate.type === 'wall');
    for (const level of ['low', 'high'] as const) {
      const shell = build(level);
      const mirrors = meshesUnder(shell.root).find((mesh) => mesh.name === 'garageMirrors');
      expect(mirrors?.parent).toBe(shell.root);
      expect(mirrors?.castShadow).toBe(false);
      const position = mirrors?.geometry.getAttribute('position');
      const points: [number, number][] = [];
      for (let index = 0; index < (position?.count ?? 0); index += 1) {
        const [xFt, yFt, zFt] = [position?.getX(index), position?.getY(index), position?.getZ(index)].map((value) =>
          mToFt(value ?? 0),
        ) as [number, number, number];
        expect(yFt).toBeGreaterThan(5);
        expect(yFt).toBeLessThan(GARAGE_CONFIG.beamClearFt);
        const onBoundsWall =
          xFt <= minXFt + 0.5 || xFt >= maxXFt - 0.5 || zFt <= minZFt + 0.5 || zFt >= maxZFt - 0.5;
        const onWall = walls.some(
          (wall) =>
            Math.abs(xFt - wall.centerXFt) <= wall.widthFt / 2 + 0.5 &&
            Math.abs(zFt - wall.centerZFt) <= wall.lengthFt / 2 + 0.5,
        );
        expect(onBoundsWall || onWall, `${xFt}, ${yFt}, ${zFt}`).toBe(true);
        expect(xFt).toBeGreaterThanOrEqual(minXFt - EPSILON_FT);
        expect(xFt).toBeLessThanOrEqual(maxXFt + EPSILON_FT);
        points.push([xFt, zFt]);
      }
      const mirrorAt = (x: number, z: number): boolean =>
        points.some(([xFt, zFt]) => Math.hypot(xFt - x, zFt - z) < 0.3);
      for (const side of [-1, 1]) {
        // 車道口的轉角（±12, 7）：朝車道的牆面與朝大廳的牆面各一面；場地南邊的角一面；北邊的角埋在牆裡。
        expect(mirrorAt(side * 12, 8.5), `車道側 ${side}`).toBe(true);
        expect(mirrorAt(side * 13.5, 7), `大廳側 ${side}`).toBe(true);
        expect(mirrorAt(side * 29, -58.5), `南邊的角 ${side}`).toBe(true);
        expect(points.some(([, zFt]) => zFt > 10)).toBe(false);
      }
    }
  });

  test('畫的次數少（外殼 9 個網格，加上吊牌的 6 片字），low 的燈比 high 少，而且每次蓋出來都一樣', () => {
    const vertexCounts = (shell: ReturnType<typeof build>) =>
      meshesUnder(shell.root).map((mesh) => mesh.geometry.getAttribute('position').count);
    expect(meshesUnder(build().root).length).toBeLessThanOrEqual(15);
    expect(vertexCounts(build())).toEqual(vertexCounts(build()));
    const tubeVertices = (level: 'low' | 'high') =>
      meshesUnder(build(level).roof).find((mesh) => mesh.name === 'garageTubes')?.geometry.getAttribute('position')
        .count ?? 0;
    expect(tubeVertices('low')).toBeGreaterThan(0);
    expect(tubeVertices('low')).toBeLessThanOrEqual(tubeVertices('high'));
    // 燈座、灑水幹管、灑水頭、吊架、電管是同一個網格：low 的管子邊數少、灑水頭也少。
    const serviceVertices = (level: 'low' | 'high') =>
      meshesUnder(build(level).roof).find((mesh) => mesh.name === 'garageFixtures')?.geometry.getAttribute('position')
        .count ?? 0;
    expect(serviceVertices('low')).toBeGreaterThan(0);
    expect(serviceVertices('low')).toBeLessThan(serviceVertices('high'));
  });

  test('沒有柱子的車庫也有樑（大約每 27 ft 一道）與燈', () => {
    const shell = build('high', { ...SOURCE, obstaclesFt: [] });
    expect(meshesUnder(shell.roof).map((mesh) => mesh.name)).toContain('garageTubes');
    expect(meshesUnder(shell.roof).map((mesh) => mesh.name)).toContain('garageFixtures');
    const ceiling = meshesUnder(shell.roof).find((mesh) => mesh.name === 'garageCeiling');
    // 一片天花板（4 個頂點）之外還有樑。
    expect(ceiling?.geometry.getAttribute('position').count).toBeGreaterThan(4 + 24);
  });
});
