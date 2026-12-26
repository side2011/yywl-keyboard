// 快捷键库（大库）：内置常用快捷键（Windows / macOS / 办公软件 / 设计软件 / 开发工具），
// 站点上可用 hotkeys-managed.json 覆盖（后台管理页导出上传）。
//
// 数据字段（public/hotkeys.json 与 hotkeys-managed.json 同格式）：
//   id, name, nameEn, platform: windows|macos|linux|any,
//   category, categoryEn, app, appEn, modifier, keyCode,
//   sequence?: [{modifier,keyCode}]（多步组合键，例如 Excel 粘贴数值 = Ctrl+Alt+V → V → Enter）,
//   note, noteEn（备注：平台/版本/软件差异等）
//   modifier 位掩码与页面一致：0x01 左Ctrl / 0x02 左Shift / 0x04 左Alt / 0x08 左Win
//                             0x10 右Ctrl / 0x20 右Shift / 0x40 右Alt / 0x80 右Win
//   keyCode 为 HID usage（与 KEYCODE_LABELS 同一套）
//   macOS 快捷键：Win 位表示 Command ⌘，Alt 位表示 Option ⌥，Ctrl 位表示 Control ⌃，Shift 位表示 Shift ⇧
import { KEYCODE_LABELS } from './hid-constants.js';

const K = {
  A: 0x04, B: 0x05, C: 0x06, D: 0x07, E: 0x08, F: 0x09, G: 0x0A, H: 0x0B, I: 0x0C, J: 0x0D,
  K: 0x0E, L: 0x0F, M: 0x10, N: 0x11, O: 0x12, P: 0x13, Q: 0x14, R: 0x15, S: 0x16, T: 0x17,
  U: 0x18, V: 0x19, W: 0x1A, X: 0x1B, Y: 0x1C, Z: 0x1D,
  Digit1: 0x1E, Digit2: 0x1F, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22,
  Digit6: 0x23, Digit7: 0x24, Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
  Enter: 0x28, Esc: 0x29, Backspace: 0x2A, Tab: 0x2B, Space: 0x2C,
  Minus: 0x2D, Equal: 0x2E, BracketLeft: 0x2F, BracketRight: 0x30, Backslash: 0x31,
  Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36, Period: 0x37, Slash: 0x38,
  F1: 0x3A, F2: 0x3B, F3: 0x3C, F4: 0x3D, F5: 0x3E, F6: 0x3F,
  F7: 0x40, F8: 0x41, F9: 0x42, F10: 0x43, F11: 0x44, F12: 0x45,
  PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48, Insert: 0x49, Home: 0x4A, PageUp: 0x4B,
  Delete: 0x4C, End: 0x4D, PageDown: 0x4E,
  ArrowRight: 0x4F, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
};
const M = { NONE: 0, CTRL: 0x01, SHIFT: 0x02, ALT: 0x04, WIN: 0x08 };

const WIN = 'windows';
const MAC = 'macos';
const LIN = 'linux';
const CATS = {
  edit: ['编辑', 'Edit'], file: ['文件', 'File'], nav: ['导航', 'Navigation'],
  sys: ['窗口与系统', 'Windows & System'], browser: ['浏览器', 'Browser'],
  office: ['办公软件', 'Office'], design: ['设计软件', 'Design'], dev: ['开发工具', 'Developer'], other: ['其它', 'Other'],
};
const APPS = {
  general: ['通用', 'General'], system: ['Windows 系统', 'Windows'], macos: ['macOS 系统', 'macOS'],
  browser: ['浏览器', 'Browser'], explorer: ['文件资源管理器', 'File Explorer'], finder: ['访达', 'Finder'],
  terminal: ['终端', 'Terminal'], excel: ['Excel', 'Excel'], word: ['Word', 'Word'],
  ppt: ['PowerPoint', 'PowerPoint'], ps: ['Photoshop', 'Photoshop'], vscode: ['VS Code', 'VS Code'],
  wechat: ['微信', 'WeChat'], qq: ['QQ', 'QQ'], linux: ['Linux 系统', 'Linux'],
};

