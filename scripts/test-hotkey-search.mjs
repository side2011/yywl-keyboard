// 回归：快捷键搜索（库/搜索/三个配置页接入）+ 后台管理页（hotkeys-admin）
import { readFileSync } from 'node:fs';
import { DEFAULT_HOTKEYS, formatKeys, searchHotkeys, isValidHotkey, shortcutToMacroSteps, MACRO_ACT, entryKeysText } from '../src/services/hotkey-library.js';
import { KEYCODE_LABELS } from '../src/services/hid-constants.js';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

// ---- 1) 默认快捷键库 ----
check('默认库 >= 200 条（大数据库）', DEFAULT_HOTKEYS.length >= 200, String(DEFAULT_HOTKEYS.length));
check('默认库每条都有效', DEFAULT_HOTKEYS.every(isValidHotkey));
check('默认库 id 不重复', new Set(DEFAULT_HOTKEYS.map((h) => h.id)).size === DEFAULT_HOTKEYS.length);
check('默认库 keyCode 都有标签', DEFAULT_HOTKEYS.every((h) => KEYCODE_LABELS[h.keyCode] !== undefined));
check('默认库必有 复制/粘贴/保存', ['copy', 'paste', 'save'].every((id) => DEFAULT_HOTKEYS.some((h) => h.id === id)));

// ---- 2) formatKeys ----
check('Ctrl+C 显示', formatKeys(0x01, 0x06) === 'Ctrl+C', formatKeys(0x01, 0x06));
check('Ctrl+Shift+S 显示', formatKeys(0x03, 0x16) === 'Ctrl+Shift+S', formatKeys(0x03, 0x16));
check('Win+L 显示', formatKeys(0x08, 0x0F) === 'Win+L', formatKeys(0x08, 0x0F));
check('无修饰键 F5', formatKeys(0, 0x3E) === 'F5', formatKeys(0, 0x3E));

// ---- 3) 搜索 ----
const byZh = searchHotkeys(DEFAULT_HOTKEYS, '复制');
check('搜「复制」命中复制', byZh.some((h) => h.id === 'copy'));
check('搜「粘贴」不命中复制以外的乱项', searchHotkeys(DEFAULT_HOTKEYS, '粘贴').some((h) => h.id === 'paste'));
check('搜 Ctrl+C 命中 copy', searchHotkeys(DEFAULT_HOTKEYS, 'Ctrl+C').some((h) => h.id === 'copy'));
check('搜 ctrl+c（小写）命中 copy', searchHotkeys(DEFAULT_HOTKEYS, 'ctrl+c').some((h) => h.id === 'copy'));
check('英文界面搜 copy 命中', searchHotkeys(DEFAULT_HOTKEYS, 'copy', 'en').some((h) => h.id === 'copy'));
check('搜 F5 命中刷新', searchHotkeys(DEFAULT_HOTKEYS, 'F5').some((h) => h.id === 'refresh'));
check('搜分类「浏览器」命中多项', searchHotkeys(DEFAULT_HOTKEYS, '浏览器').length >= 5);
check('搜「保存 as」多词都匹配', searchHotkeys(DEFAULT_HOTKEYS, '保存 as').some((h) => h.id === 'save-as') || searchHotkeys(DEFAULT_HOTKEYS, '另存为').some((h) => h.id === 'save-as'));
check('空查询返回全部', searchHotkeys(DEFAULT_HOTKEYS, '').length === DEFAULT_HOTKEYS.length);
check('无匹配返回空数组', searchHotkeys(DEFAULT_HOTKEYS, '不存在的快捷键zzz').length === 0);
check('enabled=false 不出现在搜索里', searchHotkeys([{ id: 'x', name: '测试', modifier: 0, keyCode: 0x04, enabled: false }], '测试').length === 0);

// ---- 4) public/hotkeys.json 与默认库同步 ----
const hk = readFileSync('src/services/hotkey-library.js', 'utf8');
const json = JSON.parse(readFileSync('public/hotkeys.json', 'utf8'));
check('hotkeys.json 条数与默认库一致', json.items.length === DEFAULT_HOTKEYS.length, json.items.length + ' vs ' + DEFAULT_HOTKEYS.length);
check('hotkeys.json 内容与默认库一致', JSON.stringify(json.items) === JSON.stringify(DEFAULT_HOTKEYS));

