// 5-4 撐傘的人手上的東西：透明塑膠傘與布傘、手機、公事包、側背包、紙袋、學生的背包。
// 跟身體一樣照 5.6 ft 高的人做（umbrellaPeopleBody.ts）。單位是英尺。
import { BufferAttribute, DoubleSide, Matrix4, MeshPhysicalMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import { ftToM } from '../core/units';
import { bent } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, eased, solid } from './furnitureShapes';
import { glowing } from './interiorKit';
import type { Build } from './neonKit';
import { block, lerp, only, rod, shade, type Point } from './partShapes';
import { pipe } from './tubes';
import type { Hands, Person } from './umbrellaPeopleBody';

// ── 傘 ───────────────────────────────────────────────────────────────────

/** 傘頂比握的地方高多少、傘的半徑、從頂到邊彎了多少（弧度）；八根傘骨。 */
const [APEX, RADIUS, BEND, RIBS] = [2.28, 1.74, 1.08, 8];
const BALL = RADIUS / Math.sin(BEND);

/** 傘面上的一點：第幾格（u 0–1 是兩根傘骨之間）、離頂多遠（s 0–1）。骨頭之間的布是繃直的，邊往上收一點。 */
function dome(gore: number, u: number, s: number): Vector3 {
  const step = (Math.PI * 2) / RIBS;
  const middle = 1 - (2 * u - 1) ** 2;
  const bend = s * (1 - 0.05 * middle) * BEND;
  const taut = Math.cos(step / 2) / Math.cos((u - 0.5) * step);
  const reach = BALL * Math.sin(bend) * lerp(1, taut, 0.8);
  const angle = (gore + u) * step;
  return new Vector3(reach * Math.sin(angle), APEX - BALL * (1 - Math.cos(bend)), reach * Math.cos(angle));
}

/** 傘骨、傘邊的滾邊：很細的線，遠了由 wires 的材質撐寬再淡掉。 */
function thread(points: readonly Vector3[], radius: number): BufferGeometry {
  const piece = pipe(points.map((point): Point => point.toArray()), radius, 0xffffff, 3, 'open').deleteAttribute('uv').deleteAttribute('color');
  return piece.setAttribute('radiusM', new BufferAttribute(new Float32Array(piece.getAttribute('position').count).fill(ftToM(radius)), 1));
}

/** 透明的塑膠：越靠邊越白（雨水往下流、看進去越斜），alpha 寫在頂點顏色裡。 */
function vinyl(piece: BufferGeometry): BufferGeometry {
  const positions = piece.getAttribute('position');
  const colors = new Float32Array(positions.count * 4);
  for (let index = 0; index < positions.count; index += 1) {
    const out = Math.hypot(positions.getX(index), positions.getZ(index)) / RADIUS;
    colors.set([1, 1, 1, 0.3 + 0.7 * out ** 5], index * 4);
  }
  return piece.setAttribute('color', new BufferAttribute(colors, 4));
}

/** 透明傘的材質：看得到後面的燈，邊上與水痕是白的。 */
export function createVinyl(lampsLit: boolean): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: 0xe4eaee, roughness: 0.16, transparent: true, opacity: lampsLit ? 0.29 : 0.25, side: DoubleSide, depthWrite: false, vertexColors: true, specularIntensity: 1,
  });
}

