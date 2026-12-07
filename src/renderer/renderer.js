let todos = [];
let filter = 'all'; // all | active | done
let pinned = false;
let pendingDue = null;   // 待添加条目的 DDL
let pendingPri = 0;      // 待添加条目的优先级 0-3
let editingId = null;    // 正在编辑文本的条目
let snapshotRevision = -1;
let mutationQueue = Promise.resolve();

// 日历选择器状态
let picker = { open: false, targetId: null, viewYear: 0, viewMonth: 0, selDate: null };

const $ = (id) => document.getElementById(id);
const listWrap = $('listWrap');
const emptyEl = $('empty');
const addInput = $('addInput');
const priBtn = $('priBtn');
const ddlBtn = $('ddlBtn');
const filterBtns = document.querySelectorAll('.filter-btn');

const WEEK_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const PRI_NAMES = ['', '低', '中', '高'];
let pickerReturnFocus = null;
document.addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer'; }, true);
document.addEventListener('keydown', () => { document.documentElement.dataset.input = 'keyboard'; }, true);

// ---------- 时间工具 ----------
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, '0');

function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatTimeHM(ts) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** DDL 展示：今天 14:00 / 明天 09:00 / 已逾期 x / 7月30日 14:00 */
function formatDue(ts) {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  const hm = formatTimeHM(ts);
  if (day === today) return `今天 ${hm}`;
  if (day === today + DAY_MS) return `明天 ${hm}`;
  if (day === today - DAY_MS) return `昨天 ${hm}`;
  const d = new Date(ts);
  const year = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}年`;
  return `${year}${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}

function formatCreated(ts) {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  const hm = formatTimeHM(ts);
  if (day === today) return hm;
  if (day === today - DAY_MS) return `昨天 ${hm}`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}

// ---------- 顶部日期 ----------
function renderHeader() {
  const now = new Date();
  $('dateDay').textContent = `${now.getDate()}日`;
  $('dateMonth').textContent = `${now.getMonth() + 1}月`;
  $('dateWeek').textContent = WEEK_NAMES[now.getDay()];
}

// ---------- 分组 ----------
function groupOf(t) {
  if (t.done) return 'done';
  if (t.due) {
    const now = Date.now();
    if (t.due < now) return 'overdue';
    if (startOfDay(t.due) === startOfDay(now)) return 'today';
    return 'planned';
  }
  return 'someday';
}

const GROUP_ORDER = ['overdue', 'today', 'planned', 'someday', 'done'];
const GROUP_META = {
  overdue: { label: '已逾期', cls: 'danger' },
  today: { label: '今天到期', cls: 'warn' },
  planned: { label: '计划中', cls: '' },
  someday: { label: '待安排', cls: '' },
  done: { label: '已完成', cls: '' }
};

// ---------- 渲染 ----------
const SVG = {
  clock: '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  cal: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  del: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  flag: '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>'
};

