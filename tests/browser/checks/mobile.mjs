// 手機寬度（390×844）：各主要畫面沒有水平捲動。
// 由 tests/browser/run.mjs 呼叫；回傳 'PASS …'／'FAIL …'／'CRASH …' 字串陣列。
import { openBrowser, until } from '../lib/cdp.mjs';

export async function run({ base }) {
  const results = [];
  const ok = (name, cond, detail = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`);
  const b = await openBrowser();
  const overflow = () => b.evaluate('document.documentElement.scrollWidth - window.innerWidth');
  const check = async name => { const px = await overflow(); ok(`390px：${name}沒有水平捲動`, px <= 0, `${px}px`); };
  try {
    await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    for (const [hash, name] of [['home', '首頁'], ['finder', '開始尋茶'], ['regions', '尋訪茶鄉（茶城）'], ['places', '嚴選茗家'], ['wiki/light-and-roasted-styles', '文章頁']]) {
      await b.goto('about:blank'); await b.goto(base + '#' + hash);
      if (hash.startsWith('wiki/')) await until(() => b.evaluate(`!!document.querySelector('#wikiArticle h1')`), 'article');
      await check(name);
    }
    await b.goto('about:blank'); await b.goto(base + '#quiz');
    await b.evaluate(`document.getElementById('quizStart').click()`);
    await b.evaluate(`document.querySelector('[data-option="2"]').click()`); await b.evaluate(`document.querySelector('[data-option="0"]').click()`);
    await check('以茶會友作答');
    // 改成同分組合（Q1D、Q3G、Q4A）：答完先出現同分畫面，再選一個看茶系卡。
    await b.evaluate(`document.getElementById('quizBack').click()`); await b.evaluate(`document.getElementById('quizBack').click()`);
    for (const n of [3, 4, 6, 0, 0, 0]) await b.evaluate(`document.querySelector('[data-option="${n}"]').click()`);
    await until(() => b.evaluate(`!!document.querySelector('[data-tie]')`), 'tie');
    await check('以茶會友同分');
    await b.evaluate(`document.querySelector('[data-tie]').click()`);
    await until(() => b.evaluate(`!!document.getElementById('quizResultName')`), 'card');
    await check('茶系卡');
    ok('沒有 JS 例外', b.errors.length === 0, b.errors.join(' | '));
  } catch (e) { results.push('CRASH ' + e.message); }
  finally { await b.close(); }
  return results;
}
