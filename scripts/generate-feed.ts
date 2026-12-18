/**
 * Generates build/rss.xml — the public RSS 2.0 feed of blog posts.
 *
 * Runs after `react-scripts build` (see package.json "build"). Express serves
 * it as a static file at https://kennethjusino.com/rss.xml.
 *
 * A post is in the feed when it is registered in allData.tsx, is not hidden,
 * is not a page (NON_BLOG_ROUTES), and has a `createdDate`. Give new posts a
 * createdDate or they won't reach subscribers.
 */
import fs from 'fs';
import path from 'path';
import { PICS_DIR, loadArticleMeta, ArticleMeta } from './articleMeta';
import { NON_BLOG_ROUTES } from '../src/resources/routes';

const BASE_URL = (process.env.BASE_URL || 'https://kennethjusino.com').replace(/\/$/, '');
const BUILD_DIR = path.resolve(__dirname, '..', 'build');
const FEED_TITLE = 'Kenneth Jusino · Kasike Kéne';
const FEED_DESCRIPTION = 'Math, Code, and Culture — by Kenneth Jusino';
const MAX_ITEMS = 50;

const IMAGE_TYPES: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
};

function escapeXml(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/** 'YYYY-MM-DD' → RFC 822 date at noon UTC (keeps the calendar day in US time zones). */
function toRfc822(createdDate: string): string | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(createdDate)) return undefined;
    const d = new Date(`${createdDate}T12:00:00Z`);
    return isNaN(d.getTime()) ? undefined : d.toUTCString();
}

function itemXml(a: ArticleMeta, pubDate: string): string {
    const url = `${BASE_URL}${a.route}`;
    const description = a.abstract || a.caption || a.title || '';
    const lines = [
        '    <item>',
        `      <title>${escapeXml(a.title || a.route)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(description)}</description>`,
    ];

    // The OG step copies article pics to build/og/, so the image URL is stable.
    if (a.firstPic) {
        const picPath = path.join(PICS_DIR, a.firstPic);
        const type = IMAGE_TYPES[path.extname(a.firstPic).toLowerCase()];
        if (type && fs.existsSync(picPath)) {
            const length = fs.statSync(picPath).size;
            const imageUrl = `${BASE_URL}/og/${encodeURIComponent(a.firstPic)}`;
            lines.push(`      <enclosure url="${escapeXml(imageUrl)}" length="${length}" type="${type}" />`);
        }
    }

    lines.push('    </item>');
    return lines.join('\n');
}

const posts: { meta: ArticleMeta; pubDate: string; sortKey: string }[] = [];

for (const a of loadArticleMeta()) {
    if (a.hidden || NON_BLOG_ROUTES.has(a.route)) continue;
    if (!a.createdDate) {
        console.warn(`[feed] ${a.file} (${a.route}) has no createdDate, leaving it out of rss.xml`);
        continue;
    }
    const pubDate = toRfc822(a.createdDate);
    if (!pubDate) {
        console.warn(`[feed] ${a.file} has an unreadable createdDate '${a.createdDate}', leaving it out`);
        continue;
    }
    posts.push({ meta: a, pubDate, sortKey: a.createdDate });
}

// Newest first.
posts.sort((x, y) => y.sortKey.localeCompare(x.sortKey));
const items = posts.slice(0, MAX_ITEMS);

const lastBuildDate = items.length > 0 ? items[0].pubDate : new Date().toUTCString();

const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(FEED_TITLE)}</title>`,
    `    <link>${escapeXml(BASE_URL + '/')}</link>`,
    `    <description>${escapeXml(FEED_DESCRIPTION)}</description>`,
    '    <language>en-us</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(BASE_URL + '/rss.xml')}" rel="self" type="application/rss+xml" />`,
    ...items.map((p) => itemXml(p.meta, p.pubDate)),
    '  </channel>',
    '</rss>',
    '',
].join('\n');

fs.mkdirSync(BUILD_DIR, { recursive: true });
fs.writeFileSync(path.join(BUILD_DIR, 'rss.xml'), xml);
console.log(`[feed] wrote rss.xml with ${items.length} posts`);

// ── sitemap.xml ──────────────────────────────────────────────────────────────
// Every public page: the home page, the listing pages, and each non-hidden
// article (posts and pages like /about and /cv). Posts carry their createdDate.
const sitemapUrls: { loc: string; lastmod?: string }[] = [
    { loc: '/' },
    { loc: '/blogs' },
    { loc: '/projects' },
];
for (const a of loadArticleMeta()) {
    if (a.hidden || a.route === '/') continue;
    sitemapUrls.push({ loc: a.route, lastmod: a.createdDate });
}
const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map((u) =>
        [
            '  <url>',
            `    <loc>${escapeXml(BASE_URL + u.loc)}</loc>`,
            ...(u.lastmod && /^\d{4}-\d{2}-\d{2}$/.test(u.lastmod) ? [`    <lastmod>${u.lastmod}</lastmod>`] : []),
            '  </url>',
        ].join('\n'),
    ),
    '</urlset>',
    '',
].join('\n');
fs.writeFileSync(path.join(BUILD_DIR, 'sitemap.xml'), sitemap);
console.log(`[sitemap] wrote sitemap.xml with ${sitemapUrls.length} urls`);
