// 有葉子的樹與灌木：許多小片，每片貼一小枝葉子的貼圖（alpha test），法線照樹冠的球面給，整棵的明暗才平順。
// 樹冠與灌木的單位幾何都大致是半徑 1 的球；位置、大小與淡出由擺的人給（lotProps.ts、sitePlanting.ts）；
// 停車場裡與街邊整棵的樹在 lotTrees.ts，共用這裡的葉片、材質與影子。
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  EqualDepth,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';

const TEXTURE_PX = 256;
/**
 * 一小枝葉子：幾片、每片的半長（最短到最長）與散開的半徑，都是佔整張貼圖的比例；sheen 是反光的倍率；slim 是寬度的倍率（松針很細）。
 * 給了 twigs 就不是散開的一叢，而是一枝：細枝從下緣中間往上長，兩旁分出這麼多根側枝，葉子沿著枝長。
 */
export interface LeafStyle {
  readonly count: number;
  readonly halfLengths: readonly [number, number];
  readonly reach: number;
  readonly sheen: number;
  readonly slim?: number;
  readonly twigs?: number;
}
const BROAD_LEAVES: LeafStyle = { count: 46, halfLengths: [0.085, 0.12], reach: 0.36, sheen: 1 };
/** 小葉的行道樹與灌木：葉子細、彼此之間看得到空隙。反光要收：法線是樹冠的、不是葉片的，縫裡背對鏡頭的葉子會整片映著天空。 */
export const FINE_LEAVES: LeafStyle = { count: 130, halfLengths: [0.036, 0.054], reach: 0.44, sheen: 0.25 };
const LEAF_SEED = 0x1eaf;
const SHRUB_SEED = 0x5b4b;
/** 樹的葉色；灌木的葉色（深綠為主，間雜一點橄欖）。 */
export const TREE_COLORS = [0x66803a, 0x74883e, 0x5b7634, 0x808f45];
export const SHRUB_COLORS = [0x3d5528, 0x4a602c, 0x5a6b32, 0x355026];
/** 葉片透明度的門檻：貼圖每一層 mipmap 都調到「過門檻的面積」與最大那一層相同，遠處的樹才不會變稀。 */
const ALPHA_CUTOFF = 0.5;

/** 貼圖上的一片葉子（或一小段細枝）：中心、長軸的方向、半長、半寬、深淺。 */
interface PaintedLeaf {
  readonly centerX: number;
  readonly centerY: number;
  readonly turn: number;
  readonly length: number;
  readonly width: number;
  readonly tone: number;
}

/** 從小枝的中心往外散開的一叢；先畫外圈再畫裡面的，疊起來有層次。 */
function leafTuft(style: LeafStyle, rng: Rng): PaintedLeaf[] {
  return Array.from({ length: style.count }, (_, leaf) => {
    const reach = style.reach * Math.sqrt(1 - leaf / style.count);
    const around = leaf * 2.39996 + rng() * 0.6;
    const turn = around + (rng() * 2 - 1) * 0.9;
    const length = style.halfLengths[0] + (style.halfLengths[1] - style.halfLengths[0]) * rng();
    const width = length * (0.42 + 0.14 * rng()) * (style.slim ?? 1);
    return { centerX: 0.5 + Math.cos(around) * reach, centerY: 0.5 + Math.sin(around) * reach, turn, length, width, tone: 165 + 80 * rng() };
  });
}

