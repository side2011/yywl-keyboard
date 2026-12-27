// 语言切换大按钮：和下载页的 .lang-toggle 同款（白底紫边、圆角、带 🌐）
// 用于各配置页顶栏；fixed 模式用于连接页（固定在右上角）
import React from 'react';
import { useLang } from '../context/LanguageContext.jsx';

export default function LangToggle({ fixed = false }) {
  const { lang, toggleLang } = useLang();
  const label = lang === 'zh' ? 'English' : '中文';
  return (
    <button
      type="button"
      onClick={toggleLang}
      className={`lang-toggle-btn${fixed ? ' lang-toggle-fixed' : ''}`}
      aria-label={lang === 'zh' ? 'Switch to English' : 'Switch to Chinese'}
      title={lang === 'zh' ? 'Switch to English' : 'Switch to Chinese'}
    >
      🌐 {label}
    </button>
  );
}
