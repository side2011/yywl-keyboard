// 快捷键库：内置一份常用快捷键，站点上可用 hotkeys-managed.json 覆盖（后台管理页导出）
//
// 数据格式（与 public/hotkeys.json 一致）：
//   { version, updated, items: [{ id, name, nameEn, category, categoryEn, modifier, keyCode }] }
//   modifier 位掩码与页面一致：0x01 左Ctrl / 0x02 左Shift / 0x04 左Alt / 0x08 左Win
//                             0x10 右Ctrl / 0x20 右Shift / 0x40 右Alt / 0x80 右Win
//   keyCode 为 HID usage（与 KEYCODE_LABELS 同一套）
import { KEYCODE_LABELS } from './hid-constants.js';

/** 内置默认快捷键（站点 hotkeys.json 拉不到时也用这份） */
export const DEFAULT_HOTKEYS = [
  // ---- 编辑 ----
  { id: 'copy', name: '复制', nameEn: 'Copy', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x06 },
  { id: 'paste', name: '粘贴', nameEn: 'Paste', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x19 },
  { id: 'cut', name: '剪切', nameEn: 'Cut', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x1B },
  { id: 'copy-plain', name: '复制为纯文本', nameEn: 'Copy as plain text', category: '编辑', categoryEn: 'Edit', modifier: 0x03, keyCode: 0x06 },
  { id: 'undo', name: '撤销', nameEn: 'Undo', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x1D },
  { id: 'redo', name: '重做', nameEn: 'Redo', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x1C },
  { id: 'select-all', name: '全选', nameEn: 'Select all', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x04 },
  { id: 'find', name: '查找', nameEn: 'Find', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x09 },
  { id: 'find-next', name: '查找下一个', nameEn: 'Find next', category: '编辑', categoryEn: 'Edit', modifier: 0x00, keyCode: 0x3C },
  { id: 'replace', name: '替换', nameEn: 'Replace', category: '编辑', categoryEn: 'Edit', modifier: 0x01, keyCode: 0x0B },
  { id: 'delete', name: '删除', nameEn: 'Delete', category: '编辑', categoryEn: 'Edit', modifier: 0x00, keyCode: 0x4C },

  // ---- 文件 ----
  { id: 'save', name: '保存', nameEn: 'Save', category: '文件', categoryEn: 'File', modifier: 0x01, keyCode: 0x16 },
  { id: 'save-as', name: '另存为', nameEn: 'Save as', category: '文件', categoryEn: 'File', modifier: 0x03, keyCode: 0x16 },
  { id: 'open', name: '打开', nameEn: 'Open', category: '文件', categoryEn: 'File', modifier: 0x01, keyCode: 0x12 },
  { id: 'new', name: '新建', nameEn: 'New', category: '文件', categoryEn: 'File', modifier: 0x01, keyCode: 0x11 },
  { id: 'close', name: '关闭', nameEn: 'Close', category: '文件', categoryEn: 'File', modifier: 0x01, keyCode: 0x1A },
  { id: 'print', name: '打印', nameEn: 'Print', category: '文件', categoryEn: 'File', modifier: 0x01, keyCode: 0x13 },

  // ---- 浏览器 ----
  { id: 'new-tab', name: '新建标签页', nameEn: 'New tab', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x17 },
  { id: 'reopen-tab', name: '恢复关闭的标签页', nameEn: 'Reopen closed tab', category: '浏览器', categoryEn: 'Browser', modifier: 0x03, keyCode: 0x17 },
  { id: 'next-tab', name: '下一个标签页', nameEn: 'Next tab', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x2B },
  { id: 'prev-tab', name: '上一个标签页', nameEn: 'Previous tab', category: '浏览器', categoryEn: 'Browser', modifier: 0x03, keyCode: 0x2B },
  { id: 'refresh', name: '刷新', nameEn: 'Refresh', category: '浏览器', categoryEn: 'Browser', modifier: 0x00, keyCode: 0x3E },
  { id: 'hard-refresh', name: '强制刷新', nameEn: 'Hard refresh', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x3E },
  { id: 'back', name: '后退', nameEn: 'Back', category: '浏览器', categoryEn: 'Browser', modifier: 0x04, keyCode: 0x50 },
  { id: 'forward', name: '前进', nameEn: 'Forward', category: '浏览器', categoryEn: 'Browser', modifier: 0x04, keyCode: 0x4F },
  { id: 'zoom-in', name: '放大', nameEn: 'Zoom in', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x2E },
  { id: 'zoom-out', name: '缩小', nameEn: 'Zoom out', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x2D },
  { id: 'zoom-reset', name: '缩放重置', nameEn: 'Reset zoom', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x27 },
  { id: 'fullscreen', name: '全屏', nameEn: 'Fullscreen', category: '浏览器', categoryEn: 'Browser', modifier: 0x00, keyCode: 0x44 },
  { id: 'devtools', name: '开发者工具', nameEn: 'DevTools', category: '浏览器', categoryEn: 'Browser', modifier: 0x00, keyCode: 0x45 },
  { id: 'address-bar', name: '地址栏', nameEn: 'Address bar', category: '浏览器', categoryEn: 'Browser', modifier: 0x01, keyCode: 0x0F },

  // ---- 窗口与系统 ----
  { id: 'lock-screen', name: '锁定电脑', nameEn: 'Lock screen', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x08, keyCode: 0x0F },
  { id: 'run', name: '运行', nameEn: 'Run', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x08, keyCode: 0x15 },
  { id: 'explorer', name: '文件资源管理器', nameEn: 'File Explorer', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x08, keyCode: 0x08 },
  { id: 'show-desktop', name: '显示桌面', nameEn: 'Show desktop', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x08, keyCode: 0x07 },
  { id: 'task-view', name: '任务视图', nameEn: 'Task view', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x08, keyCode: 0x2B },
  { id: 'switch-apps', name: '切换窗口', nameEn: 'Switch windows', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x04, keyCode: 0x2B },
  { id: 'close-window', name: '关闭窗口', nameEn: 'Close window', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x04, keyCode: 0x3D },
  { id: 'screenshot', name: '截屏（系统）', nameEn: 'Print screen', category: '窗口与系统', categoryEn: 'Windows & System', modifier: 0x00, keyCode: 0x46 },

  // ---- 导航 ----
  { id: 'top', name: '回到顶部', nameEn: 'Go to top', category: '导航', categoryEn: 'Navigation', modifier: 0x01, keyCode: 0x4A },
  { id: 'bottom', name: '回到底部', nameEn: 'Go to bottom', category: '导航', categoryEn: 'Navigation', modifier: 0x01, keyCode: 0x4D },
  { id: 'page-up', name: '上一页', nameEn: 'Page up', category: '导航', categoryEn: 'Navigation', modifier: 0x00, keyCode: 0x4B },
  { id: 'page-down', name: '下一页', nameEn: 'Page down', category: '导航', categoryEn: 'Navigation', modifier: 0x00, keyCode: 0x4E },
  { id: 'prev-word', name: '上一个单词', nameEn: 'Previous word', category: '导航', categoryEn: 'Navigation', modifier: 0x01, keyCode: 0x50 },
  { id: 'next-word', name: '下一个单词', nameEn: 'Next word', category: '导航', categoryEn: 'Navigation', modifier: 0x01, keyCode: 0x4F },
  { id: 'select-line-start', name: '选择到行首', nameEn: 'Select to line start', category: '导航', categoryEn: 'Navigation', modifier: 0x02, keyCode: 0x4A },
  { id: 'select-line-end', name: '选择到行尾', nameEn: 'Select to line end', category: '导航', categoryEn: 'Navigation', modifier: 0x02, keyCode: 0x4D },

  // ---- 其它 ----
  { id: 'terminal', name: '打开终端（Linux）', nameEn: 'Open terminal (Linux)', category: '其它', categoryEn: 'Other', modifier: 0x05, keyCode: 0x17 },
];

