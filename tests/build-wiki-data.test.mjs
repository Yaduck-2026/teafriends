import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWikiData } from '../scripts/build-wiki-data.mjs';
import { makeProject } from './helpers.mjs';

const build = edits => buildWikiData(makeProject(edits)).data;
const page = (data, id) => data.pages.find(p => p.id === id);

test('only publishable pages are output', () => {
  const ids = build().pages.map(p => p.id).sort();
  assert.deepEqual(ids, ['concept-a', 'concept-b', 'src-a']);
});

test('user-message sources and synthesis without evidence level are excluded', () => {
  const data = build({ 'wiki/sources/src-a.md': t => t.replace('"official"', '"user-message"') });
  assert.equal(page(data, 'src-a'), undefined);
});

test('every page has the specified fields', () => {
  for (const p of build().pages) {
    for (const key of ['id', 'kind', 'title', 'summary', 'categoryId', 'aliases', 'updated', 'sources', 'related', 'html', 'sections']) assert.ok(key in p, `${p.id} missing ${key}`);
  }
  assert.deepEqual(page(build(), 'concept-a').aliases, ['別名 A']);
});

test('maintenance notes are removed', () => {
  const a = page(build(), 'concept-a');
  assert.ok(!a.html.includes('維護註記') && !a.html.includes('內部維護資訊'));
  assert.ok(!a.sections.some(s => s.heading === '維護註記'));
});

test('internal links become #wiki/<id>; links to non-public pages and raw/ keep only the label', () => {
  const data = build();
  const a = page(data, 'concept-a');
  assert.ok(a.html.includes('href="#wiki/concept-b"'));
  assert.ok(a.html.includes('href="#wiki/src-a"'));
  assert.ok(!a.html.includes('index.md') && a.html.includes('回到 索引。'));
  assert.ok(a.html.includes('href="https://www.tres.gov.tw/" target="_blank" rel="noopener noreferrer"'));
  const src = page(data, 'src-a');
  assert.ok(!src.html.includes('raw/') && src.html.includes('<li>本地定位紀錄</li>'));
});

test('raw HTML in content is escaped', () => {
  const a = page(build(), 'concept-a');
  assert.ok(!a.html.includes('<script>'));
  assert.ok(a.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('sections follow ## headings with plain text', () => {
  const a = page(build(), 'concept-a');
  assert.deepEqual(a.sections.map(s => s.heading), ['第一段', '第二段', '第三段']);
  assert.equal(a.sections[0].text, '這段有 粗體 和 概念 B 的連結，依據：src-a。');
  assert.ok(a.sections[1].text.includes('香氣 焙香') && !a.sections[1].text.includes('|') && !a.sections[1].text.includes('---'));
});

test('a failing structure check stops the build', () => {
  const dir = makeProject({ 'wiki/tea-types/concept-b.md': t => t.replace('../styles/concept-a.md', '../styles/missing.md') });
  assert.throws(() => buildWikiData(dir), /missing\.md/);
});

test('draft pages are never output, even if published pages exist around them', () => {
  const data = build();
  assert.ok(!JSON.stringify(data).includes('草稿內容不得公開'));
});

// --- tea systems -------------------------------------------------------------
const editSystems = edit => ({ 'config/tea-systems.json': t => JSON.stringify(edit(JSON.parse(t))) });
const system = (data, id) => data.teaSystems.find(s => s.id === id);

test('six tea systems are output with region fields', () => {
  const data = build();
  assert.deepEqual(data.teaSystems.map(s => s.id), ['green', 'pouchong', 'light-oolong', 'roasted-oolong', 'oriental-beauty', 'black']);
  for (const s of data.teaSystems) for (const key of ['id', 'name', 'flavors', 'basisUrl', 'mainRegions', 'regionNotice', 'readings']) assert.ok(key in s, `${s.id} missing ${key}`);
});

test('published and draft readings mixed: only published are output, with titles', () => {
  assert.deepEqual(system(build(), 'light-oolong').readings, [{ id: 'concept-a', title: '概念 A' }, { id: 'concept-b', title: '概念 B' }]);
});

test('reading id that does not exist fails and names system and id', () => {
  const dir = makeProject(editSystems(s => { s[0].wikiIds = ['no-such-page']; return s; }));
  assert.throws(() => buildWikiData(dir), /green.*no-such-page/);
});

test('more than 3 readings fails', () => {
  const dir = makeProject(editSystems(s => { s[0].wikiIds = ['concept-a', 'concept-b', 'src-a', 'draft-c']; return s; }));
  assert.throws(() => buildWikiData(dir), /green.*1～3/);
});

test('only draft readings: build succeeds with a warning and empty readings', () => {
  const { data, warnings } = buildWikiData(makeProject(editSystems(s => { s[0].wikiIds = ['draft-c']; return s; })));
  assert.deepEqual(system(data, 'green').readings, []);
  assert.ok(warnings.some(w => w.includes('green')));
});

test('missing region basis fails', () => {
  const dir = makeProject(editSystems(s => { delete s[4].regionBasisUrl; return s; }));
  assert.throws(() => buildWikiData(dir), /oriental-beauty.*主要產區依據/);
});

test('region notice format: shown only when Nantou is not a main region', () => {
  const data = build();
  assert.equal(system(data, 'oriental-beauty').regionNotice, '南投非主要產區，目前主要產區為新竹、苗栗。');
  assert.equal(system(data, 'light-oolong').regionNotice, null);
});

test('wrong number of systems fails', () => {
  const dir = makeProject(editSystems(s => s.slice(0, 5)));
  assert.throws(() => buildWikiData(dir), /六個/);
});
