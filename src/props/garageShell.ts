// 室內車庫的外殼（純視覺，沒有碰撞）：環氧地坪與地上的燈光，以及天花板和吊在上面的東西（樑、日光燈）。
// 四周的牆、場內的牆、柱子、限高桿是關卡的障礙物與邊界（obstacleMeshes.ts），不在這裡。
// 樑與樑之間還有消防灑水的紅色幹管（灑水頭、吊架）與串起燈具的電管；車子出發的那條車道上方吊著兩面有字的指示牌。
// 天花板那一組（roof）在鏡頭高過天花板時整組藏起來，看到的是剖面；它不投影（主光代替的就是天花板上的燈），
// 也不登記成鏡頭的擋塊或會淡掉的擺設。地上的光暈留在 root：剖面裡地坪仍然看得出是燈管照亮的。
// 牆面的漆（腰線以下的色帶、黃線、踢腳、橡膠防撞條）與牆頂的深色剖面蓋板也在 root：剖面裡牆頂是一圈深色，
// 可以開車的地坪才跳得出來。轉角的凸面鏡也貼在牆上（root）。車庫的牆不會淡掉（obstacleMeshes.ts），這些才不會留在半空中；
// 柱子會淡，所以柱頂的剖面做在柱子自己的模型裡（garageColumn.ts）。
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { forward, headingToRotationY } from '../core/heading';
import { createRng, type Rng } from '../core/rng';
import { degToRad, ftToM, mToFt } from '../core/units';
import { obbFromFt, obbsOverlap, type BoundsFt, type ObbFt } from '../level/collision';
import { signText } from '../level/environmentSigns';
import type { ObstacleType } from '../level/obstacleTypes';
import type { PiecewiseSurface, Terrain } from '../level/terrain';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import { drape } from '../render/drape';
import { DRAW_ORDER } from '../render/drawOrder';
import type { PropsQualitySettings } from '../render/quality';
import { GARAGE_CONFIG } from '../render/renderConfig';
import { GARAGE_CUT } from './garageColumn';
import { rampSurfaceMarks, rampWalls } from './garageRamp';
import { tinted } from './lotProps';
import { BOUNDS_STYLES, boundsVisualBoxesFt } from './obstacleMeshes';
import { assemble, box, cylinder, roller } from './partShapes';
import { createSignMesh } from './signs';

/** 蓋外殼要用到的關卡資料。LevelDefinition（有 bounds 的）本身就符合這個形狀。 */
export interface GarageShellSource {
  readonly boundsFt: BoundsFt;
  /** 柱子（garage_column）、牆與其他障礙物：樑與燈管照著柱位排。 */
  readonly obstaclesFt: readonly (ObbFt & { readonly type: ObstacleType })[];
  /** 起點：指示牌掛在車子出發的那條車道上方，牌面朝車道的兩頭。 */
  readonly startFt: { readonly xFt: number; readonly zFt: number; readonly headingDeg: number };
  /** 錯層的車庫：地坪、天花板與牆面都照它的高度折起來。 */
  readonly layout?: { readonly terrain?: Terrain };
}

export interface GarageShell {
  /** 整個外殼；roof 是它的子物件。 */
  readonly root: Group;
  /** 天花板與吊在上面的東西（樑、燈管、管線）。 */
  readonly roof: Group;
}

const CONCRETE = 0xa7a59e;
const CONCRETE_BEAM = 0x9b9992;
const FIXTURE_ENAMEL = 0xd9dcd8;
const FIXTURE_SOCKET = 0x3a3d41;

/** 牆頂的剖面蓋板比天花板高這麼一點點（英尺），從底下看被天花板擋住。 */
const CUT_CAP_LIFT_FT = 0.005;
/** 牆面的漆與防撞條（英尺）：每一道是貼著牆面的一圈薄板，out = 凸出牆面多少。 */
const WALL_BANDS = [
  // 腰線以下的色帶、色帶頂的黃線、被輪胎與鞋子蹭髒的踢腳、橡膠防撞條。
  { fromFt: 0, toFt: 3.3, outFt: 0.04, color: 0x56666f },
  { fromFt: 3.3, toFt: 3.62, outFt: 0.045, color: 0xcfae2c },
  { fromFt: 0, toFt: 0.45, outFt: 0.06, color: 0x33383c },
  { fromFt: 1.45, toFt: 2.0, outFt: 0.2, color: 0x1a1b1d },
] as const;

/** 樑（英尺）：柱線上的主樑與橫樑的寬度；沒有柱子的車庫每隔這麼遠一道。 */
const BEAM_FT = { girderWidth: 2, crossWidth: 1.5, gridSpacing: 27 };

/** 日光燈（英尺）：燈座貼在天花板上、兩根燈管在燈座底下，燈管橫跨車道（沿 X）。 */
const TUBE_FT = {
  housingLength: 8.2,
  housingWidth: 0.8,
  housingHeight: 0.3,
  tubeLength: 7.8,
  tubeRadius: 0.07,
  tubeGap: 0.36,
  /** 沿車道方向大約每隔這麼遠一盞（最高的擺設密度；密度低的級別拉遠）。 */
  spacing: 13.5,
  /** 兩道樑之間窄過這個寬度就不裝燈。 */
  minBay: 10,
};