function buildItem(t) {
  const item = document.createElement('div');
  item.className = `todo-item${t.done ? ' done' : ''}${t.priority ? ` pri-${t.priority}` : ''}`;
  item.dataset.id = t.id;

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'todo-check';
  check.checked = t.done;
  check.title = t.done ? '标记为进行中' : '标记为已完成';
  check.setAttribute('aria-label', `${t.done ? '取消完成' : '完成'}：${t.text}`);
  check.addEventListener('change', () => toggleTodo(t.id));

  const body = document.createElement('div');
  body.className = 'todo-body';

  if (editingId === t.id) {
    const input = document.createElement('input');
    input.className = 'todo-edit-input';
    input.setAttribute('aria-label', '编辑待办');
    input.value = t.text;
    const commit = async () => {
      if (editingId !== t.id) return;
      const v = input.value.trim();
      editingId = null;
      if (!v || v === t.text) { render(); return; }
      if (!await mutate({ type: 'update', id: t.id, expectedRevision: t.revision, patch: { text: v } })) {
        editingId = t.id;
        render();
        const draft = listWrap.querySelector('.todo-edit-input');
        if (draft) { draft.value = v; draft.focus(); }
      }
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) commit();
      if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) { e.stopPropagation(); editingId = null; render(); }
    });
    input.addEventListener('blur', commit);
    body.appendChild(input);
    setTimeout(() => { input.focus(); input.select(); }, 0);
  } else {
    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = t.text;
    text.title = t.priority ? `双击编辑；${PRI_NAMES[t.priority]}优先级` : '双击编辑';
    text.addEventListener('dblclick', () => { editingId = t.id; render(); });
    body.appendChild(text);
  }

  const meta = document.createElement('div');
  meta.className = 'todo-meta';

  if (t.due) {
    const chip = document.createElement('span');
    const g = groupOf(t);
    chip.className = `ddl-chip${g === 'overdue' ? ' overdue' : ''}${g === 'today' ? ' today' : ''}`;
    chip.innerHTML = SVG.clock;
    const s = document.createElement('span');
    s.textContent = (g === 'overdue' ? '已逾期 · ' : '') + formatDue(t.due);
    chip.appendChild(s);
    meta.appendChild(chip);
  }

  const created = document.createElement('span');
  created.className = 'created-time';
  created.textContent = t.done && t.doneAt
    ? `${formatCreated(t.createdAt)} 创建 · ${formatCreated(t.doneAt)} 完成`
    : `${formatCreated(t.createdAt)} 创建`;
  meta.appendChild(created);
  body.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'item-actions';

  const calBtn = document.createElement('button');
  calBtn.className = 'mini-btn';
  calBtn.title = t.due ? '修改截止时间' : '设置截止时间';
  calBtn.setAttribute('aria-label', `${calBtn.title}：${t.text}`);
  calBtn.innerHTML = SVG.cal;
  calBtn.addEventListener('click', () => openPicker(t.id, t.due));

  const delBtn = document.createElement('button');
  delBtn.className = 'mini-btn del';
  delBtn.title = '删除';
  delBtn.setAttribute('aria-label', `删除：${t.text}`);
  delBtn.innerHTML = SVG.del;
  delBtn.addEventListener('click', () => removeTodo(t.id));

  actions.append(calBtn, delBtn);
  item.append(check, body, actions);
  return item;
}

function sortInGroup(a, b) {
  if (a.due && b.due) return a.due - b.due;
  if (a.due) return -1;
  if (b.due) return 1;
  if ((b.priority || 0) !== (a.priority || 0)) return (b.priority || 0) - (a.priority || 0);
  return b.createdAt - a.createdAt;
}

function render() {
  const visible = todos.filter((t) => {
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const groups = new Map();
  visible.forEach((t) => {
    const g = groupOf(t);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(t);
  });

  listWrap.innerHTML = '';
  GROUP_ORDER.forEach((g) => {
    if (!groups.has(g)) return;
    const metaInfo = GROUP_META[g];
    const label = document.createElement('div');
    label.className = `group-label ${metaInfo.cls}`;
    label.textContent = metaInfo.label;
    listWrap.appendChild(label);
    groups.get(g).sort(sortInGroup).forEach((t) => listWrap.appendChild(buildItem(t)));
  });

  emptyEl.classList.toggle('hidden', visible.length > 0);
  listWrap.classList.toggle('hidden', visible.length === 0);

  const total = todos.length;
  const doneCount = todos.filter((t) => t.done).length;
  $('progressFill').style.transform = `scaleX(${total ? doneCount / total : 0})`;
  $('progressText').textContent = total ? `${doneCount} / ${total} 已完成` : '从一件小事开始';
  $('greeting').textContent = !total ? '接下来，做什么？' : doneCount === total ? '这一刻，都完成了。' : `还有 ${total - doneCount} 件事`;
  $('clearBtn').disabled = doneCount === 0;
  $('emptyTitle').textContent = filter === 'done' ? '完成的事，会留在这里' : total ? '事情做完了，留点时间给自己' : '给下一件事，留个位置';
  $('emptyHint').textContent = filter === 'done' ? '勾选一项待办，就能看到它。' : total ? '新的待办，随时可以再记。' : '在上方记下它，然后继续手边的事。';
}

// ---------- 数据操作 ----------
function receiveSnapshot(snapshot) {
  if (snapshot.revision < snapshotRevision) return;
  snapshotRevision = snapshot.revision;
  todos = snapshot.tasks;
  if (!editingId && !picker.open) render();
}

function mutate(command) {
  command.operationId = command.operationId || (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''));
  const operation = mutationQueue.then(async () => {
    try {
      await window.todoAPI.command(command);
      receiveSnapshot(await window.todoAPI.snapshot());
      $('statusMessage').classList.remove('save-error');
      return true;
    } catch (error) {
      $('statusMessage').textContent = String(error.message).includes('CONFLICT') ? '这件事已在别处更新，你的输入已保留，请核对后再保存。' : '未能保存，请重试。' + error.message;
      $('statusMessage').classList.add('save-error');
      try { receiveSnapshot(await window.todoAPI.snapshot()); } catch {}
      return false;
    }
  });
  mutationQueue = operation.catch(() => false);
  return operation;
}

async function addTodo(text) {
  if (!await mutate({ type: 'create', task: { text, due: pendingDue, priority: pendingPri } })) return false;
  pendingDue = null;
  pendingPri = 0;
  renderPendingMeta();
  render();
  return true;
}

async function toggleTodo(id) {
  const restoreFocus = document.activeElement?.classList.contains('todo-check');
  const t = todos.find((x) => x.id === id);
  if (t) {
    if (await mutate({ type: 'update', id, expectedRevision: t.revision, patch: { done: !t.done } }))
      $('statusMessage').textContent = !t.done ? `已完成：${t.text}` : `已恢复：${t.text}`;
  }
  render();
  if (restoreFocus) listWrap.querySelector(`[data-id="${CSS.escape(id)}"] .todo-check`)?.focus();
}

async function removeTodo(id) {
  const t = todos.find(x => x.id === id);
  if (t) await mutate({ type: 'remove', id, expectedRevision: t.revision });
  render();
}

// ---------- 添加区：优先级 + DDL 预设 ----------
function renderPendingMeta() {
  priBtn.dataset.pri = String(pendingPri);
  priBtn.setAttribute('aria-label', `优先级：${PRI_NAMES[pendingPri] || '无'}`);
  ddlBtn.classList.toggle('has-ddl', pendingDue != null);

  const wrap = $('pendingMeta');
  const dChip = $('pendingDdl');
  const pChip = $('pendingPri');
  dChip.classList.toggle('hidden', pendingDue == null);
  if (pendingDue != null) dChip.textContent = formatDue(pendingDue);
  pChip.classList.toggle('hidden', pendingPri === 0);
  pChip.className = 'meta-chip pri-chip' + (pendingPri === 0 ? ' hidden' : '');
  if (pendingPri > 0) pChip.textContent = `${PRI_NAMES[pendingPri]}优先级`;
  wrap.classList.toggle('hidden', pendingDue == null && pendingPri === 0);
}

priBtn.addEventListener('click', () => {
  pendingPri = (pendingPri + 1) % 4;
  renderPendingMeta();
});

ddlBtn.addEventListener('click', () => openPicker(null, pendingDue));

addInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' && !e.isComposing) {
    const text = addInput.value.trim();
    if (text && await addTodo(text) && addInput.value.trim() === text) addInput.value = '';
  }
});

