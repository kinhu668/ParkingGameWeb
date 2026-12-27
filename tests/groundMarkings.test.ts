// exit 關出口帶的地面標示：漆的版面不超出帶子、帶子淺就縮短；漆面貼地、蓋住整個帶子、不進濕地倒影；
// EXIT 牌立在帶子右緣、出口線往裡一點，牌面朝著開過來的車。不開 WebGL、沒有 DOM（漆面退回素色）。
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { PROP_SIGNS } from '../src/level/environmentSigns';
import {
  createExitMarking,
  createLevelMarkings,
  exitPaintLayout,
  exitSignPosition,
  type ExitBand,
} from '../src/props/groundMarkings';
import { SKIP_GROUND_REFLECTION } from '../src/render/groundReflectionFlag';
import { GROUND_MARKING_CONFIG as CONFIG, SPOT_MARKING_CONFIG } from '../src/render/renderConfig';

/** 朝西（270°）開出去的出口帶：寬 24 ft、深 20 ft，中心在 (−50, 0) ft。 */
const BAND: ExitBand = {
  x: ftToM(-50),
  z: 0,
  widthM: ftToM(24),
  lengthM: ftToM(20),
  headingRad: degToRad(270),
};

describe('出口帶地面漆的版面', () => {
  test.each([
    [24, 20],
    [16, 16],
    [12, 10],
    [9, 6],
  ])('帶寬 %d ft、帶深 %d ft：線、字、箭頭依序排開，都在帶子裡', (widthFt, depthFt) => {
    const layout = exitPaintLayout(widthFt, depthFt);
    expect(layout.lineFt).toBeGreaterThan(0);
    expect(layout.text.fromFt).toBeGreaterThan(layout.lineFt);
    expect(layout.text.toFt).toBeGreaterThan(layout.text.fromFt);
    expect(layout.arrow.fromFt).toBeGreaterThan(layout.text.toFt);
    expect(layout.arrow.toFt).toBeGreaterThan(layout.arrow.fromFt);
    expect(layout.arrow.toFt).toBeLessThan(depthFt);
    expect(layout.text.widthFt).toBeLessThan(widthFt);
    expect(layout.arrow.widthFt).toBeLessThan(widthFt);
  });

  test('帶子夠深就用原尺寸；淺的等比例縮短', () => {
    const full = exitPaintLayout(24, 24);
    expect(full.text.toFt - full.text.fromFt).toBeCloseTo(CONFIG.exit.textToFt - CONFIG.exit.textFromFt, 9);
    const shallow = exitPaintLayout(24, CONFIG.exit.fullDepthFt / 2);
    expect(shallow.arrow.toFt).toBeCloseTo(CONFIG.exit.arrowToFt / 2, 9);
  });
});

describe('出口帶的標示', () => {
  const marking = createExitMarking(BAND, false);
  marking.updateMatrixWorld(true);

  test('漆面平貼地面、剛好蓋住整個帶子、不寫深度、不畫進濕地的倒影', () => {
    const paint = marking.getObjectByName('exit-paint');
    if (!(paint instanceof Mesh)) {
      throw new Error('找不到漆面');
    }
    const box = new Box3().setFromObject(paint);
    const size = box.getSize(new Vector3());
    // 帶子朝西：世界 X 方向是帶深、Z 方向是帶寬。
    expect(mToFt(size.x)).toBeCloseTo(20, 4);
    expect(mToFt(size.z)).toBeCloseTo(24, 4);
    expect(size.y).toBeCloseTo(0, 6);
    expect(box.min.y).toBeCloseTo(SPOT_MARKING_CONFIG.liftM, 6);
    expect(mToFt(box.getCenter(new Vector3()).x)).toBeCloseTo(-50, 4);
    expect(paint.userData[SKIP_GROUND_REFLECTION]).toBe(true);
    expect(paint.material.depthWrite).toBe(false);
    expect(paint.castShadow).toBe(false);
  });

  test('EXIT 牌：在帶子右緣、出口線往裡 2 ft；牌面朝著開過來的車（開出去方向的反方向）', () => {
    const at = exitSignPosition(BAND);
    const ahead = forward(BAND.headingRad);
    const side = right(BAND.headingRad);
    const dx = at.x - BAND.x;
    const dz = at.z - BAND.z;
    expect(mToFt(dx * side.x + dz * side.z)).toBeCloseTo(12, 6);
    expect(mToFt(dx * ahead.x + dz * ahead.z)).toBeCloseTo(-10 + CONFIG.sign.pastLineFt, 6);

    const face = marking.getObjectByName('sign');
    if (!(face instanceof Mesh)) {
      throw new Error('找不到牌面');
    }
    expect(face.userData.signText).toBe(PROP_SIGNS.exit);
    // 牌面的正面是本地 +Z：轉到世界座標後朝東（車從東邊開過來）。
    const normal = new Vector3(0, 0, 1).transformDirection(face.matrixWorld);
    expect(normal.x).toBeCloseTo(1, 6);
    expect(normal.z).toBeCloseTo(0, 6);
    // 牌面在桿子朝車的那一側，整面牌子比駕駛的視線高、比牌頂低。
    expect(face.position.x).toBeGreaterThan(at.x);
    const faceBox = new Box3().setFromObject(face);
    expect(mToFt(faceBox.min.y)).toBeGreaterThan(6);
    expect(mToFt(faceBox.max.y)).toBeLessThan(CONFIG.sign.topFt);
  });

  test('牌面只有黃昏與夜晚自己亮', () => {
    const glowOf = (lit: boolean): number => {
      const face = createExitMarking(BAND, lit).getObjectByName('sign');
      if (!(face instanceof Mesh)) {
        throw new Error('找不到牌面');
      }
      return face.material.emissiveIntensity;
    };
    // 沒有 DOM 時牌面是素色的（沒有自發光貼圖）：兩種都不亮，不會丟錯。
    expect(glowOf(false)).toBe(glowOf(true));
  });
});

describe('關卡的地面標示（markings）', () => {
  test('compact：一片貼地的漆，中心與大小照關卡寫的，字的上方朝 heading（往車位裡面）', () => {
    const group = createLevelMarkings([{ type: 'compact', centerXFt: -6, centerZFt: 14, headingDeg: 180, widthFt: 6.4, lengthFt: 2.6 }]);
    group.updateMatrixWorld(true);
    const paint = group.getObjectByName('compact-paint');
    if (!(paint instanceof Mesh) || !(paint.material instanceof MeshStandardMaterial)) {
      throw new Error('找不到 COMPACT');
    }
    const box = new Box3().setFromObject(paint);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    expect(mToFt(size.x)).toBeCloseTo(6.4, 4);
    expect(mToFt(size.z)).toBeCloseTo(2.6, 4);
    expect(mToFt(center.x)).toBeCloseTo(-6, 4);
    expect(mToFt(center.z)).toBeCloseTo(14, 4);
    expect(box.min.y).toBeCloseTo(SPOT_MARKING_CONFIG.liftM, 6);
    expect(new Vector3(0, 0, -1).transformDirection(paint.matrixWorld).z).toBeCloseTo(1, 6);
    expect(paint.userData[SKIP_GROUND_REFLECTION]).toBe(true);
    expect(paint.material.depthWrite).toBe(false);
    expect(paint.castShadow).toBe(false);
  });

  test('沒有標示：空的群組', () => {
    expect(createLevelMarkings([]).children).toHaveLength(0);
  });
});