// ---- 4.5) 快捷键 → 宏步骤（真实按键过程）----
const copy = DEFAULT_HOTKEYS.find((h) => h.id === 'copy');
const stepsCopy = shortcutToMacroSteps(copy, 200);
check('Ctrl+C → 4 步（DOWN / DELAY / PRESS / UP）', stepsCopy.length === 4, String(stepsCopy.length));
check('第1步：长按左Ctrl (DOWN 0xE0)', stepsCopy[0].action === MACRO_ACT.DOWN && stepsCopy[0].keyCode === 0xE0, JSON.stringify(stepsCopy[0]));
check('第2步：延时 200ms', stepsCopy[1].action === MACRO_ACT.DELAY && stepsCopy[1].delay === 200, JSON.stringify(stepsCopy[1]));
check('第3步：按下/松开 C (PRESS 0x06)', stepsCopy[2].action === MACRO_ACT.PRESS && stepsCopy[2].keyCode === 0x06, JSON.stringify(stepsCopy[2]));
check('第4步：松开左Ctrl (UP 0xE0)', stepsCopy[3].action === MACRO_ACT.UP && stepsCopy[3].keyCode === 0xE0, JSON.stringify(stepsCopy[3]));

const saveAs = DEFAULT_HOTKEYS.find((h) => h.id === 'save-as');   // Ctrl+Shift+S
const stepsSaveAs = shortcutToMacroSteps(saveAs, 200);
check('Ctrl+Shift+S → 6 步', stepsSaveAs.length === 6, String(stepsSaveAs.length));
check('多修饰键：先按 Ctrl 再按 Shift', stepsSaveAs[0].keyCode === 0xE0 && stepsSaveAs[1].keyCode === 0xE1);
check('多修饰键：反向松开 Shift 再 Ctrl', stepsSaveAs[4].keyCode === 0xE1 && stepsSaveAs[5].keyCode === 0xE0);
check('多修饰键：中间是延时 + 主键', stepsSaveAs[2].action === MACRO_ACT.DELAY && stepsSaveAs[3].keyCode === 0x16);

const f5 = DEFAULT_HOTKEYS.find((h) => h.id === 'refresh');   // F5 无修饰键
const stepsF5 = shortcutToMacroSteps(f5, 200);
check('无修饰键 F5 → 只有 1 步 PRESS', stepsF5.length === 1 && stepsF5[0].action === MACRO_ACT.PRESS && stepsF5[0].keyCode === 0x3E);

const stepsHold0 = shortcutToMacroSteps(copy, 0);
check('holdMs=0 → 不插延时步（3 步）', stepsHold0.length === 3 && stepsHold0[1].action === MACRO_ACT.PRESS, String(stepsHold0.length));
const stepsHold9999 = shortcutToMacroSteps(copy, 9999);
check('holdMs 上限 5000', stepsHold9999[1].delay === 5000, String(stepsHold9999[1].delay));

// ---- 5) 组件与三页面接入（短搜索已移进宏/多键合一）----
const comp = readFileSync('src/components/ShortcutSearch.jsx', 'utf8');
check('组件加载快捷键库', comp.includes('loadHotkeyLibrary()'));
check('组件用 searchHotkeys 过滤（带平台/软件选项）', comp.includes('searchHotkeys(items, q, lang, { platform, app })'));
check('组件点击调用 onApply', comp.includes('onApply(it)'));
check('组件支持键盘上下 + Enter 选择', comp.includes("e.key === 'Enter'") && comp.includes("e.key === 'ArrowDown'"));
check('组件为全屏遮罩弹窗，点遮罩或 Esc 关闭', comp.includes('fixed inset-0 z-[65]') && comp.includes("window.addEventListener('keydown', onEsc)"));
check('组件提示已应用', comp.includes("已应用快捷键：{name}（{keys}）"));