// ---------- DDL 日历选择器 ----------
function openPicker(targetId, currentDue) {
  pickerReturnFocus = document.activeElement;
  picker.open = true;
  picker.targetId = targetId;
  picker.targetRevision = targetId ? todos.find(t => t.id === targetId)?.revision : null;
  const base = currentDue ? new Date(currentDue) : new Date();
  picker.viewYear = base.getFullYear();
  picker.viewMonth = base.getMonth();
  picker.selDate = currentDue ? startOfDay(currentDue) : null;

  const h = currentDue ? new Date(currentDue).getHours() : 18;
  const m = currentDue ? new Date(currentDue).getMinutes() : 0;
  $('hourSel').value = String(h);
  $('minSel').value = String(m - (m % 5));

  renderCalendar();
  $('picker').classList.remove('hidden');
  ($('calGrid').querySelector('.selected, .today') || $('calPrev')).focus();
}

function closePicker() {
  picker.open = false;
  $('picker').classList.add('hidden');
  (pickerReturnFocus && pickerReturnFocus.isConnected ? pickerReturnFocus : addInput).focus();
}

function renderCalendar() {
  $('calTitle').textContent = `${picker.viewYear}年${picker.viewMonth + 1}月`;
  const grid = $('calGrid');
  grid.innerHTML = '';

  const first = new Date(picker.viewYear, picker.viewMonth, 1);
  // 周一为一周起点
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(picker.viewYear, picker.viewMonth, 1 - lead);
  const today = startOfDay(Date.now());

  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const ts = d.getTime();
    const btn = document.createElement('button');
    btn.className = 'cal-day';
    btn.textContent = d.getDate();
    btn.setAttribute('aria-label', `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`);
    btn.setAttribute('aria-pressed', String(picker.selDate === ts));
    if (d.getMonth() !== picker.viewMonth) btn.classList.add('dim');
    if (ts === today) btn.classList.add('today');
    if (picker.selDate === ts) btn.classList.add('selected');
    btn.addEventListener('click', () => {
      picker.selDate = ts;
      renderCalendar();
      grid.querySelector('.selected').focus();
    });
    grid.appendChild(btn);
  }
}

