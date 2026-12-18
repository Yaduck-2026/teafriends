// Builds wiki-data.json for the site from the wiki Markdown.
// Publication rules (allowed pages, publicBody) follow tea-name-wiki scripts/build.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root as defaultRoot, listMarkdown, readPage } from './wiki-lib.mjs';
import { renderMarkdown } from './markdown.mjs';
import { checkWiki } from './wiki-check.mjs';

// Markdown → plain text for retrieval: link labels only, no emphasis/table/list/quote markers.
export function plainText(markdown) {
  return markdown.split('\n')
    .filter(line => !/^\s*\|?\s*:?-{2,}/.test(line))
    .map(line => line
      .replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*(?:#{1,6}|[-*]|>)\s+/, '')
      .replace(/^\||\|$/g, '').replace(/\s*\|\s*/g, ' '))
    .join(' ').replace(/\s+/g, ' ').trim();
}

const SYSTEM_IDS = ['green', 'pouchong', 'light-oolong', 'roasted-oolong', 'oriental-beauty', 'black'];
const FLAVORS = ['青香', '花香', '果香', '甜香', '焙香'];

// The fixed notice shown when Nantou is not a main producing region of a tea system.
export function regionNotice(system) {
  return system.nantouIsMain ? null : `南投非主要產區，目前主要產區為${system.mainRegions.join('、')}。`;
}

// Validate config/tea-systems.json against the wiki and keep only published readings.
export function buildTeaSystems(root, allPages, publishedIds) {
  const systems = JSON.parse(fs.readFileSync(path.join(root, 'config/tea-systems.json'), 'utf8'));
  const errors = [], warnings = [];
  const pages = new Map(allPages.map(p => [p.meta.id, p]));
  const isUrl = value => typeof value === 'string' && /^https?:\/\//.test(value);
  if (!Array.isArray(systems) || systems.length !== 6) errors.push('茶系必須剛好六個');
  const ids = (Array.isArray(systems) ? systems : []).map(s => s.id);
  for (const id of SYSTEM_IDS) if (!ids.includes(id)) errors.push(`缺少茶系 ${id}`);
  if (new Set(ids).size !== ids.length) errors.push('茶系 id 重複');
  for (const s of Array.isArray(systems) ? systems : []) {
    const where = `茶系 ${s.id}`;
    if (typeof s.name !== 'string' || !s.name.trim()) errors.push(`${where}: 缺名稱`);
    if (!Array.isArray(s.flavors) || !s.flavors.length || !s.flavors.every(f => FLAVORS.includes(f))) errors.push(`${where}: 風味方向須為 ${FLAVORS.join('、')} 之一`);
    if (!isUrl(s.basisUrl)) errors.push(`${where}: 缺官方依據網址`);
    if (!Array.isArray(s.mainRegions) || !s.mainRegions.length || !s.mainRegions.every(r => typeof r === 'string' && r.trim())) errors.push(`${where}: 缺主要產區`);
    if (typeof s.nantouIsMain !== 'boolean') errors.push(`${where}: 缺「南投是否為主要產區」`);
    if (!isUrl(s.regionBasisUrl)) errors.push(`${where}: 缺主要產區依據網址`);
    if (s.regionStatus === 'pending') warnings.push(`${where}: 主要產區尚待查證`);
    if (!Array.isArray(s.wikiIds) || s.wikiIds.length < 1 || s.wikiIds.length > 3) errors.push(`${where}: 延伸閱讀須為 1～3 篇`);
    for (const id of Array.isArray(s.wikiIds) ? s.wikiIds : []) if (!pages.has(id)) errors.push(`${where}: wiki 中沒有 ${id}`);
  }
  if (errors.length) throw new Error('茶系設定錯誤：\n' + errors.join('\n'));
  const output = systems.map(s => {
    const readings = s.wikiIds.filter(id => publishedIds.has(id)).map(id => ({ id, title: pages.get(id).meta.title }));
    if (!readings.length) warnings.push(`茶系 ${s.id}: 延伸閱讀的文章都還不是公開頁，網站上暫時沒有延伸閱讀`);
    return { id: s.id, name: s.name, flavors: s.flavors, basisUrl: s.basisUrl, mainRegions: s.mainRegions, nantouIsMain: s.nantouIsMain, regionBasisUrl: s.regionBasisUrl, regionNotice: regionNotice(s), readings };
  });
  return { teaSystems: output, warnings };
}

export function buildWikiData(root = defaultRoot) {
  const check = checkWiki(root);
  if (!check.ok) throw new Error('wiki 結構檢查未通過：\n' + check.errors.join('\n'));
  const all = listMarkdown(path.join(root, 'wiki')).map(readPage);
  const allowed = all.filter(p => p.meta.status === 'published' && p.meta.synthesisType !== 'slide-deck' && (['concept', 'tea-name'].includes(p.meta.kind) || (p.meta.kind === 'source' && p.meta.sourceType !== 'user-message') || (p.meta.kind === 'synthesis' && p.meta.evidenceLevel)));
  const allowedIds = new Set(allowed.map(p => p.meta.id));
  const files = new Map(allowed.map(p => [path.resolve(p.file), p.meta.id]));
  const targetOf = (p, href) => { try { return path.resolve(path.dirname(p.file), decodeURIComponent(href.split('#')[0])); } catch { return null; } };
  // Drop maintenance notes; links to non-public pages or files keep only their label.
  const publicBody = p => p.body.replace(/\n## 維護註記\n[^]*/, '\n').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (original, label, href) => {
    if (/^https?:\/\//i.test(href)) return original;
    return files.has(targetOf(p, href)) ? original : label;
  });
  const pages = allowed.map(p => {
    const body = publicBody(p);
    const html = renderMarkdown(body, href => {
      if (/^https?:\/\//i.test(href)) return href;
      const id = files.get(targetOf(p, href));
      return id ? `#wiki/${id}` : null;
    });
    const sections = body.split(/\n(?=## )/).filter(s => s.startsWith('## ')).map(s => {
      const [first, ...rest] = s.split('\n');
      return { heading: plainText(first.replace(/^## /, '')), text: plainText(rest.join('\n')) };
    });
    const m = p.meta;
    return {
      id: m.id, kind: m.kind, title: m.title, summary: m.summary, categoryId: m.categoryId ?? null,
      aliases: m.aliases ?? [], updated: m.updated,
      sources: (m.sources ?? []).filter(id => allowedIds.has(id)), related: (m.related ?? []).filter(id => allowedIds.has(id)),
      html, sections
    };
  });
  const categories = JSON.parse(fs.readFileSync(path.join(root, 'config/wiki-categories.json'), 'utf8'));
  const { teaSystems, warnings } = buildTeaSystems(root, all, allowedIds);
  return { data: { generatedAt: new Date().toISOString(), categories, pages, teaSystems }, warnings: [...check.warnings, ...warnings] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { data, warnings } = buildWikiData();
    for (const message of warnings) console.log(`WARN ${message}`);
    const out = path.join(defaultRoot, 'wiki-data.json');
    fs.writeFileSync(out, JSON.stringify(data));
    console.log(`wiki-data.json：${data.pages.length} 個公開頁，${(fs.statSync(out).size / 1024).toFixed(1)} KB`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
