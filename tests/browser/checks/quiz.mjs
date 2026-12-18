// tea-quiz：以茶會友（入口、作答、確認修正、同分、茶系卡、分享、圖片、讀取失敗）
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
  const dataFile = path.join(dir, 'wiki-data.json'), hidden = dataFile + '.hidden';
  const dl = path.join(out, 'downloads');
  try {
    // 3.1 entry points: original buttons unchanged, only 以茶會友 added.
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

    // 3.2 answering, back and keep other answers.
    await ev(`document.getElementById('quizStart').click()`);
    ok('第 1 題顯示進度', (await panelText()).includes('第 1 / 6 題'));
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
    await clickOption(1); await clickOption(3);

    // 3.3 confirm and correction.
    const confirmText = await panelText();
    ok('確認畫面顯示推測標籤', confirmText.includes('確認一下你的口味') && confirmText.includes('推測') && confirmText.includes('喜歡焙香'));
    const plainSystem = await ev(`TeaQuiz.score(quizState).system`);
    await ev(`(()=>{const i=document.querySelector('input[name="quiz-aroma"][value="4"]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    ok('修正後標籤改為已修正', (await panelText()).includes('喜歡蜜香熟果香') && (await panelText()).includes('已修正'));
    await ev(`document.getElementById('quizSubmit').click()`); await waitResult();
    ok('修正香氣後結果改變', plainSystem === 'roasted-oolong' && (await ev(`document.getElementById('quizResultName').textContent`)) === '東方美人茶', `${plainSystem} → ${await ev(`document.getElementById('quizResultName').textContent`)}`);

    // 4.1 oriental-beauty card (non-main region, no Nantou teas).
    let card = await panelText();
    ok('東方美人卡：產區提示', card.includes('南投非主要產區，目前主要產區為新北、桃園、新竹、苗栗。'));
    ok('東方美人卡：說明沒有南投茶款並提供開始尋茶', card.includes('南投目前沒有收錄這個茶系的茶款') && await ev(`!!document.querySelector('[data-route-go=finder]')`));
    ok('東方美人卡：不列任何茶款', await ev(`document.querySelectorAll('.quiz-teas li').length`) === 0);
    ok('東方美人卡：為什麼包含確認時的修正', card.includes('你在確認時選了「蜜香熟果香」'));
    ok('東方美人卡：延伸閱讀 1～3 篇', await ev(`(n=>n>=1&&n<=3)(document.querySelectorAll('.quiz-readings a').length)`));
    ok('卡片固定註記', card.includes('不代表個性或人際關係'));
    // 5.1 share hash.
    const hash = await ev('location.hash');
    ok('結果網址變成分享代碼（只有數字）', /^#quiz\/r\/\d{12}$/.test(hash), hash);

    // black card via flow (main region, has teas, 怕苦 badges).
    await fresh(base + '#quiz'); await answerAll([2, 0, 4, 1, 0, 3]);
    await ev(`document.getElementById('quizSubmit').click()`); await waitResult();
    card = await panelText();
    ok('紅茶卡：名稱與沒有產區提示', (await ev(`document.getElementById('quizResultName').textContent`)) === '台灣紅茶' && !card.includes('南投非主要產區'));
    const blackTeas = await ev(`[...document.querySelectorAll('.quiz-teas strong')].map(s=>s.textContent)`);
    ok('紅茶卡：列出 3 款日月潭紅茶', blackTeas.length === 3 && blackTeas.every(n => n.includes('日月潭')), blackTeas.join('、'));
    ok('紅茶卡：怕苦時標記較不苦並附說明', card.includes('較不苦') && card.includes('示範風味分數'));
    ok('紅茶卡：不顯示符合度或名次', !/%|第一推薦|TOP/.test(card));
    ok('紅茶卡：介紹含 Q5 附句', card.includes(await ev(`TeaQuiz.INTROS.black+TeaQuiz.FOLLOWUPS[0]`)));
    await b.screenshot(path.join(out, 'quiz-black.png'));

    // 4.3 store link and reading link.
    await ev(`document.querySelector('[data-quiz-area]').click()`);
    ok('店家連結開啟該茶鄉嚴選茗家', (await ev('location.hash')).startsWith('#places?area=') && await ev(`document.querySelector('[data-place-area][aria-pressed=true], .place-area-filter[aria-pressed=true]')?.textContent`) === '魚池鄉', await ev('decodeURIComponent(location.hash)'));
    await ev('history.back()'); await until(() => ev(`!!document.getElementById('quizResultName')`), 'back to card');
    ok('返回後仍是自己的茶系卡', (await ev(`document.querySelector('.quiz-result .eyebrow').textContent`)) === '你的茶系卡');
    const reading = await ev(`document.querySelector('.quiz-readings a').getAttribute('href')`);
    await ev(`document.querySelector('.quiz-readings a').click()`);
    await until(() => ev(`document.querySelector('.view.active').id==='view-wiki' && !!document.querySelector('#wikiArticle h1')`), 'wiki');
    ok('延伸閱讀開啟 #wiki/<id>', (await ev('location.hash')) === reading, reading);

    // roasted card.
    await fresh(base + '#quiz'); await answerAll([2, 3, 5, 2, 2, 2]);
    await ev(`document.getElementById('quizSubmit').click()`); await waitResult();
    const roastedTeas = await ev(`[...document.querySelectorAll('.quiz-teas strong')].map(s=>s.textContent)`);
    ok('焙香型卡：列出凍頂', (await ev(`document.getElementById('quizResultName').textContent`)) === '焙香型球形烏龍茶' && roastedTeas.join() === '鹿谷凍頂烏龍茶', roastedTeas.join());
    const shareHash = await ev('location.hash');

    // 3.4 tie.
    const tieAnswers = await ev(`(()=>{const rec=(i,a)=>{if(i===6){const s={answers:a,corrections:{bitter:0,astringent:0,aroma:0,body:0},tieChoice:null};return TeaQuiz.score(s).tied?a:null}for(let o=0;o<TeaQuiz.QUESTIONS[i].options.length;o++){const r=rec(i+1,[...a,o]);if(r)return r}return null};return rec(0,[])})()`);
    await fresh(base + '#quiz'); await answerAll(tieAnswers);
    await ev(`document.getElementById('quizSubmit').click()`);
    const tieText = await panelText();
    const top = await ev(`TeaQuiz.score({...quizState,tieChoice:null}).top`);
    ok('同分時出現補選畫面', tieText.includes('再選一個你比較喜歡的') && await ev(`document.querySelectorAll('[data-tie]').length`) === top.length, top.join('+'));
    await ev(`document.querySelectorAll('[data-tie]')[1].click()`); await waitResult();
    ok('同分選擇後顯示對應茶系', (await ev(`document.getElementById('quizResultName').textContent`)) === (await ev(`wikiDataPromise.then(d=>d.teaSystems.find(s=>s.id===${JSON.stringify(top[1])}).name)`)));
    const tieHash = await ev('location.hash');

    // 5.1 shared links.
    await fresh(base + shareHash);
    card = await panelText();
    ok('開啟分享連結顯示同一張卡', (await ev(`document.getElementById('quizResultName')?.textContent`)) === '焙香型球形烏龍茶' && card.includes('朋友分享的茶系卡') && card.includes('換我測測看'));
    ok('分享卡不顯示複製與下載', !card.includes('複製分享連結') && !card.includes('下載圖片'));
    await ev(`document.getElementById('quizMine').click()`);
    ok('換我測測看開始新的測驗', (await panelText()).includes('第 1 / 6 題') && await ev('location.hash') === '#quiz');
    await fresh(base + tieHash); await waitResult();
    ok('同分選擇的分享連結也能還原', (await ev(`document.getElementById('quizResultName').textContent`)) === (await ev(`wikiDataPromise.then(d=>d.teaSystems.find(s=>s.id===${JSON.stringify(top[1])}).name)`)));
    await fresh(base + '#quiz/r/xyz');
    ok('無效代碼顯示無法辨識與開始按鈕', (await panelText()).includes('這個分享連結無法辨識') && await ev(`!!document.getElementById('quizStart')`));

    // copy link (clipboard may be unavailable in headless: either outcome must give feedback).
    await fresh(base + '#quiz'); await answerAll([1, 3, 1, 1, 0, 1]);
    await ev(`document.getElementById('quizSubmit').click()`); await waitResult();
    await ev(`document.getElementById('quizCopy').click()`);
    await until(() => ev(`document.getElementById('quizShareStatus').textContent.length>0 || !!document.querySelector('.quiz-link')`), 'copy feedback');
    const copyStatus = await ev(`document.querySelector('.quiz-link')?.value || document.getElementById('quizShareStatus').textContent`);
    ok('複製分享連結有回饋', copyStatus.includes('已複製') || copyStatus.includes('#quiz/r/'), copyStatus);

    // 5.2 download image.
    fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
    await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
    await ev(`document.getElementById('quizImage').click()`);
    const file = await until(() => fs.readdirSync(dl).find(f => f.endsWith('.png')), 'download', 15000);
    const png = fs.readFileSync(path.join(dl, file));
    const isPng = png.subarray(1, 4).toString() === 'PNG';
    ok('下載 PNG，尺寸 1080×1350，檔名含茶系名稱', isPng && png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350 && file.includes('包種'), file);
    fs.copyFileSync(path.join(dl, file), path.join(out, 'quiz-card-download.png'));

    // 4.2 failure + retry, finder still works.
    fs.renameSync(dataFile, hidden);
    try {
      await fresh(base + '#quiz'); await answerAll([2, 0, 5, 2, 1, 2]);
      await ev(`document.getElementById('quizSubmit').click()`); await waitResult();
      ok('讀取失敗顯示重試', (await panelText()).includes('茶系資料暫時無法讀取') && await ev(`!!document.getElementById('quizRetry')`));
      const answersBefore = JSON.stringify(await ev('quizState.answers'));
      await ev(`document.querySelector('nav [data-route=finder]').click()`);
      await ev(`document.getElementById('tasteInput').value='我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘';document.getElementById('findBtn').click()`);
      ok('讀取失敗時尋茶正常', (await ev(`[...document.querySelectorAll('#resultsGrid .tea-card h3')].map(h=>h.textContent).join('、')`)) === '松柏長青茶、金萱烏龍茶、玉山烏龍茶');
      await ev('history.back()'); await until(() => ev(`!!document.getElementById('quizRetry')`), 'back to retry');
      fs.renameSync(hidden, dataFile);
      await ev(`document.getElementById('quizRetry').click()`); await waitResult();
      ok('重試後不必重新作答直接顯示卡片', (await ev(`document.getElementById('quizResultName')?.textContent`)) === '焙香型球形烏龍茶' && JSON.stringify(await ev('quizState.answers')) === answersBefore);
    } finally { if (fs.existsSync(hidden)) fs.renameSync(hidden, dataFile); }

    ok('沒有 JS 例外', b.errors.length === 0, b.errors.join(' | '));
    ok('沒有失敗的請求（不含刻意移走的資料檔）', b.failed.filter(f => !f.includes('wiki-data.json') && !f.includes('FAILED')).length === 0, b.failed.join(' | '));
  } catch (e) { results.push('CRASH ' + e.message); }
  finally { if (fs.existsSync(hidden)) fs.renameSync(hidden, dataFile); await b.close(); }
  return results;
}
