// 回归：3 键高配版（老协议，双区灯光）保存到「配置列表」时，
//       第二个灯光模式（rgbMode2 / customColor2）必须一起存下来，
//       否则双击读取会显示「灯光关闭」。
// 说明：config-storage.js 依赖 localStorage，这里用内存 shim 顶替。
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const { addConfig, updateConfig, getConfigs } = await import('../src/services/config-storage.js');

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const keys = [{ mode: 1, keyCode: 4 }, { mode: 0 }, { mode: 0 }];
const color1 = { r: 255, g: 0, b: 0 };
const color2 = { r: 0, g: 255, b: 0 };

// ---- 1) 新增配置：第二路灯光要存 ----
const entry = addConfig({
  configName: '双灯光测试',
  keyboardId: '3KeyHigh',
  modelKey: '3KeyHigh',
  keyConfigs: keys,
  rgbMode: 8,          // 第一路：常亮
  rgbMode2: 12,        // 第二路：自定义颜色（原来会被丢掉）
  customColor: color1,
  customColor2: color2,
});
check('addConfig 保存 rgbMode2', entry.rgbMode2 === 12, String(entry.rgbMode2));
check('addConfig 保存 customColor2', JSON.stringify(entry.customColor2) === JSON.stringify(color2), JSON.stringify(entry.customColor2));
check('addConfig 仍然保存 rgbMode', entry.rgbMode === 8);

// 落盘后再取（模拟刷新页面）
const got = getConfigs('3KeyHigh').find((c) => c.id === entry.id);
check('落盘后 rgbMode2 还在', got?.rgbMode2 === 12, String(got?.rgbMode2));
check('落盘后 customColor2 还在', JSON.stringify(got?.customColor2) === JSON.stringify(color2));

// ---- 2) 更新配置：第二路灯光要能改 ----
const updated = updateConfig(entry.id, {
  configName: '双灯光测试',
  keyboardId: '3KeyHigh',
  modelKey: '3KeyHigh',
  keyConfigs: keys,
  rgbMode: 8,
  rgbMode2: 3,                     // 改成「流水」
  customColor: color1,
  customColor2: { r: 0, g: 0, b: 255 },
});
check('updateConfig 更新 rgbMode2', updated.rgbMode2 === 3, String(updated.rgbMode2));
check('updateConfig 更新 customColor2', updated.customColor2.b === 255, JSON.stringify(updated.customColor2));
const got2 = getConfigs('3KeyHigh').find((c) => c.id === entry.id);
check('更新落盘后仍是新值', got2?.rgbMode2 === 3 && got2?.customColor2.b === 255);

// ---- 3) 老配置（没有 rgbMode2 字段）不能崩，且默认 0 ----
const legacy = addConfig({
  configName: '老配置',
  keyboardId: '3KeyHigh',
  modelKey: '3KeyHigh',
  keyConfigs: keys,
  rgbMode: 5,
});
check('老配置 rgbMode2 默认 0', legacy.rgbMode2 === 0, String(legacy.rgbMode2));
check('老配置 customColor2 默认白色', legacy.customColor2?.r === 255 && legacy.customColor2?.g === 255 && legacy.customColor2?.b === 255);

// ---- 4) 只更新按键、不传灯光时，不能把已有第二路灯光清空 ----
const partial = updateConfig(entry.id, {
  configName: '双灯光测试',
  keyboardId: '3KeyHigh',
  modelKey: '3KeyHigh',
  keyConfigs: [{ mode: 1, keyCode: 5 }, { mode: 0 }, { mode: 0 }],
});
check('未传 rgbMode2 时保留原值', partial.rgbMode2 === 3, String(partial.rgbMode2));
check('未传 customColor2 时保留原值', partial.customColor2?.b === 255);

// ---- 5) 面板侧确实把两个字段传进来了 ----
import { readFileSync } from 'node:fs';
const panel = readFileSync('src/components/ConfigListPanel.jsx', 'utf8');
check('ConfigListPanel 保存时传 rgbMode2', /addConfig\(\{[^}]*rgbMode2/.test(panel));
check('ConfigListPanel 更新时传 rgbMode2', /updateConfig\(selectedId, \{[^}]*rgbMode2/.test(panel));
check('ConfigListPanel 读取时回填 rgbMode2', panel.includes('rgbMode2: cfg.rgbMode2 ?? 0'));
const page = readFileSync('src/components/KeyboardConfigurator.jsx', 'utf8');
check('老协议页把 rgbMode2 传给面板', /<ConfigListPanel[\s\S]{0,400}rgbMode2=\{rgbMode2\}/.test(page));
check('老协议页加载时恢复 rgbMode2', page.includes('if (loaded.rgbMode2 !== undefined) setRgbMode2(loaded.rgbMode2);'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
