// 從上面看的外形：凸多邊形，頂點順時針，[往右, 往前]；兩個點是一條線。不凸的東西拆成幾塊。
// 車（vehicle/）與障礙物（level/obstacleOutlines.ts）的真實外形都用它寫。單位由用的地方決定；不 import three。
export type Outline = readonly (readonly [right: number, ahead: number])[];

/** 左右對稱的外形：只寫右半邊，由前往後。 */
export function mirrored(half: Outline): Outline {
  const left = half.filter(([right]) => right !== 0).map(([right, ahead]) => [-right, ahead] as const);
  return [...half, ...left.reverse()];
}

export function rect(left: number, rear: number, right: number, front: number): Outline {
  return [[left, front], [right, front], [right, rear], [left, rear]];
}

/** 圓：外切的十二邊形，最多比圓大 3.5%。 */
export function circle(radius: number, right = 0, ahead = 0): Outline {
  const corner = radius / Math.cos(Math.PI / 12);
  return Array.from({ length: 12 }, (_, index) => {
    const angle = (index * Math.PI) / 6;
    return [right + corner * Math.sin(angle), ahead + corner * Math.cos(angle)] as const;
  });
}

export function scaled(outline: Outline, across: number, along = across): Outline {
  return outline.map(([right, ahead]) => [right * across, ahead * along] as const);
}
