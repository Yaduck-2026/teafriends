// Ported from tea-name-wiki scripts/check.mjs.
// teafriends differences: raw/ originals, raw/manifest.json and docs/legacy are not imported, so
// raw hashes are not verified and missing raw/ links are skipped (summarised as one warning);
// the append-only log may keep links to files that were not imported (warnings, not errors);
// categories come from config/wiki-categories.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root as defaultRoot, listMarkdown, readPage } from './wiki-lib.mjs';

export function checkWiki(root = defaultRoot) {
  const errors = [], warnings = [];
  const fail = message => errors.push(message);
  const pages = [];
  for (const file of listMarkdown(path.join(root, 'wiki'))) {
    try { pages.push(readPage(file)); } catch (e) { fail(e.message); }
  }
  const ids = new Map(), files = new Map(pages.map(p => [path.resolve(p.file), p]));
  const categories = JSON.parse(fs.readFileSync(path.join(root, 'config/wiki-categories.json'), 'utf8')).map(c => c.id);
  const kinds = ['concept', 'tea-name', 'source', 'synthesis', 'overview', 'index', 'log'];
  let skippedRawLinks = 0;
  for (const p of pages) {
    const m = p.meta, name = path.relative(root, p.file);
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(m.id ?? '') || path.basename(p.file, '.md') !== m.id) fail(`${name}: ID／檔名不符`);
    if (ids.has(m.id)) fail(`${name}: ID 重複 ${m.id}（另見 ${path.relative(root, ids.get(m.id).file)}）`);
    else ids.set(m.id, p);
    if (!kinds.includes(m.kind) || !['draft', 'review', 'published'].includes(m.status)) fail(`${name}: kind／status 不合法`);
    for (const k of ['title', 'summary', 'provenance']) if (typeof m[k] !== 'string' || !m[k].trim()) fail(`${name}: 缺 ${k}`);
    for (const k of ['sources', 'related']) {
      if (!Array.isArray(m[k]) || !m[k].every(x => typeof x === 'string') || new Set(m[k]).size !== m[k].length) fail(`${name}: ${k} 須為不重複字串陣列`);
    }
    if (m.kind === 'concept' && !categories.includes(m.categoryId)) fail(`${name}: 不合法分類`);
    if (m.status === 'published') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(m.updated ?? '') || !Number.isFinite(Date.parse(m.updated + 'T00:00:00Z')) || new Date(m.updated + 'T00:00:00Z').toISOString().slice(0, 10) !== m.updated) fail(`${name}: 日期不合法`);
      if (/待填|REPLACE|replace-topic|replace-source/.test(p.text)) fail(`${name}: 仍有佔位文字`);
      if (['concept', 'tea-name'].includes(m.kind) && !m.sources?.length) fail(`${name}: 缺來源`);
    }
  }

  const incoming = new Map(pages.map(p => [p.meta.id, 0]));
  const index = ids.get('index');
  const indexed = new Set();
  for (const p of pages) {
    const m = p.meta, linkedIds = new Set();
    for (const id of [...(Array.isArray(m.sources) ? m.sources : []), ...(Array.isArray(m.related) ? m.related : [])]) {
      const target = ids.get(id);
      if (!target || id === m.id) fail(`${m.id}: 不存在或自我關聯 ${id}`);
      else if (m.status === 'published' && target.meta.status !== 'published') fail(`${m.id}: 公開頁指向草稿 ${id}`);
    }
    for (const id of Array.isArray(m.sources) ? m.sources : []) if (ids.get(id)?.meta.kind !== 'source') fail(`${m.id}: ${id} 不是來源頁`);
    // Whole-line images in slide decks are checked by the slide-image rule below, not as links.
    const linkText = p.body.replace(/```[^]*?```/g, '').replace(m.synthesisType === 'slide-deck' ? /^!\[[^\]]*\]\([^)]*\)[ \t]*$/gm : /$^/, '');
    for (const match of linkText.matchAll(/\]\(([^)]+)\)/g)) {
      let href = match[1];
      if (/^https?:\/\//i.test(href) || href.startsWith('#')) continue;
      if (/^[a-z]+:/i.test(href)) { fail(`${m.id}: 不支援連結 ${href}`); continue; }
      try { href = decodeURIComponent(href.split('#')[0]); } catch { fail(`${m.id}: URL 編碼錯誤`); continue; }
      const targetFile = path.resolve(path.dirname(p.file), href);
      const within = path.relative(root, targetFile);
      if (within.startsWith('..') || path.isAbsolute(within)) { fail(`${m.id}: 連結超出專案 ${href}`); continue; }
      if (!fs.existsSync(targetFile)) {
        if (within.startsWith('raw' + path.sep)) { skippedRawLinks++; continue; }
        if (m.kind === 'log') { warnings.push(`${m.id}: 歷史紀錄連到未整併的檔案 ${href}`); continue; }
        fail(`${m.id}: 連結不存在 ${href}`); continue;
      }
      const target = files.get(targetFile);
      if (target) {
        linkedIds.add(target.meta.id);
        if (m.kind === 'index') indexed.add(target.meta.id);
        else if (m.id !== target.meta.id) incoming.set(target.meta.id, incoming.get(target.meta.id) + 1);
        if (m.status === 'published' && target.meta.status !== 'published' && !['index', 'log'].includes(m.kind)) fail(`${m.id}: 內文指向草稿 ${target.meta.id}`);
      }
    }
    for (const id of Array.isArray(m.sources) ? m.sources : []) if (!linkedIds.has(id)) fail(`${m.id}: 內文缺來源連結 ${id}`);
    if (m.kind === 'source') {
      if (!Array.isArray(m.rawRefs) || !m.rawRefs.length || typeof m.originalAvailable !== 'boolean') fail(`${m.id}: 缺 rawRefs／originalAvailable`);
      if (!['official', 'social', 'professional', 'research', 'user-message', 'user-document'].includes(m.sourceType)) fail(`${m.id}: 來源類型錯誤`);
      if (!['user-message', 'user-document'].includes(m.sourceType) && !/^https?:\/\//.test(m.url ?? '')) fail(`${m.id}: 缺外部來源網址`);
      if (!m.originalAvailable) warnings.push(`${m.id}: 只有來源定位紀錄，原文未封存。`);
    }
    if (m.evidenceLevel === 'insufficient-data') {
      if (!m.observation?.limitations?.length || !m.observation?.researchFile) fail(`${m.id}: 缺觀察限制`);
    }
    if (m.observation) {
      const o = m.observation;
      if (![o.start, o.end, o.researchedAt].every(x => typeof x === 'string' && x.endsWith('+08:00') && Number.isFinite(Date.parse(x))) || Date.parse(o.end) - Date.parse(o.start) !== 604800000 || o.timezone !== 'Asia/Taipei') fail(`${m.id}: 七天區間不正確`);
      if (!fs.existsSync(path.join(root, o.researchFile ?? ''))) fail(`${m.id}: 研究紀錄不存在`);
    }
  }
  // Slide decks: every slide after the cover must cite a published concept, tea-name or source page.
  for (const p of pages.filter(p => p.meta.synthesisType === 'slide-deck')) {
    const slides = p.body.replace(/\n## 維護註記\n[^]*/, '\n').split(/\n(?=## )/).slice(1);
    slides.forEach((slide, i) => {
      const cited = [...slide.matchAll(/\]\(([^)]+)\)/g)].some(([, href]) => {
        if (/^[a-z]+:/i.test(href) || href.startsWith('#')) return false;
        let target;
        try { target = files.get(path.resolve(path.dirname(p.file), decodeURIComponent(href.split('#')[0]))); } catch { return false; }
        return target && ['concept', 'tea-name', 'source'].includes(target.meta.kind) && target.meta.status === 'published';
      });
      if (!cited) fail(`${p.meta.id}: 投影片缺少依據（第 ${i + 2} 張：${slide.split('\n')[0].replace(/^## /, '')}）`);
    });
    // Slide images: under assets/images, at most one per slide. Credits (assets/image-credits.json)
    // were not imported because teafriends does not publish the slide deck.
    const imagesDir = path.join(root, 'assets/images');
    p.body.replace(/\n## 維護註記\n[^]*/, '\n').split(/\n(?=## )/).forEach((slide, i) => {
      const images = [...slide.matchAll(/^!\[([^\]]*)\]\(([^)\s]+)\)[ \t]*$/gm)];
      const where = `第 ${i + 1} 張`;
      if (images.length > 1) fail(`${p.meta.id}: ${where}有 ${images.length} 張圖片，每張投影片最多一張`);
      for (const [, alt, href] of images) {
        const source = path.resolve(path.dirname(p.file), href), file = path.basename(source);
        if (path.relative(imagesDir, source) !== file || !/\.(jpe?g|png|webp)$/i.test(file)) { fail(`${p.meta.id}: ${where}圖片須放在 assets/images 且為 jpg、png 或 webp：${href}`); continue; }
        if (!alt.trim()) fail(`${p.meta.id}: ${where}圖片缺少替代文字`);
        if (!fs.existsSync(source)) warnings.push(`${p.meta.id}: ${where}圖片尚未提供：${file}`);
      }
    });
  }
  if (!index) fail('缺 index.md');
  for (const p of pages) {
    if (p.meta.kind !== 'index' && !indexed.has(p.meta.id)) fail(`${p.meta.id}: 索引漏頁`);
    if (!['index', 'log', 'overview'].includes(p.meta.kind) && incoming.get(p.meta.id) === 0) warnings.push(`${p.meta.id}: 除索引外沒有入鏈（孤立頁）。`);
  }
  if (skippedRawLinks) warnings.push(`有 ${skippedRawLinks} 個連結指向未整併的 raw/ 原件，公開資料中只顯示文字。`);
  return { ok: errors.length === 0, errors, warnings, pages };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { errors, warnings, pages } = checkWiki();
  for (const message of warnings) console.log(`WARN ${message}`);
  for (const message of errors) console.error(`ERROR ${message}`);
  console.log(`${errors.length ? 'FAIL' : 'PASS'} ${pages.length} Wiki pages; ${errors.length} errors, ${warnings.length} warnings.`);
  console.log('僅檢查本地結構；不判定茶知識真偽，不連外，不驗證 raw 原件。');
  process.exitCode = errors.length ? 1 : 0;
}
