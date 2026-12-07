const { app, BrowserWindow, Tray, Menu, ipcMain, globalShortcut, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { connect } = require('../service/runtime.cjs');
const { profileDirectory } = require('../core/profile.cjs');
let taskClient = null;
let reconnectTimer = null;
let broadcastRevision = -1;

// Optional isolated profile for local testing or a separate workspace.
if (process.env.DESKTODO_USER_DATA) {
  const userData = process.env.DESKTODO_USER_DATA;
  if (!path.isAbsolute(userData)) throw new Error('DESKTODO_USER_DATA must be an absolute path');
  fs.mkdirSync(userData, { recursive: true });
  app.setPath('userData', userData);
  app.setPath('sessionData', userData);
}

const isMac = process.platform === 'darwin';

let panelWin = null;   // 主面板（点击悬浮球弹出）
let widgetWin = null;  // 桌面悬浮球
let tray = null;
let panelPinned = false;

const WIDGET_SIZE = 76;
const PANEL_W = 380;
const PANEL_H = 600;

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

// ---------- 持久化 ----------
function loadJSON(file, fallback) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(file, data) {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('[DeskTodo] 写盘失败:', err);
  }
}

// ---------- 悬浮球摘要广播 ----------
function summarize(todos) {
  const now = Date.now();
  const active = todos.filter((t) => !t.done);
  return {
    total: todos.length,
    done: todos.length - active.length,
    remaining: active.length,
    overdue: active.filter((t) => t.due && t.due < now).length
  };
}

async function broadcastSummary(snapshot) {
  snapshot = snapshot || await taskClient.request({ type: 'snapshot' });
  broadcastRevision = snapshot.revision;
  if (widgetWin && !widgetWin.isDestroyed()) {
    widgetWin.webContents.send('summary:update', summarize(snapshot.tasks));
  }
  if (panelWin && !panelWin.isDestroyed()) {
    panelWin.webContents.send('todos:changed', snapshot);
  }
}

