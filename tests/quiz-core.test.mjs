import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'assets/js/quiz-core.js'), 'utf8'), context);
const Q = context.TeaQuiz;
const plain = value => JSON.parse(JSON.stringify(value));
const make = (answers, corrections = {}, tieChoice = null) => ({ answers, corrections: { bitter: 0, astringent: 0, aroma: 0, body: 0, ...corrections }, tieChoice });

// Every complete answer combination (no corrections).
function* allAnswers(i = 0, prefix = []) {
  if (i === Q.QUESTIONS.length) { yield prefix; return; }
  for (let o = 0; o < Q.QUESTIONS[i].options.length; o++) yield* allAnswers(i + 1, [...prefix, o]);
}

test('every option and correction only awards points to valid tea systems', () => {
  for (const q of Q.QUESTIONS) for (const o of q.options) for (const id of Object.keys(o.points)) assert.ok(Q.SYSTEMS.includes(id), `${q.id}: ${id}`);
  for (const o of Q.CORRECTIONS.aroma.options.slice(1)) assert.ok(o.system === null || Q.SYSTEMS.includes(o.system));
  for (const o of Q.CORRECTIONS.body.options.slice(1)) for (const id of Object.keys(o.points)) assert.ok(Q.SYSTEMS.includes(id));
  assert.equal(Q.QUESTIONS.length, 6);
  for (const id of Q.SYSTEMS) assert.ok(Q.INTROS[id] && Q.TIE_LABELS[id], id);
});

test('same input always gives the same result', () => {
  const s = make([2, 0, 5, 2, 1, 2]);
  assert.deepEqual(plain(Q.score(s)), plain(Q.score(make([2, 0, 5, 2, 1, 2]))));
  assert.equal(Q.score(s).system, 'roasted-oolong');
});

test('aroma correction replaces Q3 points with a higher weight', () => {
  const base = make([1, 3, 1, 1, 0, 1]); // 清雅花香 → 包種
  assert.equal(Q.score(base).system, 'pouchong');
  const corrected = make([1, 3, 1, 1, 0, 1], { aroma: 6 }); // 改選焙香
  const r = Q.score(corrected);
  assert.equal(r.system, 'roasted-oolong');
  assert.equal(r.totals.pouchong, Q.score(base).totals.pouchong - 3, 'Q3 的加分要被移除');
  assert.ok(!Q.contributions(corrected).some(c => c.reason.includes('像清雅的花香')));
});

test('"都可以" removes Q3 points without adding any', () => {
  const r = Q.score(make([1, 3, 1, 1, 0, 1], { aroma: 7 }));
  assert.equal(r.totals.pouchong, Q.score(make([1, 3, 1, 1, 0, 1])).totals.pouchong - 3);
});

test('body correction replaces Q1 points', () => {
  const s = make([2, 3, 6, 1, 0, 1], { body: 1 }); // Q1 厚實 → 改成清爽
  assert.ok(!Q.contributions(s).some(c => c.reason.includes('慢慢喝出厚度')));
  assert.ok(Q.contributions(s).some(c => c.reason.includes('確認時選了「清爽」')));
  assert.equal(Q.tags(s).find(t => t.key === 'body').source, 'explicit');
});

test('bitterness and astringency corrections never change the result', () => {
  for (const answers of [[0, 0, 0, 0, 0, 0], [2, 1, 5, 2, 1, 3], [1, 2, 3, 1, 2, 2]]) {
    const base = plain(Q.score(make(answers)).totals);
    for (const bitter of [1, 2]) for (const astringent of [1, 2]) assert.deepEqual(plain(Q.score(make(answers, { bitter, astringent })).totals), base);
  }
});

