// src/components/BtConfigurator.jsx
// 蓝牙无线款配置页 — QT KEY_PRO 协议 (0xFB读信息/0xFA读配置/0xFD写键/0xFE 0xB0写灯光)
// 支持 V10 (版本>=10) 与旧协议两种记录格式 (由 BtProtocolHandler 内部处理)
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { isDesktopApp, guideUrl, openActionsWindow } from '../services/env';
import { fetchActionSummary, toSlotMap } from '../services/action-slots';
import { useNavigate } from 'react-router-dom';
import { useDevice } from '../context/DeviceContext.jsx';
import { useLang } from '../context/LanguageContext.jsx';
import {
  BT_MOD_TOKENS, BT_MEDIA_KEYS, BT_MOUSE_ACTIONS, BT_LED_MODES, BT_LED_COLORS,
  BT_KEYCODE_LABELS,
} from '../services/bt-protocol';
import { BROWSER_CODE_TO_HID, BROWSER_MOD_TO_BIT } from '../services/hid-constants';
import BtVirtualKeyboard from './BtVirtualKeyboard';
import ConfirmDialog from './ConfirmDialog';
import ForceUpdateButton from './ForceUpdateButton';
import { downloadLogs } from '../services/log-buffer';
import { textToKeyRows } from '../services/char-to-hid';
import ConfigListPanel from './ConfigListPanel';
import ShortcutSearch from './ShortcutSearch';
import toast from 'react-hot-toast';
import { defaultKnobSwap, mapKnobSlot } from '../services/knob-order';
import { allLayersEmpty } from '../services/config-empty';
import { useKeyDragSwap, swapItems } from '../services/key-drag-swap.js';

// 模式: 0=未设置 1=键盘 2=多媒体 3=鼠标 5=延时
const MODE = { NONE: 0, KEY: 1, MEDIA: 2, MOUSE: 3, MULTI: 4, DELAY: 5 };

function createDefaultConfig() {
  return { mode: 0, modifierMask: 0, keyCode: 0, mediaCode: 0, mouse: null, delay: 0 };
}

// ---- 媒体功能图标 (内联 SVG, 对照 QT 软件媒体页样式) ----
const MEDIA_ICON_BY_LABEL = {
  '播放/暂停': 'play', '停止播放': 'stop', '上一首': 'prev', '下一首': 'next',
  '我的电脑': 'monitor', '屏幕亮度+': 'bright-plus', '屏幕亮度-': 'bright-minus',
  '打开媒体': 'camera', '系统静音': 'mute', '音量+': 'vol-up', '音量-': 'vol-down',
  '打开计算器': 'calc', '打开浏览器': 'globe', '打开邮件': 'mail',
  '低音+': 'bass-up', '低音-': 'bass-down', '高音+': 'treble-up', '高音-': 'treble-down',
  '网页刷新': 'refresh', '网页前进': 'forward', '网页后退': 'back',
};

function MediaIcon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const f = { fill: 'currentColor', stroke: 'none' };
  switch (name) {
    case 'play': return <svg {...common}><path d="M8 5.5v13l11-6.5z" {...f} /></svg>;
    case 'stop': return <svg {...common}><rect x="7" y="7" width="10" height="10" rx="1.5" {...f} /></svg>;
    case 'prev': return <svg {...common}><path d="M6.5 6v12" /><path d="M17.5 6l-8.5 6 8.5 6z" {...f} /></svg>;
    case 'next': return <svg {...common}><path d="M17.5 6v12" /><path d="M6.5 6l8.5 6-8.5 6z" {...f} /></svg>;
    case 'monitor': return <svg {...common}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>;
    case 'bright-plus': return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3.6" />
        <path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M19.5 16.5h3M18 18v-3" />
      </svg>
    );
    case 'bright-minus': return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3.6" />
        <path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M19.5 16.5h3" />
      </svg>
    );
    case 'camera': return <svg {...common}><rect x="3" y="7" width="13" height="11" rx="2" /><path d="M16 10.5l5-3v9l-5-3z" /></svg>;
    case 'mute': return <svg {...common}><path d="M11 5L6.5 9H3v6h3.5L11 19z" {...f} /><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" /></svg>;
    case 'vol-up': return <svg {...common}><path d="M11 5L6.5 9H3v6h3.5L11 19z" {...f} /><path d="M15 8.5a5 5 0 010 7M17.5 6a9 9 0 010 12" /></svg>;
    case 'vol-down': return <svg {...common}><path d="M11 5L6.5 9H3v6h3.5L11 19z" {...f} /><path d="M15 9a3.5 3.5 0 010 6" /></svg>;
    case 'calc': return <svg {...common}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 7.5h6" /><path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" strokeWidth="2.6" /></svg>;
    case 'globe': return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14.5 14.5 0 010 18M12 3a14.5 14.5 0 000 18" /></svg>;
    case 'mail': return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7.5l9 6 9-6" /></svg>;
    case 'bass-up': return <svg {...common}><path d="M11 7L7 10.5H4v3h3l4 3.5z" {...f} /><path d="M17.5 14.5v-5M15.5 12l2-2 2 2" /></svg>;
    case 'bass-down': return <svg {...common}><path d="M11 7L7 10.5H4v3h3l4 3.5z" {...f} /><path d="M17.5 9.5v5M15.5 12l2 2 2-2" /></svg>;
    case 'treble-up': return <svg {...common}><path d="M11 7L7 10.5H4v3h3l4 3.5z" {...f} /><path d="M15 11a3.5 3.5 0 010 5M17.5 14.5v-5M15.5 12l2-2 2 2" /></svg>;
    case 'treble-down': return <svg {...common}><path d="M11 7L7 10.5H4v3h3l4 3.5z" {...f} /><path d="M15 13a3.5 3.5 0 010-5M17.5 9.5v5M15.5 12l2 2 2-2" /></svg>;
    case 'refresh': return <svg {...common}><path d="M20.5 12a8.5 8.5 0 11-2.5-5.98" /><path d="M21 3.5V8h-4.5" /></svg>;
    case 'forward': return <svg {...common}><path d="M5 5v14" /><path d="M13.5 5.5L19.5 12l-6 6.5z" {...f} /></svg>;
    case 'back': return <svg {...common}><path d="M19 5v14" /><path d="M10.5 5.5L4.5 12l6 6.5z" {...f} /></svg>;
    default: return <svg {...common}><circle cx="12" cy="12" r="9" /></svg>;
  }
}

export default function BtConfigurator() {
  const { t, lang, toggleLang } = useLang();
  const navigate = useNavigate();
  const { device, modelId, modelName, disconnectDevice, deviceInfo, getNewHandler } = useDevice();

  // 默认按旧固件处理：设备信息没拿到之前不要显示"逐键间隔"这类 V10 专属控件
  const isV10 = deviceInfo?.isV10 ?? false;
  const keyCount = Math.min(Math.max(deviceInfo?.keyCount || 1, 1), 24);
  const knobCount = Math.min(deviceInfo?.knobCount || 0, 3);
  const totalSlots = keyCount + knobCount * 3; // 每个旋钮占 3 个槽位 (左/中/右)
  // 层数：由系统按型号自动决定，客户不需要判断。
  //   固件版本号不可靠（实测 2/3/4/5 键报的版本号反而更高，6 键反而更低），
  //   所以按「键数」查表（2026-10 客户确认的清单）：
  //     有 3 层：单键 / 6 键（含 6+1、6+2 旋钮）/ 9 键 / 16 键
  //     只有 1 层：2 / 3 / 4 / 5 键（含 4+1），其它款式暂时也按 1 层
  //   新增型号由客户告知后再补进这张表；表里没有的键数才去设备上探测。
  const BT_3LAYER_KEYCOUNTS = [1, 6, 9, 16];
  const BT_1LAYER_KEYCOUNTS = [2, 3, 4, 5];
  const autoLayerCount = BT_3LAYER_KEYCOUNTS.includes(keyCount)
    ? 3
    : (BT_1LAYER_KEYCOUNTS.includes(keyCount) ? 1 : 1);
  // 表里没登记的键数（未来新款）才需要连上后探测
  const layerKnown = BT_3LAYER_KEYCOUNTS.includes(keyCount) || BT_1LAYER_KEYCOUNTS.includes(keyCount);

  // 层数覆盖按「型号 + 键数/旋钮数」分开记，避免把 6 键款的 3 层设置串到 4+1 款上
  const layerKey = `bt-layer-mode:${modelId || 'bt'}-${keyCount}k${knobCount}r`;
  const [layerOverride, setLayerOverride] = useState(null); // null=跟随自动, 1/3=人工指定
  // 单键/小键数蓝牙款也可能有 3 层，0xFB 不返回层数，只能连上后去设备上试读探测
  const [detectedLayers, setDetectedLayers] = useState(null);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(layerKey));
      setLayerOverride(v === 3 || v === 1 ? v : null);
    } catch { setLayerOverride(null); }
  }, [layerKey]);
  // 只有"自动判定支持多层"的型号才允许人工覆盖；2/3/4/5 键和 4+1 一律固定 1 层，
  // 免得之前测试时点过「3 层」的旧值残留在 localStorage 里又冒出来。
  const btLayerCount = autoLayerCount > 1 ? (layerOverride ?? autoLayerCount) : (detectedLayers ?? 1);
  const [showLayerAdvanced, setShowLayerAdvanced] = useState(false);
  // 旋钮左右对调：个别固件把「左/右转」的存储顺序装反了，给客户一个一键纠正的开关。
  // 映射是自逆的（再调一次就还原），读写两侧用同一个函数即可。
  // v2: 6+2 改为默认对调。键名升版，避免老版本里存下的「全部取消勾选」把新默认盖掉。
    const knobSwapKey = `bt-knob-swap7:${modelId || 'bt'}-${keyCount}k${knobCount}r`;
  // 每个旋钮单独一个"左右对调"标记：不同固件/不同款式的装反情况不一定相同
  const [knobSwap, setKnobSwap] = useState(() => {
    try {
      const raw = localStorage.getItem(knobSwapKey);
      // 没有本地记录时用型号默认值（6+2 默认左右对调）
      if (!raw) {
        const def = defaultKnobSwap(keyCount, knobCount);
        console.log('[BtKnob] swap 来源=默认 ' + JSON.stringify(def) + '（keys=' + keyCount + ' knob=' + knobCount + '）');
        return def;
      }
      const arr = JSON.parse(raw);
      const fromStore = Array.isArray(arr) ? arr.map(Boolean) : defaultKnobSwap(keyCount, knobCount);
      console.log('[BtKnob] swap 来源=浏览器存储 ' + JSON.stringify(fromStore) + '（key=' + knobSwapKey + '）');
      return fromStore;
    } catch { return defaultKnobSwap(keyCount, knobCount); }
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(knobSwapKey);
      const arr = raw ? JSON.parse(raw) : null;
      setKnobSwap(Array.isArray(arr) ? arr.map(Boolean) : defaultKnobSwap(keyCount, knobCount));
    } catch { setKnobSwap([]); }
  }, [knobSwapKey]);
  const knobManualKey = `bt-knob-manual6:${modelId || 'bt'}-${keyCount}k${knobCount}r`;
  const isKnobSwapManual = () => { try { return localStorage.getItem(knobManualKey) === '1'; } catch { return false; } };

  // 对调切换后，已读取的内容立刻按新映射重排：把该旋钮"左/右"两格内容互换。
  // 不这么做的话，客户勾了开关界面还是旧顺序，必须重新读取才生效。
  const reorderKnobInMemory = (knobIdx) => {
    const swapOne = (arr) => {
      if (!Array.isArray(arr)) return arr;
      const next = [...arr];
      const a = keyCount + knobIdx * 3;
      const b = a + 2;
      if (a < next.length && b < next.length) {
        const t = next[a];
        next[a] = next[b];
        next[b] = t;
      }
      return next;
    };
    setKeyConfigs((prev) => swapOne(prev));
    const layers = [...layerConfigsRef.current];
    if (layers.length) {
      layers[currentLayer] = swapOne(layers[currentLayer] || []);
      layerConfigsRef.current = layers;
    }
  };

  const toggleKnobSwap = (n, next) => {
    try { localStorage.setItem(knobManualKey, '1'); } catch { /* 忽略 */ }
    const arr = [...knobSwap];
    while (arr.length <= n) arr.push(false);
    arr[n] = next;
    setKnobSwap(arr);
    try { localStorage.setItem(knobSwapKey, JSON.stringify(arr)); } catch { /* 忽略 */ }
    reorderKnobInMemory(n);   // 界面立即重排（3 2 1 → 1 2 3）
    toast.success(next ? t('已把旋钮 {n} 左右对调，请点「保存到键盘」后重新读取确认', { n: n + 1 }) : t('旋钮 {n} 已恢复默认顺序（未对调）', { n: n + 1 }), { id: 'knob-swap' });
  }

