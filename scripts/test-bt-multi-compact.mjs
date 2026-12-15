// 回归：蓝牙「多键合一」按键列表改为横向紧凑布局（一行放多个组合键）
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const bt = readFileSync('src/components/BtConfigurator.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');

// 1) 列表容器：纵向 → 横向换行
check('不再使用纵向 space-y-2 列表', !bt.includes('<div className="space-y-2 mb-4">'));
check('多键列表容器为 flex-wrap', bt.includes('<div className="flex flex-wrap items-center gap-2 mb-2">'));
check('每个组合键是一个紧凑 chip', bt.includes('className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 transition-colors ${'));

// 2) V10 间隔输入仍保留，但变窄
check('V10 间隔输入变窄 (w-14)', bt.includes('className="w-14 px-1 py-0.5 text-xs border border-gray-200 rounded-md outline-none focus:border-indigo-400"'));
check('间隔输入有 title', bt.includes("title={t('间隔')}"));

// 3) 旧协议提示只出现一次（不再每行重复）
const hintCount = (bt.match(/旧协议固件不支持逐键间隔/g) || []).length;
check('旧协议不支持间隔的提示只出现 1 处', hintCount === 1, String(hintCount));
check('提示单独放在列表下方', /<\/div>\n\s*\{!isV10 && \(\n\s*<div className="mb-2 text-\[11px\] text-amber-600">\n\s*\{t\('旧协议固件不支持逐键间隔/.test(bt));

// 4) 删除按钮：只对选中项显示，用 ×
check('删除按钮改为 ×（紧凑）', bt.includes('title={t(\'删除\')}') && bt.includes('×'));
check('删除按钮仍是 removeMultiKey', bt.includes('onClick={removeMultiKey}'));

// 5) 添加按钮仍在（受 18 槽位限制）
check('添加按键按钮仍在', bt.includes('+ {t(\'添加按键\')}'));
check('添加按钮仍受槽位限制', bt.includes('{multiSlotLeft > 0 && ('));

// 6) 交互仍可用
check('点 chip 仍会选中 (setMultiIndex)', bt.includes('onClick={() => setMultiIndex(idx)}'));
check('V10 间隔编辑逻辑还在 (delayDraft / setMultiKeyField)', bt.includes("delayDraft['row' + idx]") && bt.includes('setMultiKeyField(idx, { delay: v })'));

// 7) i18n 文案仍在
check('i18n 仍含旧协议提示', i18n.includes("'旧协议固件不支持逐键间隔，需要间隔请插入「延时」动作'"));
check('i18n 仍含添加按键', i18n.includes("'添加按键'"));
check('i18n 仍含删除', i18n.includes("'删除'"));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
