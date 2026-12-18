// Tea data in index.html must stay consistent with config/tea-systems.json and the original 10 teas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { regionNotice } from '../scripts/build-wiki-data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const systems = JSON.parse(fs.readFileSync(path.join(root, 'config/tea-systems.json'), 'utf8'));
const original = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/original-teas.json'), 'utf8'));

// Evaluate a pure data literal taken from index.html (no DOM, no other code).
function literal(pattern, name) {
  const match = html.match(pattern);
  assert.ok(match, `index.html 中找不到 ${name}`);
  // JSON round-trip turns objects from the vm realm into plain objects of this realm for deepEqual.
  return JSON.parse(JSON.stringify(vm.runInNewContext('(' + match[1] + ')')));
}
const teas = literal(/const teas=(\[[^]*?\n\]);/, 'const teas');
const systemIds = systems.map(s => s.id);
const originalIds = original.map(t => t.id);
const added = teas.filter(t => !originalIds.includes(t.id));
const AREAS = ['南投', '名間', '竹山', '鹿谷', '水里', '魚池', '信義', '仁愛'];
const isUrl = v => typeof v === 'string' && /^https?:\/\//.test(v);

test('original 10 teas keep every original field value', () => {
  for (const before of original) {
    const now = teas.find(t => t.id === before.id);
    assert.ok(now, `缺少 ${before.id}`);
    for (const [key, value] of Object.entries(before)) assert.deepEqual(now[key], value, `${before.id}.${key} 被修改`);
  }
});

test('every tea has a valid system and a basis', () => {
  for (const t of teas) {
    assert.ok(systemIds.includes(t.system), `${t.id} 的茶系 id 無效：${t.system}`);
    assert.ok(isUrl(t.systemBasis?.url) && t.systemBasis?.note?.trim(), `${t.id} 缺茶系依據`);
  }
});

test('every tea is in one of the eight Nantou townships', () => {
  for (const t of teas) assert.ok(AREAS.includes(t.area), `${t.id} 產區不在南投八個茶鄉：${t.area}`);
});

test('added teas have trial scores 1-5 with a basis for each', () => {
  for (const t of added) {
    assert.equal(t.scoreKind, 'trial', `${t.id} 未標示為試作分數`);
    for (const key of ['bitterness', 'astringency', 'aroma', 'aftertaste']) {
      assert.ok(Number.isInteger(t[key]) && t[key] >= 1 && t[key] <= 5, `${t.id}.${key} 不是 1～5 的整數`);
      assert.ok(typeof t.scoreBasis?.[key] === 'string' && t.scoreBasis[key].trim(), `${t.id}.${key} 缺分數依據`);
    }
  }
});

test('added teas can be found by name and tea group', () => {
  const aliases = literal(/const teaReferenceAliases=(\{[^]*?\n\});/, 'teaReferenceAliases');
  const groups = literal(/teaGroups:(\[[^]*?\n {2}\]),/, 'teaGroups');
  for (const t of added) {
    assert.ok(aliases[t.id]?.length, `${t.id} 沒有茶名別稱`);
    assert.ok(groups.some(g => g.name !== '其他茶類' && g.teaIds.includes(t.id)), `${t.id} 不在任何茶類群組`);
  }
});

test('teaSystemNotices in index.html equals notices generated from config', () => {
  const notices = literal(/const teaSystemNotices=(\{[^]*?\});/, 'teaSystemNotices');
  const expected = Object.fromEntries(systems.filter(s => regionNotice(s)).map(s => [s.id, regionNotice(s)]));
  assert.deepEqual(notices, expected);
});

test('citySpots covers exactly the regions with valid coordinates and icons', () => {
  const regions = literal(/const regions=(\[[^]*?\n\]);/, 'const regions');
  const spots = literal(/const citySpots=(\{[^]*?\n\});/, 'const citySpots');
  assert.deepEqual(Object.keys(spots).sort(), regions.map(r => r.name).sort());
  const ICONS = ['pavilion', 'field', 'mountain-mist', 'house-cup', 'lake-cup', 'mountain-twin', 'mountain-high'];
  for (const [name, s] of Object.entries(spots)) {
    for (const k of ['x', 'y']) assert.ok(Number.isFinite(s[k]) && s[k] >= 5 && s[k] <= 95, `${name}.${k} 超出 5～95`);
    assert.ok(ICONS.includes(s.icon), `${name} 圖形類型無效：${s.icon}`);
  }
});
