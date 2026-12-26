// 回归：宏录制进行中锁定其它编辑控件 + 被系统/浏览器抢键时的收尾处理
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const np = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');

// ---- 1) 录制中禁用所有编辑入口 ----
check('开始录制时关闭浮层/弹窗', /const startMacroRecording = \(\) => \{[\s\S]{0,500}setHotkeySearchOpen\(false\);[\s\S]{0,120}setInsertKeyOpen\(false\);[\s\S]{0,120}setReplaceStepIdx\(null\);/.test(np));
check('插入延时按钮 disabled + 禁用样式', np.includes("{macroRecording ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60' : 'border-gray-300 text-gray-600 hover:bg-gray-100 cursor-pointer'}") && np.includes('onClick={addMacroDelay} disabled={macroRecording}'));
check('插入按键按钮录制中变灰 + 点击保护', np.includes("? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60'") && np.includes('if (macroRecording) return; setReplaceStepIdx(null); setMacroPickerAction(MACRO_STEP.PRESS); setInsertKeyOpen(true);'));
check('清空按钮录制中变灰', np.includes("{macroRecording ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60' : 'border-red-200 text-red-500 hover:bg-red-50 cursor-pointer'}") && np.includes('onClick={clearMacroSteps} disabled={macroRecording}'));
check('快捷键搜索按钮录制中变灰 + 点击保护', np.includes('if (macroRecording) return; setHotkeySearchOpen((v) => !v);') && np.includes("onClick={() => { if (macroRecording) return; setHotkeySearchOpen((v) => !v); }} disabled={macroRecording}"));
check('工具按钮录制中带 title「录制中不可用」', np.includes("t('录制中不可用，请先停止录制')"));
check('一键密码输入框 disabled + 禁用样式', np.includes("disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed") && np.includes('disabled={macroRecording}\n                      onKeyDown'));
check('一键密码按钮录制中变灰 + disabled', np.includes("macroRecording ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer'") && np.includes('onClick={generatePasswordSteps}'));
check('页签录制中禁用 + 变灰 + 点击保护', np.includes("disabled={macroRecording} className={(activeTab === idx ? tabActive : tabNormal) + (macroRecording ? ' opacity-50 cursor-not-allowed' : '')} onClick={() => { if (macroRecording) return; setActiveTab(idx); }}"));
check('左栏录制中锁定（pointer-events-none + 半透明）', np.includes("${macroRecording ? 'pointer-events-none opacity-50 select-none' : ''}"));
check('左侧物理键按钮录制中 disabled + 点击保护', np.includes('disabled={loading || macroRecording}') && np.includes('onClick={() => !loading && !macroRecording && setSelectedKey(i)}'));

// ---- 2) 函数级保护（即使被程序调用也不改数据） ----
for (const fn of ['applyMacroKey', 'addMacroDelay', 'applyShortcutToMacro', 'generatePasswordSteps', 'clearMacroSteps']) {
  const re = new RegExp(`const ${fn} = \\([^)]*\\) => \\{\\n    if \\(macroRecordingRef\\.current\\) return;`);
  check(`函数 ${fn} 有录制中保护`, re.test(np));
}

// ---- 3) 被系统/浏览器抢键导致的未松开按键：停止/失焦时收尾 ----
check('有 finalizeHeldMacroKeys', np.includes('const finalizeHeldMacroKeys = () => {'));
check('停止录制前先收尾未松开的键', /const stopMacroRecording = \(\) => \{\n    finalizeHeldMacroKeys\(\);/.test(np));
check('窗口失焦时收尾（blur 监听）', np.includes("window.addEventListener('blur', onWindowBlur)") && np.includes("if (macroRecording && macroRecordingRef.current) finalizeHeldMacroKeys();"));
check('录制中关闭页面有提醒（beforeunload）', np.includes("if (macroRecording) window.addEventListener('beforeunload', onBeforeUnload);") && np.includes("e.preventDefault(); e.returnValue = '';"));
check('清理监听时移除 blur/beforeunload', np.includes("window.removeEventListener('blur', onWindowBlur)") && np.includes("window.removeEventListener('beforeunload', onBeforeUnload)"));

// 逻辑推演：模拟 finalizeHeldMacroKeys（短按→PRESS；长按→UP；多个键逐个收尾）
function finalize(steps, held, now) {
  const out = steps.map((s) => ({ ...s }));
  let changed = false;
  // 与组件实现一致：逆序处理（后按下的先松开）
  Array.from(held.entries()).reverse().forEach(([hidCode, downTime]) => {
    const hold = now - downTime;
    if (hold <= 300) {
      const lastIdx = out.length - 1;
      if (lastIdx >= 0 && out[lastIdx].action === 2 && out[lastIdx].keyCode === hidCode) {
        out[lastIdx] = { ...out[lastIdx], action: 1 };
        changed = true;
        return;
      }
    }
    out.push({ action: 3, keyCode: hidCode, delay: 0 });
    changed = true;
  });
  return { steps: out, changed };
}
{
  const r = finalize([{ action: 2, keyCode: 0x06, delay: 0 }], new Map([[0x06, 1000]]), 1200);
  check('推演：短按未收到 keyup → 记为 PRESS', r.changed && r.steps.length === 1 && r.steps[0].action === 1);
}
{
  const r = finalize([{ action: 2, keyCode: 0xE0, delay: 0 }, { action: 2, keyCode: 0x06, delay: 0 }], new Map([[0xE0, 1000], [0x06, 1300]]), 1500);
  check('推演：长按未收到 keyup → 末尾补 UP', r.changed && r.steps.length === 3 && r.steps[2].action === 3 && r.steps[2].keyCode === 0xE0);
}

// ---- 4) 界面提示 + 英文 ----
check('录制横幅提示其它按钮已锁定', np.includes('录制期间其它编辑按钮（插入延时 / 插入按键 / 清空 / 快捷键搜索 / 一键密码 / 切换页签 / 左侧按键）均已锁定'));
check('录制横幅提示系统/浏览器占用组合键的处理', np.includes('浏览器或系统占用的组合键（如 Ctrl+W 关闭标签'));
check('英文：录制中不可用', i18n.includes("'录制中不可用，请先停止录制': 'Not available while recording — stop recording first'"));
check('英文：录制期间锁定说明', i18n.includes("'录制期间其它编辑按钮"));
check('英文：系统占用组合键说明', i18n.includes("'浏览器或系统占用的组合键"));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