/** 消防灑水的幹管、灑水頭與吊架，以及燈具的電管（英尺）。全部在樑底（6.8 ft）以上。 */
const PIPE_FT = {
  mainRadius: 0.14,
  mainY: 7.55,
  /** 幹管離開間中線多遠（開間寬度的比例）：貼著主樑走，避開橫在中線上的燈座，也不在車道正上方。 */
  mainOffset: 0.42,
  /** 灑水頭與吊架的間距（最高的擺設密度）。 */
  headSpacing: 9,
  headDrop: 0.36,
  conduitRadius: 0.045,
};
const SPRINKLER_RED = 0xb8443a;
const GALVANIZED = 0xb4b9bd;
const BRASS = 0xb08d4a;

/**
 * 車道上方吊著的指示牌（英尺）：沿著車道每兩道樑之間一塊，整塊在樑底以上。
 * 兩道樑之間短過 minSpan 的不掛；離限高桿不到 gantryGap 的也不掛（兩塊牌子會疊在一起）。
 */
const SIGN_FT = { width: 3.8, height: 0.95, bottom: 6.9, thickness: 0.08, minSpan: 20, gantryGap: 5 };
/** 指示牌的文字與樣式（沿著車道由座標小的一頭排起）：出口綠底、樓層藍底、提醒黃底；自己會發光一點，暗處也讀得到。 */
const AISLE_SIGNS = [
  { text: 'EXIT', style: 'garageExit' },
  { text: 'LEVEL P1', style: 'garageInfo' },
  { text: 'SLOW', style: 'alley' },
] as const;
const AISLE_SIGN_GLOW = 0.25;

/** 燈管的顏色（冷白）與亮度；走後製鏈的級別要亮過泛光的門檻。 */
const TUBE_COLOR = 0xeaf3ff;
const TUBE_INTENSITY = { hdr: 2.4, direct: 1.6 };
/** 每一盞燈在地上（與天花板上）的光暈：半徑（英尺）與中心的亮度。 */
const POOL_FT = { radiusX: 12, radiusZ: 10, lift: 0.08 };
const POOL_BRIGHTNESS = { hdr: 0.2, direct: 0.06 };
const CEILING_GLOW_FT = { radiusX: 7, radiusZ: 4.5 };
const CEILING_GLOW_BRIGHTNESS = { hdr: 0.09, direct: 0.1 };

/**
 * 地坪上不規則的髒斑（英尺）：庫材質的髒污貼圖每 20 ft 重複一次，從上面看得出規律；
 * 疊上這一層位置、大小、形狀都不一樣的深色薄片，把規律打散。
 */
const STAIN = {
  /** 大約每這麼多平方英尺一片（最高的擺設密度）。 */
  areaPerStain: 110,
  minRadius: 1.2,
  maxRadius: 6,
  /** 最深的一片在中心壓暗多少。 */
  maxAlpha: 0.16,
  color: [0.05, 0.045, 0.04],
  lift: 0.02,
  seed: 0x6a2a,
} as const;

/**
 * 轉角的凸面鏡（英尺）：貼在牆面上，凸出牆面不到 0.5 ft；樑就壓在牆邊上，所以整面在樑底（6.8 ft）以下。
 * fromCorner = 鏡心離轉角多遠。
 */
const MIRROR_FT = { radius: 0.72, centerY: 5.95, fromCorner: 1.5, plate: 0.08, rim: 0.1, bulge: 0.16 };
/** 鏡面上半映著天花板（亮）、下半映著地坪（暗一點）。 */
const MIRROR_COLORS = { rim: 0xd9621e, plate: 0x2a2d30, ceiling: 0xd3dce2, floor: 0x7d8992 };

/** 柱線：有柱子就照柱子的位置（再照柱距往兩端補滿），沒有柱子（或柱子擠在一起量不出柱距）就每隔 gridSpacing 一道。 */
function beamLines(columns: readonly number[], min: number, max: number): number[] {
  const lines = [...new Set(columns.map((value) => Math.round(value * 100) / 100))].sort((a, b) => a - b);
  const first = lines[0];
  if (first === undefined) {
    const count = Math.max(1, Math.round((max - min) / BEAM_FT.gridSpacing));
    return Array.from({ length: count - 1 }, (_, index) => min + ((index + 1) * (max - min)) / count);
  }
  // 柱距 = 相鄰柱線之間最大的那一格（規則的柱網就是柱距；轉角多出來的一根柱子不會把樑排成一片實心的天花板）。
  const widestGap = Math.max(0, ...lines.slice(1).map((line, index) => line - (lines[index] ?? line)));
  const spacing = widestGap >= TUBE_FT.minBay ? widestGap : BEAM_FT.gridSpacing;
  const margin = spacing / 2;
  for (let line = first - spacing; line > min + margin; line -= spacing) {
    lines.unshift(line);
  }
  for (let line = (lines[lines.length - 1] ?? first) + spacing; line < max - margin; line += spacing) {
    lines.push(line);
  }
  return lines;
}