function umbrella({ parts, low }: Build, { umbrella: look, tilt }: Person, grip: Vector3): void {
  const clear = look === 'clear';
  const stand = new Matrix4().compose(grip, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(tilt[0], 1, tilt[1]).normalize()), new Vector3(1, 1, 1));
  const put = (piece: BufferGeometry): BufferGeometry => piece.applyMatrix4(stand);
  const [columns, rows] = low ? [1, 3] : [2, 5];
  const step = { near: 0.05, rim: 1 };
  for (let gore = 0; gore < RIBS; gore += 1) {
    const sheet = cloth(columns, rows, (u, v) => dome(gore, u, lerp(step.rim, step.near, v)), clear ? 0xffffff : look, !clear);
    if (clear) {
      parts.glass.push(put(vinyl(sheet)));
    } else {
      // 傘的裡面照不到路燈。
      const normals = sheet.getAttribute('normal');
      parts.trim.push(put(tinge(sheet, (_x, _y, _z, index) => (normals.getY(index) > 0 ? 1.15 : 0.5))));
    }
    const spine = low ? [0.05, 0.55, 1] : [0.05, 0.3, 0.55, 0.8, 1.03];
    const inside = (point: Vector3): Vector3 => point.multiply(new Vector3(0.985, 1, 0.985)).add(new Vector3(0, -0.02, 0));
    parts.wires.push(put(thread(spine.map((s) => inside(dome(gore, 0, s))), 0.0095)));
    if (!low) {
      parts.wires.push(put(thread([new Vector3(0, 1.36, 0), inside(dome(gore, 0, 0.52))], 0.008)));
    }
    if (clear && !low) {
      parts.wires.push(put(thread([0, 0.5, 1].map((u) => dome(gore, u, 1)), 0.011)));
    }
  }
  const [handle, sides] = [clear ? 0xd6d7d2 : 0x1b1a19, low ? 3 : 7];
  parts.trim.push(
    put(rod([0, 0.1, 0], [0, APEX + 0.02, 0], 0.021, 0.019, 0xb9bec0, low ? 3 : 5)),
    put(rod([0, APEX - 0.03, 0], [0, APEX + 0.2, 0], 0.06, 0.018, clear ? 0xd6d7d2 : 0x2a2a2b, low ? 4 : 6)),
    put(pipe(bent([[0, 0.22, 0], [0, -0.62, 0], [0, -0.62, 0.23], [0, -0.42, 0.23]], 0.115, low ? 1 : 4), 0.04, handle, sides)),
  );
  if (!low) {
    parts.trim.push(put(rod([0, 1.3, 0], [0, 1.42, 0], 0.045, 0.045, handle, 6)));
  }
}

// ── 手機與包包 ───────────────────────────────────────────────────────────

/** 手機：螢幕朝著臉。 */
function phone({ parts, options, low }: Build, { holds }: Person, wrist: Vector3): void {
  const put = (piece: BufferGeometry): BufferGeometry => piece.rotateX(1.05).rotateY(-holds * 0.14).translate(wrist.x + holds * 0.06, wrist.y + 0.36, wrist.z + 0.1);
  parts.enamel.push(put(solid(low ? 'low' : 'high')(-0.118, 0.118, -0.245, 0.245, 0, 0.032, 0.01, 0x1d1f24)));
  parts.inside.push(put(glowing(only(block(-0.106, 0.106, -0.23, 0.23, -0.022, 0, 0xffffff), 'back'), options.lampsLit ? [1.5, 1.9, 2.5] : [0.5, 0.56, 0.66])));
}