/** 一枝：細枝先畫，葉子蓋在上面；葉子左右輪流，往枝梢的方向斜。 */
function leafSprig(style: LeafStyle, twigs: number, rng: Rng): PaintedLeaf[] {
  const stems = [{ x: 0.5, y: 0.02, turn: Math.PI / 2 + 0.16 * (rng() - 0.5), long: 0.84 }];
  for (let twig = 0; twig < twigs; twig += 1) {
    const t = 0.1 + (0.66 * (twig + 0.8 * (rng() - 0.5))) / twigs;
    const side = twig % 2 === 0 ? 1 : -1;
    stems.push({ x: 0.5, y: 0.02 + 0.84 * t, turn: Math.PI / 2 + side * (0.5 + 0.7 * rng()), long: style.reach * (1.2 - 0.6 * t) * (0.65 + 0.5 * rng()) });
  }
  const leaves: PaintedLeaf[] = stems.map(({ x, y, turn, long }) => ({
    centerX: x + (Math.cos(turn) * long) / 2, centerY: y + (Math.sin(turn) * long) / 2, turn, length: long / 2, width: 0.007, tone: 95,
  }));
  const total = stems.reduce((sum, { long }) => sum + long, 0);
  for (const { x, y, turn, long } of stems) {
    const count = Math.round((style.count * long) / total);
    for (let leaf = 0; leaf < count; leaf += 1) {
      const at = long * (0.14 + (0.86 * (leaf + 0.5)) / count);
      const side = leaf % 2 === 0 ? 1 : -1;
      const length = style.halfLengths[0] + (style.halfLengths[1] - style.halfLengths[0]) * rng();
      const toward = turn + side * (0.3 + 1.1 * rng());
      leaves.push({
        centerX: x + Math.cos(turn) * at + Math.cos(toward) * length * 0.95,
        centerY: y + Math.sin(turn) * at + Math.sin(toward) * length * 0.95,
        turn: toward,
        length,
        width: length * (0.36 + 0.14 * rng()) * (style.slim ?? 1),
        tone: 160 + 85 * rng(),
      });
    }
  }
  return leaves;
}

/** 葉子貼圖最大的一層（RGBA）：顏色是灰階的明暗（底色由頂點顏色給），A 是葉子的形狀。 */
export function leafTexels(sizePx: number, style = BROAD_LEAVES): Uint8Array {
  const rng = createRng(LEAF_SEED);
  const data = new Uint8Array(sizePx * sizePx * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([190, 190, 190, 0], offset);
  }
  for (const { centerX, centerY, turn, length, width, tone } of style.twigs === undefined ? leafTuft(style, rng) : leafSprig(style, style.twigs, rng)) {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const from = (center: number): number => Math.max(0, Math.floor((center - length) * sizePx));
    const to = (center: number): number => Math.min(sizePx - 1, Math.ceil((center + length) * sizePx));
    for (let row = from(centerY); row <= to(centerY); row += 1) {
      for (let column = from(centerX); column <= to(centerX); column += 1) {
        const dx = (column + 0.5) / sizePx - centerX;
        const dy = (row + 0.5) / sizePx - centerY;
        const along = (dx * cos + dy * sin) / length;
        const across = (dy * cos - dx * sin) / width;
        // 兩端尖、中段寬。
        const edge = (1 - along * along) * (1 - 0.25 * along) - Math.abs(across);
        if (Math.abs(along) >= 1 || edge <= 0) {
          continue;
        }
        const vein = Math.abs(across) < 0.07 ? 1.14 : 1 - 0.1 * Math.abs(Math.sin(along * 11 + Math.abs(across) * 5));
        const rim = Math.min(edge * 6, 1);
        const shade = Math.min(255, tone * vein * (0.72 + 0.28 * rim));
        data.set([shade, shade, shade, 255], (row * sizePx + column) * 4);
      }
    }
  }
  return data;
}

function coverage(data: Uint8Array, scale: number): number {
  let passed = 0;
  for (let offset = 3; offset < data.length; offset += 4) {
    passed += (data[offset] ?? 0) * scale >= ALPHA_CUTOFF * 255 ? 1 : 0;
  }
  return passed / (data.length / 4);
}

