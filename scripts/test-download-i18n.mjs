// 回归：桌面版下载页（public/download.html）要跟随主程序语言设置
//   主程序语言存 localStorage 'yywl-lang'（zh/en），没存过按浏览器语言；
//   下载页以前是纯静态中文，切英文后仍是中文。
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const html = readFileSync('public/download.html', 'utf8');

// ---- 1) 语言来源与主程序一致 ----
check('读取 localStorage 的 yywl-lang', html.includes("localStorage.getItem('yywl-lang')"));
check('没有存过时按浏览器语言判断', html.includes("nav.indexOf('zh') === 0 ? 'zh' : 'en'"));
check('提供 T() 翻译函数并挂到 window', html.includes('window.__DL_T = T;'));
check('导出当前语言', html.includes('window.__DL_LANG = lang;'));

// ---- 2) 词典 ----
const m = html.match(/var EN = ([\s\S]*?)\n\};\n  var lang/);
let EN = {};
try { EN = JSON.parse(m[1] + '\n}'); } catch { /* 下面断言会报 */ }
check('EN 词典可解析', Object.keys(EN).length > 0);
check('词典条数 >= 220', Object.keys(EN).length >= 220, String(Object.keys(EN).length));

// 正文所有中文文本节点都要有译文
const body = html.slice(html.indexOf('<body>'), html.indexOf('<script>'));
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const keys = [...new Set([...body.matchAll(/>([^<>]+)</g)]
  .map((mm) => decode(mm[1]).replace(/\s+/g, ' ').trim())
  .filter((t) => t && /[\u4e00-\u9fff]/.test(t)))];
const missing = keys.filter((k) => !(k in EN));
check('正文中文文本节点全部有英文', missing.length === 0, '缺 ' + missing.length + ' 条: ' + missing.slice(0, 3).join(' / '));

// manifest 里的中文 label / note 也有译文
for (const s of [
  'Windows 10 / 11（64 位）',
  'macOS · Intel 芯片',
  'macOS · Apple 芯片（M 系列）',
  'Linux（AppImage）',
  '国产系统 · x86_64（麒麟 / UOS 便携版）',
  '免安装绿色版，解压即用',
  '首次打开：右键 → 打开；或双击包内「首次打开请双击我.command」',
  '解压即用，无需安装',
]) check('manifest 文案有译文: ' + s.slice(0, 16), s in EN, s);

// ---- 3) 静态翻译与切换 ----
check('有 applyStatic 走 Text 节点', html.includes('document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null)'));
check('英文时设置 html lang="en"', html.includes("document.documentElement.setAttribute('lang', 'en')"));
check('英文时翻译 document.title', html.includes('document.title = T('));
check('hero 有语言切换链接', html.includes('id="langToggle"'));
check('切换按钮写回 yywl-lang 并刷新', /localStorage\.setItem\('yywl-lang', next\)/.test(html) && html.includes('location.reload()'));

// ---- 4) 动态文案走 T() ----
const dyn = [
  "T('版本')",
  "T('构建')",
  "T(pkg.label)",
  "T('下载')",
  "T('尚未发布')",
  "T('✅ 检测到：')",
  "T('📱 检测到移动设备')",
  "T('请在电脑上打开本页面')",
  "T('仅支持电脑')",
  "T('❓ 未能识别系统')",
  "T('请手动选择')",
  "T('该平台尚未发布')",
  "T('暂无可下载的安装包。')",
  "T('文件：')",
  "T('复制')",
  "T('已复制')",
  "T('⚠️ 页面初始化失败')",
  "T('请刷新重试')",
  "T(rec.note)",
  "T(p.note || '尚未发布')",
];
for (const d of dyn) check('动态文案 T(): ' + d, html.includes(d), d);

// ---- 5) 脚本语法 ----
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
let syntaxOk = true;
for (const s of scripts) { try { new Function(s); } catch { syntaxOk = false; } }
check('全部内联脚本语法正确 (' + scripts.length + ' 块)', syntaxOk);