function bag({ parts, low }: Build, { bag: kind, bagColor: color = 0x26262a, holds, woman }: Person, wrist: Vector3): void {
  const far = -holds;
  const cord = (points: readonly Point[], radius: number, tone: number): BufferGeometry => pipe(low ? points : bent(points, 0.14, 2), radius, tone, low ? 3 : 5);
  if (kind === 'briefcase') {
    const [x, z, top] = [wrist.x, wrist.z + 0.04, wrist.y - 0.38];
    const box = solid(low ? 'low' : 'high');
    parts.enamel.push(box(x - 0.13, x + 0.13, top - 0.86, top, z - 0.58, z + 0.58, 0.035, color));
    parts.trim.push(cord([[x, top - 0.02, z - 0.2], [x, top + 0.23, z - 0.17], [x, top + 0.23, z + 0.17], [x, top - 0.02, z + 0.2]], 0.024, shade(color, 1.3)));
    if (!low) {
      const side = x + far * 0.13;
      parts.enamel.push(eased(Math.min(side, side + far * 0.035), Math.max(side, side + far * 0.035), top - 0.74, top - 0.22, z - 0.46, z + 0.46, 0.012, shade(color, 1.15)));
      parts.trim.push(...[-0.2, 0.2].map((at) => block(x - 0.05, x + 0.05, top, top + 0.02, z + at - 0.04, z + at + 0.04, 0xa8a49a)));
    }
  } else if (kind === 'paper') {
    // 紙袋：上寬下窄的方袋子，兩條繩子提著。
    const [x, z, top] = [wrist.x + far * 0.03, wrist.z + 0.03, wrist.y - 0.52];
    const sheet = eased(-0.19, 0.19, -1.02, 0, -0.42, 0.42, 0.012, color);
    parts.matte.push(tinge(sheet, (_x, y) => 0.88 + 0.12 * (1 + y)).translate(x, top, z));
    parts.matte.push(only(block(x - 0.196, x + 0.196, top - 0.66, top - 0.4, z - 0.426, z + 0.426, 0x8d2f3a), 'front', 'back', 'left', 'right'));
    for (const side of low ? [1] : [-1, 1]) {
      const [rim, held] = [x + side * 0.17, x + side * 0.02];
      parts.trim.push(cord([[rim, top - 0.02, z - 0.18], [held, top + 0.36, z - 0.05], [held, top + 0.36, z + 0.05], [rim, top - 0.02, z + 0.18]], 0.012, 0x6d5a44));
    }
  } else if (kind === 'shoulder') {
    // 掛在沒拿傘的肩膀上，夾在手臂後面。
    const [x, top] = [far * ((woman ? 0.43 : 0.53) + 0.13), 3.32];
    const box = solid(low ? 'low' : 'high');
    parts.enamel.push(box(x - 0.13, x + 0.13, top - 0.78, top, -0.66, 0.2, 0.05, color));
    parts.trim.push(cord([[x, top - 0.04, 0.08], [far * 0.42, 4.6, 0.12], [far * 0.36, 4.68, -0.1], [far * 0.42, 4.52, -0.36], [x, top - 0.04, -0.52]], 0.03, shade(color, 0.85)));
    if (!low) {
      const side = x + far * 0.13;
      parts.enamel.push(eased(Math.min(side, side + far * 0.03), Math.max(side, side + far * 0.03), top - 0.42, top + 0.01, -0.62, 0.16, 0.012, shade(color, 1.12)));
      parts.trim.push(block(Math.min(side, side + far * 0.05), Math.max(side, side + far * 0.05), top - 0.42, top - 0.33, -0.28, -0.18, 0xb59a55));
    }
  } else if (kind === 'backpack') {
    const box = solid(low ? 'low' : 'high');
    parts.trim.push(box(-0.46, 0.46, 3.02, 4.46, -0.86, -0.36, 0.1, color));
    if (!low) {
      parts.trim.push(box(-0.36, 0.36, 3.1, 3.72, -0.98, -0.84, 0.05, shade(color, 1.12)), block(-0.3, 0.3, 3.9, 3.93, -0.875, -0.858, 0x8f9496));
      for (const side of [-1, 1]) {
        const strap = ([[0.3, 4.34, -0.4], [0.32, 4.68, -0.06], [0.36, 4.38, 0.32], [0.42, 3.75, 0.36], [0.5, 3.3, -0.02], [0.42, 3.2, -0.4]] as const)
          .map(([x, y, z]): Point => [side * x, y, z]);
        parts.trim.push(cord(strap, 0.045, shade(color, 0.9)));
      }
    }
  }
}

/** 兩隻手拿著的東西。 */
export function belongings(build: Build, person: Person, { grip, other }: Hands): void {
  umbrella(build, person, grip);
  if (person.other === 'phone') {
    phone(build, person, other);
  }
  bag(build, person, other);
}
