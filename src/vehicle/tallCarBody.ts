// 高車身日本車的車身：車頭加兩側是一整片鈑金（從下緣長到頂面的邊緣，再捲過圓角），車尾另一片，上面接引擎蓋、前擋、車頂。
// 輪拱從鈑金上切出來，補一圈跟著輪拱走的翻邊；車底與輪拱的內襯從哪個角度都看不穿。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createPlate, merged, normalized, steps } from './carFittings';
import type { Place, PlateMounts } from './carModelKit';
import type { CarModelPart, CarModelParts, CarModelWheel } from './carModelParts';
import { smoothstep } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';
import type { TallCarShape } from './tallCarShape';
import { Skin } from './tallCarSkin';
import { cornerOn, lifted, mirroredSheet, weave, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 輪拱：圓心就是輪軸，radiusM 是翻邊的內緣。 */
export interface TallCarArch {
  readonly axleZM: number;
  readonly axleYM: number;
  readonly radiusM: number;
  /** 前腳與後腳的下緣（保險桿、門檻）離地多高。 */
  readonly footYM: readonly [front: number, rear: number];
}

export interface TallCarMesh {
  /** 車頭、車尾從正中到側面：平的正面分幾段、車角轉幾段。 */
  readonly nose: readonly [faces: number, turns: number];
  readonly tail: readonly [faces: number, turns: number];
  /** 側面取樣的站，由前到後；前擋兩角的那兩站自己會補上。 */
  readonly sideZs: readonly number[];
  /** 鈑金在這一站取樣的高度，由下往上（第一個是下緣）；uM 是 onHull 的 u。 */
  readonly levelsYM: (zM: number, uM: number) => readonly number[];
  /** 車尾：u 是離正中多遠。同一個高度寫兩次的，那幾排在這一站就併成一排。 */
  readonly tailLevelsYM: (uM: number) => readonly number[];
  /** 邊緣往頂面捲過去的圓角：側面隨站變，車尾正中一個值。 */
  readonly rollM: (zM: number) => number;
  readonly tailRollM: number;
  /** 車尾那一片從圓角的哪裡開始：離車尾最後面多遠。 */
  readonly tailDepthM: number;
  readonly arches: readonly [TallCarArch, TallCarArch];
}

export interface TallCarBody {
  readonly shape: TallCarShape;
  readonly mesh: TallCarMesh;
  readonly detail: VehicleDetail;
  /** 車頭加兩側（onHull）。 */
  readonly hull: Skin;
  readonly tail: Skin;
  readonly hood: Skin;
  readonly screen: Skin;
  readonly roof: Skin;
  /** 車尾那一片的半寬（onTail 的 u）。 */
  readonly tailEndM: number;
  /** 前擋的兩個下角、兩個上角在側面的哪一站。 */
  readonly pillarZM: readonly [number, number];
}

/** 翻邊的外緣離輪拱的內緣多遠；再外面就是原來的鈑金。 */
const FLANGE_M = 0.062;

/** 一行鈑金：由下往上走到頂面的邊緣，再捲過圓角到頂面上。最後一個角就是頂面從哪裡開始。 */
function createColumn(wall: Place, shape: TallCarShape, uAt: (yM: number) => number, levels: readonly number[], rollM: number, rolls: number): Corner[] {
  const start = levels.at(-1) ?? 1;
  let crest: Point3 = wall(uAt(start), start, 0);
  for (let pass = 0; pass < 12; pass += 1) {
    const yM = shape.topYM(crest[0], crest[2]);
    crest = wall(uAt(yM), yM, 0);
  }
  const footY = crest[1] - rollM;
  const foot = cornerOn(wall, uAt(footY), footY);
  const { x, z } = cornerOn(wall, uAt(crest[1]), crest[1]).normal;
  const inM = rollM / Math.hypot(x, z);
  const brow = cornerOn(shape.onTop, crest[0] - x * inM, crest[2] - z * inM);
  const ridge = new Vector3(...crest);
  return [
    // 引擎蓋旁邊的側面矮：超過的幾排疊在同一點上，那幾個三角形自己會消失。
    ...levels.map((yM) => (yM < footY ? cornerOn(wall, uAt(yM), yM) : foot)),
    foot,
    ...steps(0, 1, rolls).slice(1).map((q): Corner => ({
      at: foot.at.clone().multiplyScalar((1 - q) ** 2).addScaledVector(ridge, 2 * q * (1 - q)).addScaledVector(brow.at, q * q),
      normal: foot.normal.clone().lerp(brow.normal, q).normalize(),
      u: foot.u,
      v: footY + rollM * q * (2 - q),
    })),
  ];
}

const edgeOf = (column: readonly Corner[]): readonly [number, number] => [column.at(-1)?.at.x ?? 0, column.at(-1)?.at.z ?? 0];

export function createTallCarBody(shape: TallCarShape, mesh: TallCarMesh, detail: VehicleDetail): TallCarBody {
  const high = detail === 'high';
  const rolls = high ? 4 : 2;
  const across = steps(-1, 1, high ? 8 : 4);
  const { onHull, onTail, onTop, onHood, onScreen, hullAtZ, cowlZM, headerZM } = shape;

  const tailEndM = shape.tailAtZ(shape.rear.faceZM(1) - mesh.tailDepthM, 1);
  const seamZM = (yM: number): number => onTail(tailEndM, yM, 0)[2];
  /** 側面最後 80 公分的站跟著車尾的斜度等比例靠攏（先後順序不會亂），最後一站剛好接上車尾那一片。 */
  const endZM = mesh.sideZs.at(-1) ?? 0;
  const kneeZM = mesh.sideZs.find((zM) => zM > endZM - 0.8) ?? 0;
  const leaning = (zM: number, yM: number): number => zM + (Math.max(zM - kneeZM, 0) / (endZM - kneeZM)) * (seamZM(yM) - endZM);
  const sideColumn = (zM: number): Corner[] =>
    createColumn(onHull, shape, (yM) => hullAtZ(leaning(zM, yM), yM), mesh.levelsYM(zM, hullAtZ(zM, 0.5)), mesh.rollM(zM), rolls);
  const pillarAt = (edgeZM: (xM: number) => number): number => {
    let zM = edgeZM(0.6);
    for (let pass = 0; pass < 8; pass += 1) {
      zM += edgeZM(edgeOf(sideColumn(zM))[0]) - edgeOf(sideColumn(zM))[1];
    }
    return zM;
  };
  const pillarZM = [pillarAt(cowlZM), pillarAt(headerZM)] as const;
  const noseUs = shape.noseStations(...mesh.nose).slice(0, -1);
  const noseColumns = noseUs.map((u) => createColumn(onHull, shape, () => u, mesh.levelsYM(onHull(u, 0.5, 0)[2], u), mesh.rollM(onHull(u, 0.8, 0)[2]), rolls));
  const sideZs = [shape.shoulderZM, ...mesh.sideZs.filter((zM) => pillarZM.every((pillarM) => Math.abs(zM - pillarM) > 0.05)), ...pillarZM].sort((a, b) => a - b);
  const sideColumns = sideZs.map(sideColumn);
  const half = [...noseColumns, ...sideColumns];

  const tailUs = [...shape.tailStations(...mesh.tail).filter((u) => u < tailEndM - 0.01), tailEndM];
  const tailHalf = tailUs.map((u) => createColumn(onTail, shape, () => u, mesh.tailLevelsYM(u), mesh.tailRollM + (mesh.rollM(endZM) - mesh.tailRollM) * smoothstep(u / tailEndM), rolls));

  const mirroredColumn = (column: readonly Corner[]): Corner[] =>
    column.map(({ at, normal, u, v }) => ({ at: at.clone().setX(-at.x), normal: normal.clone().setX(-normal.x), u: -u, v }));
  const both = (columns: readonly (readonly Corner[])[]): Sheet => weave([...columns.slice(1).reverse().map(mirroredColumn), ...columns]);

  // 頂面：左右兩條邊之間一排一排拉過去，邊緣的點與側面共用。
  const spread = (place: Place, halfM: number, vAt: (xM: number) => number): Corner[] => across.map((share) => cornerOn(place, share * halfM, vAt(share * halfM)));
  const between = (fromZM: number, toZM: number): (readonly [number, number])[] =>
    sideColumns.filter((_, index) => (sideZs[index] ?? 0) >= fromZM && (sideZs[index] ?? 0) <= toZM).map(edgeOf);
  const hoodRows = [...noseColumns.map(edgeOf), ...between(-Infinity, pillarZM[0])].map(([xM, zM]) => spread(onHood, xM, () => zM));
  const screenRows = between(...pillarZM).map(([xM, zM]) => spread(onScreen, xM, () => (shape.screenM * (zM - cowlZM(xM))) / (headerZM(xM) - cowlZM(xM))));
  const roofRows = between(pillarZM[1], Infinity).map(([xM, zM]) => {
    const bow = 1 - smoothstep((zM - pillarZM[1]) / 0.7);
    return spread(onTop, xM, (x) => zM + bow * (headerZM(x) - headerZM(xM)));
  });
  // 車尾的上緣是弧的：最後幾排慢慢彎過去。
  const tailEdge = tailHalf.map(edgeOf);
  const tailEdgeZM = (xM: number): number => {
    const next = Math.max(tailEdge.findIndex(([edgeX]) => edgeX >= Math.abs(xM) - 1e-6), 1);
    const [[fromX, fromZ], [toX, toZ]] = [tailEdge[next - 1] ?? [0, 0], tailEdge[next] ?? [1, 0]];
    return fromZ + ((toZ - fromZ) * (Math.abs(xM) - fromX)) / (toX - fromX);
  };
  const lastXM = tailEdge.at(-1)?.[0] ?? 0;
  const lastZM = tailEdge.at(-1)?.[1] ?? 0;
  const closingRows = steps(0, 0.7, high ? 2 : 1).slice(1).map((share) => spread(onTop, lastXM, (x) => lastZM + share * (tailEdgeZM(x) - lastZM)));
  // 車尾那一片的點比車頂密：兩排配成一樣長再縫起來，車角上才不會有一條看得穿的弓形縫。
  const tailTop = [...tailHalf.slice(1).reverse().map(mirroredColumn), ...tailHalf].flatMap((column) => column.slice(-1));
  const seams = [closingRows.at(-1) ?? [], tailTop];
  const seamXs = seams.flat().map(({ at }) => at.x).sort((a, b) => a - b);
  const stitches = weave(seams.map((row) => seamXs.flatMap((xM) => row.filter(({ at }) => at.x <= xM + 1e-6).slice(-1))));

  const body: TallCarBody = {
    shape,
    mesh,
    detail,
    hull: new Skin(onHull, both(half), detail),
    tail: new Skin(onTail, both(tailHalf), detail),
    hood: new Skin(onHood, weave(hoodRows), detail),
    screen: new Skin(onScreen, weave(screenRows), detail),
    roof: new Skin(onTop, [...weave([...roofRows, ...closingRows]), ...stitches], detail),
    tailEndM,
    pillarZM,
  };
  mesh.arches.forEach((arch) => {
    fitArch(body, arch);
  });
  return body;
}

/** 輪拱邊緣由前腳走到後腳：與輪軸的距離是 radiusM 的那一圈，(z, 高度)。腳比輪軸低就直直往下，比輪軸高就在弧上停住。 */
function archPath({ axleZM, axleYM, footYM }: TallCarArch, radiusM: number, count: number): Outline {
  const [frontRad, rearRad] = footYM.map((yM) => Math.asin(Math.max((yM - axleYM) / radiusM, 0))) as [number, number];
  return [
    [axleZM - radiusM * Math.cos(frontRad), footYM[0]],
    ...steps(frontRad, Math.PI - rearRad, count).map((angleRad) => [axleZM - radiusM * Math.cos(angleRad), axleYM + radiusM * Math.sin(angleRad)] as const),
    [axleZM + radiusM * Math.cos(rearRad), footYM[1]],
  ];
}

/** 把一個點移到折面上（從側面看過去的位置不動）：翻邊的外緣要坐在切下來的那塊鈑金上，不是坐在算出來的曲面上，接口才沒有縫。 */
function seated(corner: Corner, sheet: Sheet): Corner {
  const { y, z } = corner.at;
  let best = -1e-3;
  let found = corner;
  for (let first = 0; first < sheet.length; first += 3) {
    const [a = corner, b = corner, c = corner] = sheet.slice(first, first + 3);
    const area = (b.at.z - a.at.z) * (c.at.y - a.at.y) - (c.at.z - a.at.z) * (b.at.y - a.at.y);
    const shareB = ((z - a.at.z) * (c.at.y - a.at.y) - (c.at.z - a.at.z) * (y - a.at.y)) / area;
    const shareC = ((b.at.z - a.at.z) * (y - a.at.y) - (z - a.at.z) * (b.at.y - a.at.y)) / area;
    const least = Math.min(shareB, shareC, 1 - shareB - shareC);
    if (least > best) {
      const mix = (of: 'at' | 'normal'): Vector3 => a[of].clone().multiplyScalar(1 - shareB - shareC).addScaledVector(b[of], shareB).addScaledVector(c[of], shareC);
      best = least;
      found = { ...corner, at: mix('at'), normal: mix('normal').normalize() };
    }
  }
  return found;
}

/** 切出輪拱（車頭車尾的車角也切得到），補上翻邊：外緣接著鈑金，往內跟著輪拱鼓起來，最裡面折進輪拱。 */
function fitArch({ shape, hull, tail, detail }: TallCarBody, arch: TallCarArch): void {
  const count = detail === 'high' ? 14 : 7;
  const { onHull, hullAtZ, tailAtZ } = shape;
  const reaches = detail === 'high' ? [FLANGE_M, 0.014, 0] : [FLANGE_M, 0];
  const rings = reaches.map((outsideM) => archPath(arch, arch.radiusM + outsideM, count).map(([zM, yM]) => cornerOn(onHull, hullAtZ(zM, yM), yM)));
  const edge = rings.at(-1) ?? [];
  const inward = edge.map((corner): Corner => {
    const normal = new Vector3(0, arch.axleYM - corner.at.y, arch.axleZM - corner.at.z).normalize();
    return { ...corner, at: corner.at.clone().addScaledVector(corner.normal, -0.024), normal };
  });
  // 洞與翻邊的外緣是同一圈點，只是兩腳一路切到底。
  const hole = archPath(arch, arch.radiusM + FLANGE_M, count).map(([zM, yM], index, path) => [zM, index === 0 || index === path.length - 1 ? -0.5 : yM] as const);
  const taken = [...hull.carve(hole, 1, hullAtZ), ...tail.carve(hole, 1, tailAtZ)];
  hull.carve(hole, -1, hullAtZ);
  tail.carve(hole, -1, tailAtZ);
  const seat = (rings[0] ?? []).map((corner) => seated(corner, taken));
  const flange = [
    ...weave([lifted(archPath(arch, arch.radiusM + FLANGE_M + 0.015, count).map(([zM, yM]) => cornerOn(onHull, hullAtZ(zM, yM), yM)), -0.005), seat, ...rings.slice(1)]),
    ...weave([edge.map((corner, index) => ({ ...corner, normal: inward[index]?.normal ?? corner.normal })), inward]),
  ];
  hull.weld('paint', flange).weld('paint', mirroredSheet(flange).map((corner) => ({ ...corner, u: -corner.u })));
}

/** 輪拱的內襯與車底，加上從旁邊低低看過去會看到的幾樣東西：大樑、油箱、後軸、消音器。 */
export function createUnderbody({ shape, mesh, detail }: TallCarBody, floorYM: number): BufferGeometry {
  const { onHull, onTail, hullAtZ } = shape;
  const insideM = 0.42;
  /** 底板比鈑金的下緣低：靠外側的邊往內收這麼多，從旁邊看才不會有一角黑的掛在保險桿下面。 */
  const shyM = 0.1;
  const arcs = detail === 'high' ? 8 : 5;
  const builder = new FacetBuilder();
  for (const arch of mesh.arches) {
    // 內襯的弦比翻邊粗：半徑放大到弦的中點也藏在鈑金後面。
    const path = archPath(arch, arch.radiusM / Math.cos(Math.PI / (2 * arcs)) + 0.006, arcs);
    for (const side of [-1, 1]) {
      const outer = path.map(([zM, yM]): Point3 => {
        const [x, y, z] = onHull(hullAtZ(zM, yM), yM, -0.016);
        return [side * x, y, z];
      });
      // 內側的牆往下接到底板。
      const inner = path.map(([zM, yM], index): Point3 => [side * insideM, index === 0 || index === path.length - 1 ? floorYM : yM, zM]);
      builder.grid([outer, inner], (center) => [0, arch.axleYM - center.y, arch.axleZM - center.z]).fan(inner, [side * insideM, arch.axleYM, arch.axleZM], [side, 0, 0]);
      // 內襯的兩腳到底板之間補一小片，光才不會從輪子後面漏到影子上。
      for (const [end, footYM] of arch.footYM.entries()) {
        const zM = arch.axleZM + (end === 0 ? -1 : 1) * (arch.radiusM + 0.01);
        const edgeXM = side * onHull(hullAtZ(zM, footYM), footYM, -0.004)[0];
        builder.grid([[floorYM, edgeXM - side * shyM], [footYM, edgeXM]].map(([yM = 0, xM = 0]): Point3[] => [[side * insideM, yM, zM], [xM, yM, zM]]), [0, 0, arch.axleZM - zM]);
      }
    }
  }
  const [front, rear] = mesh.arches;
  const reachM = front.radiusM + 0.01;
  /** 底板的邊緊貼著鈑金的內面、比鈑金的下緣高一點：斜斜照下來的光才不會從縫裡漏到影子上。 */
  const tuckM = 0.02;
  /** 車頭、車尾順著保險桿的下緣，中間到門檻。 */
  const noseM = hullAtZ(front.axleZM - reachM, front.footYM[0]);
  const tailM = shape.tailAtZ(rear.axleZM + reachM, rear.footYM[1]);
  for (const [place, halfM, footYM, toZM] of [
    [onHull, noseM, front.footYM[0], front.axleZM - reachM],
    [onTail, tailM, rear.footYM[1], rear.axleZM + reachM],
  ] as const) {
    for (const side of [-1, 1]) {
      const rim = steps(0, side * halfM, 5).map((u) => place(u, footYM + tuckM, -0.002));
      const edgeXM = Math.abs(rim.at(-1)?.[0] ?? 1);
      builder.grid([rim, rim.map(([x]): Point3 => [x * (1 - shyM / edgeXM), floorYM, toZM])], [0, -1, 0]);
    }
  }
  const sillYM = front.footYM[1] + tuckM;
  const sill = steps(front.axleZM + reachM, rear.axleZM - reachM, detail === 'high' ? 6 : 3).map((zM) => ({ zM, halfM: onHull(hullAtZ(zM, sillYM), sillYM, -0.004)[0] }));
  builder
    .grid(sill.map(({ zM, halfM }) => [[-halfM, sillYM, zM], [-halfM + shyM, floorYM, zM], [halfM - shyM, floorYM, zM], [halfM, sillYM, zM]] as Point3[]), [0, -1, 0])
    .grid([front.axleZM - reachM, front.axleZM + reachM].map((zM): Point3[] => [[-insideM, floorYM, zM], [insideM, floorYM, zM]]), [0, -1, 0])
    .grid([rear.axleZM - reachM, rear.axleZM + reachM].map((zM): Point3[] => [[-insideM, floorYM, zM], [insideM, floorYM, zM]]), [0, -1, 0]);
  const middleZM = (front.axleZM + rear.axleZM) / 2;
  const floor = normalized(builder.build());
  if (detail === 'low') {
    return floor;
  }
  return merged([
    floor,
    box([0.09, 0.07, rear.axleZM - front.axleZM - 2 * reachM], [0.4, floorYM - 0.02, middleZM]),
    box([0.09, 0.07, rear.axleZM - front.axleZM - 2 * reachM], [-0.4, floorYM - 0.02, middleZM]),
    box([0.62, 0.09, 0.62], [0, floorYM - 0.03, middleZM + 0.25]),
    box([1.1, 0.07, 0.07], [0, rear.axleYM - 0.04, rear.axleZM]),
    box([1.1, 0.07, 0.07], [0, front.axleYM - 0.06, front.axleZM]),
  ]);
}

/** 退化的三角形算不出法線：用三角形自己的面法線（再不行就朝上），所有頂點的法線才都是單位長。 */
function withUnitNormals(geometry: BufferGeometry): BufferGeometry {
  const [positions, normals, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getIndex()];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let first = 0; index !== null && first < index.count; first += 3) {
    const triangle = [index.getX(first), index.getX(first + 1), index.getX(first + 2)] as const;
    for (const vertex of triangle) {
      if (!(Math.abs(a.fromBufferAttribute(normals, vertex).length() - 1) < 1e-4)) {
        const lengthM = a.length();
        if (!(lengthM > 1e-3)) {
          a.fromBufferAttribute(positions, triangle[0]);
          b.fromBufferAttribute(positions, triangle[1]).sub(a);
          c.fromBufferAttribute(positions, triangle[2]).sub(a);
          a.copy(b.cross(c).lengthSq() > 0 ? b : c.set(0, 1, 0));
        }
        a.normalize();
        normals.setXYZ(vertex, a.x, a.y, a.z);
      }
    }
  }
  return geometry;
}

/** 加工完的車身、配件、車牌依材質分區併起來。frontPlateXM：前車牌不在正中的車，偏右多少。 */
export function assembleTallCar({ hull, tail, hood, screen, roof }: TallCarBody, extras: Pieces, wheel: CarModelWheel, { front, rear }: PlateMounts, frontPlateXM = 0): CarModelParts {
  const plates = (text: string): ReturnType<typeof createPlate>[] => {
    const own = createPlate(text, front.yM, front.zM, -1);
    own.plate.translate(frontPlateXM, 0, 0);
    own.text.translate(frontPlateXM, 0, 0);
    return [own, createPlate(text, rear.yM, rear.zM, 1)];
  };
  const byPart = new Map<CarModelPart, BufferGeometry[]>([['plate', plates('').map(({ plate }) => plate)]]);
  for (const [part, geometry] of [...[hull, tail, hood, screen, roof].flatMap((skin) => skin.finish()), ...extras]) {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  return {
    body: new Map([...byPart].map(([part, geometries]) => [part, withUnitNormals(merged(geometries))])),
    wheel,
    plateText: (text) => merged(plates(text).map((plate) => plate.text)),
  };
}
