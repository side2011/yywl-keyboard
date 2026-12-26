/* 快捷键库管理页逻辑（纯静态，无后端）
   数据来源：/hotkeys-managed.json（管理员发布） → /hotkeys.json（默认） → 空
   导出：hotkeys-managed.json（上传到网站根目录即可生效） */
(function () {
  var CODE_TO_HID = {"KeyA":4,"KeyB":5,"KeyC":6,"KeyD":7,"KeyE":8,"KeyF":9,"KeyG":10,"KeyH":11,"KeyI":12,"KeyJ":13,"KeyK":14,"KeyL":15,"KeyM":16,"KeyN":17,"KeyO":18,"KeyP":19,"KeyQ":20,"KeyR":21,"KeyS":22,"KeyT":23,"KeyU":24,"KeyV":25,"KeyW":26,"KeyX":27,"KeyY":28,"KeyZ":29,"Digit1":30,"Digit2":31,"Digit3":32,"Digit4":33,"Digit5":34,"Digit6":35,"Digit7":36,"Digit8":37,"Digit9":38,"Digit0":39,"Enter":40,"Escape":41,"Backspace":42,"Tab":43,"Space":44,"Minus":45,"Equal":46,"BracketLeft":47,"BracketRight":48,"Backslash":49,"Semicolon":51,"Quote":52,"Backquote":53,"Comma":54,"Period":55,"Slash":56,"CapsLock":57,"F1":58,"F2":59,"F3":60,"F4":61,"F5":62,"F6":63,"F7":64,"F8":65,"F9":66,"F10":67,"F11":68,"F12":69,"PrintScreen":70,"ScrollLock":71,"Pause":72,"Insert":73,"Home":74,"PageUp":75,"Delete":76,"End":77,"PageDown":78,"ArrowRight":79,"ArrowLeft":80,"ArrowDown":81,"ArrowUp":82,"NumLock":83,"NumpadDivide":84,"NumpadMultiply":85,"NumpadSubtract":86,"NumpadAdd":87,"NumpadEnter":88,"Numpad1":89,"Numpad2":90,"Numpad3":91,"Numpad4":92,"Numpad5":93,"Numpad6":94,"Numpad7":95,"Numpad8":96,"Numpad9":97,"Numpad0":98,"NumpadDecimal":99,"ContextMenu":101,"F13":104,"F14":105,"F15":106,"F16":107,"F17":108,"F18":109,"F19":110,"F20":111,"F21":112,"F22":113,"F23":114,"F24":115};
  var LABELS = {"0":"无","4":"A","5":"B","6":"C","7":"D","8":"E","9":"F","10":"G","11":"H","12":"I","13":"J","14":"K","15":"L","16":"M","17":"N","18":"O","19":"P","20":"Q","21":"R","22":"S","23":"T","24":"U","25":"V","26":"W","27":"X","28":"Y","29":"Z","30":"1","31":"2","32":"3","33":"4","34":"5","35":"6","36":"7","37":"8","38":"9","39":"0","40":"Enter","41":"Esc","42":"Backspace","43":"Tab","44":"Space","45":"-","46":"=","47":"[","48":"]","49":"\\","50":"#","51":";","52":"'","53":"`","54":",","55":".","56":"/","57":"CapsLock","58":"F1","59":"F2","60":"F3","61":"F4","62":"F5","63":"F6","64":"F7","65":"F8","66":"F9","67":"F10","68":"F11","69":"F12","70":"PrtSc","71":"ScrLk","72":"Pause","73":"Insert","74":"Home","75":"PgUp","76":"Delete","77":"End","78":"PgDn","79":"→","80":"←","81":"↓","82":"↑","83":"NumLock","84":"Num/","85":"Num*","86":"Num-","87":"Num+","88":"NumEnter","89":"Num1","90":"Num2","91":"Num3","92":"Num4","93":"Num5","94":"Num6","95":"Num7","96":"Num8","97":"Num9","98":"Num0","99":"Num.","101":"Menu","104":"F13","105":"F14","106":"F15","107":"F16","108":"F17","109":"F18","110":"F19","111":"F20","112":"F21","113":"F22","114":"F23","115":"F24","149":"~","150":"!","151":"@","152":"#","153":"$","154":"%","155":"^","156":"&","157":"*","158":"(","159":")","161":"_","162":"+","163":"{","164":"}","165":"|","166":":","167":"\"","168":"<","169":">","170":"?","171":"A","172":"B","173":"C","174":"D","175":"E","176":"F","177":"G","178":"H","179":"I","180":"J","181":"K","182":"L","183":"M","184":"N","185":"O","186":"P","187":"Q","188":"R","189":"S","190":"T","191":"U","192":"V","193":"W","194":"X","195":"Y","196":"Z","224":"左Ctrl","225":"左Shift","226":"左Alt","227":"左Win","228":"右Ctrl","229":"右Shift","230":"右Alt","231":"右Win"};
  var MODS = [
    [0x01, 'Ctrl'], [0x02, 'Shift'], [0x04, 'Alt'], [0x08, 'Win'],
    [0x10, 'RCtrl'], [0x20, 'RShift'], [0x40, 'RAlt'], [0x80, 'RWin']
  ];
  var CAT_EN = {
    '编辑': 'Edit', '文件': 'File', '浏览器': 'Browser',
    '窗口与系统': 'Windows & System', '导航': 'Navigation', '其它': 'Other'
  };
  var DRAFT_KEY = 'yywl-hotkeys-admin-draft';
  var state = { items: [], source: '', q: '', captureIdx: -1 };

  function $(id) { return document.getElementById(id); }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2200);
  }

  function formatKeys(modifier, keyCode) {
    var parts = [];
    MODS.forEach(function (m) { if ((modifier || 0) & m[0]) parts.push(m[1]); });
    parts.push(LABELS[keyCode] || ('0x' + Number(keyCode || 0).toString(16)));
    return parts.join('+');
  }

  // 列表里显示的按键文本（支持多步 sequence / 自定义 keysText）
  function displayKeys(it) {
    if (!it) return '';
    if (it.keysText) return it.keysText;
    if (Array.isArray(it.sequence) && it.sequence.length) {
      return it.sequence.map(function (s) { return formatKeys(s.modifier, s.keyCode); }).join(' → ');
    }
    return formatKeys(it.modifier, it.keyCode);
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function normalize(items) {
    if (!Array.isArray(items)) return [];
    return items.map(function (it, i) {
      it = it && typeof it === 'object' ? it : {};
      var cat = String(it.category || '其它');
      var out = {
        id: String(it.id || ('hk-' + Date.now().toString(36) + '-' + i)),
        name: String(it.name || ''),
        nameEn: String(it.nameEn || ''),
        category: cat,
        categoryEn: String(it.categoryEn || CAT_EN[cat] || ''),
        modifier: Number(it.modifier || 0) & 0xFF,
        keyCode: Number(it.keyCode || 0),
        enabled: it.enabled !== false,
        platform: String(it.platform || 'windows'),
        app: String(it.app || '通用'),
        appEn: String(it.appEn || ''),
        note: String(it.note || ''),
        noteEn: String(it.noteEn || ''),
        keywords: String(it.keywords || '')
      };
      if (Array.isArray(it.sequence) && it.sequence.length) out.sequence = it.sequence;
      if (it.keysText) out.keysText = String(it.keysText);
      if (it.keysTextEn) out.keysTextEn = String(it.keysTextEn);
      return out;
    });
  }

  async function fetchJson(url) {
    var r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  async function loadFromServer() {
    try {
      var d = await fetchJson('hotkeys-managed.json');
      var list = normalize(Array.isArray(d) ? d : d.items);
      if (list.length) { state.items = list; state.source = 'hotkeys-managed.json（管理员发布）'; return; }
    } catch (e) { /* 没有管理员发布文件，继续用默认库 */ }
    try {
      var d2 = await fetchJson('hotkeys.json');
      state.items = normalize(Array.isArray(d2) ? d2 : d2.items);
      state.source = 'hotkeys.json（默认库）';
    } catch (e) {
      state.items = [];
      state.source = '加载失败';
    }
  }

  function draftData() {
    return {
      savedAt: Date.now(),
      items: state.items
    };
  }

  function saveDraft(silent) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftData()));
      if (!silent) toast('已保存到浏览器草稿');
      updateStat();
    } catch (e) { toast('保存草稿失败：' + e.message); }
  }

  async function classifyFile() {
    try {
      var c = localStorage.getItem(DRAFT_KEY);
      if (!c) return;
      var d = JSON.parse(c);
      if (!d || !Array.isArray(d.items) || !d.items.length) return;
      $('draftInfo').textContent = '发现浏览器草稿（' + new Date(d.savedAt).toLocaleString() + '，' + d.items.length + ' 条）';
      $('draftBar').className = 'draftbar on';
    } catch (e) { /* 忽略 */ }
  }

  function exportObject() {
    var items = state.items.map(function (it) {
      var cat = it.category || '其它';
      var o = {
        id: it.id,
        name: it.name,
        nameEn: it.nameEn,
        platform: it.platform || 'windows',
        app: it.app || '',
        appEn: it.appEn || '',
        category: cat,
        categoryEn: it.categoryEn || CAT_EN[cat] || '',
        modifier: Number(it.modifier || 0),
        keyCode: Number(it.keyCode || 0),
        note: it.note || '',
        noteEn: it.noteEn || '',
        enabled: it.enabled !== false
      };
      if (it.keywords) o.keywords = it.keywords;
      if (Array.isArray(it.sequence) && it.sequence.length) o.sequence = it.sequence;
      if (it.keysText) o.keysText = it.keysText;
      if (it.keysTextEn) o.keysTextEn = it.keysTextEn;
      return o;
    });
    return { version: '2', updated: today(), items: items };
  }

  function validate(items) {
    var errs = [];
    items.forEach(function (it, i) {
      var label = '第 ' + (i + 1) + ' 行';
      if (!it.name && !it.nameEn) errs.push(label + '：名称（中文/英文）至少填一个');
      var hasSeq = Array.isArray(it.sequence) && it.sequence.length > 0;
      var kc = Number(it.keyCode);
      if (!hasSeq && (!Number.isFinite(kc) || kc <= 0 || kc > 0x73)) errs.push(label + '：按键组合没有设置');
      if (it.modifier < 0 || it.modifier > 0xFF) errs.push(label + '：修饰键位非法');
    });
    return errs;
  }

  function visibleItems() {
    var q = state.q.trim().toLowerCase();
    if (!q) return state.items.map(function (it) { return it; });
    return state.items.filter(function (it) {
      var h = [it.name, it.nameEn, it.category, it.categoryEn, it.app, it.appEn, it.note, it.noteEn, it.keywords, displayKeys(it)].join(' ').toLowerCase();
      return h.indexOf(q) >= 0;
    });
  }

  function updateStat() {
    var enabled = state.items.filter(function (it) { return it.enabled !== false; }).length;
    $('stat').textContent = '共 ' + state.items.length + ' 条 · 启用 ' + enabled + ' · 来源：' + state.source;
  }

  function render() {
    var tbody = $('tbody');
    tbody.innerHTML = '';
    var PLATS = [['windows', 'Windows'], ['macos', 'macOS'], ['linux', 'Linux'], ['any', '通用']];
    visibleItems().forEach(function (it) {
      var idx = state.items.indexOf(it);
      var tr = document.createElement('tr');
      var opts = PLATS.map(function (p) {
        return '<option value="' + p[0] + '"' + ((it.platform || 'windows') === p[0] ? ' selected' : '') + '>' + p[1] + '</option>';
      }).join('');
      tr.innerHTML =
        '<td><input type="checkbox" ' + (it.enabled !== false ? 'checked' : '') + ' title="启用后才会出现在搜索里"></td>' +
        '<td><input type="text" class="f-name" value="" placeholder="名称"></td>' +
        '<td><input type="text" class="f-nameEn" value="" placeholder="English name"></td>' +
        '<td><select class="f-plat">' + opts + '</select></td>' +
        '<td><input type="text" class="f-app" value="" placeholder="软件"></td>' +
        '<td><input type="text" class="f-cat" value="" list="catList" placeholder="分类"></td>' +
        '<td><div class="keys"><span class="k"></span><button class="small cap" title="按下组合键">🎯 捕获</button></div></td>' +
        '<td><input type="text" class="f-note" value="" placeholder="备注"></td>' +
        '<td><input type="text" class="f-noteEn" value="" placeholder="Note (EN)"></td>' +
        '<td><button class="small danger">删除</button></td>';
      var nameIn = tr.querySelector('.f-name');
      var nameEnIn = tr.querySelector('.f-nameEn');
      var appIn = tr.querySelector('.f-app');
      var catIn = tr.querySelector('.f-cat');
      var noteIn = tr.querySelector('.f-note');
      var noteEnIn = tr.querySelector('.f-noteEn');
      nameIn.value = it.name || '';
      nameEnIn.value = it.nameEn || '';
      appIn.value = it.app || '';
      catIn.value = it.category || '';
      noteIn.value = it.note || '';
      noteEnIn.value = it.noteEn || '';
      tr.querySelector('.k').textContent = displayKeys(it);
      tr.querySelector('.f-plat').addEventListener('change', function (e) { it.platform = e.target.value; saveDraft(true); });
      tr.querySelector('input[type="checkbox"]').addEventListener('change', function (e) {
        it.enabled = !!e.target.checked; saveDraft(true); updateStat();
      });
      nameIn.addEventListener('input', function (e) { it.name = e.target.value; saveDraft(true); });
      nameEnIn.addEventListener('input', function (e) { it.nameEn = e.target.value; saveDraft(true); });
      appIn.addEventListener('input', function (e) { it.app = e.target.value; saveDraft(true); });
      catIn.addEventListener('input', function (e) {
        it.category = e.target.value;
        it.categoryEn = CAT_EN[e.target.value] || it.categoryEn || '';
        saveDraft(true);
      });
      noteIn.addEventListener('input', function (e) { it.note = e.target.value; saveDraft(true); });
      noteEnIn.addEventListener('input', function (e) { it.noteEn = e.target.value; saveDraft(true); });
      tr.querySelector('button.cap').addEventListener('click', function () { openCapture(idx); });
      tr.querySelector('button.danger').addEventListener('click', function () {
        if (!confirm('删除「' + (it.name || it.nameEn || '未命名') + '」？')) return;
        state.items.splice(idx, 1);
        saveDraft(true);
        render();
      });
      tbody.appendChild(tr);
    });
    updateStat();
  }

  // ---- 按键捕获 ----
  var MOD_BITS = [
    [0x01, '左Ctrl'], [0x02, '左Shift'], [0x04, '左Alt'], [0x08, '左Win'],
    [0x10, '右Ctrl'], [0x20, '右Shift'], [0x40, '右Alt'], [0x80, '右Win']
  ];

  function buildManualControls() {
    var wrap = $('captureMods');
    if (wrap && !wrap.childNodes.length) {
      MOD_BITS.forEach(function (m) {
        var lab = document.createElement('label');
        lab.style.display = 'inline-flex';
        lab.style.alignItems = 'center';
        lab.style.gap = '4px';
        lab.style.cursor = 'pointer';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.setAttribute('data-bit', String(m[0]));
        cb.addEventListener('change', syncCapturePreview);
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(m[1]));
        wrap.appendChild(lab);
      });
    }
    var sel = $('captureKeySel');
    if (sel && !sel.options.length) {
      var codes = Object.keys(LABELS).map(Number).filter(function (k) { return k > 0 && k < 0xE0; }).sort(function (a, b) { return a - b; });
      codes.forEach(function (k) {
        var o = document.createElement('option');
        o.value = String(k);
        o.textContent = LABELS[k] + '  (0x' + k.toString(16).toUpperCase() + ')';
        sel.appendChild(o);
      });
      sel.addEventListener('change', syncCapturePreview);
    }
  }

  function readManualControls() {
    var mod = 0;
    Array.prototype.forEach.call(document.querySelectorAll('#captureMods input[type="checkbox"]'), function (cb) {
      if (cb.checked) mod |= Number(cb.getAttribute('data-bit')) & 0xFF;
    });
    var sel = $('captureKeySel');
    var kc = sel ? Number(sel.value) || 0 : 0;
    return { modifier: mod, keyCode: kc };
  }

  function writeManualControls(modifier, keyCode) {
    Array.prototype.forEach.call(document.querySelectorAll('#captureMods input[type="checkbox"]'), function (cb) {
      cb.checked = !!(Number(cb.getAttribute('data-bit')) & (modifier || 0));
    });
    var sel = $('captureKeySel');
    if (sel && keyCode && LABELS[keyCode]) sel.value = String(keyCode);
    syncCapturePreview();
  }

  function syncCapturePreview() {
    var v = readManualControls();
    if (!v.keyCode) return;
    $('capturePreview').textContent = formatKeys(v.modifier, v.keyCode);
  }

  function applyManualCapture() {
    if (state.captureIdx < 0) return;
    var v = readManualControls();
    if (!v.keyCode) { toast('请选择主键'); return; }
    var it = state.items[state.captureIdx];
    if (it) {
      it.modifier = v.modifier;
      it.keyCode = v.keyCode;
      delete it.sequence; delete it.keysText; delete it.keysTextEn;
      saveDraft(true);
      render();
      toast('已设置：' + formatKeys(v.modifier, v.keyCode));
    }
    closeCapture();
  }

  function openCapture(idx) {
    state.captureIdx = idx;
    buildManualControls();
    var it = state.items[idx];
    writeManualControls(it ? (it.modifier || 0) : 0, it ? (it.keyCode || 0) : 0);
    $('capturePreview').textContent = '等待按键…';
    $('captureMask').className = 'capture-mask on';
  }
  function closeCapture() {
    state.captureIdx = -1;
    $('captureMask').className = 'capture-mask';
  }
  window.addEventListener('keydown', function (e) {
    if (state.captureIdx < 0) return;
    if (e.key === 'Escape') { e.preventDefault(); closeCapture(); return; }
    // 手动选择区（复选框/下拉）里的按键不要被捕获逻辑吃掉
    if (e.target && e.target.closest && e.target.closest('#captureMods, #captureKeySel, #btnApplyCapture, #btnCancelCapture')) return;
    var mod = 0;
    if (e.ctrlKey) mod |= (e.code === 'ControlRight' ? 0x10 : 0x01);
    if (e.shiftKey) mod |= (e.code === 'ShiftRight' ? 0x20 : 0x02);
    if (e.altKey) mod |= (e.code === 'AltRight' ? 0x40 : 0x04);
    if (e.metaKey) mod |= (e.code === 'MetaRight' ? 0x80 : 0x08);
    // 只按了修饰键 → 继续等主键
    if (/^(Control|Shift|Alt|Meta)(Left|Right)$/.test(e.code)) {
      $('capturePreview').textContent = formatKeys(mod, 0).replace(/\+?0x0$/, '') + ' + …';
      return;
    }
    var hid = CODE_TO_HID[e.code];
    if (hid === undefined) {
      $('capturePreview').textContent = '不支持这个键（' + e.code + '），请换一个';
      return;
    }
    e.preventDefault();
    writeManualControls(mod, hid);
    var it = state.items[state.captureIdx];
    if (it) {
      it.modifier = mod;
      it.keyCode = hid;
      delete it.sequence; delete it.keysText; delete it.keysTextEn;
      saveDraft(true);
      render();
      toast('已设置：' + formatKeys(mod, hid));
    }
    closeCapture();
  }, true);

  // ---- 顶部操作 ----
  $('q').addEventListener('input', function (e) { state.q = e.target.value; render(); });
  $('btnAdd').addEventListener('click', function () {
    state.items.unshift({
      id: 'hk-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1000),
      name: '新快捷键', nameEn: 'New shortcut', category: '编辑', categoryEn: 'Edit',
      modifier: 0x01, keyCode: 0x04, enabled: true
    });
    saveDraft(true);
    render();
    toast('已新增，请修改名称并点「捕获」设置按键');
  });
  $('btnReload').addEventListener('click', async function () {
    await loadFromServer();
    render();
    toast('已重新加载：' + state.source);
  });
  $('btnImport').addEventListener('click', function () { $('fileInput').click(); });
  $('fileInput').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        var list = normalize(Array.isArray(d) ? d : d.items);
        if (!list.length) throw new Error('没有可用的条目');
        state.items = list;
        saveDraft(true);
        render();
        toast('已导入 ' + list.length + ' 条');
      } catch (err) { toast('导入失败：' + err.message); }
      e.target.value = '';
    };
    reader.readAsText(f);
  });
  function doExport() {
    var errs = validate(state.items);
    if (errs.length) { alert('请先修正：\n- ' + errs.slice(0, 8).join('\n- ')); return null; }
    return JSON.stringify(exportObject(), null, 2) + '\n';
  }
  $('btnExport').addEventListener('click', function () {
    var text = doExport();
    if (!text) return;
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'hotkeys-managed.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('已导出 hotkeys-managed.json，上传到网站根目录即可生效');
  });
  $('btnCopy').addEventListener('click', async function () {
    var text = doExport();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast('JSON 已复制');
    } catch (e) { toast('复制失败，请用「导出」'); }
  });
  $('btnSaveDraft').addEventListener('click', function () { saveDraft(false); });
  $('btnResumeDraft').addEventListener('click', function () {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      state.items = normalize(d.items);
      state.source = '浏览器草稿';
      $('draftBar').className = 'draftbar';
      render();
      toast('已恢复草稿');
    } catch (e) { toast('草稿读取失败'); }
  });
  $('btnDropDraft').addEventListener('click', function () {
    if (!confirm('丢弃浏览器草稿？')) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* 忽略 */ }
    $('draftBar').className = 'draftbar';
    toast('已丢弃草稿');
  });
  $('btnCancelCapture').addEventListener('click', closeCapture);
  $('btnApplyCapture').addEventListener('click', applyManualCapture);

  (async function init() {
    var dl = document.createElement('datalist');
    dl.id = 'catList';
    Object.keys(CAT_EN).forEach(function (c) {
      var o = document.createElement('option');
      o.value = c;
      dl.appendChild(o);
    });
    document.body.appendChild(dl);
    await loadFromServer();
    classifyFile();
    render();
  })();
})();
