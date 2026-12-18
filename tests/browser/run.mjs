// 瀏覽器檢查總執行器：建置 wiki-data.json → 啟動本機伺服器 → 依序執行 checks/ → 關閉伺服器。
// 用法：npm run test:browser [-- base wiki quiz city mobile]
// 需要 Node.js 22 以上與本機 Chrome／Edge（或以 CHROME_PATH 指定）。
// 比對對象（原 tea-taica 網站）：有 reference/tea-taica-main 時用本機副本，否則用線上版；也可用 ORIGINAL_URL 指定。
// 也可用 BASE_URL 指定要檢查的網站（例如線上版），此時不啟動本機伺服器，但 wiki 與 quiz 中「移走資料檔」的檢查只對本機有效。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ALL = ['base', 'wiki', 'quiz', 'city', 'mobile'];
const selected = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const unknown = selected.filter(n => !ALL.includes(n));
if (unknown.length) { console.error(`未知的檢查：${unknown.join('、')}（可用：${ALL.join('、')}）`); process.exit(2); }

const build = spawnSync(process.execPath, [path.join(root, 'scripts/build-wiki-data.mjs')], { cwd: root, encoding: 'utf8' });
if (build.status !== 0) { console.error('wiki-data.json 建置失敗：\n' + build.stderr + build.stdout); process.exit(1); }

const server = process.env.BASE_URL ? null : await startServer(root);
const base = process.env.BASE_URL ?? server.url;
const localOriginal = fs.existsSync(path.join(root, 'reference/tea-taica-main/index.html'));
const original = process.env.ORIGINAL_URL ?? (localOriginal && server ? server.url + 'reference/tea-taica-main/index.html' : 'https://yaduck-2026.github.io/tea-taica/');
const out = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'teafriends-browser-'));
console.log(`檢查網站：${base}\n比對原站：${original}\n截圖與下載：${out}\n`);

let failed = 0;
try {
  for (const name of selected) {
    const { run } = await import(`./checks/${name}.mjs`);
    const started = Date.now();
    let results;
    try { results = await run({ base, original, root, out }); } catch (e) { results = ['CRASH ' + e.message]; }
    const bad = results.filter(r => !r.startsWith('PASS'));
    failed += bad.length;
    console.log(`[${name}] ${results.length - bad.length}/${results.length} PASS（${((Date.now() - started) / 1000).toFixed(0)} 秒）`);
    for (const r of bad) console.log('  ' + r);
    if (process.env.VERBOSE) for (const r of results.filter(r => r.startsWith('PASS'))) console.log('  ' + r);
  }
} finally {
  if (server) await server.close();
}
console.log(failed ? `\n${failed} 項未通過` : '\n全部通過');
process.exitCode = failed ? 1 : 0;
