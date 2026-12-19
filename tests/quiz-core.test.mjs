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
// Answers by option letter, e.g. make('CADCCB') = Q1C Q2A Q3D Q4C Q5C Q6B.
const make = (letters, tieChoice = null) => ({ answers: [...letters].map(l => l.charCodeAt(0) - 65), tieChoice });

// Every combination of the three scored questions (Q1, Q3, Q4); other answers fixed to A.
function* scoredCombos() {
  const [q1, q3, q4] = [0, 2, 3].map(i => Q.QUESTIONS[i].options.length);
  for (let a = 0; a < q1; a++) for (let c = 0; c < q3; c++) for (let d = 0; d < q4; d++) yield [a, 0, c, d, 0, 0];
}

test('six questions; every option has a title and a description, and only awards points to valid systems', () => {
  assert.equal(Q.QUESTIONS.length, 6);
  for (const q of Q.QUESTIONS) for (const o of q.options) {
    assert.ok(o.title && o.desc, `${q.id}: ${o.title}`);
    for (const id of Object.keys(o.points)) assert.ok(Q.SYSTEMS.includes(id), `${q.id}: ${id}`);
  }
  for (const i of [1, 4, 5]) for (const o of Q.QUESTIONS[i].options) assert.deepEqual(plain(o.points), {}, `Q${i + 1} must not score`);
  for (const id of Q.SYSTEMS) {
    const card = Q.CARDS[id];
    assert.ok(card.short && card.title && card.slogan && card.intro, id);
    assert.equal(card.keywords.length, 3, id);
  }
});

test('weights: Q1 and Q4 give 1.5, Q3 gives 3.5', () => {
  for (const i of [0, 3]) for (const o of Q.QUESTIONS[i].options) for (const p of Object.values(o.points)) assert.equal(p, 1.5);
  for (const o of Q.QUESTIONS[2].options) for (const p of Object.values(o.points)) assert.equal(p, 3.5);
});

test('same input always gives the same result', () => {
  assert.deepEqual(plain(Q.score(make('BADBCB'))), plain(Q.score(make('BADBCB'))));
});

test('Q2, Q5 and Q6 never change the result', () => {
  for (const base of scoredCombos()) {
    const expected = plain(Q.score({ answers: base, tieChoice: null }));
    for (const [i, n] of [[1, 5], [4, 3], [5, 4]]) for (let o = 0; o < n; o++) {
      const answers = [...base]; answers[i] = o;
      assert.deepEqual(plain(Q.score({ answers, tieChoice: null })), expected);
    }
  }
});

test('the Q3 aroma wins whenever one is chosen', () => {
  assert.equal(Q.score(make('CADCAA')).system, 'oriental-beauty'); // Q1、Q4 都選「濃」，Q3 選蜂蜜
  for (const answers of scoredCombos()) {
    const aroma = Object.keys(Q.QUESTIONS[2].options[answers[2]].points)[0];
    if (aroma) assert.equal(Q.score({ answers, tieChoice: null }).system, aroma, answers.join(''));
  }
});

test('ties: Q4 narrows the choices; the user picks among what remains', () => {
  const tie = make('DAGAAA');
  assert.deepEqual(plain(Q.score(tie).choices), ['green', 'pouchong']);
  assert.equal(Q.score(tie).system, null);
  assert.equal(Q.score({ ...tie, tieChoice: 'pouchong' }).system, 'pouchong');
  assert.equal(Q.score({ ...tie, tieChoice: 'black' }).system, null, 'a choice outside the candidates is ignored');

  const four = Q.score(make('AAGCAA'));
  assert.deepEqual(plain(four.top), ['green', 'light-oolong', 'roasted-oolong', 'black']);
  assert.deepEqual(plain(four.choices), ['roasted-oolong', 'black']);
});

test('all six systems appear across every scored combination; exactly 8 need a user choice', () => {
  const seen = new Set();
  let choices = 0;
  for (const answers of scoredCombos()) {
    const result = Q.score({ answers, tieChoice: null });
    if (result.system) seen.add(result.system);
    else { choices++; assert.equal(Q.QUESTIONS[2].options[answers[2]].title, '我的鼻子很隨和'); }
  }
  assert.deepEqual([...seen].sort(), [...Q.SYSTEMS].sort());
  assert.equal(choices, 8);
});

test('tips and avoids follow Q2, Q5 and Q6', () => {
  const s = make('BADBCB');
  const t = Q.tips(s);
  assert.equal(t.taste, Q.QUESTIONS[1].options[0].tip);
  assert.equal(t.next, Q.QUESTIONS[4].options[2].tip);
  assert.equal(t.daily, Q.QUESTIONS[5].options[1].tip);
  assert.deepEqual(plain(Q.avoids(s)), { bitter: true, astringent: false });
  assert.deepEqual(plain(Q.avoids(make('BBDBCB'))), { bitter: false, astringent: true });
  assert.deepEqual(plain(Q.avoids(make('BEDBCB'))), { bitter: false, astringent: false });
});

test('share text has the short name, card title, slogan and closing line', () => {
  assert.equal(Q.shareText('oriental-beauty'), '我的命定茶：東方美人｜自帶蜜香的甜心派\n幸福不必加糖，香氣就能讓人心動。\n下次一起，以茶會友！');
});

test('encode/decode round-trips, including the tie choice', () => {
  for (const s of [make('BADBCB'), make('DAGAAA', 'pouchong'), make('AAGCAA', 'black')]) {
    const code = Q.encode(s);
    assert.match(code, /^2\d{7}$/);
    const back = Q.decode(code);
    assert.ok(back.ok, code);
    assert.deepEqual(plain(back.state), plain(s));
  }
  assert.throws(() => Q.encode(Q.emptyState()));
});

test('invalid codes are rejected, including version 1 codes', () => {
  for (const code of ['xyz', '', '2003', '200300000', '27000000', '20000000'.replace(/.$/, '9'), '100000000000', '10221010000' + '0'])
    assert.equal(Q.decode(code).ok, false, code);
  assert.equal(Q.decode('2' + '306000' + '0').ok, false, 'a tie that needs a choice must carry one');
  assert.equal(Q.decode('2' + '306000' + '6').ok, false, 'the choice must be one of the candidates');
  assert.equal(Q.decode('2' + '306000' + '1').ok, true);
  assert.equal(Q.decode('2' + '103100' + '1').ok, false, 'no choice is allowed when there is no tie');
});