;
  // UI 槽位 ↔ 设备槽位（对调时把该旋钮的三个位置倒过来：左↔右，中不变）
  // UI 槽位 ↔ 设备槽位（对调时把该旋钮的三个位置倒过来：左↔右，中不变）
  // mapSlot 保留给单元测试/兼容用法：对调时设备槽位与界面槽位的映射（自逆）
  const mapSlot = (i) => mapKnobSlot(i, keyCount, knobCount, knobSwap);

  // ---- 旋钮方向校准 ----
  // 思路：不写设备、不改配置。让客户"向左转一格"，我们监听这一格触发的按键/多媒体事件，
  // 再看这个动作属于该旋钮的哪个槽位（左/中/右），从而判断方向和标签是否一致。
  const hasReadRef = useRef(false);
  const [knobCalib, setKnobCalib] = useState(null); // { knob, slotCfg: [3], status: 'waiting'|'done', msg }
  const calibCleanupRef = useRef(null);

  const stopKnobCalib = useCallback(() => {
    if (calibCleanupRef.current) { calibCleanupRef.current(); calibCleanupRef.current = null; }
    setKnobCalib(null);
  }, []);

  const knobSlotConfigs = (knobIdx) => {
    const base = keyCount + knobIdx * 3;
    return [0, 1, 2].map((k) => keyConfigs[base + k] || createDefaultConfig());
  };



  const startKnobCalib = async (knobIdx) => {
    if (!hasReadRef.current) {
      toast.error(t('请先点「读取键盘配置」，校准需要用到旋钮当前的动作'), { id: 'knob-calib' });
      return;
    }
    const slots = knobSlotConfigs(knobIdx);
    if (!slots.some((s) => s && s.mode !== MODE.NONE)) {
      toast.error(t('旋钮 {n} 还没有设置任何动作，请先给左转/右转设置不同的功能再校准', { n: knobIdx + 1 }), { id: 'knob-calib' });
      return;
    }
    // 左/右两个槽位的动作必须不同，否则无法判断方向
    const acts = [0, 2].map((k) => describeAction(slots[k]));
    if (acts[0] === acts[1]) {
      toast.error(t('左转和右转现在是同一个功能（{a}），无法判断方向；请先把它们设成不同功能', { a: acts[0] }), { id: 'knob-calib', duration: 9000 });
      return;
    }
    stopKnobCalib();
    // 校准开始时先记下当前对调状态：后面要用它把"界面槽位"换算成"设备槽位"
    const swapAtStart = !!(knobSwap && knobSwap[knobIdx]);
    const hits = { left: null, right: null };
    let phase = 'left';
    setKnobCalib({ knob: knobIdx, slots, phase: 'left', status: 'waiting', msg: '' });

    const cleanupFns = [];
    let timer = null;
    const armTimeout = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setKnobCalib((prev) => (prev && prev.status === 'waiting'
          ? { ...prev, msg: t('20 秒内没有检测到动作：请确认旋钮的动作是键盘/多媒体（鼠标类动作无法被网页捕获）') }
          : prev));
      }, 20000);
    };
    armTimeout();

    const finish = () => {
      if (calibCleanupRef.current) { calibCleanupRef.current(); calibCleanupRef.current = null; }
      // 界面位置 p ↔ 设备（相对）槽位：swapAtStart ? 2-p : p
      const toDevice = (p) => (swapAtStart ? 2 - p : p);
      const leftDev = toDevice(hits.left);
      const rightDev = toDevice(hits.right);

      if (leftDev === 1 || rightDev === 1) {
        setKnobCalib({ knob: knobIdx, slots, phase: 'done', status: 'done',
          msg: t('校准失败：按到的槽位是「中（按下）」，请只转动、不要按下，再校准一次') });
        toast.error(t('校准失败：请只转动旋钮，不要按下'), { id: 'knob-calib' });
        return;
      }
      // 物理左转执行的是设备槽位 leftDev；界面第 0 格要对应它
      //   swap = true  → 界面0 → 设备2
      const swapped = leftDev === 2;
      const wasSwapped = swapAtStart;
      const arr = [...(knobSwap || [])];
      while (arr.length <= knobIdx) arr.push(false);
      arr[knobIdx] = swapped;
      setKnobSwap(arr);
      try {
        localStorage.setItem(knobManualKey, '1');
        localStorage.setItem(knobSwapKey, JSON.stringify(arr));
      } catch { /* 忽略 */ }
      // 只有映射真的变了才重排，否则界面会来回跳
      if (swapped !== wasSwapped) reorderKnobInMemory(knobIdx);
      console.log('[BtKnob] 校准结果 knob=' + (knobIdx + 1) +
        ' 左转→界面' + hits.left + '/设备' + leftDev +
        ' 右转→界面' + hits.right + '/设备' + rightDev +
        ' 对调=' + swapped);
      setKnobCalib({ knob: knobIdx, slots, phase: 'done', status: 'done',
        msg: swapped
          ? t('校准完成：物理左转执行的是设备第 3 格，已把界面顺序调整为 左→右')
          : t('校准完成：物理左转执行的就是设备第 1 格，界面顺序已正确（左→右）') });
      toast.success(t('旋钮 {n} 方向已校准，请点「保存到键盘」后转一格验证', { n: knobIdx + 1 }), { id: 'knob-calib' });
    };

    // 命中处理：左转一次 → 提示右转一次 → 两次结果不同才判定
    const onHit = (hit) => {
      if (hit < 0) return;
      if (hit === 1) {
        setKnobCalib((prev) => (prev ? { ...prev, msg: t('检测到「按下」了，请只转动一格（不要按下）') } : prev));
        return;
      }
      if (phase === 'left') {
        hits.left = hit;
        phase = 'right';
        armTimeout();
        setKnobCalib((prev) => (prev ? { ...prev, phase: 'right', msg: '' } : prev));
        return;
      }
      if (hit === hits.left) {
        setKnobCalib((prev) => (prev ? { ...prev, msg: t('两次转到的还是同一个功能：请先向左转一格，再向右转一格（或者左转/右转还没设成不同功能）') } : prev));
        return;
      }
      hits.right = hit;
      finish();
    };

    // ① 键盘类动作
    const onKey = (e) => {
      const hid = BROWSER_CODE_TO_HID[e.code];
      if (!hid) return;
      const hit = slots.findIndex((s) => s && s.mode === MODE.KEY && (s.keyCode === hid));
      if (hit >= 0) { e.preventDefault(); onHit(hit); }
    };
    window.addEventListener('keydown', onKey, true);
    cleanupFns.push(() => window.removeEventListener('keydown', onKey, true));

    // ② 多媒体类动作
    try {
      const devs = await navigator.hid.getDevices();
      const consumer = devs.find((d) => (d.collections || []).some((col) => col.usagePage === 0x0C));
      if (consumer) {
        if (!consumer.opened) await consumer.open();
        const onReport = (ev) => {
          let usage = 0;
          try {
            const dv = ev.data;
            if (dv.byteLength >= 1) usage = dv.getUint8(0) | (dv.byteLength >= 2 ? dv.getUint8(1) << 8 : 0);
          } catch { /* 忽略 */ }
          if (!usage) return;
          const hit = slots.findIndex((s) => s && s.mode === MODE.MEDIA && ((s.mediaCode || 0) & 0xFFFF) === (usage & 0xFFFF));
          if (hit >= 0) onHit(hit);
        };
        consumer.addEventListener('inputreport', onReport);
        cleanupFns.push(() => { try { consumer.removeEventListener('inputreport', onReport); } catch { /* 忽略 */ } });
      } else {
        console.log('[BtKnob] 没有找到消费者控制集合，校准只能识别键盘类动作');
      }
    } catch (e) {
      console.warn('[BtKnob] 打开消费者集合失败:', e.message);
    }

    cleanupFns.push(() => { if (timer) clearTimeout(timer); });
    calibCleanupRef.current = () => { cleanupFns.forEach((fn) => { try { fn(); } catch { /* 忽略 */ } }); };
  };

  useEffect(() => () => stopKnobCalib(), [stopKnobCalib]);

  // 拖拽互换：把槽位 a 的功能和槽位 b 整体对调（当前层，含按键/旋钮槽位）
  const handleSwapSlots = (a, b) => {
    if (a === b) return;
    const next = swapItems(keyConfigs, a, b);
    setKeyConfigs(next);
    const cached = [...layerConfigsRef.current];
    cached[currentLayer] = next;
    layerConfigsRef.current = cached;
    setSelectedKey(b);
    const label = (i) => (i < keyCount ? 'K' + (i + 1) : t('旋钮槽位 {n}', { n: i - keyCount + 1 }));
    console.log('[BtKnob] 拖拽互换 ' + label(a) + ' ↔ ' + label(b));
    toast.success(t('已交换 {a} 与 {b} 的功能，记得点「保存到键盘」写入', { a: label(a), b: label(b) }));
  };

  const { dragIndex, overIndex, dragProps } = useKeyDragSwap({ onSwap: handleSwapSlots });

  const [currentLayer, setCurrentLayer] = useState(0); // 0..2
  const [keyConfigs, setKeyConfigs] = useState(() => Array.from({ length: totalSlots }, createDefaultConfig));
  const [selectedKey, setSelectedKey] = useState(0);
  const [multiIndex, setMultiIndex] = useState(0);
  const [copyAllOpen, setCopyAllOpen] = useState(false);
  // 延时输入框的草稿值：清空或前导零时不被数字回写打断
  const [delayDraft, setDelayDraft] = useState({});
  // 桌面版里已配置的扩展动作（网页版拿不到 → 空对象）
  const [actionNames, setActionNames] = useState({});
  useEffect(() => { fetchActionSummary().then((s) => setActionNames(toSlotMap(s))); }, []);
  const [activeTab, setActiveTab] = useState(1); // 1=键盘 2=多媒体 3=鼠标 5=延时

  // 选中按键 / 切层时，选项卡跟着该按键的模式走
  // （客户配了多键合一，点回这个键却停在"键盘"页，会以为没设置）
  // 依赖里带上"当前键的模式"：首次读取配置后 selectedKey 没变，
  // 只靠 [selectedKey, currentLayer] 不会触发，客户看到选项卡停在键盘页。
  const selectedKeyMode = keyConfigs[selectedKey]?.mode || 0;
  useEffect(() => {
    const m = selectedKeyMode;
    if (m === MODE.KEY) setActiveTab(MODE.KEY);
    else if (m === MODE.MEDIA) setActiveTab(MODE.MEDIA);
    else if (m === MODE.MOUSE) setActiveTab(MODE.MOUSE);
    else if (m === MODE.MULTI) setActiveTab(MODE.MULTI);
    else if (m === MODE.DELAY) setActiveTab(MODE.MULTI);   // 延时已合并进多键合一
    else setActiveTab(MODE.KEY);
  }, [selectedKey, currentLayer, selectedKeyMode]);
  const [loading, setLoading] = useState(false);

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
  const [ledUnsupported, setLedUnsupported] = useState(false); // 设备不响应灯光命令时置真
  const [ledReadable, setLedReadable] = useState(true);        // 旧固件不能回读灯光
  // 旧固件读不到灯光：如果客户没主动改过，保存时就不能写灯光，
  // 否则「读取配置(灯光显示默认关闭) → 保存」会把键盘上的灯光关掉。
  const [ledDirty, setLedDirty] = useState(false);
  const [btPassword, setBtPassword] = useState(''); // 一键密码输入
  const [btRecording, setBtRecording] = useState(false); // 多键合一录制中
  const [btHotkeySearchOpen, setBtHotkeySearchOpen] = useState(false); // 快捷键搜索弹窗
  const [ledMode, setLedMode] = useState(0);
  const [ledColors, setLedColors] = useState(() => Array.from({ length: 16 }, () => ({ r: 255, g: 255, b: 255 })));
  const [capturing, setCapturing] = useState(false);
  const capturingRef = useRef(false);
  const readingRef = useRef(false);

  // 切换层数 (1 / 3)：改完重建缓存，避免层数不符导致越界
  // n = 1 | 3 | null(跟随自动)
  const setLayerMode = (n) => {
    if (n === btLayerCount) return;
    setLayerOverride(n);
    try {
      if (n === null) localStorage.removeItem(layerKey);
      else localStorage.setItem(layerKey, String(n));
    } catch { /* 隐私模式忽略 */ }
    const target = n ?? autoLayerCount;
    layerConfigsRef.current = Array.from({ length: target }, () => Array.from({ length: totalSlots }, createDefaultConfig));
    setLedCache(Array.from({ length: target }, () => ({ mode: 0, colors: null })));
    setCurrentLayer(0);
    setKeyConfigs(Array.from({ length: totalSlots }, createDefaultConfig));
    toast.success(target === 3
      ? t('已启用 3 层，请重新「读取键盘配置」')
      : t('已切换为 1 层'), { id: 'layer-mode' });
  };
  // 层缓存: 每层独立配置
  const layerConfigsRef = useRef(Array.from({ length: btLayerCount }, () => Array.from({ length: totalSlots }, createDefaultConfig)));
  const [ledCache, setLedCache] = useState(Array.from({ length: btLayerCount }, () => ({ mode: 0, colors: null })));
  const ledCacheRef = useRef(ledCache);

  // 槽位标签: 按键 K1..KN + 旋钮1左/旋钮1中/旋钮1右 ...
  // 槽位标签：按键 K1..KN + 旋钮1左/中/右 …
  // 「左右对调」勾上时只把「左/右」两个标签互换（中不变），配置本身不搬家，
  // 这样勾选/取消时页面上的内容不会跳来跳去。
  // 旋钮单个位置的标签：界面已经按"物理顺序"排列（对调由读写映射负责），
  // 所以这里固定是 左 / 中 / 右，不需要再翻标签。
  const knobPosLabel = (knobIdx, k) => ['左', '中', '右'][k];

  const slotLabel = (i) => {
    if (i < keyCount) return `K${i + 1}`;
    const rel = i - keyCount;
    const kn = Math.floor(rel / 3) + 1;
    const k = rel % 3;
    return t('旋钮 {n} {pos}', { n: kn, pos: t(['左', '中', '右'][k]) });
  };

  const currentConfig = keyConfigs[selectedKey] || createDefaultConfig();

  // 把配置描述成一句人话（校准提示里用）
  const describeAction = (cfg) => {
    if (!cfg || cfg.mode === MODE.NONE) return t('未设置');
    if (cfg.mode === MODE.KEY) {
      return (cfg.modifierMask ? t('组合键') + ' + ' : '') + (cfg.keyCode ? t(BT_KEYCODE_LABELS[cfg.keyCode] || ('0x' + Number(cfg.keyCode).toString(16))) : '');
    }
    if (cfg.mode === MODE.MEDIA) {
      const m = (BT_MEDIA_KEYS || []).find((x) => ((x.code?.[1] ?? x.code) & 0xFFFF) === ((cfg.mediaCode || 0) & 0xFFFF));
      return t('多媒体') + (m ? ' ' + t(m.label) : '');
    }
    if (cfg.mode === MODE.MOUSE) return t('鼠标');
    if (cfg.mode === MODE.DELAY) return t('延时');
    return t('其它');
  };

  // 页面刷新后设备状态丢失 → 自动返回首页重新连接 (避免卡在配置页)
  useEffect(() => {
    if (!device) {
      navigate('/', { replace: true });
    }
  }, [device, navigate]);

  // ---- 按键捕获 (大键盘按键 → HID keycode) ----
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!capturingRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      const codeMap = {
        KeyA: 0x04, KeyB: 0x05, KeyC: 0x06, KeyD: 0x07, KeyE: 0x08, KeyF: 0x09, KeyG: 0x0A, KeyH: 0x0B,
        KeyI: 0x0C, KeyJ: 0x0D, KeyK: 0x0E, KeyL: 0x0F, KeyM: 0x10, KeyN: 0x11, KeyO: 0x12, KeyP: 0x13,
        KeyQ: 0x14, KeyR: 0x15, KeyS: 0x16, KeyT: 0x17, KeyU: 0x18, KeyV: 0x19, KeyW: 0x1A, KeyX: 0x1B,
        KeyY: 0x1C, KeyZ: 0x1D,
        Digit1: 0x1E, Digit2: 0x1F, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22, Digit6: 0x23, Digit7: 0x24,
        Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
        Enter: 0x28, Escape: 0x29, Backspace: 0x2A, Tab: 0x2B, Space: 0x2C,
        Minus: 0x2D, Equal: 0x2E, BracketLeft: 0x2F, BracketRight: 0x30, Backslash: 0x31,
        Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36, Period: 0x37, Slash: 0x38,
        CapsLock: 0x39,
        F1: 0x3A, F2: 0x3B, F3: 0x3C, F4: 0x3D, F5: 0x3E, F6: 0x3F, F7: 0x40, F8: 0x41, F9: 0x42,
        F10: 0x43, F11: 0x44, F12: 0x45,
        ArrowRight: 0x4F, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
      };
      if (e.code === 'Escape') { setCapturing(false); capturingRef.current = false; return; }
      const hid = codeMap[e.code];
      if (hid !== undefined) {
        updateConfig({ mode: MODE.KEY, keyCode: hid });
        setCapturing(false);
        capturingRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const updateConfig = useCallback((partial) => {
    setKeyConfigs(prev => {
      const n = [...prev];
      n[selectedKey] = { ...n[selectedKey], ...partial };
      const cached = [...layerConfigsRef.current];
      cached[currentLayer] = n;
      layerConfigsRef.current = cached;
      return n;
    });
  }, [selectedKey, currentLayer]);

  // 切换层: 保存当前层编辑到缓存, 加载目标层
  const handleLayerChange = (l) => {
    if (l === currentLayer) return;
    const cached = [...layerConfigsRef.current];
    cached[currentLayer] = keyConfigs;
    layerConfigsRef.current = cached;
    setCurrentLayer(l);
    setKeyConfigs(cached[l] || Array.from({ length: totalSlots }, createDefaultConfig));
    setSelectedKey(0);
    // 灯光随层切换显示
    const lc = ledCacheRef.current[l];
    if (lc) { setLedMode(lc.mode); if (lc.colors) setLedColors(lc.colors); }
  };

  // 切换按键
  const handleSelectKey = (i) => {
    setSelectedKey(i);
    // 自动切到该键当前模式对应的 tab
    const m = keyConfigs[i]?.mode;
    // 注意：延时(mode 5)已并入「多键合一」，没有独立选项卡；
    // 之前直接 setActiveTab(MODE.DELAY) → 没有 tab 匹配 → 面板空白（客户看到"点一下就消失"）
    if (m === MODE.DELAY || m === MODE.MULTI) setActiveTab(MODE.MULTI);
    else if (m === MODE.KEY || m === MODE.MEDIA || m === MODE.MOUSE) setActiveTab(m);
    else setActiveTab(MODE.KEY);
  };

  // ---- 多键合一录制（蓝牙款）----
  // V10 支持逐键延时 → 用真实间隔；旧固件没有该字段 → 固定 50ms
  useEffect(() => {
    if (!btRecording) return;
    let lastTime = 0;
    const handler = (e) => {
      if (BROWSER_MOD_TO_BIT[e.code] !== undefined) {
        // 修饰键不单独成行，按住时记录到后续按键的 mask
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { setBtRecording(false); return; }
      const keyCode = BROWSER_CODE_TO_HID[e.code];
      if (keyCode === undefined) return;

      let mask = 0;
      if (e.ctrlKey) mask |= (e.code === 'ControlRight' ? 0x10 : 0x01);
      if (e.shiftKey) mask |= (e.code === 'ShiftRight' ? 0x20 : 0x02);
      if (e.altKey) mask |= (e.code === 'AltRight' ? 0x40 : 0x04);
      if (e.metaKey) mask |= (e.code === 'MetaRight' ? 0x80 : 0x08);

      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const measured = lastTime ? Math.round(now - lastTime) : 0;
      lastTime = now;
      // 界面语义：delay = "这个键按下后等多久" → 测到的间隔属于**上一行**
      const gapForPrev = isV10 ? Math.min(Math.max(measured, 10), 3000) : 50;

      const list = [...(currentConfig.multiKeys || [])];
      if (list.length >= 18) { setBtRecording(false); return; }
      if (list.length > 0) {
        const prev = { ...list[list.length - 1] };
        prev.delay = gapForPrev;
        list[list.length - 1] = prev;
      }
      // 新行自己的间隔先给默认 50，等下一个键按下时再被覆盖
      list.push({ mask, keyCode, delay: 50 });
      updateConfig({ mode: MODE.MULTI, multiKeys: list });
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [btRecording, currentConfig, isV10]);

  const toggleModifier = (bit) => {
    const mask = (currentConfig.modifierMask || 0) ^ bit;
    updateConfig({ mode: MODE.KEY, modifierMask: mask });
  };

  // ---- 多键合一 ----
  // 一个按键里按顺序放多个键（协议：mode 1 + 多个组，最多 18 个组）
  const currentMultiKeys = () => {
    const list = currentConfig.multiKeys;
    if (Array.isArray(list) && list.length) return list;
    // 从普通单键切过来时，把当前键作为第一个
    if (currentConfig.keyCode) return [{ mask: currentConfig.modifierMask || 0, keyCode: currentConfig.keyCode, delay: 50 }];
    return [];
  };
  // 原厂 QT：PHY2_KEY_Value[...][8+j*3]，j 上限 18 —— 一个按键最多占 18 个槽位，
  // 每个键位自己占 1 个槽位，带的修饰键各占 1 个（Ctrl+Shift+C = 3 个槽位）。
  const multiSlotUsed = (list) => (list || []).reduce((n, mk) => {
    let bits = mk.mask || 0;
    let count = 1;                       // 键码本身
    while (bits) { count += bits & 1; bits >>= 1; }
    return n + count;
  }, 0);
  const multiSlotLeft = 18 - multiSlotUsed(currentMultiKeys());
  // 快捷键搜索 → 多键合一追加一组（mask = 修饰位，keyCode = 主键）
  const applyShortcutToMulti = (h) => {
    const list = [...currentMultiKeys()];
    const combos = Array.isArray(h.sequence) && h.sequence.length ? h.sequence : [{ modifier: h.modifier || 0, keyCode: h.keyCode }];
    let added = 0;
    for (const combo of combos) {
      const mask = combo.modifier || 0;
      const need = 1 + [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80].reduce((acc, b) => acc + ((mask & b) ? 1 : 0), 0);
      if (multiSlotUsed(list) + need > 18) break;
      list.push({ mask, keyCode: combo.keyCode, delay: 50 });
      added += 1;
    }
    if (!added) {
      toast.error(t('槽位不够（需要 {n} 个，剩余 {left} 个）', { n: combos.length, left: multiSlotLeft }), { id: 'bt-multi-full' });
      return;
    }
    updateConfig({ mode: MODE.MULTI, multiKeys: list });
    setMultiIndex(list.length - 1);
    if (added < combos.length) {
      toast.error(t('槽位不够，只添加了 {added}/{total} 步', { added, total: combos.length }), { id: 'bt-multi-full' });
    }
  };

  const addMultiKey = () => {
    const list = [...currentMultiKeys()];
    if (multiSlotUsed(list) >= 18) {
      toast.error(t('已经用满 18 个槽位（每个键位 + 每个修饰键各占 1 个）'), { id: 'bt-multi-full' });
      return;
    }
    list.push({ mask: 0, keyCode: 0, delay: 50 });   // 默认间隔 50ms
    updateConfig({ mode: MODE.MULTI, multiKeys: list });
    setMultiIndex(list.length - 1);
  };

  // 一键密码（蓝牙款）：文本 → 多键行，每行间隔 50ms
  const generateBtPassword = () => {
    const text = btPassword;
    if (!text) { toast.error(t('请输入要输出的密码内容')); return; }
    const { rows, unsupported } = textToKeyRows(text, 50);
    if (unsupported.length) {
      toast.error(t('暂不支持的字符: {ch}', { ch: [...new Set(unsupported)].join(' ') }));
      return;
    }
    const list = currentConfig.multiKeys || [];
    const room = Math.max(0, 18 - list.length);
    const take = rows.slice(0, room);
    if (!take.length) { toast.error(t('槽位已满（最多 18 个），请先删除一些按键')); return; }
    // 间隔语义是"按下后等多久"：最后一行没有下一个键 → 延时归零
    const merged = [...list, ...take].map((mk, i, arr) => (i === arr.length - 1 ? { ...mk, delay: 0 } : mk));
    // 若原来已有内容，原最后一个键现在后面接新键了 → 给它补上默认 50ms
    if (list.length > 0 && take.length > 0) {
      const prevIdx = list.length - 1;
      if (!merged[prevIdx].delay) merged[prevIdx] = { ...merged[prevIdx], delay: 50 };
    }
    updateConfig({ mode: MODE.MULTI, multiKeys: merged });
    setBtPassword('');
    if (take.length < rows.length) {
      toast.success(t('已追加 {n} 个按键（槽位不足，其余 {m} 个未添加）', { n: take.length, m: rows.length - take.length }));
    } else {
      toast.success(t('已生成 {n} 个按键，间隔 50ms', { n: take.length }));
    }
  };
  const setMultiKeyField = (idx, patch) => {
    const list = [...currentMultiKeys()];
    const target = Math.min(Math.max(idx, 0), list.length - 1);
    list[target] = { ...list[target], ...patch };
    updateConfig({ mode: MODE.MULTI, multiKeys: list });
  };
  const removeMultiKey = () => {
    const list = [...currentMultiKeys()];
    if (!list.length) return;
    const idx = Math.min(Math.max(multiIndex, 0), list.length - 1);
    list.splice(idx, 1);
    updateConfig({ mode: MODE.MULTI, multiKeys: list });
    setMultiIndex(Math.max(0, idx - 1));
  };

  // 探测真实层数：蓝牙 0xFB 不返回层数，只能试读第 2/3 层。
  // 结果按「型号+键数+旋钮数」缓存，避免每次连接都多等两秒。
  const probeLayerCount = async (handler) => {
    const cacheKey = `bt-layer-probe:${modelId || 'bt'}-${keyCount}k${knobCount}r`;
    try {
      const cached = Number(localStorage.getItem(cacheKey));
      if (cached === 1 || cached === 2 || cached === 3) return cached;
    } catch { /* 忽略 */ }
    let count = 1;
    for (const l of [1, 2]) {
      // probeLayer 只问"这层有没有回应"，不会把空报告当成"有这层"
      let exists = false;
      try {
        exists = typeof handler.probeLayer === 'function'
          ? await handler.probeLayer(l)
          : Array.isArray(await handler.readLayer(l, totalSlots));
      } catch (e) {
        console.log('[BtProto] 探测层' + (l + 1) + '失败：', e.message);
        exists = false;
      }
      if (!exists) break;
      count = l + 1;
    }
    try { localStorage.setItem(cacheKey, String(count)); } catch { /* 忽略 */ }
    console.log('[BtProto] 探测到层数 =', count, '（型号', modelId || 'bt', keyCount + 'k' + knobCount + 'r）');
    return count;
  };

  // ---- 读取配置 ----
  const handleReadConfig = async () => {
    if (readingRef.current) return;
    readingRef.current = true;
    setLoading(true);
    toast.loading(t('正在读取键盘配置...'), { id: 'bt-read' });
    try {
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      // 自动判 1 层时先探测：单键/小键数款也可能有 3 层
      let layerCount = btLayerCount;
      if (!layerKnown && autoLayerCount === 1 && detectedLayers === null) {
        layerCount = await probeLayerCount(handler);
        setDetectedLayers(layerCount);
        if (layerCount > 1) toast.success(t('检测到该型号有 {n} 层配置', { n: layerCount }), { id: 'bt-layers' });
      }
      const allLayers = [];
      for (let l = 0; l < layerCount; l++) {
        const configs = await handler.readLayer(l, totalSlots);
        // 补齐到 totalSlots 长度，并按 mapSlot 把设备槽位映射回界面槽位（旋钮左右对调时有用）
        // 诊断：客户反馈"左右还是反"时，这一行能直接看出对调是否生效
        console.log('[BtKnob] 层' + (l + 1) + ' keyCount=' + keyCount + ' knobCount=' + knobCount +
          ' swap=' + JSON.stringify(knobSwap) +
          ' 设备槽16~21=' + [6, 7, 8, 9, 10, 11].slice(0, knobCount * 3).map((s) => 'keyNo' + (16 + s - keyCount) + ':' + (configs[s] ? configs[s].keyCode : '?')).join(' '));
        const padded = Array.from({ length: totalSlots }, (_, i) => configs[i] || createDefaultConfig());
        const ui = new Array(totalSlots);
        // 不再按对调搬动配置：界面槽位 = 设备槽位（1:1）。
        // 「左右对调」只改显示标签，避免勾选/取消时客户已录入的配置在页面上"搬家"。
        // 按对调把设备槽位映射到界面槽位：界面始终按"物理方向"排列（左→右）。
        // 客户要求：校准/勾选后界面内容要跟着变成正确顺序（例如 3 2 1 → 1 2 3）。
        for (let i = 0; i < totalSlots; i += 1) ui[mapSlot(i)] = padded[i];
        allLayers.push(ui);
      }
      layerConfigsRef.current = allLayers;
      hasReadRef.current = true;
      setKeyConfigs(allLayers[0]);
      setCurrentLayer(0);
      setSelectedKey(0);
      // 读灯光 (V10 支持回读)；无灯款跳过，避免白等和报错
      const ledAll = [];
      if (hasLighting) {
        for (let l = 0; l < layerCount; l++) {
          try {
            const led = await handler.readLedLayer(l);
            if (led.unsupported) setLedUnsupported(true);
            if (led.readable === false) setLedReadable(false);
            ledAll.push(led);
          } catch (e) {
            console.warn('[BtProto] 读灯光失败(层' + (l + 1) + '):', e.message);
            ledAll.push({ mode: 0, colors: null });
          }
        }
      }
      ledCacheRef.current = ledAll;
      setLedCache(ledAll);
      setLedMode(ledAll[0]?.mode || 0);
      if (ledAll[0]?.colors) setLedColors(ledAll[0].colors);
      toast.success(t('配置读取成功！'), { id: 'bt-read' });
    } catch (e) {
      console.error('[BtConfigurator] 读取失败:', e);
      toast.error(t('读取配置失败: {msg}', { msg: e.message }), { id: 'bt-read' });
    } finally {
      readingRef.current = false;
      setLoading(false);
    }
  };

  // ---- 连接后自动读取配置 ----
  // 注意: React StrictMode 会双挂载 — cleanup 时必须重置 autoReadRef, 否则第二次挂载会跳过自动读取
  const autoReadRef = useRef(false);
  useEffect(() => {
    if (device && deviceInfo && !autoReadRef.current && getNewHandler()) {
      autoReadRef.current = true;
      const timer = setTimeout(() => { handleReadConfig(); }, 400);
      return () => { clearTimeout(timer); autoReadRef.current = false; };
    }
    if (!device) autoReadRef.current = false;
  }, [device, deviceInfo]);

  // ---- 保存到键盘 ----
  const handleSaveToDevice = async () => {
    if (!device) { toast.error(t('设备未连接')); return; }
    // 「全部清除」之后没重新设置就点保存：没有任何可写内容，而且蓝牙设备对连续的清空指令
    // 经常不回包 → 客户看到一直卡在"正在保存"甚至"保存失败"。这里直接拦住并提示。
    // 例外：本次改过灯光（ledDirty）时仍然允许保存，因为灯光本身就是要写进设备的。
    {
      const snapshot = [...layerConfigsRef.current];
      snapshot[currentLayer] = keyConfigs;
      if (allLayersEmpty(snapshot) && !ledDirty) {
        toast.error(t('还没有设置任何按键，请先设置好再点「保存到键盘」'), { id: 'bt-save-empty', duration: 7000 });
        return;
      }
    }
    setLoading(true);
    toast.loading(t('正在保存配置到键盘...'), { id: 'bt-save' });
    // 看门狗：设备中途不响应时，界面不会一直停在"正在保存"
    const __saveWatchdog = setTimeout(() => {
      setLoading(false);
      toast.error(t('保存超时：键盘没有响应，请拔插 USB 线后重试'), { id: 'bt-save', duration: 9000 });
    }, 90000);
    try {
      const handler = getNewHandler();
      if (!handler) throw new Error('Protocol handler not available');
      // 同步当前层编辑到缓存
      const cached = [...layerConfigsRef.current];
      cached[currentLayer] = keyConfigs;
      layerConfigsRef.current = cached;

      // 诊断：打印多键合一的延时，客户反馈"设置不生效"时一眼能看出带没带上
      try {
        cached.forEach((layer, li) => {
          (layer || []).forEach((cfg, ki) => {
            if (cfg && cfg.mode === MODE.MULTI) {
              console.log('[BtMulti] 层' + (li + 1) + ' 键' + (ki + 1) + ' 延时=' +
                JSON.stringify((cfg.multiKeys || []).map((mk) => mk.delay ?? 50)));
            }
          });
        });
      } catch { /* 忽略 */ }

      // 多键合一里"添加了但没选键"的空槽位：直接丢掉，全空就当未设置清掉，
      // 否则会写成空组 → 回读校验不一致 → 客户看到"有 1 个按键没写进键盘"。
      let droppedEmptyMulti = 0;
      {
        const fixedMulti = cached.map((layer) => (layer || []).map((cfg) => {
          if (!cfg || cfg.mode !== MODE.MULTI) return cfg;
          const list = Array.isArray(cfg.multiKeys) ? cfg.multiKeys : [];
          const kept = list.filter((mk) => mk && mk.keyCode);
          droppedEmptyMulti += list.length - kept.length;
          if (!kept.length) return createDefaultConfig();
          // 只剩 1 步的多键合一 = 普通按键（协议里都是 mode1 + 1 组），
          // 折算过去，否则写进设备读回来是 mode1，校验会一直判"不一致"
          if (kept.length === 1) {
            const one = kept[0];
            return {
              ...createDefaultConfig(),
              mode: MODE.KEY,
              modifierMask: one.mask || 0,
              keyCode: one.keyCode || 0,
            };
          }
          return { ...cfg, multiKeys: kept };
        }));
        for (let li = 0; li < fixedMulti.length; li += 1) cached[li] = fixedMulti[li];
        layerConfigsRef.current = cached;
        if (droppedEmptyMulti) {
          toast(t('已忽略 {n} 个没选键的多键槽位', { n: droppedEmptyMulti }), { id: 'bt-multi-empty', duration: 5000 });
        }
      }

      // 不支持的手势动作（6+2 款的划屏/点赞）在写之前先清成"未设置"，
      // 否则设备会整层拒写，最后表现为"12 个按键没写进键盘"。
      let unsupportedCount = 0;
      if (!supportsMouseGesture) {
        const fixed = cached.map((layer) => (layer || []).map((cfg) => {
          const isGesture = cfg && cfg.mode === MODE.MOUSE && (cfg.mouse?.behavior || 0) === 0x04;
          if (!isGesture) return cfg;
          unsupportedCount += 1;
          return createDefaultConfig();
        }));
        for (let li = 0; li < fixed.length; li += 1) cached[li] = fixed[li];
        layerConfigsRef.current = cached;
        if (unsupportedCount) {
          toast(t('{n} 个按键用了本机型不支持的鼠标手势，已改为「未设置」', { n: unsupportedCount }), { id: 'bt-save-unsupported', duration: 6000 });
        }
      }
      // 逐层写所有键
      // 15ms 对某些蓝牙固件太急，后面几层会出现"发了但没生效"——客户反馈的
      // "第二层没保存上"很可能就是这个。改成 40ms，并且旧协议每写完一层就确认一次。
      for (let l = 0; l < btLayerCount; l++) {
        if (btLayerCount > 1) {
          toast.loading(t('正在保存配置到键盘… 第 {n}/{total} 层', { n: l + 1, total: btLayerCount }), { id: 'bt-save' });
        }
        const cfgs = cached[l] || [];
        for (let i = 0; i < totalSlots; i++) {
          const cfg = cfgs[i];
          const devSlot = mapSlot(i); // 界面（物理顺序）→ 设备槽位
          if (cfg && cfg.mode === MODE.DELAY && !handler.isV10) {
            // 旧固件：延时必须在"读回来的原记录"上改（QT 就是这么做的），
            // 否则设备只更新延时那两个字节，模式和组数不变 → 延时永远存不住
            await handler.writeDelay(l, i, cfg.delay || 0);
          } else if (cfg && cfg.mode !== MODE.NONE) {
            await handler.writeKey(l, devSlot, cfg);
          } else {
            await handler.clearKey(l, devSlot);
          }
          await new Promise(r => setTimeout(r, 40));
        }
        // 旧协议（版本 < 10）每层单独 Flash 确认；V10 最后统一确认
        if (!handler.isV10) await handler._writeFlash();
      }
      // ---- 先写灯光，再发 Flash 确认 ----
      // 原顺序是"写键 → Flash → 写灯光"：灯光写在 Flash 之后，
      // 设备掉电/拔插后按 Flash 里的旧值恢复 → 客户看到"设了灯光没效果，重启又变回关闭"。
      // QT 原生工具也是先发 0xFE 0xB0 灯光、最后才发 0xFD 0xFE 0xFF。
      const ledAll = [...ledCacheRef.current];
      ledAll[currentLayer] = { mode: ledMode, colors: ledColors };
      ledCacheRef.current = ledAll;
      if (hasLighting) {
        // 客户要求：保存到键盘时**总是**写一次灯光，避免"设了灯光忘了保存"。
        // （旧固件读不回灯光，所以界面上显示的就是要写入的值）
        for (let l = 0; l < btLayerCount; l++) {
          try {
            await handler.writeLedLayer(l, ledAll[l]?.mode ?? 0, ledAll[l]?.colors || ledColors);
            console.log('[BtProto] 写灯光 层' + (l + 1) + ' mode=' + (ledAll[l]?.mode ?? 0));
          } catch (e) {
            console.warn('[BtProto] 写灯光失败(层' + (l + 1) + '):', e.message);
          }
          await new Promise(r => setTimeout(r, 60));
        }
      }
      // 写Flash确认（键 + 灯光一起落盘）
      await handler._writeFlash();
      await new Promise(r => setTimeout(r, 300));
      // 回读灯光，确认真写进去了（不用掉电也能立刻发现没生效）
      if (hasLighting) {
        try {
          const ledBack = await handler.readLedLayer(currentLayer);
          const want = ledAll[currentLayer]?.mode ?? 0;
          // 旧固件不支持回读灯光（readable:false）：回读恒为 0，不能据此报警，
          // 否则每次保存都会弹"灯光模式没有保存成功"，但实际灯是好的（客户已反馈过）。
          if (ledBack.readable === false) {
            console.log('[BtProto] 灯光不可回读，跳过模式比对（写入的模式=' + want + '）');
          } else {
            console.log('[BtProto] 灯光回读 层' + (currentLayer + 1) + ' mode=' + ledBack.mode + ' (期望 ' + want + ')');
            if (ledBack.mode !== want) {
              toast(t('灯光模式没有保存成功（设备里是 {a}，设置的是 {b}）', { a: ledBack.mode, b: want }), { id: 'bt-led', duration: 8000 });
            }
          }
        } catch (e) {
          console.warn('[BtProto] 灯光回读失败:', e.message);
        }
      }

      // ---- 保存后校验：读回来比对，别让"悄悄丢配置"蒙混过关 ----
      // 客户反馈过 4+1 / 6 键款"保存了但配置丢了"，所以写完必须回读确认。
      // 只比对"当前模式真正会写进设备的字段"。
      // 之前把 keyCode/groups 也算进去，导致多媒体键（mode=2）明明写对了，
      // 只因内存里残留的 keyCode 不为 0 就报"校验失败"（误报）。
      const cfgKeyOf = (c) => {
        if (!c) return '0';
        const mode = c.mode || 0;
        // 空配置的几种写法都归一成 '0'：
        //   mode=0（界面未设置） / mode=1 无修饰无键（设备里清空后的记录）
        const noMod = !(c.modifierMask || 0);
        const noKey = !(c.keyCode || 0);
        const noMulti = !(Array.isArray(c.multiKeys) ? c.multiKeys.length : 0);
        if (mode === 0) return '0';
        // 单独一个修饰键（有 modifierMask、无 keyCode）是有效配置，不能判成"未设置"
        if (mode === 1 && noKey && noMod && noMulti) return '0';
        if (mode === 1) return `1|${c.modifierMask || 0}|${c.keyCode || 0}`;
        if (mode === 2) return `2|${c.mediaCode || 0}`;
        if (mode === 3) {
          const m = c.mouse || {};
          return `3|${m.mod || 0}|${m.btn || 0}|${m.wheel || 0}|${m.behavior || 0}`;
        }
        if (mode === 4) {
          const list = (Array.isArray(c.multiKeys) ? c.multiKeys : []).filter((mk) => mk && mk.keyCode);
          // 单步多键合一在设备里就是普通按键，校验时按 mode1 归一，避免误报
          if (list.length === 1) return `1|${list[0].mask || 0}|${list[0].keyCode || 0}`;
          return '4|' + list.map((mk) => `${mk.mask || 0}:${mk.keyCode || 0}`).join(',');
        }
        if (mode === 5) return `5|${c.delay || 0}`;
        return String(mode || 0);
      };
      const sameCfg = (a, b) => {
        const ma = a?.mode || 0;
        const mb = b?.mode || 0;
        // 延时键宽容：部分固件会把它存成 mode1/不保留 delay，只要两边都不是"有键值的普通键"就算写过
        if (ma === MODE.DELAY || mb === MODE.DELAY) {
          const da = a?.delay || 0;
          const db = b?.delay || 0;
          // 延时和灯光一样固件不回读，数值不一致属正常，不再提示
          return true;
        }
        return cfgKeyOf(a) === cfgKeyOf(b);
      };
      const badSlots = [];
      for (let l = 0; l < btLayerCount; l += 1) {
        let back = [];
        try {
          const raw = await handler.readLayer(l, totalSlots);
          back = new Array(totalSlots);
          for (let i = 0; i < totalSlots; i += 1) back[mapSlot(i)] = raw[i] || createDefaultConfig();
        } catch {
          continue; // 读不回来就先不判失败，避免误报
        }
        const want = cached[l] || [];
        for (let i = 0; i < totalSlots; i += 1) {
          const w = want[i] || createDefaultConfig();
          const g = back[i] || createDefaultConfig();
          if (!sameCfg(w, g)) badSlots.push({ layer: l + 1, slot: i, want: w, got: g });
        }
      }

      if (badSlots.length) {
        console.warn('[BtConfigurator] 保存校验不一致，重试写入这些槽位:', JSON.stringify(badSlots));
        // 只重写不一致的槽位，再刷一次 Flash
        for (const { layer, slot } of badSlots) {
          const cfg = (cached[layer - 1] || [])[slot];
          if (cfg && cfg.mode !== MODE.NONE) await handler.writeKey(layer - 1, slot, cfg);
          else await handler.clearKey(layer - 1, slot);
          await new Promise(r => setTimeout(r, 20));
        }
        await handler._writeFlash();

        // 第二次校验
        let stillBad = 0;
        for (let l = 0; l < btLayerCount; l += 1) {
          let back = [];
          try {
            back = await handler.readLayer(l, totalSlots);
          } catch {
            continue;
          }
          const want = cached[l] || [];
          for (let i = 0; i < totalSlots; i += 1) {
            if (!sameCfg(want[i] || createDefaultConfig(), back[i] || createDefaultConfig())) stillBad += 1;
          }
        }
        if (stillBad) {
          console.error('[BtConfigurator] 重试后仍有', stillBad, '个槽位没写进去');
          // 自动导出日志文件：客户不用开控制台，直接把 txt 发过来
          const logFileName = downloadLogs('bt-save');
          toast.error(
            t('有 {n} 个按键没保存上，请再点一次「保存到键盘」。如果一直这样，请点右上角「导出日志」把文件发给我们', { n: stillBad, file: logFileName || 'yywl-bt-save.txt' }),
            { id: 'bt-save', duration: 8000 },
          );
          return;
        }
        setLedDirty(false);
      toast.success(t('配置已保存到键盘'), { id: 'bt-save' });
        return;
      }

      toast.success(t('配置已保存到键盘'), { id: 'bt-save' });
    } catch (e) {
      console.error('[BtConfigurator] 保存失败:', e);
      toast.error(t('保存到键盘失败: {msg}', { msg: e.message }), { id: 'bt-save' });
    } finally {
      clearTimeout(__saveWatchdog);
      setLoading(false);
    }
  };

  // 把当前层配置复制到全部层（出厂常把三层设成一样，方便测试）
  const handleCopyToAllLayers = () => {
    const snapshot = keyConfigs.map((cfg) => JSON.parse(JSON.stringify(cfg)));
    const cached = [...layerConfigsRef.current];
    for (let l = 0; l < btLayerCount; l += 1) {
      cached[l] = snapshot.map((cfg) => JSON.parse(JSON.stringify(cfg)));
    }
    layerConfigsRef.current = cached;
    setCopyAllOpen(false);
    toast.success(t('已把层 {n} 的配置复制到全部 {total} 层，请点「保存到键盘」写入', { n: currentLayer + 1, total: btLayerCount }), { id: 'bt-copy-all' });
  };

  const handleClearKey = () => {
    updateConfig(createDefaultConfig());
    toast.success(t('已清除当前键'));
  };

  const handleClearAll = () => {
    const cleared = Array.from({ length: totalSlots }, createDefaultConfig);
    setKeyConfigs(cleared);
    const cached = [...layerConfigsRef.current];
    cached[currentLayer] = cleared;
    layerConfigsRef.current = cached;
    toast.success(t('已清除当前层全部按键'));
  };

  // ---- 配置列表加载 (保存/加载/导入/导出 面板回调) ----
  const handleLoadConfig = (loaded) => {
    const pad = (arr) => Array.from({ length: totalSlots }, (_, i) => arr?.[i] || createDefaultConfig());
    if (loaded.extra?.layers && Array.isArray(loaded.extra.layers)) {
      // 多层配置: 恢复所有层 (V10 3层)
      const layers = loaded.extra.layers.map(l => pad(l));
      while (layers.length < btLayerCount) layers.push(Array.from({ length: totalSlots }, createDefaultConfig));
      const trimmed = layers.slice(0, btLayerCount);
      layerConfigsRef.current = trimmed;
      setKeyConfigs(trimmed[0]);
      setCurrentLayer(0);
      setSelectedKey(0);
      // 灯光随配置恢复
      const led = loaded.extra.led;
      if (led) {
        const colors = led.colors || Array.from({ length: 16 }, () => ({ r: 255, g: 255, b: 255 }));
        setLedMode(led.mode ?? 0);
        setLedColors(colors);
        const ledAll = [...ledCacheRef.current];
        ledAll[0] = { mode: led.mode ?? 0, colors };
        ledCacheRef.current = ledAll;
        setLedCache(ledAll);
      }
      toast.success(t('配置已加载 ({layers}层)', { layers: trimmed.length }));
    } else if (loaded.keyConfigs && Array.isArray(loaded.keyConfigs)) {
      // 单层配置: 加载到当前层
      const padded = pad(loaded.keyConfigs);
      setKeyConfigs(padded);
      const cached = [...layerConfigsRef.current];
      cached[currentLayer] = padded;
      layerConfigsRef.current = cached;
      if (loaded.rgbMode !== undefined) setLedMode(loaded.rgbMode ?? 0);
      toast.success(t('配置已加载'));
    }
  };

  const handleGoBack = async () => {
    await disconnectDevice();
    navigate('/');
  };

  // ---- 显示文本 ----
  const keyCodeToLabel = (code) => (code ? t(BT_KEYCODE_LABELS[code] || `0x${code.toString(16)}`) : t('无'));

  // 当前灯光颜色是否等于某预设色 (16 个灯珠全部相同且匹配时视为选中)
  const isColorSel = (rgb) => {
    const c0 = ledColors[0];
    if (!c0 || c0.r !== rgb[0] || c0.g !== rgb[1] || c0.b !== rgb[2]) return false;
    return ledColors.every(cl => cl.r === c0.r && cl.g === c0.g && cl.b === c0.b);
  };

  const getConfigDisplay = (cfg) => {
    if (!cfg || cfg.mode === 0) return t('未设置');
    switch (cfg.mode) {
      case MODE.KEY: {
        let label = '';
        if (cfg.modifierMask) {
          label = BT_MOD_TOKENS.filter(m => cfg.modifierMask & m.bit).map(m => t(m.label)).join('+') + '+';
        }
        return t('键盘: ') + label + keyCodeToLabel(cfg.keyCode);
      }
      case MODE.MEDIA: {
        const mk = BT_MEDIA_KEYS.find(m => m.code === cfg.mediaCode);
        return t('多媒体: ') + (mk ? t(mk.label) : `0x${(cfg.mediaCode || 0).toString(16)}`);
      }
      case MODE.MOUSE: {
        const ma = BT_MOUSE_ACTIONS.find(a =>
          a.behavior === (cfg.mouse?.behavior || 0x01) && a.mod === cfg.mouse?.mod && a.btn === cfg.mouse?.btn && a.wheel === cfg.mouse?.wheel);
        return t('鼠标: ') + (ma ? t(ma.label) : t('未知'));
      }
      case MODE.MULTI: {
        const list = Array.isArray(cfg.multiKeys) ? cfg.multiKeys : [];
        if (!list.length) return t('未设置');
        const text = list.slice(0, 3).map((mk) => {
          const mods = BT_MOD_TOKENS.filter((m) => (mk.mask || 0) & m.bit).map((m) => t(m.label)).join('+');
          return (mods ? mods + '+' : '') + (mk.keyCode ? keyCodeToLabel(mk.keyCode) : '?');
        }).join(' → ');
        return t('多键: ') + text + (list.length > 3 ? ' ' + t('…(共 {n})', { n: list.length }) : '');
      }
      case MODE.DELAY:
        return t('延时: ') + (cfg.delay || 0) + 'ms';
      default:
        return t('未设置');
    }
  };

  // 灯光作为右侧的一个"选项卡", 不再堆在左栏最底部(小屏会看不到)
  // 灯光页对所有蓝牙款都显示 —— 与原厂 QT 一致：
  // QT 的 RGB 页面(Set_Keyboard_* 里 index==3) 与固件版本无关，任何机型都能进；
  // 只有"回读"是版本>=10 才支持（widget.cpp:2839）。
  // 之前按 keyCount 排除 [1,6]，把 6+2 款的灯光页也隐藏了（客户反馈看不到灯光设置）。
  const hasLighting = true;
    // 6+2 款协议未实现「划屏 / 抖音点赞」这类鼠标手势（behavior=0x04），
  // 客户选这些动作保存会整层写失败（校验报『没写进键盘』），所以直接不显示。
  const supportsMouseGesture = knobCount !== 2;
  const mouseActions = BT_MOUSE_ACTIONS.filter((a) => supportsMouseGesture || a.behavior !== 0x04);

  const LED_TAB = 'led';
  const EXT_TAB = 'ext';
  const tabs = [
    { label: t('键盘'), mode: MODE.KEY },
    { label: t('多键合一'), mode: MODE.MULTI },
    { label: t('鼠标'), mode: MODE.MOUSE },
    { label: t('多媒体'), mode: MODE.MEDIA },
    { label: t('扩展'), mode: EXT_TAB },
    ...(hasLighting ? [{ label: t('灯光'), mode: LED_TAB }] : []),
  ];

  const isConnected = !!device;

  return (
    <div className="min-h-screen p-4">
      <ConfirmDialog
        open={copyAllOpen}
        title={t('把当前层复制到全部层？')}
        message={t('将把「层 {n}」的配置覆盖到全部 {total} 层，其它层原有配置会被替换。\n\n复制后还需要点「保存到键盘」才会写入键盘。', { n: currentLayer + 1, total: btLayerCount })}
        confirmText={t('确定复制')}
        onCancel={() => setCopyAllOpen(false)}
        onConfirm={handleCopyToAllLayers}
      />
      {/* ---- 顶部状态栏 ---- */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20 rounded-xl shadow-sm mb-4">
        <div className="flex items-center gap-4">
          <button className="text-base text-gray-400 hover:text-indigo-600 transition-colors cursor-pointer" onClick={handleGoBack}>{t('← 返回')}</button>
          <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-base font-bold text-gray-800">{t('蓝牙无线款')}</span>
          <span className="text-sm px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-medium">
            {keyCount} {t('键')}{knobCount > 0 ? ` +${knobCount}${t('旋钮')}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <a href={`${import.meta.env.BASE_URL}tutorial.html?type=bt`} target="_blank" rel="noopener noreferrer"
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
          <button onClick={() => { const n = downloadLogs('bt'); toast.success(t('日志已导出：{file}', { file: n || 'yywl-bt.txt' }), { id: 'log-export' }); }}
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

      {/* ---- 层 ---- 
          固件版本号并不能可靠反映"有没有多层"（实测 2/3/4/5 键报的版本号反而更高），
          所以默认按 1 层处理，需要多层的型号由用户显式开启（按型号记住）。
          注意：同一时间只出现一个控件 ——
            多层时 = 层1/层2/层3 选择器 + 一个不起眼的"改回 1 层"
            单层时 = 一句"当前 1 层" + 一个"支持三层？启用"链接 */}
      <div className="flex items-center gap-3 mb-4 px-2 flex-wrap">
        {btLayerCount > 1 ? (
          <>
            <span className="text-sm font-semibold text-gray-600">{t('层')}:</span>
            {Array.from({ length: btLayerCount }, (_, i) => (
              <button key={i} onClick={() => handleLayerChange(i)}
                className={`px-5 py-2 rounded-lg font-semibold text-sm transition-all cursor-pointer ${
                  currentLayer === i ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:border-indigo-300'
                }`}>
                {t('层')}{i + 1}
              </button>
            ))}
          </>
        ) : null}
        <button
          className="ml-auto text-xs text-gray-300 hover:text-gray-500 cursor-pointer"
          onClick={() => setShowLayerAdvanced((v) => !v)}
        >
          {t('固件信息')}
        </button>
      </div>

      {/* 层数由系统按型号自动判定；这里只是给极少数特殊情况留的人工覆盖入口 */}
      {showLayerAdvanced && (
        <div className="mx-2 mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-600">
          <div>
            {t('固件版本')} v{deviceInfo?.version ?? '?'} · {t('子型号')} {deviceInfo?.subModel ?? '?'} · {t('键数')} {keyCount} · {t('旋钮')} {knobCount}
          </div>
          {/* 只有"自动判定支持多层"的型号才显示层数覆盖；2/3/4/5 键、4+1 一律只有 1 层 */}
          {knobCount > 0 && (
            <div className="mt-2 space-y-1">
              <div className="text-gray-500">
                {defaultKnobSwap(keyCount, knobCount).some(Boolean)
                  ? t('这款默认已开启左右对调（如与实物相反，取消勾选即可）：')
                  : t('某个旋钮左转/右转装反了，勾选对应的那一个：')}
              </div>
              {Array.from({ length: knobCount }, (_, n) => (
                <label key={n} className="flex items-center gap-2 cursor-pointer select-none">
                  <input type="checkbox" checked={!!knobSwap[n]} onChange={(e) => toggleKnobSwap(n, e.target.checked)} className="cursor-pointer" />
                  <span>{t('旋钮')} {n + 1} {t('左右对调')}</span>
                </label>
              ))}
            </div>
          )}
          {autoLayerCount > 1 ? (
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span>{t('层数')}:</span>
            <button onClick={() => setLayerMode(null)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${layerOverride === null ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-gray-200 hover:border-indigo-300'}`}>
              {t('自动')}（{autoLayerCount} {t('层')}）
            </button>
            <button onClick={() => setLayerMode(1)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${layerOverride === 1 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-gray-200 hover:border-indigo-300'}`}>
              1 {t('层')}
            </button>
            <button onClick={() => setLayerMode(3)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${layerOverride === 3 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-gray-200 hover:border-indigo-300'}`}>
              3 {t('层')}
            </button>
          </div>
          ) : (
            <div className="mt-2">{t('这个型号只有 1 层配置')}</div>
          )}
        </div>
      )}

      {loading && (
        // 保存/读取期间挡住整页：只盖视觉不挡操作时，客户会中途点按键、切层、改配置，
        // 保存结果就对不上了（z-50 保证盖住吸顶工具条）
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center cursor-wait"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          <div className="flex items-center gap-3 bg-white px-6 py-3 rounded-full shadow-lg border border-gray-200">
            <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-base font-semibold text-gray-700">{t('处理中，请稍候...')}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4">
        {/* ==== 左栏 ==== */}
        <div className={`${knobCount > 0 ? 'lg:w-[420px] xl:w-[460px]' : 'lg:w-[320px]'} flex-shrink-0 space-y-4 lg:sticky lg:top-[64px] lg:self-start lg:max-h-[calc(100vh-80px)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1 lg:z-10`}>
          {/* 按键列表 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-600">{t('物理按键')}</h3>

              {btLayerCount > 1 && (
                <button onClick={() => setCopyAllOpen(true)} disabled={loading}
                  title={t('把当前层的配置复制到全部 {total} 层（出厂配置常用）', { total: btLayerCount })}
                  className="px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50/60 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100 hover:border-indigo-300 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                  ⚡ {t('应用到全部层')}
                </button>
              )}
            </div>
            {(() => {
              const renderSlot = (i, extraCls = '') => {
                const isSel = selectedKey === i;
                const display = getConfigDisplay(keyConfigs[i]);
                return (
                  <button key={i} {...dragProps(i)} onClick={() => handleSelectKey(i)}
                    title={t('可拖动到另一个按键/旋钮槽位上互换功能')}
                    className={`p-2.5 rounded-xl border-2 transition-all text-left ${extraCls} ${
                      isSel ? 'border-indigo-500 bg-indigo-50 shadow-sm' : 'border-gray-200 bg-white hover:border-indigo-300'
                    } ${dragIndex === i ? 'opacity-40' : ''} ${
                      overIndex === i && dragIndex !== null && dragIndex !== i ? 'ring-2 ring-indigo-400 ring-offset-1' : ''
                    }`}>
                    <div className={`text-sm font-bold px-2 py-0.5 rounded-full inline-block mb-1 ${isSel ? 'bg-indigo-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
                      {slotLabel(i)}
                    </div>
                    <div className="text-xs text-gray-700 font-medium line-clamp-2 min-h-[2rem] break-all" title={display}>{display}</div>
                  </button>
                );
              };
              // 1 个旋钮 + 4/6 键的款式：按键在左（4 键单排 / 6 键两排），旋钮在右（对齐实物照片）
              if (knobCount === 1 && (keyCount === 4 || keyCount === 6)) {
                const base = keyCount; // 旋钮三个槽位接在按键后面
                const keyCols = keyCount === 4 ? 'grid-cols-4' : 'grid-cols-3';
                return (
                  <div className="flex items-stretch gap-2">
                    <div className={`grid ${keyCols} gap-1.5 flex-1 min-w-0`}>
                      {Array.from({ length: keyCount }, (_, i) => renderSlot(i, 'min-w-0 px-1.5'))}
                    </div>
                    <div className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-1.5 flex-shrink-0 w-[132px]">
                      <div className="text-[11px] font-bold text-indigo-500 mb-1 text-center tracking-wide">
                        {t('旋钮')} 1
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[0, 1, 2].map((k) => {
                          const idx = base + k;
                          const isSel = selectedKey === idx;
                          return (
                            <button key={k} {...dragProps(idx)} onClick={() => handleSelectKey(idx)}
                              title={t('可拖动到另一个按键/旋钮槽位上互换功能')}
                              className={`rounded-lg border-2 px-0.5 py-1 transition-all cursor-pointer ${
                                isSel
                                  ? 'border-indigo-500 bg-indigo-500 text-white shadow-sm'
                                  : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
                              } ${dragIndex === idx ? 'opacity-40' : ''} ${
                                overIndex === idx && dragIndex !== null && dragIndex !== idx ? 'ring-2 ring-indigo-400' : ''
                              }`}>
                              <div className="text-[10px] font-bold leading-none mb-0.5">{t(knobPosLabel(0, k))}</div>
                              <div className="text-[9px] leading-tight line-clamp-2 break-all opacity-80 min-h-[1.4rem]">
                                {getConfigDisplay(keyConfigs[idx])}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              }
              if (knobCount > 0) {
                // 对齐实物布局（用户照片）: 两个旋钮在上方, 下面两排按键 K1-K3 / K4-K6
                // 每个旋钮有 左转 / 按下 / 右转 三个可配置槽位
                return (
                  <div className="space-y-3">
                    {/* 旋钮在上 */}
                    <div className={`grid gap-2 ${knobCount > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {Array.from({ length: knobCount }, (_, n) => {
                        const base = keyCount + n * 3;
                        return (
                          <div key={n} className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-2">
                            <div className="text-[11px] font-bold text-indigo-500 mb-1.5 text-center tracking-wide">
                              {t('旋钮')} {n + 1}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[0, 1, 2].map((k) => {
                                const idx = base + k;
                                const isSel = selectedKey === idx;
                                return (
                                  <button key={k} {...dragProps(idx)} onClick={() => handleSelectKey(idx)}
                                    title={t('可拖动到另一个按键/旋钮槽位上互换功能')}
                                    className={`rounded-lg border-2 px-1 py-1.5 transition-all cursor-pointer ${
                                      isSel
                                        ? 'border-indigo-500 bg-indigo-500 text-white shadow-sm'
                                        : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
                                    } ${dragIndex === idx ? 'opacity-40' : ''} ${
                                      overIndex === idx && dragIndex !== null && dragIndex !== idx ? 'ring-2 ring-indigo-400' : ''
                                    }`}>
                                    <div className="text-[11px] font-bold leading-none mb-1">{t(knobPosLabel(n, k))}</div>
                                    <div className="text-[10px] leading-tight line-clamp-2 break-all opacity-80 min-h-[1.6rem]">
                                      {getConfigDisplay(keyConfigs[idx])}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* 按键在下: 3 列, 第 1 排 K1-K3, 第 2 排 K4-K6 */}
                    <div className="grid grid-cols-3 gap-2">
                      {Array.from({ length: keyCount }, (_, i) => renderSlot(i))}
                    </div>
                  </div>
                );
              }
              // 无旋钮款布局对齐实物:
              //   4 键 = 单排 4 个
              //   16 键 = 4×4 方阵（客户指定）
              //   其余 = 每行 3 个
              if (totalSlots === 4) {
                return (
                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: totalSlots }, (_, i) => renderSlot(i))}
                  </div>
                );
              }
              if (totalSlots === 16) {
                // 4×4 方阵：列多了，卡片变窄 → 内边距和字号收一点
                return (
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: totalSlots }, (_, i) => renderSlot(i, 'min-w-0 px-1.5'))}
                  </div>
                );
              }
              return (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: totalSlots }, (_, i) => renderSlot(i))}
                </div>
              );
            })()}

            {/* 旋钮方向开关：不同批次固件把「左转/右转」的存储顺序装反的不一样，
                这里直接给用户一个显眼的开关，按型号记住选择（不必进「固件信息」） */}
            {knobCount > 0 && (
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-[11px] text-gray-500 leading-snug">
                  {t('转左边却执行右转的动作？打开这个开关，界面顺序会跟着对调')}
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  {Array.from({ length: knobCount }, (_, n) => (
                    <div key={n} className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 cursor-pointer select-none" title={t('勾选后界面顺序会按物理方向重排；按型号记住')}>
                        <input
                          type="checkbox"
                          checked={!!knobSwap[n]}
                          onChange={(e) => toggleKnobSwap(n, e.target.checked)}
                          className="w-4 h-4 cursor-pointer accent-indigo-600"
                        />
                        <span className="text-xs font-semibold text-gray-600">
                          {knobCount > 1 ? `${t('旋钮')} ${n + 1} ${t('左右对调')}` : t('旋钮左右对调')}
                        </span>
                      </label>
                      <button
                        className="px-2 py-0.5 text-[11px] font-semibold rounded-md border border-indigo-300 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
                        onClick={() => startKnobCalib(n)}
                        title={t('不知道要不要对调？点这里按提示向左转一格，自动判断')}>
                        {t('校准方向')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {knobCalib && (
              <div className="mt-3 p-3 rounded-xl border border-indigo-200 bg-indigo-50/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-gray-700 leading-relaxed">
                    <div className="font-bold text-indigo-700 mb-1">
                      {t('校准旋钮 {n} 方向', { n: knobCalib.knob + 1 })}
                    </div>
                    {knobCalib.status === 'done' ? knobCalib.msg : (
                      <>
                        <div>
                          {knobCalib.phase === 'right'
                            ? t('很好，现在向右（顺时针）转一格旋钮 {n}', { n: knobCalib.knob + 1 })
                            : t('第 1 步：向左（逆时针）慢慢转一格旋钮 {n}', { n: knobCalib.knob + 1 })}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          {knobCalib.phase === 'right' ? t('第 2 步 / 共 2 步') : t('第 1 步 / 共 2 步：总共要向左、向右各转一格，才能判断方向')}
                        </div>
                        <div className="text-gray-500 mt-1">
                          {t('当前：左转={a} / 右转={b}（两者必须不同才能判断）', {
                            a: describeAction(knobCalib.slots[0]),
                            b: describeAction(knobCalib.slots[2]),
                          })}
                        </div>
                        {knobCalib.msg && <div className="mt-1 text-amber-600">{knobCalib.msg}</div>}
                      </>
                    )}
                  </div>
                  <button
                    className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-300 text-gray-600 bg-white hover:bg-gray-50 transition-colors cursor-pointer flex-shrink-0"
                    onClick={stopKnobCalib}>
                    {knobCalib.status === 'done' ? t('关闭') : t('取消校准')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 操作 */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="grid grid-cols-2 gap-3">
              <button onClick={handleReadConfig}
                className="py-3 text-base font-bold border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer">
                {t('读取键盘配置')}
              </button>
              <button onClick={handleClearKey}
                className="py-3 text-base font-bold border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer">
                {t('清除当前键')}
              </button>
              <button onClick={handleClearAll}
                className="py-3 text-base font-bold border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer">
                {t('全部清除')}
              </button>
              <button onClick={handleSaveToDevice}
                className="py-3 text-lg font-extrabold rounded-lg bg-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 transition-all cursor-pointer shadow-md">
                {t('保存到键盘')}
              </button>
            </div>
          </div>

          {/* 当前款式注意事项：这台固件的"只写不读"特性容易让人误会 */}
          <details className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
            <summary className="cursor-pointer font-bold text-gray-700 select-none">
              {t('当前款式注意事项')}
            </summary>
            <ul className="mt-3 space-y-1.5 list-disc pl-5 leading-relaxed">
              <li>{t('灯光：只能设置写入，读取配置时不会带出当前灯光，显示默认值属正常。')}</li>
              <li>{t('延时：同上，只能设置写入；读取后显示 0 属正常，要改就重新填值再保存。')}</li>
              <li>{t('多键合一：按顺序依次触发，但本机型固件没有"每步之间的间隔"，需要停顿请用「整键延时」或桌面版扩展动作。')}</li>
              <li>{t('新协议（版本 2.0）机型不受上述限制，延时与灯光都可以正常读取。')}</li>
            </ul>
          </details>

          {/* 配置列表 (本地保存/读取/导入/导出) */}
          <ConfigListPanel
            modelId={`BT-${keyCount}+${knobCount}`}
            keyConfigs={keyConfigs}
            rgbMode={ledMode}
            customColor={ledColors[0] || { r: 255, g: 255, b: 255 }}
            delays={Array.from({ length: totalSlots }, () => 0)}
            extra={{ layers: layerConfigsRef.current, led: { mode: ledMode, colors: ledColors } }}
            onLoadConfig={handleLoadConfig}
          />
        </div>

        {/* ==== 右栏: 配置面板 ==== */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            {/* 当前选中键 */}
            <div className="mb-4">
              <span className="text-lg font-bold text-gray-800">{slotLabel(selectedKey)}</span>
              <span className="ml-3 text-base text-gray-600">{getConfigDisplay(currentConfig)}</span>
            </div>

            {/* Tab 切换 */}
            <div className="flex gap-2 mb-5">
              {tabs.map(tab => (
                <button key={tab.mode} onClick={() => { setActiveTab(tab.mode); if (tab.mode !== MODE.DELAY && tab.mode !== LED_TAB) updateConfig({ mode: tab.mode }); }}
                  className={`flex-1 py-2.5 text-base font-semibold text-center rounded-lg transition-colors cursor-pointer ${
                    activeTab === tab.mode ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 键盘 */}
            {activeTab === MODE.KEY && (
              <div>
                <div className="mb-3">
                  <label className="text-base font-bold text-gray-700 block mb-2">{t('修饰键（可多选）')}</label>
                  <div className="flex flex-wrap gap-2">
                    {BT_MOD_TOKENS.map((m) => {
                      const active = (currentConfig.modifierMask || 0) & m.bit;
                      return (
                        <button key={m.token} onClick={() => toggleModifier(m.bit)}
                          className={`px-4 py-2 text-base rounded-lg border transition-colors cursor-pointer ${
                            active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                          }`}>
                          {t(m.label)}
                        </button>
                      );
                    })}
                  </div>
                  {/* Mac 用户经常问"怎么没有 Command 键"，这里明确说明对应关系 */}
                  <div className="mt-2 inline-flex items-start gap-2 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2">
                    <span className="text-base leading-none select-none">🍎</span>
                    <span className="text-xs leading-relaxed text-indigo-800">
                      {t('Mac 用户：键盘上没有 Command 键是正常的 —— Win 就是 Command ⌘，Alt 就是 Option ⌥。')}
                    </span>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="flex items-center gap-4 mb-3">
                    <label className="text-base font-bold text-gray-700">
                      {t('按键:')} <span className="text-indigo-600 font-semibold">{currentConfig.keyCode ? keyCodeToLabel(currentConfig.keyCode) : t('未选择')}</span>
                    </label>
                    <button onClick={() => { setCapturing(true); capturingRef.current = true; }}
                      className={`px-4 py-2 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                        capturing ? 'bg-amber-100 text-amber-700 border-2 border-amber-400 animate-pulse'
                          : 'bg-indigo-50 text-indigo-700 border-2 border-indigo-200 hover:bg-indigo-100'
                      }`}>
                      {capturing ? '⏳ ' + t('请按下按键...') : '🎯 ' + t('捕获按键')}
                    </button>
                  </div>
                  {capturing && (
                    <div className="mb-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-sm">
                      {t('现在请在大键盘上按下你想设置的按键。按 Esc 取消。')}
                    </div>
                  )}
                  <BtVirtualKeyboard selectedCode={currentConfig.keyCode} onSelect={(code) => updateConfig({ mode: MODE.KEY, keyCode: code })} t={t} />
                </div>
              </div>
            )}

            {/* 多键合一：一个按键里按顺序装最多 18 个键（蓝牙协议就是 mode 1 + 多个组） */}
            {activeTab === MODE.MULTI && (
              <div>
                <div className="mb-4 p-4 bg-indigo-50/40 rounded-xl border border-indigo-200">
                  <button type="button" onClick={() => setBtHotkeySearchOpen(true)}
                    className="px-4 py-2 text-sm font-semibold rounded-lg border border-indigo-300 text-indigo-600 bg-white hover:bg-indigo-50 transition-colors cursor-pointer">
                    🔍 {t('快捷键搜索')}
                  </button>
                  <div className="mt-2 text-[11px] text-gray-500 leading-relaxed">
                    {t('蓝牙多键合一是整组触发（修饰键与主键同时按下），没有单独"按住修饰键再松开"的步骤；需要逐键时长请用新协议（版本2.0）的宏。')}
                  </div>
                </div>
                <ShortcutSearch
                  open={btHotkeySearchOpen}
                  onClose={() => setBtHotkeySearchOpen(false)}
                  onApply={(h) => { applyShortcutToMulti(h); setBtHotkeySearchOpen(false); }}
                />
                <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                  <label className="text-base font-bold text-gray-700">
                    {t('多键合一（最多 18 个槽位，按顺序依次触发；每个键位和每个修饰键各占 1 个）')}
                  </label>
                  <span className={`text-xs font-semibold ${multiSlotLeft > 0 ? 'text-gray-400' : 'text-red-500'}`}>
                    {t('已用 {used}/18 槽位', { used: 18 - multiSlotLeft })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {(currentConfig.multiKeys || []).map((mk, idx) => {
                    const mods = BT_MOD_TOKENS
                      .filter((m) => (mk.mask || 0) & m.bit)
                      .map((m) => t(m.label).replace('左', '').replace('右', ''))
                      .join('+');
                    const keyLabel = mk.keyCode ? keyCodeToLabel(mk.keyCode) : t('未选择');
                    return (
                      <div key={idx}
                        className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 transition-colors ${
                        multiIndex === idx ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 bg-white'
                      }`}>
                        <button onClick={() => setMultiIndex(idx)}
                          className={`px-2 py-0.5 text-sm rounded-md transition-colors cursor-pointer ${
                        multiIndex === idx ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-indigo-100'
                      }`}>
                        {idx + 1}. {mods ? mods + '+' : ''}{keyLabel}
                        </button>
                        {isV10 && (<>
                        <input
                          key={idx}
                          type="number" min="0" max="3000" step="10"
                          title={t('间隔')}
                          value={delayDraft['row' + idx] ?? (mk.delay ?? 50)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setDelayDraft((prev) => ({ ...prev, ['row' + idx]: raw }));
                            const v = Math.min(Math.max(Number(raw) || 0, 0), 3000);
                            setMultiKeyField(idx, { delay: v });
                          }}
                          onBlur={(e) => {
                            const v = Math.min(Math.max(Number(e.target.value) || 0, 0), 3000);
                            setMultiKeyField(idx, { delay: v });
                            setDelayDraft((prev) => {
                              const next = { ...prev };
                              delete next['row' + idx];
                              return next;
                            });
                          }}
                          className="w-14 px-1 py-0.5 text-xs border border-gray-200 rounded-md outline-none focus:border-indigo-400"
                        />
                        <span className="text-[10px] text-gray-400">ms</span>
                        </>)}
                        {multiIndex === idx && (
                          <button onClick={removeMultiKey}
                            title={t('删除')}
                            className="px-1.5 py-0.5 text-xs leading-none rounded bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 cursor-pointer">
                        ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {multiSlotLeft > 0 && (
                    <button onClick={addMultiKey}
                      className="px-2.5 py-1 text-sm rounded-lg border-2 border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50 cursor-pointer">
                      + {t('添加按键')}
                    </button>
                  )}
                </div>
                {!isV10 && (
                  <div className="mb-2 text-[11px] text-amber-600">
                    {t('旧协议固件不支持逐键间隔，需要间隔请插入「延时」动作')}
                  </div>
                )}
                <div className="mb-3 text-[11px] text-gray-500 leading-relaxed">
                  {t('间隔 = 这个键按下后等多久再按下一个键')}
                </div>

                  {/* 录制：直接按键盘把按键序列录进多键行 */}
                <div className="mt-2 mb-1 flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setBtRecording((v) => !v)}
                    className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${btRecording ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-rose-600 border-rose-300 hover:bg-rose-50'}`}>
                    {btRecording ? '⏹ ' + t('停止录制') : '🎬 ' + t('录制按键')}
                  </button>
                  <span className="text-[11px] text-gray-500">
                    {btRecording
                      ? t('录制中：直接按键，按一次记一行；Esc 结束' + (isV10 ? '；会记录每步间隔' : '；本机型不支持逐键间隔，统一 50ms'))
                      : t('不用一个个点，按实际顺序敲一遍键盘即可')}
                  </span>
                </div>

                {/* 一键密码：文本直接生成多键行（蓝牙款；每行间隔 50ms） */}
                  <div className="mt-3 p-3 rounded-lg bg-indigo-50/60 border border-indigo-200">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-bold text-indigo-700">🔑 {t('一键密码')}</span>
                      <span className="text-[11px] text-indigo-500">{t('输入文本，自动生成按键序列')}</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={btPassword}
                        onChange={(e) => setBtPassword(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); generateBtPassword(); } }}
                        placeholder={t('输入要输出的密码内容…')}
                        className="flex-1 px-3 py-2 text-sm border border-indigo-200 rounded-lg outline-none focus:border-indigo-400 bg-white"
                      />
                      <button onClick={generateBtPassword}
                        className="px-4 py-2 text-sm font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer whitespace-nowrap">
                        {t('生成按键')}
                      </button>
                    </div>
                    <div className="mt-1.5 text-[11px] text-indigo-500 leading-relaxed">
                      {t('支持大小写字母、数字和常用符号；生成的行会追加到当前多键序列末尾，间隔 50ms。')}
                    </div>
                  </div>

                {/* 整体延时（原「延时」选项卡，已合并到这里） */}
                <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-sm font-bold text-gray-700">{t('整键延时')}</label>
                    <input
                      type="number" min="0" max="60000" step="10"
                      key={'whole'}
                      value={delayDraft.whole ?? (currentConfig.delay || 0)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setDelayDraft((prev) => ({ ...prev, whole: raw }));
                        const v = Math.min(Math.max(Number(raw) || 0, 0), 60000);
                        updateConfig({ mode: MODE.DELAY, delay: v });
                      }}
                      onBlur={(e) => {
                        const v = Math.min(Math.max(Number(e.target.value) || 0, 0), 60000);
                        updateConfig({ mode: MODE.DELAY, delay: v });
                        setDelayDraft((prev) => { const next = { ...prev }; delete next.whole; return next; });
                      }}
                      className="w-24 px-2 py-1.5 text-sm border border-gray-200 rounded-lg outline-none focus:border-indigo-400"
                    />
                    <span className="text-sm text-gray-500">ms</span>
                    <span className="text-xs text-gray-400">
                      {t('把这个键当成"纯延时"（不按任何键，只等待）。原「延时」选项卡')}
                    </span>
                  </div>
                    {!isV10 && (
                      <div className="mt-1 text-xs text-amber-600 leading-relaxed">
                        {t('延时和灯光一样只能写入、不能读取回来：读取配置后这里显示 0 属正常，要改就在此填值再保存。')}
                      </div>
                    )}
                  {currentConfig.mode === MODE.DELAY && (
                    <button
                      onClick={() => updateConfig({ mode: MODE.MULTI, multiKeys: currentConfig.multiKeys?.length ? currentConfig.multiKeys : [{ mask: 0, keyCode: 0, delay: 50 }] })}
                      className="mt-2 px-2.5 py-1 text-xs rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer">
                      {t('改成多键合一')}
                    </button>
                  )}
                </div>

                {(() => {
                  const list = currentConfig.multiKeys || [];
                  const cur = list[multiIndex] || list[0];
                  if (!cur) {
                    return <div className="text-sm text-gray-400">{t('还没有按键，先点上面的「添加按键」')}</div>;
                  }
                  return (
                    <div>
                      <label className="text-sm font-bold text-gray-700 block mb-2">
                        {t('第 {n} 个按键的修饰键（可多选）', { n: multiIndex + 1 })}
                      </label>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {BT_MOD_TOKENS.map((m) => {
                          const active = (cur.mask || 0) & m.bit;
                          return (
                            <button key={m.token}
                              onClick={() => setMultiKeyField(multiIndex, { mask: (cur.mask || 0) ^ m.bit })}
                              className={`px-4 py-2 text-base rounded-lg border transition-colors cursor-pointer ${
                                active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                              }`}>
                              {t(m.label)}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mb-2 text-base font-bold text-gray-700">
                        {t('按键:')} <span className="text-indigo-600 font-semibold">
                          {cur.keyCode ? keyCodeToLabel(cur.keyCode) : t('未选择')}
                        </span>
                      </div>
                      <BtVirtualKeyboard selectedCode={cur.keyCode}
                        onSelect={(code) => setMultiKeyField(multiIndex, { keyCode: code })} t={t} />
                      <button onClick={removeMultiKey}
                        className="mt-4 px-3 py-1.5 text-xs rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 cursor-pointer">
                        {t('删除这个按键')}
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}


            {/* 多媒体 */}
            {activeTab === MODE.MEDIA && (
              <div>
                <label className="text-base font-bold text-gray-700 mb-3 block">{t('选择多媒体功能')}</label>
                <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-7 gap-2">
                  {BT_MEDIA_KEYS.map((mk) => {
                    const isSel = currentConfig.mediaCode === mk.code;
                    return (
                      <button key={mk.label} onClick={() => updateConfig({ mode: MODE.MEDIA, mediaCode: mk.code })}
                        className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-xl border-2 transition-colors cursor-pointer ${
                          isSel ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300'
                        }`}>
                        <MediaIcon name={MEDIA_ICON_BY_LABEL[mk.label]} />
                        <span className="text-xs leading-tight text-center">{t(mk.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 鼠标 */}
            {activeTab === MODE.MOUSE && (
              <div>
                <label className="text-base font-bold text-gray-700 mb-3 block">{t('选择鼠标动作')}</label>
                {!supportsMouseGesture && (
                  <div className="mb-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                    {t('本机型（6+2 旋钮款）协议不支持「划屏 / 抖音点赞」这类手势动作，已隐藏；选了会导致整层保存失败。')}
                  </div>
                )}
                <div className="grid grid-cols-4 gap-3">
                  {mouseActions.map((ma) => {
                    const isSel = currentConfig.mouse &&
                      currentConfig.mouse.behavior === ma.behavior &&
                      currentConfig.mouse.mod === ma.mod &&
                      currentConfig.mouse.btn === ma.btn &&
                      currentConfig.mouse.wheel === ma.wheel;
                    return (
                      <button key={ma.label} onClick={() => updateConfig({ mode: MODE.MOUSE, mouse: { behavior: ma.behavior, mod: ma.mod, btn: ma.btn, wheel: ma.wheel } })}
                        className={`p-3 rounded-xl border-2 text-sm font-medium transition-all cursor-pointer text-center ${
                          isSel ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
                        }`}>
                        {t(ma.label)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 延时 */}
            {activeTab === MODE.DELAY && (
              <div>
                <label className="text-base font-bold text-gray-700 mb-3 block">{t('按键延时时间')}</label>
                <div className="flex items-center gap-3">
                  <input type="number" min={0} max={60000}
                    className="w-40 rounded-lg border border-gray-200 text-base px-3 py-2 outline-none focus:border-indigo-400"
                    value={currentConfig.delay || 0}
                    onChange={(e) => updateConfig({ mode: MODE.DELAY, delay: Math.max(0, Math.min(60000, Number(e.target.value) || 0)) })} />
                  <span className="text-base text-gray-600">ms</span>
                </div>
                <p className="text-sm text-gray-400 mt-3">{t('设置该按键按下后的延时时间 (0~60000ms)。')}</p>
              </div>
            )}

            {/* 扩展动作：把按键设成触发键（Ctrl+Alt+Shift+F1..F12） */}
            {activeTab === EXT_TAB && (
              <div>
                {/* 醒目提示：扩展动作依赖桌面版；网页版直接引导下载 */}
                <div className="mb-3 rounded-xl border-2 border-indigo-200 bg-indigo-50/80 p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="text-xl leading-none select-none">⚡</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-indigo-800 mb-0.5">
                        {isDesktopApp() ? t('这些键由桌面版后台执行扩展动作') : t('扩展动作需要桌面版（网页版无法执行）')}
                      </div>
                      <div className="text-xs text-indigo-900/80 leading-relaxed">
                        {t('键盘本身只能发标准按键；打开文件夹、开网址、粘贴文字/图片、鼠标点击，都要由桌面版在后台执行。这里只负责把按键绑定到某个动作。')}
                      </div>
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        {isDesktopApp() && (
                          <button
                            onClick={async () => {
                              const ok = await openActionsWindow();
                              if (!ok) window.open(guideUrl(lang), '_blank');
                            }}
                            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors cursor-pointer">
                            ⚙ {t('打开扩展工具')}
                          </button>
                        )}
                        {!isDesktopApp() && (
                          <a href={`${import.meta.env.BASE_URL}download.html`}
                            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors">
                            ⬇ {t('下载桌面版')}
                          </a>
                        )}
                        <a href={guideUrl(lang)} target="_blank" rel="noreferrer"
                          className="text-xs font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900">
                          📖 {t('图文使用说明')}
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 12 }, (_, i) => {
                    const code = 0x68 + i; // F13..F24
                    const isSel = currentConfig.mode === MODE.KEY && currentConfig.keyCode === code && !(currentConfig.modifierMask || 0);
                    return (
                      <button key={i}
                        onClick={() => updateConfig({ mode: MODE.KEY, modifierMask: 0, keyCode: code })}
                        className={`py-3 rounded-xl border-2 transition-all cursor-pointer ${
                          isSel ? 'border-indigo-500 bg-indigo-50 shadow-sm' : 'border-gray-200 bg-white hover:border-indigo-300'
                        }`}>
                        <div className={`text-sm font-bold ${isSel ? 'text-indigo-700' : 'text-gray-700'}`}>{t('动作')} {i + 1}</div>
                        <div className="text-[10px] text-gray-400 mt-0.5">F{i + 13}</div>
                        <div className="text-[10px] mt-1 truncate px-1">
                          {actionNames[i + 13]
                            ? <span className="text-emerald-600 font-semibold" title={actionNames[i + 13]}>⚡ {actionNames[i + 13]}</span>
                            : <span className="text-gray-300">{t('未配置')}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                  ⚠️ {t('需要桌面版在后台运行才生效；否则按下只会发出 F13~F24（多数软件没有反应）。')}
                </div>
              </div>
            )}
            {/* 灯光（从左侧移到这里，避免在小屏上被挤到最底部看不到） */}
            {activeTab === LED_TAB && (
              <div>
                {!ledReadable && (
                  <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
                    <div className="font-bold mb-1">{t('💡 灯光需要手动设置')}</div>
    <div>{t('这款键盘的灯光不支持「读取回来」，所以打开配置页时灯光选项是默认值，不代表键盘当前状态。')}</div>
    <div className="mt-0.5">{t('选好模式和颜色后点「保存到键盘」，看一眼键盘效果就行；不改灯光不会影响按键配置的保存。')}</div>
                  </div>
                )}
                <div className="flex items-center justify-between mb-3">
                  <label className="text-base font-bold text-gray-700">{t('灯光模式')}</label>
                  {btLayerCount > 1 && (
                    <span className="text-xs text-gray-400">{t('保存时应用到所有层')}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 mb-4">
                  {BT_LED_MODES.map((m, i) => (
                    <button key={i} onClick={() => { setLedMode(i); setLedDirty(true); }}
                      className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        ledMode === i ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}>
                      {t(m)}
                    </button>
                  ))}
                </div>

                <label className="text-base font-bold text-gray-700 block mb-2">{t('灯光颜色')}</label>
                <div className="flex flex-wrap gap-3">
                  {BT_LED_COLORS.map((c, i) => {
                    const isSel = isColorSel(c.rgb);
                    return (
                      <button key={i} onClick={() => { setLedColors(prev => prev.map(() => ({ r: c.rgb[0], g: c.rgb[1], b: c.rgb[2] }))); setLedDirty(true); }}
                        title={t(c.label)}
                        className={`relative w-11 h-11 rounded-xl border-2 cursor-pointer transition-all hover:scale-105 ${
                          isSel ? 'border-indigo-600 ring-2 ring-indigo-300 scale-105' : 'border-gray-200'
                        }`}
                        style={{ backgroundColor: `rgb(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]})` }}>
                        {isSel && (
                          <svg className="absolute inset-0 m-auto" width="18" height="18" viewBox="0 0 24 24" fill="none">
                            <path d="M20 6L9 17l-5-5" stroke="rgba(0,0,0,0.35)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M20 6L9 17l-5-5" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-sm text-gray-400 mt-4">
                  {t('选好模式和颜色后，点「设置灯光」立即生效；点左下角「保存到键盘」会连同按键一起保存。')}
                </p>
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <button
                    onClick={async () => {
                      const handler = getNewHandler();
                      if (!handler) { toast.error(t('键盘未连接')); return; }
                      try {
                        // 用当前选中的模式和颜色。
                        // 注意：模式 0 = 灯光关闭，是合法选择，不能当成"没选"再改回模式 1
                        const m = (ledMode === undefined || ledMode === null) ? 1 : ledMode;
                        if (ledMode === undefined || ledMode === null) setLedMode(m);
                        setLedDirty(true);
                        const colors = (ledColors && ledColors.length) ? ledColors : Array.from({ length: 16 }, () => ({ r: 255, g: 255, b: 255 }));
                        await handler.writeLedLayer(currentLayer, m, colors);
                        toast.success(t('灯光已设置（{mode}），键盘应立即生效；点「保存到键盘」会连同按键一起落盘', { mode: BT_LED_MODES[m] || m }), { id: 'bt-led-test', duration: 6000 });
                      } catch (e) {
                        toast.error(t('设置灯光失败：{msg}', { msg: e.message }));
                      }
                    }}
                    className="px-3 py-2 text-xs font-bold rounded-lg border-2 border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer">
                    💡 {t('设置灯光')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
