import { describe, expect, it } from 'vitest';
import { getSchemeSlug, listSchemes, resolveSchemeParam } from '../src/core/schemes/registry';
import { buildAllSeoPages } from '../src/seo/staticPages';

describe('Static SEO Pages & Scheme Deep-Links', () => {
  it('generates /guide, /tips, and dedicated pages for every registered scheme', () => {
    const schemes = listSchemes();
    const pages = buildAllSeoPages();
    const routes = pages.map((p) => p.route);

    expect(routes).toContain('/guide');
    expect(routes).toContain('/tips');
    for (const scheme of schemes) {
      expect(routes).toContain(`/guide/${getSchemeSlug(scheme.id)}`);
    }
    expect(pages).toHaveLength(schemes.length + 2);
  });

  it('gives every page unique title, meta description, canonical, valid JSON-LD, and strict h1/h2 hierarchy', () => {
    const pages = buildAllSeoPages();
    const titles = new Set<string>();

    for (const page of pages) {
      const titleMatch = page.html.match(/<title>([^<]+)<\/title>/);
      expect(titleMatch, `${page.route} missing <title>`).not.toBeNull();
      const title = titleMatch![1].trim();
      expect(title.length).toBeGreaterThan(10);
      expect(titles.has(title), `Duplicate title: ${title}`).toBe(false);
      titles.add(title);

      const descMatch = page.html.match(/<meta name="description" content="([^"]+)"/);
      expect(descMatch, `${page.route} missing description`).not.toBeNull();
      expect(descMatch![1].length).toBeGreaterThan(30);

      expect(page.html).toContain(
        `<link rel="canonical" href="https://shuangpinpulse.cc${page.route}/" />`
      );

      const h1Matches = page.html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
      expect(h1Matches, `${page.route} must have exactly one <h1>`).toHaveLength(1);

      const h2Matches = page.html.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/g) || [];
      expect(h2Matches.length, `${page.route} should have at least 2 <h2>`).toBeGreaterThanOrEqual(2);

      const ldMatch = page.html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
      );
      expect(ldMatch, `${page.route} missing JSON-LD`).not.toBeNull();
      const parsed = JSON.parse(ldMatch![1]);
      expect(Array.isArray(parsed)).toBe(true);
    }
  });

  it('embeds deterministic, zero-hallucination scheme data and practice deep-links', () => {
    const pages = buildAllSeoPages();
    const byRoute = new Map(pages.map((p) => [p.route, p.html]));

    const zrm = byRoute.get('/guide/ziranma')!;
    expect(zrm).toContain('href="/?scheme=zrm"');
    expect(zrm).toContain('ah');
    expect(zrm).toContain('zh→V');

    const xiaohe = byRoute.get('/guide/xiaohe')!;
    expect(xiaohe).toContain('href="/?scheme=xiaohe"');
    expect(xiaohe).toContain('uai/ing');

    const ms = byRoute.get('/guide/microsoft')!;
    expect(ms).toContain('href="/?scheme=ms"');
    expect(ms).toContain('oh');
    expect(ms).toContain(';');

    const sogou = byRoute.get('/guide/sogou')!;
    expect(sogou).toContain('href="/?scheme=sogou"');
    expect(sogou).toContain('oh');

    const abc = byRoute.get('/guide/abc')!;
    expect(abc).toContain('href="/?scheme=abc"');
    expect(abc).toContain('zh→A');
    expect(abc).toContain('ch→E');
    expect(abc).toContain('sh→V');
  });

  it('resolves both internal scheme IDs and SEO URL slugs case-insensitively', () => {
    expect(resolveSchemeParam('zrm')).toBe('zrm');
    expect(resolveSchemeParam('ziranma')).toBe('zrm');
    expect(resolveSchemeParam('xiaohe')).toBe('xiaohe');
    expect(resolveSchemeParam('ms')).toBe('ms');
    expect(resolveSchemeParam('Microsoft')).toBe('ms');
    expect(resolveSchemeParam('sogou')).toBe('sogou');
    expect(resolveSchemeParam('sougou')).toBe('sogou');
    expect(resolveSchemeParam('abc')).toBe('abc');
    expect(resolveSchemeParam('unknown')).toBeNull();
    expect(resolveSchemeParam(null)).toBeNull();
  });
});