export interface MipLevel {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export const leafMipmaps = (sizePx: number, style = BROAD_LEAVES): MipLevel[] => coveredMipmaps(leafTexels(sizePx, style), sizePx);

/** 每一層縮小一半；縮完把透明度乘上一個倍率，讓過門檻的面積回到最大那一層的比例。 */
export function coveredMipmaps(texels: Uint8Array, sizePx: number): MipLevel[] {
  const levels: MipLevel[] = [{ data: texels, width: sizePx, height: sizePx }];
  const wanted = coverage(texels, 1);
  let averaged = texels;
  for (let size = sizePx / 2; size >= 1; size /= 2) {
    const next = new Uint8Array(size * size * 4);
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        for (let channel = 0; channel < 4; channel += 1) {
          const at = (y: number, x: number): number => averaged[(y * size * 2 + x) * 4 + channel] ?? 0;
          const sum = at(row * 2, column * 2) + at(row * 2, column * 2 + 1) + at(row * 2 + 1, column * 2) + at(row * 2 + 1, column * 2 + 1);
          next[(row * size + column) * 4 + channel] = Math.round(sum / 4);
        }
      }
    }
    averaged = next;
    let low = 0.5;
    let high = 8;
    for (let step = 0; step < 12; step += 1) {
      const middle = (low + high) / 2;
      if (coverage(next, middle) < wanted) {
        low = middle;
      } else {
        high = middle;
      }
    }
    const kept = next.map((value, index) => (index % 4 === 3 ? Math.min(255, value * high) : value));
    levels.push({ data: kept, width: size, height: size });
  }
  return levels;
}

/** 每一種葉子一張貼圖，全部的植栽共用。 */
const leafTextures = new Map<LeafStyle, DataTexture>();

function leafTexture(style: LeafStyle): DataTexture {
  const made = leafTextures.get(style);
  if (made !== undefined) {
    return made;
  }
  const levels = leafMipmaps(TEXTURE_PX, style);
  const texture = new DataTexture(levels[0]?.data ?? null, TEXTURE_PX, TEXTURE_PX, RGBAFormat);
  texture.mipmaps = levels;
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  leafTextures.set(style, texture);
  return texture;
}

/** 太陽從葉子背後照過來時透出的光：黃綠色，看向太陽時最亮。用的是最後一盞方向光（太陽），已經含陰影。 */
const TRANSLUCENCY = /* glsl */ `
#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
{
  float leafBack = saturate( dot( - geometryViewDir, directLight.direction ) );
  float leafThin = saturate( 0.35 - 0.65 * dot( normal, directLight.direction ) );
  reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3( 1.15, 1.2, 0.45 )
    * leafThin * ( 0.12 + 0.4 * leafBack * leafBack ) * RECIPROCAL_PI;
}
#endif
`;

const LEAF_SHEEN = ['specularColor', 'specularColorBlended', 'specularF90'];

/** 兩個著色器算出來的深度要一模一樣，第二遍才對得上第一遍。 */
const SAME_DEPTH = 'invariant gl_Position;\n';

/**
 * 葉片的材質：頂點顏色給底色，正反兩面都用樹冠的法線（不翻面，否則背面的葉子會一塊一塊變暗）。
 * @param depthFirst 只替留在最前面的葉片上色；用它的網格都要先畫一遍深度（finishLeaves 會加上）
 */