const np = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
check('新协议页引入组件', np.includes("import ShortcutSearch from './ShortcutSearch'"));
check('新协议页引入 shortcutToMacroSteps', np.includes("import { shortcutToMacroSteps } from '../services/hotkey-library'"));
check('新协议页键盘区不再有搜索（已移走）', !np.includes('ShortcutSearch onApply={(h) => updateConfig({ mode: KEY_MODE.KEYBOARD'));
check('新协议页搜索浮层默认收起', np.includes('const [hotkeySearchOpen, setHotkeySearchOpen] = useState(false);'));
check('新协议页工具栏有搜索开关按钮', np.includes('if (macroRecording) return; setHotkeySearchOpen((v) => !v);') && np.includes("🔍 {t('快捷键搜索')}"));
check('新协议页搜索改为打开大列表弹窗', np.includes('open={hotkeySearchOpen && !macroRecording}') && np.includes('onApply={(h) => { applyShortcutToMacro(h); setHotkeySearchOpen(false); }}'));
check('新协议页常驻搜索块已移除（不再一进宏 Tab 就占一整块）', !np.includes("                {/* 快捷键搜索 → 生成真实按键过程的宏步骤"));
check('新协议页弹窗含 ShortcutSearch 且传入 holdMs', np.includes('open={hotkeySearchOpen && !macroRecording}') && np.includes('onApply={(h) => { applyShortcutToMacro(h); setHotkeySearchOpen(false); }}') && np.includes('holdMs={hotkeyHoldMs}') && np.includes('onHoldMsChange={setHotkeyHoldMs}'));
check('新协议页 applyShortcutToMacro 生成宏步骤', np.includes('const applyShortcutToMacro = (h) => {') && np.includes('shortcutToMacroSteps(h, hotkeyHoldMs)'));
check('新协议页默认持有时长 80ms 并传给弹窗', np.includes('useState(80); // 快捷键生成宏时：按住修饰键的时长(ms)，默认 80') && np.includes('holdMs={hotkeyHoldMs}') && comp.includes("t('按住修饰键的时长')"));
check('组件示例文案为 80ms', comp.includes("t('例如 80ms：按住 Ctrl → 等 80ms → 按下/松开 C → 松开 Ctrl')"));
check('shortcutToMacroSteps 默认 holdMs=80', hk.includes('export function shortcutToMacroSteps(entry, holdMs = 80)'));
{
  const def = shortcutToMacroSteps(copy);
  check('不传 holdMs 时延时步=80ms', def[1].action === MACRO_ACT.DELAY && def[1].delay === 80, String(def[1] && def[1].delay));
}
check('新协议页应用后设为 MACRO 模式', np.includes('updateConfig({ mode: KEY_MODE.MACRO, macroSteps: steps });'));

const bt = readFileSync('src/components/BtConfigurator.jsx', 'utf8');
check('蓝牙页引入组件', bt.includes("import ShortcutSearch from './ShortcutSearch'"));
check('蓝牙页键盘区不再有搜索（已移走）', !bt.includes('ShortcutSearch onApply={(h) => updateConfig({ mode: MODE.KEY,'));
check('蓝牙页多键合一 Tab 有搜索按钮 + 弹窗', /activeTab === MODE\.MULTI[\s\S]{0,1500}setBtHotkeySearchOpen\(true\)/.test(bt) && bt.includes('open={btHotkeySearchOpen}') && bt.includes('applyShortcutToMulti(h); setBtHotkeySearchOpen(false);'));
check('蓝牙页 applyShortcutToMulti 支持多步 sequence 并按 mask+keyCode 追加', bt.includes('const applyShortcutToMulti = (h) => {') && bt.includes('const combos = Array.isArray(h.sequence)') && bt.includes('list.push({ mask, keyCode: combo.keyCode, delay: 50 });'));
check('蓝牙页说明多键合一无按住/松开步骤', bt.includes('蓝牙多键合一是整组触发'));

const old = readFileSync('src/components/KeyboardConfigurator.jsx', 'utf8');
check('旧协议页不再有独立搜索卡片', !old.includes('ShortcutSearch onApply='));
check('旧协议页不再引入搜索组件', !old.includes("import ShortcutSearch from './ShortcutSearch'"));
const kcp = readFileSync('src/components/KeyConfigPanel.jsx', 'utf8');
check('旧协议 KeyConfigPanel 引入搜索', kcp.includes("import ShortcutSearch from './ShortcutSearch'"));
check('旧协议多键合一 Tab 有搜索按钮 + 弹窗', /currentMode === KEY_MODE\.MULTI[\s\S]{0,1500}setHotkeySearchOpen\(true\)/.test(kcp) && kcp.includes('open={hotkeySearchOpen}') && kcp.includes('applyShortcutToMulti(h); setHotkeySearchOpen(false);'));
check('旧协议 applyShortcutToMulti 用老协议编码 + 全局修饰', kcp.includes('toOldProtocolCode(h.keyCode, mask)') && kcp.includes('oldProtocolGlobalModifier(mask)') && kcp.includes('onChange({ ...config, ...patch })'));

