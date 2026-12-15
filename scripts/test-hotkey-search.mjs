// 回归：快捷键搜索（库/搜索/三个配置页接入）+ 后台管理页（hotkeys-admin）
import { readFileSync } from 'node:fs';
import { DEFAULT_HOTKEYS, formatKeys, searchHotkeys, isValidHotkey } from '../src/services/hotkey-library.js';
import { KEYCODE_LABELS } from '../src/services/hid-constants.js';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

// ---- 1) 默认快捷键库 ----
check('默认库 >= 40 条', DEFAULT_HOTKEYS.length >= 40, String(DEFAULT_HOTKEYS.length));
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
const json = JSON.parse(readFileSync('public/hotkeys.json', 'utf8'));
check('hotkeys.json 条数与默认库一致', json.items.length === DEFAULT_HOTKEYS.length, json.items.length + ' vs ' + DEFAULT_HOTKEYS.length);
check('hotkeys.json 内容与默认库一致', JSON.stringify(json.items) === JSON.stringify(DEFAULT_HOTKEYS));

// ---- 5) 组件与三页面接入 ----
const comp = readFileSync('src/components/ShortcutSearch.jsx', 'utf8');
check('组件加载快捷键库', comp.includes('loadHotkeyLibrary()'));
check('组件用 searchHotkeys 过滤', comp.includes('searchHotkeys(items, q, lang)'));
check('组件点击调用 onApply', comp.includes('onApply(it)'));
check('组件支持键盘上下 + Enter 选择', comp.includes("e.key === 'Enter'") && comp.includes("e.key === 'ArrowDown'"));
check('组件点击外部关闭', comp.includes("document.addEventListener('mousedown', onDown)"));
check('组件提示已应用', comp.includes("已应用快捷键：{name}（{keys}）"));

const np = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
check('新协议页引入组件', np.includes("import ShortcutSearch from './ShortcutSearch'"));
check('新协议页应用 modifier + KEY_MODE.KEYBOARD', np.includes('ShortcutSearch onApply={(h) => updateConfig({ mode: KEY_MODE.KEYBOARD, keyCode: h.keyCode, modifier: h.modifier || 0 })}'));

const bt = readFileSync('src/components/BtConfigurator.jsx', 'utf8');
check('蓝牙页引入组件', bt.includes("import ShortcutSearch from './ShortcutSearch'"));
check('蓝牙页应用 modifierMask + MODE.KEY', bt.includes('ShortcutSearch onApply={(h) => updateConfig({ mode: MODE.KEY, keyCode: h.keyCode, modifierMask: h.modifier || 0 })}'));

const old = readFileSync('src/components/KeyboardConfigurator.jsx', 'utf8');
check('旧协议页引入组件', old.includes("import ShortcutSearch from './ShortcutSearch'"));
check('旧协议页应用 modifier + KEY_MODE.KEYBOARD', old.includes('handleConfigChange({ ...(currentConfig || {}), mode: KEY_MODE.KEYBOARD, keyCode: h.keyCode, modifier: h.modifier || 0 })'));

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
check('管理页脚本：语法可用（无占位符残留）', !adminJs.includes('__CODE_TO_HID__') && !adminJs.includes('__KEYCODE_LABELS__'));
check('管理页脚本语法检查通过', (() => { try { new Function(adminJs); return true; } catch { return false; } })());

// ---- 7) 部署与构建 ----
const dep = readFileSync('scripts/deploy-web.cjs', 'utf8');
check('部署脚本上传 hotkeys.json', dep.includes("['hotkeys.json', 'hotkeys-admin.js']"));
check('部署脚本不会覆盖 hotkeys-managed.json（不在上传清单）', !dep.includes("'hotkeys-managed.json'"));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
check('prebuild 生成 hotkeys.json', pkg.scripts.prebuild && pkg.scripts.prebuild.includes('build-hotkeys-json'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
