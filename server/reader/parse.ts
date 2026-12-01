/**
 * RSS 2.0, RSS 1.0 (RDF) and Atom → one normalized shape.
 *
 * Everything that comes out is plain text (HTML is stripped from titles and
 * summaries) and every link is an absolute http(s) URL, so the reader page
 * and the alert emails never render markup from someone else's feed.
 */
import { XMLParser } from 'fast-xml-parser';
import type { ParsedFeed } from './types';

const SUMMARY_CHARS = 280;

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    processEntities: true,
    htmlEntities: true,
    isArray: (name) => ['item', 'entry', 'link', 'author', 'category'].includes(name),
});

type Node = any; // XML nodes are loosely shaped; the helpers below narrow them.

/** Text content of a node that may be a string, a number, or { '#text': ... }. */
function text(node: Node): string {
    if (node === undefined || node === null) return '';
    if (Array.isArray(node)) return text(node[0]);
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
        return String(node);
    }
    if (typeof node === 'object' && '#text' in node) return text(node['#text']);
    return '';
}

const NAMED_ENTITIES: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’',
    ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©',
};

function decodeEntities(s: string): string {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
        if (code[0] === '#') {
            const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
            return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
        }
        return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
    });
}

/** HTML → readable plain text. */
export function toPlainText(html: string): string {
    return decodeEntities(
        html
            .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
            .replace(/<[^>]*>/g, ' ')
    )
        .replace(/\s+/g, ' ')
        .trim();
}

function truncate(s: string, n: number): string {
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > n * 0.6 ? cut.slice(0, lastSpace) : cut) + '…';
}

/** Absolute http(s) URL or '' — anything else (javascript:, data:, junk) is dropped. */
export function safeUrl(raw: string, base?: string): string {
    if (!raw) return '';
    try {
        const u = base ? new URL(raw.trim(), base) : new URL(raw.trim());
        return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
    } catch {
        return '';
    }
}

function isoDate(raw: string): string | undefined {
    if (!raw) return undefined;
    const d = new Date(raw.trim());
    return isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Atom <link> list → the href with the wanted rel (Atom's default rel is "alternate"). */
function atomLink(links: Node, rel = 'alternate'): string {
    if (!Array.isArray(links)) return '';
    for (const l of links) {
        if (typeof l === 'object' && l['@_href'] && (l['@_rel'] ?? 'alternate') === rel) {
            return String(l['@_href']);
        }
    }
    return '';
}

function rssItems(items: Node[], siteUrl: string): ParsedFeed['items'] {
    return items.map((it) => {
        const guidNode = it.guid;
        const guid = text(guidNode);
        const guidIsLink = typeof guidNode === 'object' ? guidNode['@_isPermaLink'] !== 'false' : true;
        const link =
            safeUrl(text(it.link), siteUrl) ||
            (guidIsLink ? safeUrl(guid, siteUrl) : '') ||
            safeUrl(it['@_rdf:about'] ?? '', siteUrl);
        const body = text(it['content:encoded']) || text(it.description);
        return {
            id: guid || link || text(it.title),
            title: toPlainText(text(it.title)) || '(untitled)',
            link,
            author: toPlainText(text(it['dc:creator']) || text(it.author)) || undefined,
            published: isoDate(text(it.pubDate) || text(it['dc:date'])),
            summary: truncate(toPlainText(body), SUMMARY_CHARS),
        };
    });
}

function atomItems(entries: Node[], siteUrl: string): ParsedFeed['items'] {
    return entries.map((e) => {
        const link = safeUrl(atomLink(e.link), siteUrl) || safeUrl(atomLink(e.link, 'related'), siteUrl);
        const authors = Array.isArray(e.author) ? e.author.map((a: Node) => toPlainText(text(a?.name))).filter(Boolean) : [];
        return {
            id: text(e.id) || link || text(e.title),
            title: toPlainText(text(e.title)) || '(untitled)',
            link,
            author: authors.length > 0 ? authors.join(', ') : undefined,
            published: isoDate(text(e.published) || text(e.updated)),
            summary: truncate(toPlainText(text(e.summary) || text(e.content)), SUMMARY_CHARS),
        };
    });
}

/** Parses a feed document. Throws when the body isn't RSS or Atom. */
export function parseFeed(xml: string, feedUrl: string): ParsedFeed {
    if (/<!ENTITY/i.test(xml)) throw new Error('feeds that declare XML entities are not supported');
    let doc: Node;
    try {
        doc = parser.parse(xml);
    } catch (e) {
        throw new Error(`not valid XML: ${e instanceof Error ? e.message : String(e)}`);
    }

    if (doc.rss?.channel) {
        const ch = Array.isArray(doc.rss.channel) ? doc.rss.channel[0] : doc.rss.channel;
        const siteUrl = safeUrl(text(ch.link), feedUrl) || safeUrl(feedUrl);
        return {
            title: toPlainText(text(ch.title)) || new URL(feedUrl).hostname,
            siteUrl,
            items: rssItems(ch.item ?? [], siteUrl),
        };
    }
    if (doc.feed) {
        const f = doc.feed;
        const siteUrl = safeUrl(atomLink(f.link), feedUrl) || safeUrl(feedUrl);
        return {
            title: toPlainText(text(f.title)) || new URL(feedUrl).hostname,
            siteUrl,
            items: atomItems(f.entry ?? [], siteUrl),
        };
    }
    if (doc['rdf:RDF']) {
        const r = doc['rdf:RDF'];
        const ch = r.channel ?? {};
        const siteUrl = safeUrl(text(ch.link), feedUrl) || safeUrl(feedUrl);
        return {
            title: toPlainText(text(ch.title)) || new URL(feedUrl).hostname,
            siteUrl,
            items: rssItems(r.item ?? [], siteUrl),
        };
    }
    throw new Error('not an RSS or Atom feed');
}

/**
 * Finds the feed URL advertised by an HTML page, e.g.
 * <link rel="alternate" type="application/rss+xml" href="/feed">.
 * Lets you paste a blog's home page instead of hunting for its feed.
 */
export function discoverFeedUrl(html: string, pageUrl: string): string | undefined {
    const tags = html.match(/<link\b[^>]*>/gi) ?? [];
    for (const tag of tags) {
        const attr = (name: string) =>
            tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
        const rel = attr('rel');
        const type = attr('type');
        const href = attr('href');
        const relVal = (rel?.[2] ?? rel?.[3] ?? rel?.[4] ?? '').toLowerCase();
        const typeVal = (type?.[2] ?? type?.[3] ?? type?.[4] ?? '').toLowerCase();
        const hrefVal = decodeEntities(href?.[2] ?? href?.[3] ?? href?.[4] ?? '');
        if (
            relVal.split(/\s+/).includes('alternate') &&
            (typeVal === 'application/rss+xml' || typeVal === 'application/atom+xml') &&
            hrefVal
        ) {
            const url = safeUrl(hrefVal, pageUrl);
            if (url) return url;
        }
    }
    return undefined;
}
