// 4-3 公廁（beachRestroom.ts）上裝的東西：跟著屋頂斜的採光罩、屋簷的天溝與落水管、牆上一高一低的不鏽鋼飲水機。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import type { YardParts } from './backyardHouses';
import { sheet } from './beachKit';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { block, only, polygons, shade, type BoxFace, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { disc, tube } from './storefrontKit';
import { pipe } from './tubes';

const FLOOR = CURB_HEIGHT_FT;

/**
 * 採光罩：壓在立縫上的防水板、包鐵皮的底座、鋁框、壓克力的圓頂。先平著做好，整組再跟著屋頂斜。
 * @param at 屋頂面上的哪一點（罩子的中心）
 * @param pitch 屋頂往 +Z 每一呎降多少
 */
export function skylight(parts: YardParts, at: Point, pitch: number, roof: number, detail: VehicleDetail): void {
  const tilt = (piece: BufferGeometry): BufferGeometry => piece.rotateX(Math.atan(pitch)).translate(...at);
  const tier = (half: number, low: number, high: number, color: number, ...top: BoxFace[]): BufferGeometry =>
    tilt(only(block(-half, half, low, high, -half, half, color), 'front', 'back', 'left', 'right', ...top));
  parts.trim.push(tier(2.5, 0, 0.16, shade(roof, 0.88), 'up'), tier(2, 0.16, 0.72, shade(roof, 0.74)), tier(2.1, 0.72, 0.9, 0xc4c6c0, 'up'));
  // 圓頂的邊靠得密：四邊陡、中間平。
  const lines = detail === 'high' ? [-1, -0.72, 0, 0.72, 1] : [-1, 0, 1];
  const dome = (u: number, v: number): Vector3 => new Vector3(1.9 * u, 0.93 + 0.55 * Math.sqrt((1 - u * u) * (1 - v * v)), 1.9 * v);
  parts.enamel.push(tilt(sheet(lines.map((v) => lines.map((u) => dome(u, v))), 0xc3cfd2)));
}

/**
 * 屋簷的天溝與落水管：溝釘在封簷板外面、接住屋面滴下來的水，圓管從溝底斜斜地退回牆邊，再沿著牆下到地裡的排水管。
 * 在 mount 裡做：牆面是 z = 0。
 * @param edge 封簷板的外面離牆多遠
 * @param top 溝口多高
 * @param spout 落水管在哪裡
 */
export function gutter(side: YardParts, [x0, x1]: Spot, edge: number, top: number, spout: number, color: number, detail: VehicleDetail): void {
  const [front, low] = [edge + 0.42, top - 0.42];
  side.trim.push(
    only(block(x0, x1, low, top, edge, front, color), 'front', 'down', 'left', 'right'),
    only(block(x0 + 0.03, x1 - 0.03, low, top - 0.1, edge, front - 0.04, shade(color, 0.45)), 'up'),
    pipe([[spout, low + 0.05, edge + 0.2], [spout, low - 0.4, edge + 0.2], [spout, low - 1.5, 0.34], [spout, FLOOR - 0.1, 0.34]], 0.15, color, detail === 'high' ? 6 : 4, 'open'),
  );
  if (detail === 'high') {
    // 溝口捲起來的邊、固定水管的兩道環、管子進到地裡的那一截鑄鐵。
    side.trim.push(
      only(block(x0, x1, top - 0.1, top, front - 0.04, front + 0.03, shade(color, 1.12)), 'front', 'up', 'down'),
      ...[2.1, 6.2].map((y) => only(block(spout - 0.2, spout + 0.2, FLOOR + y, FLOOR + y + 0.12, 0, 0.51, shade(color, 0.8)), 'front', 'left', 'right')),
      tube(0.21, 0.21, 0.8, spout, FLOOR - 0.05, 0.34, 0x33302c, 6),
    );
  }
}

/** 不鏽鋼：用亮面的漆畫，不用鏡子一樣的 steel：這面牆背光，鏡子照到的只有暗的地方。 */
const STAINLESS = 0xbcc0be;
/** 一台的側面（離牆多遠、比盆口低多少）：前緣薄、靠牆厚，輪椅上的膝蓋才放得進去。 */
const BODY = [[0.1, 0], [1.56, 0], [1.6, -0.1], [1.48, -0.36], [0.55, -0.8], [0.1, -0.8]] as const;

/** 一圈長方形：左、右、後、前、多高。 */
type Rim = readonly [x0: number, x1: number, z0: number, z1: number, y: number];

/** 兩圈長方形之間的四片（從外圈往內圈），朝上或朝盆子裡面。 */
function between([x0, x1, z0, z1, y]: Rim, [u0, u1, v0, v1, v]: Rim): Vector3[][] {
  const [a, b, c, d] = [new Vector3(x0, y, z1), new Vector3(x1, y, z1), new Vector3(x1, y, z0), new Vector3(x0, y, z0)];
  const [e, f, g, h] = [new Vector3(u0, v, v1), new Vector3(u1, v, v1), new Vector3(u1, v, v0), new Vector3(u0, v, v0)];
  return [[a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h]];
}

/**
 * 飲水機：不鏽鋼的一對，出水口離地 40 in 的給站著的人、35 in 的給坐輪椅的人；高的那一台底下有裙板，看不見的人手杖才掃得到。
 * @param x 兩台的中間
 */
export function drinkingFountains(side: YardParts, x: number, detail: VehicleDetail): void {
  side.enamel.push(only(block(x - 1.68, x + 1.68, FLOOR + 1.85, FLOOR + 3.3, 0, 0.13, shade(STAINLESS, 0.82)), 'front', 'left', 'right'));
  for (const [middle, rim] of [[x - 0.84, FLOOR + 3.12], [x + 0.84, FLOOR + 2.7]] as const) {
    const [x0, x1] = [middle - 0.76, middle + 0.76];
    const bowl: Rim = [x0 + 0.16, x1 - 0.16, 0.42, 1.42, rim];
    const [u0, u1, v0, v1, drain] = [middle - 0.3, middle + 0.3, 0.62, 1.1, rim - 0.2] as const;
    const ends = [x0, x1].map((px) => BODY.map(([out, up]) => new Vector3(px, rim + up, out)));
    // 盆口（輪廓的第一段）空著，由盆邊與盆底蓋住；靠牆的一面看不到。
    const skin = BODY.slice(2).map(([out, up], index) => {
      const [before, above] = BODY[index + 1] ?? [out, up];
      return [new Vector3(x0, rim + above, before), new Vector3(x1, rim + above, before), new Vector3(x1, rim + up, out), new Vector3(x0, rim + up, out)];
    });
    side.enamel.push(
      polygons([...ends, ...skin], STAINLESS, new Vector3(middle, rim - 0.3, 0.8)),
      polygons([...between([x0, x1, 0.1, 1.56, rim], bowl), ...between(bowl, [u0, u1, v0, v1, drain]), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(([px = 0, pz = 0]) => new Vector3(px, drain, pz))], [
        ...Array.from({ length: 4 }, () => shade(STAINLESS, 1.06)),
        ...[0.62, 0.76, 0.9, 0.76, 0.7].map((tone) => shade(STAINLESS, tone)),
      ]),
      // 出水口：從盆子後面彎出來的一小段管子。
      pipe([[middle - 0.34, rim - 0.02, 0.3], [middle - 0.34, rim + 0.2, 0.34], [middle - 0.27, rim + 0.22, 0.52]], 0.05, shade(STAINLESS, 1.1), detail === 'high' ? 5 : 3),
    );
    if (detail === 'high') {
      side.enamel.push(
        only(block(middle - 0.5, middle + 0.5, rim - 0.29, rim - 0.15, 1.5, 1.66, shade(STAINLESS, 0.7)), 'front', 'left', 'right', 'up'),
        disc(0.09, middle, rim - 0.18, 0.86, 0x3d4141, 6),
      );
    }
  }
  side.enamel.push(only(block(x - 1.46, x - 0.22, FLOOR + 2.18, FLOOR + 2.66, 0.1, 1.2, shade(STAINLESS, 0.88)), 'front', 'left', 'right'));
}
