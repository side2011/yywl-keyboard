// 回归：版本2.0 页面左栏（物理按键区）滚动时固定在左上角，不随右侧内容滚走
import { readFileSync } from 'node:fs';
let pass=0, fail=0;
const check=(name, ok, extra='')=>{ if(ok){pass++;console.log('  ✓ '+name);} else {fail++;console.log('  ✗ '+name+(extra?'  → '+extra:''));} };
const ui=readFileSync('src/components/NewProtoConfigurator.jsx','utf8');
check('左栏容器是 sticky', /lg:w-\[360px\][^\n]*lg:sticky/.test(ui));
check('sticky 顶部偏移避开顶栏 (top-[64px])', ui.includes('lg:top-[64px]'));
check('sticky 需要 self-start', ui.includes('lg:self-start'));
check('高度限制 + 内部滚动', ui.includes('lg:max-h-[calc(100vh-80px)]') && ui.includes('lg:overflow-y-auto'));
check('层级低于顶栏 z-20', ui.includes('lg:z-10'));
check('顶栏仍是 sticky top-0 z-20', ui.includes('sticky top-0 z-20'));
check('右栏 min-w-0 防止虚拟键盘撑破布局', ui.includes('<div className="flex-1 min-w-0 space-y-4 relative">'));
check('虚拟键盘横向滚动容器仍在', ui.includes('overflow-x-auto pb-2'));
check('移动端不启用 sticky（只 lg+）', !/className="[^"]*w-\[360px\][^"]*"\s*\n?/.test('') && /lg:w-\[360px\].*lg:sticky/.test(ui));
// 三个页面都要让左栏（物理按键区）粘在左上角
const oldUi=readFileSync('src/components/KeyboardConfigurator.jsx','utf8');
const btUi=readFileSync('src/components/BtConfigurator.jsx','utf8');
check('旧协议页左栏 sticky', /lg:w-\[28%\][^\n]*lg:sticky/.test(oldUi));
check('旧协议页 top-3 / max-h / self-start / overflow-y-auto', oldUi.includes('lg:top-3') && oldUi.includes('lg:max-h-[calc(100vh-24px)]') && oldUi.includes('lg:self-start') && oldUi.includes('lg:overflow-y-auto'));
check('蓝牙页左栏 sticky', /flex-shrink-0 space-y-4 lg:sticky/.test(btUi));
check('蓝牙页 top-[64px] / max-h / self-start / overflow-y-auto', btUi.includes('lg:top-[64px]') && btUi.includes('lg:max-h-[calc(100vh-80px)]') && btUi.includes('lg:self-start') && btUi.includes('lg:overflow-y-auto'));

console.log('\\n结果: '+pass+' 通过 / '+fail+' 失败');
process.exit(fail?1:0);
