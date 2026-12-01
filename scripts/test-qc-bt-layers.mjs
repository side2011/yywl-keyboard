// 回归：三层蓝牙款在快速配置里只处理 1 层（读取/保存/配置下载都只下第 1 层）
// 根因：蓝牙 0xFB 不返回层数，quick-config 原来用 isV10 ? 3 : 1 兜底 → 3 层款被当成 1 层
// 期望：按网页版同一张"键数表"判定层数（1/6/9/16 键 = 3 层；2/3/4/5 键 = 1 层），
//       表里没有的键数才去设备上探测。
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const electron = readFileSync('quick-config/electron.js', 'utf8');
const bt = readFileSync('quick-config/protocols/bt-protocol.js', 'utf8');
const ui = readFileSync('quick-config/src/App.jsx', 'utf8');
const webBt = readFileSync('src/components/BtConfigurator.jsx', 'utf8');

// ---- 1) 表与网页一致 ----
check('quick-config 里有 3 层键数表', electron.includes('const BT_3LAYER_KEYCOUNTS = [1, 6, 9, 16];'));
check('quick-config 里有 1 层键数表', electron.includes('const BT_1LAYER_KEYCOUNTS = [2, 3, 4, 5];'));
check('网页同一张 3 层表', webBt.includes('const BT_3LAYER_KEYCOUNTS = [1, 6, 9, 16];'));
check('网页同一张 1 层表', webBt.includes('const BT_1LAYER_KEYCOUNTS = [2, 3, 4, 5];'));

// ---- 2) buildDeviceInfo('bt') 用表决定层数 ----
check('蓝牙层数改为查表', electron.includes('if (BT_3LAYER_KEYCOUNTS.includes(kc)) return 3;'));
check('1 层键数返回 1', electron.includes('if (BT_1LAYER_KEYCOUNTS.includes(kc)) return 1;'));
check('未知键数才用固件值/V10 兜底', electron.includes('return Math.min(Math.max(info.layerCount ?? (isV10 ? 3 : 1), 1), 16);'));
check('标记 layerCountKnown', electron.includes('layerCountKnown:'));

// ---- 3) 未知键数：连上后探测 ----
check('BT 新增 probeLayer', bt.includes('async probeLayer(layer /* 0 = 第1层 */)'));
check('probeLayer 用 0xFA 且校验层号', bt.includes("x[0] === 0xFA && x[2] === l"));
check('未知键数且只有 1 层才探测', electron.includes('!deviceInfo.layerCountKnown && deviceInfo.layerCount <= 1'));
check('探测到多层才替换', electron.includes('if (detected > 1)') && electron.includes('deviceInfo.layerCountDetected = true;'));

// ---- 4) UI：层数/层按钮/下载都跟随 layerCount ----
check('界面显示层数（含探测标记）', ui.includes("deviceInfo.layerCountDetected ? '（探测）' : ''"));
check('层按钮按 layerCount 渲染', ui.includes('{layerCount > 1 && (') && ui.includes('Array.from({ length: layerCount }'));
check('自动读取按 info.layerCount 循环', ui.includes('const lc = Math.min(Math.max(info.layerCount || 1, 1), 16);'));
check('下载到键盘按缓存层数循环', ui.includes('const totalLayers = cached.length || 1;'));
check('配置下载按 min(配置层,设备层) 循环', ui.includes('for (let l = writeLayers - 1; l >= 0; l--)'));
check('自动下载按 writeLayers 循环', ui.includes('for (let l = writeLayers - 1; l >= 0; l--)'));

// ---- 4.1) 配置层数 < 设备层数时必须告警 ----
check('配置下载按 min(配置层, 设备层) 截断', ui.includes('const writeLayers = Math.min(cfg.layers.length, devLayers);'));
check('配置层数少时明确告警', ui.includes('该配置只存了 ') && ui.includes('其余层不会被修改'));
check('配置层数多时也提示', ui.includes('只写前 '));
check('自动下载同样截断', ui.includes('const writeLayers = Math.min(layers.length, devLayers);'));
check('自动下载层数少时告警', ui.includes('其余层未下发'));

// ---- 5) 逻辑推演（与网页同一张表）----
const THREE = [1, 6, 9, 16]; const ONE = [2, 3, 4, 5];
const layersFor = (kc) => (THREE.includes(kc) ? 3 : ONE.includes(kc) ? 1 : 'unknown');
check('6 键蓝牙 → 3 层', layersFor(6) === 3);
check('6+1 旋钮（键数 6）→ 3 层', layersFor(6) === 3);
check('9 键蓝牙 → 3 层', layersFor(9) === 3);
check('16 键蓝牙 → 3 层', layersFor(16) === 3);
check('单键蓝牙 → 3 层', layersFor(1) === 3);
check('2 键蓝牙 → 1 层', layersFor(2) === 1);
check('4+1 旋钮（键数 4）→ 1 层', layersFor(4) === 1);
check('12 键（未登记）→ 交给探测', layersFor(12) === 'unknown');

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