// 修饰位 → 宏里独立的修饰键键码（长按/松开步骤用）
// 与 hid-constants 的 BROWSER_MACRO_KEY_TO_HID 一致：左Ctrl E0 … 右Win E7
export const MOD_BIT_TO_MACRO_KEY = [
  [0x01, 0xE0], [0x02, 0xE1], [0x04, 0xE2], [0x08, 0xE3],
  [0x10, 0xE4], [0x20, 0xE5], [0x40, 0xE6], [0x80, 0xE7],
];

// 宏步骤动作（与 new-protocol.js 的 MACRO_STEP 一致）
export const MACRO_ACT = { PRESS: 0x01, DOWN: 0x02, UP: 0x03, DELAY: 0x04 };

/**
 * 快捷键 → 宏步骤：模拟真实按键过程
 *   按住修饰键 → 等 holdMs → 按下/松开主键（PRESS）→ 反向松开修饰键
 * 例如 Ctrl+C、holdMs=80（默认）：
 *   DOWN Ctrl → DELAY 200 → PRESS C → UP Ctrl
 */
export function shortcutToMacroSteps(entry, holdMs = 80) {
  const steps = [];
  const mods = MOD_BIT_TO_MACRO_KEY
    .filter(([bit]) => (entry?.modifier || 0) & bit)
    .map(([, code]) => code);
  mods.forEach((code) => steps.push({ action: MACRO_ACT.DOWN, keyCode: code, delay: 0 }));
  const hold = Math.max(0, Math.min(5000, Number(holdMs) || 0));
  if (mods.length && hold > 0) steps.push({ action: MACRO_ACT.DELAY, keyCode: 0, delay: hold });
  steps.push({ action: MACRO_ACT.PRESS, keyCode: entry?.keyCode || 0, delay: 0 });
  mods.slice().reverse().forEach((code) => steps.push({ action: MACRO_ACT.UP, keyCode: code, delay: 0 }));
  return steps;
}

