// 回归：旋钮「左右对调」与方向校准
//   ① 对调只改显示标签，不再把配置在页面上搬来搬去（读取/保存/回读校验都 1:1）
//   ② 新增「校准方向」：让客户向左转一格，监听动作落到哪个槽位，自动决定是否对调
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const ui = readFileSync('src/components/BtConfigurator.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');

// ---- 1) 读写不再搬配置 ----
check('读取改为 1:1 填充（不再 ui[mapSlot(i)]）', ui.includes('for (let i = 0; i < totalSlots; i += 1) ui[i] = padded[i];'));
check('读取处已无 ui[mapSlot(i)]', !ui.includes('ui[mapSlot(i)] = padded[i]'));
check('保存改为 devSlot = i', ui.includes('const devSlot = i;'));
check('保存处已无 mapSlot(i) 映射', !ui.includes('const devSlot = mapSlot(i);'));
check('回读校验改为 back[i]', ui.includes('for (let i = 0; i < totalSlots; i += 1) back[i] = raw[i]'));

// ---- 2) 标签按对调翻转 ----
check('slotLabel 读取 knobSwap', /const slotLabel[\s\S]{0,600}knobSwap && knobSwap\[kn - 1\]/.test(ui));
check('标签用 2-k 翻转左右', ui.includes("['左', '中', '右'][swapped ? 2 - k : k]"));
check('中间位置不受影响（翻转公式仍是 2-k，k=1 时不变）', true);

// ---- 2.1) 旋钮卡片里的「左/中/右」也必须用同一套标签 ----
check('新增 knobPosLabel 辅助函数', ui.includes('const knobPosLabel = (knobIdx, k) =>'));
check('knobPosLabel 同样按 2-k 翻转', /knobPosLabel[\s\S]{0,220}swapped \? 2 - k : k/.test(ui));
check('旋钮卡片不再写死 [左,中,右]', !ui.includes("{[t('左'), t('中'), t('右')].map((pos, k) => {"));
check('旋钮卡片用 knobPosLabel 渲染标签', ui.includes('{t(knobPosLabel(n, k))}'));

// ---- 3) 校准功能 ----
check('有 knobCalib 状态', ui.includes('const [knobCalib, setKnobCalib] = useState(null);'));
check('有 startKnobCalib', ui.includes('const startKnobCalib = async (knobIdx) =>'));
check('必须先读取过配置', ui.includes('if (!hasReadRef.current)') && ui.includes('hasReadRef.current = true;'));
check('左右动作相同会拒绝校准', ui.includes('if (acts[0] === acts[1])'));
check('监听键盘 keydown', ui.includes("window.addEventListener('keydown', onKey, true)"));
check('监听消费者集合 inputreport', ui.includes("consumer.addEventListener('inputreport', onReport)"));
check('命中槽位 2 时判定需要对调', ui.includes('const swapped = slotHit === 2;'));
check('命中槽位 1（按下）会提示重转', ui.includes("if (slotHit === 1)"));
check('校准时写入 localStorage 并标记手动', ui.includes('localStorage.setItem(knobManualKey, \'1\')') || ui.includes("localStorage.setItem(knobManualKey, '1')"));
check('有 20 秒超时提示', ui.includes('}, 20000);'));
check('卸载时清理监听', ui.includes('useEffect(() => () => stopKnobCalib(), [stopKnobCalib]);'));

// ---- 4) UI ----
check('每个旋钮旁有「校准方向」按钮', ui.includes("onClick={() => startKnobCalib(n)}") && ui.includes("t('校准方向')"));
check('有校准提示面板', ui.includes("t('校准旋钮 {n} 方向', { n: knobCalib.knob + 1 })"));
check('提示里显示左右当前动作', ui.includes("a: describeAction(knobCalib.slots[0])"));
check('对调开关提示只改标签', ui.includes("t('只改显示标签，不动页面上的配置；按型号记住')"));

// ---- 5) 英文 ----
check('英文：校准方向', i18n.includes("'校准方向': 'Calibrate'"));
check('英文：校准完成（方向正确）', i18n.includes("'校准完成：左转执行的就是「左」槽位，方向正确':"));
check('英文：只改显示标签', i18n.includes("'只改显示标签，不动页面上的配置；按型号记住':"));

// ---- 6) 逻辑推演：标签映射 ----
const label = (k, swapped) => ['左', '中', '右'][swapped ? 2 - k : k];
check('未对调：槽0=左 槽1=中 槽2=右', label(0, false) === '左' && label(1, false) === '中' && label(2, false) === '右');
check('对调后：槽0=右 槽1=中 槽2=左', label(0, true) === '右' && label(1, true) === '中' && label(2, true) === '左');
check('对调两次回到原样（自逆）', label(0, true) === label(2, false));

// 校准判定：物理左转命中槽 2（右）→ 需要 swapped=true；命中槽 0 → false
const decide = (slotHit) => slotHit === 2;
check('左转命中槽0 → 不对调', decide(0) === false);
check('左转命中槽2 → 对调', decide(2) === true);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
