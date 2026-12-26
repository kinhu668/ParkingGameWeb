// 晚上的基地光（docs/web-rollout-plan.md §8.1）：發光的面與擋光的盒子。單位是英尺（關卡的座標，北是 −Z，y = 0 是柏油）。

/** 一片發光的面：燈管、燈罩、招牌、櫥窗、車頭燈。畫燈具的模型自己列出來（props/siteBuildings.ts），兩邊才對得起來。 */
export interface LightPanel {
  /** 中心。 */
  readonly at: readonly [x: number, y: number, z: number];
  /** 往哪裡照：朝下、朝上、四面八方，或水平的方向（度；0 = 北、90 = 東）。 */
  readonly facing: 'down' | 'up' | 'all' | number;
  /** 水平的那一種是 [寬, 高]；其他是 [東西, 南北]。 */
  readonly size: readonly [number, number];
  readonly color: number;
  /** 正前方 10 ft 的照度（白天的太陽大約是 4）。 */
  readonly strength: number;
  /** 光有多集中：偏離正前方的餘弦的次方。不給 = 1，越小越散，車頭燈大約 12。 */
  readonly focus?: number;
}