// [id, 中文名, 英文名, 平台, 分类, 软件, 修饰位, 键码, 中文备注, 英文备注, 额外字段?]
const RAW = [
  // ================= Windows 通用 =================
  ['copy', '复制', 'Copy', WIN, 'edit', 'general', M.CTRL, K.C, 'Windows 通用；macOS 用 ⌘C', 'Windows; macOS uses ⌘C'],
  ['paste', '粘贴', 'Paste', WIN, 'edit', 'general', M.CTRL, K.V, '', ''],
  ['cut', '剪切', 'Cut', WIN, 'edit', 'general', M.CTRL, K.X, '', ''],
  ['copy-plain', '复制为纯文本/格式', 'Copy as plain text', WIN, 'edit', 'general', M.CTRL | M.SHIFT, K.C, '各软件定义不同（部分为纯文本/复制格式），以软件为准', 'Varies by app'],
  ['paste-plain', '粘贴为纯文本', 'Paste as plain text', WIN, 'edit', 'general', M.CTRL | M.SHIFT, K.V, '部分编辑器/浏览器支持；Excel 用 Ctrl+Alt+V', 'Supported by some editors'],
  ['undo', '撤销', 'Undo', WIN, 'edit', 'general', M.CTRL, K.Z, '', ''],
  ['redo', '重做', 'Redo', WIN, 'edit', 'general', M.CTRL, K.Y, '', ''],
  ['select-all', '全选', 'Select all', WIN, 'edit', 'general', M.CTRL, K.A, '', ''],
  ['find', '查找', 'Find', WIN, 'edit', 'general', M.CTRL, K.F, '', ''],
  ['find-next', '查找下一个', 'Find next', WIN, 'edit', 'general', M.NONE, K.F3, '', ''],
  ['find-prev', '查找上一个', 'Find previous', WIN, 'edit', 'general', M.SHIFT, K.F3, '', ''],
  ['replace', '替换', 'Replace', WIN, 'edit', 'general', M.CTRL, K.H, '', ''],
  ['backspace', '退格', 'Backspace', WIN, 'edit', 'general', M.NONE, K.Backspace, '删除光标前一个字符', 'Delete the character before the cursor'],
  ['delete', '删除', 'Delete', WIN, 'edit', 'general', M.NONE, K.Delete, '删除光标后一个字符 / 选中项', 'Delete forward / selected item'],
  ['delete-word', '删除前一个单词', 'Delete previous word', WIN, 'edit', 'general', M.CTRL, K.Backspace, '', ''],
  ['delete-word-next', '删除后一个单词', 'Delete next word', WIN, 'edit', 'general', M.CTRL, K.Delete, '', ''],
  ['rename', '重命名', 'Rename', WIN, 'edit', 'general', M.NONE, K.F2, '资源管理器重命名；Excel 编辑单元格', 'Rename in Explorer / edit cell in Excel'],
  ['properties', '属性 / 换行', 'Properties / line break', WIN, 'edit', 'general', M.ALT, K.Enter, '资源管理器=属性；Excel=单元格内换行', 'Explorer properties / Excel line break'],
  ['save', '保存', 'Save', WIN, 'file', 'general', M.CTRL, K.S, '', ''],
  ['save-as', '另存为', 'Save as', WIN, 'file', 'general', M.CTRL | M.SHIFT, K.S, '', ''],
  ['open', '打开', 'Open', WIN, 'file', 'general', M.CTRL, K.O, '', ''],
  ['new', '新建', 'New', WIN, 'file', 'general', M.CTRL, K.N, '', ''],
  ['close', '关闭', 'Close', WIN, 'file', 'general', M.CTRL, K.W, '', ''],
  ['print', '打印', 'Print', WIN, 'file', 'general', M.CTRL, K.P, '', ''],
  ['select-line-start', '选择到行首', 'Select to line start', WIN, 'nav', 'general', M.SHIFT, K.Home, '', ''],
  ['select-line-end', '选择到行尾', 'Select to line end', WIN, 'nav', 'general', M.SHIFT, K.End, '', ''],
  ['top', '回到顶部', 'Go to top', WIN, 'nav', 'general', M.CTRL, K.Home, '', ''],
  ['bottom', '回到底部', 'Go to bottom', WIN, 'nav', 'general', M.CTRL, K.End, '', ''],
  ['prev-word', '上一个单词', 'Previous word', WIN, 'nav', 'general', M.CTRL, K.ArrowLeft, '', ''],
  ['next-word', '下一个单词', 'Next word', WIN, 'nav', 'general', M.CTRL, K.ArrowRight, '', ''],
  ['select-prev-word', '选中前一个单词', 'Select previous word', WIN, 'nav', 'general', M.CTRL | M.SHIFT, K.ArrowLeft, '', ''],
  ['select-next-word', '选中后一个单词', 'Select next word', WIN, 'nav', 'general', M.CTRL | M.SHIFT, K.ArrowRight, '', ''],
  ['page-up', '上一页', 'Page up', WIN, 'nav', 'general', M.NONE, K.PageUp, '', ''],
  ['page-down', '下一页', 'Page down', WIN, 'nav', 'general', M.NONE, K.PageDown, '', ''],
  ['esc', '取消 / 关闭', 'Cancel / close', WIN, 'nav', 'general', M.NONE, K.Esc, '关闭对话框、取消当前输入', 'Close dialog / cancel input'],
  ['enter', '确认 / 回车', 'Enter', WIN, 'nav', 'general', M.NONE, K.Enter, '', ''],
  ['rename-again', '重复上一步操作 (F4)', 'Repeat last action (F4)', WIN, 'edit', 'general', M.NONE, K.F4, 'Excel/Office 中重复上一步；Word 中重复操作', 'Repeat last action in Office'],
  // Windows 系统快捷键
  ['clipboard-history', '剪贴板历史', 'Clipboard history', WIN, 'sys', 'system', M.WIN, K.V, 'Win10/11 自带；首次使用需开启剪贴板历史', 'Windows 10/11; enable clipboard history first'],
  ['emoji-panel', '表情符号面板', 'Emoji panel', WIN, 'sys', 'system', M.WIN, K.Period, 'Win10/11 自带', 'Windows 10/11'],
  ['settings', '打开设置', 'Open Settings', WIN, 'sys', 'system', M.WIN, K.I, '', ''],
  ['search-win', '系统搜索', 'Windows search', WIN, 'sys', 'system', M.WIN, K.S, '', ''],
  ['run', '运行', 'Run', WIN, 'sys', 'system', M.WIN, K.R, '', ''],
  ['explorer', '文件资源管理器', 'File Explorer', WIN, 'sys', 'system', M.WIN, K.E, '', ''],
  ['show-desktop', '显示桌面', 'Show desktop', WIN, 'sys', 'system', M.WIN, K.D, '再按一次恢复窗口', 'Press again to restore windows'],
  ['lock-screen', '锁定电脑 / 锁屏', 'Lock screen', WIN, 'sys', 'system', M.WIN, K.L, 'Windows 锁定屏幕（Win+L）', 'Lock Windows (Win+L)', { keywords: '锁屏 锁定屏幕 lock' }],
  ['task-view', '任务视图', 'Task view', WIN, 'sys', 'system', M.WIN, K.Tab, '', ''],
  ['switch-apps', '切换窗口', 'Switch windows', WIN, 'sys', 'system', M.ALT, K.Tab, '按住 Alt 可连续切换', 'Hold Alt to cycle'],
  ['close-window', '关闭窗口', 'Close window', WIN, 'sys', 'system', M.ALT, K.F4, '', ''],
  ['screenshot', '截屏到剪贴板', 'Print screen', WIN, 'sys', 'system', M.NONE, K.PrintScreen, '截全屏到剪贴板；Win+Shift+S 区域截图', 'Full screen to clipboard; Win+Shift+S for region'],
  ['screenshot-save', '截屏并保存文件', 'Screenshot to file', WIN, 'sys', 'system', M.WIN, K.PrintScreen, 'Win10/11 默认保存到“图片\\屏幕截图”', 'Windows 10/11 default Pictures folder'],
  ['screenshot-tool', '区域截图', 'Snipping tool', WIN, 'sys', 'system', M.WIN | M.SHIFT, K.S, 'Win10/11 截图工具，可框选区域', 'Windows 10/11 Snipping Tool'],
  ['projection', '投影 / 切换屏幕', 'Project display', WIN, 'sys', 'system', M.WIN, K.P, '', ''],
  ['quick-link', '快捷链接菜单', 'Quick link menu', WIN, 'sys', 'system', M.WIN, K.X, 'Win+X 打开系统快捷菜单', 'Win+X Power User menu'],
  ['minimize-all', '最小化所有窗口', 'Minimize all', WIN, 'sys', 'system', M.WIN, K.M, '', ''],
  ['restore-all', '还原最小化窗口', 'Restore minimized windows', WIN, 'sys', 'system', M.WIN | M.SHIFT, K.M, '', ''],
  ['snap-left', '窗口贴靠到左侧', 'Snap window left', WIN, 'sys', 'system', M.WIN, K.ArrowLeft, '', ''],
  ['snap-right', '窗口贴靠到右侧', 'Snap window right', WIN, 'sys', 'system', M.WIN, K.ArrowRight, '', ''],
  ['new-desktop', '新建虚拟桌面', 'New virtual desktop', WIN, 'sys', 'system', M.WIN | M.CTRL, K.D, '', ''],
  ['switch-desktop-left', '切换到左侧虚拟桌面', 'Previous virtual desktop', WIN, 'sys', 'system', M.WIN | M.CTRL, K.ArrowLeft, '', ''],
  ['switch-desktop-right', '切换到右侧虚拟桌面', 'Next virtual desktop', WIN, 'sys', 'system', M.WIN | M.CTRL, K.ArrowRight, '', ''],
  ['secure-options', '安全选项（Ctrl+Alt+Del）', 'Security options (Ctrl+Alt+Del)', WIN, 'sys', 'system', M.CTRL | M.ALT, K.Delete, '系统安全界面；网页/普通程序无法拦截或录制', 'System security screen; cannot be intercepted'],
  ['move-monitor-left', '窗口移到左侧显示器', 'Move window to left monitor', WIN, 'sys', 'system', M.WIN | M.SHIFT, K.ArrowLeft, '', ''],
  ['move-monitor-right', '窗口移到右侧显示器', 'Move window to right monitor', WIN, 'sys', 'system', M.WIN | M.SHIFT, K.ArrowRight, '', ''],
  // Windows 浏览器
  ['new-tab', '新建标签页', 'New tab', WIN, 'browser', 'browser', M.CTRL, K.T, '', ''],
  ['close-tab', '关闭标签页', 'Close tab', WIN, 'browser', 'browser', M.CTRL, K.W, '', ''],
  ['reopen-tab', '恢复关闭的标签页', 'Reopen closed tab', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.T, '', ''],
  ['next-tab', '下一个标签页', 'Next tab', WIN, 'browser', 'browser', M.CTRL, K.Tab, '', ''],
  ['prev-tab', '上一个标签页', 'Previous tab', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.Tab, '', ''],
  ['refresh', '刷新', 'Refresh', WIN, 'browser', 'browser', M.NONE, K.F5, '', ''],
  ['hard-refresh', '强制刷新', 'Hard refresh', WIN, 'browser', 'browser', M.CTRL, K.F5, '', ''],
  ['back', '后退', 'Back', WIN, 'browser', 'browser', M.ALT, K.ArrowLeft, '', ''],
  ['forward', '前进', 'Forward', WIN, 'browser', 'browser', M.ALT, K.ArrowRight, '', ''],
  ['zoom-in', '放大', 'Zoom in', WIN, 'browser', 'browser', M.CTRL, K.Equal, '', ''],
  ['zoom-out', '缩小', 'Zoom out', WIN, 'browser', 'browser', M.CTRL, K.Minus, '', ''],
  ['zoom-reset', '缩放重置', 'Reset zoom', WIN, 'browser', 'browser', M.CTRL, K.Digit0, '', ''],
  ['fullscreen', '全屏', 'Fullscreen', WIN, 'browser', 'browser', M.NONE, K.F11, '', ''],
  ['devtools', '开发者工具', 'DevTools', WIN, 'browser', 'browser', M.NONE, K.F12, '', ''],
  ['address-bar', '地址栏', 'Address bar', WIN, 'browser', 'browser', M.CTRL, K.L, '', ''],
  ['incognito', '无痕/隐私窗口', 'Incognito window', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.N, 'Chrome/Edge 打开无痕窗口', 'Chrome/Edge incognito window'],
  ['history', '历史记录', 'History', WIN, 'browser', 'browser', M.CTRL, K.H, '', ''],
  ['downloads', '下载内容', 'Downloads', WIN, 'browser', 'browser', M.CTRL, K.J, '', ''],
  ['bookmark', '收藏本页', 'Bookmark page', WIN, 'browser', 'browser', M.CTRL, K.D, '', ''],
  ['bookmark-manager', '书签管理器', 'Bookmark manager', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.O, '', ''],
  ['view-source', '查看网页源代码', 'View page source', WIN, 'browser', 'browser', M.CTRL, K.U, '', ''],
  ['inspect-element', '检查元素', 'Inspect element', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.C, 'Chrome/Edge 开发者工具检查元素', 'Chrome/Edge DevTools inspect'],
  ['devtools-console', '开发者工具控制台', 'DevTools console', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.J, '', ''],
  ['clear-browsing-data', '清除浏览数据', 'Clear browsing data', WIN, 'browser', 'browser', M.CTRL | M.SHIFT, K.Delete, '', ''],
  ['home-page', '浏览器主页', 'Home page', WIN, 'browser', 'browser', M.ALT, K.Home, '', ''],
  // ================= macOS =================
  ['mac-copy', '复制 (⌘C)', 'Copy (⌘C)', MAC, 'edit', 'general', M.WIN, K.C, 'macOS：⌘=Command；本工具 Win 位对应 Command', 'macOS: Win bit = Command ⌘'],
  ['mac-paste', '粘贴 (⌘V)', 'Paste (⌘V)', MAC, 'edit', 'general', M.WIN, K.V, '', ''],
  ['mac-cut', '剪切 (⌘X)', 'Cut (⌘X)', MAC, 'edit', 'general', M.WIN, K.X, '', ''],
  ['mac-undo', '撤销 (⌘Z)', 'Undo (⌘Z)', MAC, 'edit', 'general', M.WIN, K.Z, '', ''],
  ['mac-redo', '重做 (⇧⌘Z)', 'Redo (⇧⌘Z)', MAC, 'edit', 'general', M.WIN | M.SHIFT, K.Z, '', ''],
  ['mac-select-all', '全选 (⌘A)', 'Select all (⌘A)', MAC, 'edit', 'general', M.WIN, K.A, '', ''],
  ['mac-find', '查找 (⌘F)', 'Find (⌘F)', MAC, 'edit', 'general', M.WIN, K.F, '', ''],
  ['mac-find-next', '查找下一个 (⌘G)', 'Find next (⌘G)', MAC, 'edit', 'general', M.WIN, K.G, '', ''],
  ['mac-find-prev', '查找上一个 (⇧⌘G)', 'Find previous (⇧⌘G)', MAC, 'edit', 'general', M.WIN | M.SHIFT, K.G, '', ''],
  ['mac-save', '保存 (⌘S)', 'Save (⌘S)', MAC, 'file', 'general', M.WIN, K.S, '', ''],
  ['mac-save-as', '另存为 (⇧⌘S)', 'Save as (⇧⌘S)', MAC, 'file', 'general', M.WIN | M.SHIFT, K.S, '', ''],
  ['mac-open', '打开 (⌘O)', 'Open (⌘O)', MAC, 'file', 'general', M.WIN, K.O, '', ''],
  ['mac-new', '新建 (⌘N)', 'New (⌘N)', MAC, 'file', 'general', M.WIN, K.N, '', ''],
  ['mac-close', '关闭窗口 (⌘W)', 'Close (⌘W)', MAC, 'file', 'general', M.WIN, K.W, '', ''],
  ['mac-print', '打印 (⌘P)', 'Print (⌘P)', MAC, 'file', 'general', M.WIN, K.P, '', ''],
  ['mac-quit', '退出应用 (⌘Q)', 'Quit app (⌘Q)', MAC, 'sys', 'macos', M.WIN, K.Q, '', ''],
  ['mac-hide', '隐藏窗口 (⌘H)', 'Hide app (⌘H)', MAC, 'sys', 'macos', M.WIN, K.H, '', ''],
  ['mac-minimize', '最小化窗口 (⌘M)', 'Minimize (⌘M)', MAC, 'sys', 'macos', M.WIN, K.M, '', ''],
  ['mac-fullscreen', '进入/退出全屏 (⌃⌘F)', 'Toggle fullscreen (⌃⌘F)', MAC, 'sys', 'macos', M.CTRL | M.WIN, K.F, '', ''],
  ['mac-force-quit', '强制退出应用 (⌘⌥Esc)', 'Force quit (⌘⌥Esc)', MAC, 'sys', 'macos', M.WIN | M.ALT, K.Esc, '', ''],
  ['mac-lock', '锁定屏幕 / 锁屏 (⌃⌘Q)', 'Lock screen (⌃⌘Q)', MAC, 'sys', 'macos', M.CTRL | M.WIN, K.Q, 'macOS 锁定屏幕', 'Lock macOS screen', { keywords: '锁屏 锁定屏幕 lock' }],
  ['mac-logout', '注销 (⇧⌘Q)', 'Log out (⇧⌘Q)', MAC, 'sys', 'macos', M.WIN | M.SHIFT, K.Q, '', ''],
  ['mac-screenshot-full', '截取整个屏幕 (⇧⌘3)', 'Screenshot full screen (⇧⌘3)', MAC, 'sys', 'macos', M.WIN | M.SHIFT, K.Digit3, 'macOS 自带截图', 'macOS built-in screenshot'],
  ['mac-screenshot-area', '截取所选区域 (⇧⌘4)', 'Screenshot selection (⇧⌘4)', MAC, 'sys', 'macos', M.WIN | M.SHIFT, K.Digit4, '', ''],
  ['mac-screenshot-toolbar', '截图/录屏工具栏 (⇧⌘5)', 'Screenshot toolbar (⇧⌘5)', MAC, 'sys', 'macos', M.WIN | M.SHIFT, K.Digit5, 'macOS Mojave 及以上版本', 'macOS Mojave and later'],
  ['mac-spotlight', '聚焦搜索 Spotlight (⌘空格)', 'Spotlight (⌘Space)', MAC, 'sys', 'macos', M.WIN, K.Space, '', ''],
  ['mac-switch-apps', '切换应用 (⌘Tab)', 'Switch apps (⌘Tab)', MAC, 'sys', 'macos', M.WIN, K.Tab, '', ''],
  ['mac-switch-window', '切换同一应用窗口 (⌘`)', 'Cycle windows (⌘`)', MAC, 'sys', 'macos', M.WIN, K.Backquote, '', ''],
  ['mac-emoji', '表情与符号 (⌃⌘空格)', 'Emoji & symbols (⌃⌘Space)', MAC, 'sys', 'macos', M.CTRL | M.WIN, K.Space, '', ''],
  ['mac-trash', '移到废纸篓 (⌘⌫)', 'Move to Trash (⌘⌫)', MAC, 'file', 'finder', M.WIN, K.Backspace, '访达中选中文件时', 'In Finder with item selected'],
  ['mac-new-folder', '新建文件夹 (⇧⌘N)', 'New folder (⇧⌘N)', MAC, 'file', 'finder', M.WIN | M.SHIFT, K.N, '', ''],
  ['mac-go-to-folder', '前往文件夹 (⇧⌘G)', 'Go to folder (⇧⌘G)', MAC, 'nav', 'finder', M.WIN | M.SHIFT, K.G, '', ''],
  ['mac-finder-up', '上一级文件夹 (⌘↑)', 'Enclosing folder (⌘↑)', MAC, 'nav', 'finder', M.WIN, K.ArrowUp, '', ''],
  ['mac-move-line-start', '光标到行首 (⌘←)', 'Move to line start (⌘←)', MAC, 'nav', 'general', M.WIN, K.ArrowLeft, '', ''],
  ['mac-move-line-end', '光标到行尾 (⌘→)', 'Move to line end (⌘→)', MAC, 'nav', 'general', M.WIN, K.ArrowRight, '', ''],
  ['mac-word-left', '向左移动一个单词 (⌥←)', 'Move word left (⌥←)', MAC, 'nav', 'general', M.ALT, K.ArrowLeft, '', ''],
  ['mac-word-right', '向右移动一个单词 (⌥→)', 'Move word right (⌥→)', MAC, 'nav', 'general', M.ALT, K.ArrowRight, '', ''],
  ['mac-del-word', '删除前一个单词 (⌥⌫)', 'Delete word (⌥⌫)', MAC, 'edit', 'general', M.ALT, K.Backspace, '', ''],
  ['mac-del-line-start', '删除到行首 (⌘⌫)', 'Delete to line start (⌘⌫)', MAC, 'edit', 'general', M.WIN, K.Backspace, '文本编辑中；访达中为移到废纸篓', 'In text editing; Finder: move to Trash'],
  ['mac-select-line-start', '选择到行首 (⇧⌘←)', 'Select to line start (⇧⌘←)', MAC, 'nav', 'general', M.WIN | M.SHIFT, K.ArrowLeft, '', ''],
  ['mac-tab-new', '新建标签页 (⌘T)', 'New tab (⌘T)', MAC, 'browser', 'browser', M.WIN, K.T, '', ''],
  ['mac-tab-reopen', '恢复关闭的标签页 (⇧⌘T)', 'Reopen closed tab (⇧⌘T)', MAC, 'browser', 'browser', M.WIN | M.SHIFT, K.T, '', ''],
  ['mac-refresh', '刷新 (⌘R)', 'Refresh (⌘R)', MAC, 'browser', 'browser', M.WIN, K.R, '', ''],
  ['mac-address-bar', '地址栏 (⌘L)', 'Address bar (⌘L)', MAC, 'browser', 'browser', M.WIN, K.L, '', ''],
  ['mac-bookmark', '收藏本页 (⌘D)', 'Bookmark page (⌘D)', MAC, 'browser', 'browser', M.WIN, K.D, '', ''],
  ['mac-incognito', '无痕/隐私窗口 (⇧⌘N)', 'Incognito window (⇧⌘N)', MAC, 'browser', 'browser', M.WIN | M.SHIFT, K.N, 'Chrome/Edge for macOS', 'Chrome/Edge on macOS'],
  ['mac-devtools', '开发者工具 (⌥⌘I)', 'DevTools (⌥⌘I)', MAC, 'browser', 'browser', M.WIN | M.ALT, K.I, 'Chrome/Edge for macOS', 'Chrome/Edge on macOS'],
  ['mac-zoom-in', '放大 (⌘+)', 'Zoom in (⌘+)', MAC, 'browser', 'browser', M.WIN, K.Equal, '', ''],
  ['mac-zoom-out', '缩小 (⌘−)', 'Zoom out (⌘−)', MAC, 'browser', 'browser', M.WIN, K.Minus, '', ''],
  ['mac-zoom-reset', '缩放重置 (⌘0)', 'Reset zoom (⌘0)', MAC, 'browser', 'browser', M.WIN, K.Digit0, '', ''],
  // ================= Excel（Windows） =================
  ['excel-paste-values', '粘贴数值', 'Paste values', WIN, 'office', 'excel', M.CTRL | M.ALT, K.V, 'Excel 选择性粘贴：Ctrl+Alt+V 打开对话框 → 按 V 选“数值” → Enter 确认', 'Excel Paste Special: Ctrl+Alt+V → V (Values) → Enter', { sequence: [{ modifier: M.CTRL | M.ALT, keyCode: K.V }, { modifier: M.NONE, keyCode: K.V }, { modifier: M.NONE, keyCode: K.Enter }] }],
  ['excel-paste-special', '选择性粘贴', 'Paste special', WIN, 'office', 'excel', M.CTRL | M.ALT, K.V, '打开“选择性粘贴”对话框', 'Open Paste Special dialog'],
  ['excel-format-cells', '设置单元格格式', 'Format cells', WIN, 'office', 'excel', M.CTRL, K.Digit1, '主键盘数字 1', 'Main keyboard 1'],
  ['excel-autosum', '自动求和', 'AutoSum', WIN, 'office', 'excel', M.ALT, K.Equal, '', ''],
  ['excel-create-table', '创建表格 (超级表)', 'Create table', WIN, 'office', 'excel', M.CTRL, K.T, '', ''],
  ['excel-filter', '筛选 / 取消筛选', 'Toggle filter', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.L, '', ''],
  ['excel-flash-fill', '快速填充', 'Flash fill', WIN, 'office', 'excel', M.CTRL, K.E, '', ''],
  ['excel-fill-down', '向下填充', 'Fill down', WIN, 'office', 'excel', M.CTRL, K.D, '', ''],
  ['excel-fill-right', '向右填充', 'Fill right', WIN, 'office', 'excel', M.CTRL, K.R, '', ''],
  ['excel-edit-cell', '编辑单元格', 'Edit cell', WIN, 'office', 'excel', M.NONE, K.F2, '', ''],
  ['excel-wrap-text', '单元格内换行', 'Line break in cell', WIN, 'office', 'excel', M.ALT, K.Enter, '单元格内换行（普通 Enter 是换行到下一格）', 'Line break inside the cell'],
  ['excel-today', '插入当前日期', 'Insert today date', WIN, 'office', 'excel', M.CTRL, K.Semicolon, '主键盘分号', 'Main keyboard semicolon'],
  ['excel-now', '插入当前时间', 'Insert current time', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.Semicolon, '主键盘分号', 'Main keyboard semicolon'],
  ['excel-currency', '货币格式', 'Currency format', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.Digit4, 'Ctrl+Shift+$（Shift+4）', 'Ctrl+Shift+$'],
  ['excel-percent', '百分比格式', 'Percent format', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.Digit5, 'Ctrl+Shift+%', 'Ctrl+Shift+%'],
  ['excel-number', '数值格式', 'Number format', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.Digit1, 'Ctrl+Shift+!', 'Ctrl+Shift+!'],
  ['excel-select-column', '选中整列', 'Select column', WIN, 'office', 'excel', M.CTRL, K.Space, '', ''],
  ['excel-select-row', '选中整行', 'Select row', WIN, 'office', 'excel', M.SHIFT, K.Space, '', ''],
  ['excel-insert-cells', '插入单元格', 'Insert cells', WIN, 'office', 'excel', M.CTRL | M.SHIFT, K.Equal, 'Ctrl+Shift++', 'Ctrl+Shift++'],
  ['excel-delete-cells', '删除单元格', 'Delete cells', WIN, 'office', 'excel', M.CTRL, K.Minus, 'Ctrl+Shift+- 也可', 'Ctrl+Shift+- also works'],
  ['excel-next-sheet', '下一个工作表', 'Next worksheet', WIN, 'office', 'excel', M.CTRL, K.PageDown, '', ''],
  ['excel-prev-sheet', '上一个工作表', 'Previous worksheet', WIN, 'office', 'excel', M.CTRL, K.PageUp, '', ''],
  ['excel-new-sheet', '新建工作表', 'New worksheet', WIN, 'office', 'excel', M.SHIFT, K.F11, '', ''],
  ['excel-absolute-ref', '切换绝对/相对引用', 'Toggle absolute reference', WIN, 'office', 'excel', M.NONE, K.F4, '编辑公式时按 F4', 'While editing a formula'],
  ['excel-recalc', '重新计算', 'Recalculate', WIN, 'office', 'excel', M.NONE, K.F9, '', ''],
  ['excel-bold', '加粗', 'Bold', WIN, 'office', 'excel', M.CTRL, K.B, '', ''],
  ['excel-italic', '斜体', 'Italic', WIN, 'office', 'excel', M.CTRL, K.I, '', ''],
  ['excel-underline', '下划线', 'Underline', WIN, 'office', 'excel', M.CTRL, K.U, '', ''],
  // ================= Word（Windows） =================
  ['word-line1', '单倍行距', 'Single line spacing', WIN, 'office', 'word', M.CTRL, K.Digit1, '', ''],
  ['word-line15', '1.5 倍行距', '1.5 line spacing', WIN, 'office', 'word', M.CTRL, K.Digit5, '', ''],
  ['word-line2', '两倍行距', 'Double line spacing', WIN, 'office', 'word', M.CTRL, K.Digit2, '', ''],
  ['word-page-break', '插入分页符', 'Insert page break', WIN, 'office', 'word', M.CTRL, K.Enter, '', ''],
  ['word-copy-format', '复制格式', 'Copy formatting', WIN, 'office', 'word', M.CTRL | M.SHIFT, K.C, '', ''],
  ['word-paste-format', '粘贴格式', 'Paste formatting', WIN, 'office', 'word', M.CTRL | M.SHIFT, K.V, '', ''],
  ['word-comment', '新建批注', 'Insert comment', WIN, 'office', 'word', M.CTRL | M.ALT, K.M, '', ''],
  ['word-track-changes', '开启/关闭修订', 'Toggle track changes', WIN, 'office', 'word', M.CTRL | M.SHIFT, K.E, '', ''],
  ['word-spellcheck', '拼写和语法检查', 'Spell & grammar check', WIN, 'office', 'word', M.NONE, K.F7, '', ''],
  ['word-thesaurus', '同义词词典', 'Thesaurus', WIN, 'office', 'word', M.SHIFT, K.F7, '', ''],
  ['word-heading1', '标题 1 样式', 'Heading 1 style', WIN, 'office', 'word', M.CTRL | M.ALT, K.Digit1, '', ''],
  ['word-normal-style', '正文样式', 'Normal style', WIN, 'office', 'word', M.CTRL | M.SHIFT, K.N, '', ''],
  ['word-word-count', '字数统计', 'Word count', WIN, 'office', 'word', M.CTRL | M.SHIFT, K.G, '', ''],
  ['word-bold', '加粗', 'Bold', WIN, 'office', 'word', M.CTRL, K.B, '', ''],
  ['word-italic', '斜体', 'Italic', WIN, 'office', 'word', M.CTRL, K.I, '', ''],
  ['word-underline', '下划线', 'Underline', WIN, 'office', 'word', M.CTRL, K.U, '', ''],
  // ================= PowerPoint（Windows） =================
  ['ppt-slideshow', '从头开始放映', 'Start slideshow', WIN, 'office', 'ppt', M.NONE, K.F5, '', ''],
  ['ppt-from-current', '从当前幻灯片放映', 'From current slide', WIN, 'office', 'ppt', M.SHIFT, K.F5, '', ''],
  ['ppt-new-slide', '新建幻灯片', 'New slide', WIN, 'office', 'ppt', M.CTRL, K.M, '', ''],
  ['ppt-black-screen', '放映时黑屏', 'Black screen during slideshow', WIN, 'office', 'ppt', M.NONE, K.B, '仅放映状态下有效', 'Only during slideshow'],
  ['ppt-white-screen', '放映时白屏', 'White screen during slideshow', WIN, 'office', 'ppt', M.NONE, K.W, '仅放映状态下有效', 'Only during slideshow'],
  // ================= Photoshop（Windows） =================
  ['ps-free-transform', '自由变换', 'Free transform', WIN, 'design', 'ps', M.CTRL, K.T, '', ''],
  ['ps-duplicate-layer', '复制图层', 'Duplicate layer', WIN, 'design', 'ps', M.CTRL, K.J, '', ''],
  ['ps-new-layer', '新建图层对话框', 'New layer', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.N, '', ''],
  ['ps-merge-down', '向下合并图层', 'Merge down', WIN, 'design', 'ps', M.CTRL, K.E, '', ''],
  ['ps-merge-visible', '合并可见图层', 'Merge visible', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.E, '', ''],
  ['ps-stamp-visible', '盖印图层', 'Stamp visible', WIN, 'design', 'ps', M.CTRL | M.ALT | M.SHIFT, K.E, '', ''],
  ['ps-group', '图层编组', 'Group layers', WIN, 'design', 'ps', M.CTRL, K.G, '', ''],
  ['ps-ungroup', '取消图层编组', 'Ungroup layers', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.G, '', ''],
  ['ps-invert', '反相', 'Invert', WIN, 'design', 'ps', M.CTRL, K.I, '', ''],
  ['ps-levels', '色阶', 'Levels', WIN, 'design', 'ps', M.CTRL, K.L, '', ''],
  ['ps-curves', '曲线', 'Curves', WIN, 'design', 'ps', M.CTRL, K.M, '', ''],
  ['ps-hue-saturation', '色相/饱和度', 'Hue/saturation', WIN, 'design', 'ps', M.CTRL, K.U, '', ''],
  ['ps-color-balance', '色彩平衡', 'Color balance', WIN, 'design', 'ps', M.CTRL, K.B, '', ''],
  ['ps-desaturate', '去色', 'Desaturate', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.U, '', ''],
  ['ps-image-size', '图像大小', 'Image size', WIN, 'design', 'ps', M.CTRL | M.ALT, K.I, '', ''],
  ['ps-canvas-size', '画布大小', 'Canvas size', WIN, 'design', 'ps', M.CTRL | M.ALT, K.C, '', ''],
  ['ps-deselect', '取消选择', 'Deselect', WIN, 'design', 'ps', M.CTRL, K.D, '', ''],
  ['ps-reselect', '重新选择', 'Reselect', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.D, '', ''],
  ['ps-invert-selection', '反向选择', 'Inverse selection', WIN, 'design', 'ps', M.CTRL | M.SHIFT, K.I, '', ''],
  ['ps-fill-foreground', '填充前景色', 'Fill with foreground color', WIN, 'design', 'ps', M.ALT, K.Delete, '', ''],
  ['ps-fill-background', '填充背景色', 'Fill with background color', WIN, 'design', 'ps', M.CTRL, K.Delete, '', ''],
  ['ps-fit-screen', '适合屏幕显示', 'Fit on screen', WIN, 'design', 'ps', M.CTRL, K.Digit0, '', ''],
  ['ps-actual-pixels', '实际像素 (100%)', 'Actual pixels (100%)', WIN, 'design', 'ps', M.CTRL, K.Digit1, '', ''],
  ['ps-swap-colors', '交换前景/背景色', 'Swap foreground/background colors', WIN, 'design', 'ps', M.NONE, K.X, 'Photoshop 工具快捷键', 'Photoshop tool shortcut'],
  ['ps-default-colors', '恢复默认前景/背景色', 'Default foreground/background colors', WIN, 'design', 'ps', M.NONE, K.D, 'Photoshop 工具快捷键', 'Photoshop tool shortcut'],
  // ================= VS Code（Windows） =================
  ['code-command-palette', '命令面板', 'Command palette', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.P, '', ''],
  ['code-quick-open', '快速打开文件', 'Quick open file', WIN, 'dev', 'vscode', M.CTRL, K.P, '', ''],
  ['code-terminal', '切换集成终端', 'Toggle integrated terminal', WIN, 'dev', 'vscode', M.CTRL, K.Backquote, '', ''],
  ['code-sidebar', '切换侧边栏', 'Toggle sidebar', WIN, 'dev', 'vscode', M.CTRL, K.B, '', ''],
  ['code-explorer', '文件资源管理器视图', 'Explorer view', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.E, '', ''],
  ['code-global-search', '全局搜索', 'Search across files', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.F, '', ''],
  ['code-source-control', '源代码管理', 'Source control', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.G, '', ''],
  ['code-run-debug', '运行和调试', 'Run and debug', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.D, '', ''],
  ['code-extensions', '扩展管理', 'Extensions view', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.X, '', ''],
  ['code-delete-line', '删除当前行', 'Delete line', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.K, '', ''],
  ['code-move-line-up', '上移当前行', 'Move line up', WIN, 'dev', 'vscode', M.ALT, K.ArrowUp, '', ''],
  ['code-move-line-down', '下移当前行', 'Move line down', WIN, 'dev', 'vscode', M.ALT, K.ArrowDown, '', ''],
  ['code-copy-line-up', '向上复制当前行', 'Copy line up', WIN, 'dev', 'vscode', M.SHIFT | M.ALT, K.ArrowUp, '', ''],
  ['code-copy-line-down', '向下复制当前行', 'Copy line down', WIN, 'dev', 'vscode', M.SHIFT | M.ALT, K.ArrowDown, '', ''],
  ['code-comment-line', '切换行注释', 'Toggle line comment', WIN, 'dev', 'vscode', M.CTRL, K.Slash, '', ''],
  ['code-comment-block', '切换块注释', 'Toggle block comment', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.Slash, '', ''],
  ['code-rename-symbol', '重命名符号', 'Rename symbol', WIN, 'dev', 'vscode', M.NONE, K.F2, '', ''],
  ['code-go-definition', '转到定义', 'Go to definition', WIN, 'dev', 'vscode', M.NONE, K.F12, '', ''],
  ['code-find-references', '查找所有引用', 'Find all references', WIN, 'dev', 'vscode', M.SHIFT, K.F12, '', ''],
  ['code-go-line', '跳转到指定行', 'Go to line', WIN, 'dev', 'vscode', M.CTRL, K.G, '', ''],
  ['code-problems', '问题面板', 'Problems panel', WIN, 'dev', 'vscode', M.CTRL | M.SHIFT, K.M, '', ''],
  ['code-format-doc', '格式化文档', 'Format document', WIN, 'dev', 'vscode', M.SHIFT | M.ALT, K.F, '', ''],
  // ================= 其它软件（Windows） =================
  ['wechat-screenshot', '微信截图', 'WeChat screenshot', WIN, 'other', 'wechat', M.ALT, K.A, '微信 Windows 版默认快捷键；不同版本/可在设置里修改', 'WeChat for Windows default; configurable'],
  ['qq-screenshot', 'QQ 截图', 'QQ screenshot', WIN, 'other', 'qq', M.CTRL | M.ALT, K.A, 'QQ Windows 版默认快捷键；不同版本/可在设置里修改', 'QQ for Windows default; configurable'],
  // ================= Linux =================
  ['terminal', '打开终端 (Linux)', 'Open terminal (Linux)', LIN, 'other', 'terminal', M.CTRL | M.ALT, K.T, 'Ubuntu/GNOME 默认；部分发行版不同', 'Ubuntu/GNOME default'],
  ['linux-lock', '锁定屏幕 / 锁屏 (Linux)', 'Lock screen (Linux)', LIN, 'sys', 'linux', M.CTRL | M.ALT, K.L, 'Ubuntu/GNOME 默认', 'Ubuntu/GNOME default', { keywords: '锁屏 锁定屏幕 lock' }],
  ['linux-show-desktop', '显示桌面 (Linux)', 'Show desktop (Linux)', LIN, 'sys', 'linux', M.WIN, K.D, 'Ubuntu/GNOME 默认（Super+D）', 'Ubuntu/GNOME default (Super+D)'],
];

