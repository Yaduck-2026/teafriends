// 以 Chrome DevTools Protocol 驅動本機的無頭 Chrome／Edge（需要 Node.js 22 以上的內建 WebSocket）。
// 改寫自 tea-name-wiki 的 scripts/browser-smoke.mjs。可用環境變數 CHROME_PATH 指定瀏覽器。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const pause = ms => new Promise(r => setTimeout(r, ms));
export async function until(fn, what, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) { const v = await fn(); if (v) return v; await pause(80); }
  throw new Error('Timed out: ' + what);
}

export function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ];
  return candidates.find(p => p && fs.existsSync(p));
}

export async function openBrowser() {
  if (typeof WebSocket === 'undefined') throw new Error('瀏覽器檢查需要 Node.js 22 以上（內建 WebSocket）');
  const exe = findBrowser();
  if (!exe) throw new Error('找不到 Chrome 或 Edge，可用環境變數 CHROME_PATH 指定');
  const profile = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'tf-cdp-'));
  const child = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  await until(() => fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n'), 'CDP port');
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });
  let serial = 0; const pending = new Map();
  const errors = [], requests = [], failed = [], consoleErrors = [];
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Network.responseReceived') { requests.push({ url: m.params.response.url, status: m.params.response.status }); if (m.params.response.status >= 400) failed.push(`${m.params.response.status} ${m.params.response.url}`); }
    if (m.method === 'Network.loadingFailed' && !m.params.canceled) failed.push(`FAILED ${m.params.errorText} ${m.params.requestId}`);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const goto = async url => { await send('Page.navigate', { url }); await until(() => evaluate('document.readyState==="complete"').catch(() => false), 'load ' + url); await pause(300); };
  const screenshot = async file => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); };
  const close = async () => { try { await send('Browser.close'); } catch {} child.kill(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} };
  return { send, evaluate, goto, screenshot, close, errors, requests, failed, consoleErrors };
}
