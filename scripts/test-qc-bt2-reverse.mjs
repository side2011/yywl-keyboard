// 回归：2 键蓝牙无线款在快速配置里左右反了（网页正确）
// 期望：① 蓝牙款也能看到「左右互换」勾选框 ② 2 键蓝牙默认开启 ③ 读写两侧都翻转
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const ui = readFileSync('quick-config/src/App.jsx', 'utf8');

// ---- 1) 勾选框：蓝牙不再被排除 ----
check('勾选框不再排除蓝牙', !ui.includes("{proto !== 'bt' && (\n                <label"));
check('蓝牙有自己的说明文案', ui.includes("proto === 'bt' ? '（2 键蓝牙款默认开启；如与实物相反请取消勾选）'"));
check('勾选框提示两种款都覆盖', ui.includes('2 键新协议 / 2 键蓝牙款默认开启'));

// ---- 2) 默认值：2 键（新协议 / 蓝牙）默认开启 ----
check('按 2 键判断', ui.includes('const isTwoKey = (deviceInfo.keyCount || 0) === 2;'));
check('新协议或蓝牙都默认开启', ui.includes("const reverseByDefault = isTwoKey && (deviceInfo.protocol === 'new' || deviceInfo.protocol === 'bt');"));
check('仍然尊重本地记忆', ui.includes("if (saved === '1' || saved === '0')"));

// ---- 3) 读/写两侧都翻转 ----
check('orderKeys 定义（reverse 生效处）', ui.includes('const orderKeys = (arr) => (reverseSlots && Array.isArray(arr) ? [...arr].reverse() : arr);'));
const orderUses = (ui.match(/orderKeys\(/g) || []).length;
check('orderKeys 使用次数 >= 6（读+写多处）', orderUses >= 6, String(orderUses));
check('读取层后翻转', ui.includes('allConfigs.push(Array.isArray(configs) ? orderKeys(configs) : []);'));
check('单层读取后翻转', ui.includes('const ordered = Array.isArray(configs) ? orderKeys(configs) : [];'));
check('保存时翻转', ui.includes('await window.quickConfig.saveAll(orderKeys(layerCfgs), l);'));
check('自动下载时翻转', ui.includes('await window.quickConfig.saveAll(orderKeys(layers[l]), l);'));

// ---- 4) 逻辑推演 ----
const reverseBy = (proto, keyCount) => keyCount === 2 && (proto === 'new' || proto === 'bt');
check('2 键蓝牙 → 默认翻转', reverseBy('bt', 2) === true);
check('2 键新协议 → 默认翻转', reverseBy('new', 2) === true);
check('2 键老协议 → 不默认翻转', reverseBy('old', 2) === false);
check('6 键蓝牙 → 不翻转', reverseBy('bt', 6) === false);
check('1 键新协议 → 不翻转', reverseBy('new', 1) === false);

// 翻转后数组内容
const swap = (arr) => [...arr].reverse();
check('翻转 2 键：[A,B] → [B,A]', JSON.stringify(swap(['A', 'B'])) === JSON.stringify(['B', 'A']));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
