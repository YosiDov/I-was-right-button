// I Was Right Button — desktop shell.
// A transparent, frameless, always-on-top window that holds the cartoon button.
// Transparent parts of the window let clicks fall through to the desktop.
const { app, BrowserWindow, ipcMain, screen, Menu, Tray, dialog, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// Size of the page in CSS pixels. The window is this times `zoom`.
const W = 520;
const H = 760;
const SIZES = { small: 0.75, medium: 1, large: 1.25 };
let zoom = 1;
const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
// Windows and macOS can forward mouse moves to a click-through window. On
// Linux the page instead uses the cursor feed below to know when the mouse is
// over the button.
const FORWARD_MOUSE = IS_WIN || IS_MAC;

const ICON = path.join(__dirname, 'assets', IS_WIN ? 'icon.ico' : 'icon.png');
const TRAY_ICON = path.join(__dirname, 'assets', IS_WIN ? 'icon.ico' : IS_MAC ? 'trayMac.png' : 'tray.png');

let win = null;
let tray = null;

/* ------------------------------------------------------------ settings */
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = {};
function loadSettings() {
  try { settings = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { settings = {}; }
  if (settings.alwaysOnTop === undefined) settings.alwaysOnTop = true;
}
function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) { console.error('could not save settings', e); }
}

/* ---------------------------------------------------------------- clip */
const clipsDir = () => path.join(app.getPath('userData'), 'clips');
const VIDEO_EXT = ['mp4', 'm4v', 'webm', 'mov', 'mkv', 'ogv', 'avi'];

// The built-in "I was right" video ships next to the app (outside app.asar,
// so the video player can stream it like any normal file).
const CLIP_DIR = app.isPackaged ? process.resourcesPath : path.join(__dirname, 'media');
const BUILTIN_CLIP = ['clip.mp4', 'clip.webm', 'clip.m4v', 'clip.mov']
  .map((f) => path.join(CLIP_DIR, f))
  .find((f) => fs.existsSync(f)) || path.join(CLIP_DIR, 'clip.mp4');

const hasCustomClip = () => !!(settings.clip && fs.existsSync(settings.clip.file));

function clipInfo() {
  if (hasCustomClip()) {
    const url = pathToFileURL(settings.clip.file).href + '?v=' + (settings.clip.added || 0);
    return { url, name: settings.clip.name, custom: true };
  }
  if (fs.existsSync(BUILTIN_CLIP)) return { url: pathToFileURL(BUILTIN_CLIP).href, name: 'I was right', custom: false };
  return null;
}

function useBuiltinClip() {
  if (settings.clip) { try { fs.unlinkSync(settings.clip.file); } catch {} }
  delete settings.clip;
  saveSettings();
  return clipInfo();
}

function storeClip(srcPath) {
  if (!srcPath || !fs.existsSync(srcPath)) return null;
  const ext = path.extname(srcPath).toLowerCase();
  if (!VIDEO_EXT.includes(ext.slice(1))) return null;
  const dir = clipsDir();
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'clip-' + Date.now() + ext);
  fs.copyFileSync(srcPath, dest);
  // tidy up older copies
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (full !== dest) { try { fs.unlinkSync(full); } catch {} }
  }
  settings.clip = { file: dest, name: path.basename(srcPath), added: Date.now() };
  saveSettings();
  return clipInfo();
}

