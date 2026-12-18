// 以茶會友：題目、計分、說明與分享代碼。純函式，網頁與 Node 測試共用（掛在 globalThis.TeaQuiz）。
// 分數是專案設計的情境線索，不是茶的風味事實；依據見 openspec add-tea-system-quiz design 決策 2、3。
(function (root) {
  'use strict';
  const SYSTEMS = ['green', 'pouchong', 'light-oolong', 'roasted-oolong', 'oriental-beauty', 'black'];

  const QUESTIONS = [
    { id: 'mood', text: '和朋友約一場喝茶，你最想要哪種感覺？', options: [
      { label: '清清爽爽地聊', points: { pouchong: 1, 'light-oolong': 1 }, tags: { body: 'light' } },
      { label: '邊喝邊聞香', points: { pouchong: 1, 'light-oolong': 1, 'oriental-beauty': 1 }, tags: { aromaFocus: true } },
      { label: '慢慢喝出厚度', points: { 'roasted-oolong': 1, 'oriental-beauty': 1, black: 1 }, tags: { body: 'full' } }
    ] },
    { id: 'avoid', text: '第一口茶，你最不想遇到什麼？', options: [
      { label: '太苦', points: {}, tags: { bitter: 'avoid' } },
      { label: '喝完嘴巴乾乾的', points: {}, tags: { astringent: 'avoid' } },
      { label: '香氣太重', points: { pouchong: 0.5, 'light-oolong': 0.5 }, tags: { aroma: 'subtle' } },
      { label: '沒有特別介意', points: {}, tags: {} }
    ] },
    { id: 'aroma', text: '如果用一句話形容你喜歡的茶香？', options: [
      { label: '像剛摘下的青草葉', points: { green: 3 }, tags: { aroma: 'grassy' } },
      { label: '像清雅的花香', points: { pouchong: 3 }, tags: { aroma: 'floral' } },
      { label: '花香裡帶一點甜', points: { 'light-oolong': 3 }, tags: { aroma: 'floralSweet' } },
      { label: '像蜂蜜或熟透的水果', points: { 'oriental-beauty': 3 }, tags: { aroma: 'honey' } },
      { label: '溫暖的果香甜味', points: { black: 3 }, tags: { aroma: 'fruity' } },
      { label: '帶點烘焙感', points: { 'roasted-oolong': 3 }, tags: { aroma: 'roasted' } },
      { label: '淡淡就好', points: { pouchong: 1, 'light-oolong': 1 }, tags: { aroma: 'subtle' } }
    ] },
    { id: 'finish', text: '聊天告一段落，你希望茶在嘴裡留下什麼？', options: [
      { label: '乾淨俐落', points: { green: 1, pouchong: 1 }, tags: { body: 'light' } },
      { label: '嘴裡慢慢變甜', points: { 'light-oolong': 1, 'oriental-beauty': 1, black: 1 }, tags: { aftertaste: true } },
      { label: '茶味還在', points: { 'roasted-oolong': 1, black: 1 }, tags: { body: 'full' } }
    ] },
    { id: 'gift', text: '朋友送你一款沒喝過的茶，你會？', options: [
      { label: '先試溫和的', points: {}, tags: {} },
      { label: '想喝有特色的', points: {}, tags: {} },
      { label: '想比較熟悉與新口味', points: {}, tags: {} }
    ] },
    { id: 'color', text: '想像一杯讓你心情好的茶，茶湯是什麼顏色？', options: [
      { label: '淡淡的青綠', points: { green: 0.5 }, tags: {} },
      { label: '清亮的金黃', points: { pouchong: 0.5, 'light-oolong': 0.5 }, tags: {} },
      { label: '琥珀般的橙黃', points: { 'roasted-oolong': 0.5, 'oriental-beauty': 0.5 }, tags: {} },
      { label: '紅亮的橘紅', points: { black: 0.5 }, tags: {} }
    ] }
  ];
  const MOOD = 0, AROMA = 2;

  // 確認畫面的修正欄位；index 0 一律是「不修改」。
  const CORRECTIONS = {
    bitter: { text: '怕苦嗎？', options: ['不修改', '怕苦', '不怕苦'] },
    astringent: { text: '怕澀嗎？', options: ['不修改', '怕澀', '不怕澀'] },
    aroma: { text: '喜歡哪種香氣？', options: [
      { label: '不修改' },
      { label: '青香', system: 'green', tag: 'grassy' },
      { label: '清雅花香', system: 'pouchong', tag: 'floral' },
      { label: '花香帶甜', system: 'light-oolong', tag: 'floralSweet' },
      { label: '蜜香熟果香', system: 'oriental-beauty', tag: 'honey' },
      { label: '果香甜香', system: 'black', tag: 'fruity' },
      { label: '焙香', system: 'roasted-oolong', tag: 'roasted' },
      { label: '都可以', system: null, tag: 'any' }
    ] },
    body: { text: '想要清爽還是厚實？', options: [
      { label: '不修改' },
      { label: '清爽', points: { pouchong: 2, 'light-oolong': 2 } },
      { label: '厚實', points: { 'roasted-oolong': 2, 'oriental-beauty': 1, black: 2 } }
    ] }
  };
  const AROMA_CORRECTION_POINTS = 4.5;

  const AROMA_TAGS = { grassy: '喜歡青香', floral: '喜歡清雅花香', floralSweet: '喜歡花香帶甜', honey: '喜歡蜜香熟果香', fruity: '喜歡果香甜香', roasted: '喜歡焙香', subtle: '香氣淡一點', any: '香氣都可以' };

  const INTROS = {
    green: '你喜歡乾淨清爽的開場，一杯青綠的茶就能讓話題輕快展開。',
    pouchong: '你很在意第一口的香氣，像花一樣清揚的茶最適合邊聞邊聊。',
    'light-oolong': '你喜歡花香和甜味慢慢出來，清爽中帶一點厚度，聊多久都不膩。',
    'roasted-oolong': '你偏愛帶點烘焙感的厚實茶湯，適合慢慢喝、慢慢聊。',
    'oriental-beauty': '你容易被蜜香和熟果香吸引，喜歡一杯有點故事的茶。',
    black: '你喜歡果香、甜香明顯的茶，一杯紅茶就能讓氣氛溫暖起來。'
  };
  const FOLLOWUPS = ['先從溫和的開始也很好。', '下次不妨挑一款更有個性的試試。', '可以把熟悉的口味和新茶放在一起比比看。'];
  const TIE_LABELS = {
    green: '像青草般的清香', pouchong: '清雅的花香', 'light-oolong': '花香裡帶一點甜',
    'roasted-oolong': '帶點烘焙感的香氣', 'oriental-beauty': '蜂蜜或熟果般的香甜', black: '溫暖的果香甜味'
  };

  function emptyState() {
    return { answers: QUESTIONS.map(() => null), corrections: { bitter: 0, astringent: 0, aroma: 0, body: 0 }, tieChoice: null };
  }
  const complete = state => state.answers.length === QUESTIONS.length && state.answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < QUESTIONS[i].options.length);

  // Every point source: { systemId, points, reason } — answers first, then corrections.
  function contributions(state) {
    const list = [];
    const c = state.corrections;
    state.answers.forEach((answer, i) => {
      if (answer === null || answer === undefined) return;
      if (i === MOOD && c.body) return; // 口感修正取代 Q1
      if (i === AROMA && c.aroma) return; // 香氣修正取代 Q3
      const option = QUESTIONS[i].options[answer];
      for (const [id, points] of Object.entries(option.points)) list.push({ id, points, reason: `你選了「${option.label}」` });
    });
    const aroma = CORRECTIONS.aroma.options[c.aroma];
    if (c.aroma && aroma.system) list.push({ id: aroma.system, points: AROMA_CORRECTION_POINTS, reason: `你在確認時選了「${aroma.label}」` });
    const body = CORRECTIONS.body.options[c.body];
    if (c.body) for (const [id, points] of Object.entries(body.points)) list.push({ id, points, reason: `你在確認時選了「${body.label}」` });
    return list;
  }

  // 推得的口味標籤：明確修正覆蓋同一欄位的推測；沒有線索的欄位不出現（不補成中等）。
  function tags(state) {
    const inferred = {};
    let light = 0, full = 0;
    state.answers.forEach((answer, i) => {
      if (answer === null || answer === undefined) return;
      const t = QUESTIONS[i].options[answer].tags;
      if (t.body === 'light') light++;
      if (t.body === 'full') full++;
      if (t.aroma && !(t.aroma === 'subtle' && inferred.aroma)) inferred.aroma = t.aroma;
      for (const key of ['bitter', 'astringent', 'aftertaste', 'aromaFocus']) if (t[key]) inferred[key] = t[key];
    });
    if (light !== full) inferred.body = light > full ? 'light' : 'full';
    const out = [];
    const push = (key, label, source) => out.push({ key, label, source });
    const c = state.corrections;
    if (c.body) push('body', c.body === 1 ? '偏清爽' : '偏厚實', 'explicit');
    else if (inferred.body) push('body', inferred.body === 'light' ? '偏清爽' : '偏厚實', 'inferred');
    if (c.aroma) push('aroma', AROMA_TAGS[CORRECTIONS.aroma.options[c.aroma].tag], 'explicit');
    else if (inferred.aroma) push('aroma', AROMA_TAGS[inferred.aroma], 'inferred');
    if (inferred.aromaFocus) push('aromaFocus', '重視香氣', 'inferred');
    if (inferred.aftertaste) push('aftertaste', '重視回甘', 'inferred');
    if (c.bitter) push('bitter', c.bitter === 1 ? '怕苦' : '不怕苦', 'explicit');
    else if (inferred.bitter) push('bitter', '怕苦', 'inferred');
    if (c.astringent) push('astringent', c.astringent === 1 ? '怕澀' : '不怕澀', 'explicit');
    else if (inferred.astringent) push('astringent', '怕澀', 'inferred');
    return out;
  }

  function score(state) {
    const totals = Object.fromEntries(SYSTEMS.map(id => [id, 0]));
    for (const { id, points } of contributions(state)) totals[id] += points;
    // 分數都是 0.5 的倍數，換成整數比較，避免浮點誤差。
    const key = id => Math.round(totals[id] * 2);
    const max = Math.max(...SYSTEMS.map(key));
    const top = SYSTEMS.filter(id => key(id) === max);
    const tied = top.length > 1;
    const system = !tied ? top[0] : (top.includes(state.tieChoice) ? state.tieChoice : null);
    return { totals, top, tied, system, tags: tags(state) };
  }

  function explain(state, systemId) {
    const merged = new Map();
    for (const c of contributions(state)) if (c.id === systemId) merged.set(c.reason, (merged.get(c.reason) || 0) + c.points);
    return [...merged].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([reason]) => reason);
  }

  function followup(state) {
    const answer = state.answers[4];
    return Number.isInteger(answer) ? FOLLOWUPS[answer] : '';
  }

  // 代碼：版本 1 + 6 題答案 + 怕苦、怕澀、香氣、口感修正 + 同分選擇（0 = 無，1～6 = 茶系），共 12 位數字。
  const VERSION = '1';
  function encode(state) {
    if (!complete(state)) throw new Error('尚未完成作答');
    const c = state.corrections;
    const tie = state.tieChoice ? SYSTEMS.indexOf(state.tieChoice) + 1 : 0;
    return VERSION + state.answers.join('') + [c.bitter, c.astringent, c.aroma, c.body].join('') + tie;
  }

  function decode(code) {
    const fail = { ok: false };
    if (typeof code !== 'string' || !/^\d{12}$/.test(code) || code[0] !== VERSION) return fail;
    const digits = code.split('').map(Number);
    const answers = digits.slice(1, 7);
    const [bitter, astringent, aroma, body, tie] = digits.slice(7);
    if (!answers.every((a, i) => a < QUESTIONS[i].options.length)) return fail;
    if (bitter > 2 || astringent > 2 || aroma >= CORRECTIONS.aroma.options.length || body > 2 || tie > SYSTEMS.length) return fail;
    const state = { answers, corrections: { bitter, astringent, aroma, body }, tieChoice: tie ? SYSTEMS[tie - 1] : null };
    const result = score({ ...state, tieChoice: null });
    // 同分選擇只在真的同分時才有效，而且必須是同分茶系之一。
    if (result.tied ? !result.top.includes(state.tieChoice) : state.tieChoice !== null) return fail;
    return { ok: true, state };
  }

  root.TeaQuiz = { SYSTEMS, QUESTIONS, CORRECTIONS, INTROS, FOLLOWUPS, TIE_LABELS, emptyState, contributions, tags, score, explain, followup, encode, decode };
})(globalThis);