// ---- 6) 翻译逻辑推演（与页面实现同构）----
const T = (key, lang) => (lang !== 'en' ? key : (EN[key] !== undefined ? EN[key] : key));
check('英文：下载 → Download', T('下载', 'en') === 'Download');
check('中文：下载 原样返回', T('下载', 'zh') === '下载');
check('词典没有的键回退中文', T('不存在的键', 'en') === '不存在的键');
check('英文：Windows label', T('Windows 10 / 11（64 位）', 'en') === 'Windows 10 / 11 (64-bit)');

check('下载页有 githubUrl(pkg)（releases/latest/download/<file>）', html.includes("https://github.com/side2011/yywl-keyboard/releases/latest/download/' + encodeURIComponent(pkg.file)"));
check('每个安装包卡片都带 GitHub 链接', (html.match(/'<a class="mini" href="' \+ githubUrl\((?:pkg|p)\)/g) || []).length >= 2);
check('推荐区有 GitHub 提示 (#ghHint)', html.includes('id="ghHint"') && html.includes('海外用户如遇下载慢，可点每个安装包旁的 GitHub 链接：'));
check('GitHub 提示有英文译文', html.includes('"海外用户如遇下载慢，可点每个安装包旁的 GitHub 链接：": "Overseas download slow? Use the GitHub link next to each package: "'));
// ---- 海外用户隐藏本站下载 ----
check('detectOverseas 使用 api.country.is / ipwho.is，失败时区兜底', html.includes('api.country.is') && html.includes('ipwho.is') && html.includes('async function detectOverseas()'));
check('boot 并行检测海外（Promise.all）', html.includes('Promise.all([loadManifest(), detect(), detectOverseas()])'));
check('pkgCard 海外分支只给 GitHub 下载（无 fileUrl）', (() => { const m = html.slice(html.indexOf('function pkgCard'), html.indexOf('async function boot')); return m.includes('? (overseas') && m.includes("githubUrl(pkg) + '\" target=\"_blank\"") && m.includes('fileUrl(pkg)'); })());
check('国产系统列表海外分支只给 GitHub 下载', (() => { const m = html.slice(html.indexOf('国产系统专用包（单独一栏展示）')); return m.includes('? (overseas') && m.includes('githubUrl(p)'); })());
check('推荐按钮海外改 GitHub 并移除 download 属性 / 加 target=_blank', html.includes("$('recBtn').href = githubUrl(rec);") && html.includes("$('recBtn').removeAttribute('download');") && html.includes("$('recBtn').setAttribute('target', '_blank');"));
check('海外提示文案有英文译文', html.includes('"检测到你在海外：已隐藏本站下载按钮，请使用 GitHub Releases 下载（全球 CDN，不占本站流量）："'));
// ---- 2026-12-27: 英文页补齐 manifest 文案 + 大号语言切换 ----
for (const s of ['国产系统 · x86_64（deb 一键安装）','国产系统 · ARM64（deb 一键安装）','国产系统 · x86_64（便携版）','右键 → 打开','双击安装，权限自动配好','国产系统 · x86_64（deb — 一键安装）','国产系统 · ARM64（deb — 一键安装）']) check('manifest 文案有译文: ' + s.slice(0, 20), s in EN, s);
check('大号语言切换按钮：class=lang-toggle', /<button[^>]*id="langToggle"[^>]*class="lang-toggle"/.test(html) || /<button[^>]*class="lang-toggle"[^>]*id="langToggle"/.test(html));
check('语言切换按钮固定在右上角、字号放大', html.includes('.lang-toggle {') && html.includes('position: fixed; top: 14px; right: 14px; z-index: 200;') && html.includes('font-size: 1.05rem') && html.includes('min-width: 128px') && html.includes('padding: 12px 22px'));
check('旧的 hero 小号文字链接已移除', !html.includes('id="langToggle" style="color:#fff;font-size:.82rem;opacity:.85"'));
check('切换按钮文案带地球图标（🌐）', html.includes("el.textContent = '🌐 ' + (lang === 'en' ? '中文' : 'English');"));
console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