/** 照一塊矩形（牆、柱）的平面形狀立起來的板：四周各往外長 growFt，從 fromFt 到 toFt 高。 */
function slab(footprint: ObbFt, growFt: number, fromFt: number, toFt: number, color: number): BufferGeometry {
  return tinted(
    new BoxGeometry(footprint.widthFt + 2 * growFt, toFt - fromFt, footprint.lengthFt + 2 * growFt)
      .rotateY(headingToRotationY(degToRad(footprint.headingDeg)))
      .translate(footprint.centerXFt, (fromFt + toFt) / 2, footprint.centerZFt),
    color,
  );
}

/** 沿 Z 的圓管：從 fromZ 到 toZ，中心線在 (x, y)。 */
function pipeAlongZ(
  radius: number,
  x: number,
  y: number,
  fromZ: number,
  toZ: number,
  color: number,
  segments: number,
): BufferGeometry {
  return tinted(
    new CylinderGeometry(radius, radius, toZ - fromZ, segments)
      .rotateX(Math.PI / 2)
      .translate(x, y, (fromZ + toZ) / 2),
    color,
  );
}

/** 一片貼著水平面的橢圓光暈（英尺）：中心亮、邊緣淡到 0。facing = 1 朝上（地坪），−1 朝下（天花板）。 */
function glowDisc(x: number, y: number, z: number, radiusX: number, radiusZ: number, facing: 1 | -1): BufferGeometry {
  // 幾圈同心的環：亮度照半徑的平方淡出（不直接進後製鏈的級別是在 sRGB 的畫面上相加，線性淡出會留下一圈看得見的邊）。
  const disc = new RingGeometry(0, 1, 24, 5);
  const position = disc.getAttribute('position');
  const fade = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const brightness = Math.max(0, 1 - Math.hypot(position.getX(index), position.getY(index))) ** 2;
    fade.set([brightness, brightness, brightness], index * 3);
  }
  disc.setAttribute('color', new BufferAttribute(fade, 3));
  return disc.rotateX((-facing * Math.PI) / 2).scale(radiusX, 1, radiusZ).translate(x, y, z);
}

/** 一片髒斑（英尺）：邊緣凹凸、往外淡掉的深色薄片，貼在地坪上把底下的顏色壓暗。 */
function stainBlob(rng: Rng, x: number, z: number): BufferGeometry {
  const blob = new RingGeometry(0, 1, 16, 3);
  const position = blob.getAttribute('position');
  const [phase2, phase3, phase5] = [rng(), rng(), rng()].map((value) => value * 2 * Math.PI) as [number, number, number];
  const alpha = STAIN.maxAlpha * (0.35 + 0.65 * rng());
  const shade = new Float32Array(position.count * 4);
  for (let index = 0; index < position.count; index += 1) {
    const px = position.getX(index);
    const py = position.getY(index);
    const angle = Math.atan2(py, px);
    const wobble =
      1 + 0.26 * Math.sin(2 * angle + phase2) + 0.17 * Math.sin(3 * angle + phase3) + 0.1 * Math.sin(5 * angle + phase5);
    position.setXY(index, px * wobble, py * wobble);
    shade.set([...STAIN.color, alpha * Math.max(0, 1 - Math.hypot(px, py)) ** 1.5], index * 4);
  }
  blob.setAttribute('color', new BufferAttribute(shade, 4));
  const radius = STAIN.minRadius + (STAIN.maxRadius - STAIN.minRadius) * rng() ** 2;
  return blob
    .rotateX(-Math.PI / 2)
    .scale(radius * (1 + 1.2 * rng()), 1, radius)
    .rotateY(rng() * Math.PI)
    .translate(x, STAIN.lift, z);
}

/** 一面凸面鏡（英尺）：鏡心在牆面上的 (x, MIRROR_FT.centerY, z)，朝 (normalX, normalZ) 凸出去。 */
function convexMirror(x: number, z: number, normalX: number, normalZ: number, segments: number): BufferGeometry[] {
  const { radius, centerY, plate, rim, bulge } = MIRROR_FT;
  const glassRadius = radius - 0.07;
  const sphereRadius = (glassRadius ** 2 + bulge ** 2) / (2 * bulge);
  const capAngle = Math.asin(glassRadius / sphereRadius);
  const glass = new SphereGeometry(sphereRadius, segments, 6, 0, 2 * Math.PI, 0, capAngle)
    .translate(0, -sphereRadius * Math.cos(capAngle), 0)
    .rotateX(Math.PI / 2)
    .translate(0, 0, plate + rim);
  const position = glass.getAttribute('position');
  const tones = new Float32Array(position.count * 3);
  const ceiling = new Color(MIRROR_COLORS.ceiling);
  const tone = new Color();
  for (let index = 0; index < position.count; index += 1) {
    tone.set(MIRROR_COLORS.floor).lerp(ceiling, MathUtils.smoothstep(position.getY(index) / glassRadius, -0.25, 0.25));
    tones.set([tone.r, tone.g, tone.b], index * 3);
  }
  glass.setAttribute('color', new BufferAttribute(tones, 3));
  return [
    tinted(new BoxGeometry(0.5, 0.5, plate).translate(0, 0, plate / 2), MIRROR_COLORS.plate),
    tinted(
      new CylinderGeometry(radius, radius, rim, segments).rotateX(Math.PI / 2).translate(0, 0, plate + rim / 2),
      MIRROR_COLORS.rim,
    ),
    glass,
  ].map((part) => part.rotateY(Math.atan2(normalX, normalZ)).translate(x, centerY, z));
}

