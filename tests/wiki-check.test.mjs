import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkWiki } from '../scripts/wiki-check.mjs';
import { makeProject } from './helpers.mjs';

test('fixture wiki passes; missing raw/ and log links are only warnings', () => {
  const result = checkWiki(makeProject());
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.some(w => w.includes('raw/')));
  assert.ok(result.warnings.some(w => w.startsWith('log:') && w.includes('gone.md')));
});

test('broken relative link fails and names page and link', () => {
  const dir = makeProject({ 'wiki/tea-types/concept-b.md': t => t.replace('../styles/concept-a.md', '../styles/missing.md') });
  const { ok, errors } = checkWiki(dir);
  assert.equal(ok, false);
  assert.ok(errors.some(e => e.includes('concept-b') && e.includes('missing.md')), errors.join('\n'));
});

test('duplicate id fails and names both files', () => {
  const dir = makeProject();
  fs.mkdirSync(path.join(dir, 'wiki/origins'), { recursive: true });
  fs.copyFileSync(path.join(dir, 'wiki/tea-types/concept-b.md'), path.join(dir, 'wiki/origins/concept-b.md'));
  const { errors } = checkWiki(dir);
  assert.ok(errors.some(e => e.includes('ID 重複') && e.includes('origins') && e.includes('tea-types')), errors.join('\n'));
});

test('published page linking to a draft fails', () => {
  const dir = makeProject({ 'wiki/tea-types/concept-b.md': t => t + '\n另見 [草稿 C](../syntheses/draft-c.md)。\n' });
  const { errors } = checkWiki(dir);
  assert.ok(errors.some(e => e.includes('concept-b') && e.includes('draft-c')), errors.join('\n'));
});

test('page missing from index fails', () => {
  const dir = makeProject({ 'wiki/index.md': t => t.replace(/^- \[概念 B\].*\n/m, '') });
  const { errors } = checkWiki(dir);
  assert.ok(errors.some(e => e.includes('concept-b') && e.includes('索引漏頁')), errors.join('\n'));
});
