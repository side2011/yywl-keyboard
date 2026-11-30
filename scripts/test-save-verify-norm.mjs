// 回归：保存后回读校验的"配置指纹"必须按模式取，忽略旧模式残留字段
// 背景：4+1 旋钮款把默认"多媒体 音量-"改成"键盘 A"后，配置对象里还留着 mediaCode=234，
//       逐字段比较误报"键5/6/7 没保存上"（设备实际已写入）。
import { normSlotConfig as norm } from '../src/services/config-compare.js';
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

// ---------- 1) 真实误报场景 ----------
const want = { mode: 1, keyCode: 4, modifier: 0, mediaCode: [0, 234] }; // 键盘A + 残留 音量-(234)
const got = { mode: 1, keyCode: 4, modifier: 0, mediaCode: null };       // 设备回读
check('键盘模式忽略残留 mediaCode（原误报场景）', norm(want) === norm(got), `${norm(want)} vs ${norm(got)}`);
check('键盘指纹只含 修饰+键码', norm(want) === '1|0|4', norm(want));

// ---------- 2) 各模式只看自己的字段 ----------
check('多媒体只看媒体码', norm({ mode: 3, mediaCode: [0, 234], keyCode: 99 }) === '3|234');
check('多媒体无码 = 空', norm({ mode: 3, mediaCode: null }) === 'empty');
check('鼠标只看按钮/位移/滚轮', norm({ mode: 2, mouseButton: 1, mouseX: 5, keyCode: 77 }) === '2|1|5|0|0');
check('鼠标全零 = 空', norm({ mode: 2 }) === 'empty');
check('多键只看键数', norm({ mode: 4, multiKeys: [1, 2, 3], keyCode: 9 }) === 'multi|3');
check('宏只看步数', norm({ mode: 5, macroSteps: [{}, {}], keyCode: 9 }) === 'macro|2');
check('宏零步 = 空', norm({ mode: 5, macroSteps: [] }) === 'empty');
check('mode 0 = 空', norm({ mode: 0 }) === 'empty');
check('键盘只有修饰键不算空', norm({ mode: 1, modifier: 2 }) === '1|2|0');
check('键盘键码为 0 且无修饰 = 空', norm({ mode: 1 }) === 'empty');

// ---------- 3) 真实差异仍然要能检出来 ----------
check('键码不同 → 不同', norm({ mode: 1, keyCode: 4 }) !== norm({ mode: 1, keyCode: 5 }));
check('修饰不同 → 不同', norm({ mode: 1, keyCode: 4, modifier: 1 }) !== norm({ mode: 1, keyCode: 4 }));
check('媒体码不同 → 不同', norm({ mode: 3, mediaCode: [0, 234] }) !== norm({ mode: 3, mediaCode: [0, 233] }));
check('宏步数不同 → 不同', norm({ mode: 5, macroSteps: [{}, {}] }) !== norm({ mode: 5, macroSteps: [{}] }));
check('空 vs 非空 → 不同', norm({ mode: 0 }) !== norm({ mode: 1, keyCode: 4 }));

// ---------- 4) 组件确实用共享指纹 + 切模式清残留 ----------
const ui = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
check('组件导入 normSlotConfig', ui.includes("import { normSlotConfig } from '../services/config-compare.js';"));
check('校验使用 const norm = normSlotConfig', ui.includes('const norm = normSlotConfig;'));
check('不再有内联旧指纹', !ui.includes("return m + '|' + mod + '|' + keyCode + '|' + media;"));
check('切换模式清 mediaCode', ui.includes('mediaCode: null,'));
check('切换模式保留宏步骤/多键', ui.includes('...old,') && ui.includes('keyCode: 0, modifier: 0,'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
