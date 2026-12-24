// 斜坡街道的小東西（docs/web-c3r-plan.md 第 4 步）：車庫、電線桿、電線、人行道。
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { slopeTestLevel } from '../src/level/slopeTestLevel';
import { SIDEWALK_FT, SIDEWALK_HEIGHT_FT } from '../src/props/environmentLayout';
import { lotMatrix } from '../src/props/hillStreet';
import { createBins, createPavingDetails, createWires, polesAt, withClearDriveways } from '../src/props/streetDetails';
import { garageOf } from '../src/props/victorianHouse';
import { victorianLots } from '../src/props/victorianRow';

describe.each([12, 20, 25])('%i%% 的坡', (grade) => {
  const level = slopeTestLevel(grade);
  const { terrain } = level.layout;
  const bounds = level.boundsFt;
  if (terrain === undefined || bounds === undefined) {
    throw new Error('試作關沒有坡度或邊界');
  }
  const lots = victorianLots(bounds, level.startFt.xFt, terrain, 7);
  const placed = lots.map((lot) => ({ lot, matrix: lotMatrix(lot) }));
  const groundFt = (x: number, z: number): number => mToFt(terrain.heightAt(ftToM(x), ftToM(z)));

  test('車庫在下坡那一側：地板不低於門前的人行道，門至少 6 ft 高，屋頂不擋一樓的窗', () => {
    const garages = lots.filter((lot) => lot.garage);
    expect(garages.length).toBeGreaterThanOrEqual(4);
    for (const lot of garages) {
      const garage = garageOf(lot);
      if (garage === undefined) {
        throw new Error('少了車庫');
      }
      const across = lot.facingDeg === 180 ? -1 : 1;
      expect(across * garage.centerX).toBeGreaterThan(0);
      for (const side of [-0.5, 0.5]) {
        const x = lot.xFt + across * (garage.centerX + side * garage.widthFt);
        expect(lot.baseFt + garage.floorFt).toBeGreaterThan(groundFt(x, lot.zFt) + SIDEWALK_HEIGHT_FT);
      }
      expect(garage.topFt - 0.9 - garage.floorFt).toBeGreaterThan(6);
      expect(garage.topFt + 0.35).toBeLessThan(5.85);
    }
    expect(lots.filter((lot) => lot.kind === 'garden' || lot.groundSlope === 0).some((lot) => lot.garage)).toBe(false);
  });

  test('正前方有電線桿、樹或路燈的車庫會拿掉，其餘的留著', () => {
    const poles = polesAt(bounds);
    const clear = withClearDriveways(lots, poles);
    const blocked = (lot: (typeof lots)[number]): boolean => {
      const x = lot.xFt + (lot.facingDeg === 180 ? -1 : 1) * (garageOf(lot)?.centerX ?? 0);
      return poles.some((pole) => Math.sign(pole.zFt) === Math.sign(lot.zFt) && Math.abs(pole.xFt - x) < 5);
    };
    expect(clear.filter((lot) => lot.garage).some(blocked)).toBe(false);
    const [kept] = clear.filter((lot) => lot.garage);
    const garage = kept === undefined ? undefined : garageOf(kept);
    if (kept === undefined || garage === undefined) {
      throw new Error('少了車庫');
    }
    const across = kept.facingDeg === 180 ? -1 : 1;
    const lamp = { xFt: kept.xFt + across * garage.centerX + 3, zFt: kept.zFt + (kept.facingDeg === 180 ? 8 : -8) };
    const lit = withClearDriveways(clear, [lamp]);
    expect(lit.filter((lot, index) => lot.garage !== clear[index]?.garage)).toHaveLength(1);
    expect(lit[clear.indexOf(kept)]?.garage).toBe(false);
  });

  test('電線在路面上方至少 16 ft；垃圾桶站在人行道上', () => {
    const wires = createWires(bounds, terrain, placed, 'low').getAttribute('position');
    for (let index = 0; index < wires.count; index += 1) {
      const [x, y, z] = [wires.getX(index), wires.getY(index), wires.getZ(index)];
      if (mToFt(z) > bounds.minZFt && mToFt(z) < bounds.maxZFt) {
        expect(mToFt(y - terrain.heightAt(x, z))).toBeGreaterThan(16);
      }
    }
    const upright = createBins(placed).getAttribute('position');
    let deepest = Infinity;
    for (let index = 0; index < upright.count; index += 1) {
      deepest = Math.min(deepest, upright.getY(index) - terrain.heightAt(upright.getX(index), upright.getZ(index)));
    }
    expect(mToFt(deepest)).toBeLessThan(SIDEWALK_HEIGHT_FT);
    expect(mToFt(deepest)).toBeGreaterThan(-1);
  });

  test('人行道的圖案都在人行道上，正面朝上，同一個種子永遠一樣', () => {
    const trees = [{ xFt: 0, zFt: bounds.minZFt - 10 }];
    const paving = createPavingDetails(bounds, lots, trees, 'high', 3);
    const position = paving.getAttribute('position');
    const index = paving.getIndex();
    if (index === null) {
      throw new Error('沒有索引');
    }
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const z = mToFt(position.getZ(vertex));
      const out = Math.max(bounds.minZFt - z, z - bounds.maxZFt);
      expect(out).toBeGreaterThan(2.5);
      expect(out).toBeLessThan(SIDEWALK_FT + 2);
    }
    for (let first = 0; first < index.count; first += 3) {
      const [a, b, c] = [index.getX(first), index.getX(first + 1), index.getX(first + 2)];
      const up =
        (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a)) -
        (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a));
      expect(up).toBeGreaterThanOrEqual(-1e-6);
    }
    expect(createPavingDetails(bounds, lots, trees, 'high', 3).getAttribute('position').array).toEqual(position.array);
  });
});
