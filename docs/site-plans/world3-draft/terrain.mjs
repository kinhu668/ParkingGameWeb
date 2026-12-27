// 草稿用的地形：坡道頭尾各有一段一半坡度的緩和段；可以有好幾條坡道。單位英尺進、公尺出（跟遊戲的 Terrain 同一個介面）。
const FT = 0.3048;
/** 坡道的縱剖面：d = 離坡道底多遠（ft）→ [高度 ft, 坡度]。 */
export function profile({ length, rise, ease }) {
  const s = rise / (length - ease);
  return (d) => d <= 0 ? [0, 0] : d < ease ? [(s / 2) * d, s / 2] : d < length - ease ? [(s / 2) * ease + s * (d - ease), s] : d < length ? [rise - (s / 2) * (length - d), s / 2] : [rise, 0];
}
export const grade = ({ length, rise, ease }) => rise / (length - ease);
/** ramps: [{ x0, x1, top, bottom, ease }]（z；bottom > top：往北爬），edge：上半層從哪條 z 線往北。 */
export function decks({ rise, edge, ramps }) {
  const rs = ramps.map((r) => ({ ...r, at: profile({ length: r.bottom - r.top, rise, ease: r.ease }) }));
  const look = (x, z) => { for (const r of rs) if (x >= r.x0 && x <= r.x1 && z > r.top && z < r.bottom) return r.at(r.bottom - z); return [z <= edge ? rise : 0, 0]; };
  const main = rs[0];
  const over = (z) => main.at(main.bottom - z);
  return { heightAt: (x, z) => look(x / FT, z / FT)[0] * FT, gradientAt: (x, z) => ({ x: 0, z: -look(x / FT, z / FT)[1] }),
    split: { ramp: null, ground: null, overhead: { cutsX: [], cutsZ: [], heightAt: (_x, z) => over(z / FT)[0] * FT, gradientAt: (_x, z) => ({ x: 0, z: -over(z / FT)[1] }) } } };
}
