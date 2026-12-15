// 快捷键搜索组件：输入名称 / 按键组合 → 点一下应用到「当前选中的按键」
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLang } from '../context/LanguageContext.jsx';
import { loadHotkeyLibrary, searchHotkeys, formatKeys } from '../services/hotkey-library';
import toast from 'react-hot-toast';

export default function ShortcutSearch({ onApply }) {
  const { t, lang } = useLang();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const boxRef = useRef(null);

  useEffect(() => {
    let alive = true;
    loadHotkeyLibrary().then((list) => { if (alive) setItems(list); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const results = useMemo(() => searchHotkeys(items, q, lang), [items, q, lang]);

  useEffect(() => { setCursor(0); }, [q, open]);

  const pick = (it) => {
    if (!it) return;
    if (typeof onApply === 'function') onApply(it);
    const name = lang === 'en' ? (it.nameEn || it.name) : (it.name || it.nameEn);
    toast.success(t('已应用快捷键：{name}（{keys}）', { name, keys: formatKeys(it.modifier, it.keyCode) }), { id: 'hotkey-search' });
    setQ('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setCursor((c) => Math.min(results.length - 1, c + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[Math.min(cursor, results.length - 1)]); }
  };

  return (
    <div ref={boxRef} className="relative">
      <label className="text-base font-bold text-gray-700 mb-2 block">{t('快捷键搜索')}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 select-none">🔍</span>
        <input
          type="text"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t('搜索快捷键，例如：复制 / 保存 / Ctrl+C / F5')}
          className="w-full pl-9 pr-3 py-2.5 rounded-lg border-2 border-gray-200 text-base outline-none focus:border-indigo-400"
        />
        {q && (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm px-1 cursor-pointer"
            onClick={() => { setQ(''); setOpen(true); }}
            title={t('清空')}>×</button>
        )}
      </div>

      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-lg border border-gray-200 bg-white shadow-lg max-h-[320px] overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-3 py-4 text-sm text-gray-400 text-center">
              {items.length === 0 ? t('快捷键库加载中…') : t('没有匹配的快捷键')}
            </div>
          ) : results.map((it, idx) => {
            const name = lang === 'en' ? (it.nameEn || it.name) : (it.name || it.nameEn);
            const alt = lang === 'en' ? (it.name || '') : (it.nameEn || '');
            const cat = lang === 'en' ? (it.categoryEn || it.category || '') : (it.category || '');
            const active = idx === cursor;
            return (
              <button
                type="button"
                key={it.id || (it.name + '-' + it.keyCode)}
                onMouseEnter={() => setCursor(idx)}
                onClick={() => pick(it)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left cursor-pointer ${active ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}>
                <span className="min-w-0">
                  <span className="text-base font-semibold text-gray-800">{name}</span>
                  {alt && <span className="ml-2 text-xs text-gray-400">{alt}</span>}
                  {cat && <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">{t(cat)}</span>}
                </span>
                <span className="flex-shrink-0 text-sm font-mono font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded px-2 py-0.5">
                  {formatKeys(it.modifier, it.keyCode)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