export function createLeafMaterial(style = BROAD_LEAVES, depthFirst = false): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    map: leafTexture(style),
    alphaTest: ALPHA_CUTOFF,
    side: DoubleSide,
    vertexColors: true,
  });
  if (depthFirst) {
    material.depthFunc = EqualDepth;
    material.depthWrite = false;
  }
  // 擋到鏡頭而淡掉時 alpha 已經乘上不透明度，門檻也要跟著乘，葉子才不會整片消失。
  const cutOut = 'if ( diffuseColor.a < alphaTest * opacity ) discard;';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
      // 先畫過深度的不必再挖洞；淡掉的替身（半透明）沒有那一遍，照樣自己挖。
      .replace('#include <alphatest_fragment>', depthFirst ? `#ifndef OPAQUE\n${cutOut}\n#endif` : cutOut)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${LEAF_SHEEN.map((term) => `material.${term} *= ${style.sheen.toFixed(2)};`).join('')}`)
      .replace('#include <lights_fragment_begin>', TRANSLUCENCY);
    shader.vertexShader = SAME_DEPTH + shader.vertexShader;
  };
  material.customProgramCacheKey = () => `leaves ${style.sheen} ${depthFirst}`;
  return material;
}

/**
 * 葉子先只寫深度的那一遍：葉片的透明處在這裡挖掉。葉片層層相疊，直接上色的話同一個像素要算好幾次光。
 */
function addDepthPass(mesh: InstancedMesh, leaves: MeshStandardMaterial): void {
  const depth = new MeshBasicMaterial({ map: leaves.map, alphaTest: ALPHA_CUTOFF, side: DoubleSide, colorWrite: false });
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = SAME_DEPTH + shader.vertexShader;
  };
  const pass = new InstancedMesh(mesh.geometry, depth, mesh.count);
  // 矩陣共用：藏起來的那一棵，兩遍都不見。
  pass.instanceMatrix = mesh.instanceMatrix;
  pass.renderOrder = DRAW_ORDER.leafDepth;
  pass.name = `${mesh.name}Depth`;
  mesh.add(pass);
}

/**
 * 葉片在環境光遮蔽那一遍的材質：照樣挖洞，深度才是葉片真正的位置；法線朝著鏡頭。
 * 葉片自己不吃遮蔽（A 是 0）：葉團裡外的明暗已經在頂點顏色裡，層層相疊的小片再算一次只會變成雜點。
 */
export function createLeafOcclusionMaterial(leaves: MeshStandardMaterial): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ map: leaves.map, alphaTest: ALPHA_CUTOFF, side: DoubleSide });
  material.allowOverride = false;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor = vec4( 0.5, 0.5, 1.0, 0.0 );');
  };
  return material;
}

/** 一批葉團（樹冠、灌木）都要的設定：投影、畫的順序、環境光遮蔽那一遍的材質；材質是分兩遍畫的就加上深度那一遍。 */
export function finishLeaves(mesh: InstancedMesh<BufferGeometry, MeshStandardMaterial>): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = DRAW_ORDER.trees;
  mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(mesh.material);
  if (!mesh.material.depthWrite) {
    addDepthPass(mesh, mesh.material);
  }
}

/** 低細節的樹冠投影：只畫前一半的葉片（葉片依葉團輪流排，所以平均分在整棵上），每一片遮得寬一點，影子一樣濃。 */
const LEAN_SHADOW = { share: 0.5, alphaCutoff: 0.4 };

/** 樹冠的影子少畫一些葉片：全部都畫的話，一棵樹在陰影貼圖裡疊十幾層，手機與內建顯示卡的影子時間大半花在這裡。 */
export function leanCrownShadow(crowns: InstancedMesh): void {
  const { geometry } = crowns;
  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `if ( diffuseColor.a < ${LEAN_SHADOW.alphaCutoff} ) discard;`);
  };
  depth.customProgramCacheKey = () => 'leanCrownShadow';
  crowns.customDepthMaterial = depth;
  const count = Math.round(((geometry.index?.count ?? 0) / 6) * LEAN_SHADOW.share) * 6;
  crowns.onBeforeShadow = () => {
    geometry.setDrawRange(0, count);
  };
  crowns.onAfterShadow = () => {
    geometry.setDrawRange(0, Infinity);
  };
}

export interface LeafClusterOptions {
  /** 幾片。 */
  readonly cards: number;
  /** 每片的邊長（單位球半徑 = 1）。 */
  readonly cardSize: number;
  /** 葉團數；1 = 一整團（灌木），多團的輪廓比較不規則（樹）。 */
  readonly clumps: number;
}

/**
 * 一團葉子（大致在半徑 1 的球裡）：頂點顏色是明暗與些微的黃綠變化，乘上實例顏色或 paint 才是最後的顏色。
 * 朝下、朝內的暗，朝上、朝外的亮。
 */
export function createLeafCluster(rng: Rng, options: LeafClusterOptions): BufferGeometry {
  const { cards, cardSize, clumps } = options;
  const centers = Array.from({ length: clumps }, (_, index) => {
    if (clumps === 1) {
      return { center: new Vector3(), radius: 0.8 };
    }
    // 沿著球面平均分開，再各自推遠推近。
    const y = 1 - (2 * (index + 0.5)) / clumps;
    const around = index * 2.39996 + rng();
    const flat = Math.sqrt(1 - y * y);
    const distance = 0.42 + 0.16 * rng();
    return {
      center: new Vector3(Math.cos(around) * flat, y, Math.sin(around) * flat).multiplyScalar(distance),
      radius: 0.36 + 0.12 * rng(),
    };
  });
  const placed: LeafCard[] = [];
  const direction = new Vector3();
  for (let card = 0; card < cards; card += 1) {
    const clump = centers[card % clumps];
    if (clump === undefined) {
      continue;
    }
    direction.set(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
    if (direction.lengthSq() < 1e-4) {
      direction.set(0, 1, 0);
    }
    direction.normalize();
    const middle = clump.center.clone().addScaledVector(direction, clump.radius * (0.7 + 0.3 * rng()));
    // 葉面大致朝外，再隨意歪一點。
    const facing = direction.clone().add(new Vector3(rng() - 0.5, rng() - 0.2, rng() - 0.5).multiplyScalar(1.3)).normalize();
    const across = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(facing).normalize();
    const up = facing.clone().cross(across);
    const half = (cardSize * (0.8 + 0.4 * rng())) / 2;
    const normal = middle.clone().multiplyScalar(0.8).add(direction).normalize();
    const outward = Math.min(middle.length(), 1);
    const light = 0.62 + 0.42 * (middle.y * 0.5 + 0.5) + 0.4 * outward * outward + 0.14 * (rng() - 0.5);
    const warm = 0.06 + (rng() - 0.4) * 0.26;
    placed.push({ middle, across: across.multiplyScalar(half), up: up.multiplyScalar(half), normal, light: () => light, warm });
  }
  return cardGeometry(placed);
}

/** 修剪過的灌木頂多鼓起幾處；最外面冒出來的小枝比葉面再高這麼多。 */
const SHRUB = { bumps: 9, bumpRise: 0.17, sprigShare: 0.4, sprigRise: 0.1 };

/**
 * 一叢密實的灌木（大致在半徑 1 的球裡，沒有特別往下長）：葉面一片片貼著鼓鼓的外形，中間插著朝外長的小枝，
 * 輪廓才是毛的。明暗逐角計算：越靠裡面、越靠下面越暗，枝梢最亮。
 */
export function createShrubCluster(rng: Rng, cards: number, cardSize: number): BufferGeometry {
  const randomDirection = (lowest: number): Vector3 => {
    const y = lowest + (1 - lowest) * rng();
    const around = rng() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    return new Vector3(Math.cos(around) * flat, y, Math.sin(around) * flat);
  };
  const bumps = Array.from({ length: SHRUB.bumps }, () => ({ toward: randomDirection(-0.1), rise: SHRUB.bumpRise * (0.4 + 0.6 * rng()) }));
  const reachAt = (direction: Vector3): number =>
    bumps.reduce((reach, { toward, rise }) => reach + rise * Math.max(0, direction.dot(toward)) ** 8, 0.72);
  const light = (corner: Vector3): number => {
    const depth = Math.min(corner.length() / reachAt(corner.clone().normalize()), 1.15);
    return (0.12 + 1.03 * depth ** 4) * (0.5 + 0.5 * Math.min(1, corner.y + 0.5));
  };
  return cardGeometry(
    Array.from({ length: cards }, (_, index) => {
      const outward = randomDirection(-0.55);
      const sprig = index < cards * SHRUB.sprigShare;
      const middle = outward.clone().multiplyScalar(reachAt(outward) * (sprig ? 1 + SHRUB.sprigRise * rng() : 0.86 + 0.14 * rng()));
      const askew = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
      const half = (cardSize * (0.75 + 0.5 * rng())) / 2;
      // 葉面：法線朝外、歪一點；小枝：從中心往外長，葉片夾著它。
      const up = sprig ? outward.clone().addScaledVector(askew, 0.7).normalize() : outward.clone().addScaledVector(askew, 1.1).cross(askew).normalize();
      const across = up.clone().cross(sprig ? askew : outward).normalize();
      return {
        middle,
        across: across.multiplyScalar(half),
        up: up.multiplyScalar(half),
        normal: outward.clone().addScaledVector(askew, 0.9).normalize(),
        light,
        warm: 0.05 + (rng() - 0.45) * 0.24,
      };
    }),
  );
}

/** 一片葉子：中心、兩個方向（長度是半個邊長）、法線、每個角的明暗、偏黃多少。 */
export interface LeafCard {
  readonly middle: Vector3;
  readonly across: Vector3;
  readonly up: Vector3;
  readonly normal: Vector3;
  readonly light: (corner: Vector3) => number;
  readonly warm: number;
}

export function cardGeometry(cards: readonly LeafCard[]): BufferGeometry {
  const positions = new Float32Array(cards.length * 12);
  const normals = new Float32Array(cards.length * 12);
  const colors = new Float32Array(cards.length * 12);
  const uvs = new Float32Array(cards.length * 8);
  const indices: number[] = [];
  const corner = new Vector3();
  cards.forEach(({ middle, across, up, normal, light: lightAt, warm }, card) => {
    for (let index = 0; index < 4; index += 1) {
      const u = index === 1 || index === 2 ? 1 : 0;
      const v = index >= 2 ? 1 : 0;
      corner.copy(middle).addScaledVector(across, u * 2 - 1).addScaledVector(up, v * 2 - 1);
      const light = lightAt(corner);
      const vertex = card * 4 + index;
      positions.set([corner.x, corner.y, corner.z], vertex * 3);
      normals.set([normal.x, normal.y, normal.z], vertex * 3);
      colors.set([light * (1 + warm), light, light * (1 - warm)], vertex * 3);
      uvs.set([u, v], vertex * 2);
    }
    const first = card * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 灌木裡面墊著的大葉片：葉面之間的縫看進去是暗一點的葉子，不是黑的洞。 */
function createShrubCore(rng: Rng): BufferGeometry {
  return cardGeometry(
    Array.from({ length: 40 }, (_, index) => {
      const y = 1 - (index + 0.5) / 28;
      const flat = Math.sqrt(1 - y * y);
      const normal = new Vector3(Math.cos(index * 2.39996) * flat, y, Math.sin(index * 2.39996) * flat);
      const across = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(normal).normalize();
      const up = normal.clone().cross(across);
      return { middle: normal.clone().multiplyScalar(0.52), across: across.multiplyScalar(0.34), up: up.multiplyScalar(0.34), normal, light: () => 0.62, warm: 0.05 };
    }),
  );
}

/** 灌木的單位幾何。 */
export function createShrub(detail: VehicleDetail): BufferGeometry {
  const rng = createRng(SHRUB_SEED);
  return detail === 'high' ? mergeGeometries([createShrubCluster(rng, 420, 0.36), createShrubCore(rng)]) : createShrubCluster(rng, 80, 0.66);
}

/** 開花的灌木用的花色：`shrub` 拿到它，只有一部分是花，其餘還是綠葉。 */
export const SHRUB_FLOWERS = 0xc8607e;

/** 擺在建築旁邊的一叢灌木：葉團乘上顏色。 */
export function shrub(
  radius: number,
  x: number,
  y: number,
  z: number,
  color: number,
  detail: VehicleDetail,
  seed: number,
): BufferGeometry {
  const rng = createRng(seed);
  const geometry = createLeafCluster(rng, detail === 'low' ? { cards: 22, cardSize: 1, clumps: 1 } : { cards: 46, cardSize: 0.72, clumps: 1 });
  const colors = geometry.getAttribute('color');
  const paint = new Color(color);
  const leaf = new Color(0x4f7a3c);
  for (let index = 0; index < colors.count; index += 4) {
    const { r, g, b } = color === SHRUB_FLOWERS && rng() < 0.55 ? leaf : paint;
    for (let corner = index; corner < index + 4; corner += 1) {
      colors.setXYZ(corner, colors.getX(corner) * r, colors.getY(corner) * g, colors.getZ(corner) * b);
    }
  }
  return geometry.scale(radius, radius * (0.85 + 0.35 * rng()), radius).translate(x, y, z);
}
