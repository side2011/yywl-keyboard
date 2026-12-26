// src/components/NewProtoConfigurator.jsx
// 新协议 (AC104/AC632N) 专用配置界面 — 支持宏录制、多层管理、丰富鼠标动作
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { isDesktopApp, openActionsWindow, guideUrl } from '../services/env';
import { fetchActionSummary, toSlotMap } from '../services/action-slots';
import { useNavigate } from 'react-router-dom';
import { useDevice } from '../context/DeviceContext.jsx';
import { useKeyDragSwap, swapItems } from '../services/key-drag-swap.js';
import { allLayersEmpty } from '../services/config-empty.js';
import { normSlotConfig } from '../services/config-compare.js';
import { estimateMacroUsage } from '../services/new-protocol.js';
import { useLang } from '../context/LanguageContext.jsx';
import {
  KEY_MODE, KEYCODE_LABELS, MODIFIERS,
  BROWSER_CODE_TO_HID, BROWSER_MOD_TO_BIT, BROWSER_MACRO_KEY_TO_HID,
} from '../services/hid-constants';
import { downloadLogs } from '../services/log-buffer';
import { CHAR_TO_KEY, SHIFT_LEFT } from '../services/char-to-hid';
import ConfirmDialog from './ConfirmDialog';
import ForceUpdateButton from './ForceUpdateButton';
import {
  NEW_MOUSE_ACTIONS, NEW_MEDIA_KEYS, MACRO_STEP, MACRO_STEP_LABELS,
  serializeMacro, deserializeMacro, getNewProtoRgbModes,
} from '../services/new-protocol.js';
import ConfigListPanel from './ConfigListPanel';
import ShortcutSearch from './ShortcutSearch';
import { shortcutToMacroSteps } from '../services/hotkey-library';
import toast from 'react-hot-toast';

// ---- 一键密码: 字符 → HID 按键映射（共享模块，见 services/char-to-hid.js）----

// ---- 虚拟键盘布局 (与 KeyConfigPanel 相同) ----
const mainRows = [
  [{ label: '空', value: 0x00, wide: 1 }, ...Array.from({ length: 12 }, (_, i) => ({ label: `F${i + 13}`, value: 0x68 + i, wide: 1 }))],
  [{ label: 'Esc', value: 0x29, wide: 1 }, ...Array.from({ length: 12 }, (_, i) => ({ label: `F${i + 1}`, value: 0x3A + i, wide: 1 }))],
  [
    { label: '`~', value: 0x35, wide: 1 }, { label: '1!', value: 0x1E, wide: 1 }, { label: '2@', value: 0x1F, wide: 1 },
    { label: '3#', value: 0x20, wide: 1 }, { label: '4$', value: 0x21, wide: 1 }, { label: '5%', value: 0x22, wide: 1 },
    { label: '6^', value: 0x23, wide: 1 }, { label: '7&', value: 0x24, wide: 1 }, { label: '8*', value: 0x25, wide: 1 },
    { label: '9(', value: 0x26, wide: 1 }, { label: '0)', value: 0x27, wide: 1 }, { label: '-_', value: 0x2D, wide: 1 },
    { label: '=+', value: 0x2E, wide: 1 }, { label: 'Bksp', value: 0x2A, wide: 2 }
  ],
  [
    { label: 'Tab', value: 0x2B, wide: 1.5 }, { label: 'Q', value: 0x14, wide: 1 }, { label: 'W', value: 0x1A, wide: 1 },
    { label: 'E', value: 0x08, wide: 1 }, { label: 'R', value: 0x15, wide: 1 }, { label: 'T', value: 0x17, wide: 1 },
    { label: 'Y', value: 0x1C, wide: 1 }, { label: 'U', value: 0x18, wide: 1 }, { label: 'I', value: 0x0C, wide: 1 },
    { label: 'O', value: 0x12, wide: 1 }, { label: 'P', value: 0x13, wide: 1 }, { label: '[{', value: 0x2F, wide: 1 },
    { label: ']}', value: 0x30, wide: 1 }, { label: '\\|', value: 0x31, wide: 1.5 }
  ],
  [
    { label: 'Caps', value: 0x39, wide: 1.8 }, { label: 'A', value: 0x04, wide: 1 }, { label: 'S', value: 0x16, wide: 1 },
    { label: 'D', value: 0x07, wide: 1 }, { label: 'F', value: 0x09, wide: 1 }, { label: 'G', value: 0x0A, wide: 1 },
    { label: 'H', value: 0x0B, wide: 1 }, { label: 'J', value: 0x0D, wide: 1 }, { label: 'K', value: 0x0E, wide: 1 },
    { label: 'L', value: 0x0F, wide: 1 }, { label: ';:', value: 0x33, wide: 1 }, { label: "'\"", value: 0x34, wide: 1 },
    { label: 'Enter', value: 0x28, wide: 2.2 }
  ],
  [
    { label: 'Z', value: 0x1D, wide: 1 }, { label: 'X', value: 0x1B, wide: 1 },
    { label: 'C', value: 0x06, wide: 1 }, { label: 'V', value: 0x19, wide: 1 }, { label: 'B', value: 0x05, wide: 1 },
    { label: 'N', value: 0x11, wide: 1 }, { label: 'M', value: 0x10, wide: 1 }, { label: ',<', value: 0x36, wide: 1 },
    { label: '.>', value: 0x37, wide: 1 }, { label: '/?', value: 0x38, wide: 1 }
  ],
  [
    { label: 'Space', value: 0x2C, wide: 6 },
    { label: 'Menu', value: 0x65, wide: 1 }
  ]
];
const functionGrid = [
  { label: 'PrtSc', value: 0x46 }, { label: 'ScrLk', value: 0x47 }, { label: 'Pause', value: 0x48 },
  { label: 'Insert', value: 0x49 }, { label: 'Delete', value: 0x4C }, { label: 'Home', value: 0x4A },
  { label: 'End', value: 0x4D }, { label: 'PgUp', value: 0x4B }, { label: 'PgDn', value: 0x4E },
];
const numpadKeys = [
  { label: 'Num', value: 0x53, row: 0, col: 0 }, { label: '/', value: 0x54, row: 0, col: 1 },
  { label: '*', value: 0x55, row: 0, col: 2 }, { label: '-', value: 0x56, row: 0, col: 3 },
  { label: '7', value: 0x5F, row: 1, col: 0 }, { label: '8', value: 0x60, row: 1, col: 1 },
  { label: '9', value: 0x61, row: 1, col: 2 }, { label: '+', value: 0x57, row: 1, col: 3, rowspan: 2 },
  { label: '4', value: 0x5C, row: 2, col: 0 }, { label: '5', value: 0x5D, row: 2, col: 1 },
  { label: '6', value: 0x5E, row: 2, col: 2 },
  { label: '1', value: 0x59, row: 3, col: 0 }, { label: '2', value: 0x5A, row: 3, col: 1 },
  { label: '3', value: 0x5B, row: 3, col: 2 }, { label: 'Enter', value: 0x58, row: 3, col: 3, rowspan: 2 },
  { label: '0', value: 0x62, row: 4, col: 0, colspan: 2 }, { label: '.', value: 0x63, row: 4, col: 2 },
];

const getWidthClass = (wide) => {
  if (wide >= 6) return 'flex-1';
  if (wide >= 2.2) return 'w-28';
  if (wide >= 2) return 'w-24';
  if (wide >= 1.8) return 'w-20';
  if (wide >= 1.5) return 'w-16';
  return 'w-14';
};

const keyBase = 'h-11 px-1.5 text-sm border rounded-lg transition-all flex items-center justify-center cursor-pointer select-none font-medium';
const keyNormal = `${keyBase} bg-slate-100 text-slate-700 border-slate-200 hover:bg-indigo-100 hover:text-indigo-700 hover:border-indigo-300`;
const keyActive = `${keyBase} bg-indigo-500 text-white border-indigo-500 shadow`;
const chipBase = 'px-4 py-2 text-base rounded-lg border transition-colors cursor-pointer select-none font-medium';
const chipActive = `${chipBase} bg-indigo-600 text-white border-indigo-600`;
const chipNormal = `${chipBase} bg-white text-gray-600 border-gray-200 hover:border-indigo-300 hover:text-indigo-600`;
const tabActive = 'flex-1 px-4 py-2.5 text-base font-semibold text-center transition-colors cursor-pointer rounded-lg bg-indigo-600 text-white';
const tabNormal = 'flex-1 px-4 py-2.5 text-base font-semibold text-center transition-colors cursor-pointer rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100';

function createDefaultConfig(count) {
  return Array.from({ length: count }, () => ({
    mode: 0, modifier: 0, keyCode: 0, mouseButton: 0, mouseX: 0, mouseY: 0,
    mouseScroll: 0, mediaCode: null, multiKeys: [], macroSteps: [],
  }));
}