async function chooseClip() {
  const res = await dialog.showOpenDialog(win, {
    title: 'Pick your "I was right" video',
    buttonLabel: 'Use this video',
    properties: ['openFile'],
    filters: [
      { name: 'Videos', extensions: VIDEO_EXT },
      { name: 'All files', extensions: ['*'] },
    ],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return storeClip(res.filePaths[0]);
}

/* -------------------------------------------------------------- window */
// Chosen size, shrunk if needed so the whole window fits on the screen.
function computeZoom() {
  const a = screen.getPrimaryDisplay().workArea;
  const want = SIZES[settings.size] || 1;
  return Math.max(0.45, Math.min(want, (a.height - 8) / H, (a.width - 8) / W));
}
const dims = () => ({ width: Math.round(W * zoom), height: Math.round(H * zoom) });

function visibleOnSomeDisplay(x, y) {
  // the button sits in the lower middle of the window
  const d = dims();
  const p = { x: x + d.width / 2, y: y + d.height - 100 * zoom };
  return screen.getAllDisplays().some(({ workArea: a }) =>
    p.x >= a.x && p.x <= a.x + a.width && p.y >= a.y && p.y <= a.y + a.height);
}
function cornerPosition() {
  const a = screen.getPrimaryDisplay().workArea;
  const d = dims();
  return { x: Math.round(a.x + a.width - d.width + 30 * zoom), y: Math.round(a.y + a.height - d.height + 4 * zoom) };
}

function createWindow() {
  zoom = computeZoom();
  let pos = settings.pos;
  if (!pos || !visibleOnSomeDisplay(pos.x, pos.y)) pos = cornerPosition();

  win = new BrowserWindow({
    ...dims(),
    x: pos.x,
    y: pos.y,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: !!settings.alwaysOnTop,
    show: false,
    title: 'I Was Right Button',
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
      spellcheck: false,
    },
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.on('did-finish-load', () => {
    win.webContents.setZoomFactor(zoom);
    win.webContents.setVisualZoomLevelLimits(1, 1);
  });
  win.once('ready-to-show', () => {
    if (IS_MAC) win.setVisibleOnAllWorkspaces(true);
    win.showInactive();
    win.setIgnoreMouseEvents(true, { forward: FORWARD_MOUSE });
  });

  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  let saveTimer = 0;
  win.on('moved', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!win) return;
      const [x, y] = win.getPosition();
      settings.pos = { x, y };
      saveSettings();
    }, 400);
  });
  win.on('closed', () => { win = null; });

  startCursorFeed();
}

// Send the cursor position (relative to the window) so the button's eyes can
// follow the mouse anywhere on screen.
let cursorTimer = null;
function startCursorFeed() {
  let last = '';
  clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    const msg = { x: Math.round((p.x - b.x) / zoom), y: Math.round((p.y - b.y) / zoom) };
    const key = msg.x + ',' + msg.y;
    if (key !== last) {
      last = key;
      win.webContents.send('cursor', msg);
    }
  }, 40);
}

// Resize around the button (its bottom-center stays put).
function setSize(name) {
  settings.size = name;
  saveSettings();
  if (!win) return;
  const old = win.getBounds();
  zoom = computeZoom();
  const d = dims();
  win.setBounds({ x: Math.round(old.x + old.width / 2 - d.width / 2), y: old.y + old.height - d.height, ...d });
  win.webContents.setZoomFactor(zoom);
}

function send(cmd, data) {
  if (win && !win.isDestroyed()) win.webContents.send('command', cmd, data);
}

function bringBack() {
  if (!win) return createWindow();
  if (!visibleOnSomeDisplay(...win.getPosition())) {
    const c = cornerPosition();
    win.setBounds({ x: c.x, y: c.y, ...dims() });
  }
  win.showInactive();
  win.moveTop();
  send('nudge');
}

/* --------------------------------------------------------- desktop bits */
function desktopShortcutPath() {
  return path.join(app.getPath('desktop'), 'I Was Right Button.lnk');
}
function createDesktopShortcut() {
  if (!IS_WIN) return false;
  try {
    return shell.writeShortcutLink(desktopShortcutPath(), 'create', {
      target: process.execPath,
      cwd: path.dirname(process.execPath),
      description: 'Press the button. You were right.',
      icon: process.execPath,
      iconIndex: 0,
    });
  } catch (e) {
    console.error('shortcut failed', e);
    return false;
  }
}

function startsWithSystem() {
  try { return app.getLoginItemSettings().openAtLogin; } catch { return false; }
}

/* ---------------------------------------------------------------- menu */
// the original clip, on Nickelodeon's official TikTok: users save it and drag it in
const ORIGINAL_CLIP_URL = 'https://www.tiktok.com/@nickelodeon/video/7453511690265644334';

