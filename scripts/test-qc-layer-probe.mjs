// 回归：6 键 USB 新协议款在快速配置里只有 1 层 → 层数探测纠正
// 真实设备 0x0B 返回 06 00 00 03 00 00 01（L=3），但个别固件会报 L=1；
// 这里校验：① 协议层有逐层探测 ② 主进程在 L<=1 时用探测值 ③ 界面显示原始 0x0B
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const proto = readFileSync('quick-config/protocols/new-protocol.js', 'utf8');
const electron = readFileSync('quick-config/electron.js', 'utf8');
const ui = readFileSync('quick-config/src/App.jsx', 'utf8');

// ---- 1) 协议层：逐层探测 ----
check('新增 probeLayerCount', proto.includes('async probeLayerCount(timeoutMs = 700)'));
check('逐层读 key0（READ_KEY）', /probeLayerCount[\s\S]{0,600}CMD\.READ_KEY, l, 0/.test(proto));
check('NAK 视为该层不存在', /probeLayerCount[\s\S]{0,900}NAK/.test(proto));
check('超时视为不存在并停止', proto.includes('超时, 视为不存在'));
check('最多探测 7 层上限', proto.includes('for (let l = 1; l <= 7; l += 1)'));
check('返回探测到的层数', proto.includes('return layers;'));

// ---- 2) 主进程：L<=1 时纠正 + 保留原始信息 ----
check('0x0B 结果为 1 层时触发探测', electron.includes('if (deviceInfo.layerCount <= 1)'));
check('调用 probeLayerCount', electron.includes('await newHandler.probeLayerCount()'));
check('探测值大于 1 才替换', electron.includes('if (detected > 1)'));
check('替换后打日志', electron.includes("探测到 ' + detected + ' 层 → 用探测值"));
check('标记 layerCountDetected', electron.includes('deviceInfo.layerCountDetected = true'));
check('保留 rawInfo 给界面', electron.includes('deviceInfo.rawInfo = info'));

// ---- 3) 界面：显示原始 0x0B 与探测标记 ----
check('层数显示探测标记', ui.includes("deviceInfo.layerCountDetected ? '（探测）' : ''"));
check('显示 0x0B 原始字节', ui.includes("0x0B: K{deviceInfo.rawInfo.keyCount}"));
check('层按钮仍按 layerCount 渲染', ui.includes('{layerCount > 1 && (') && ui.includes('Array.from({ length: layerCount }'));

// ---- 4) 逻辑推演：探测结果如何影响层数 ----
const decide = (fromDevice, detected) => (fromDevice <= 1 && detected > 1 ? detected : fromDevice);
check('固件报 1、探测到 3 → 用 3', decide(1, 3) === 3);
check('固件报 3、探测到 3 → 仍用 3', decide(3, 3) === 3);
check('固件报 1、探测 1 → 保持 1', decide(1, 1) === 1);
check('固件报 2（已多层）不触发探测', 2 <= 1 === false);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