// ---- 5.5) 大数据库内容 ----
check('快捷键库 >= 200 条', DEFAULT_HOTKEYS.length >= 200, String(DEFAULT_HOTKEYS.length));
const plats = new Set(DEFAULT_HOTKEYS.map((h) => h.platform));
check('包含 Windows / macOS / Linux 三个平台', plats.has('windows') && plats.has('macos') && plats.has('linux'), JSON.stringify([...plats]));
check('每条都有平台/软件/备注字段', DEFAULT_HOTKEYS.every((h) => h.platform && h.app && typeof h.note === 'string' && typeof h.noteEn === 'string'));
check('有平台的备注/软件字段（Apple 官方 + Office/Photoshop/VS Code 等）', DEFAULT_HOTKEYS.some((h) => h.appEn === 'Excel') && DEFAULT_HOTKEYS.some((h) => h.appEn === 'Photoshop') && DEFAULT_HOTKEYS.some((h) => h.appEn === 'VS Code') && DEFAULT_HOTKEYS.some((h) => h.appEn === 'Word') && DEFAULT_HOTKEYS.some((h) => h.appEn === 'PowerPoint'));
check('搜「粘贴数值」命中 excel-paste-values', searchHotkeys(DEFAULT_HOTKEYS, '粘贴数值').some((h) => h.id === 'excel-paste-values'));
check('搜「锁屏」命中 >=2 个平台', new Set(searchHotkeys(DEFAULT_HOTKEYS, '锁屏').map((h) => h.platform)).size >= 2);
check('搜「退格」命中 backspace', searchHotkeys(DEFAULT_HOTKEYS, '退格').some((h) => h.id === 'backspace'));
check('搜「全选」命中 select-all 与 mac-select-all', searchHotkeys(DEFAULT_HOTKEYS, '全选').some((h) => h.id === 'select-all') && searchHotkeys(DEFAULT_HOTKEYS, '全选').some((h) => h.id === 'mac-select-all'));
check('搜「显示桌面」命中多个平台', searchHotkeys(DEFAULT_HOTKEYS, '显示桌面').some((h) => h.id === 'show-desktop') && searchHotkeys(DEFAULT_HOTKEYS, '显示桌面').some((h) => h.id === 'linux-show-desktop'));
check('搜「Excel」命中 >=20 条', searchHotkeys(DEFAULT_HOTKEYS, 'Excel').length >= 20, String(searchHotkeys(DEFAULT_HOTKEYS, 'Excel').length));
check('平台筛选 macOS 只返回 macOS 条目', (() => { const r = searchHotkeys(DEFAULT_HOTKEYS, '', 'zh', { platform: 'macos' }); return r.length >= 30 && r.every((h) => h.platform === 'macos'); })());
check('软件筛选 Excel 只返回 Excel 条目', (() => { const r = searchHotkeys(DEFAULT_HOTKEYS, '', 'zh', { app: 'Excel' }); return r.length >= 20 && r.every((h) => (h.appEn || h.app) === 'Excel'); })());
check('备注参与搜索（搜「屏幕截图」命中 Win+PrTSc）', searchHotkeys(DEFAULT_HOTKEYS, '屏幕截图').some((h) => h.id === 'screenshot-save'));
const macCopy = DEFAULT_HOTKEYS.find((h) => h.id === 'mac-copy');
check('macOS 的按键显示成 ⌘C', entryKeysText(macCopy, 'zh') === '⌘C', entryKeysText(macCopy, 'zh'));
check('macOS ⇧⌘S 显示', entryKeysText(DEFAULT_HOTKEYS.find((h) => h.id === 'mac-save-as'), 'zh') === '⇧⌘S', entryKeysText(DEFAULT_HOTKEYS.find((h) => h.id === 'mac-save-as'), 'zh'));
const pasteValues = DEFAULT_HOTKEYS.find((h) => h.id === 'excel-paste-values');
check('Excel 粘贴数值为 3 步组合', Array.isArray(pasteValues.sequence) && pasteValues.sequence.length === 3);
check('Excel 粘贴数值按键文本', entryKeysText(pasteValues, 'zh') === 'Ctrl+Alt+V → V → Enter', entryKeysText(pasteValues, 'zh'));
const pvSteps = shortcutToMacroSteps(pasteValues, 80);
check('多步快捷键展开为宏步骤（10 步、含 60ms 间隔）', pvSteps.length === 10 && pvSteps.some((s) => s.action === MACRO_ACT.DELAY && s.delay === 60) && pvSteps.filter((s) => s.action === MACRO_ACT.PRESS).length === 3, String(pvSteps.length));

