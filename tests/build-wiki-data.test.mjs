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