/**
 * 轉角的凸面鏡：場內的牆每個露在場內的轉角，兩側的牆面各一面；四周的牆在場地的四個角各一面。
 * 鏡子前面落在場外、別的牆或柱子裡的不裝。
 */
function cornerMirrors(source: GarageShellSource, segments: number): BufferGeometry[] {
  const { minXFt, maxXFt, minZFt, maxZFt } = source.boundsFt;
  const { radius, fromCorner } = MIRROR_FT;
  const solids = source.obstaclesFt.filter(
    (obstacle) => obstacle.type === 'wall' || obstacle.type === 'garage_column',
  );
  const parts: BufferGeometry[] = [];
  /** host 自己的座標換成場地的座標；host 是四周的牆（undefined）時兩者相同。 */
  const place = (host: ObbFt | undefined, x: number, z: number) => {
    const rotation = host === undefined ? 0 : headingToRotationY(degToRad(host.headingDeg));
    return {
      rotation,
      centerXFt: (host?.centerXFt ?? 0) + x * Math.cos(rotation) + z * Math.sin(rotation),
      centerZFt: (host?.centerZFt ?? 0) - x * Math.sin(rotation) + z * Math.cos(rotation),
    };
  };
  /** 這一點周圍 sizeFt 見方在場內，而且不碰 host 以外的牆與柱子。 */
  const clear = (host: ObbFt | undefined, x: number, z: number, sizeFt: number): boolean => {
    const { centerXFt, centerZFt } = place(host, x, z);
    const footprint = obbFromFt({ centerXFt, centerZFt, widthFt: sizeFt, lengthFt: sizeFt, headingDeg: 0 });
    return (
      centerXFt > minXFt + 0.1 &&
      centerXFt < maxXFt - 0.1 &&
      centerZFt > minZFt + 0.1 &&
      centerZFt < maxZFt - 0.1 &&
      !solids.some((solid) => solid !== host && obbsOverlap(footprint, obbFromFt(solid)))
    );
  };
  const mount = (host: ObbFt | undefined, x: number, z: number, normalX: number, normalZ: number): void => {
    if (!clear(host, x + normalX * radius, z + normalZ * radius, 2 * radius)) {
      return;
    }
    const { rotation } = place(host, x, z);
    parts.push(
      ...convexMirror(x, z, normalX, normalZ, segments).map((part) =>
        part.rotateY(rotation).translate(host?.centerXFt ?? 0, 0, host?.centerZFt ?? 0),
      ),
    );
  };
  const reachFt = fromCorner + radius;
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      mount(undefined, sideX > 0 ? maxXFt : minXFt, (sideZ > 0 ? maxZFt : minZFt) - sideZ * fromCorner, -sideX, 0);
      for (const wall of solids.filter((solid) => solid.type === 'wall')) {
        const halfWidth = wall.widthFt / 2;
        const halfLength = wall.lengthFt / 2;
        if (!clear(wall, sideX * (halfWidth + 1), sideZ * (halfLength + 1), 0.5)) {
          continue;
        }
        if (wall.lengthFt >= 2 * reachFt) {
          mount(wall, sideX * halfWidth, sideZ * (halfLength - fromCorner), sideX, 0);
        }
        if (wall.widthFt >= 2 * reachFt) {
          mount(wall, sideX * (halfWidth - fromCorner), sideZ * halfLength, 0, sideZ);
        }
      }
    }
  }
  return parts;
}

/** 加色的光暈材質。不做色調映射：否則「沒有光」的邊緣也會被抬成一圈看得見的冷色。 */
function glowMaterial(brightness: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color: new Color(TUBE_COLOR).multiplyScalar(brightness),
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
}

/**
 * 建立車庫的外殼（世界座標）。
 * @param props 這個畫質級別的擺設密度
 * @param hdr 這個級別是不是走高動態範圍的後製鏈（決定燈管的亮度）
 */
