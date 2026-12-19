// 以茶會友：題目、計分、說明與分享代碼。純函式，網頁與 Node 測試共用（掛在 globalThis.TeaQuiz）。
// 題目與文案依使用者的 V2 設計（research/2026-12-19-quiz-v2-design.md）；Q3 由 +2 改為 +3.5（openspec update-tea-quiz-v2 design 決策 10）。
// 分數是專案設計的推薦假設，不是茶的風味事實。
(function (root) {
  'use strict';
  const SYSTEMS = ['green', 'pouchong', 'light-oolong', 'roasted-oolong', 'oriental-beauty', 'black'];

  // 只有 Q1、Q3、Q4 計分；Q2、Q5、Q6 的 tip 是結果卡上的建議文字。
  const QUESTIONS = [
    { id: 'drink', text: '和朋友一起買飲料，你通常是哪一派？', options: [
      { title: '清爽才是王道！', desc: '無糖茶、氣泡水，喝再多也不膩。', points: { green: 1.5, 'light-oolong': 1.5 } },
      { title: '香香的我就買單！', desc: '花香、果香，聞到喜歡的味道就心動。', points: { pouchong: 1.5, 'oriental-beauty': 1.5 } },
      { title: '濃一點才過癮！', desc: '奶茶、咖啡，不夠濃郁怎麼行？', points: { 'roasted-oolong': 1.5, black: 1.5 } },
      { title: '選擇困難症本人。', desc: '今天喝什麼，全看當下的心情。', points: {} }
    ] },
    { id: 'avoid', text: '喝到一杯踩雷的飲料，什麼最讓你崩潰？', options: [
      { title: '苦到懷疑人生。', desc: '我是來喝飲料的，不是來修行的。', points: {}, tag: 'avoidBitter', tip: '不喜歡苦味的你，可以從較淡的茶湯開始，慢慢找到喜歡的濃度。' },
      { title: '嘴巴乾到想喝水。', desc: '喝飲料怎麼越喝越渴？', points: {}, tag: 'avoidAstringent', tip: '喜歡順口的你，不妨從浸泡時間較短的茶湯開始，享受柔和的飲用感受。' },
      { title: '香到像在喝香水。', desc: '拜託，香味可以低調一點嗎？', points: {}, tip: '選擇香氣淡雅的茶款，讓若有似無的茶香陪伴你的日常。' },
      { title: '淡到像在喝水。', desc: '我的飲料是不是忘了加靈魂？', points: {}, tip: '喜歡風味鮮明的你，可以探索茶味較濃醇、香氣較有層次的茶款。' },
      { title: '我的嘴很好養。', desc: '基本上什麼都能接受。', points: {}, tip: '不妨多嘗試不同風味的茶，說不定每次都能發現新的驚喜。' }
    ] },
    { id: 'aroma', text: '哪一種香氣會讓你忍不住深吸一口氣？', options: [
      { title: '大自然的味道', desc: '好像瞬間走進森林，整個人都清醒了。', points: { green: 3.5 } },
      { title: '淡淡的花香', desc: '不必太高調，若有似無最迷人。', points: { pouchong: 3.5 } },
      { title: '清甜的花果香', desc: '光是聞到，心情就自動加十分。', points: { 'light-oolong': 3.5 } },
      { title: '蜂蜜與熟水果香', desc: '還沒吃到，幸福感就先來報到了。', points: { 'oriental-beauty': 3.5 } },
      { title: '麵包與烤堅果香', desc: '路過麵包店，雙腳會自動走進去。', points: { 'roasted-oolong': 3.5 } },
      { title: '黑糖與麥芽香', desc: '是那種光聞就覺得被療癒的味道。', points: { black: 3.5 } },
      { title: '我的鼻子很隨和', desc: '聞起來舒服就好。', points: {} }
    ] },
    { id: 'after', text: '和朋友吃飽喝足後，來杯飲料，你最想要？', options: [
      { title: '一口清爽，解除油膩封印！', desc: '喝完彷彿嘴巴重新開機。', points: { green: 1.5, pouchong: 1.5 } },
      { title: '喝完還甜甜的！', desc: '明明喝完了，嘴巴還在偷偷享受。', points: { 'light-oolong': 1.5, 'oriental-beauty': 1.5 } },
      { title: '濃郁到讓人意猶未盡！', desc: '最後一口喝完，還想再來一杯。', points: { 'roasted-oolong': 1.5, black: 1.5 } }
    ] },
    { id: 'explore', text: '朋友發現一家新開的飲料店，你會？', options: [
      { title: '安全牌萬歲！', desc: '再多新品，也比不上我熟悉的老朋友。', points: {}, tip: '從熟悉的風味開始，慢慢探索自己喜歡的茶，每一次相聚都是新的發現。' },
      { title: '招牌新品給我來一杯！', desc: '人生就是要勇於踩雷，啊不，是勇於嘗鮮。', points: {}, tip: '下次茶聚，不妨挑戰一款沒喝過的茶，和朋友一起發現意想不到的驚喜！' },
      { title: '大家點不一樣的！', desc: '一人買一杯，我就能喝到所有口味。', points: {}, tip: '邀請朋友各帶一款茶，交換品味、分享感受，讓一場茶聚擁有更多風味。' }
    ] },
    { id: 'sweet', text: '店員問你「甜度怎麼調？」你的標準回答是？', options: [
      { title: '無糖！', desc: '我就愛它原本的樣子。', points: {}, tip: '不加糖也能感受茶葉豐富的香氣與滋味，試著細細品味茶的本來面貌吧！' },
      { title: '微糖就好！', desc: '生活已經夠甜了。', points: {}, tip: '不妨探索茶葉自然的清甜香氣，感受不同於加糖飲料的風味。' },
      { title: '半糖以上！', desc: '今天的快樂就靠這杯了。', points: {}, tip: '可以從自己喜歡的飲茶方式開始，再慢慢探索原味茶中的花香、果香與蜜香。' },
      { title: '看喝什麼啊！', desc: '每杯飲料都有它的命定甜度。', points: {}, tip: '試著搭配不同茶款、飲用溫度及沖泡方式，找到最適合自己的那杯茶。' }
    ] }
  ];
  const AVOID = 1, AROMA = 2, AFTER = 3, EXPLORE = 4, SWEET = 5;

  const CARDS = {
    green: { short: '綠茶', title: '清爽系人間小清新', keywords: ['清新', '爽口', '草葉香'], slogan: '生活不必太複雜，清清爽爽剛剛好。',
      intro: '你喜歡簡單、清新、沒有太多負擔的味道。帶有自然草葉清香與清爽口感的綠茶，適合成為你的日常茶飲。無論是餐後小聚，還是和朋友閒聊，都能自在享受。' },
    pouchong: { short: '包種茶', title: '不動聲色的花香控', keywords: ['清雅', '花香', '輕盈'], slogan: '不必高調登場，自有淡淡芬芳。',
      intro: '比起強烈的味道，你更容易被細緻淡雅的香氣吸引。包種茶清雅的花香與輕盈的口感，適合悠閒的午後，陪伴你和朋友享受自在而舒服的相聚時光。' },
    'light-oolong': { short: '清香烏龍', title: '低調耐喝的回甘派', keywords: ['清香', '甘甜', '圓潤'], slogan: '好味道不急著表現，慢慢喝才懂。',
      intro: '你偏好清新又有層次的味道，喜歡喝完後仍留在嘴裡的細緻香氣與甘甜。清香烏龍兼具清雅茶香與豐富餘韻，是適合與朋友慢慢品味的茶聚好夥伴。' },
    'roasted-oolong': { short: '焙香烏龍', title: '烘焙香氣的重度愛好者', keywords: ['焙香', '溫暖', '醇厚'], slogan: '一口暖香，療癒生活中的大小事。',
      intro: '剛出爐的麵包、烤堅果般的溫暖香氣，總是特別讓你心動。焙香烏龍醇厚且富有層次的風味，適合在放鬆的時刻，和朋友坐下來慢慢聊、慢慢喝。' },
    'oriental-beauty': { short: '東方美人', title: '自帶蜜香的甜心派', keywords: ['蜜香', '熟果', '香甜'], slogan: '幸福不必加糖，香氣就能讓人心動。',
      intro: '花果香與蜂蜜般的甜香特別容易吸引你。東方美人獨特的蜜香及成熟果香，讓每一口茶都多了一份驚喜。很適合帶到朋友的下午茶聚會，分享自然茶香的迷人之處。' },
    black: { short: '紅茶', title: '濃醇風味的享樂主義者', keywords: ['醇厚', '甜香', '溫潤'], slogan: '人生值得細細享受，喝茶當然也一樣。',
      intro: '你喜歡風味鮮明、濃郁且富有滿足感的飲品。紅茶溫潤醇厚的茶味與多樣的香氣，無論搭配甜點、午後小聚或獨自享受，都能為日常增添一點儀式感。' }
  };

  function emptyState() {
    return { answers: QUESTIONS.map(() => null), tieChoice: null };
  }
  const complete = state => state.answers.length === QUESTIONS.length && state.answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < QUESTIONS[i].options.length);
  const optionOf = (state, i) => Number.isInteger(state.answers[i]) ? QUESTIONS[i].options[state.answers[i]] : null;

  // Every point source: { id, points }.
  function contributions(state) {
    const list = [];
    state.answers.forEach((answer, i) => {
      const option = optionOf(state, i);
      if (!option) return;
      for (const [id, points] of Object.entries(option.points)) list.push({ id, points });
    });
    return list;
  }

  // 計分 → 最高分 → 同分時依序看 Q3、Q4（V2 結果判斷規則）→ 仍有多個就由使用者在 choices 中選。
  function score(state) {
    const totals = Object.fromEntries(SYSTEMS.map(id => [id, 0]));
    for (const { id, points } of contributions(state)) totals[id] += points;
    // 分數都是 0.5 的倍數，換成整數比較，避免浮點誤差。
    const key = id => Math.round(totals[id] * 2);
    const max = Math.max(...SYSTEMS.map(key));
    const top = SYSTEMS.filter(id => key(id) === max);
    let choices = top;
    if (choices.length > 1) {
      const q3 = choices.filter(id => optionOf(state, AROMA)?.points[id]);
      if (q3.length) choices = q3;
    }
    if (choices.length > 1) {
      const q4 = choices.filter(id => optionOf(state, AFTER)?.points[id]);
      if (q4.length) choices = q4;
    }
    const system = choices.length === 1 ? choices[0] : (choices.includes(state.tieChoice) ? state.tieChoice : null);
    return { totals, top, choices, system };
  }

  // 結果卡的三段建議（Q2、Q6、Q5）與 Q2 的怕苦、怕澀標示。
  function tips(state) {
    return { taste: optionOf(state, AVOID)?.tip || '', daily: optionOf(state, SWEET)?.tip || '', next: optionOf(state, EXPLORE)?.tip || '' };
  }
  function avoids(state) {
    const tag = optionOf(state, AVOID)?.tag;
    return { bitter: tag === 'avoidBitter', astringent: tag === 'avoidAstringent' };
  }

  function shareText(systemId) {
    const card = CARDS[systemId];
    return `我的命定茶：${card.short}｜${card.title}\n${card.slogan}\n下次一起，以茶會友！`;
  }

  // 代碼：版本 2 + 6 題答案 + 同分選擇（0 = 無，1～6 = 茶系），共 8 位數字。
  const VERSION = '2';
  function encode(state) {
    if (!complete(state)) throw new Error('尚未完成作答');
    const tie = state.tieChoice ? SYSTEMS.indexOf(state.tieChoice) + 1 : 0;
    return VERSION + state.answers.join('') + tie;
  }

  function decode(code) {
    const fail = { ok: false };
    if (typeof code !== 'string' || !/^\d{8}$/.test(code) || code[0] !== VERSION) return fail;
    const digits = code.split('').map(Number);
    const answers = digits.slice(1, 7), tie = digits[7];
    if (!answers.every((a, i) => a < QUESTIONS[i].options.length) || tie > SYSTEMS.length) return fail;
    const state = { answers, tieChoice: tie ? SYSTEMS[tie - 1] : null };
    const { choices } = score({ ...state, tieChoice: null });
    // 同分選擇只在真的需要使用者選時才有效，而且必須是候選茶系之一。
    if (choices.length > 1 ? !choices.includes(state.tieChoice) : state.tieChoice !== null) return fail;
    return { ok: true, state };
  }

  root.TeaQuiz = { SYSTEMS, QUESTIONS, CARDS, emptyState, contributions, score, tips, avoids, shareText, encode, decode };
})(globalThis);