export const DEFAULT_HOTKEYS = RAW.map(([id, name, nameEn, platform, cat, app, modifier, keyCode, note, noteEn, extra]) => {
  const c = CATS[cat] || [cat, cat];
  const a = APPS[app] || [app, app];
  const item = {
    id, name, nameEn, platform,
    category: c[0], categoryEn: c[1],
    app: a[0], appEn: a[1],
    modifier: modifier || 0, keyCode: keyCode || 0,
    note: note || '', noteEn: noteEn || '',
  };
  if (extra && typeof extra === 'object') Object.assign(item, extra);
  return item;
});

export const PLATFORM_LABELS = { windows: 'Windows', macos: 'macOS', linux: 'Linux', any: '通用' };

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

// macOS 显示：⌘ Command、⌃ Control、⌥ Option、⇧ Shift（Win 位 = Command，Alt 位 = Option）
function formatMacKeys(modifier, keyCode) {
  const mod = modifier || 0;
  const parts = [];
  if (mod & 0x01) parts.push('⌃');
  if (mod & 0x10) parts.push('⌃');
  if (mod & 0x04) parts.push('⌥');
  if (mod & 0x40) parts.push('⌥');
  if (mod & 0x02) parts.push('⇧');
  if (mod & 0x20) parts.push('⇧');
  if (mod & 0x08) parts.push('⌘');
  if (mod & 0x80) parts.push('⌘');
  parts.push(KEYCODE_LABELS[keyCode] || ('0x' + Number(keyCode || 0).toString(16)));
  return parts.join('');
}