async function applyPickerResult(due) {
  if (picker.targetId) {
    const t = todos.find((x) => x.id === picker.targetId);
    if (t) {
      if (!await mutate({ type: 'update', id: t.id, expectedRevision: picker.targetRevision, patch: { due, notified: false } })) {
        picker.targetRevision = todos.find(x => x.id === t.id)?.revision;
        return;
      }
    }
  } else {
    pendingDue = due;
    renderPendingMeta();
  }
  closePicker();
  render();
}

$('calPrev').addEventListener('click', () => {
  picker.viewMonth--;
  if (picker.viewMonth < 0) { picker.viewMonth = 11; picker.viewYear--; }
  renderCalendar();
});

$('calNext').addEventListener('click', () => {
  picker.viewMonth++;
  if (picker.viewMonth > 11) { picker.viewMonth = 0; picker.viewYear++; }
  renderCalendar();
});

$('pickerOk').addEventListener('click', () => {
  const dayTs = picker.selDate ?? startOfDay(Date.now());
  const due = dayTs + Number($('hourSel').value) * 3600000 + Number($('minSel').value) * 60000;
  applyPickerResult(due);
});

$('pickerClear').addEventListener('click', () => applyPickerResult(null));
$('pickerCancel').addEventListener('click', closePicker);
$('picker').addEventListener('click', (e) => {
  if (e.target === $('picker')) closePicker();
});

document.querySelectorAll('.quick-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const today = startOfDay(Date.now());
    let due;
    if (chip.dataset.quick === 'tonight') due = today + 20 * 3600000;
    else if (chip.dataset.quick === 'tomorrow') due = today + DAY_MS + 9 * 3600000;
    else {
      const dow = new Date().getDay(); // 0=周日
      const offset = ((8 - dow) % 7) || 7; // 到下周一的天数
      due = today + offset * DAY_MS + 9 * 3600000;
    }
    applyPickerResult(due);
  });
});

// 初始化时间下拉
(function initTimeSelects() {
  const hourSel = $('hourSel');
  for (let h = 0; h < 24; h++) {
    const op = document.createElement('option');
    op.value = String(h);
    op.textContent = pad(h);
    hourSel.appendChild(op);
  }
  const minSel = $('minSel');
  for (let m = 0; m < 60; m += 5) {
    const op = document.createElement('option');
    op.value = String(m);
    op.textContent = pad(m);
    minSel.appendChild(op);
  }
  hourSel.value = '18';
  minSel.value = '0';
})();

// ---------- 到期提醒 ----------
async function checkDueNotifications() {
  if (document.body.dataset.host === 'mcp') return; // Host notification permissions are not part of the portable panel.
  const now = Date.now();
  for (const t of [...todos]) {
    if (!t.done && t.due && t.due <= now && !t.notified) {
      if (!await mutate({ type: 'update', id: t.id, expectedRevision: t.revision, patch: { notified: true } })) continue;
      try {
        new Notification('⏰ 待办到期提醒', { body: t.text, silent: false });
      } catch { /* 通知不可用时静默 */ }
    }
  }
}

// ---------- 其他控件 ----------
$('pinBtn').addEventListener('click', () => {
  pinned = !pinned;
  $('pinBtn').classList.toggle('pinned', pinned);
  $('pinBtn').setAttribute('aria-pressed', String(pinned));
  window.todoAPI.setPin(pinned);
});

$('closeBtn').addEventListener('click', () => window.todoAPI.hidePanel());

$('clearBtn').addEventListener('click', async () => {
  for (const t of todos.filter(t => t.done)) {
    if (!await mutate({ type: 'remove', id: t.id, expectedRevision: t.revision })) break;
  }
  render();
});

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    filterBtns.forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    render();
  });
});

// ---------- 启动 ----------
document.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    if (picker.open) { e.preventDefault(); closePicker(); }
    else if (!editingId) window.todoAPI.hidePanel();
  }
  if (picker.open && e.key === 'Tab') {
    const controls = [...$('picker').querySelectorAll('button, select')];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!controls.includes(document.activeElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

(async () => {
  window.todoAPI.onChange(receiveSnapshot);
  receiveSnapshot(await window.todoAPI.snapshot());
  renderHeader();
  render();
  checkDueNotifications();
  setInterval(() => {
    renderHeader();
    if (!picker.open && editingId == null) render(); // 避免打断输入
    checkDueNotifications();
  }, 30 * 1000);
})().catch(error => { $('statusMessage').textContent = '未能读取待办：' + error.message; $('statusMessage').classList.add('save-error'); });
