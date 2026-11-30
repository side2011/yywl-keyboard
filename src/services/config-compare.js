/**
 * 保存后回读校验用的「配置指纹」。
 *
 * 为什么需要它：保存时只有"当前模式"用到的字段会被写进设备，
 * 但界面里的配置对象可能残留上一个模式的字段（例如把默认的"多媒体 音量-"
 * 改成"键盘 A"后，mediaCode 还留着 234），直接逐字段比较就会误报"没保存上"。
 *
 * 所以按模式取指纹：只比较该模式真正写进设备的字段。
 */

export const KEY_MODE_LOCAL = { KEYBOARD: 1, MOUSE: 2, MEDIA: 3, MULTI: 4, MACRO: 5 };

export function normSlotConfig(c) {
  const cfg = c || {};
  const m = cfg.mode || 0;
  const steps = Array.isArray(cfg.macroSteps) ? cfg.macroSteps.length : 0;
  const multi = Array.isArray(cfg.multiKeys) ? cfg.multiKeys.length : 0;
  const keyCode = cfg.keyCode || 0;
  const mod = cfg.modifier || 0;
  const media = (cfg.mediaCode && cfg.mediaCode[1]) || 0;

  if (m === 0) return 'empty';
  // 键盘：只看 修饰键 + 键码（mediaCode/mouse 等残留不影响）
  if (m === 1) return (keyCode || mod) ? `1|${mod}|${keyCode}` : 'empty';
  // 鼠标：只看按钮/位移/滚轮
  if (m === 2) {
    const b = cfg.mouseButton || 0;
    const x = cfg.mouseX || 0;
    const y = cfg.mouseY || 0;
    const sc = cfg.mouseScroll || 0;
    return (b || x || y || sc) ? `2|${b}|${x}|${y}|${sc}` : 'empty';
  }
  // 多媒体：只看媒体码
  if (m === 3) return media ? `3|${media}` : 'empty';
  // 多键合一：只看键数
  if (m === 4) return multi ? `multi|${multi}` : 'empty';
  // 宏：只看步数（一步都没有 = 保存时会被清掉，算空）
  if (m === 5) return steps ? `macro|${steps}` : 'empty';
  return String(m);
}
