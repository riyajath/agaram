import type { APIRoute } from 'astro';
import { getSiteSettings } from '@/lib/content';
import { buildCanonicalUrl } from '@/lib/seo';

export const prerender = true;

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

function escapeXml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

export const GET: APIRoute = () => {
    const settings = getSiteSettings();
    const urlEntries = PUBLIC_ROUTES.map((route) => {
        const loc = escapeXml(buildCanonicalUrl(settings.domain, route));
        return `  <url>\n    <loc>${loc}</loc>\n  </url>`;
    }).join('\n');

    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        urlEntries,
        '</urlset>',
        '',
    ].join('\n');

    return new Response(xml, {
        status: 200,
        headers: {
            'Content-Type': 'application/xml; charset=utf-8',
        },
    });
};