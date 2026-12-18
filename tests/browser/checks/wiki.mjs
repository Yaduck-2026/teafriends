// wiki-reader：#wiki/<id> 文章頁（讀取、站內連結、找不到、讀取失敗與重試）
// 由 tests/browser/run.mjs 呼叫；回傳 'PASS …'／'FAIL …'／'CRASH …' 字串陣列。
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, until } from '../lib/cdp.mjs';
export async function run({ base, root: dir, out: shotDir }) {
  const dataFile = path.join(dir, 'wiki-data.json'), hidden = dataFile + '.hidden';
  const results = [];
  const ok = (name, cond, detail = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };
  const b = await openBrowser();
  const article = () => b.evaluate(`document.getElementById('wikiArticle').innerText`);
  const settle = () => until(() => b.evaluate(`!document.getElementById('wikiArticle').innerText.includes('載入中')`), 'wiki settled');
  try {
    // Finder only: no wiki-data.json request.
    await b.goto(base + '#home');
    await b.evaluate(`document.querySelector('.nav-btn[data-route=finder]').click()`);
    await b.evaluate(`document.getElementById('tasteInput').value='不喜歡苦跟澀';document.getElementById('findBtn').click()`);
    ok('只用尋茶時不請求 wiki-data.json', !b.requests.some(r => r.url.includes('wiki-data.json')));

    // Open article directly.
    await b.goto(base + '#wiki/light-and-roasted-styles');
    await settle();
    const text = await article();
    ok('開啟文章：顯示標題', text.includes('清香型、焙香型'));
    ok('開啟文章：顯示更新日期', /更新於 \d{4}-\d{2}-\d{2}/.test(text));
    ok('開啟文章：顯示內文', text.includes('風格，是在描述哪種方向'));
    ok('文章頁為目前 view', await b.evaluate(`document.querySelector('.view.active').id`) === 'view-wiki');
    ok('導覽列沒有項目標示為目前頁', await b.evaluate(`document.querySelectorAll('.nav-btn.active,[aria-current=page]').length`) === 0);
    ok('沒有「維護註記」', !text.includes('維護註記'));
    await b.screenshot(path.join(shotDir, 'wiki-article.png'));

    // Internal link.
    const target = await b.evaluate(`document.querySelector('#wikiArticle a[href^="#wiki/"]').getAttribute('href')`);
    await b.evaluate(`document.querySelector('#wikiArticle a[href^="#wiki/"]').click()`);
    await settle();
    ok('站內連結：網址變成目標 #wiki/<id>', await b.evaluate('location.hash') === target, target);
    const targetTitle = await b.evaluate(`document.querySelector('#wikiArticle h1')?.textContent`);
    ok('站內連結：顯示目標頁', !!targetTitle && targetTitle !== '清香型、焙香型：先讀懂風格，再問製作細節', targetTitle);
    // Back button returns to previous article.
    await b.evaluate('history.back()'); await until(() => b.evaluate("location.hash.startsWith('#wiki/') && document.querySelector('.view.active').id==='view-wiki'"), 'back to wiki'); await settle();
    ok('瀏覽器返回：回到上一篇', (await b.evaluate(`document.querySelector('#wikiArticle h1')?.textContent`) || '').includes('清香型、焙香型'));

    // External links (a source page has its original external URL).
    await b.goto(base + '#wiki/moa-flavor-wheel'); await settle();
    const ext = await b.evaluate(`[...document.querySelectorAll('#wikiArticle a[href^="http"]')].map(a=>a.target+'|'+a.rel)`);
    ok('外部連結在新分頁開啟', ext.length > 0 && ext.every(x => x === '_blank|noopener noreferrer'), `${ext.length} 個`);

    // Only one fetch of wiki-data.json across navigations.
    ok('同一次瀏覽只讀取一次 wiki-data.json', b.requests.filter(r => r.url.includes('wiki-data.json')).length === 1, String(b.requests.filter(r => r.url.includes('wiki-data.json')).length));

    // Not found + draft-like ids.
    await b.goto(base + '#wiki/not-exist'); await settle();
    ok('不存在的 id：顯示找不到', (await article()).includes('找不到這篇文章'));
    await b.evaluate(`document.getElementById('wikiHome').click()`);
    ok('不存在的 id：回首頁按鈕可用', await b.evaluate(`document.querySelector('.view.active').id`) === 'view-home');
    await b.goto(base + '#wiki/index'); await settle();
    ok('非公開頁（index）不顯示', (await article()).includes('找不到這篇文章'));
    await b.goto(base + '#wiki/user-update-policy'); await settle();
    ok('非公開頁（使用者訊息來源）不顯示', (await article()).includes('找不到這篇文章'));

    // Load failure + retry.
    fs.renameSync(dataFile, hidden);
    try {
      await b.goto('about:blank'); // new page load, so the in-memory cache is gone
      await b.goto(base + '#wiki/six-tea-types'); await settle();
      ok('讀取失敗：顯示暫時無法讀取與重試', (await article()).includes('知識資料暫時無法讀取') && await b.evaluate(`!!document.getElementById('wikiRetry')`));
      await b.screenshot(path.join(shotDir, 'wiki-error.png'));
      await b.evaluate(`document.querySelector('.nav-btn[data-route=finder]').click()`);
      await b.evaluate(`document.getElementById('tasteInput').value='我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘';document.getElementById('findBtn').click()`);
      const top = await b.evaluate(`[...document.querySelectorAll('#resultsGrid .tea-card h3')].map(h=>h.textContent).join('、')`);
      ok('讀取失敗時尋茶仍正常', top === '松柏長青茶、金萱烏龍茶、玉山烏龍茶', top);
      await b.evaluate('history.back()'); await until(() => b.evaluate("location.hash.startsWith('#wiki/') && document.querySelector('.view.active').id==='view-wiki'"), 'back to wiki'); await settle();
      ok('返回文章頁時仍顯示重試', await b.evaluate(`!!document.getElementById('wikiRetry')`));
    } finally { fs.renameSync(hidden, dataFile); }
    await b.evaluate(`document.getElementById('wikiRetry').click()`); await settle();
    ok('重試成功：顯示文章', (await article()).includes('六大茶類'));

    ok('沒有 JS 例外', b.errors.length === 0, b.errors.join(' | '));
  } catch (e) { results.push('CRASH '+e.message); } finally {
    if (fs.existsSync(hidden)) fs.renameSync(hidden, dataFile);
    await b.close();
  }
  return results;
}
