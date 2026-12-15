// 从内置默认快捷键库生成 public/hotkeys.json（管理员后台导出的 hotkeys-managed.json 采用同一格式）
// 用法：node scripts/build-hotkeys-json.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_HOTKEYS } from '../src/services/hotkey-library.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'hotkeys.json');
const data = {
  version: '1',
  updated: new Date().toISOString().slice(0, 10),
  items: DEFAULT_HOTKEYS,
};
fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
console.log(`已生成 public/hotkeys.json，共 ${DEFAULT_HOTKEYS.length} 条`);