const MOD_SHORT = [
  [0x01, 'Ctrl'], [0x02, 'Shift'], [0x04, 'Alt'], [0x08, 'Win'],
  [0x10, 'RCtrl'], [0x20, 'RShift'], [0x40, 'RAlt'], [0x80, 'RWin'],
];

/** 位掩码 → 显示文本，例如 0x01 + 0x16 → "Ctrl+S" */
export function formatKeys(modifier, keyCode) {
  const parts = [];
  for (const [bit, label] of MOD_SHORT) if ((modifier || 0) & bit) parts.push(label);
  parts.push(KEYCODE_LABELS[keyCode] || ('0x' + Number(keyCode || 0).toString(16)));
  return parts.join('+');
}

/** 校验一条快捷键是否可用（后台管理页/导入时也用） */
export function isValidHotkey(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.name && !item.nameEn) return false;
  const kc = Number(item.keyCode);
  if (!Number.isFinite(kc) || kc <= 0 || kc > 0x73) return false;
  const mod = Number(item.modifier || 0);
  if (mod < 0 || mod > 0xFF) return false;
  return true;
}

function haystack(item, lang) {
  const name = lang === 'en' ? (item.nameEn || item.name || '') : (item.name || item.nameEn || '');
  const alt = lang === 'en' ? (item.name || '') : (item.nameEn || '');
  const cat = lang === 'en' ? (item.categoryEn || item.category || '') : (item.category || '');
  return [name, alt, cat, formatKeys(item.modifier, item.keyCode)].join(' ').toLowerCase();
}

/** 搜索：匹配中英文名称、分类、按键串（Ctrl+C / 复制 / copy 都能搜到） */
export function searchHotkeys(items, query, lang = 'zh') {
  const list = Array.isArray(items) ? items.filter((it) => isValidHotkey(it) && it.enabled !== false) : [];
  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;
  const tokens = q.split(/\s+/).filter(Boolean);
  return list.filter((item) => {
    const h = haystack(item, lang);
    return tokens.every((tk) => h.includes(tk));
  });
}

/** 拉取站点上的快捷键库：先 hotkeys-managed.json（后台管理发布），再 hotkeys.json（默认），都没有用内置 */
export async function loadHotkeyLibrary(baseUrl) {
  const base = baseUrl !== undefined
    ? baseUrl
    : (import.meta && import.meta.env && import.meta.env.BASE_URL) || '/';
  const urls = [`${base}hotkeys-managed.json`, `${base}hotkeys.json`];
  for (const url of urls) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) continue;
      const data = await r.json();
      const items = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);
      const valid = items.filter(isValidHotkey);
      if (valid.length) return valid;
    } catch { /* 试下一个 */ }
  }
  return DEFAULT_HOTKEYS;
}
