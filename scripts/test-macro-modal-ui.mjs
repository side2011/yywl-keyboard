// 回归：宏(多键合一) 的按键选择从"内嵌面板"改成独立弹窗；步骤删除按钮做大做明显
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const np = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');
const css = readFileSync('src/index.css', 'utf8');

// ---- 1) 内嵌面板已移除 ----
check('不再有内嵌的"手动插入按键面板"', !np.includes('手动插入按键面板'));
check('不再有内嵌的旧提示「点击下方按键插入到宏中」', !np.includes("t('点击下方按键插入到宏中 (插入到选中步骤后，未选中则追加到末尾)')"));
check('不再有内嵌的浅灰面板容器', !np.includes('<div className="mb-4 p-4 bg-gray-50 rounded-xl border border-gray-200">'));

// ---- 2) 独立弹窗 ----
check('有固定定位全屏遮罩层 z-[60]', np.includes('fixed inset-0 z-[60] bg-slate-900/45'));
check('点遮罩关闭弹窗', np.includes('onClick={() => { setInsertKeyOpen(false); setReplaceStepIdx(null); }}'));
check('弹窗内容阻止冒泡', np.includes('onClick={(e) => e.stopPropagation()}>'));
check('弹窗标题按模式切换（插入 / 修改第 N 步）', np.includes("t('修改第 {n} 步的按键', { n: replaceStepIdx + 1 })") && np.includes(': t(\'插入按键\')}'));
check('弹窗有「关闭」按钮', np.includes('× {t(\'关闭\')}'));
check('修改模式有「取消改键」', np.includes("t('取消改键')") && np.includes('onClick={() => setReplaceStepIdx(null)}'));
check('弹窗内虚拟键盘 allowModifiers', /<VirtualKeyboard[\s\S]{0,200}allowModifiers/.test(np));
check('弹窗内有修饰键一排按钮', np.includes('insertMacroModifier(m.code, true)') && np.includes('insertMacroModifier(m.code, false)'));
check('选按键后关闭弹窗并退出改键', np.includes('onSelect={(code) => { insertMacroKey(code); setInsertKeyOpen(false); setReplaceStepIdx(null); }}'));
check('选修饰键后关闭弹窗并退出改键', np.includes('insertMacroModifier(m.code, true); setInsertKeyOpen(false); setReplaceStepIdx(null);') && np.includes('insertMacroModifier(m.code, false); setInsertKeyOpen(false); setReplaceStepIdx(null);'));
check('Esc 可关闭弹窗', np.includes("if (e.key !== 'Escape') return;") && np.includes('}, [insertKeyOpen]);'));
check('工具栏按钮打开弹窗（插入模式）', np.includes('onClick={() => { if (macroRecording) return; setReplaceStepIdx(null); setMacroPickerAction(MACRO_STEP.PRESS); setInsertKeyOpen(true); }}'));
check('工具栏按钮高亮仅插入模式', np.includes('insertKeyOpen && replaceStepIdx === null'));

// ---- 2.5) 键盘完整显示 + 修饰键放在上方 ----
const iMod = np.indexOf("{t('修饰键')}");
const iKeys = np.indexOf('<div className="macro-picker-keys">');
const iVk = np.indexOf('allowModifiers', np.indexOf('macro-picker-keys'));
check('弹窗加宽到 1480px（容纳完整键盘）', np.includes('max-w-[1480px]') && !np.includes('max-w-[1160px]'));
check('修饰键已移到键盘上方（DOM 顺序在前）', iMod >= 0 && iKeys >= 0 && iMod < iKeys && iVk > iKeys);
check('虚拟键盘包在缩放容器 .macro-picker-keys 内', /<div className="macro-picker-keys">\s*<VirtualKeyboard/.test(np));
check('CSS：默认 0.84 缩放', css.includes('.macro-picker-keys { zoom: 0.84; }'));
check('CSS：<=1194px 缩放 0.70', css.includes('@media (max-width: 1194px) { .macro-picker-keys { zoom: 0.70; } }'));
check('CSS：<=1005px 缩放 0.62', css.includes('@media (max-width: 1005px) { .macro-picker-keys { zoom: 0.62; } }'));
check('CSS：<=899px 缩放 0.50', css.includes('@media (max-width: 899px)  { .macro-picker-keys { zoom: 0.50; } }'));
check('CSS：>=1420px 不缩放', css.includes('@media (min-width: 1420px) { .macro-picker-keys { zoom: 1; } }'));

// ---- 2.6) 动作类型（按下/长按/松开）与 8 个修饰键 ----
check('有动作状态 macroPickerAction（默认 PRESS）', np.includes('const [macroPickerAction, setMacroPickerAction] = useState(MACRO_STEP.PRESS);'));
check('弹窗有动作选择器 (按下/长按/松开三个按钮)', np.includes("macroPickerAction === a.action") && np.includes("{ action: MACRO_STEP.PRESS, label: '按下' }") && np.includes("{ action: MACRO_STEP.DOWN, label: '长按' }") && np.includes("{ action: MACRO_STEP.UP, label: '松开' }"));
check('工具栏打开时重置动作为 按下', np.includes('setReplaceStepIdx(null); setMacroPickerAction(MACRO_STEP.PRESS); setInsertKeyOpen(true);'));
check('点步骤改键时带入原动作', np.includes('setMacroPickerAction(step.action === MACRO_STEP.DELAY ? MACRO_STEP.PRESS : step.action);'));
check('修饰键 8 个（左右区分）', ['左Ctrl', '左Shift', '左Alt', '左Win', '右Ctrl', '右Shift', '右Alt', '右Win'].every((lab, i) => np.includes(`{ label: '${lab}', code: 0xE${i} }`)));
check('改键时动作也一起改', np.includes('steps[replaceStepIdx] = { ...steps[replaceStepIdx], keyCode: code, action: newAction };'));
check('插入时按所选动作生成', np.includes('const insertMacroKey = (code) => applyMacroKey(code, macroPickerAction);'));

// ---- 3) 步骤删除按钮 ----
check('删除按钮为红色实心圆（明显）', np.includes('w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 text-white'));
check('删除按钮有 title 和 aria-label', np.includes('title={t(\'删除此步\')}') && np.includes('aria-label={t(\'删除此步\')}'));
check('删除点击 stopPropagation + removeMacroStep', np.includes('onClick={(e) => { e.stopPropagation(); removeMacroStep(idx); }}'));
check('卡片加宽到 132px、头部留出按钮位置', np.includes('w-[132px] rounded-xl border-2 px-2 pt-2 pb-2.5') && np.includes('justify-between gap-1 mb-1 pr-6'));
check('旧的小 × 按钮样式已移除', !np.includes('absolute top-1 right-1 w-4 h-4 rounded-full text-gray-300'));

// ---- 4) 文案 / i18n ----
check('英文：修改第 {n} 步的按键', i18n.includes("'修改第 {n} 步的按键': 'Change the key of step {n}'"));
check('英文：点击下方按键：插入到选中步骤后…', i18n.includes("'点击下方按键：插入到选中步骤后（未选中则追加到末尾）':"));
check('英文：修饰键', i18n.includes("'修饰键': 'Modifiers'"));
check('英文：选好按键后关闭窗口提示', i18n.includes("'选好按键后会立即插入/替换并关闭窗口；要再加一个按键，再点工具栏的「插入按键」即可。':"));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
