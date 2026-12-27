// 回归：配置页 / 连接页语言切换大按钮（与下载页同款、右上角）
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const css = readFileSync('src/index.css', 'utf8');
const lt = readFileSync('src/components/LangToggle.jsx', 'utf8');
const files = ['BtConfigurator.jsx', 'NewProtoConfigurator.jsx', 'KeyboardConfigurator.jsx', 'KeyboardConnector.jsx', 'KeyTestPage.jsx', 'MicGuidePage.jsx'];
const src = Object.fromEntries(files.map((f) => [f, readFileSync('src/components/' + f, 'utf8')]));

check('LangToggle 组件存在', lt.includes('export default function LangToggle') && lt.includes("import { useLang } from '../context/LanguageContext.jsx';"));
check('LangToggle 用 toggleLang 切换', lt.includes('const { lang, toggleLang } = useLang();') && lt.includes('onClick={toggleLang}'));
check('LangToggle 文案 🌐 English / 🌐 中文', lt.includes("const label = lang === 'zh' ? 'English' : '中文';") && lt.includes('🌐 {label}'));
check('LangToggle 支持 fixed 模式（lang-toggle-fixed）', lt.includes("fixed = false") && lt.includes('${fixed ? \' lang-toggle-fixed\' : \'\'}'));

check('CSS：.lang-toggle-btn 大按钮（128px / 1.05rem / 12×22）', css.includes('.lang-toggle-btn {') && css.includes('min-width: 128px') && css.includes('padding: 12px 22px') && css.includes('font-size: 1.05rem') && css.includes('border-radius: 999px'));
check('CSS：fixed 定位右上角 top14 right14', css.includes('.lang-toggle-btn.lang-toggle-fixed { position: fixed; top: 14px; right: 14px; z-index: 50; }'));
check('CSS：移动端自适应（<=640px）', css.includes('@media (max-width: 640px) { .lang-toggle-btn'));

for (const f of files) {
  check(f + ' 引入并使用 LangToggle', src[f].includes("import LangToggle from './LangToggle';") && /<LangToggle(?:\s+fixed)?\s*\/>/.test(src[f]));
  check(f + ' 已无旧的 toggleLang 小按钮', !src[f].includes('onClick={toggleLang}') && !/lang === 'zh' \? 'English' : '中文'/.test(src[f]));
}

check('连接页：LangToggle 固定在右上角（fixed）并挂在根节点', src['KeyboardConnector.jsx'].includes('return (\n    <div className="min-h-screen flex items-center justify-center p-6">\n      <LangToggle fixed />'));
check('连接页：底部旧的语言按钮区已移除', !src['KeyboardConnector.jsx'].includes('{/* Language toggle */}') && !src['KeyboardConnector.jsx'].includes('window.location.reload();'));
check('MicGuidePage：不再手动 localStorage 切换（改由 LangToggle/toggleLang）', !src['MicGuidePage.jsx'].includes("const next = isZh ? 'en' : 'zh';"));
check('Bt 顶栏/NewProto 顶栏/KeyTest 顶栏加了 flex-wrap gap-2，放大按钮不会把按钮挤出', src['BtConfigurator.jsx'].includes('flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20 rounded-xl shadow-sm mb-4') && src['NewProtoConfigurator.jsx'].includes('flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20') && src['KeyTestPage.jsx'].includes('flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