// ---- 虚拟键盘子组件 ----
export function VirtualKeyboard({ onSelect, selectedCode, t, allowModifiers = false }) {
  // 修饰键是否可用由调用方决定（按键配置页有独立的修饰键多选，宏编辑页用插入面板里的修饰键按钮）
  const handleKeyClick = (label, value) => { if (!allowModifiers && value >= 0xE0 && value <= 0xE7) return; onSelect(value); };
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex flex-row gap-3 min-w-[1100px]">
        <div className="flex-shrink-0">
          {mainRows.map((row, ri) => (
            <div key={ri} className="flex gap-1 mb-2">
              {row.map((key, ki) => (
                <button key={ki} className={`${selectedCode === key.value ? keyActive : keyNormal} ${getWidthClass(key.wide)}`}
                  onClick={() => handleKeyClick(key.label, key.value)}>
                  <span>{key.value === 0x00 ? t('空') : key.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-row gap-3">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              {functionGrid.map((key, idx) => (
                <button key={idx} className={`${selectedCode === key.value ? keyActive : keyNormal} w-16`}
                  onClick={() => handleKeyClick(key.label, key.value)}>
                  <span>{key.label}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <button className={`${selectedCode === 0x52 ? keyActive : keyNormal} w-12`} onClick={() => handleKeyClick('↑', 0x52)}>↑</button>
              <div className="flex gap-1.5">
                <button className={`${selectedCode === 0x50 ? keyActive : keyNormal} w-11`} onClick={() => handleKeyClick('←', 0x50)}>←</button>
                <button className={`${selectedCode === 0x51 ? keyActive : keyNormal} w-11`} onClick={() => handleKeyClick('↓', 0x51)}>↓</button>
                <button className={`${selectedCode === 0x4F ? keyActive : keyNormal} w-11`} onClick={() => handleKeyClick('→', 0x4F)}>→</button>
              </div>
            </div>
          </div>
          {/* 数字区: 显式网格坐标定位 (4 列 × 5 行)
              行高与主键盘一致 (h-11 = 2.75rem), 跨行键用 height:100% 自动填满
              「行 + 间距」, 不再写死高度 (原来的 5.75rem 比两行实际高度短 2px) */}
          <div
            className="grid gap-1.5 content-start self-start"
            style={{ gridTemplateColumns: 'repeat(4, 3.5rem)', gridAutoRows: '2.75rem' }}
          >
            {numpadKeys.map((key) => (
              <button
                key={`numpad-${key.value}`}
                className={selectedCode === key.value ? keyActive : keyNormal}
                style={{
                  width: '100%',
                  height: '100%',
                  gridColumn: `${key.col + 1} / span ${key.colspan || 1}`,
                  gridRow: `${key.row + 1} / span ${key.rowspan || 1}`,
                }}
                onClick={() => handleKeyClick(key.label, key.value)}
              >
                <span>{key.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 主组件
// ============================================================
export default function NewProtoConfigurator() {
  const { t, lang, toggleLang } = useLang();
  const navigate = useNavigate();
  const { device, model, modelId, modelName, disconnectDevice, deviceInfo, getNewHandler } = useDevice();

  // 防御性钳位: 部分新芯片 0x0B 会返回垃圾值 (如 keyCount=0, layerCount=221)
  const keyCount = Math.min(Math.max(deviceInfo?.keyCount || model?.keyCount || 3, 1), 16);
  const layerCount = Math.min(Math.max(deviceInfo?.layerCount || 1, 1), 16);
  // 灯光能力：0x0B 的 backlightType 只是"声明"，部分固件填 0 但实际支持 0x09/0x0A，
  // 所以再加一次探测（见下面的 ledProbe）—— C# 上位机也从不拿这个字节隐藏界面。
  const [ledProbeOk, setLedProbeOk] = useState(null); // null=未探测 / true=有响应 / false=没响应
  const hasBacklight = (deviceInfo?.backlightType || 0) > 0 || ledProbeOk === true;
  // 方向键款判定: 新协议方向键固件 0x0B 型号名字符串含 "Arrow" (与 C# 上位机一致);
  // 部分固件版本 0x0B 无型号名 (实测 dataLen=7), 此时用 layoutId=1 兜底识别 —
  // 实测方向键 keyCount=4/layerCount=1/layoutId=1/backlightType=1, 麦克风款 layoutId=5, 互不重叠
  // 旋钮（编码器）数量：4+1 款会报 encoderCount=1
  const encoderCount = Math.max(0, Math.min(deviceInfo?.encoderCount || 0, 8));
  // 方向键款判定: 新协议方向键固件 0x0B 型号名字符串含 "Arrow"
  // 兜底用 layoutId=1，但 **必须排除带旋钮的款**：
  // 实测 4+1 旋钮款也是 keyCount=4 / layoutId=1 / encoderCount=1，之前被误判成方向键
  // → 界面显示成方向键布局（K1 上、K2/K3/K4 一排），旋钮也没了。
  const isArrowKeys = deviceInfo?.keyCount === 4 && encoderCount === 0 && (
    (typeof deviceInfo?.modelName === 'string' && /arrow/i.test(deviceInfo.modelName)) ||
    deviceInfo?.layoutId === 1
  );

  // 旋钮槽位：只有 0x0B 报 encoderCount>0 才探测（只读 READ_KEY，不写设备）。
  // 探测成功就把这三个动作当作"额外槽位"，接在按键后面一起读 / 写 / 保存。
  const [knobSlots, setKnobSlots] = useState(null); // null=未探测或不支持；数组=三个动作的 keyIdx
  // 探测是否已完成：没完成前先别读配置，否则只按 keyCount 读，旋钮三段永远读不出来
  const [slotsResolved, setSlotsResolved] = useState(false);
  // 显示顺序（用户要求）：左转 / 按下 / 右转
  // 设备槽位（硬件确认）：4=一个旋转方向(音量减=左转) 5=另一个方向(音量加=右转) 6=按下(静音)
  //   → 左转=offset0(槽4)  按下=offset2(槽6)  右转=offset1(槽5)
  const KNOB_DISPLAY = [
    { offset: 0, label: '左转' },
    { offset: 2, label: '按下' },
    { offset: 1, label: '右转' },
  ];
  const knobCount = knobSlots ? knobSlots.length : 0;
  const totalSlots = keyCount + knobCount;
  const slotsReady = encoderCount === 0 || slotsResolved; // 可以开始读配置了吗

  // ---- 核心状态 ----
  const [keyConfigs, setKeyConfigs] = useState(() => createDefaultConfig(totalSlots));
  const [selectedKey, setSelectedKey] = useState(0);
  const [copyAllOpen, setCopyAllOpen] = useState(false);
  // 桌面版里已配置的扩展动作（网页版拿不到 → 空对象）
  const [actionNames, setActionNames] = useState({});
  useEffect(() => { fetchActionSummary().then((s) => setActionNames(toSlotMap(s))); }, []);
  const [activeTab, setActiveTab] = useState(0); // 0=键盘 1=鼠标 2=多媒体 3=宏 4=组合键
  const [currentLayer, setCurrentLayer] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  // 宏体积提示：设备 Flash 有限，宏太大时可能只进了内存、拔插后丢失
  // （实测 6 键新协议：宏录入很大 → 当场能用，拔插后配置全没）
  const [macroWarn, setMacroWarn] = useState(null);
  const MACRO_WARN_TOTAL = 2048;   // 一层所有宏合计超过这个字节数就提示
  const MACRO_WARN_PER_KEY = 512;  // 单个宏超过这个字节数也提示
  const [loadingAction, setLoadingAction] = useState(''); // 'read' | 'save' | ''

  // 保存/读取期间连键盘快捷键一起拦掉（遮罩只挡鼠标，键盘事件仍会进组件）
  useEffect(() => {
    if (!loading) return undefined;
    const block = (e) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('keydown', block, true);
    window.addEventListener('keyup', block, true);
    return () => {
      window.removeEventListener('keydown', block, true);
      window.removeEventListener('keyup', block, true);
    };
  }, [loading]);
  const isReadingRef = useRef(false); // 防重入: React 19 Strict Mode 会双重调用 useEffect
  const isSavingRef = useRef(false); // 防重入: 防止保存被并发调用
  const allLayerConfigsRef = useRef([]); // 缓存所有层的配置，首次连接时一次性读取

  // 硬件确认（2026-11-30，型号 KB_4K_1E_D0_1L_P1_S1_B1）：
  //   0x0B 返回 04 01 00 01 01 01 01 = K4 / E1 / D0 / L1 / P1 / S1 / B1
  //   整层共 7 个功能位置：
  //     0~3 = 物理按键 1~4
  //     4   = 编码器一个方向（默认 音量减）
  //     5   = 编码器另一个方向（默认 音量加）
  //     6   = 编码器按下（默认 静音）
  //   → 所以旋钮三段就是 keyCount+0 / +1 / +2，顺序为 左转 / 右转 / 按下
  // 旋钮槽位探测（只读，不写设备）：设备报 encoderCount>0 时试两套候选序号
  //   A: 接在按键后面 [keyCount, keyCount+1, keyCount+2]
  //   B: 高位槽（与蓝牙款 16/17/18 一致）[0x10, 0x11, 0x12]
  // 三个都能 READ_KEY 回来 → 认定这套就是旋钮的左转/按下/右转
  useEffect(() => {
    if (!encoderCount || knobSlots) return undefined;
    let cancelled = false;
    (async () => {
      const handler = getNewHandler && getNewHandler();
      if (!handler) return;
      for (const scheme of [[keyCount, keyCount + 1, keyCount + 2], [0x10, 0x11, 0x12]]) {
        try {
          const ok = await handler.probeSlots(scheme);
          if (cancelled) return;
          console.log('[NewProto] 旋钮槽位探测 ' + scheme.join('/') + ' → ' + (ok ? '可用 ✓' : '不可用'));
          if (ok) {
            setKnobSlots(scheme);
            setSlotsResolved(true);
            return;
          }
        } catch (e) {
          console.warn('[NewProto] 旋钮槽位探测异常 ' + scheme.join('/') + ': ' + e.message);
        }
      }
      if (!cancelled) console.warn('[NewProto] 旋钮槽位探测: 两套序号都不可用，本款旋钮暂不支持配置');
      if (!cancelled) setSlotsResolved(true);
    })();
    return () => { cancelled = true; };
  }, [encoderCount, keyCount, knobSlots]);

  // 键盘 tab 状态
  const [capturing, setCapturing] = useState(false);
  const capturingRef = useRef(false);

  // 宏录制状态
  const [macroRecording, setMacroRecording] = useState(false);
  const macroRecordingRef = useRef(false);
  const macroStepsRef = useRef([]);
  const [passwordText, setPasswordText] = useState(''); // 一键密码输入
  const [insertKeyOpen, setInsertKeyOpen] = useState(false); // 手动插入/修改按键弹窗
  const [hotkeyHoldMs, setHotkeyHoldMs] = useState(80); // 快捷键生成宏时：按住修饰键的时长(ms)，默认 80
  const [hotkeySearchOpen, setHotkeySearchOpen] = useState(false); // 快捷键搜索浮层（默认收起，不占宏工作区）
  const lastStepTimeRef = useRef(0);
  const heldKeysRef = useRef(new Map()); // keyCode → timestamp
  const [selectedStepIdx, setSelectedStepIdx] = useState(null); // 选中的宏步骤索引，用于插入延时
  // 改键模式：点击某个已录好的步骤 → 进入该模式，再点虚拟键盘就"替换"这一步的按键
  const [replaceStepIdx, setReplaceStepIdx] = useState(null);
  const [macroPickerAction, setMacroPickerAction] = useState(MACRO_STEP.PRESS); // 插入/修改按键时选择的动作：按下/长按/松开
  // 宏「插入/修改按键」弹窗：按 Esc 关闭（同时退出改键状态）
  useEffect(() => {
    if (!insertKeyOpen) return undefined;
    const onEsc = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setInsertKeyOpen(false);
      setReplaceStepIdx(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [insertKeyOpen]);

  // 灯光 tab 状态
  const rgbModes = getNewProtoRgbModes() || [];
  const [ledMode, setLedMode] = useState(0);
  const [ledColors, setLedColors] = useState(() => Array.from({ length: 16 }, () => ({ r: 0, g: 0, b: 0 })));
  const [ledLoading, setLedLoading] = useState(false);

  const tabs = [
    { label: t('键盘'), mode: KEY_MODE.KEYBOARD },
    { label: t('鼠标'), mode: KEY_MODE.MOUSE },
    { label: t('多媒体'), mode: KEY_MODE.MEDIA },
    { label: t('宏(多键合一)'), mode: KEY_MODE.MACRO },
    { label: t('扩展'), mode: -2 },
    ...(hasBacklight ? [{ label: t('灯光'), mode: -1 }] : []),
  ];
  const extTabIndex = tabs.findIndex((x) => x.mode === -2);
  const ledTabIndex = tabs.findIndex((x) => x.mode === -1);

  // ---- 初始化 / 自动读取 ----
  useEffect(() => {
    setKeyConfigs(createDefaultConfig(totalSlots));
    setSelectedKey(0);
    setActiveTab(0);
  }, [keyCount, knobCount]);

  useEffect(() => {
    if (!device || !device.opened) { setIsConnected(false); return; }
    setIsConnected(true);
    // 带旋钮的款：等旋钮槽位探测完成再读，否则按 keyCount 读，旋钮三段读不到
    if (!slotsReady) {
      console.log('[NewProto] 等待旋钮槽位探测完成后再读取配置...');
      return;
    }
    if (deviceInfo) {
      // 首次连接: 一次性读取所有层配置
      (async () => {
        if (isReadingRef.current) return;
        isReadingRef.current = true;
        try {
          setLoading(true);
          setLoadingAction('read');
          toast.loading(t('正在从键盘读取配置...'), { id: 'read' });
          const handler = getNewHandler();
          if (!handler) throw new Error('Protocol handler not available');
          const lc = deviceInfo.layerCount || 1;
          // 换设备先清缓存，避免上一台（如 3 层 6 键）的层数据残留到这一台（如 1 层 2 键）
          allLayerConfigsRef.current = [];
          const allConfigs = [];
          for (let l = 0; l < lc; l++) {
            const configs = await handler.readLayer(l, totalSlots);
            allConfigs.push(configs);
          }
          allLayerConfigsRef.current = allConfigs;
          setKeyConfigs(allConfigs[0]);
          setCurrentLayer(0);
          toast.success(t('配置读取成功！'), { id: 'read' });
        } catch (e) {
          toast.error(t('读取配置失败: {msg}', { msg: e.message }), { id: 'read' });
        } finally {
          setLoading(false);
          setLoadingAction('');
          isReadingRef.current = false;
        }
      })();
      // 自动读取灯光配置（同时兼顾 backlightType=0 但实际支持灯光的固件）
      {
        const handler = getNewHandler();
        const declared = (deviceInfo.backlightType || 0) > 0;
        if (handler) {
          handler.readLedLayer(0).then(led => {
            setLedProbeOk(true);   // 有响应 → 认为支持灯光（即使 0x0B 没声明）
            setLedMode(led.mode);
            console.log('[NewProto] 灯光 sleepAllow(设备值)=' + led.sleepAllow + '（不开放给用户改）');
            if (led.colors && led.colors.length > 0) {
              setLedColors(Array.from({ length: 16 }, (_, i) => led.colors[i] || { r: 0, g: 0, b: 0 }));
            }
            if (!declared) {
              console.log('[NewProto] 0x0B 声明无灯光，但 0x0A 有响应 → 显示灯光页');
            }
          }).catch(e => {
            if (!declared) {
              setLedProbeOk(false);
              console.log('[NewProto] 0x0A 无响应，按"无灯光"处理:', e.message);
            } else {
              console.warn('[NewProto] 自动读取灯光配置失败:', e.message);
            }
          });
        }
      }
    }
  }, [device, deviceInfo, slotsReady, totalSlots]);

  useEffect(() => {
    if (!device) {
      toast.error(t('设备已断开，请重新连接'));
      navigate('/');
    }
  }, [device]);

  // ---- 按键捕获 (键盘 tab) ----
  useEffect(() => {
    if (!capturing && !macroRecording) return;
    const handler = (e) => {
      e.preventDefault();
      e.stopPropagation();

      // 宏录制模式
      if (macroRecording && macroRecordingRef.current) {
        if (e.code === 'Escape' && !BROWSER_MACRO_KEY_TO_HID[e.code]) {
          // Esc 停止录制 (但只有非修饰键的 Esc 才停止)
          if (!e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
            stopMacroRecording();
            return;
          }
        }
        const hidCode = BROWSER_MACRO_KEY_TO_HID[e.code];
        if (hidCode === undefined) return;
        handleMacroKeyDown(hidCode, e);
        return;
      }

      // 普通键盘捕获
      if (!capturing || !capturingRef.current) return;
      if (BROWSER_MOD_TO_BIT[e.code] !== undefined) return;
      if (e.code === 'Escape') {
        setCapturing(false);
        capturingRef.current = false;
        return;
      }
      const hidCode = BROWSER_CODE_TO_HID[e.code];
      if (hidCode === undefined) return;
      let modifier = 0;
      if (e.ctrlKey) modifier |= (e.code === 'ControlRight' ? 0x10 : 0x01);
      if (e.shiftKey) modifier |= (e.code === 'ShiftRight' ? 0x20 : 0x02);
      if (e.altKey) modifier |= (e.code === 'AltRight' ? 0x40 : 0x04);
      if (e.metaKey) modifier |= (e.code === 'MetaRight' ? 0x80 : 0x08);
      updateConfig({ mode: KEY_MODE.KEYBOARD, keyCode: hidCode, modifier });
      setCapturing(false);
      capturingRef.current = false;
    };

    const keyUpHandler = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (macroRecording && macroRecordingRef.current) {
        const hidCode = BROWSER_MACRO_KEY_TO_HID[e.code];
        if (hidCode !== undefined) handleMacroKeyUp(hidCode, e);
      }
    };

    // 窗口失焦（如 Alt+Tab 切到别的程序、或系统抢走按键导致收不到 keyup）：
    // 把仍处于按住状态的键收尾成 PRESS/UP，避免宏回放时按键卡住
    const onWindowBlur = () => {
      if (macroRecording && macroRecordingRef.current) finalizeHeldMacroKeys();
    };
    // 录制中被关闭页面/标签（如 Ctrl+W）时提醒一下，避免把刚录的步骤丢了
    const onBeforeUnload = (e) => {
      if (macroRecording && macroRecordingRef.current) { e.preventDefault(); e.returnValue = ''; }
    };

    window.addEventListener('keydown', handler, true);
    window.addEventListener('keyup', keyUpHandler, true);
    window.addEventListener('blur', onWindowBlur);
    if (macroRecording) window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('keydown', handler, true);
      window.removeEventListener('keyup', keyUpHandler, true);
      window.removeEventListener('blur', onWindowBlur);
      if (macroRecording) window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [capturing, macroRecording]);

  // ---- 配置操作 ----
  const currentConfig = keyConfigs[selectedKey] || { mode: 0 };

  const updateConfig = useCallback((partial) => {
    setKeyConfigs(prev => {
      const n = [...prev];
      const old = n[selectedKey] || {};
      // 切换模式时把不属于新模式的动作字段清掉（宏步骤/多键列表保留，切回来不丢）
      if (partial.mode !== undefined && partial.mode !== old.mode) {
        n[selectedKey] = {
          ...old,
          keyCode: 0, modifier: 0,
          mouseButton: 0, mouseX: 0, mouseY: 0, mouseScroll: 0,
          mediaCode: null,
          ...partial,
        };
      } else {
        n[selectedKey] = { ...old, ...partial };
      }
      // 同步到缓存
      const cached = [...allLayerConfigsRef.current];
      cached[currentLayer] = n;
      allLayerConfigsRef.current = cached;
      return n;
    });
  }, [selectedKey, currentLayer]);

  // 只勾修饰键也要算"键盘"配置（原来没设 mode，导致左栏一直显示未设置）
  const toggleModifier = (bit) => updateConfig({
    mode: KEY_MODE.KEYBOARD,
    modifier: (currentConfig.modifier || 0) ^ bit,
  });

  // 自动切换 tab 到当前配置的 mode
  useEffect(() => {
    if (currentConfig.mode) {
      const idx = tabs.findIndex(tab => tab.mode === currentConfig.mode);
      if (idx >= 0) setActiveTab(idx);
    }
    setSelectedStepIdx(null); // 切换按键时清除步骤选中
  }, [selectedKey]);

  // ---- 读取/保存 ----
  const handleReadConfig = async () => {
    if (isReadingRef.current) {
      console.log('[NewProto] 读取已在进行中, 跳过重复调用 (React Strict Mode double invoke)');
      return;
    }
    isReadingRef.current = true;
    try {
      setLoading(true);
      setLoadingAction('read');
      toast.loading(t('正在从键盘读取配置...'), { id: 'read' });
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      const configs = await handler.readLayer(currentLayer, totalSlots);
      setKeyConfigs(configs);
      // 更新缓存
      const cached = [...allLayerConfigsRef.current];
      cached[currentLayer] = configs;
      allLayerConfigsRef.current = cached;
      toast.success(t('配置读取成功！'), { id: 'read' });
    } catch (e) {
      toast.error(t('读取配置失败: {msg}', { msg: e.message }), { id: 'read' });
    } finally {
      setLoading(false);
      setLoadingAction('');
      isReadingRef.current = false;
    }
  };

  // 拖拽互换：把 K(a+1) 的功能和 K(b+1) 整体对调（当前层）
  const handleSwapKeys = (a, b) => {
    if (loading || a === b) return;
    const next = swapItems(keyConfigs, a, b);
    setKeyConfigs(next);
    const cached = [...allLayerConfigsRef.current];
    cached[currentLayer] = next;
    allLayerConfigsRef.current = cached;
    setSelectedKey(b);
    console.log('[NewProto] 拖拽互换 K' + (a + 1) + ' ↔ K' + (b + 1));
    toast.success(t('已交换 K{n1} 与 K{n2} 的功能，记得点「保存到键盘」写入', { n1: a + 1, n2: b + 1 }));
  };

  // 拖动状态：禁用时（读取/保存中）不可拖
  const { dragIndex, overIndex, dragProps } = useKeyDragSwap({ onSwap: handleSwapKeys, disabled: loading });

  const handleSaveToDevice = async (opts) => {
    const skipMacroWarn = !!(opts && opts.skipMacroWarn);
    if (isSavingRef.current) {
      console.log('[NewProto] 保存已在进行中, 跳过重复调用');
      return;
    }
    // 「全部清除」之后没重新设置就点保存：没有任何可写内容，写下去只会得到一堆空记录，
    // 设备还可能不回包让界面一直停在保存中。先拦住并提示。
    {
      const snapshot = [...allLayerConfigsRef.current];
      snapshot[currentLayer] = keyConfigs;
      if (allLayersEmpty(snapshot)) {
        toast.error(t('还没有设置任何按键，请先设置好再点「保存到键盘」'), { id: 'np-save-empty', duration: 7000 });
        return;
      }

      // 宏体积检查：设备 Flash 有上限，宏太大时可能只写进内存（拔插后丢失）。
      // 我们无法从协议侧读到真实容量，只能按经验阈值提示，让客户自己决定。
      const usageList = snapshot.map((layer, li) => ({ li, usage: estimateMacroUsage(layer) }));
      const totalBytes = usageList.reduce((s, x) => s + x.usage.totalBytes, 0);
      const maxKeyBytes = Math.max(0, ...usageList.map((x) => x.usage.maxKeyBytes));
      if (!skipMacroWarn && (totalBytes > MACRO_WARN_TOTAL || maxKeyBytes > MACRO_WARN_PER_KEY)) {
        setMacroWarn({ totalBytes, maxKeyBytes, macroKeys: usageList.reduce((s, x) => s + x.usage.macroKeys, 0) });
        return;
      }
    }
    isSavingRef.current = true;
    // 看门狗：设备中途不响应时不至于一直卡在"正在保存"
    const __saveWatchdog = setTimeout(() => {
      setLoading(false);
      setLoadingAction('');
      isSavingRef.current = false;
      toast.error(t('保存超时：键盘没有响应，请拔插 USB 线后重试'), { id: 'save', duration: 9000 });
    }, 300000);
    try {
      setLoading(true);
      setLoadingAction('save');
      toast.loading(t('正在保存配置到键盘...'), { id: 'save' });
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      // 先同步当前层编辑到缓存
      const cached = [...allLayerConfigsRef.current];
      cached[currentLayer] = keyConfigs;
      allLayerConfigsRef.current = cached;
      // 逐层保存到键盘
      //
      // ⚠ 层序必须**从高层往低层**（3→2→1）：
      //   固件每次 SAVE_LAYER 之后会把"当前活动层"切到刚保存的那一层；
      //   若按 1→2→3 保存，最后停在第三层，客户一上手看到的就是第 3 层配置。
      //   倒序保存后，最后写入的是第 1 层，设备停在正常使用的第 1 层。
      // ★ 只保存设备真正支持的层数：1 层款就只写 1 层
      //   （之前用 cached.length，切过 3 层设备后残留 3 条缓存，会把 1 层设备按 3 层写）
      const totalLayers = Math.max(1, Math.min(layerCount, cached.length || layerCount));
      if (cached.length > layerCount) {
        console.log('[NewProto] 缓存层数(' + cached.length + ') 多于设备层数(' + layerCount + ')，按设备层数保存');
      }
      for (let l = totalLayers - 1; l >= 0; l -= 1) {
        // 防御：按设备实际键数补齐/截断，避免少写或多写
        const raw = cached[l];
        const layerCfgs = Array.from({ length: totalSlots }, (_, i) => (raw && raw[i]) || createDefaultConfig(1)[0]);
        if (totalLayers > 1) {
          toast.loading(t('正在保存第{layer}层...', { layer: l + 1 }), { id: 'save' });
        }
        await handler.saveAll(l, layerCfgs, undefined);
      }
      // 全部保存完，再把活动层明确设成客户正在编辑的层（一般就是第 1 层）
      try {
        await handler.setActiveLayer(currentLayer);
        console.log('[NewProto] 已设置活动层 =', currentLayer + 1);
      } catch (err) {
        console.warn('[NewProto] 设置活动层失败（不影响已保存内容）:', err.message);
      }

      // 保存后逐层回读校验：把"写进去但没进 flash"的按键找出来
      const mismatchReport = [];
      for (let l = 0; l < totalLayers; l += 1) {
        let back = null;
        try {
          back = await handler.readLayer(l, totalSlots);
        } catch (err) {
          console.warn('[NewProto] 回读校验失败 层' + (l + 1) + ':', err.message);
          continue;
        }
        const want = Array.isArray(cached[l]) ? cached[l] : [];
        const badKeys = [];
        // 按模式比较：宏/多键只看步骤数；空配置等价（mode0 == mode1 全零）
        // 指纹见 services/config-compare.js：
        // 只比较该模式真正写进设备的字段，避免旧模式残留字段（如 mediaCode）造成误报
        const norm = normSlotConfig;
        for (let i = 0; i < totalSlots; i += 1) {
          const a = want[i];
          const b = (back && back[i]);
          const sa = norm(a);
          const sb = norm(b);
          if (sa !== sb) {
            badKeys.push(i + 1);
            console.warn('[NewProto] 键' + (i + 1) + ' 不一致: 期望 ' + sa + ' / 实际 ' + sb +
              ' want=' + JSON.stringify({ m: a?.mode, k: a?.keyCode, mod: a?.modifier, steps: (a?.macroSteps || []).length }) +
              ' got=' + JSON.stringify({ m: b?.mode, k: b?.keyCode, mod: b?.modifier, steps: (b?.macroSteps || []).length }));
          }
        }
        console.log('[NewProto] 保存校验 层' + (l + 1) + ': ' + totalSlots + ' 槽位中 ' + badKeys.length + ' 个不一致' +
          (badKeys.length ? ' -> 键' + badKeys.join(', 键') : ' ✓'));
        if (badKeys.length) mismatchReport.push(t('第{layer}层：键{keys}', { layer: l + 1, keys: badKeys.join('、') }));
      }

      if (mismatchReport.length) {
        const logFileName = downloadLogs('newproto-save');
        toast.error(t('有按键没保存上：{detail}。请再点一次保存；如果一直这样，请点右上角「导出日志」把文件发给我们（{file}）。', {
          file: logFileName || 'yywl-newproto-save.txt',
          detail: mismatchReport.join('；'),
        }), { id: 'save', duration: 12000 });
      } else {
        toast.success(t('配置已成功保存到键盘！'), { id: 'save' });
        // 宏较大时提醒客户拔插验证一次（设备可能只把宏留在内存里）
        try {
          const usageNow = estimateMacroUsage(cached[currentLayer] || keyConfigs);
          if (usageNow.totalBytes > 0 && (usageNow.totalBytes > MACRO_WARN_TOTAL || usageNow.maxKeyBytes > MACRO_WARN_PER_KEY)) {
            toast(t('本层宏数据较大（约 {n} 字节）。建议拔掉键盘再插上，然后点「读取键盘配置」确认宏是否真的保存住了（没保存住请减少宏步骤）。', { n: usageNow.totalBytes }),
              { id: 'np-macro-hint', duration: 12000 });
          }
        } catch { /* 忽略 */ }
      }
    } catch (e) {
      // 写入超时类错误：给出可操作的排查提示（客户看到"Response timeout"不知道怎么办）
      const hint = t('如果反复出现：换一个 USB 口 / 换数据线；关掉其它连接这个键盘的设备（蓝牙、其它浏览器页面）后重试。');
      const msg = String(e.message || '');
      const isTimeout = /timeout|没有响应|未响应/i.test(msg);
      const isCapacity = /容量|空间不足|Flash|flash|写入失败/.test(msg);
      toast.error(
        isTimeout
          ? t('保存到键盘失败: {msg}', { msg }) + '\n' + hint
          : isCapacity
            ? t('保存到键盘失败: {msg}', { msg }) + '\n' + t('这是设备存储空间不足：宏数据太大，没能写进 Flash（拔掉线后会丢失）。请减少宏步骤、或删掉部分宏后再保存。')
            : t('保存到键盘失败: {msg}', { msg }),
        { id: 'save', duration: (isTimeout || isCapacity) ? 16000 : 7000 },
      );
    } finally {
      clearTimeout(__saveWatchdog);
      setLoading(false);
      setLoadingAction('');
      isSavingRef.current = false;
    }
  };

  const handleClearKey = () => {
    setKeyConfigs(prev => {
      const n = [...prev];
      n[selectedKey] = { mode: 0, modifier: 0, keyCode: 0, mouseButton: 0, mouseX: 0, mouseY: 0, mouseScroll: 0, mediaCode: null, multiKeys: [], macroSteps: [] };
      const cached = [...allLayerConfigsRef.current];
      cached[currentLayer] = n;
      allLayerConfigsRef.current = cached;
      return n;
    });
  };

  // 把当前层配置复制到全部层（出厂常把各层设成一样）
  const handleCopyToAllLayers = () => {
    const snapshot = keyConfigs.map((cfg) => JSON.parse(JSON.stringify(cfg)));
    const cached = [...allLayerConfigsRef.current];
    for (let l = 0; l < layerCount; l += 1) {
      cached[l] = snapshot.map((cfg) => JSON.parse(JSON.stringify(cfg)));
    }
    allLayerConfigsRef.current = cached;
    setCopyAllOpen(false);
    toast.success(t('已把层 {n} 的配置复制到全部 {total} 层，请点「保存到键盘」写入', { n: currentLayer + 1, total: layerCount }), { id: 'np-copy-all' });
  };

  const handleClearAll = () => {
    const fresh = createDefaultConfig(totalSlots);
    setKeyConfigs(fresh);
    // 同步到层缓存，否则切到别的层再切回来，旧配置又冒出来
    const cached = [...allLayerConfigsRef.current];
    cached[currentLayer] = fresh;
    allLayerConfigsRef.current = cached;
    setSelectedKey(0);
    toast.success(t('已清除全部按键配置'));
  };

  const handleGoBack = async () => {
    await disconnectDevice();
    navigate('/');
  };

  // ---- 切换层 (从缓存中切换，不读取键盘) ----
  // ---- 切换层 ----
  // 正常情况下从缓存切；但如果缓存里这层是空的（读取超时/没读到），
  // 就主动从键盘补读一次 —— 之前只能靠"切来切去碰运气"才显示出来。
  const layerSwitchRef = useRef(0);
  const handleLayerChange = async (newLayer) => {
    if (newLayer === currentLayer) return;
    layerSwitchRef.current += 1;
    const token = layerSwitchRef.current;
    setCurrentLayer(newLayer);
    setSelectedKey(0);

    const cachedLayer = allLayerConfigsRef.current[newLayer];
    const looksEmpty = !cachedLayer || cachedLayer.every((c) => !c || !c.mode);
    if (!looksEmpty) {
      setKeyConfigs(cachedLayer);
      return;
    }

    setKeyConfigs(createDefaultConfig(totalSlots));
    const handler = getNewHandler();
    if (!handler) return;
    try {
      setLoading(true);
      setLoadingAction('read');
      toast.loading(t('正在读取第{layer}层...', { layer: newLayer + 1 }), { id: 'layer-read' });
      const configs = await handler.readLayer(newLayer, totalSlots);
      const padded = Array.from({ length: totalSlots }, (_, i) => configs[i] || createDefaultConfig(1)[0]);
      const cache = [...allLayerConfigsRef.current];
      cache[newLayer] = padded;
      allLayerConfigsRef.current = cache;
      // 期间用户可能又切走了，只有仍停在这一层才更新界面
      if (layerSwitchRef.current === token) setKeyConfigs(padded);
      const filled = padded.filter((c) => c && c.mode).length;
      console.log('[NewProto] 切换层补读 层' + (newLayer + 1) + ': ' + filled + '/' + totalSlots + ' 槽位有内容');
      toast.dismiss('layer-read');
    } catch (err) {
      console.warn('[NewProto] 切换层补读失败 层' + (newLayer + 1) + ':', err.message);
      toast.error(t('第{layer}层读取失败：{msg}，可点「读取键盘配置」重试', { layer: newLayer + 1, msg: err.message }), { id: 'layer-read', duration: 8000 });
    } finally {
      setLoading(false);
      setLoadingAction('');
    }
  };

  // ---- 灯光读取/保存 ----
  const handleReadLed = async () => {
    try {
      setLedLoading(true);
      toast.loading(t('正在读取灯光配置...'), { id: 'led-read' });
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      // 把所有层的灯光都读一遍：设备是每层一份灯光，只读当前层容易和"正在亮的那层"错位
      const perLayer = [];
      const totalLayers = Math.max(1, layerCount || 1);
      for (let l = 0; l < totalLayers; l += 1) {
        try {
          const one = await handler.readLedLayer(l);
          perLayer.push({ layer: l, led: one });
          console.log('[NewProto] 层' + (l + 1) + ' 灯光: mode=' + one.mode +
            (rgbModes[one.mode] ? '(' + rgbModes[one.mode] + ')' : '') +
            ' sleepAllow=' + one.sleepAllow);
        } catch (e) {
          perLayer.push({ layer: l, led: null });
          console.warn('[NewProto] 层' + (l + 1) + ' 灯光读取失败: ' + e.message);
        }
      }
      const cur = perLayer[currentLayer] || perLayer[0];
      const led = cur && cur.led;
      if (!led) throw new Error(t('当前层灯光读取失败'));

      // 各层模式不一致时明确提示（否则客户会以为"读错了"）
      const modes = perLayer.map((x) => (x.led ? x.led.mode : -1));
      const uniq = [...new Set(modes.filter((m) => m >= 0))];
      if (uniq.length > 1) {
        const detail = perLayer.map((x) => '层' + (x.layer + 1) + '=' + (x.led ? (rgbModes[x.led.mode] || x.led.mode) : '读取失败')).join('，');
        console.warn('[NewProto] 各层灯光模式不一致：' + detail);
        toast(t('各层灯光模式不一致：{detail}。界面显示的是当前层（层{cur}）', { detail, cur: currentLayer + 1 }), { id: 'led-read', duration: 9000 });
      } else {
        toast.success(t('灯光配置读取成功！'), { id: 'led-read' });
      }

      setLedMode(led.mode);
      if (led.colors && led.colors.length > 0) {
        const newColors = Array.from({ length: 16 }, (_, i) => led.colors[i] || { r: 0, g: 0, b: 0 });
        setLedColors(newColors);
      }
    } catch (e) {
      toast.error(t('读取灯光配置失败: {msg}', { msg: e.message }), { id: 'led-read' });
    } finally { setLedLoading(false); }
  };

  const handleSaveLed = async () => {
    try {
      setLedLoading(true);
      toast.loading(t('正在保存灯光配置...'), { id: 'led-save' });
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      // 灯光配置写入所有层 — 多层键盘(如6键3层款)所有层统一生效,
      // 否则只改当前层会出现其他层灯光没关闭/没生效的问题
      for (let l = 0; l < layerCount; l++) {
        await handler.writeLedLayer(l, ledMode, ledColors, 1);   // C# 上位机固定写 0x01，不对用户开放
        await new Promise((r) => setTimeout(r, 120));
      }
      // 只留日志做诊断：6 键蓝牙款默认灯光为空时回读会固定返回 1，
      // 显示成"设备回读：xxx"只会误导客户（下位机技术已确认）
      try {
        const back = await handler.readLedLayer(currentLayer);
        if (back) console.log('[NewProto] 保存后回读: mode=' + back.mode + ' 颜色0=' + JSON.stringify(back.colors?.[0] || null));
      } catch (e) { console.warn('[NewProto] 保存后回读失败:', e.message); }
      toast.success(t('灯光配置已保存到所有层！'), { id: 'led-save' });
    } catch (e) {
      toast.error(t('保存灯光配置失败: {msg}', { msg: e.message }), { id: 'led-save' });
    } finally { setLedLoading(false); }
  };

  const handleLedColorChange = (index, colorObj) => {
    setLedColors(prev => {
      const next = [...prev];
      next[index] = { ...next[index], ...colorObj };
      return next;
    });
  };

  const handleApplyColorToAll = (r, g, b) => {
    setLedColors(prev => prev.map(() => ({ r, g, b })));
  };

  // ---- 宏录制 ----
  // 收尾仍在按住状态的键：短按(<300ms)记为按下(PRESS)，长按记为松开(UP)，并清空按住表。
  // 主要用于窗口失焦/系统抢键（keyup 收不到）以及停止录制时仍按着键的情况，避免宏回放卡键。
  const finalizeHeldMacroKeys = () => {
    if (!heldKeysRef.current || heldKeysRef.current.size === 0) return false;
    const steps = [...(macroStepsRef.current || [])];
    const now = Date.now();
    let changed = false;
    // 按「后按下的先松开」逆序处理，保证组合键（如 Ctrl+C）收尾顺序正确
    Array.from(heldKeysRef.current.entries()).reverse().forEach(([hidCode, downTime]) => {
      const holdDuration = now - downTime;
      if (holdDuration <= 300) {
        const lastIdx = steps.length - 1;
        if (lastIdx >= 0 && steps[lastIdx].action === MACRO_STEP.DOWN && steps[lastIdx].keyCode === hidCode) {
          steps[lastIdx] = { ...steps[lastIdx], action: MACRO_STEP.PRESS };
          changed = true;
          return;
        }
      }
      steps.push({ action: MACRO_STEP.UP, keyCode: hidCode, delay: 0 });
      changed = true;
    });
    heldKeysRef.current.clear();
    lastStepTimeRef.current = now;
    if (changed) {
      macroStepsRef.current = steps;
      updateConfig({ macroSteps: steps });
    }
    return changed;
  };

  const startMacroRecording = () => {
    // 录制前把浮层/弹窗收起来，避免录制中还在操作它们
    setHotkeySearchOpen(false);
    setInsertKeyOpen(false);
    setReplaceStepIdx(null);
    setMacroRecording(true);
    macroRecordingRef.current = true;
    macroStepsRef.current = [];
    lastStepTimeRef.current = Date.now();
    heldKeysRef.current = new Map();
    updateConfig({ mode: KEY_MODE.MACRO, macroSteps: [] });
  };

  const stopMacroRecording = () => {
    finalizeHeldMacroKeys();
    setMacroRecording(false);
    macroRecordingRef.current = false;
    heldKeysRef.current.clear();
  };

  const handleMacroKeyDown = (hidCode, e) => {
    if (heldKeysRef.current.has(hidCode)) return; // 忽略重复 keydown
    const now = Date.now();
    const delay = now - lastStepTimeRef.current;
    lastStepTimeRef.current = now;
    heldKeysRef.current.set(hidCode, now);

    // 新协议宏步骤没有 modifier 字段 — 修饰键作为独立步骤录入 (0xE0-0xE7)
    const steps = [...macroStepsRef.current];
    if (delay > 30 && steps.length > 0) {
      steps.push({ action: MACRO_STEP.DELAY, keyCode: 0, delay });
    }
    steps.push({ action: MACRO_STEP.DOWN, keyCode: hidCode, delay: 0 });
    macroStepsRef.current = steps;
    updateConfig({ macroSteps: steps });
  };

  const handleMacroKeyUp = (hidCode, e) => {
    if (!heldKeysRef.current.has(hidCode)) return;
    const downTime = heldKeysRef.current.get(hidCode);
    heldKeysRef.current.delete(hidCode);
    const now = Date.now();
    const holdDuration = now - downTime;
    lastStepTimeRef.current = now;

    const steps = [...macroStepsRef.current];
    if (holdDuration > 300) {
      // 长按 → 生成 UP + 后续按键的延时
      steps.push({ action: MACRO_STEP.UP, keyCode: hidCode, delay: 0 });
    } else {
      // 短按 → 转换为 PRESS, 替换最后的 DOWN
      const lastIdx = steps.length - 1;
      if (lastIdx >= 0 && steps[lastIdx].action === MACRO_STEP.DOWN && steps[lastIdx].keyCode === hidCode) {
        steps[lastIdx] = { ...steps[lastIdx], action: MACRO_STEP.PRESS };
      }
    }
    macroStepsRef.current = steps;
    updateConfig({ macroSteps: steps });
  };

  const addMacroDelay = () => {
    if (macroRecordingRef.current) return; // 录制中禁止插入延时
    const steps = [...(currentConfig.macroSteps || [])];
    if (selectedStepIdx !== null && selectedStepIdx >= 0 && selectedStepIdx < steps.length) {
      // 不允许在 DELAY 步骤后面插入延时
      if (steps[selectedStepIdx].action === MACRO_STEP.DELAY) {
        toast.error(t('不能在延时步骤后面插入延时，请直接编辑延时的时间'));
        return;
      }
    } else if (steps.length > 0 && steps[steps.length - 1].action === MACRO_STEP.DELAY) {
      // 末尾已是 DELAY, 不能再追加
      toast.error(t('末尾已经是延时步骤了，请直接编辑延时的时间'));
      return;
    }
    const insertAt = (selectedStepIdx !== null && selectedStepIdx >= 0 && selectedStepIdx < steps.length)
      ? selectedStepIdx + 1
      : steps.length;
    steps.splice(insertAt, 0, { action: MACRO_STEP.DELAY, keyCode: 0, delay: 500 });
    updateConfig({ macroSteps: steps });
    macroStepsRef.current = steps;
    setSelectedStepIdx(null);
  };

  // ---- 手动插入 / 改键（不用录制，从虚拟键盘或修饰键按钮选择） ----
  // action 不传时：普通键用 PRESS；修饰键(0xE0-0xE7)默认用 DOWN（按住），
  // 单独一个 PRESS 的修饰键没有意义（它必须配合后继按键）。
  const applyMacroKey = (code, action) => {
    if (macroRecordingRef.current) return; // 录制中禁止手动插入/改键
    const steps = [...(currentConfig.macroSteps || [])];
    // ① 改键模式：把选中步骤的 keyCode 换掉，并采用本次选择的动作（按下/长按/松开）；延时步不参与
    if (replaceStepIdx !== null && replaceStepIdx >= 0 && replaceStepIdx < steps.length
        && steps[replaceStepIdx].action !== MACRO_STEP.DELAY) {
      const newAction = action !== undefined ? action : steps[replaceStepIdx].action;
      steps[replaceStepIdx] = { ...steps[replaceStepIdx], keyCode: code, action: newAction };
      updateConfig({ mode: KEY_MODE.MACRO, macroSteps: steps });
      macroStepsRef.current = steps;
      setSelectedStepIdx(replaceStepIdx);
      setReplaceStepIdx(null);
      return;
    }
    // ② 插入模式
    const isModifier = code >= 0xE0 && code <= 0xE7;
    const act = action !== undefined ? action : (isModifier ? MACRO_STEP.DOWN : MACRO_STEP.PRESS);
    const insertAt = (selectedStepIdx !== null && selectedStepIdx >= 0 && selectedStepIdx < steps.length)
      ? selectedStepIdx + 1
      : steps.length;
    steps.splice(insertAt, 0, { action: act, keyCode: code, delay: 0 });
    // 同时设置 mode=MACRO, 保证直接手动插入不点录制也生效
    updateConfig({ mode: KEY_MODE.MACRO, macroSteps: steps });
    macroStepsRef.current = steps;
    setSelectedStepIdx(null);
  };

  // 虚拟键盘点击：使用弹窗里选择的动作（按下/长按/松开）
  const insertMacroKey = (code) => applyMacroKey(code, macroPickerAction);
  // 修饰键按钮：按住 / 松开
  const insertMacroModifier = (code, hold) => applyMacroKey(code, hold ? MACRO_STEP.DOWN : MACRO_STEP.UP);

  // ---- 快捷键搜索 → 宏步骤（真实按键过程）----
  // 按住修饰键 → 等 hotkeyHoldMs → 按下/松开主键 → 反向松开修饰键
  const applyShortcutToMacro = (h) => {
    if (macroRecordingRef.current) return; // 录制中禁止用快捷键搜索生成步骤
    const steps = [...(currentConfig.macroSteps || [])];
    const seq = shortcutToMacroSteps(h, hotkeyHoldMs);
    const insertAt = (selectedStepIdx !== null && selectedStepIdx >= 0 && selectedStepIdx < steps.length)
      ? selectedStepIdx + 1
      : steps.length;
    steps.splice(insertAt, 0, ...seq);
    updateConfig({ mode: KEY_MODE.MACRO, macroSteps: steps });
    macroStepsRef.current = steps;
    setSelectedStepIdx(null);
    setReplaceStepIdx(null);
  };

  const removeMacroStep = (idx) => {
    const steps = [...(currentConfig.macroSteps || [])];
    steps.splice(idx, 1);
    updateConfig({ macroSteps: steps });
    macroStepsRef.current = steps;
    setSelectedStepIdx(null);
  };

  const updateMacroStep = (idx, field, value) => {
    const steps = [...(currentConfig.macroSteps || [])];
    steps[idx] = { ...steps[idx], [field]: value };
    updateConfig({ macroSteps: steps });
    macroStepsRef.current = steps;
  };

  const clearMacroSteps = () => {
    if (macroRecordingRef.current) return; // 录制中禁止清空
    updateConfig({ macroSteps: [] });
    macroStepsRef.current = [];
    setSelectedStepIdx(null);
  };

  // ---- 一键密码: 文本 → 宏按键步骤 ----
  const generatePasswordSteps = () => {
    if (macroRecordingRef.current) return; // 录制中禁止一键密码生成
    const text = passwordText;
    if (!text || !text.length) {
      toast.error(t('请输入要输出的密码内容'));
      return;
    }
    const steps = [];
    for (const ch of text) {
      const m = CHAR_TO_KEY[ch];
      if (!m) {
        toast.error(t('暂不支持的字符: {ch}', { ch }));
        return;
      }
      // 需要 Shift 的字符: 按下Shift → 点击按键 → 松开Shift
      if (m.shift) {
        steps.push({ action: MACRO_STEP.DOWN, keyCode: SHIFT_LEFT, delay: 0 });
        steps.push({ action: MACRO_STEP.PRESS, keyCode: m.code, delay: 0 });
        steps.push({ action: MACRO_STEP.UP, keyCode: SHIFT_LEFT, delay: 0 });
      } else {
        steps.push({ action: MACRO_STEP.PRESS, keyCode: m.code, delay: 0 });
      }
      // 字符之间默认 50ms 间隔（客户反馈 100ms 太慢）
      steps.push({ action: MACRO_STEP.DELAY, keyCode: 0, delay: 50 });
    }
    // 末尾那个间隔没意义，去掉
    if (steps.length && steps[steps.length - 1].action === MACRO_STEP.DELAY) steps.pop();
    const merged = [...(currentConfig.macroSteps || []), ...steps];
    // 必须同时设置 mode=MACRO: 否则不点"开始录制"直接生成时按键模式仍是"无",
    // 保存时会被当作清除处理, 按键不会变成宏按键
    updateConfig({ mode: KEY_MODE.MACRO, macroSteps: merged });
    macroStepsRef.current = merged;
    setPasswordText('');
    toast.success(t('已生成 {count} 个字符的按键', { count: text.length }));
  };

  // ---- 显示文本 ----
  const keyCodeToLabel = (code) => (code ? t(KEYCODE_LABELS[code] || `0x${code.toString(16)}`) : t('无'));

  const getConfigDisplay = (cfg) => {
    if (!cfg || cfg.mode === 0) return t('未设置');
    switch (cfg.mode) {
      case KEY_MODE.KEYBOARD: {
        const mods = cfg.modifier
          ? MODIFIERS.filter(m => cfg.modifier & m.bit).map(m => t(m.label))
          : [];
        const keyLabel = cfg.keyCode ? keyCodeToLabel(cfg.keyCode) : '';
        if (!keyLabel) {
          // 只勾了修饰键：明确告诉客户还差一个按键，不要显示成未设置
          if (!mods.length) return t('未设置');
          return t('修饰键: ') + mods.join('+') + t('（还没选按键）');
        }
        return t('键盘: ') + (mods.length ? mods.join('+') + '+' : '') + keyLabel;
      }
      case KEY_MODE.MOUSE: {
        const action = NEW_MOUSE_ACTIONS.find(a => a.code === (cfg.mouseButton || 0));
        return t('鼠标: ') + (action ? t(action.label) : `0x${(cfg.mouseButton || 0).toString(16)}`);
      }
      case KEY_MODE.MEDIA: {
        if (!cfg.mediaCode) return t('多媒体: 未选择');
        const mk = NEW_MEDIA_KEYS.find(m => m.code[0] === cfg.mediaCode[0] && m.code[1] === cfg.mediaCode[1]);
        return t('多媒体: ') + (mk ? t(mk.label) : t('多媒体: 未知'));
      }
      case KEY_MODE.MACRO: {
        const steps = cfg.macroSteps || [];
        return t('宏') + ` (${steps.length} ${t('步')})`;
      }
      default: return t('未设置');
    }
  };

  // ---- ConfigListPanel 回调 ----
  const handleLoadConfig = (loaded) => {
    const defaultKey = { mode: 0, modifier: 0, keyCode: 0, mouseButton: 0, mouseX: 0, mouseY: 0, mouseScroll: 0, mediaCode: null, multiKeys: [], macroSteps: [] };
    if (loaded.layers && Array.isArray(loaded.layers) && loaded.layers.length > 1) {
      // 多层配置: 恢复所有层
      const newCache = loaded.layers.map(layerCfgs =>
        Array.from({ length: totalSlots }, (_, i) => layerCfgs?.[i] || { ...defaultKey })
      );
      allLayerConfigsRef.current = newCache;
      setKeyConfigs(newCache[currentLayer] || newCache[0]);
      toast.success(t('配置已加载 ({layers}层)', { layers: loaded.layers.length }));
    } else if (loaded.keyConfigs && Array.isArray(loaded.keyConfigs)) {
      // 单层配置: 只加载到当前层
      const padded = Array.from({ length: totalSlots }, (_, i) =>
        loaded.keyConfigs[i] || { ...defaultKey }
      );
      setKeyConfigs(padded);
      const cached = [...allLayerConfigsRef.current];
      cached[currentLayer] = padded;
      allLayerConfigsRef.current = cached;
      toast.success(t('配置已加载'));
    }
  };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="min-h-screen bg-gray-50 bg-gradient-to-br from-gray-50 to-indigo-50/30">
      {/* 宏体积过大提示：设备 Flash 容量有限，宏太大可能只进内存、拔插后丢失 */}
      <ConfirmDialog
        open={!!macroWarn}
        title={t('宏数据较大，可能存不进设备')}
        message={macroWarn ? t('本层宏数据约 {total} 字节（{n} 个宏键，单个最大 {max} 字节）。设备 Flash 容量有限，宏太大时可能只写进内存，拔掉线后配置会丢失。\n\n建议先减少宏步骤，或删掉部分宏。仍要保存吗？', { total: macroWarn.totalBytes, n: macroWarn.macroKeys, max: macroWarn.maxKeyBytes }) : ''}
        confirmText={t('仍然保存')}
        onCancel={() => setMacroWarn(null)}
        onConfirm={() => { setMacroWarn(null); handleSaveToDevice({ skipMacroWarn: true }); }}
      />
      <ConfirmDialog
        open={copyAllOpen}
        title={t('把当前层复制到全部层？')}
        message={t('将把「层 {n}」的配置覆盖到全部 {total} 层，其它层原有配置会被替换。\n\n复制后还需要点「保存到键盘」才会写入键盘。', { n: currentLayer + 1, total: layerCount })}
        confirmText={t('确定复制')}
        onCancel={() => setCopyAllOpen(false)}
        onConfirm={handleCopyToAllLayers}
      />
      {/* ---- 顶部状态栏 ---- */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <button className="text-base text-gray-400 hover:text-indigo-600 transition-colors cursor-pointer" onClick={handleGoBack}>{t('← 返回')}</button>
          <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-base font-bold text-gray-800">{modelName ? t(modelName) : t('未知型号')}</span>
          <span className="text-sm px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-medium">
            {isArrowKeys
              ? t('方向键')
              : `${keyCount} ${t('键')}${encoderCount > 0 ? ` + ${encoderCount} ${t('旋钮')}` : ''}`}
          </span>
          {/* 只有"探测结束仍未找到旋钮槽位"才提示；探测中/成功后都不显示 */}
          {encoderCount > 0 && slotsResolved && !knobSlots && (
            <span className="text-xs px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 max-w-[520px] leading-snug">
              {t('检测到 {n} 个旋钮，但槽位序号和预期不符（试过 {a} 和 {b}），本页只能配置 {k} 个按键。', { n: encoderCount, k: keyCount, a: `${keyCount}~${keyCount + 2}`, b: '0x10~0x12' })}
            </span>
          )}
          {layerCount > 1 && (
            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-xs text-gray-500">{t('层')}:</span>
              <div className="flex gap-0.5">
                {Array.from({ length: layerCount }, (_, i) => (
                  <button key={i} className={`w-9 h-9 text-base font-bold rounded-md transition-all cursor-pointer ${
                    currentLayer === i ? 'bg-indigo-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`} onClick={() => handleLayerChange(i)}>{i + 1}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <a href={`${import.meta.env.BASE_URL}tutorial.html?type=new`} target="_blank" rel="noopener noreferrer"
            className="px-3 py-1 text-sm font-semibold border-2 border-gray-300 rounded-lg text-gray-600 hover:border-indigo-400 hover:text-indigo-600 transition-colors cursor-pointer bg-white">
            {lang === 'en' ? '📖 Config Guide' : '📖 配置说明'}
          </a>{!isDesktopApp() && (
          <a href={`${import.meta.env.BASE_URL}download.html`}
            className="px-3 py-1 text-sm font-semibold border-2 border-indigo-200 rounded-lg text-indigo-600 hover:border-indigo-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer bg-white">
            {lang === 'en' ? '⬇ Download App' : '⬇ 软件下载'}
          </a>
          )}
          <button onClick={() => window.open(`${import.meta.env.BASE_URL}keytest`, '_blank', 'noopener')}
            className="px-3 py-1 text-sm font-semibold border-2 border-emerald-200 rounded-lg text-emerald-600 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer bg-white">
            {lang === 'en' ? '🎯 Key Test' : '🎯 按键测试'}
          </button>
          <button onClick={() => { const n = downloadLogs('newproto'); toast.success(t('日志已导出：{file}', { file: n || 'yywl-newproto.txt' }), { id: 'log-export' }); }}
            className="px-3 py-1 text-sm font-semibold border-2 border-slate-200 rounded-lg text-slate-600 hover:border-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer bg-white">
            {lang === 'en' ? '📄 Export Log' : '📄 导出日志'}
          </button>


          <ForceUpdateButton compact />

          <button onClick={toggleLang}
            className="px-3 py-1 text-sm font-semibold border-2 border-gray-300 rounded-lg text-gray-600 hover:border-indigo-400 hover:text-indigo-600 transition-colors cursor-pointer bg-white">
            {lang === 'zh' ? 'English' : '中文'}
          </button>
        </div>
      </div>

      {/* ---- 主体内容 ---- */}
      <div className="flex flex-col lg:flex-row gap-4 p-4 w-full">
        {/* ==== 左栏: 按键网格 + 操作 ==== */}
        <div className={`lg:w-[360px] xl:w-[400px] flex-shrink-0 space-y-4 lg:sticky lg:top-[64px] lg:self-start lg:max-h-[calc(100vh-80px)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1 lg:z-10 ${macroRecording ? 'pointer-events-none opacity-50 select-none' : ''}`}>
          {/* 按键网格 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-600 uppercase tracking-wider">{t('物理按键')}</h3>
              {layerCount > 1 && (
                <button onClick={() => setCopyAllOpen(true)} disabled={loading}
                  title={t('把当前层的配置复制到全部 {total} 层（出厂配置常用）', { total: layerCount })}
                  className="px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50/60 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100 hover:border-indigo-300 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                  ⚡ {t('应用到全部层')}
                </button>
              )}
            </div>
            {(() => {
              const renderKeyCard = (i, extraCls = '', compact = false, label = '') => {
                const isSel = selectedKey === i;
                const display = getConfigDisplay(keyConfigs[i]);
                return (
                  <button key={i}
                    {...dragProps(i)}
                    disabled={loading || macroRecording}
                    title={t('可拖动到另一个按键上互换功能')}
                    className={`relative ${compact ? 'p-2.5' : 'p-5'} rounded-xl border-2 transition-all text-left ${extraCls} ${
                      loading ? 'cursor-not-allowed opacity-60 border-gray-200 bg-gray-50' : 'cursor-pointer'
                    } ${
                      !loading && isSel ? 'border-indigo-500 bg-indigo-50 shadow-md shadow-indigo-100' : !loading ? 'border-gray-200 bg-white hover:border-indigo-300 hover:shadow-sm' : ''
                    } ${
                      dragIndex === i ? 'opacity-40' : ''
                    } ${
                      overIndex === i && dragIndex !== null && dragIndex !== i ? 'ring-2 ring-indigo-400 ring-offset-1' : ''
                    }`}
                    onClick={() => !loading && !macroRecording && setSelectedKey(i)}>
                    <div className={`flex items-center justify-between ${compact ? 'mb-1' : 'mb-2'}`}>
                      <span className={`${compact ? 'text-xs px-2 py-0.5' : 'text-base px-3 py-1'} font-bold rounded-full ${isSel ? 'bg-indigo-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{label || 'K' + (i + 1)}</span>
                      {!compact && keyConfigs[i]?.mode > 0 && (
                        <span className={`text-sm px-2 py-0.5 rounded-full font-medium ${
                          keyConfigs[i].mode === KEY_MODE.MACRO ? 'bg-amber-100 text-amber-700' :
                          keyConfigs[i].mode === KEY_MODE.MOUSE ? 'bg-blue-100 text-blue-700' :
                          keyConfigs[i].mode === KEY_MODE.MEDIA ? 'bg-green-100 text-green-700' :
                          keyConfigs[i].mode === KEY_MODE.MULTI ? 'bg-purple-100 text-purple-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {tabs.find(t2 => t2.mode === keyConfigs[i].mode)?.label || ''}
                        </span>
                      )}
                    </div>
                    <div className={`${compact ? 'text-xs min-h-[2rem]' : 'text-base min-h-[3rem]'} text-gray-700 font-semibold line-clamp-2 leading-snug`} title={display}>{display}</div>
                  </button>
                );
              };
              // 方向键款: 十字布局 (K1上 K2左 K3下 K4右)
              if (isArrowKeys) {
                return (
                  <div className="grid grid-cols-3 gap-2 justify-items-center max-w-[340px] mx-auto">
                    <div className="w-[106px]" />
                    {renderKeyCard(0, 'w-[106px]')}
                    <div className="w-[106px]" />
                    {renderKeyCard(1, 'w-[106px]')}
                    {renderKeyCard(2, 'w-[106px]')}
                    {renderKeyCard(3, 'w-[106px]')}
                  </div>
                );
              }
              // 4 键款(非方向键)是单排 4 个 —— 与实物一致；其余每行最多 3 个
              if (keyCount === 4) {
                return (
                  <div>
                    {knobCount > 0 && (
                    <div className="mb-4 pb-4 border-b border-gray-100">
                      <div className="text-sm font-bold text-gray-600 mb-2 text-center">
                        {t('旋钮')} <span className="font-normal text-gray-400">（{t('左转 / 按下 / 右转')}）</span>
                      </div>
                      <div className="grid gap-2 max-w-[360px] mx-auto" style={{ gridTemplateColumns: `repeat(${knobCount}, minmax(0, 1fr))` }}>
                        {KNOB_DISPLAY.slice(0, knobCount).map((d) => renderKeyCard(keyCount + d.offset, '', true, t(d.label)))}
                      </div>
                    </div>
                  )}
                    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                      {Array.from({ length: keyCount }, (_, i) => renderKeyCard(i, '', true))}
                    </div>
                  </div>
                );
              }
              return (
                <div>
                  {knobCount > 0 && (
                    <div className="mb-4 pb-4 border-b border-gray-100">
                      <div className="text-sm font-bold text-gray-600 mb-2 text-center">
                        {t('旋钮')} <span className="font-normal text-gray-400">（{t('左转 / 按下 / 右转')}）</span>
                      </div>
                      <div className="grid gap-2 max-w-[360px] mx-auto" style={{ gridTemplateColumns: `repeat(${knobCount}, minmax(0, 1fr))` }}>
                        {KNOB_DISPLAY.slice(0, knobCount).map((d) => renderKeyCard(keyCount + d.offset, '', false, t(d.label)))}
                      </div>
                    </div>
                  )}
                  <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${keyCount === 16 ? 4 : Math.min(keyCount, 3)}, minmax(0, 1fr))` }}>
                    {Array.from({ length: keyCount }, (_, i) => renderKeyCard(i))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 操作按钮 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="grid grid-cols-2 gap-3">
              <button disabled={loading} className={`py-3.5 text-base font-bold border-2 rounded-lg transition-colors ${loading ? 'cursor-not-allowed opacity-50 border-gray-200 text-gray-400' : 'border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer'}`} onClick={() => !loading && handleReadConfig()}>{t('读取键盘配置')}</button>
              <button disabled={loading} className={`py-3.5 text-base font-bold border-2 rounded-lg transition-colors ${loading ? 'cursor-not-allowed opacity-50 border-gray-200 text-gray-400' : 'border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer'}`} onClick={() => !loading && handleClearKey()}>{t('清除当前键')}</button>
              <button disabled={loading} className={`py-3.5 text-base font-bold border-2 rounded-lg transition-colors ${loading ? 'cursor-not-allowed opacity-50 border-gray-200 text-gray-400' : 'border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer'}`} onClick={() => !loading && handleClearAll()}>{t('全部清除')}</button>
              <button disabled={loading} className={`py-3.5 text-lg font-extrabold rounded-lg transition-all shadow-md ${loading ? 'cursor-not-allowed opacity-50' : 'bg-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 cursor-pointer active:scale-[0.97]'}`} onClick={() => !loading && handleSaveToDevice()}>{t('保存到键盘')}</button>
            </div>
          </div>

          {/* 配置列表 */}
          <ConfigListPanel
            modelId={modelId || 'AC632N'}
      modelKey={`${keyCount}K${deviceInfo?.encoderCount ? `-E${deviceInfo.encoderCount}` : ''}${deviceInfo?.layoutId ? `-L${deviceInfo.layoutId}` : ''}`}
            keyConfigs={keyConfigs}
            layers={allLayerConfigsRef.current}
            rgbMode={0}
            customColor={{ r: 0, g: 0, b: 0 }}
            delays={Array(totalSlots).fill(0)}
            onLoadConfig={handleLoadConfig}
          />
        </div>

        {/* ==== 右栏: 配置面板 ==== */}
        <div className="flex-1 min-w-0 space-y-4 relative">
          {loading && (
            // 保存/读取期间必须挡住后面的键盘区：原来只有 pointer-events-none + 只盖右栏，
            // 客户还能点左边按键、切层、改配置 → 中途改状态会让保存结果错乱。
            <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center cursor-wait"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}>
              <div className="flex items-center gap-3 bg-white px-6 py-3 rounded-full shadow-lg border border-gray-200">
                <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-base font-semibold text-gray-700">
                  {loadingAction === 'save' ? t('保存中，请稍候...') : t('读取中，请稍候...')}
                </span>
              </div>
            </div>
          )}
          {/* 当前选中键信息 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-xl bg-indigo-50 bg-gradient-to-br from-indigo-50 to-violet-50 border-2 border-indigo-200 flex items-center justify-center flex-shrink-0">
                <span className="text-xl font-bold text-indigo-600">K{selectedKey + 1}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-base text-gray-400 mb-1">{t('当前配置')} · {t('层')} {currentLayer + 1}</div>
                <div className="text-lg font-bold text-gray-800 break-words leading-snug">{getConfigDisplay(keyConfigs[selectedKey])}</div>
              </div>
            </div>
          </div>

          {/* Tab 切换 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex gap-1.5 mb-5 bg-gray-100 p-1.5 rounded-xl">
              {tabs.map((tab, idx) => (
                <button key={tab.mode} disabled={macroRecording} className={(activeTab === idx ? tabActive : tabNormal) + (macroRecording ? ' opacity-50 cursor-not-allowed' : '')} onClick={() => { if (macroRecording) return; setActiveTab(idx); }}>{tab.label}</button>
              ))}
            </div>

            {/* ---- 键盘 Tab ---- */}
            {activeTab === 0 && (
              <div>
                <div className="mb-4">
                  <label className="text-base font-bold text-gray-700 mb-3 block">{t('修饰键 (可多选)')}</label>
                  <div className="flex flex-wrap gap-2.5">
                    {MODIFIERS.map((mod) => (
                      <button key={mod.bit} className={(currentConfig.modifier || 0) & mod.bit ? chipActive : chipNormal}
                        onClick={() => toggleModifier(mod.bit)}>{t(mod.label)}</button>
                    ))}
                  </div>
                  {/* Mac 用户经常问"怎么没有 Command 键"，这里明确说明对应关系 */}
                  <div className="mt-2 inline-flex items-start gap-2 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2">
                    <span className="text-base leading-none select-none">🍎</span>
                    <span className="text-xs leading-relaxed text-indigo-800">
                      {t('Mac 用户：键盘上没有 Command 键是正常的 —— Win 就是 Command ⌘，Alt 就是 Option ⌥。')}
                    </span>
                  </div>
                </div>
                <div className="mb-4">
                  <div className="flex items-center gap-4 mb-3">
                    <label className="text-base font-bold text-gray-700">
                      {t('按键:')} <span className="text-indigo-600 font-semibold">{currentConfig.keyCode ? keyCodeToLabel(currentConfig.keyCode) : t('未选择')}</span>
                    </label>
                    <button onClick={() => { setCapturing(true); capturingRef.current = true; }} disabled={capturing}
                      className={`px-4 py-2 text-sm font-bold rounded-lg transition-all cursor-pointer select-none ${
                        capturing ? 'bg-amber-100 text-amber-700 border-2 border-amber-400 animate-pulse'
                          : 'bg-indigo-50 text-indigo-700 border-2 border-indigo-200 hover:bg-indigo-100 hover:border-indigo-400'
                      }`}>
                      {capturing ? '⏳ ' + t('请按下按键...') : '🎯 ' + t('捕获按键')}
                    </button>
                  </div>
                  {capturing && (
                    <div className="mb-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-sm">
                      {lang === 'en' ? 'Press any key on your keyboard. Press Esc to cancel.' : '现在请在大键盘上按下你想设置的按键（可同时按修饰键组合）。按 Esc 取消。'}
                    </div>
                  )}
                  <VirtualKeyboard selectedCode={currentConfig.keyCode} onSelect={(code) => updateConfig({ mode: KEY_MODE.KEYBOARD, keyCode: code })} t={t} />
                </div>
              </div>
            )}

            {/* ---- 鼠标 Tab ---- */}
            {activeTab === 1 && (
              <div>
                <label className="text-base font-bold text-gray-700 mb-3 block">{t('选择鼠标动作')}</label>
                <div className="grid grid-cols-4 gap-3">
                  {NEW_MOUSE_ACTIONS.map((action) => {
                    const isSel = (currentConfig.mouseButton || 0) === action.code;
                    return (
                      <button key={action.code}
                        className={`p-4 rounded-xl border-2 text-base font-medium transition-all cursor-pointer text-center ${
                          isSel ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                        onClick={() => updateConfig({ mode: KEY_MODE.MOUSE, mouseButton: action.code })}>
                        {t(action.label)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---- 多媒体 Tab ---- */}
            {activeTab === 2 && (
              <div>
                <label className="text-base font-bold text-gray-700 mb-3 block">{t('选择多媒体功能')}</label>
                <div className="flex flex-wrap gap-2">
                  {NEW_MEDIA_KEYS.map((mk) => {
                    const isSelected = currentConfig.mediaCode && mk.code[0] === currentConfig.mediaCode[0] && mk.code[1] === currentConfig.mediaCode[1];
                    return (
                      <button key={mk.label} className={isSelected ? chipActive : chipNormal}
                        onClick={() => updateConfig({ mode: KEY_MODE.MEDIA, mediaCode: mk.code })}>{t(mk.label)}</button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ---- 宏 Tab ---- */}
            {activeTab === 3 && (
              <div>
                {/* 录制工具栏（快捷键搜索收进浮动按钮，点一下才展开，避免占用宏工作区） */}
                <div className="relative mb-4">
                  <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 flex-wrap">
                  <button
                    onClick={macroRecording ? stopMacroRecording : startMacroRecording}
                    className={`px-5 py-2.5 text-base font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
                      macroRecording
                        ? 'bg-red-500 text-white animate-pulse shadow-md shadow-red-200'
                        : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm'
                    }`}>
                    {macroRecording ? (
                      <><span className="w-2.5 h-2.5 bg-white rounded-full" /> {t('停止录制')}</>
                    ) : (
                      <><span className="w-2.5 h-2.5 bg-red-400 rounded-full" /> {t('开始录制')}</>
                    )}
                  </button>
                  <button className={`px-4 py-2 text-base font-semibold border rounded-lg transition-colors ${macroRecording ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60' : 'border-gray-300 text-gray-600 hover:bg-gray-100 cursor-pointer'}`}
                    onClick={addMacroDelay} disabled={macroRecording} title={macroRecording ? t('录制中不可用，请先停止录制') : undefined}>
                    {selectedStepIdx !== null ? `${t('插入延时')} (第${selectedStepIdx + 1}步后)` : t('插入延时')}
                  </button>
                  <button className={`px-4 py-2 text-base font-semibold border rounded-lg transition-colors ${
                    macroRecording
                      ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60'
                      : insertKeyOpen && replaceStepIdx === null
                        ? 'bg-indigo-600 text-white border-indigo-600 cursor-pointer'
                        : 'border-indigo-300 text-indigo-600 hover:bg-indigo-50 cursor-pointer'
                  }`}
                    onClick={() => { if (macroRecording) return; setReplaceStepIdx(null); setMacroPickerAction(MACRO_STEP.PRESS); setInsertKeyOpen(true); }} disabled={macroRecording}
                    title={macroRecording ? t('录制中不可用，请先停止录制') : t('弹出按键选择窗口，插入到选中步骤后（未选中则追加到末尾）')}>
                    {t('插入按键')}
                  </button>
                  <button className={`px-4 py-2 text-base font-semibold border rounded-lg transition-colors ${macroRecording ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60' : 'border-red-200 text-red-500 hover:bg-red-50 cursor-pointer'}`}
                    onClick={clearMacroSteps} disabled={macroRecording} title={macroRecording ? t('录制中不可用，请先停止录制') : undefined}>{t('清空')}</button>
                  <button className={`px-4 py-2 text-base font-semibold border rounded-lg transition-colors ${
                    macroRecording
                      ? 'border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed opacity-60'
                      : hotkeySearchOpen
                        ? 'bg-indigo-600 text-white border-indigo-600 cursor-pointer'
                        : 'border-indigo-300 text-indigo-600 hover:bg-indigo-50 cursor-pointer'
                  }`}
                    onClick={() => { if (macroRecording) return; setHotkeySearchOpen((v) => !v); }} disabled={macroRecording}
                    title={macroRecording ? t('录制中不可用，请先停止录制') : t('快捷键搜索')}>
                    🔍 {t('快捷键搜索')}
                  </button>
                  <span className="text-sm text-gray-500 ml-auto">
                    {(currentConfig.macroSteps || []).length} {t('步')}
                  </span>
                  </div>
                </div>

                {/* 录制提示 */}
                {macroRecording && (
                  <div className="mb-4 p-4 rounded-xl bg-red-50 border-2 border-red-300 text-center">
                    <div className="flex items-center justify-center gap-2 mb-1">
                      <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                      <span className="text-sm font-bold text-red-700">{t('录制中...')}</span>
                    </div>
                    <p className="text-xs text-red-600">{t('请在键盘上按下想要的按键序列，完成后点击"停止录制"或按 Esc 结束')}</p>
                    <p className="text-xs text-red-500 mt-1.5">{t('录制期间其它编辑按钮（插入延时 / 插入按键 / 清空 / 快捷键搜索 / 一键密码 / 切换页签 / 左侧按键）均已锁定，只能按「停止录制」或 Esc 结束。')}</p>
                    <p className="text-xs text-red-400 mt-1">{t('浏览器或系统占用的组合键（如 Ctrl+W 关闭标签、Ctrl+T 新标签、Alt+Tab 切换窗口、Win+L 锁屏、Alt+F4 关闭窗口）网页收不到，请结束录制后用工具栏的「插入按键」手动添加，或用「快捷键搜索」选择。')}</p>
                  </div>
                )}

                {/* 选中提示 */}
                {!macroRecording && (currentConfig.macroSteps || []).length > 0 && (
                  <div className="mb-3 text-xs text-gray-400">
                    {selectedStepIdx !== null
                      ? `${t('已选中第')}${selectedStepIdx + 1}${t('步，点击"插入延时"在该步骤后插入延时')}  ${t('(再次点击取消选中)')}`
                      : t('点击步骤可选中（"插入延时"会插到它后面）；点击步骤里的按键名可直接改键')
                    }
                  </div>
                )}

                {/* 步骤：横向小卡片（右上角红色 × 删除此步） */}
                <div className="flex flex-wrap gap-2 max-h-[320px] overflow-y-auto pr-1">
                  {(currentConfig.macroSteps || []).length === 0 ? (
                    <div className="w-full text-center py-8 text-gray-400">
                      <div className="text-3xl mb-2">🎬</div>
                      <p className="text-sm">{macroRecording ? t('等待按键输入...') : t('点击"开始录制"来录制宏，或手动添加步骤')}</p>
                    </div>
                  ) : (
                    (currentConfig.macroSteps || []).map((step, idx) => (
                      <div
                        key={idx}
                        className={'relative w-[132px] rounded-xl border-2 px-2 pt-2 pb-2.5 transition-all ' + (
                          selectedStepIdx === idx
                            ? 'border-indigo-400 bg-indigo-50 shadow-sm'
                            : step.action === MACRO_STEP.DELAY ? 'bg-amber-50 border-amber-200 hover:border-amber-300' : 'bg-white border-gray-200 hover:border-gray-300'
                        ) + (!macroRecording && step.action !== MACRO_STEP.DELAY ? ' cursor-pointer' : '')}
                        onClick={() => {
                          if (macroRecording) return;
                          if (step.action === MACRO_STEP.DELAY) return;
                          setSelectedStepIdx(selectedStepIdx === idx ? null : idx);
                        }}>
                        <div className="flex items-center justify-between gap-1 mb-1 pr-6">
                          <span className="text-[11px] text-gray-400 font-mono">#{idx + 1}</span>
                          <span className={'text-[10px] font-bold px-1.5 py-0.5 rounded-full ' + (
                            step.action === MACRO_STEP.PRESS ? 'bg-indigo-100 text-indigo-700'
                              : step.action === MACRO_STEP.DOWN ? 'bg-blue-100 text-blue-700'
                                : step.action === MACRO_STEP.UP ? 'bg-gray-100 text-gray-600'
                                  : 'bg-amber-100 text-amber-700'
                          )}>
                            {t(MACRO_STEP_LABELS[step.action] || '未知')}
                          </span>
                        </div>
                        {step.action !== MACRO_STEP.DELAY && (
                          <div
                            className={'text-sm font-semibold text-gray-800 truncate pr-3 rounded ' + (replaceStepIdx === idx ? 'ring-2 ring-indigo-400' : 'hover:text-indigo-600 hover:underline cursor-pointer')}
                            title={macroRecording ? undefined : t('点击修改这个按键')}
                            onClick={(e) => {
                              if (macroRecording) return;
                              e.stopPropagation();
                              setReplaceStepIdx(idx);
                              setSelectedStepIdx(idx);
                              setMacroPickerAction(step.action === MACRO_STEP.DELAY ? MACRO_STEP.PRESS : step.action);
                              setInsertKeyOpen(true);
                            }}>
                            {step.modifier ? MODIFIERS.filter(m => step.modifier & m.bit).map(m => t(m.label)).join('+') + '+' : ''}
                            {keyCodeToLabel(step.keyCode)}
                          </div>
                        )}
                        {step.action === MACRO_STEP.DELAY && (
                          <div className="flex items-center gap-1">
                            <input type="number" className="w-16 rounded-lg border border-amber-300 text-sm px-1.5 py-1 outline-none focus:border-amber-500"
                              value={step.delay || 0} min={0} max={65535}
                              onChange={(e) => updateMacroStep(idx, 'delay', Math.max(0, Math.min(65535, Number(e.target.value) || 0)))}
                              disabled={macroRecording} />
                            <span className="text-xs text-amber-600">ms</span>
                          </div>
                        )}
                        {replaceStepIdx === idx && (
                          <div className="mt-1 text-[10px] text-indigo-500 leading-tight">{t('改键中…')}</div>
                        )}
                        {selectedStepIdx === idx && replaceStepIdx !== idx && (
                          <div className="mt-1 text-[10px] text-indigo-500 leading-tight">{t('延时插在此步后')}</div>
                        )}
                        {!macroRecording && (
                          <button
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-sm flex items-center justify-center text-base font-bold leading-none cursor-pointer transition-colors"
                            title={t('删除此步')}
                            aria-label={t('删除此步')}
                            onClick={(e) => { e.stopPropagation(); removeMacroStep(idx); }}>×</button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* 一键密码: 文本转按键 (放在宏列表下方, 避免干扰宏录制用户) */}
                <div className="mt-4 p-4 bg-indigo-50/50 rounded-xl border border-indigo-200">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-sm font-bold text-indigo-700">🔑 {t('一键密码')}</span>
                    <span className="text-xs text-indigo-400">{t('输入密码文本，自动转换为按键序列')}</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="flex-1 rounded-lg border border-indigo-200 text-sm px-3 py-2 outline-none focus:border-indigo-400 bg-white disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                      placeholder={t('输入要输出的密码内容...')}
                      value={passwordText}
                      onChange={(e) => setPasswordText(e.target.value)}
                      disabled={macroRecording}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); generatePasswordSteps(); } }}
                    />
                    <button
                      className={`px-5 py-2 text-sm font-bold rounded-lg transition-colors flex-shrink-0 ${macroRecording ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer'}`}
                      onClick={generatePasswordSteps}
                      disabled={macroRecording}>
                      {t('生成按键')}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">{t('支持大小写字母、数字和常用符号 ( !@#$%^&*()-_=+[]{};:\'"`~,.<>/?| 及空格 )，生成后追加到当前宏末尾')}</p>
                </div>
              </div>
            )}

            {/* ---- 扩展动作 Tab ---- */}
            {activeTab === extTabIndex && (
              <div>
                {/* 醒目提示：扩展动作依赖桌面版；网页版直接引导下载 */}
                <div className="mb-4 rounded-xl border-2 border-indigo-200 bg-indigo-50/80 p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl leading-none select-none">⚡</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-base font-bold text-indigo-800 mb-1">
                        {isDesktopApp()
                          ? t('这些键由桌面版后台执行扩展动作')
                          : t('扩展动作需要桌面版（网页版无法执行）')}
                      </div>
                      <div className="text-sm text-indigo-900/80 leading-relaxed">
                        {t('键盘本身只能发标准按键；打开文件夹、开网址、粘贴文字/图片、鼠标点击，都要由桌面版在后台执行。这里只负责把按键绑定到某个动作。')}
                      </div>
                      <div className="flex items-center gap-3 mt-3 flex-wrap">
                        {isDesktopApp() ? (
                          <>
                            <button
                              onClick={async () => {
                                const ok = await openActionsWindow();
                                if (ok) {
                                  toast.success(t('已打开「扩展动作」窗口，去那边配置动作'), { id: 'open-actions' });
                                  setTimeout(() => { fetchActionSummary().then((s) => setActionNames(toSlotMap(s))); }, 900);
                                } else {
                                  toast.error(t('打开失败，请从菜单「文件 → 扩展动作…」进入'), { id: 'open-actions' });
                                }
                              }}
                              className="px-4 py-2 text-sm font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors cursor-pointer">
                              ⚙ {t('配置扩展动作')}
                            </button>
                            <span className="text-xs text-indigo-700/70">{t('也可以从顶部菜单「文件 → 扩展动作…」打开')}</span>
                            <a href={guideUrl(lang)} target="_blank" rel="noreferrer"
                              className="text-xs font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900">
                              📖 {t('图文使用说明')}
                            </a>
                          </>
                        ) : (
                          <>
                            <a href={`${import.meta.env.BASE_URL}download.html`}
                              className="px-4 py-2 text-sm font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors">
                              ⬇ {t('下载桌面版')}
                            </a>
                            <span className="text-xs text-indigo-700/70">{t('装好后在菜单「文件 → 扩展动作…」里配置，程序会在后台常驻')}</span>
                            <a href={guideUrl(lang)} target="_blank" rel="noreferrer"
                              className="text-xs font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900">
                              📖 {t('图文使用说明')}
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {Array.from({ length: 12 }, (_, i) => {
                    const hk = 0x68 + i; // F13..F24
                    const isSel = currentConfig.mode === KEY_MODE.KEYBOARD && currentConfig.keyCode === hk;
                    return (
                      <button key={i}
                        onClick={() => {
                          updateConfig({ mode: KEY_MODE.KEYBOARD, keyCode: hk, modifier: 0 });
                          toast.success(t('已设为扩展动作 {n}（F{k}）', { n: i + 1, k: i + 13 }), { id: 'ext-set' });
                        }}
                        className={`py-4 rounded-xl border-2 transition-all cursor-pointer ${
                          isSel ? 'border-indigo-500 bg-indigo-50 shadow-sm' : 'border-gray-200 bg-white hover:border-indigo-300'
                        }`}>
                        <div className={`text-base font-bold ${isSel ? 'text-indigo-700' : 'text-gray-700'}`}>{t('动作')} {i + 1}</div>
                        <div className="text-xs text-gray-400 mt-1 font-mono">F{i + 13}</div>
                        <div className="text-[10px] mt-1 truncate px-1">
                          {actionNames[i + 1]
                            ? <span className="text-emerald-600 font-semibold" title={actionNames[i + 1]}>⚡ {actionNames[i + 1]}</span>
                            : <span className="text-gray-300">{t('未配置')}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                  ⚠️ {t('扩展动作需要安装桌面版并让它在后台运行；网页版和未安装桌面版时，按下只会发出 F13-F24（大多数软件没有反应）。')}
                </div>
              </div>
            )}

            {/* ---- 灯光 Tab ---- */}
            {hasBacklight && activeTab === ledTabIndex && (
              <div>
                <p className="text-sm text-gray-500 mb-4">{t('选择灯光效果，保存时会应用到所有层。部分灯效使用基础颜色，其他灯效使用内置色盘。')}</p>

                {/* 工具栏: 读取/保存 */}
                <div className="flex items-center gap-3 mb-5 p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <button className="px-5 py-2.5 text-base font-bold border-2 border-indigo-300 text-indigo-700 rounded-lg hover:bg-indigo-50 transition-colors cursor-pointer"
                    onClick={handleReadLed} disabled={ledLoading}>{t('读取灯光')}</button>
                  <button className="px-6 py-2.5 text-base font-bold bg-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-500 hover:to-violet-500 transition-all cursor-pointer shadow-md"
                    onClick={handleSaveLed} disabled={ledLoading}>{t('保存灯光')}</button>
                  
                </div>

                {/* 灯光模式选择 — 2列布局 (与上位机一致) */}
                <div className="mb-5">
                  <label className="text-base font-bold text-gray-700 mb-3 block">{t('灯光模式')}</label>
                  <div className="grid grid-cols-2 gap-3">
                    {rgbModes.map((modeName, idx) => (
                      <button key={idx}
                        className={`p-4 rounded-xl border-2 text-base font-semibold transition-all cursor-pointer text-center ${
                          ledMode === idx
                            ? 'border-indigo-500 bg-indigo-500 text-white shadow-md'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                        onClick={() => setLedMode(idx)}>
                        {t(modeName)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 基础颜色设置 */}
                <div>
                  <label className="text-base font-bold text-gray-700 mb-3 block">
                    {t('基础颜色')} <span className="text-sm font-normal text-gray-400">({t('共')} {keyCount} {t('键')})</span>
                  </label>
                  {/* 全局颜色应用 */}
                  {(() => {
                    // 统一色块跟随当前基础颜色 (修复: 原来写死 #ff0000 导致选色后色块不变/选色不生效)
                    const c0 = ledColors[0] || { r: 0, g: 0, b: 0 };
                    const unifiedHex = '#' + [c0.r, c0.g, c0.b].map(v => v.toString(16).padStart(2, '0')).join('');
                    return (
                      <div className="flex items-center gap-3 mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <span className="text-sm text-gray-500">{t('统一设置:')}</span>
                        <input type="color" className="w-10 h-10 rounded-lg border border-gray-300 cursor-pointer"
                          value={unifiedHex}
                          onChange={(e) => {
                            const hex = e.target.value;
                            handleApplyColorToAll(
                              parseInt(hex.slice(1, 3), 16),
                              parseInt(hex.slice(3, 5), 16),
                              parseInt(hex.slice(5, 7), 16),
                            );
                          }} />
                        <span className="text-sm text-gray-400">{t('应用到全部按键')}</span>
                      </div>
                    );
                  })()}
                  {/* 逐键颜色 */}
                  <div className="grid grid-cols-3 gap-3">
                    {Array.from({ length: totalSlots }, (_, i) => {
                      const c = ledColors[i] || { r: 0, g: 0, b: 0 };
                      const hex = '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('');
                      return (
                        <div key={i} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-200">
                          <span className="text-base font-bold text-gray-500">K{i + 1}</span>
                          <input type="color" className="w-12 h-10 rounded-lg border border-gray-300 cursor-pointer flex-shrink-0"
                            value={hex}
                            onChange={(e) => {
                              const h = e.target.value;
                              handleLedColorChange(i, {
                                r: parseInt(h.slice(1, 3), 16),
                                g: parseInt(h.slice(3, 5), 16),
                                b: parseInt(h.slice(5, 7), 16),
                              });
                            }} />
                          <span className="text-sm text-gray-400 font-mono">{hex.toUpperCase()}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---- 快捷键搜索：大列表弹窗 ---- */}
      <ShortcutSearch
        open={hotkeySearchOpen && !macroRecording}
        onClose={() => setHotkeySearchOpen(false)}
        onApply={(h) => { applyShortcutToMacro(h); setHotkeySearchOpen(false); }}
        holdMs={hotkeyHoldMs}
        onHoldMsChange={setHotkeyHoldMs}
      />

      {/* ---- 宏：插入/修改按键 — 独立浮层弹窗（盖在页面上，不与宏步骤区混排）---- */}
      {insertKeyOpen && !macroRecording && (
        <div className="fixed inset-0 z-[60] bg-slate-900/45 flex items-center justify-center p-4"
          onClick={() => { setInsertKeyOpen(false); setReplaceStepIdx(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[1480px] max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}>
            {/* 弹窗标题栏 */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 bg-gray-50">
              <div className="min-w-0">
                <div className="text-base font-bold text-gray-800">
                  {replaceStepIdx !== null
                    ? t('修改第 {n} 步的按键', { n: replaceStepIdx + 1 })
                    : t('插入按键')}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {replaceStepIdx !== null
                    ? t('改键中：点击下方按键，会把第 {n} 步换成这个键', { n: replaceStepIdx + 1 })
                    : t('点击下方按键：插入到选中步骤后（未选中则追加到末尾）')}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {replaceStepIdx !== null && (
                  <button
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 transition-colors cursor-pointer"
                    onClick={() => setReplaceStepIdx(null)}>
                    {t('取消改键')}
                  </button>
                )}
                <button
                  className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 transition-colors cursor-pointer"
                  onClick={() => { setInsertKeyOpen(false); setReplaceStepIdx(null); }}
                  title={t('关闭')}>
                  × {t('关闭')}
                </button>
              </div>
            </div>
            {/* 弹窗内容：修饰键放上面，虚拟键盘在下面（修饰键更清晰，键盘按屏幕缩放完整显示） */}
            <div className="p-4 overflow-y-auto">
              {/* 修饰键：宏里必须成对出现（按住 → 普通键 → 松开），单独一排按钮分别插入 DOWN / UP 步骤 */}
              <div className="mb-3 pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-sm font-bold text-gray-600">{t('修饰键')}</span>
                  <span className="text-xs text-gray-400">{t('左/右分开：每个修饰键都可单独选「按住」或「松开」')}</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1.5">
                  {[
                    { label: '左Ctrl', code: 0xE0 }, { label: '左Shift', code: 0xE1 }, { label: '左Alt', code: 0xE2 }, { label: '左Win', code: 0xE3 },
                    { label: '右Ctrl', code: 0xE4 }, { label: '右Shift', code: 0xE5 }, { label: '右Alt', code: 0xE6 }, { label: '右Win', code: 0xE7 },
                  ].map((m) => (
                    <div key={m.code} className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-600 font-medium w-12">{t(m.label)}</span>
                      <button
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-blue-300 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                        onClick={() => { insertMacroModifier(m.code, true); setInsertKeyOpen(false); setReplaceStepIdx(null); }}
                        title={t('插入「按住 {k}」步骤（宏里配合后面的普通键使用）', { k: t(m.label) })}>
                        {t('按住')}
                      </button>
                      <button
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 transition-colors cursor-pointer"
                        onClick={() => { insertMacroModifier(m.code, false); setInsertKeyOpen(false); setReplaceStepIdx(null); }}
                        title={t('插入「松开 {k}」步骤', { k: t(m.label) })}>
                        {t('松开')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              {/* 动作类型：按录制同样的语义区分 按下 / 长按 / 松开 */}
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-gray-600 mr-1">{t('动作类型')}</span>
                {[
                  { action: MACRO_STEP.PRESS, label: '按下' },
                  { action: MACRO_STEP.DOWN, label: '长按' },
                  { action: MACRO_STEP.UP, label: '松开' },
                ].map((a) => (
                  <button
                    key={a.action}
                    type="button"
                    className={`px-3 py-1.5 text-sm font-bold rounded-lg border-2 transition-colors cursor-pointer ${
                      macroPickerAction === a.action
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300 hover:text-indigo-600'
                    }`}
                    onClick={() => setMacroPickerAction(a.action)}
                    title={t('选择接下来点击的按键要生成/改成的动作')}>
                    {t(a.label)}
                  </button>
                ))}
                <span className="text-xs text-gray-400">{t('按下=按一下立刻松开；长按=按住不放；松开=释放已按住的键（和录制出来的动作一致）')}</span>
              </div>
              {/* 虚拟键盘：由 CSS .macro-picker-keys 按屏幕宽度缩放，小键盘/功能区保证完整显示 */}
              <div className="macro-picker-keys">
                <VirtualKeyboard
                  onSelect={(code) => { insertMacroKey(code); setInsertKeyOpen(false); setReplaceStepIdx(null); }}
                  selectedCode={null}
                  allowModifiers
                  t={t}
                />
              </div>
              <div className="mt-2 text-[11px] text-gray-400">
                {t('选好按键后会立即插入/替换并关闭窗口（动作按上面所选）；要再加一个按键，再点工具栏的「插入按键」即可。')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
