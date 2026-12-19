// tea-quiz：以茶會友 V2（入口、作答、答完直接看結果、同分、茶系卡、分享文字、圖片、讀取失敗）
// 由 tests/browser/run.mjs 呼叫；回傳 'PASS …'／'FAIL …'／'CRASH …' 字串陣列。
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, until } from '../lib/cdp.mjs';
export async function run({ base, original, root: dir, out }) {
  const results = [];
  const ok = (name, cond, detail = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`);
  const b = await openBrowser();
  const ev = expr => b.evaluate(expr);
  const fresh = async url => { await b.goto('about:blank'); await b.goto(url); };
  const panelText = () => ev(`document.getElementById('quizPanel').innerText`);
  const clickOption = n => ev(`document.querySelector('#quizPanel [data-option="${n}"]').click()`);
  async function answerAll(answers) {
    await ev(`document.getElementById('quizStart').click()`);
    for (const a of answers) await clickOption(a);
  }
  async function waitResult() { await until(() => ev(`!!document.getElementById('quizResultName')||!!document.getElementById('quizRetry')`), 'result'); }
  const resultName = () => ev(`document.getElementById('quizResultName')?.textContent`);
  const dataFile = path.join(dir, 'wiki-data.json'), hidden = dataFile + '.hidden';
  const dl = path.join(out, 'downloads');
  try {
    // entry points: original buttons unchanged, only 以茶會友 added.
    const buttons = `({nav:[...document.querySelectorAll('nav .nav-btn')].map(b=>b.textContent),hero:[...document.querySelectorAll('.hero-actions button')].map(b=>b.textContent)})`;
    await fresh(original + '#home'); const before = await ev(buttons);
    await fresh(base + '#home'); const after = await ev(buttons);
    const without = list => list.filter(t => t !== '以茶會友');
    ok('導覽列原有按鈕不變，只多出以茶會友', JSON.stringify(without(after.nav)) === JSON.stringify(before.nav) && after.nav.length === before.nav.length + 1, after.nav.join('/'));
    ok('首頁按鈕：原有按鈕都在、只多出以茶會友', JSON.stringify([...without(after.hero)].sort()) === JSON.stringify([...before.hero].sort()) && after.hero.length === before.hero.length + 1, after.hero.join('/'));
    await ev(`[...document.querySelectorAll('.hero-actions button')].find(b=>b.textContent==='以茶會友').click()`);
    ok('從首頁進入 #quiz 顯示開始畫面', await ev('location.hash') === '#quiz' && (await panelText()).includes('開始測驗'));
    await fresh(base + '#finder');
    await ev(`document.querySelector('nav [data-route=quiz]').click()`);
    ok('導覽列進入並標示為目前頁', await ev(`document.querySelector('nav [data-route=quiz]').getAttribute('aria-current')`) === 'page');
    const intro = await panelText();
    ok('開始畫面是 V2 標題，頁面說明是 V2 開場文案（只出現一次）', intro.includes('你的命定茶是哪一杯？') && (await ev(`document.querySelector('#view-quiz .page-desc').textContent`)) === '不用懂茶，也不用會泡茶！跟著你的日常喜好和直覺，找到與你最合拍的那杯茶。' && !intro.includes('不用懂茶'));

    // answering, back and keep other answers.
    await ev(`document.getElementById('quizStart').click()`);
    ok('第 1 題顯示進度', (await panelText()).includes('第 1 / 6 題'));
    ok('選項顯示標題與說明', await ev(`(()=>{const o=document.querySelector('[data-option="0"]');return o.querySelector('strong').textContent+'|'+o.querySelector('span').textContent})()`) === '清爽才是王道！|無糖茶、氣泡水，喝再多也不膩。');
    await clickOption(1); await clickOption(0); await clickOption(2);
    ok('作答前進到第 4 題', (await panelText()).includes('第 4 / 6 題'));
    await ev(`document.getElementById('quizBack').click()`);
    ok('上一題回到第 3 題並標示原答案', (await panelText()).includes('第 3 / 6 題') && await ev(`document.querySelector('[data-option="2"]').getAttribute('aria-pressed')`) === 'true');
    await clickOption(5);
    ok('修改第 3 題後其他答案保留', JSON.stringify(await ev('quizState.answers')) === JSON.stringify([1, 0, 5, null, null, null]), JSON.stringify(await ev('quizState.answers')));
    // keyboard: Tab from heading to first option, Enter selects.
    await ev(`document.querySelector('[data-quiz-focus]').focus()`);
    await b.send('Page.bringToFront');
    const key = async (k, code, vk) => { await b.send('Input.dispatchKeyEvent', k === 'Enter' ? { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: '\r' } : { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    await key('Tab', 'Tab', 9);
    const focused = await ev(`document.activeElement.dataset.option`);
    await key('Enter', 'Enter', 13);
    ok('鍵盤：Tab 到第一個選項、Enter 作答', focused === '0' && (await panelText()).includes('第 5 / 6 題'));
    await clickOption(1); await clickOption(3); await waitResult();
    ok('答完第 6 題直接看結果，沒有確認畫面', (await resultName()) === '你的命定茶是：紅茶' && !(await panelText()).includes('確認一下你的口味'), await resultName());

    // oriental-beauty card (non-main region, no Nantou teas) with Q2 A, Q5 C, Q6 B.
    await fresh(base + '#quiz'); await answerAll([1, 0, 3, 1, 2, 1]); await waitResult();
    let card = await panelText();
    ok('東方美人卡：標題與正式名稱', (await resultName()) === '你的命定茶是：東方美人' && (await ev(`document.querySelector('.quiz-system-name').textContent`)) === '東方美人茶');
    ok('東方美人卡：趣味名稱、關鍵字、標語、介紹', card.includes('自帶蜜香的甜心派') && (await ev(`[...document.querySelectorAll('.quiz-flavors li')].map(l=>l.textContent).join('/')`)) === '蜜香/熟果/香甜' && card.includes('幸福不必加糖，香氣就能讓人心動。') && card.includes('東方美人獨特的蜜香及成熟果香'));
    ok('東方美人卡：Q2、Q6、Q5 三段建議', card.includes('不喜歡苦味的你，可以從較淡的茶湯開始') && card.includes('不妨探索茶葉自然的清甜香氣') && card.includes('邀請朋友各帶一款茶'));
    ok('東方美人卡：產區提示', card.includes('南投非主要產區，目前主要產區為新北、桃園、新竹、苗栗。'));
    ok('東方美人卡：說明沒有南投茶款並提供開始尋茶', card.includes('南投目前沒有收錄這個茶系的茶款') && await ev(`!!document.querySelector('[data-route-go=finder]')`));
    ok('東方美人卡：不列任何茶款', await ev(`document.querySelectorAll('.quiz-teas li').length`) === 0);
    ok('東方美人卡：不顯示「為什麼是這個茶系」', !card.includes('為什麼是這個茶系') && !card.includes('你選了「'));
    ok('東方美人卡：延伸閱讀 1～3 篇', await ev(`(n=>n>=1&&n<=3)(document.querySelectorAll('.quiz-readings a').length)`));
    ok('卡片固定註記', card.includes('不代表個性或人際關係'));
    const hash = await ev('location.hash');
    ok('結果網址變成分享代碼（只有數字）', /^#quiz\/r\/2\d{7}$/.test(hash), hash);
    await b.screenshot(path.join(out, 'quiz-oriental-beauty.png'));

    // black card via flow (main region, has teas, 怕苦 badges).
    await fresh(base + '#quiz'); await answerAll([2, 0, 5, 2, 0, 2]); await waitResult();
    card = await panelText();
    ok('紅茶卡：名稱與沒有產區提示', (await ev(`document.querySelector('.quiz-system-name').textContent`)) === '台灣紅茶' && !card.includes('南投非主要產區'));
    const blackTeas = await ev(`[...document.querySelectorAll('.quiz-teas strong')].map(s=>s.textContent)`);
    ok('紅茶卡：列出 3 款日月潭紅茶', blackTeas.length === 3 && blackTeas.every(n => n.includes('日月潭')), blackTeas.join('、'));
    ok('紅茶卡：Q2 怕苦時標記較不苦並附說明', card.includes('較不苦') && card.includes('示範風味分數'));
    ok('紅茶卡：不顯示符合度或名次', !/%|第一推薦|TOP/.test(card));
    await b.screenshot(path.join(out, 'quiz-black.png'));

    // store link and reading link.
    await ev(`document.querySelector('[data-quiz-area]').click()`);
    ok('店家連結開啟該茶鄉嚴選茗家', (await ev('location.hash')).startsWith('#places?area=') && await ev(`document.querySelector('[data-place-area][aria-pressed=true], .place-area-filter[aria-pressed=true]')?.textContent`) === '魚池鄉', await ev('decodeURIComponent(location.hash)'));
    await ev('history.back()'); await until(() => ev(`!!document.getElementById('quizResultName')`), 'back to card');
    ok('返回後仍是自己的茶系卡', (await ev(`document.querySelector('.quiz-result .eyebrow').textContent`)) === '你的茶系卡');
    const reading = await ev(`document.querySelector('.quiz-readings a').getAttribute('href')`);
    await ev(`document.querySelector('.quiz-readings a').click()`);
    await until(() => ev(`document.querySelector('.view.active').id==='view-wiki' && !!document.querySelector('#wikiArticle h1')`), 'wiki');
    ok('延伸閱讀開啟 #wiki/<id>', (await ev('location.hash')) === reading, reading);

    // roasted card.
    await fresh(base + '#quiz'); await answerAll([2, 1, 4, 2, 1, 3]); await waitResult();
    const roastedTeas = await ev(`[...document.querySelectorAll('.quiz-teas strong')].map(s=>s.textContent)`);
    ok('焙香烏龍卡：列出凍頂', (await resultName()) === '你的命定茶是：焙香烏龍' && roastedTeas.join() === '鹿谷凍頂烏龍茶', roastedTeas.join());
    const shareHash = await ev('location.hash');

    // tie: Q1 選擇困難、Q3 鼻子很隨和、Q4 一口清爽 → 綠茶／包種茶.
    await fresh(base + '#quiz'); await answerAll([3, 4, 6, 0, 0, 0]);
    await until(() => ev(`document.querySelectorAll('[data-tie]').length>0`), 'tie');
    const tieText = await panelText();
    const tieLabels = await ev(`[...document.querySelectorAll('[data-tie]')].map(b=>b.textContent).join('/')`);
    ok('同分時出現補選畫面，選項是兩款的風味關鍵字', tieText.includes('再選一個你比較喜歡的') && tieLabels === '清新、爽口、草葉香/清雅、花香、輕盈', tieLabels);
    await ev(`document.getElementById('quizBack').click()`);
    ok('同分畫面的上一題回到第 6 題', (await panelText()).includes('第 6 / 6 題'));
    await clickOption(0); await until(() => ev(`document.querySelectorAll('[data-tie]').length>0`), 'tie again');
    await ev(`document.querySelectorAll('[data-tie]')[1].click()`); await waitResult();
    ok('同分選擇後顯示對應茶系', (await resultName()) === '你的命定茶是：包種茶');
    const tieHash = await ev('location.hash');

    // shared links.
    await fresh(base + shareHash);
    card = await panelText();
    ok('開啟分享連結顯示同一張卡', (await resultName()) === '你的命定茶是：焙香烏龍' && card.includes('你的茶系卡') && !card.includes('朋友分享') && card.includes('換我測測看'));
    ok('分享卡不顯示複製與下載', !card.includes('複製分享連結') && !card.includes('下載圖片'));
    await ev(`document.getElementById('quizMine').click()`);
    ok('換我測測看開始新的測驗', (await panelText()).includes('第 1 / 6 題') && await ev('location.hash') === '#quiz');
    await fresh(base + tieHash); await waitResult();
    ok('同分選擇的分享連結也能還原', (await resultName()) === '你的命定茶是：包種茶');
    await fresh(base + '#quiz/r/xyz');
    ok('無效代碼顯示無法辨識與開始按鈕', (await panelText()).includes('這個分享連結無法辨識') && await ev(`!!document.getElementById('quizStart')`));
    await fresh(base + '#quiz/r/120313101000');
    ok('舊版（版本 1）代碼顯示無法辨識', (await panelText()).includes('這個分享連結無法辨識') && !(await ev(`!!document.getElementById('quizResultName')`)));

    // copy share text + link: stub the clipboard so the copied text can be checked.
    await fresh(base + '#quiz'); await answerAll([1, 4, 1, 0, 0, 0]); await waitResult();
    await ev(`window.__copied=null;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.__copied=t;return Promise.resolve()}}})`);
    await ev(`document.getElementById('quizCopy').click()`);
    await until(() => ev(`document.getElementById('quizShareStatus').textContent.length>0`), 'copy feedback');
    const copied = await ev(`window.__copied || ''`);
    ok('複製的是分享文字加連結', copied.startsWith('我的命定茶：包種茶｜不動聲色的花香控\n不必高調登場，自有淡淡芬芳。\n下次一起，以茶會友！\n') && /#quiz\/r\/2\d{7}$/.test(copied) && (await ev(`document.getElementById('quizShareStatus').textContent`)).includes('已複製分享文字與連結'), JSON.stringify(copied));
    // clipboard unavailable: the same text is shown for manual copy.
    await ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}})`);
    await ev(`document.getElementById('quizCopy').click()`);
    await until(() => ev(`!!document.querySelector('.quiz-link')`), 'manual copy');
    ok('無法使用剪貼簿時顯示分享文字與連結', (await ev(`document.querySelector('.quiz-link').value`)) === copied);

    // download image.
    fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
    await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
    await ev(`document.getElementById('quizImage').click()`);
    const file = await until(() => fs.readdirSync(dl).find(f => f.endsWith('.png')), 'download', 15000);
    const png = fs.readFileSync(path.join(dl, file));
    const isPng = png.subarray(1, 4).toString() === 'PNG';
    ok('下載 PNG，尺寸 1080×1350，檔名含茶系簡稱', isPng && png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350 && file === '以茶會友-包種茶.png', file);
    fs.copyFileSync(path.join(dl, file), path.join(out, 'quiz-card-download.png'));

    // failure + retry, finder still works.
    fs.renameSync(dataFile, hidden);
    try {
      await fresh(base + '#quiz'); await answerAll([2, 1, 4, 2, 1, 3]); await waitResult();
      ok('讀取失敗顯示重試', (await panelText()).includes('茶系資料暫時無法讀取') && await ev(`!!document.getElementById('quizRetry')`));
      const answersBefore = JSON.stringify(await ev('quizState.answers'));
      await ev(`document.querySelector('nav [data-route=finder]').click()`);
      await ev(`document.getElementById('tasteInput').value='我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘';document.getElementById('findBtn').click()`);
      ok('讀取失敗時尋茶正常', (await ev(`[...document.querySelectorAll('#resultsGrid .tea-card h3')].map(h=>h.textContent).join('、')`)) === '松柏長青茶、金萱烏龍茶、玉山烏龍茶');
      await ev('history.back()'); await until(() => ev(`!!document.getElementById('quizRetry')`), 'back to retry');
      fs.renameSync(hidden, dataFile);
      await ev(`document.getElementById('quizRetry').click()`); await waitResult();
      ok('重試後不必重新作答直接顯示卡片', (await resultName()) === '你的命定茶是：焙香烏龍' && JSON.stringify(await ev('quizState.answers')) === answersBefore);
    } finally { if (fs.existsSync(hidden)) fs.renameSync(hidden, dataFile); }

    ok('沒有 JS 例外', b.errors.length === 0, b.errors.join(' | '));
    ok('沒有失敗的請求（不含刻意移走的資料檔）', b.failed.filter(f => !f.includes('wiki-data.json') && !f.includes('FAILED')).length === 0, b.failed.join(' | '));
  } catch (e) { results.push('CRASH ' + e.message); }
  finally { if (fs.existsSync(hidden)) fs.renameSync(hidden, dataFile); await b.close(); }
  return results;
}
