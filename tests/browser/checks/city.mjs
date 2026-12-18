// tea-city：南投茶城（插畫、地標、介紹卡、小精靈、動畫、減少動態效果、鍵盤、首頁按鈕）
// 由 tests/browser/run.mjs 呼叫；回傳 'PASS …'／'FAIL …'／'CRASH …' 字串陣列。
import { openBrowser, until } from '../lib/cdp.mjs';
export async function run({ base, original }) {
  const results = [];
  const ok = (name, cond, detail = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`);
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const b = await openBrowser();
  const ev = e => b.evaluate(e);
  const fresh = async url => { await ev('1').catch(() => {}); await b.goto('about:blank'); await b.goto(url); };
  const spritePos = () => ev(`(()=>{const s=document.getElementById('citySprite');return [s.style.getPropertyValue('--sx'),s.style.getPropertyValue('--sy')].join(',')})()`);
  const key = async (k, code, vk) => { await b.send('Input.dispatchKeyEvent', k === 'Enter' ? { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: '\r' } : { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
  async function layout(width) {
    await b.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 700 });
    await fresh(base + '#regions'); await pause(300);
    return ev(`(()=>{const c=document.getElementById('teaCity').getBoundingClientRect();const r=[...document.querySelectorAll('.city-landmark')].map(b=>{const x=b.getBoundingClientRect();return {n:b.textContent,l:x.left,t:x.top,r:x.right,b:x.bottom}});
      const overlaps=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i],c2=r[j];if(a.l<c2.r&&c2.l<a.r&&a.t<c2.b&&c2.t<a.b)overlaps.push(a.n+'/'+c2.n)}
      const outside=r.filter(x=>x.l<c.left||x.r>c.right||x.t<c.top||x.b>c.bottom).map(x=>x.n);
      return {overlaps,outside,scroll:document.documentElement.scrollWidth-innerWidth,count:r.length}})()`);
  }
  try {
    // 2.1 order + region content same as original.
    await fresh(base + '#regions');
    const order = await ev(`[...document.querySelector('#view-regions .shell').children].map(e=>e.className)`);
    const heroOrder = await ev(`[...document.querySelector('.region-hero').children].map(e=>e.className)`);
    ok('標題下第一個內容是茶城', order[0] === 'page-top' && order[1] === 'region-hero' && heroOrder[0] === 'city-stage', heroOrder.join(' > '));
    ok('場景標示「茶鄉探索示意圖」', (await ev(`document.querySelector('.city-caption').textContent`)) === '茶鄉探索示意圖');
    const regionText = `({intro:document.querySelector('.region-intro').innerText,cards:[...document.querySelectorAll('#regionGrid .region-card')].map(c=>c.innerText)})`;
    const ours = await ev(regionText);
    await fresh(original + '#regions'); const theirs = await ev(regionText);
    ok('介紹文字與 8 張茶鄉卡和原站相同', JSON.stringify(ours) === JSON.stringify(theirs) && ours.cards.length === 8);
    await fresh(base + '#regions');
    ok('本站沒有 region-map 圖片', !(await ev(`!!document.querySelector('img[src*="region-map"]')`)));

    // 2.2 landmarks.
    const names = await ev(`[...document.querySelectorAll('.city-landmark')].map(b=>b.textContent)`);
    const regionNames = await ev(`regions.map(r=>r.name)`);
    ok('剛好 8 個地標，名稱和茶鄉卡一致', JSON.stringify(names) === JSON.stringify(regionNames), names.join('、'));
    ok('背景使用插畫且已載入', await ev(`(i=>i.complete&&i.naturalWidth===1152&&i.naturalHeight===864)(document.querySelector('.city-bg'))`));
    for (const w of [1280, 390]) {
      const l = await layout(w);
      ok(`${w}px：地標不重疊、都在場景內、沒有水平捲動`, l.count === 8 && !l.overlaps.length && !l.outside.length && l.scroll <= 0, JSON.stringify(l));
    }
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    // 3.1 cards.
    await fresh(base + '#regions');
    await ev(`document.querySelector('[data-city="魚池鄉"]').click()`);
    let card = await ev(`document.getElementById('cityCard').innerText`);
    ok('魚池鄉：特色、品種、3 款日月潭紅茶', card.includes('日月潭紅茶') && card.includes('臺茶18號紅玉') && (await ev(`document.querySelectorAll('#cityCard li').length`)) === 3);
    ok('魚池鄉地標 aria-pressed', (await ev(`document.querySelector('[data-city="魚池鄉"]').getAttribute('aria-pressed')`)) === 'true');
    await ev(`document.querySelector('[data-city="南投市"]').click()`);
    card = await ev(`document.getElementById('cityCard').innerText`);
    ok('南投市：說明尚未收錄、有店家連結、不列茶款', card.includes('目前尚未收錄可推薦的茶款') && card.includes('看南投市的店家') && (await ev(`document.querySelectorAll('#cityCard li').length`)) === 0);
    ok('切換地標：只有一張卡、原地標取消選取', (await ev(`document.querySelectorAll('.city-landmark[aria-pressed=true]').length`)) === 1 && (await ev(`document.querySelector('[data-city="魚池鄉"]').getAttribute('aria-pressed')`)) === 'false' && (await ev(`document.getElementById('cityCardTitle').textContent`)) === '南投市');
    await ev(`document.querySelector('[data-city="鹿谷鄉"]').click()`);
    await ev(`document.getElementById('cityPlaces').click()`);
    ok('鹿谷店家連結開啟嚴選茗家並篩選鹿谷鄉', (await ev(`document.querySelector('.view.active').id`)) === 'view-places' && (await ev(`document.querySelector('.place-area-filter[aria-pressed=true]')?.textContent`)) === '鹿谷鄉', await ev('decodeURIComponent(location.hash)'));
    // card placement: whichever landmark is open, the card covers no landmark (desktop).
    await fresh(base + '#regions');
    const covered = [];
    for (const n of await ev(`regions.map(r=>r.name)`)) {
      await ev(`document.querySelector('[data-city="${n}"]').click()`);
      const hit = await ev(`(()=>{const a=document.getElementById('cityCard').getBoundingClientRect();return [...document.querySelectorAll('.city-landmark')].filter(b=>{const c=b.getBoundingClientRect();return a.left<c.right&&c.left<a.right&&a.top<c.bottom&&c.top<a.bottom}).map(b=>b.textContent)})()`);
      if (hit.length) covered.push(n + '→' + hit.join('+'));
    }
    ok('桌機：開任一地標的介紹卡都不會蓋住任何地標', covered.length === 0, covered.join(' | '));

    // 3.2 sprite + reset on re-entry.
    await fresh(base + '#regions'); await pause(1400);
    ok('進場後小精靈在中央', (await spritePos()) === '63,48', await spritePos());
    await ev(`document.querySelector('[data-city="名間鄉"]').click()`); const p1 = await spritePos();
    await ev(`document.querySelector('[data-city="仁愛鄉"]').click()`); const p2 = await spritePos();
    ok('小精靈跟著地標移動，只有仁愛鄉是選取狀態', p1 !== p2 && p2 === '57,16' && (await ev(`[...document.querySelectorAll('.city-landmark[aria-pressed=true]')].map(b=>b.textContent).join()`)) === '仁愛鄉', `${p1} → ${p2}`);
    ok('小精靈對話取自區域特色', (await ev(`document.getElementById('cityBubble').textContent`)) === '這裡是仁愛鄉，合歡山／清境／翠峰高山茶就在這裡！');
    await ev(`document.querySelector('nav [data-route=finder]').click()`);
    await ev(`window.__spriteTrail=[];new MutationObserver(()=>{const s=document.getElementById('citySprite');window.__spriteTrail.push(s.style.getPropertyValue('--sx')+','+s.style.getPropertyValue('--sy'))}).observe(document.getElementById('citySprite'),{attributes:true,attributeFilter:['style']})`);
    await ev(`document.querySelector('nav [data-route=regions]').click()`);
    await pause(100);
    const trail = await ev('window.__spriteTrail');
    const startPos = trail.find(p => p === '10,88') || trail.join(' → ');
    await pause(1400);
    ok('從導覽列重新進入：卡片關閉、沒有選取、小精靈從左下角移到中央', (await ev(`document.getElementById('cityCard').hidden`)) && (await ev(`document.querySelectorAll('.city-landmark[aria-pressed=true]').length`)) === 0 && (await spritePos()) === '63,48' && startPos === '10,88', `開始時 ${startPos}`);

    // 3.3 keyboard.
    await b.send('Page.bringToFront');
    await ev(`document.querySelector('[data-city="竹山鎮"]').focus()`);
    await key('Tab', 'Tab', 9);
    ok('Tab 移到下一個地標', (await ev(`document.activeElement.dataset.city`)) === '鹿谷鄉', await ev(`document.activeElement.dataset.city`));
    await key('Enter', 'Enter', 13);
    ok('Enter 開卡、焦點在標題', !(await ev(`document.getElementById('cityCard').hidden`)) && (await ev(`document.activeElement.id`)) === 'cityCardTitle');
    await key('Escape', 'Escape', 27);
    ok('Esc 關卡、焦點回到鹿谷鄉', (await ev(`document.getElementById('cityCard').hidden`)) && (await ev(`document.activeElement.dataset.city`)) === '鹿谷鄉');
    await key('Enter', 'Enter', 13);
    await ev(`document.getElementById('cityClose').focus()`); await key('Enter', 'Enter', 13);
    ok('關閉按鈕也會把焦點還給地標', (await ev(`document.getElementById('cityCard').hidden`)) && (await ev(`document.activeElement.dataset.city`)) === '鹿谷鄉');

    // 4.1 pause.
    ok('預設播放：按鈕顯示暫停動畫', (await ev(`document.getElementById('cityMotion').textContent`)) === '暫停動畫' && (await ev(`document.getElementById('cityMotion').getAttribute('aria-pressed')`)) === 'false');
    const states = () => ev(`[...document.querySelectorAll('#teaCity .city-cloud,#teaCity .city-steam,#teaCity .city-sprite img')].map(e=>getComputedStyle(e).animationPlayState)`);
    ok('播放中動畫元素為 running', (await states()).every(s => s === 'running'), (await states()).length + ' 個');
    await ev(`document.getElementById('cityMotion').click()`);
    ok('暫停後全部 paused，按鈕改為播放動畫', (await states()).every(s => s === 'paused') && (await ev(`document.getElementById('cityMotion').textContent`)) === '播放動畫' && (await ev(`document.getElementById('cityMotion').getAttribute('aria-pressed')`)) === 'true');

    // 4.2 reduced motion.
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await fresh(base + '#regions');
    ok('減少動態效果：預設暫停、按鈕顯示播放動畫', (await ev(`document.getElementById('cityMotion').textContent`)) === '播放動畫' && (await states()).every(s => s === 'paused'));
    ok('減少動態效果：小精靈直接在中央、沒有 transition', (await spritePos()) === '63,48' && (await ev(`getComputedStyle(document.getElementById('citySprite')).transitionDuration`)).split(',').every(d => parseFloat(d) === 0));
    await ev(`document.querySelector('[data-city="魚池鄉"]').click()`);
    ok('減少動態效果：選取後小精靈直接出現在地標旁', (await spritePos()) === '37,24');
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

    // 5.1 home button.
    const btns = `[...document.querySelectorAll('.hero-actions button')].map(b=>b.textContent)`;
    await fresh(original + '#home'); const before = await ev(btns);
    await fresh(base + '#home'); const after = await ev(btns);
    ok('首頁按鈕順序為 尋訪茶鄉/開始尋茶/以茶會友/嚴選茗家，原有按鈕都在', after.join('/') === '尋訪茶鄉/開始尋茶/以茶會友/嚴選茗家' && JSON.stringify(after.filter(t => t !== '以茶會友').sort()) === JSON.stringify([...before].sort()), after.join('/'));
    const nav = await ev("[...document.querySelectorAll('nav .nav-btn')].map(b=>b.textContent).filter(t=>t!=='首頁')");
    ok('首頁按鈕和導覽列（不含首頁）順序一致', nav.join('/') === after.join('/'), nav.join('/'));
    const styles = "Object.fromEntries([...document.querySelectorAll('.hero-actions button')].map(b=>[b.textContent,b.className]))";
    const ourStyles = await ev(styles); await fresh(original + '#home'); const origStyles = await ev(styles); await fresh(base + '#home');
    ok('原有按鈕的樣式和原站相同', Object.entries(origStyles).every(([k, v]) => ourStyles[k] === v), JSON.stringify(ourStyles));
    await ev(`[...document.querySelectorAll('.hero-actions button')].find(b=>b.textContent==='尋訪茶鄉').click()`);
    ok('首頁尋訪茶鄉進到 #regions 並看到場景', (await ev('location.hash')) === '#regions' && (await ev(`document.getElementById('teaCity').getBoundingClientRect().height>0`)));

    ok('沒有 JS 例外', b.errors.length === 0, b.errors.join(' | '));
    ok('沒有失敗的請求', b.failed.length === 0, b.failed.join(' | '));
  } catch (e) { results.push('CRASH ' + e.message); }
  finally { await b.close(); }
  return results;
}
