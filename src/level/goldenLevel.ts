// 樣板關：新的基地、光線、鏡頭與過關畫面先只用在 1-1（docs/web-golden-plan.md）。
// 使用者同意之後同一套推到其他關，這個檔就拿掉。

/** 這一關是不是樣板關。 */
export function isGoldenLevel(level: { readonly id?: string | undefined } | undefined): boolean {
  return level?.id === 'w1_l01';
}
