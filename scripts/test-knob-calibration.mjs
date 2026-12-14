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

// ---- 1) 读写按对调映射：界面按物理方向排列（3 2 1 → 1 2 3）----
check('读取按 mapSlot 映射', ui.includes('ui[mapSlot(i)] = padded[i]'));
check('保存按 mapSlot 映射', ui.includes('const devSlot = mapSlot(i);'));
check('回读校验按 mapSlot 映射', ui.includes('back[mapSlot(i)] = raw[i]'));
check('不再有 1:1 的读取写法', !ui.includes('for (let i = 0; i < totalSlots; i += 1) ui[i] = padded[i];'));

// ---- 2) 标签固定为物理位置 ----
check('knobPosLabel 固定返回 左/中/右', ui.includes("const knobPosLabel = (knobIdx, k) => ['左', '中', '右'][k];"));
check('slotLabel 不再按 swap 翻标签', !/slotLabel[\s\S]{0,300}swapped \? 2 - k : k/.test(ui));
check('旋钮卡片用 knobPosLabel 渲染', ui.includes('{t(knobPosLabel(n, k))}'));

// ---- 2.1) 切换/校准后立即重排 ----
check('有 reorderKnobInMemory', ui.includes('const reorderKnobInMemory = (knobIdx) =>'));
check('重排交换该旋钮的首尾两格', /const a = keyCount \+ knobIdx \* 3;[\s\S]{0,200}const b = a \+ 2;/.test(ui));
check('toggle 里调用重排', /try \{ localStorage.setItem\(knobSwapKey, JSON.stringify\(arr\)\); \} catch \{ \/\* 忽略 \*\/ \}\n    reorderKnobInMemory\(n\)/.test(ui));
check('校准里也调用重排（仅状态变化时）', ui.includes('if (swapped !== wasSwapped) reorderKnobInMemory(knobIdx);'));
check('对调开关文案说明会重排', ui.includes('界面顺序会跟着对调'));

// ---- 3) 校准功能（两阶段：先左后右，避免来回跳）----
check('有 knobCalib 状态', ui.includes('const [knobCalib, setKnobCalib] = useState(null);'));
check('有 startKnobCalib', ui.includes('const startKnobCalib = async (knobIdx) =>'));
check('必须先读取过配置', ui.includes('if (!hasReadRef.current)') && ui.includes('hasReadRef.current = true;'));
check('左右动作相同会拒绝校准', ui.includes('if (acts[0] === acts[1])'));
check('记录校准开始时的对调状态', ui.includes('const swapAtStart = !!(knobSwap && knobSwap[knobIdx]);'));
check('两阶段：hits 记录 left/right', ui.includes('const hits = { left: null, right: null };') && ui.includes("let phase = 'left';"));
check('换算设备槽位用 swapAtStart', ui.includes('const toDevice = (p) => (swapAtStart ? 2 - p : p);'));
check('按设备槽位决定 swap（不是界面槽位）', ui.includes('const leftDev = toDevice(hits.left);') && ui.includes('const swapped = leftDev === 2;'));
check('只有映射真变才重排（防抖动）', ui.includes('if (swapped !== wasSwapped) reorderKnobInMemory(knobIdx);'));
check('两次相同动作会提示重转', ui.includes('两次转到的还是同一个功能'));
check('按下槽位会提示只转不按', ui.includes('检测到「按下」了，请只转动一格（不要按下）'));
check('监听键盘 keydown', ui.includes("window.addEventListener('keydown', onKey, true)"));
check('监听消费者集合 inputreport', ui.includes("consumer.addEventListener('inputreport', onReport)"));
check('20 秒超时', ui.includes('}, 20000);'));
check('卸载时清理监听', ui.includes('useEffect(() => () => stopKnobCalib(), [stopKnobCalib]);'));

// ---- 4) UI ----
check('每个旋钮旁有「校准方向」按钮', ui.includes("onClick={() => startKnobCalib(n)}") && ui.includes("t('校准方向')"));
check('有校准提示面板', ui.includes("t('校准旋钮 {n} 方向', { n: knobCalib.knob + 1 })"));
check('提示里显示左右当前动作', ui.includes("a: describeAction(knobCalib.slots[0])"));
check('对调开关提示说明会重排', ui.includes("t('勾选后界面顺序会按物理方向重排；按型号记住')"));

// ---- 5) 英文 ----
check('英文：校准方向', i18n.includes("'校准方向': 'Calibrate'"));
check('英文：校准完成（方向正确）', i18n.includes("'校准完成：左转执行的就是「左」槽位，方向正确':"));
check('英文：只改显示标签', i18n.includes("'只改显示标签，不动页面上的配置；按型号记住':"));

// ---- 5.1) 振荡回归：同一物理方向连续校准，swap 必须稳定 ----
// 模拟：设备 d=[3,2,1]，物理左转执行 d[2]（键盘1）
const calibrate = (swapAtStart, leftUiHit) => {
  const toDevice = (p) => (swapAtStart ? 2 - p : p);
  const leftDev = toDevice(leftUiHit);
  return leftDev === 2;
};
// 第 1 次：swap=false，界面=[3,2,1]，左转命中界面2（键盘1）
check('第1次校准 → swap=true', calibrate(false, 2) === true);
// 第 2 次：swap=true，界面已重排=[1,2,3]，左转命中界面0（键盘1）
check('第2次校准 → 仍是 swap=true（不来回跳）', calibrate(true, 0) === true);
// 第 3 次同样稳定
check('第3次校准 → 仍 true', calibrate(true, 0) === true);
// 反向场景：物理左转执行设备第1格
check('方向本来就对：第1次 → false', calibrate(false, 0) === false);
check('方向本来就对：第2次仍 false', calibrate(false, 0) === false);

// ---- 6) 逻辑推演：标签映射 ----
const label = (k) => ['左', '中', '右'][k];
check('标签固定：槽0=左 槽1=中 槽2=右', label(0, false) === '左' && label(1, false) === '中' && label(2, false) === '右');
check('标签固定不翻转（槽2 永远是 右）', label(2) === '右' && label(1) === '中');

// 重排：把某个旋钮的首尾两格内容互换（3 2 1 → 1 2 3）
const reorder = (slots, knobIdx, keyCount) => {
  const next = [...slots];
  const a = keyCount + knobIdx * 3;
  const b = a + 2;
  const t = next[a]; next[a] = next[b]; next[b] = t;
  return next;
};
const slots321 = ['3', '2', '1'];
check('重排后 3 2 1 → 1 2 3', JSON.stringify(reorder(slots321, 0, 0)) === JSON.stringify(['1', '2', '3']));
check('重排两次回到原样（自逆）', JSON.stringify(reorder(reorder(slots321, 0, 0), 0, 0)) === JSON.stringify(slots321));

// 校准判定：物理左转命中槽 2（右）→ 需要 swapped=true；命中槽 0 → false
const decide = (slotHit) => slotHit === 2;
check('左转命中槽0 → 不对调', decide(0) === false);
check('左转命中槽2 → 对调', decide(2) === true);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