export function createGarageShell(
  source: GarageShellSource,
  props: PropsQualitySettings,
  hdr: boolean,
): GarageShell {
  const { minXFt, maxXFt, minZFt, maxZFt } = source.boundsFt;
  // 地坪與天花板都蓋到牆的外緣。
  const wallFt = BOUNDS_STYLES.parking_garage.depthFt;
  const widthFt = maxXFt - minXFt + 2 * wallFt;
  const lengthFt = maxZFt - minZFt + 2 * wallFt;
  const centerXFt = (minXFt + maxXFt) / 2;
  const centerZFt = (minZFt + maxZFt) / 2;
  const { ceilingFt, beamClearFt } = GARAGE_CONFIG;

  const root = new Group();
  root.name = 'garageShell';
  const roof = new Group();
  roof.name = 'garageRoof';

  // 平面的車庫什麼都不必抬高；錯層的把地上的東西折到地坪上、天花板那一組折到天花板上。
  const split = source.layout?.terrain?.split;
  const lift = (parts: readonly BufferGeometry[], surface: PiecewiseSurface | undefined): readonly BufferGeometry[] =>
    surface === undefined ? parts : parts.map((part) => drape(part, surface, ftToM(1)));

  const addMesh = (parent: Group, name: string, parts: readonly BufferGeometry[], material: Material): Mesh => {
    const mesh = new Mesh(assemble(lift(parts, parent === roof ? split?.overhead : split?.ground)), material);
    mesh.name = name;
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  };

  const slabGeometry = new PlaneGeometry(ftToM(widthFt), ftToM(lengthFt))
    .rotateX(-Math.PI / 2)
    .translate(ftToM(centerXFt), 0, ftToM(centerZFt));
  const floor = new Mesh(
    split === undefined ? slabGeometry : drape(slabGeometry, split.ground),
    // 車庫的地坪比庫材質預設的髒一點（舊輪胎痕加重）；大片的髒斑另外疊一層不規則的（garageFloorStains）。
    createScenerySurface('epoxy', { overlays: { dirt: 0.2, oil: 0.35, tireMarks: 0.75 } }),
  );
  floor.name = 'garageFloor';
  floor.receiveShadow = true;
  floor.renderOrder = DRAW_ORDER.ground;
  root.add(floor);

  const stainRng = createRng(STAIN.seed);
  const stainCount = Math.round(
    (((maxXFt - minXFt) * (maxZFt - minZFt)) / STAIN.areaPerStain) * Math.max(0.5, props.detailFraction),
  );
  const stains = addMesh(
    root,
    'garageFloorStains',
    Array.from({ length: stainCount }, () =>
      stainBlob(
        stainRng,
        minXFt + stainRng() * (maxXFt - minXFt),
        minZFt + stainRng() * (maxZFt - minZFt),
      ),
    ),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  stains.userData[SKIP_AMBIENT_OCCLUSION] = true;
  stains.userData[SKIP_GROUND_REFLECTION] = true;

  // 牆面的漆與防撞條：四周的牆只有朝內的那一面（貼著範圍的邊緣往內長），場內的牆四面都有。
  const solidWalls = source.obstaclesFt.filter((obstacle) => obstacle.type === 'wall');
  const insideFaces = (outFt: number): ObbFt[] => {
    const along = { centerZFt, widthFt: outFt, lengthFt: maxZFt - minZFt, headingDeg: 0 };
    const across = { centerXFt, widthFt: maxXFt - minXFt, lengthFt: outFt, headingDeg: 0 };
    return [
      { ...along, centerXFt: minXFt + outFt / 2 },
      { ...along, centerXFt: maxXFt - outFt / 2 },
      { ...across, centerZFt: minZFt + outFt / 2 },
      { ...across, centerZFt: maxZFt - outFt / 2 },
    ];
  };
  const capFromFt = ceilingFt + CUT_CAP_LIFT_FT;
  const capped = [...boundsVisualBoxesFt(source.boundsFt, wallFt), ...solidWalls];
  const paintedConcrete = createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } });
  const trim = new Mesh(
    assemble([
      ...lift(
        WALL_BANDS.flatMap((band) => [
          ...insideFaces(band.outFt).map((face) => slab(face, 0, band.fromFt, band.toFt, band.color)),
          ...solidWalls.map((wall) => slab(wall, band.outFt, band.fromFt, band.toFt, band.color)),
        ]),
        split?.ground,
      ),
      // 牆頂的剖面蓋板：高度跟著天花板。
      ...lift(
        capped.map((top) => slab(top, 0, capFromFt, capFromFt + GARAGE_CUT.thicknessFt, GARAGE_CUT.color)),
        split?.overhead,
      ),
    ]),
    paintedConcrete,
  );
  trim.name = 'garageWallTrim';
  trim.receiveShadow = true;
  root.add(trim);
  if (split !== undefined) {
    const ramp = { ...split.ramps[0], riseM: split.riseM, up: -1 } as const;
    // 坡道的側牆與擋土牆從下半層的地坪立起來，不跟著折。
    const walls = new Mesh(assemble(rampWalls(ramp, source.boundsFt, wallFt)), paintedConcrete);
    walls.name = 'garageRampWalls';
    walls.receiveShadow = true;
    root.add(walls);
    addMesh(root, 'garageRampMarks', rampSurfaceMarks(ramp), paintedConcrete).receiveShadow = true;
  }

  const mirrors = cornerMirrors(source, props.meshDetail === 'high' ? 24 : 14);
  if (mirrors.length > 0) {
    addMesh(
      root,
      'garageMirrors',
      mirrors,
      createScenerySurface('paintedMetal', {
        color: 0xffffff,
        roughness: 0.22,
        metalness: 0.35,
        parameters: { vertexColors: true },
      }),
    );
  }

  // 天花板（只有朝下的那一面）與樑：柱線上沿 Z 的主樑，柱與柱之間沿 X 的橫樑（一段一段接在主樑的側面，不重疊）。
  const columns = source.obstaclesFt.filter((obstacle) => obstacle.type === 'garage_column');
  const girderXs = beamLines(columns.map((column) => column.centerXFt), minXFt, maxXFt);
  // 錯層的車庫：坡道的頭尾各有一道橫樑，天花板在那裡轉折。
  const foldZs = split === undefined ? [] : [split.ramps[0].minZ, split.ramps[0].maxZ].map(mToFt);
  const crossZs = beamLines([...columns.map((column) => column.centerZFt), ...foldZs], minZFt, maxZFt);
  const beamHeightFt = ceilingFt - beamClearFt;
  const halfGirderFt = BEAM_FT.girderWidth / 2;
  const concreteParts: BufferGeometry[] = [
    tinted(
      new PlaneGeometry(widthFt, lengthFt).rotateX(Math.PI / 2).translate(centerXFt, ceilingFt, centerZFt),
      CONCRETE,
    ),
    ...girderXs.map((x) =>
      box(BEAM_FT.girderWidth, beamHeightFt, maxZFt - minZFt, x, beamClearFt, centerZFt, CONCRETE_BEAM),
    ),
  ];
  // 主樑之間的開間（沿 X）：橫樑的每一段與每一排燈各佔一個開間。
  const bayEdges = [minXFt - halfGirderFt, ...girderXs, maxXFt + halfGirderFt];
  const bays = bayEdges.slice(1).map((right, index) => ({
    fromFt: (bayEdges[index] ?? right) + halfGirderFt,
    toFt: right - halfGirderFt,
  }));
  for (const z of crossZs) {
    for (const bay of bays) {
      concreteParts.push(
        box(bay.toFt - bay.fromFt, beamHeightFt, BEAM_FT.crossWidth, (bay.fromFt + bay.toFt) / 2, beamClearFt, z, CONCRETE_BEAM),
      );
    }
  }
  addMesh(
    roof,
    'garageCeiling',
    concreteParts,
    createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }),
  );

  // 日光燈：每個開間一排，沿 Z 在橫樑之間等距排開；落在牆裡的（入口車道兩側的實牆）不裝。
  const walls = solidWalls.map(obbFromFt);
  const spacingFt = TUBE_FT.spacing / Math.max(0.5, props.detailFraction);
  const spanEdges = [minZFt, ...crossZs, maxZFt];
  /** 兩道橫樑之間（寬 widthFt）沿 Z 排幾盞燈。 */
  const lightsAcross = (widthFt: number): number => Math.max(1, Math.round(widthFt / spacingFt));
  const fixtures: { x: number; z: number }[] = [];
  for (const bay of bays) {
    if (bay.toFt - bay.fromFt < TUBE_FT.minBay) {
      continue;
    }
    const x = (bay.fromFt + bay.toFt) / 2;
    spanEdges.slice(1).forEach((to, index) => {
      const from = spanEdges[index] ?? to;
      if (to - from < TUBE_FT.minBay) {
        return;
      }
      const count = lightsAcross(to - from);
      for (let step = 0; step < count; step += 1) {
        const z = from + ((step + 0.5) * (to - from)) / count;
        const footprint = obbFromFt({
          centerXFt: x,
          centerZFt: z,
          widthFt: TUBE_FT.housingLength + 2,
          lengthFt: TUBE_FT.housingWidth + 2,
          headingDeg: 0,
        });
        if (!walls.some((wall) => obbsOverlap(footprint, wall))) {
          fixtures.push({ x, z });
        }
      }
    });
  }
  // 消防灑水的幹管（紅漆）沿著每個開間走、穿過橫樑；每隔一段一個往下的灑水頭，兩個灑水頭之間一根吊架。
  // 電管貼著天花板把同一排燈串起來。這些與燈座同一種烤漆金屬，合成一個網格。
  const pipeSegments = props.meshDetail === 'high' ? 10 : 6;
  const headSpacingFt = PIPE_FT.headSpacing / Math.max(0.5, props.detailFraction);
  const headCount = Math.max(1, Math.floor((maxZFt - minZFt) / headSpacingFt));
  const headStepFt = (maxZFt - minZFt) / headCount;
  const dropBottomFt = PIPE_FT.mainY - PIPE_FT.mainRadius - PIPE_FT.headDrop;
  const clampFt = 2 * PIPE_FT.mainRadius + 0.08;
  const metalParts: BufferGeometry[] = [];
  for (const bay of bays) {
    const bayWidthFt = bay.toFt - bay.fromFt;
    if (bayWidthFt < TUBE_FT.minBay) {
      continue;
    }
    const x = (bay.fromFt + bay.toFt) / 2 - bayWidthFt * PIPE_FT.mainOffset;
    metalParts.push(pipeAlongZ(PIPE_FT.mainRadius, x, PIPE_FT.mainY, minZFt, maxZFt, SPRINKLER_RED, pipeSegments));
    for (let head = 0; head < headCount; head += 1) {
      const z = minZFt + (head + 0.5) * headStepFt;
      const hangerZ = z - headStepFt / 2 + 0.3;
      metalParts.push(
        cylinder(0.04, 0.04, PIPE_FT.headDrop, x, dropBottomFt, z, BRASS, 6),
        cylinder(0.1, 0.1, 0.03, x, dropBottomFt - 0.03, z, BRASS, 8),
        // 吊架：從天花板垂下來的螺桿與抱住幹管的環。
        box(0.04, ceilingFt - PIPE_FT.mainY, 0.04, x, PIPE_FT.mainY, hangerZ, GALVANIZED),
        box(clampFt, clampFt, 0.1, x, PIPE_FT.mainY - clampFt / 2, hangerZ, GALVANIZED),
      );
    }
  }
  for (const x of new Set(fixtures.map((fixture) => fixture.x))) {
    const row = fixtures.filter((fixture) => fixture.x === x).map((fixture) => fixture.z);
    metalParts.push(
      pipeAlongZ(
        PIPE_FT.conduitRadius,
        x,
        ceilingFt - PIPE_FT.conduitRadius - 0.01,
        Math.min(...row),
        Math.max(...row),
        GALVANIZED,
        6,
      ),
    );
  }

  // 指示牌：掛在車子出發的那條車道的中線上，牌面朝車道的兩頭；背板與吊桿是金屬件，兩面各貼一片字。
  // 南北向的車道（沿 Z）：中線是起點所在那個開間的中央，每兩道橫樑之間一塊，在中間兩盞燈的正中間；
  // 只有一盞燈（低畫質）的話燈在正中央，牌子掛在四分之三的地方。
  // 東西向的車道（沿 X）：中線是起點所在那兩道橫樑的中央，每個開間一塊；開間的正中央是橫著的燈，牌子掛在四分之三的地方。
  const startAhead = forward(degToRad(source.startFt.headingDeg));
  const alongX = Math.abs(startAhead.x) > Math.abs(startAhead.z);
  const spans = spanEdges.slice(1).map((to, index) => ({ fromFt: spanEdges[index] ?? to, toFt: to }));
  const [laneSpans, signSpans] = alongX ? [spans, bays] : [bays, spans];
  const startAcrossFt = alongX ? source.startFt.zFt : source.startFt.xFt;
  // 夠寬（放得下一排燈）的格子裡離起點最近的那一格：起點在裡面的距離是 0；起點那一格太窄（兩道擠在一起的樑之間）就用旁邊的。
  // 沒有一格夠寬才用最寬的。
  const offLaneFt = (span: { fromFt: number; toFt: number }): number =>
    Math.max(span.fromFt - startAcrossFt, startAcrossFt - span.toFt, 0);
  const lane =
    laneSpans
      .filter((span) => span.toFt - span.fromFt >= TUBE_FT.minBay)
      .reduce<(typeof laneSpans)[number] | undefined>(
        (nearest, span) => (nearest === undefined || offLaneFt(span) < offLaneFt(nearest) ? span : nearest),
        undefined,
      ) ?? laneSpans.reduce((widest, span) => (span.toFt - span.fromFt > widest.toFt - widest.fromFt ? span : widest));
  const laneCenterFt = (lane.fromFt + lane.toFt) / 2;
  /** 車道上的一點（英尺）：沿車道 along，離中線 across。 */
  const onLane = (along: number, across = 0): { x: number; z: number } =>
    alongX ? { x: along, z: laneCenterFt + across } : { x: laneCenterFt + across, z: along };
  const laneRad = alongX ? Math.PI / 2 : 0;
  const [plateXFt, plateZFt] = alongX ? [SIGN_FT.thickness, SIGN_FT.width] : [SIGN_FT.width, SIGN_FT.thickness];
  const gantries = source.obstaclesFt
    .filter((obstacle) => obstacle.type === 'clearance_post')
    .map((obstacle) => (alongX ? obstacle.centerXFt : obstacle.centerZFt));
  const signTopFt = SIGN_FT.bottom + SIGN_FT.height;
  signSpans
    .filter((span) => span.toFt - span.fromFt >= SIGN_FT.minSpan)
    .map((span) => {
      const lights = lightsAcross(span.toFt - span.fromFt);
      const fraction = alongX || lights === 1 ? 0.75 : Math.floor(lights / 2) / lights;
      return span.fromFt + (span.toFt - span.fromFt) * fraction;
    })
    .filter((along) => {
      const { x, z } = onLane(along);
      const footprint = obbFromFt({
        centerXFt: x,
        centerZFt: z,
        widthFt: plateXFt + 2,
        lengthFt: plateZFt + 2,
        headingDeg: 0,
      });
      return (
        !gantries.some((gantry) => Math.abs(gantry - along) < SIGN_FT.gantryGap) &&
        !walls.some((wall) => obbsOverlap(footprint, wall))
      );
    })
    .slice(0, AISLE_SIGNS.length)
    .forEach((along, index) => {
      const sign = AISLE_SIGNS[index] ?? AISLE_SIGNS[0];
      const center = onLane(along);
      metalParts.push(
        box(plateXFt, SIGN_FT.height, plateZFt, center.x, SIGN_FT.bottom, center.z, FIXTURE_SOCKET),
        ...[-1, 1].map((side) => {
          const rod = onLane(along, side * (SIGN_FT.width / 2 - 0.4));
          return box(0.05, ceilingFt - signTopFt, 0.05, rod.x, signTopFt, rod.z, GALVANIZED);
        }),
      );
      for (const facingRad of [laneRad, laneRad + Math.PI]) {
        const ahead = forward(facingRad);
        const outFt = SIGN_FT.thickness / 2 + 0.012;
        const face = createSignMesh({
          text: signText('parking_garage', sign.text),
          style: sign.style,
          x: ftToM(center.x + ahead.x * outFt),
          y: ftToM(SIGN_FT.bottom + SIGN_FT.height / 2),
          z: ftToM(center.z + ahead.z * outFt),
          facingRad,
          widthM: ftToM(SIGN_FT.width - 0.2),
          heightM: ftToM(SIGN_FT.height - 0.2),
          glow: AISLE_SIGN_GLOW,
        });
        face.castShadow = false;
        face.position.y += split?.overhead.heightAt(ftToM(center.x), ftToM(center.z)) ?? 0;
        roof.add(face);
      }
    });

  if (fixtures.length > 0) {
    const housingBottomFt = ceilingFt - TUBE_FT.housingHeight;
    const tubeYFt = housingBottomFt - TUBE_FT.tubeRadius - 0.03;
    const socketFt = 0.22;
    metalParts.push(
      ...fixtures.flatMap(({ x, z }) => [
        box(TUBE_FT.housingLength, TUBE_FT.housingHeight, TUBE_FT.housingWidth, x, housingBottomFt, z, FIXTURE_ENAMEL),
        ...[-1, 1].map((end) =>
          box(
            0.14,
            socketFt,
            TUBE_FT.tubeGap + 0.3,
            x + (end * (TUBE_FT.tubeLength + 0.14)) / 2,
            housingBottomFt - socketFt,
            z,
            FIXTURE_SOCKET,
          ),
        ),
      ]),
    );
    addMesh(
      roof,
      'garageTubes',
      fixtures.flatMap(({ x, z }) =>
        [-1, 1].map((side) =>
          roller(TUBE_FT.tubeRadius, TUBE_FT.tubeLength, x, tubeYFt, z + (side * TUBE_FT.tubeGap) / 2, 0xffffff),
        ),
      ),
      new MeshStandardMaterial({
        color: TUBE_COLOR,
        emissive: TUBE_COLOR,
        emissiveIntensity: hdr ? TUBE_INTENSITY.hdr : TUBE_INTENSITY.direct,
        roughness: 0.4,
      }),
    );
    // 燈管照在天花板上的一圈光（跟著天花板一起藏）。
    const ceilingGlow = addMesh(
      roof,
      'garageCeilingGlow',
      fixtures.map(({ x, z }) =>
        glowDisc(x, ceilingFt - 0.02, z, CEILING_GLOW_FT.radiusX, CEILING_GLOW_FT.radiusZ, -1),
      ),
      glowMaterial(hdr ? CEILING_GLOW_BRIGHTNESS.hdr : CEILING_GLOW_BRIGHTNESS.direct),
    );
    ceilingGlow.userData[SKIP_AMBIENT_OCCLUSION] = true;
    // 地上的光暈：場景裡沒有逐盞的真光源，每盞燈底下一片加色的橢圓假裝照亮地坪。
    const pools = addMesh(
      root,
      'garageLightPools',
      fixtures.map(({ x, z }) => glowDisc(x, POOL_FT.lift, z, POOL_FT.radiusX, POOL_FT.radiusZ, 1)),
      glowMaterial(hdr ? POOL_BRIGHTNESS.hdr : POOL_BRIGHTNESS.direct),
    );
    pools.userData[SKIP_AMBIENT_OCCLUSION] = true;
    // 貼地的光暈：鏡像之後還在原地，不必畫進倒影。
    pools.userData[SKIP_GROUND_REFLECTION] = true;
  }

  addMesh(
    roof,
    'garageFixtures',
    metalParts,
    createScenerySurface('paintedMetal', { color: 0xffffff, parameters: { vertexColors: true } }),
  );

  root.add(roof);
  return { root, roof };
}
