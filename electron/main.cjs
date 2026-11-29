const { app, BrowserWindow, ipcMain, safeStorage, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const keyFile = () => path.join(app.getPath('userData'), 'api-key.enc');
const activeApiRequests = new Map();

function assertSecureStorage() {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('系统加密服务不可用');
  if (typeof safeStorage.getSelectedStorageBackend === 'function' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
    throw new Error('系统未提供安全密钥环，拒绝以明文模式保存 API Key');
  }
}

ipcMain.handle('secure-key:get', async () => {
  try {
    if (!fs.existsSync(keyFile())) return null;
    assertSecureStorage();
    const encrypted = fs.readFileSync(keyFile());
    return safeStorage.decryptString(encrypted);
  } catch (error) {
    throw new Error(`读取加密密钥失败：${error.message}`);
  }
});

ipcMain.handle('secure-key:set', async (_event, value) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error('API Key 不能为空');
  assertSecureStorage();
  const destination = keyFile();
  const temporary = `${destination}.tmp`;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(temporary, safeStorage.encryptString(value.trim()), { mode: 0o600 });
  fs.renameSync(temporary, destination);
  return true;
});

ipcMain.handle('secure-key:delete', async () => {
  try { fs.rmSync(keyFile(), { force: true }); return true; }
  catch (error) { throw new Error(`删除密钥失败：${error.message}`); }
});

function assertTrustedRenderer(event) {
  const url = event.senderFrame?.url || '';
  const packagedPage = pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href;
  if (url === packagedPage) return;
  if (process.argv.includes('--dev') && url === 'http://127.0.0.1:5173/') return;
  throw new Error('请求来源校验失败');
}

ipcMain.handle('api:request', async (event, payload) => {
  assertTrustedRenderer(event);
  if (!payload || typeof payload !== 'object' || typeof payload.requestId !== 'string' || typeof payload.url !== 'string' || typeof payload.body !== 'string') {
    throw new Error('AI 请求参数无效');
  }
  if (payload.body.length > 300_000) throw new Error('AI 请求体过大');
  let target;
  try { target = new URL(payload.url); } catch { throw new Error('AI 服务 Base URL 无效'); }
  const localHttpHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  if (target.username || target.password || (target.protocol !== 'https:' && !(target.protocol === 'http:' && localHttpHosts.has(target.hostname)))) {
    throw new Error('桌面端仅允许 HTTPS 服务；HTTP 仅允许本机回环地址');
  }
  target.hash = '';
  const allowedHeaders = new Set(['content-type', 'authorization', 'x-api-key', 'anthropic-version', 'anthropic-dangerous-direct-browser-access']);
  const headers = {};
  for (const [name, value] of Object.entries(payload.headers || {})) {
    if (!allowedHeaders.has(name.toLowerCase()) || typeof value !== 'string' || /[\r\n]/.test(value)) continue;
    headers[name] = value;
  }
  const controller = new AbortController();
  activeApiRequests.set(payload.requestId, controller);
  try {
    const response = await fetch(target, { method: 'POST', headers, body: payload.body, signal: controller.signal, redirect: 'error', cache: 'no-store' });
    const text = await response.text();
    if (text.length > 8_000_000) throw new Error('AI 响应体过大，请降低输出长度后重试');
    return { status: response.status, body: text };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('请求已取消');
    throw new Error(error.message || 'AI 服务网络请求失败');
  } finally {
    activeApiRequests.delete(payload.requestId);
  }
});

ipcMain.on('api:cancel', (_event, requestId) => {
  if (typeof requestId === 'string') activeApiRequests.get(requestId)?.abort();
});

function installSecurityHeaders() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https: http://127.0.0.1:5173",
      "frame-src 'self' blob: data:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ');
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [csp] } });
  });
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 980,
    minHeight: 700,
    backgroundColor: '#f6f7fb',
    title: 'Nestform AI Design Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    const dev = process.argv.includes('--dev');
    if (dev && url.startsWith('http://127.0.0.1:5173')) return;
    if (!url.startsWith('file://')) event.preventDefault();
  });
  if (process.argv.includes('--dev')) await win.loadURL('http://127.0.0.1:5173');
  else await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(async () => {
  installSecurityHeaders();
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