/** 一条快捷键的按键显示文本（自动处理 macOS 符号与多步 sequence） */
export function entryKeysText(entry, lang = 'zh') {
  if (!entry) return '';
  const override = lang === 'en' ? (entry.keysTextEn || entry.keysText) : (entry.keysText || entry.keysTextEn);
  if (override) return override;
  const seq = Array.isArray(entry.sequence) && entry.sequence.length ? entry.sequence : null;
  const fmt = (c) => (entry.platform === 'macos' ? formatMacKeys(c.modifier, c.keyCode) : formatKeys(c.modifier, c.keyCode));
  if (seq) return seq.map(fmt).join(' → ');
  return fmt({ modifier: entry.modifier, keyCode: entry.keyCode });
}

/** 校验一条快捷键是否可用（后台管理页/导入时也用） */
export function isValidHotkey(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.name && !item.nameEn) return false;
  const mod = Number(item.modifier || 0);
  if (!Number.isFinite(mod) || mod < 0 || mod > 0xFF) return false;
  if (Array.isArray(item.sequence) && item.sequence.length > 0) {
    return item.sequence.every((c) => {
      const kc = Number(c && c.keyCode);
      const m = Number(c && c.modifier ? c.modifier : 0);
      return Number.isFinite(kc) && kc > 0 && kc <= 0x73 && m >= 0 && m <= 0xFF;
    });
  }
  const kc = Number(item.keyCode);
  if (!Number.isFinite(kc) || kc <= 0 || kc > 0x73) return false;
  return true;
}

