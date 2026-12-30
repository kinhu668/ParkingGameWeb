// 衝浪客老休旅車的隨身東西：開著的尾窗裡面的後車廂（條紋毯子、帆布袋）、披在尾門上的潛水衣、晾在行李架上的浴巾、
// 車窗貼紙，以及長板尾巴底下的冰桶與草蓆、裝濕衣服的水桶、一雙拖鞋——碰撞盒的這一段是空的地面，
// 兩個後角都站著東西，才看得出來這裡不能壓過去。
import { Color, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createBeamGeometry, merged, steps } from './carFittings';
import { bothSides } from './carModelKit';
import { spline } from './carShell';
import { B_PILLAR_Z, C_PILLAR_Z, onCabin, onTailScreen } from './carSurferBody';
import { blockOf, dyed, mix, sheet, softened, tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';

/** 一片布上的一點：across、along 都是 0…1，offM 是往正面偏多少。 */
type Cloth = (across: number, along: number, offM: number) => Point3;

/** 條紋布的一面：一條一條顏色分明。outward 是這一面大致的方向。 */
function stripedCloth(cloth: Cloth, offM: number, colors: readonly number[], alongSteps: number, outward: Point3): BufferGeometry {
  return merged(
    colors.map((color, index) => {
      const edges = [index, index + 1].map((edge) => steps(0, 1, alongSteps).map((along) => cloth(edge / colors.length, along, offM)));
      return dyed(sheet(edges, outward), color);
    }),
  );
}

/** 後車廂：底板、側板與側窗的內面、後座的椅背、車頂的內襯，全部朝內；上面放著毯子與帆布袋。 */
const BAY = { halfWidthM: 0.72, floorYM: 0.93, topYM: 1.575, frontZM: 0.96 };
/** 尾窗越高越往前斜，車廂的最後面也跟著斜，內襯才不會穿出尾門。 */
const bayRearZM = (yM: number): number => onTailScreen(0, yM, -0.03)[2];

function createCargoBay(detail: VehicleDetail): BufferGeometry {
  const { halfWidthM, floorYM, topYM, frontZM } = BAY;
  const level = (yM: number, facing: number): BufferGeometry =>
    sheet([frontZM, bayRearZM(yM)].map((zM) => [-halfWidthM, halfWidthM].map((xM): Point3 => [xM, yM, zM])), [0, facing, 0]);
  /** 右側板的內面，朝車裡；toZM 是下緣與上緣各到哪裡。 */
  const wall = (insetM: number, heightsM: Uv, fromZM: number, toZM: Uv): BufferGeometry =>
    sheet(
      heightsM.map((yM, index) => [fromZM, toZM[index] ?? fromZM].map((zM): Point3 => [halfWidthM - insetM, yM, zM])),
      [-1, 0, 0],
    );
  const cushion = (xM: number): BufferGeometry => blockOf(detail, [0.68, 0.5, 0.13], [xM, floorYM + 0.22, frontZM + 0.08], 0.04);
  const folds = (across: number, along: number): number => 0.014 * Math.sin(11 * across + 3 * along) * Math.sin(Math.PI * along);
  const blanket = stripedCloth(
    (across, along, offM) => {
      const yM = floorYM + 0.1 + folds(across, along);
      return [mix(-0.66, -0.1, across), yM + offM, mix(1.24, 1.8, along) + 0.02 * Math.sin(8 * across)];
    },
    0,
    detail === 'high' ? [0xa8322a, 0xd9a441, 0x2f7d78, 0xe0d5bd, 0x27405f, 0xc4572f, 0xe0d5bd, 0x7c2d3b] : [0xa8322a, 0xe0d5bd, 0x27405f],
    detail === 'high' ? 4 : 2,
    [0, 1, 0],
  );
  return merged([
    dyed(level(floorYM, 1), 0x4b4036),
    dyed(level(topYM, -1), 0x9b8c74),
    dyed(bothSides(wall(0, [floorYM, topYM], frontZM, [bayRearZM(floorYM), bayRearZM(topYM)])), 0x6a5a48),
    dyed(bothSides(wall(0.008, [1.14, 1.54], C_PILLAR_Z + 0.12, [1.66, 1.66])), 0x8d9ba0),
    dyed(sheet([floorYM, topYM].map((yM) => [-halfWidthM, halfWidthM].map((xM): Point3 => [xM, yM, frontZM])), [0, 0, 1]), 0x26241f),
    dyed(bothSides(cushion(0.35)), 0x6b4a34),
    blanket,
    ...createDuffel(detail),
  ]);
}

/** 後車廂裡的帆布袋：橫躺的圓筒，兩條提帶。 */
function createDuffel(detail: VehicleDetail): BufferGeometry[] {
  const [yM, zM, radiusM] = [BAY.floorYM + 0.13, 1.42, 0.13];
  const sides = detail === 'high' ? 12 : 6;
  const body = tube([[0.1, yM, zM], [0.61, yM, zM]], radiusM, sides);
  const bands = [0.24, 0.47].map((xM) => tube([[xM - 0.018, yM, zM], [xM + 0.018, yM, zM]], radiusM + 0.004, sides, 'open'));
  return [dyed(body, 0x4f5a3d), dyed(merged(bands), 0x2a2622)];
}

/** 潛水衣：對折披在尾門上，兩條褲管垂在外面，褲腳擱在保險桿上。 */
function createWetsuit(detail: VehicleDetail): BufferGeometry {
  /** 褲管的中心線：[離起點多遠, z, 高度, 半寬, 厚度]，從車裡越過尾門垂到保險桿。 */
  const path = [
    [0, 1.76, 1.1, 0.082, 0.02],
    [0.1, 1.85, 1.165, 0.08, 0.02],
    [0.18, 1.945, 1.135, 0.078, 0.02],
    [0.3, 1.965, 1.02, 0.074, 0.021],
    [0.42, 1.966, 0.9, 0.066, 0.022],
    [0.52, 1.97, 0.8, 0.063, 0.02],
    [0.62, 1.985, 0.68, 0.05, 0.016],
  ] as const;
  const stations = path.filter((_, index) => detail === 'high' || index % 2 === 0);
  const legs = [0.33, 0.505].map((middleXM, leg) => {
    const rings = stations.map(([atM, zM, yM, halfM, thickM]): Point3[] => {
      const swayM = 0.014 * Math.sin(7 * atM + 2 * leg);
      return steps(0, 2 * Math.PI, detail === 'high' ? 8 : 5).slice(1).map((angleRad): Point3 => {
        const bulge = Math.sin(angleRad) * thickM;
        // 越過尾門的那一段，厚度往上；垂下來以後往車外。
        const upright = Math.min(atM / 0.18, 1);
        return [middleXM + swayM + halfM * Math.cos(angleRad), yM + bulge * (1 - upright), zM + bulge * upright];
      });
    });
    const hem = rings.at(-1) ?? [];
    return softened(new FacetBuilder().loop(rings).fan(hem, [middleXM + 0.01, 0.678, 1.985], [0, -1, 0]).build(), 60);
  });
  const neoprene = new Color(0x131417);
  const panel = new Color(0x23656f);
  // 外側的拼片與膝蓋是另一個顏色。
  return dyed(merged(legs), ({ x, y }) => (Math.abs(x - 0.4175) > 0.135 && y < 1.16 ? panel : neoprene));
}

/** 浴巾：搭在左後方的行李架上，垂在後座旁邊的車窗外面。 */
function createTowel(detail: VehicleDetail): BufferGeometry {
  const drop = spline([[0, 1.735], [0.1, 1.79], [0.22, 1.755], [0.45, 1.58], [1, 1.24]]);
  const out = spline([[0, 0.61], [0.1, 0.7], [0.22, 0.755], [0.45, 0.826], [1, 0.842]]);
  const cloth: Cloth = (across, along, offM) => {
    const ripple = 0.02 * Math.sin(12 * across + 0.8) * Math.max(along - 0.3, 0);
    return [
      -(out(along) + ripple + offM),
      drop(along) - 0.02 * Math.sin(3 * across) * along,
      mix(1.17, 1.56, across) + 0.02 * Math.sin(4 * along),
    ];
  };
  const colors = Array.from({ length: detail === 'high' ? 7 : 3 }, (_, index) => (index % 2 === 0 ? 0x2d6688 : 0xd8d0bd));
  const alongSteps = detail === 'high' ? 7 : 3;
  return merged([
    stripedCloth(cloth, 0.003, colors, alongSteps, [-1, 0.3, 0]),
    stripedCloth(cloth, -0.003, colors, alongSteps, [1, -0.3, 0]),
  ]);
}

/** 左邊車窗玻璃上的貼紙：一張圓的（海上的太陽）、一張長方的。 */
function createStickers(): BufferGeometry {
  /** 左側車窗：onCabin 是右側，x 變號；比玻璃（凹進去 12 mm）高一點。 */
  const onGlass = ([zM, yM]: Uv, liftM: number): Point3 => {
    const [x, y, z] = onCabin(zM, yM, -0.012 + liftM);
    return [-x, y, z];
  };
  const disc = (center: Uv, radiusM: number, fromRad: number, toRad: number, liftM: number, color: number): BufferGeometry => {
    const rim = steps(fromRad, toRad, 12).map((angleRad): Point3 =>
      onGlass([center[0] + radiusM * Math.cos(angleRad), center[1] + radiusM * Math.sin(angleRad)], liftM),
    );
    return dyed(new FacetBuilder().fan(rim, onGlass(center, liftM), [-1, 0, 0]).build(), color);
  };
  const card = ([z0, y0]: Uv, [z1, y1]: Uv, liftM: number, color: number): BufferGeometry =>
    dyed(sheet([y0, y1].map((yM) => [z0, z1].map((zM) => onGlass([zM, yM], liftM))), [-1, 0, 0]), color);
  const round: Uv = [C_PILLAR_Z + 0.12, 1.215];
  return merged([
    disc(round, 0.052, 0, 2 * Math.PI, 0.003, 0xd9d0b8),
    disc(round, 0.043, 0, Math.PI, 0.005, 0xd9793a),
    disc(round, 0.043, Math.PI, 2 * Math.PI, 0.005, 0x2b5f7c),
    card([B_PILLAR_Z + 0.68, 1.16], [B_PILLAR_Z + 0.84, 1.235], 0.003, 0xc9b23c),
    card([B_PILLAR_Z + 0.695, 1.175], [B_PILLAR_Z + 0.825, 1.2], 0.005, 0x2a3640),
  ]);
}

/** 長板尾巴底下、地上的東西：冰桶在右後角，長的一面順著車側；水桶在左後角，中間留給人換衣服。 */
function createGroundGear(detail: VehicleDetail): BufferGeometry {
  const cooler = merged([...createCooler(detail), ...createMat(detail)]).rotateY(Math.PI / 2 + 0.08).translate(0.785, 0, 2.55);
  return merged([cooler, ...createTub(detail), ...createSandals(detail)]);
}

/** 冰桶，以自己的中心為原點；搭扣朝 +Z。 */
function createCooler(detail: VehicleDetail): BufferGeometry[] {
  const pale = 0xcfc7b4;
  return [
    dyed(blockOf(detail, [0.6, 0.29, 0.34], [0, 0.155, 0], 0.03), 0x2c5d86),
    dyed(blockOf(detail, [0.62, 0.075, 0.36], [0, 0.335, 0], 0.025), pale),
    dyed(merged([-1, 1].map((side) => box([0.03, 0.035, 0.2], [side * 0.31, 0.24, 0]))), pale),
    dyed(box([0.06, 0.06, 0.012], [0, 0.29, 0.178]), pale),
  ];
}

/** 橡膠水桶，裡面塞著一件捲起來的濕潛水衣。 */
function createTub(detail: VehicleDetail): BufferGeometry[] {
  const [x, z] = [-0.765, 2.655];
  const high = detail === 'high';
  /** [半徑, 高度] 的輪廓繞一圈，outward 是這一片朝桶外（1）或桶裡（−1）。 */
  const barrel = (profile: readonly Uv[], outward: number): BufferGeometry =>
    sheet(
      profile.map(([radiusM, yM]) => steps(0, 2 * Math.PI, high ? 16 : 8).map((angleRad): Point3 => [x + radiusM * Math.cos(angleRad), yM, z + radiusM * Math.sin(angleRad)])),
      (at) => [outward * (at.x - x), 0.01, outward * (at.z - z)],
    );
  // 兩捲疊在一起，頭尾都埋在桶裡。
  const coil = (radiusM: number, topYM: number, turnRad: number): Point3[] =>
    steps(0, 1, high ? 9 : 5).map((t): Point3 => {
      const angleRad = turnRad + 5.4 * t;
      return [x + radiusM * Math.cos(angleRad), topYM - 0.11 * (2 * t - 1) ** 4, z + 0.85 * radiusM * Math.sin(angleRad)];
    });
  return [
    dyed(barrel([[0.165, 0.005], [0.215, 0.26], [0.226, 0.262], [0.226, 0.285], [0.208, 0.285]], 1), 0x2b2e33),
    dyed(barrel([[0.208, 0.285], [0.19, 0.17]], -1), 0x1b1d20),
    dyed(tube(coil(0.13, 0.245, 0.6), 0.058, high ? 6 : 4), 0x131519),
    dyed(tube(coil(0.055, 0.285, 3.4), 0.05, high ? 6 : 4), 0x1d4d55),
  ];
}

/** 一雙脫在地上的拖鞋。 */
function createSandals(detail: VehicleDetail): BufferGeometry[] {
  return [[-0.3, 2.68, 0.25], [-0.17, 2.72, -0.1]].map(([x = 0, z = 0, turnRad = 0]) => {
    const at = (acrossM: number, alongM: number, yM: number): Point3 => [
      x + acrossM * Math.cos(turnRad) + alongM * Math.sin(turnRad),
      yM,
      z + alongM * Math.cos(turnRad) - acrossM * Math.sin(turnRad),
    ];
    // 腳掌的地方寬、腳跟窄，前後都是鈍的。
    const outline = steps(0, 2 * Math.PI, detail === 'high' ? 12 : 6).slice(1).map((angleRad): Uv => {
      const [sine, cosine] = [Math.sin(angleRad), Math.cos(angleRad)];
      return [(0.045 - 0.008 * cosine) * Math.sign(sine) * Math.abs(sine) ** 0.7, 0.13 * cosine];
    });
    const ring = (yM: number): Point3[] => outline.map(([across, along]) => at(across, along, yM));
    const sole = new FacetBuilder().loop([ring(0.004), ring(0.026)]).fan(ring(0.026), at(0, 0, 0.026), [0, 1, 0]).build();
    const thong = (detail === 'high' ? [-1, 1] : []).map((side) =>
      createBeamGeometry(at(0, -0.075, 0.03), at(side * 0.042, 0.015, 0.05), 0.014),
    );
    return merged([dyed(sole, 0x2f4358), ...thong.map((strap) => dyed(strap, 0xb9a47c))]);
  });
}

/** 捲起來的草蓆，兩條帶子綁著，順手擱在冰桶的蓋子上。 */
function createMat(detail: VehicleDetail): BufferGeometry[] {
  const [yM, zM, radiusM] = [0.434, -0.03, 0.058];
  const sides = detail === 'high' ? 10 : 6;
  return [
    dyed(tube([[-0.31, yM, zM], [0.31, yM, zM]], radiusM, sides), 0xb59a62),
    dyed(merged([-0.17, 0.17].map((xM) => tube([[xM - 0.012, yM, zM], [xM + 0.012, yM, zM]], radiusM + 0.004, sides, 'open'))), 0x6a2f27),
  ];
}

export function createSurferGear(detail: VehicleDetail): BufferGeometry {
  return merged([createCargoBay(detail), createWetsuit(detail), createTowel(detail), createStickers(), createGroundGear(detail)]);
}
