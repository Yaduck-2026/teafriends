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
  return { data: { generatedAt: new Date().toISOString(), categories, pages }, warnings: check.warnings };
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