function haystack(item) {
  return [
    item.name, item.nameEn, item.category, item.categoryEn, item.app, item.appEn,
    item.note, item.noteEn, item.keywords,
    entryKeysText(item, 'zh'), entryKeysText(item, 'en'),
    PLATFORM_LABELS[item.platform] || item.platform || '',
  ].filter(Boolean).join(' ').toLowerCase();
}

/**
 * 搜索：匹配中英文名称、分类、软件、平台、按键串、备注
 * opts.platform: 'all' | 'windows' | 'macos' | 'linux'
 * opts.app: 'all' | appEn 值（如 'Excel'、'Photoshop'、'General'）
 */
export function searchHotkeys(items, query, lang = 'zh', opts = {}) {
  let list = Array.isArray(items) ? items.filter((it) => isValidHotkey(it) && it.enabled !== false) : [];
  if (opts.platform && opts.platform !== 'all') list = list.filter((it) => it.platform === opts.platform || it.platform === 'any');
  if (opts.app && opts.app !== 'all') list = list.filter((it) => (it.appEn || it.app) === opts.app);
  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;
  const tokens = q.split(/\s+/).filter(Boolean);
  return list.filter((item) => {
    const h = haystack(item);
    return tokens.every((tk) => h.includes(tk));
  });
}

// 修饰位 → 宏里独立的修饰键键码（长按/松开步骤用）
// 与 hid-constants 的 BROWSER_MACRO_KEY_TO_HID 一致：左Ctrl E0 … 右Win E7
export const MOD_BIT_TO_MACRO_KEY = [
  [0x01, 0xE0], [0x02, 0xE1], [0x04, 0xE2], [0x08, 0xE3],
  [0x10, 0xE4], [0x20, 0xE5], [0x40, 0xE6], [0x80, 0xE7],
];

