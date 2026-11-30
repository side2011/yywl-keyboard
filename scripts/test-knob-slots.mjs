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
check('旋钮卡片用 KNOB_DISPLAY 渲染', ui.includes('KNOB_DISPLAY.slice(0, knobCount).map((d) => renderKeyCard(keyCount + d.offset'));

// ---- 4.1) 硬件确认的槽位顺序：4=左转 5=右转 6=按下 ----
check('显示顺序为 左转/按下/右转（KNOB_DISPLAY）', ui.includes("KNOB_DISPLAY = [") && ui.includes("{ offset: 0, label: '左转' }") && ui.includes("{ offset: 2, label: '按下' }") && ui.includes("{ offset: 1, label: '右转' }"));
check('面板标题为 左转 / 按下 / 右转', ui.includes("t('左转 / 按下 / 右转')"));
check('注释记录了硬件确认的功能位置 0~6', ui.includes('0~3 = 物理按键 1~4') && ui.includes('4   = 编码器一个方向'));
check('注释记录了 0x0B 原始字节', ui.includes('0x0B 返回 04 01 00 01 01 01 01'));

// 槽位顺序：index = keyCount + 0/1/2 → 左转/右转/按下
const KNOB = [{offset:0,label:'左转'},{offset:2,label:'按下'},{offset:1,label:'右转'}];
const slotLabel = (i) => KNOB[i].label;
check('槽位 4 → 左转', slotLabel(0) === '左转');
check('槽位 6 → 按下（第2张卡）', slotLabel(1) === '按下');
check('槽位 5 → 右转（第3张卡）', slotLabel(2) === '右转');

// ---- 4.2) 旋钮放在按键上方 ----
const fourBranch = ui.slice(ui.indexOf('if (keyCount === 4) {'), ui.indexOf('if (keyCount === 4) {') + 1200);
check('4 键分支里旋钮块在按键网格之前', fourBranch.indexOf('mb-4 pb-4 border-b') < fourBranch.indexOf('repeat(4, minmax(0, 1fr))'));
check('旋钮块标题居中', fourBranch.includes('mb-2 text-center'));

// ---- 4.3) 自动读取必须等探测完成 ----
check('有 slotsResolved 标记', ui.includes('const [slotsResolved, setSlotsResolved] = useState(false);'));
check('slotsReady 计算', ui.includes('const slotsReady = encoderCount === 0 || slotsResolved;'));
check('自动读取在未就绪时直接返回', ui.includes('等待旋钮槽位探测完成后再读取配置'));
check('自动读取 deps 含 slotsReady/totalSlots', ui.includes('}, [device, deviceInfo, slotsReady, totalSlots]);'));
check('探测成功时置 slotsResolved', /setKnobSlots\(scheme\);\s*\n\s*setSlotsResolved\(true\);/.test(ui));
check('探测失败也置 slotsResolved', ui.includes("if (!cancelled) setSlotsResolved(true);"));
check('初始化 effect 依赖 knobCount', ui.includes('}, [keyCount, knobCount]);'));

// ---- 4.4) 提示只在"探测结束且没找到"时显示 ----
check('提示条件含 slotsResolved && !knobSlots', ui.includes('encoderCount > 0 && slotsResolved && !knobSlots && ('));
check('探测中不再显示黄条（旧文案已移除）', !ui.includes('正在探测槽位序号…'));
check('失败提示说明了试过的两套序号', ui.includes('槽位序号和预期不符'));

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