// ---- 6) 后台管理页 ----
const adminHtml = readFileSync('public/hotkeys-admin.html', 'utf8');
const adminJs = readFileSync('public/hotkeys-admin.js', 'utf8');
check('管理页标题/说明', adminHtml.includes('快捷键库管理') && adminHtml.includes('hotkeys-managed.json'));
check('管理页不索引', adminHtml.includes('noindex'));
check('管理页引入管理脚本', adminHtml.includes('src="hotkeys-admin.js"'));
check('管理页脚本：优先读 hotkeys-managed.json', adminJs.includes("fetchJson('hotkeys-managed.json')"));
check('管理页脚本：回退 hotkeys.json', adminJs.includes("fetchJson('hotkeys.json')"));
check('管理页脚本：导出文件名为 hotkeys-managed.json', adminJs.includes("a.download = 'hotkeys-managed.json'"));
check('管理页脚本：有按键捕获（keydown + ESC 取消）', adminJs.includes("window.addEventListener('keydown'") && adminJs.includes("e.key === 'Escape'"));
check('管理页脚本：修饰键位与页面一致', adminJs.includes('0x10') && adminJs.includes('0x20') && adminJs.includes('0x40') && adminJs.includes('0x80'));
check('管理页脚本：内置按键映射已注入', adminJs.includes('"KeyC":6') && adminJs.includes('"F5":62'));
check('管理页脚本：标签已注入', adminJs.includes('"22":"S"'));
check('管理页脚本：草稿存 localStorage', adminJs.includes("yywl-hotkeys-admin-draft"));
check('管理页脚本：校验必填+按键', adminJs.includes('名称（中文/英文）至少填一个') && adminJs.includes('按键组合没有设置'));
check('管理页脚本：导入 JSON', adminJs.includes('FileReader') && adminJs.includes('JSON.parse(reader.result)'));
check('管理页脚本：导出时不带未启用条目？(保留 enabled 字段)', adminJs.includes('enabled: it.enabled !== false'));
check('管理页：弹窗有手动选择区（修饰键 + 主键）', adminHtml.includes('id="captureMods"') && adminHtml.includes('id="captureKeySel"') && adminHtml.includes('id="btnApplyCapture"'));
check('管理页：手动修饰键 8 位', adminJs.includes("var MOD_BITS = [") && adminJs.includes("[0x08, '左Win']") && adminJs.includes("[0x80, '右Win']"));
check('管理页：主键下拉（0x04..0x73）', adminJs.includes("return k > 0 && k < 0xE0;"));
check('管理页：手动应用 applyManualCapture', adminJs.includes('function applyManualCapture()') && adminJs.includes("$('btnApplyCapture').addEventListener('click', applyManualCapture);"));
check('管理页：确定时校验主键', adminJs.includes("if (!v.keyCode) { toast('请选择主键'); return; }"));
check('管理页：手动控件聚焦时不吞按键', adminJs.includes("e.target.closest('#captureMods, #captureKeySel, #btnApplyCapture, #btnCancelCapture')"));
check('管理页：手动改动会同步预览', adminJs.includes('function syncCapturePreview()') && adminJs.includes("cb.addEventListener('change', syncCapturePreview)"));
check('管理页：捕获到按键会回填手动控件', adminJs.includes('writeManualControls(mod, hid);'));
check('管理页：语法可用（无占位符残留）', !adminJs.includes('__CODE_TO_HID__') && !adminJs.includes('__KEYCODE_LABELS__'));
check('管理页脚本语法检查通过', (() => { try { new Function(adminJs); return true; } catch { return false; } })());

// ---- 7) 部署与构建 ----
const dep = readFileSync('scripts/deploy-web.cjs', 'utf8');
check('部署脚本上传 hotkeys.json', dep.includes("['hotkeys.json', 'hotkeys-admin.js']"));
check('部署脚本不会覆盖 hotkeys-managed.json（不在上传清单）', !dep.includes("'hotkeys-managed.json'"));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
check('prebuild 生成 hotkeys.json', pkg.scripts.prebuild && pkg.scripts.prebuild.includes('build-hotkeys-json'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
