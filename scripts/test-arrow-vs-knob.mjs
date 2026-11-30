// 回归测试：4+1 旋钮款不能被误判成「方向键」
import { readFileSync } from 'node:fs';

let pass = 0;
let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const ui = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');

// ---- 1) 判定逻辑：方向键必须 encoderCount === 0 ----
check('抽出 encoderCount', ui.includes('const encoderCount = Math.max(0, Math.min(deviceInfo?.encoderCount || 0, 8));'));
check('方向键判定要求 encoderCount === 0', /const isArrowKeys = deviceInfo\?\.keyCount === 4 && encoderCount === 0 &&/.test(ui));
check('仍保留 modelName 含 Arrow 的判定', ui.includes("/arrow/i.test(deviceInfo.modelName)"));
check('仍保留 layoutId === 1 兜底', ui.includes('deviceInfo?.layoutId === 1'));

// ---- 2) 顶部徽标：带旋钮显示「N 键 + M 旋钮」----
check('徽标显示旋钮数量', ui.includes("` + ${encoderCount} ${t('旋钮')}`"));

// ---- 3) 带旋钮时给提示（旋钮槽位未接入）----
check('旋钮槽位不符时有提示（探测成功则不显示）', ui.includes('检测到 {n} 个旋钮，但槽位序号和预期不符'));

// ---- 4) 用真实设备日志的 DEV_INFO 验证判定结果 ----
// 设备 A（4+1 旋钮）: 0b 00 00 07 04 01 00 01 01 01 01  → keyCount=4 enc=1 layoutId=1
// 设备 B（方向键）  : keyCount=4 enc=0 layoutId=1
const decide = (keyCount, encoderCount, layoutId, modelName) =>
  keyCount === 4 && encoderCount === 0 && ((typeof modelName === 'string' && /arrow/i.test(modelName)) || layoutId === 1);

check('4+1 旋钮款（enc=1/layoutId=1）不判方向键', decide(4, 1, 1, '') === false);
check('方向键款（enc=0/layoutId=1）仍判方向键', decide(4, 0, 1, '') === true);
check('方向键款（modelName 含 Arrow）仍判方向键', decide(4, 0, 0, 'Arrow Keys') === true);
check('4 键普通款（enc=0/layoutId=0）不判方向键', decide(4, 0, 0, '') === false);

// ---- 5) 英文 ----
const i18n = readFileSync('src/i18n.js', 'utf8');
check('英文：旋钮', i18n.includes("'旋钮': 'Knob'"));
check('英文：旋钮未接入提示', i18n.includes("'检测到 {n} 个旋钮：新协议页暂只配置 {k} 个按键，旋钮槽位还没接入（读写序号待确认）。':"));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
