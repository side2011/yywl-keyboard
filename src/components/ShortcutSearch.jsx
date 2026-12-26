// 快捷键搜索：大弹窗列表（支持按名称 / 按键 / 软件 / 平台 / 备注搜索；显示备注与多步快捷键）
// 用法：<ShortcutSearch open={open} onClose={...} onApply={(entry)=>{...}} holdMs={80} onHoldMsChange={setHoldMs} />
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLang } from '../context/LanguageContext.jsx';
import { loadHotkeyLibrary, searchHotkeys, entryKeysText, PLATFORM_LABELS } from '../services/hotkey-library';
import toast from 'react-hot-toast';

const PLATFORM_TABS = [
  { key: 'all', label: '全部' },
  { key: 'windows', label: 'Windows' },
  { key: 'macos', label: 'macOS' },
  { key: 'linux', label: 'Linux' },
];

function platformColor(p) {
  if (p === 'macos') return 'bg-slate-800 text-white';
  if (p === 'windows') return 'bg-blue-100 text-blue-700';
  if (p === 'linux') return 'bg-amber-100 text-amber-700';
  return 'bg-gray-100 text-gray-600';
}

export default function ShortcutSearch({ open, onClose, onApply, holdMs, onHoldMsChange }) {
  const { t, lang } = useLang();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [platform, setPlatform] = useState('all');
  const [app, setApp] = useState('all');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setQ('');
    setPlatform('all');
    setApp('all');
    setCursor(0);
    setLoading(true);
    loadHotkeyLibrary()
      .then((list) => { if (alive) { setItems(list); setLoading(false); } })
      .catch(() => { if (alive) setLoading(false); });
    const timer = setTimeout(() => { try { if (inputRef.current) inputRef.current.focus(); } catch { /* 忽略 */ } }, 30);
    return () => { alive = false; clearTimeout(timer); };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onEsc = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (typeof onClose === 'function') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  const appOptions = useMemo(() => {
    const map = new Map();
    items.forEach((it) => {
      const key = it.appEn || it.app;
      if (!key) return;
      if (!map.has(key)) map.set(key, lang === 'en' ? (it.appEn || it.app) : (it.app || it.appEn));
    });
    return Array.from(map.entries()).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  }, [items, lang]);

  const results = useMemo(
    () => searchHotkeys(items, q, lang, { platform, app }),
    [items, q, lang, platform, app],
  );

  useEffect(() => { setCursor(0); }, [q, platform, app]);

  if (!open) return null;

  const pick = (it) => {
    if (!it) return;
    const name = lang === 'en' ? (it.nameEn || it.name) : (it.name || it.nameEn);
    if (typeof onApply === 'function') onApply(it);
    toast.success(t('已应用快捷键：{name}（{keys}）', { name, keys: entryKeysText(it, lang) }), { id: 'hotkey-search' });
    if (typeof onClose === 'function') onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) setCursor((c) => Math.min(results.length - 1, c + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results.length) pick(results[Math.min(cursor, results.length - 1)]); }
  };

  return (
    <div className="fixed inset-0 z-[65] bg-slate-900/50 flex items-center justify-center p-4"
      onClick={() => { if (typeof onClose === 'function') onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[1300px] max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        {/* 标题栏 */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 bg-gray-50">
          <div className="min-w-0">
            <div className="text-base font-bold text-gray-800">🔍 {t('快捷键搜索')}</div>
            <div className="text-xs text-gray-500 mt-1">{t('按名称、按键、软件或备注搜索；点一条即可应用（支持多步快捷键）')}</div>
          </div>
          <button className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 transition-colors cursor-pointer flex-shrink-0"
            onClick={() => { if (typeof onClose === 'function') onClose(); }} title={t('关闭')}>
            × {t('关闭')}
          </button>
        </div>

        {/* 搜索与筛选 */}
        <div className="px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 select-none">🔍</span>
            <input
              ref={inputRef}
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t('搜索快捷键：名称 / 按键 / 软件 / 备注（例如：粘贴数值、保存、Ctrl+C、Excel）')}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-gray-200 text-base outline-none focus:border-indigo-400"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-gray-500">{t('平台')}:</span>
              {PLATFORM_TABS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPlatform(p.key)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    platform === p.key
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                  }`}>
                  {p.key === 'all' ? t('全部') : p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-gray-500">{t('软件')}:</span>
              <select
                value={app}
                onChange={(e) => setApp(e.target.value)}
                className="rounded-lg border border-gray-200 text-xs px-2 py-1.5 outline-none focus:border-indigo-400 bg-white cursor-pointer">
                <option value="all">{t('全部软件')}</option>
                {appOptions.map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <span className="ml-auto text-gray-400">
              {t('共 {n} 条', { n: results.length })} · {t('↑↓ 选择，Enter 应用，Esc 关闭')}
            </span>
          </div>
          {typeof holdMs === 'number' && typeof onHoldMsChange === 'function' && (
            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs text-gray-500">
              <span>{t('按住修饰键的时长')}:</span>
              <input
                type="number"
                min={0}
                max={5000}
                value={holdMs}
                onChange={(e) => onHoldMsChange(Math.max(0, Math.min(5000, Number(e.target.value) || 0)))}
                className="w-20 rounded-lg border border-gray-200 text-sm px-2 py-1 outline-none focus:border-indigo-400 bg-white"
              />
              <span>ms</span>
              <span className="text-gray-400">{t('例如 80ms：按住 Ctrl → 等 80ms → 按下/松开 C → 松开 Ctrl')}</span>
            </div>
          )}
        </div>

        {/* 结果列表 */}
        <div className="flex-1 overflow-y-auto px-3 py-2">
          {loading && items.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">{t('快捷键库加载中…')}</div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">{t('没有匹配的快捷键')}</div>
          ) : results.map((it, idx) => {
            const name = lang === 'en' ? (it.nameEn || it.name) : (it.name || it.nameEn);
            const alt = lang === 'en' ? (it.name || '') : (it.nameEn || '');
            const cat = lang === 'en' ? (it.categoryEn || it.category || '') : (it.category || '');
            const appLabel = lang === 'en' ? (it.appEn || it.app || '') : (it.app || it.appEn || '');
            const note = lang === 'en' ? (it.noteEn || it.note || '') : (it.note || it.noteEn || '');
            const pf = PLATFORM_LABELS[it.platform] || it.platform || '';
            const active = idx === cursor;
            return (
              <button
                key={it.id}
                type="button"
                onMouseEnter={() => setCursor(idx)}
                onClick={() => pick(it)}
                className={`w-full text-left rounded-xl px-3 py-2.5 mb-1.5 border transition-colors cursor-pointer ${
                  active ? 'bg-indigo-50 border-indigo-300' : 'bg-white border-gray-100 hover:border-indigo-200 hover:bg-gray-50'
                }`}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-gray-800">{name}</span>
                  {alt && <span className="text-xs text-gray-400">{alt}</span>}
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${platformColor(it.platform)}`}>{pf}</span>
                  {appLabel && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">{appLabel}</span>}
                  {cat && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">{t(cat)}</span>}
                  {Array.isArray(it.sequence) && it.sequence.length > 1 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">{t('多步')}</span>
                  )}
                  <span className="ml-auto text-sm font-mono font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-0.5 whitespace-nowrap">
                    {entryKeysText(it, lang)}
                  </span>
                </div>
                {note && <div className="mt-1 text-xs text-gray-500 leading-snug">{note}</div>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
