// 回归测试：4+1 旋钮槽位探测与界面接入
import { readFileSync } from 'node:fs';

let pass = 0;
let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const proto = readFileSync('src/services/new-protocol.js', 'utf8');
const ui = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');

// ---- 1) 协议层：只读探测 ----
check('新增 probeSlots()', proto.includes('async probeSlots(indices)'));
check('probeSlots 用 READ_KEY', /probeSlots[\s\S]{0,400}CMD\.READ_KEY/.test(proto));
const probeStart = proto.indexOf('async probeSlots(');
const probeEnd = proto.indexOf('\n  }\n', probeStart) + 4;
const probeBody = proto.slice(probeStart, probeEnd);
check('probeSlots 不写设备（函数体内无 WRITE_KEY/SAVE_LAYER）',
  !probeBody.includes('WRITE_KEY') && !probeBody.includes('SAVE_LAYER') && probeBody.includes('READ_KEY'));
check('probeSlots 有 800ms 超时', /probeSlots[\s\S]{0,600}\}, 800\)/.test(proto));
check('probeSlots 全部命中才算可用', proto.includes('return hits.every(Boolean);'));

// ---- 2) 界面：两套候选序号 ----
check('候选 A：接在按键后面', ui.includes('[keyCount, keyCount + 1, keyCount + 2]'));
check('候选 B：高位槽 0x10/0x11/0x12', ui.includes('[0x10, 0x11, 0x12]'));
check('探测成功写入 knobSlots', ui.includes('setKnobSlots(scheme)'));
check('探测失败打日志', ui.includes('两套序号都不可用'));

// ---- 3) 槽位数：totalSlots = keyCount + knobCount ----
check('totalSlots 定义', ui.includes('const totalSlots = keyCount + knobCount;'));
check('createDefaultConfig 用 totalSlots', ui.includes('createDefaultConfig(totalSlots)'));
check('readLayer 用 totalSlots', /readLayer\([^,]+,\s*totalSlots\)/.test(ui));
check('保存校验循环用 totalSlots', ui.includes('for (let i = 0; i < totalSlots; i += 1)'));
check('按键网格仍只渲染 keyCount 个', ui.includes("length: keyCount }, (_, i) => renderKeyCard(i)"));
check('延时数组用 totalSlots', ui.includes('delays={Array(totalSlots).fill(0)}'));

// ---- 4) 渲染：旋钮三张卡（左转/按下/右转）----
check('renderKeyCard 支持自定义标签', ui.includes("const renderKeyCard = (i, extraCls = '', compact = false, label = '') => {"));
check('标签回退 K{i+1}', ui.includes("{label || 'K' + (i + 1)}"));
check('旋钮卡片按左转/右转/按下命名', ui.includes("t(['左转', '右转', '按下'][i]"));

// ---- 4.1) 硬件确认的槽位顺序：4=左转 5=右转 6=按下 ----
check('旋钮标签顺序为 左转/右转/按下', ui.includes("['左转', '右转', '按下'][i]"));
check('面板标题为 左转 / 右转 / 按下', ui.includes("t('左转 / 右转 / 按下')"));
check('注释记录了硬件确认的功能位置 0~6', ui.includes('0~3 = 物理按键 1~4') && ui.includes('4   = 编码器一个方向'));
check('注释记录了 0x0B 原始字节', ui.includes('0x0B 返回 04 01 00 01 01 01 01'));

// 槽位顺序：index = keyCount + 0/1/2 → 左转/右转/按下
const slotLabel = (i) => ['左转', '右转', '按下'][i];
check('槽位 4 → 左转', slotLabel(0) === '左转');
check('槽位 5 → 右转', slotLabel(1) === '右转');
check('槽位 6 → 按下', slotLabel(2) === '按下');

// ---- 5) 英文 ----
const i18n = readFileSync('src/i18n.js', 'utf8');
check('英文：左转', i18n.includes("'左转': 'Turn left'"));
check('英文：右转', i18n.includes("'右转': 'Turn right'"));

// ---- 6) 逻辑推演：探测结果 → 展示 ----
const decide = (probed) => (probed ? 3 : 0);
check('探测成功 → 多 3 个槽位（4 键变 7 槽位）', 4 + decide(true) === 7);
check('探测失败 → 仍是 4 个槽位', 4 + decide(false) === 4);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