function buildMenu() {
  const clip = clipInfo();
  const items = [
    { label: 'Press the button!', click: () => send('play') },
    { type: 'separator' },
    {
      label: 'Get the original "I was right" clip…',
      click: () => shell.openExternal(ORIGINAL_CLIP_URL),
    },
    {
      label: 'Choose a different video…',
      click: async () => { const c = await chooseClip(); if (c) send('clip', c); },
    },
    {
      label: 'Use the built-in "I was right" video',
      type: 'checkbox',
      checked: !!clip && !clip.custom,
      enabled: !!clip && clip.custom,
      click: () => { const c = useBuiltinClip(); if (c) send('clip', c); },
    },
    { type: 'separator' },
    {
      label: 'Always on top',
      type: 'checkbox',
      checked: !!settings.alwaysOnTop,
      click: (item) => {
        settings.alwaysOnTop = item.checked;
        saveSettings();
        if (win) win.setAlwaysOnTop(item.checked);
      },
    },
  ];
  items.push({
    label: 'Size',
    submenu: Object.keys(SIZES).map((name) => ({
      label: name[0].toUpperCase() + name.slice(1),
      type: 'radio',
      checked: (settings.size || 'medium') === name,
      click: () => setSize(name),
    })),
  });
  if (IS_WIN || IS_MAC) {
    items.push({
      label: IS_WIN ? 'Start with Windows' : 'Open at login',
      type: 'checkbox',
      checked: startsWithSystem(),
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    });
  }
  if (IS_WIN) {
    items.push({
      label: 'Put a shortcut on the Desktop',
      click: () => {
        if (createDesktopShortcut()) send('nudge');
        else dialog.showMessageBox({ type: 'warning', message: "Couldn't create the Desktop shortcut." });
      },
    });
  }
  items.push(
    {
      label: 'Move back to the corner',
      click: () => {
        const c = cornerPosition();
        if (win) win.setBounds({ x: c.x, y: c.y, ...dims() });
      },
    },
    { type: 'separator' },
    { label: 'Quit', role: 'quit' }
  );
  return Menu.buildFromTemplate(items);
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(TRAY_ICON);
    tray = new Tray(img.isEmpty() ? nativeImage.createFromPath(ICON) : img);
    tray.setToolTip('I Was Right Button');
    tray.on('click', bringBack);
    tray.on('right-click', () => tray.popUpContextMenu(buildMenu()));
    if (process.platform === 'linux') tray.setContextMenu(buildMenu());
  } catch (e) {
    console.error('tray failed', e);
  }
}

/* ----------------------------------------------------------------- ipc */
ipcMain.handle('clip:get', () => clipInfo());
ipcMain.handle('clip:choose', () => chooseClip());
ipcMain.handle('clip:set-path', (_e, p) => storeClip(p));

ipcMain.on('mouse:ignore', (_e, ignore) => {
  if (!win) return;
  if (ignore) win.setIgnoreMouseEvents(true, { forward: FORWARD_MOUSE });
  else win.setIgnoreMouseEvents(false);
});

let drag = null;
ipcMain.on('drag:start', () => {
  if (!win) return;
  clearInterval(drag && drag.timer);
  const start = screen.getCursorScreenPoint();
  const b = win.getBounds();
  drag = {
    timer: setInterval(() => {
      if (!win) return;
      const p = screen.getCursorScreenPoint();
      // setBounds (not setPosition) so scaled displays can't grow the window
      win.setBounds({ x: b.x + p.x - start.x, y: b.y + p.y - start.y, ...dims() });
    }, 10),
  };
});
ipcMain.on('drag:end', () => {
  if (!drag) return;
  clearInterval(drag.timer);
  drag = null;
  if (win) {
    const [x, y] = win.getPosition();
    settings.pos = { x, y };
    saveSettings();
  }
});

ipcMain.on('menu:show', () => {
  if (win) buildMenu().popup({ window: win });
});

/* ----------------------------------------------------------------- app */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', bringBack);

  // Nothing to spell-check, and turning it off as soon as a session exists
  // stops Chromium downloading dictionaries: the app never goes online.
  app.on('session-created', (ses) => ses.setSpellCheckerEnabled(false));

  app.whenReady().then(() => {
    if (IS_WIN) app.setAppUserModelId('com.iwasright.button');
    if (IS_MAC && app.dock) app.dock.hide(); // a desktop widget, not a Dock app
    Menu.setApplicationMenu(null); // no hidden reload/zoom/devtools shortcuts
    loadSettings();

    // First run of the packaged Windows app: drop a shortcut on the Desktop.
    if (IS_WIN && app.isPackaged && !settings.shortcutDone) {
      createDesktopShortcut();
      settings.shortcutDone = true;
      saveSettings();
    }

    createWindow();
    createTray();
  });

  app.on('window-all-closed', () => app.quit());
}
