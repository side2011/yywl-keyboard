// 回归：网页导出的 3 层配置导入快速配置后只剩 1 层
// 网页导出的结构（ConfigListPanel.buildExtra）：
//   { configName, keyboardId, modelKey, keyConfigs: 当前层, extra: { layers: [层1, 层2, 层3] } }
// 旧代码只认 cfg.layers（网页不写这个字段），且只有蓝牙才读 extra.layers →
//   USB 新协议 6 键 3 层配置导入后只剩 1 层。
import { readFileSync } from 'node:fs';

let pass = 0; let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log('  ✓ ' + name); }
  else { fail += 1; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

const ui = readFileSync('quick-config/src/App.jsx', 'utf8');

// ---- 1) 代码结构 ----
check('存在统一的 layersOf 提取函数', ui.includes('const layersOf = (cfg) =>'));
check('优先取 cfg.layers', /layersOf[\s\S]{0,200}Array\.isArray\(cfg\.layers\)/.test(ui));
check('其次取 cfg.extra.layers（网页导出的多层位置）', /layersOf[\s\S]{0,400}cfg\.extra\?\.layers/.test(ui));
check('最后退化到单个 keyConfigs', /layersOf[\s\S]{0,600}return \[cfg\.keyConfigs\]/.test(ui));
check('keyCountOf 也认 extra.layers', ui.includes('(cfg.extra?.layers?.[0]?.length)'));
check('主循环改用 layersOf', ui.includes('const layers = layersOf(cfg);'));
check('首个配置改用 layersOf', ui.includes('const firstLayers = layersOf(first);'));
check('旧的「只有蓝牙读 extra.layers」分支已移除', !ui.includes("if (cfgProto === 'bt' && cfg.extra?.layers"));

// ---- 2) 逻辑推演：用与源码一致的实现跑三种导出格式 ----
const layersOf = (cfg) => {
  if (Array.isArray(cfg.layers) && cfg.layers.length > 0) return cfg.layers;
  if (Array.isArray(cfg.extra?.layers) && cfg.extra.layers.length > 0) return cfg.extra.layers;
  if (Array.isArray(cfg.keyConfigs)) return [cfg.keyConfigs];
  return [];
};

const L1 = [{ mode: 1, keyCode: 4 }, { mode: 0 }];
const L2 = [{ mode: 1, keyCode: 5 }, { mode: 0 }];
const L3 = [{ mode: 1, keyCode: 6 }, { mode: 0 }];

// 网页导出（新协议 3 层）
const webExport = { configName: '6键3层', keyboardId: 'AC632N', modelKey: '6K', keyConfigs: L1, extra: { layers: [L1, L2, L3] } };
check('网页导出（extra.layers）→ 3 层', layersOf(webExport).length === 3, String(layersOf(webExport).length));

// 快速配置自己导出的（顶层 layers）
const qcExport = { configName: '本地', keyboardId: '6K', keyConfigs: L1, layers: [L1, L2, L3] };
check('快速配置导出（顶层 layers）→ 3 层', layersOf(qcExport).length === 3, String(layersOf(qcExport).length));

// 老格式 / 单层配置
const single = { configName: '单层', keyboardId: '3KeyHigh', keyConfigs: L1 };
check('只有 keyConfigs → 1 层', layersOf(single).length === 1, String(layersOf(single).length));
check('空配置 → 0 层', layersOf({}).length === 0);

// 蓝牙 3 层（extra.layers）也要正常
const bt = { configName: 'BT6', keyboardId: 'BT-6+0', keyConfigs: L1, extra: { layers: [L1, L2, L3] } };
check('蓝牙 extra.layers → 3 层', layersOf(bt).length === 3, String(layersOf(bt).length));

// ---- 3) 层数守恒：导入后逐层内容不能混 ----
const got = layersOf(webExport);
check('第1层内容正确', got[0][0].keyCode === 4);
check('第2层内容正确', got[1][0].keyCode === 5);
check('第3层内容正确', got[2][0].keyCode === 6);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