test('tags: explicit corrections override inferred values, no field is filled with a default', () => {
  const inferred = Q.tags(make([0, 0, 1, 0, 0, 0]));
  assert.deepEqual(plain(inferred.map(t => [t.key, t.source])), [['body', 'inferred'], ['aroma', 'inferred'], ['bitter', 'inferred']]);
  const corrected = Q.tags(make([0, 0, 1, 0, 0, 0], { bitter: 2, aroma: 6 }));
  assert.equal(corrected.find(t => t.key === 'bitter').label, '不怕苦');
  assert.equal(corrected.find(t => t.key === 'aroma').label, '喜歡焙香');
  assert.ok(!Q.tags(make([1, 3, 6, 1, 0, 0])).some(t => t.key === 'astringent' || t.key === 'bitter'));
});

test('ties return the tied systems; a tie choice among them resolves the result', () => {
  const tiedAnswers = [...allAnswers()].find(a => Q.score(make(a)).tied);
  assert.ok(tiedAnswers, '至少要有一組同分');
  const r = Q.score(make(tiedAnswers));
  assert.equal(r.system, null);
  assert.ok(r.top.length >= 2);
  assert.equal(Q.score(make(tiedAnswers, {}, r.top[1])).system, r.top[1]);
  const outsider = Q.SYSTEMS.find(id => !r.top.includes(id));
  assert.equal(Q.score(make(tiedAnswers, {}, outsider)).system, null);
});

test('encode/decode round-trips, including corrections and tie choice', () => {
  const tiedAnswers = [...allAnswers()].find(a => Q.score(make(a)).tied);
  const top = Q.score(make(tiedAnswers)).top;
  for (const s of [make([2, 0, 5, 2, 1, 2]), make([1, 2, 3, 0, 2, 1], { bitter: 1, astringent: 2, aroma: 4, body: 2 }), make(tiedAnswers, {}, top[0])]) {
    const code = Q.encode(s);
    assert.match(code, /^\d{12}$/);
    const decoded = Q.decode(code);
    assert.equal(decoded.ok, true, code);
    assert.deepEqual(plain(decoded.state), plain(s));
    assert.equal(Q.score(decoded.state).system, Q.score(s).system);
  }
  assert.throws(() => Q.encode(make([0, 0, null, 0, 0, 0])));
});

test('invalid codes are rejected', () => {
  const tiedAnswers = [...allAnswers()].find(a => Q.score(make(a)).tied);
  const top = Q.score(make(tiedAnswers)).top;
  const outsider = Q.SYSTEMS.indexOf(Q.SYSTEMS.find(id => !top.includes(id))) + 1;
  const tiedBase = '1' + tiedAnswers.join('') + '0000';
  const notTied = '1' + [2, 0, 5, 2, 1, 2].join('') + '0000';
  for (const code of ['xyz', '', '12052120000', '1205212000000', '220521200000', '130521200000', '120591200000', '120521230000', '120521209000', '120521200030', notTied + '1', tiedBase + '0', tiedBase + outsider, tiedBase + '7']) {
    assert.equal(Q.decode(code).ok, false, code);
  }
});

test('explain lists at most 3 reasons, all of which add points to the result', () => {
  for (const answers of [[2, 0, 5, 2, 1, 2], [1, 2, 1, 1, 0, 1], [0, 3, 0, 0, 2, 0]]) {
    const s = make(answers);
    const system = Q.score(s).system || Q.score(s).top[0];
    const reasons = Q.explain(s, system);
    assert.ok(reasons.length >= 1 && reasons.length <= 3);
    const valid = new Set(Q.contributions(s).filter(c => c.id === system).map(c => c.reason));
    for (const reason of reasons) assert.ok(valid.has(reason), reason);
  }
});

test('all six systems appear across every answer combination; tie rate stays low', () => {
  const counts = Object.fromEntries(Q.SYSTEMS.map(id => [id, 0]));
  let total = 0, ties = 0;
  for (const answers of allAnswers()) {
    total++;
    const r = Q.score(make(answers));
    if (r.tied) ties++; else counts[r.system]++;
  }
  for (const id of Q.SYSTEMS) assert.ok(counts[id] > 0, `${id} 從未出現`);
  assert.ok(ties / total < 0.1, `同分比例 ${(ties / total * 100).toFixed(1)}%`);
  test.diagnostic?.(JSON.stringify({ total, ties, counts }));
});
