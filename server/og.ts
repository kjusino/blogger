import fs from 'fs';
import path from 'path';

interface OgEntry {
    title: string;
    description: string;
    image: string;
    createdDate?: string;
    termName?: string;
    termDescription?: string;
}

const AUTHOR = {
    '@type': 'Person',
    name: 'Kenneth Jusino',
    url: 'https://kennethjusino.com',
    sameAs: ['https://orcid.org/0009-0004-2785-2497', 'https://github.com/kjusino'],
};

// JSON-LD for a post: a BlogPosting, plus the term it coins (if any).
function jsonLd(entry: OgEntry, url: string, imageUrl: string): string {
    const post: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: entry.title,
        description: entry.description,
        image: imageUrl,
        url,
        mainEntityOfPage: url,
        author: AUTHOR,
    };
    if (entry.createdDate) post.datePublished = entry.createdDate;
    if (entry.termName && entry.termDescription) {
        post.about = {
            '@type': 'DefinedTerm',
            name: entry.termName,
            description: entry.termDescription,
            url,
            creator: AUTHOR,
        };
        post.keywords = entry.termName;
    }
    // Escape '<' so the JSON can't close the script tag.
    return `<script type="application/ld+json">${JSON.stringify(post).replace(/</g, '\\u003c')}</script>`;
}

const BASE_URL = process.env.BASE_URL || 'https://kennethjusino.com';
const SITE_NAME = 'Your Fave Place To Learn';
const HEAD_CLOSE = '</head>';

function escapeAttr(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function injectOgTags(buildDir: string): (html: string, reqPath: string) => string {
    const manifestPath = path.join(buildDir, 'og-manifest.json');
    const manifest: Record<string, OgEntry> = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
        : {};

    return (html: string, reqPath: string): string => {
        const entry = manifest[reqPath];

        const title = entry?.title || SITE_NAME;
        const description = entry?.description || 'Math, Code, and Culture — by Kenneth Jusino';
        const url = `${BASE_URL}${reqPath}`;
        const ogType = entry && reqPath !== '/' ? 'article' : 'website';

        const tags = [
            `<link rel="canonical" href="${escapeAttr(url)}" />`,
            `<meta property="og:type" content="${ogType}" />`,
            `<meta property="og:title" content="${escapeAttr(title)}" />`,
            `<meta property="og:description" content="${escapeAttr(description)}" />`,
            `<meta property="og:url" content="${escapeAttr(url)}" />`,
            `<meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />`,
        ];

        if (entry) {
            const imageUrl = `${BASE_URL}${entry.image}`;
            tags.push(`<meta property="og:image" content="${escapeAttr(imageUrl)}" />`);
            tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
            tags.push(`<meta name="twitter:title" content="${escapeAttr(title)}" />`);
            tags.push(`<meta name="twitter:description" content="${escapeAttr(description)}" />`);
            tags.push(`<meta name="twitter:image" content="${escapeAttr(imageUrl)}" />`);
            if (reqPath !== '/') tags.push(jsonLd(entry, url, imageUrl));
        }

        // Per-page <title> and description, so search results show the post.
        const pageTitle = entry && reqPath !== '/' ? `${title} | Kenneth Jusino` : title;
        const withHead = html
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(pageTitle)}</title>`)
            .replace(
                /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
                `<meta name="description" content="${escapeAttr(description)}" />`,
            );

        return withHead.replace(HEAD_CLOSE, tags.join('') + HEAD_CLOSE);
    };
}