// ---------- 悬浮球窗口 ----------
function createWidget() {
  const saved = loadJSON(settingsFile(), {});
  const { workArea } = screen.getPrimaryDisplay();
  const x = Number.isFinite(saved.widgetX) ? saved.widgetX : workArea.x + workArea.width - WIDGET_SIZE - 24;
  const y = Number.isFinite(saved.widgetY) ? saved.widgetY : workArea.y + Math.round(workArea.height * 0.28);

  widgetWin = new BrowserWindow({
    width: WIDGET_SIZE,
    height: WIDGET_SIZE,
    x, y,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  widgetWin.setAlwaysOnTop(true, 'floating');
  widgetWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  widgetWin.loadFile(path.join(__dirname, '..', 'renderer', 'widget.html'));
  widgetWin.webContents.once('did-finish-load', () => broadcastSummary());
}

// ---------- 悬浮球 JS 拖拽（app-region 会吞掉点击，改用光标轮询） ----------
let dragTimer = null;
let dragOffset = null;

ipcMain.on('widget:dragStart', () => {
  if (!widgetWin) return;
  const cursor = screen.getCursorScreenPoint();
  const [wx, wy] = widgetWin.getPosition();
  dragOffset = { dx: cursor.x - wx, dy: cursor.y - wy };
  dragTimer = setInterval(() => {
    const p = screen.getCursorScreenPoint();
    widgetWin.setPosition(p.x - dragOffset.dx, p.y - dragOffset.dy);
  }, 16);
});

ipcMain.on('widget:dragEnd', () => {
  clearInterval(dragTimer);
  dragTimer = null;
  if (widgetWin) {
    const [wx, wy] = widgetWin.getPosition();
    const settings = loadJSON(settingsFile(), {});
    saveJSON(settingsFile(), { ...settings, widgetX: wx, widgetY: wy });
  }
});

// ---------- 主面板窗口 ----------
function createPanel() {
  panelWin = new BrowserWindow({
    width: PANEL_W,
    height: PANEL_H,
    frame: false,
    transparent: true,
    resizable: false,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: true,
    ...(isMac ? { vibrancy: 'under-window', visualEffectState: 'active' } : {}),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  panelWin.setAlwaysOnTop(true, 'floating');
  panelWin.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // 失焦自动收起（未固定时）——浮窗弹层体验
  panelWin.on('blur', () => {
    if (!panelPinned && panelWin.isVisible()) {
      lastPanelHideAt = Date.now();
      panelWin.hide();
    }
  });

  panelWin.on('close', (e) => {
    if (!app.isQuittingForReal) {
      e.preventDefault();
      panelWin.hide();
    }
  });
}

/** 面板贴着悬浮球弹出，自动选择左右方向并夹在屏幕内 */
function positionPanelNearWidget() {
  if (!widgetWin || !panelWin) return;
  const wb = widgetWin.getBounds();
  const display = screen.getDisplayNearestPoint({ x: wb.x, y: wb.y });
  const wa = display.workArea;

  let x = wb.x - PANEL_W - 12; // 默认弹在球左侧
  if (x < wa.x + 8) x = wb.x + wb.width + 12; // 空间不够弹右侧
  let y = wb.y + wb.height / 2 - PANEL_H / 2;
  y = Math.max(wa.y + 8, Math.min(y, wa.y + wa.height - PANEL_H - 8));
  panelWin.setPosition(Math.round(x), Math.round(y));
}

let lastPanelHideAt = 0;

function togglePanel() {
  if (!panelWin) return;
  if (panelWin.isVisible()) {
    lastPanelHideAt = Date.now();
    panelWin.hide();
  } else {
    // 刚因 blur 收起又立刻收到点击 → 视为“关闭”意图，不再弹回
    if (Date.now() - lastPanelHideAt < 300) return;
    positionPanelNearWidget();
    panelWin.show();
    panelWin.focus();
  }
}

// ---------- Tray ----------
function createTray() {
  const trayIconPath = path.join(__dirname, '..', '..', 'assets', 'tray.png');
  let icon = nativeImage.createFromPath(trayIconPath);
  if (icon.isEmpty()) icon = nativeImage.createEmpty();
  if (isMac) icon = icon.resize({ width: 18, height: 18 });
  tray = new Tray(icon);
  if (isMac && icon.isEmpty()) tray.setTitle('✓');
  tray.setToolTip('DeskTodo 桌面待办');
  tray.on('click', togglePanel);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '打开待办面板', click: togglePanel },
    {
      label: '显示 / 隐藏悬浮球',
      click: () => {
        if (!widgetWin) return;
        widgetWin.isVisible() ? widgetWin.hide() : widgetWin.show();
      }
    },
    { type: 'separator' },
    {
      label: '退出 DeskTodo',
      click: () => {
        app.isQuittingForReal = true;
        app.quit();
      }
    }
  ]));
}

// ---------- IPC ----------
ipcMain.handle('todos:snapshot', () => taskClient.request({ type: 'snapshot' }));
ipcMain.handle('todos:command', (_e, command) => taskClient.request(command));
ipcMain.handle('window:setPin', (_e, pinned) => {
  panelPinned = Boolean(pinned);
});
ipcMain.on('panel:toggle', togglePanel);
ipcMain.on('panel:hide', () => panelWin && panelWin.hide());

app.whenReady().then(async () => {
  taskClient = await connect(profileDirectory(process.env.DESKTODO_USER_DATA || app.getPath('userData')));
  taskClient.subscribe(broadcastSummary);
  createPanel();
  createWidget();
  createTray();
  let checking = false;
  reconnectTimer = setInterval(async () => {
    if (checking || !taskClient) return;
    checking = true;
    try {
      const snapshot = await taskClient.request({ type: 'snapshot' });
      if (snapshot.revision !== broadcastRevision) await broadcastSummary(snapshot);
    } catch (error) { console.error('[DeskTodo] reconnect:', error.message); }
    finally { checking = false; }
  }, 2000);
  globalShortcut.register('CommandOrControl+Shift+T', togglePanel);

  app.on('activate', () => {
    if (widgetWin && !widgetWin.isVisible()) widgetWin.show();
  });
}).catch(err => { console.error('[DeskTodo]', err.message); app.exit(1); });

app.on('window-all-closed', (e) => {
  // 悬浮球常驻，不随窗口关闭退出
});

app.on('before-quit', (event) => {
  app.isQuittingForReal = true;
  clearInterval(reconnectTimer);
  if (taskClient) {
    event.preventDefault();
    const client = taskClient;
    taskClient = null;
    client.close().finally(() => app.quit());
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
