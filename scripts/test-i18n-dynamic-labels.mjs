// 回归：英文界面下动态标签（鼠标/多媒体/灯光/按键显示）必须走 t()，不能漏出中文
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const bt = readFileSync('src/components/BtConfigurator.jsx', 'utf8');
const np = readFileSync('src/components/NewProtoConfigurator.jsx', 'utf8');
const kcp = readFileSync('src/components/KeyConfigPanel.jsx', 'utf8');
const i18n = readFileSync('src/i18n.js', 'utf8');

// ---- BtConfigurator 鼠标 Tab（用户截图反馈：英文版鼠标动作显示中文）----
check('BT 鼠标动作按钮渲染用 t(ma.label)', bt.includes('{t(ma.label)}') && !bt.includes('\n                        {ma.label}\n'));
check('BT 鼠标动作没有裸 {ma.label} 文本节点', !/>\s*\{ma\.label\}\s*</.test(bt));
check('BT 鼠标当前配置摘要用 t(ma.label)', bt.includes("return t('鼠标: ') + (ma ? t(ma.label) : t('未知'));"));
check('BT 多媒体按钮文字用 t(mk.label)', bt.includes('{t(mk.label)}'));
check('BT 多媒体当前配置摘要用 t(mk.label)', bt.includes("return t('多媒体: ') + (mk ? t(mk.label) : `0x${(cfg.mediaCode || 0).toString(16)}`);"));
check('BT 灯光模式按钮用 t(m)', bt.includes('{t(m)}\n                    </button>'));
check('BT 灯光颜色 title 用 t(c.label)', bt.includes('title={t(c.label)}'));
check('BT keyCodeToLabel 走 t()', bt.includes("const keyCodeToLabel = (code) => (code ? t(BT_KEYCODE_LABELS[code] || `0x${code.toString(16)}`) : t('无'));"));
check('BT 多键摘要「共 N」有英文文案', bt.includes("t('…(共 {n})', { n: list.length })"));
check('NewProto keyCodeToLabel 走 t()（左Ctrl 等）', np.includes("const keyCodeToLabel = (code) => (code ? t(KEYCODE_LABELS[code] || `0x${code.toString(16)}`) : t('无'));"));
check('NewProto 鼠标按钮已用 t(action.label)', np.includes('{t(action.label)}'));
check('Old 多键标签已用 t(label)', kcp.includes('{t(label)}'));
check('BT 旋钮槽位标签已翻译（旋钮 {n} {pos}）', bt.includes("t('旋钮 {n} {pos}', { n: kn, pos: t(['左', '中', '右'][k]) })"));
check('BT 拖拽 toast 的旋钮槽位名已翻译', bt.includes("t('旋钮槽位 {n}', { n: i - keyCount + 1 })"));
check('英文：Knob 1 Left 槽位文案', i18n.includes("'旋钮 {n} {pos}': 'Knob {n} {pos}'") && i18n.includes("'旋钮槽位 {n}': 'Knob slot {n}'"));

// ---- 动态字典里的 label 全部有英文 ----
function loadEn() {
  const src = readFileSync('src/i18n.js', 'utf8');
  const i = src.indexOf('const en = {');
  const j = src.indexOf('\n};', i);
  return new Function('return {' + src.slice(i + 'const en = {'.length, j) + '\n}')();
}
const en = loadEn();
const labels = new Set();
for (const f of ['src/services/bt-protocol.js', 'src/services/new-protocol.js', 'src/services/hid-constants.js']) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/label:\s*'([^']+)'/g)) if (/[\u4e00-\u9fff]/.test(m[1])) labels.add(m[1]);
}
for (const s of ['鼠标左键', '鼠标中键', '鼠标右键', '滚轮+', '滚轮-', 'Ctrl+滚轮+', 'Ctrl+滚轮-', 'Shift+滚轮+', 'Shift+滚轮-', 'Alt+滚轮+', 'Alt+滚轮-', '向左划屏', '向右划屏', '向上划屏', '向下划屏', '抖音点赞']) labels.add(s);
for (const s of ['灯光关闭', '模式1', '模式2', '模式3', '模式4', '模式5', '红', '橙', '黄', '绿', '青', '蓝', '紫', '高音-']) labels.add(s);
const missing = [...labels].filter((k) => !(k in en));
check('鼠标/多媒体/灯光/按键 label 全部有英文翻译', missing.length === 0, missing.join(' | '));
check('鼠标动作英文翻译正确（Mouse Left/Right）', en['鼠标左键'] === 'Mouse Left' && en['鼠标右键'] === 'Mouse Right' && en['抖音点赞'] === 'Douyin Like');
check('灯光模式文案有英文（Mode 1 / Light Off）', en['模式1'] === 'Mode 1' && en['灯光关闭'] === 'Light Off');
check('灯光颜色英文（Red/Orange/Yellow…）', en['红'] === 'Red' && en['橙'] === 'Orange' && en['紫'] === 'Purple');
check('新增：多键共 N 条的英文', typeof en['…(共 {n})'] === 'string' && en['…(共 {n})'].includes('{n}'));

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
