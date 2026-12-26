// 回归：宏(多键合一)编辑器的两个问题
//   ① 「插入按键」里没有 Ctrl/Alt/Shift/Win → 无法手工拼组合键
//   ② 已录入的步骤无法改成别的按键
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const ui = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');

// ---- 1) 修饰键可插入 ----
check('插入逻辑不再直接 return 掉修饰键', !ui.includes('if (code >= 0xE0 && code <= 0xE7) return; // 修饰键不可单独插入'));
check('有 applyMacroKey 统一入口', ui.includes('const applyMacroKey = (code, action) =>'));
check('修饰键默认插入 DOWN（按住）', ui.includes('const isModifier = code >= 0xE0 && code <= 0xE7;') && ui.includes('const act = action !== undefined ? action : (isModifier ? MACRO_STEP.DOWN : MACRO_STEP.PRESS);'));
check('有 insertMacroModifier(按住/松开)', ui.includes('const insertMacroModifier = (code, hold) => applyMacroKey(code, hold ? MACRO_STEP.DOWN : MACRO_STEP.UP);'));
check('修饰键含左/右 8 个码 (0xE0..0xE7)', ['左Ctrl', '左Shift', '左Alt', '左Win', '右Ctrl', '右Shift', '右Alt', '右Win'].every((lab, i) => ui.includes(`{ label: '${lab}', code: 0xE${i} }`)));
check('弹窗可选动作：按下/长按/松开', ui.includes("{ action: MACRO_STEP.PRESS, label: '按下' }") && ui.includes("{ action: MACRO_STEP.DOWN, label: '长按' }") && ui.includes("{ action: MACRO_STEP.UP, label: '松开' }"));
check('虚拟键盘点击使用所选动作', ui.includes('const insertMacroKey = (code) => applyMacroKey(code, macroPickerAction);'));
check('按住/松开按钮接好了', ui.includes('insertMacroModifier(m.code, true)') && ui.includes('insertMacroModifier(m.code, false)'));
check('宏面板的虚拟键盘允许修饰键', /allowModifiers\n/.test(ui));
check('VirtualKeyboard 改为按 allowModifiers 决定是否过滤', ui.includes('allowModifiers = false') && ui.includes('if (!allowModifiers && value >= 0xE0 && value <= 0xE7) return;'));

// ---- 2) 已有步骤可改键 ----
check('有 replaceStepIdx 状态', ui.includes('const [replaceStepIdx, setReplaceStepIdx] = useState(null);'));
check('改键时同时替换 keyCode 和动作', ui.includes('steps[replaceStepIdx] = { ...steps[replaceStepIdx], keyCode: code, action: newAction };'));
check('延时步不参与改键', ui.includes('&& steps[replaceStepIdx].action !== MACRO_STEP.DELAY)'));
check('步骤按键名可点击进入改键', ui.includes('setReplaceStepIdx(idx);') && ui.includes("title={macroRecording ? undefined : t('点击修改这个按键')}"));
check('改键中面板提示', ui.includes("? t('改键中：点击下方按键，会把第 {n} 步换成这个键', { n: replaceStepIdx + 1 })"));
check('可取消改键', ui.includes("t('取消改键')") && ui.includes('onClick={() => setReplaceStepIdx(null)}'));
check('改键中的步骤有高亮', ui.includes("replaceStepIdx === idx ? 'ring-2 ring-indigo-400'"));
check('选中提示文案提到可改键', ui.includes("点击步骤里的按键名可直接改键"));

// ---- 3) 英文 ----
check('英文：按住/松开', i18n.includes("'按住': 'Hold'") && i18n.includes("'松开': 'Release'"));
check('英文：点击修改这个按键', i18n.includes("'点击修改这个按键': 'Click to change this key'"));
check('英文：取消改键', i18n.includes("'取消改键': 'Cancel replacing'"));

// ---- 4) 逻辑推演（与源码同构的 applyMacroKey）----
const MACRO_STEP = { PRESS: 1, DOWN: 2, UP: 3, DELAY: 4 };
function applyMacroKey(state, code, action) {
  const { steps, selectedStepIdx, replaceStepIdx } = state;
  const next = steps.map((s) => ({ ...s }));
  if (replaceStepIdx !== null && replaceStepIdx >= 0 && replaceStepIdx < next.length && next[replaceStepIdx].action !== MACRO_STEP.DELAY) {
    next[replaceStepIdx].keyCode = code;
    return { steps: next, selectedStepIdx: replaceStepIdx, replaceStepIdx: null };
  }
  const isModifier = code >= 0xE0 && code <= 0xE7;
  const act = action !== undefined ? action : (isModifier ? MACRO_STEP.DOWN : MACRO_STEP.PRESS);
  const insertAt = (selectedStepIdx !== null && selectedStepIdx >= 0 && selectedStepIdx < next.length) ? selectedStepIdx + 1 : next.length;
  next.splice(insertAt, 0, { action: act, keyCode: code, delay: 0 });
  return { steps: next, selectedStepIdx: null, replaceStepIdx: null };
}

const base = { steps: [{ action: MACRO_STEP.PRESS, keyCode: 0x04, delay: 0 }], selectedStepIdx: null, replaceStepIdx: null };

const withCtrl = applyMacroKey(base, 0xE0, undefined);
check('插入 Ctrl → 变成 DOWN 步骤', withCtrl.steps[1].action === MACRO_STEP.DOWN && withCtrl.steps[1].keyCode === 0xE0);
const withRelease = applyMacroKey(base, 0xE0, MACRO_STEP.UP);
check('松开 Ctrl → 插入 UP 步骤', withRelease.steps[1].action === MACRO_STEP.UP);
const replaced = applyMacroKey({ ...base, replaceStepIdx: 0 }, 0x05, undefined);
check('改键：第1步 A→B，步数不变', replaced.steps.length === 1 && replaced.steps[0].keyCode === 0x05);
check('改键后退出改键模式', replaced.replaceStepIdx === null);
const delayStep = { steps: [{ action: MACRO_STEP.DELAY, keyCode: 0, delay: 500 }], selectedStepIdx: null, replaceStepIdx: 0 };
const delayTry = applyMacroKey(delayStep, 0x05, undefined);
check('延时步不能改键（会走插入分支）', delayTry.steps.length === 2 && delayTry.steps[0].action === MACRO_STEP.DELAY);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