// 宏步骤动作（与 new-protocol.js 的 MACRO_STEP 一致）
export const MACRO_ACT = { PRESS: 0x01, DOWN: 0x02, UP: 0x03, DELAY: 0x04 };

const COMBO_GAP_MS = 60; // 多步快捷键：两个组合键之间留的间隔

function comboToMacroSteps(combo, holdMs) {
  const steps = [];
  const mods = MOD_BIT_TO_MACRO_KEY
    .filter(([bit]) => (combo.modifier || 0) & bit)
    .map(([, code]) => code);
  mods.forEach((code) => steps.push({ action: MACRO_ACT.DOWN, keyCode: code, delay: 0 }));
  const hold = Math.max(0, Math.min(5000, Number(holdMs) || 0));
  if (mods.length && hold > 0) steps.push({ action: MACRO_ACT.DELAY, keyCode: 0, delay: hold });
  steps.push({ action: MACRO_ACT.PRESS, keyCode: combo.keyCode || 0, delay: 0 });
  mods.slice().reverse().forEach((code) => steps.push({ action: MACRO_ACT.UP, keyCode: code, delay: 0 }));
  return steps;
}

/**
 * 快捷键 → 宏步骤：模拟真实按键过程
 *   按住修饰键 → 等 holdMs → 按下/松开主键（PRESS）→ 反向松开修饰键
 * 多步快捷键（sequence）会依次展开每个组合键，中间留 60ms 延时。
 * 例如 Ctrl+C、holdMs=80：DOWN Ctrl → DELAY 80 → PRESS C → UP Ctrl
 */
export function shortcutToMacroSteps(entry, holdMs = 80) {
  const combos = Array.isArray(entry && entry.sequence) && entry.sequence.length
    ? entry.sequence
    : [{ modifier: entry && entry.modifier, keyCode: entry && entry.keyCode }];
  const steps = [];
  combos.forEach((combo, idx) => {
    if (idx > 0) steps.push({ action: MACRO_ACT.DELAY, keyCode: 0, delay: COMBO_GAP_MS });
    steps.push(...comboToMacroSteps(combo, holdMs));
  });
  return steps;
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
