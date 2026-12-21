import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getFaqs, getSiteSettings } from '../src/lib/content';
import {
  buildCanonicalUrl,
  buildFaqPageJsonLd,
  buildLocalBusinessJsonLd,
  getRobotsContent,
  safeJsonLdStringify,
} from '../src/lib/seo';

const ROOT_DIR = process.cwd();
const PUBLIC_ROUTES = [
  '/',
  '/services',
  '/fleet',
  '/event-support',
  '/hospital-and-corporate',
  '/gallery',
  '/about',
  '/contact',
  '/faq',
  '/privacy',
] as const;

function resolveBuiltDistDir(): string | null {
  const candidates = [
    path.join(ROOT_DIR, 'dist'),
    path.join(ROOT_DIR, 'dist', 'client'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'faq', 'index.html'))) {
      return dir;
    }
  }
  return null;
}

function decodeHtmlEntities(html: string): string {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function stripNonVisibleHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  );
}

describe('getRobotsContent', () => {
  it('returns noindex, nofollow for development and preview and index, follow for production', () => {
    expect(getRobotsContent({ deployEnv: 'development' })).toBe(
      'noindex, nofollow'
    );
    expect(getRobotsContent({ deployEnv: 'preview' })).toBe(
      'noindex, nofollow'
    );
    expect(getRobotsContent({ deployEnv: 'production' })).toBe('index, follow');
  });

  it('always returns noindex, nofollow when forceNoIndex is true', () => {
    expect(
      getRobotsContent({ deployEnv: 'production', forceNoIndex: true })
    ).toBe('noindex, nofollow');
    expect(
      getRobotsContent({ deployEnv: 'preview', forceNoIndex: true })
    ).toBe('noindex, nofollow');
  });
});

describe('buildCanonicalUrl', () => {
  it('normalizes root, strips trailing slashes, and collapses duplicate slashes', () => {
    expect(buildCanonicalUrl('example.test', '/')).toBe(
      'https://example.test/'
    );
    expect(buildCanonicalUrl('example.test', '/services/')).toBe(
      'https://example.test/services'
    );
    expect(buildCanonicalUrl('example.test', '//services///')).toBe(
      'https://example.test/services'
    );
  });
});

describe('safeJsonLdStringify', () => {
  it('escapes < characters to \\u003c', () => {
    const output = safeJsonLdStringify({
      text: '</script><script>alert(1)</script>',
    });
    expect(output).not.toContain('<');
    expect(output).toContain('\\u003c/script>\\u003cscript>');
  });
});

describe('buildLocalBusinessJsonLd', () => {
  it('produces valid schema matching site settings, omits PLACEHOLDER fields, and sets 24x7 hours', () => {
    const settings = getSiteSettings(ROOT_DIR);
    const jsonLd = buildLocalBusinessJsonLd(settings);

    expect(jsonLd['@context']).toBe('https://schema.org');
    expect(Array.isArray(jsonLd['@type'])).toBe(true);
    const types = jsonLd['@type'] as string[];
    expect(types).toContain('EmergencyService');
    expect(types).toContain('LocalBusiness');

    expect(jsonLd.name).toBe(settings.businessName);
    expect(jsonLd.description).toBe(settings.oneLineStatement);

    const areaServed = jsonLd.areaServed as Array<{
      '@type': string;
      name: string;
    }>;
    expect(areaServed.map((item) => item.name)).toEqual(
      settings.districtsServed
    );

    expect(JSON.stringify(jsonLd)).not.toContain('PLACEHOLDER');

    if (settings.is24x7) {
      expect(jsonLd.openingHours).toBe('Mo-Su 00:00-23:59');
    }

    const withPlaceholders = buildLocalBusinessJsonLd({
      ...settings,
      primaryPhone: 'PLACEHOLDER',
      email: 'PLACEHOLDER',
      address: {
        ...settings.address,
        street: 'PLACEHOLDER',
        pinCode: 'PLACEHOLDER',
      },
      is24x7: true,
    });
    expect(JSON.stringify(withPlaceholders)).not.toContain('PLACEHOLDER');
    expect(withPlaceholders.openingHours).toBe('Mo-Su 00:00-23:59');
  });
});

describe('buildFaqPageJsonLd', () => {
  it('contains at least 12 Question entries mirroring every FAQ verbatim', () => {
    const faqs = getFaqs(ROOT_DIR);
    const jsonLd = buildFaqPageJsonLd(faqs);

    expect(jsonLd['@context']).toBe('https://schema.org');
    expect(jsonLd['@type']).toBe('FAQPage');

    const mainEntity = jsonLd.mainEntity as Array<{
      '@type': string;
      name: string;
      acceptedAnswer: { '@type': string; text: string };
    }>;

    expect(mainEntity.length).toBeGreaterThanOrEqual(12);
    expect(mainEntity.length).toBe(faqs.length);

    faqs.forEach((faq, index) => {
      const entry = mainEntity[index];
      expect(entry).toBeDefined();
      expect(entry?.['@type']).toBe('Question');
      expect(entry?.name).toBe(faq.question.trim());
      expect(entry?.acceptedAnswer['@type']).toBe('Answer');

      const expectedAnswer =
        faq.detail && faq.detail.trim().length > 0
          ? `${faq.directAnswer.trim()} ${faq.detail.trim()}`
          : faq.directAnswer.trim();
      expect(entry?.acceptedAnswer.text).toBe(expectedAnswer);
    });
  });
});

describe('public/robots.txt', () => {
  it('contains Allow, Disallow /keystatic, and Sitemap directives', () => {
    const robotsPath = path.join(ROOT_DIR, 'public', 'robots.txt');
    const content = fs.readFileSync(robotsPath, 'utf8');

    expect(content).toContain('Allow: /');
    expect(content).toContain('Disallow: /keystatic');
    expect(content).toContain('Sitemap:');
  });
});

const BUILT_DIST_DIR = resolveBuiltDistDir();
const describeBuilt = BUILT_DIST_DIR ? describe : describe.skip;

describeBuilt('built output consistency', () => {
  it('renders every FAQ question and directAnswer in visible faq/index.html', () => {
    const faqHtml = fs.readFileSync(
      path.join(BUILT_DIST_DIR as string, 'faq', 'index.html'),
      'utf8'
    );
    const visibleText = stripNonVisibleHtml(faqHtml);
    const faqs = getFaqs(ROOT_DIR);

    for (const faq of faqs) {
      expect(visibleText).toContain(faq.question.trim());
      expect(visibleText).toContain(faq.directAnswer.trim());
    }
  });

  it('marks 404.html with noindex, nofollow', () => {
    const notFoundHtml = fs.readFileSync(
      path.join(BUILT_DIST_DIR as string, '404.html'),
      'utf8'
    );
    expect(notFoundHtml).toContain('noindex, nofollow');
  });

  it('includes all 10 public routes in sitemap.xml and excludes /keystatic and /404', () => {
    const settings = getSiteSettings(ROOT_DIR);
    const sitemapXml = fs.readFileSync(
      path.join(BUILT_DIST_DIR as string, 'sitemap.xml'),
      'utf8'
    );

    for (const route of PUBLIC_ROUTES) {
      const expectedUrl = buildCanonicalUrl(settings.domain, route);
      expect(sitemapXml).toContain(`<loc>${expectedUrl}</loc>`);
    }

    expect(sitemapXml).not.toContain('/keystatic');
    expect(sitemapXml).not.toContain('/404');
  });
});
