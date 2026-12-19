// tea-finder-site：尋茶結果、無效輸入、店家篩選和原站相同；各頁面可切換、圖片都能載入。
// 由 tests/browser/run.mjs 呼叫；回傳 'PASS …'／'FAIL …'／'CRASH …' 字串陣列。
import { openBrowser, until } from '../lib/cdp.mjs';

export async function run({ base, original }) {
  const results = [];
  const ok = (name, cond, detail = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`);
  const b = await openBrowser();
  const fresh = async url => { await b.goto('about:blank'); await b.goto(url); };
  const finder = async (url, input) => {
    await fresh(url + '#finder');
    await b.evaluate(`document.getElementById('tasteInput').value=${JSON.stringify(input)};document.getElementById('findBtn').click()`);
    await until(() => b.evaluate(`document.getElementById('resultsPanel').classList.contains('show')||document.getElementById('errorCard').classList.contains('show')`), 'finder result');
    return b.evaluate(`[...document.querySelectorAll('#resultsGrid .tea-card')].map(c=>c.querySelector('h3').textContent+' | '+(c.querySelector('.score')?.textContent||'')+' | '+c.querySelector('.reason').textContent).join('\\n')+'\\n'+(document.getElementById('resultsPanel').classList.contains('show')?document.getElementById('analysisPanel').innerText:'')+'\\n'+(document.getElementById('errorCard').classList.contains('show')?document.getElementById('errorCard').textContent:'')+'\\n'+(document.getElementById('resultsSummary')?.textContent||'')`);
  };
  try {
    // 尋茶結果與原站逐字相同（含常見輸入、限定茶類與無效輸入）。
    for (const input of ['我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘', '喜歡焙火香', '不要太香', '喜歡花果香', '我想喝紅茶，不喜歡苦跟澀，希望香氣明顯', '想喝綠茶', '今天天氣很好']) {
      const ours = await finder(base, input), theirs = await finder(original, input);
      ok(`尋茶「${input}」和原站相同`, ours === theirs, ours.split('\n')[0]);
    }
    // 強度說法（fix-finder-strength-phrases）：這些輸入刻意和原站不同。
    const taste = async input => {
      await finder(base, input);
      return b.evaluate(`({shown:document.getElementById('resultsPanel').classList.contains('show'),top:document.querySelector('#resultsGrid .tea-card h3')?.textContent||'',levels:Object.fromEntries([...document.querySelectorAll('#tasteGrid .taste-item')].map(i=>[i.querySelector('.taste-label span').textContent,i.querySelector('.taste-value').textContent]))})`);
    };
    for (const [input, label, level, extra] of [
      ['想要回甘強', '回甘', '很高', r => !r.top.includes('四季春')],
      ['回甘強一點', '回甘', '偏高'],
      ['香氣強', '香氣', '很高'],
      ['苦一點', '苦度', '偏高'],
      ['澀一點', '澀度', '偏高'],
      ['少苦一點', '苦度', '偏低'],
    ]) {
      const r = await taste(input);
      ok(`尋茶「${input}」判成${label}${level}`, r.shown && r.levels[label] === level && (!extra || extra(r)), `${label}=${r.levels[label] ?? '無結果'}，Top 1=${r.top}`);
    }

    // 尋茶結果卡不應出現產區提示（原有 10 款都屬南投主要產區的茶系）。
    await finder(base, '我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘');
    ok('原有茶款卡片沒有產區提示', (await b.evaluate(`document.querySelectorAll('#resultsGrid .region-notice').length`)) === 0);

    // 各頁面切換。
    for (const [hash, view] of [['home', 'view-home'], ['finder', 'view-finder'], ['regions', 'view-regions'], ['places', 'view-places'], ['places?area=鹿谷&category=茶葉販售', 'view-places']]) {
      await fresh(base + '#' + hash);
      ok(`#${hash} 顯示 ${view}`, (await b.evaluate(`document.querySelector('.view.active')?.id`)) === view);
    }
    // 店家篩選和原站相同。
    const places = `[...document.querySelectorAll('#placesGrid .place-card h3')].map(h=>h.textContent).join(',')`;
    await fresh(original + '#places?area=鹿谷&category=茶葉販售'); const theirPlaces = await b.evaluate(places);
    await fresh(base + '#places?area=鹿谷&category=茶葉販售'); const ourPlaces = await b.evaluate(places);
    ok('店家篩選（鹿谷・茶葉販售）和原站相同', ourPlaces === theirPlaces && ourPlaces.length > 0, ourPlaces);

    // 圖片：強制載入所有延遲載入的店家 logo，並檢查品牌圖與 favicon。
    await fresh(base + '#places');
    await b.evaluate(`document.querySelectorAll('img').forEach(i=>i.loading='eager')`);
    await until(() => b.evaluate(`[...document.querySelectorAll('#placesGrid img')].every(i=>i.complete)`), 'logos');
    const logos = await b.evaluate(`(()=>{const a=[...document.querySelectorAll('#placesGrid img')];return {total:a.length,ok:a.filter(i=>i.naturalWidth>0).length}})()`);
    ok('店家 logo 全部載入', logos.total > 0 && logos.ok === logos.total, `${logos.ok}/${logos.total}`);
    ok('favicon 可讀取', (await b.evaluate(`fetch(document.querySelector('link[rel=icon]').href).then(r=>r.status)`)) === 200);
    ok('index.html 沒有內嵌 base64 圖片', !(await b.evaluate(`document.documentElement.outerHTML.includes('data:image/')`)));
    ok('只用尋茶等頁面時不請求 wiki-data.json', !b.requests.some(r => r.url.includes('wiki-data.json')));

    ok('沒有 JS 例外或 console 錯誤', b.errors.length === 0 && b.consoleErrors.length === 0, [...b.errors, ...b.consoleErrors].join(' | '));
    ok('沒有失敗的請求', b.failed.length === 0, b.failed.join(' | '));
  } catch (e) { results.push('CRASH ' + e.message); }
  finally { await b.close(); }
  return results;
}
