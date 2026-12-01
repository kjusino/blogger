/**
 * Feed reader checks: parsing, the SSRF guard, and a full poll cycle
 * (baseline → new post → digest email) against a stubbed network.
 *
 *   npx tsx server/reader/reader.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-test-'));
process.env.READER_STATE_FILE = path.join(tmp, 'reader.json');
process.env.MS_TOKEN_FILE = path.join(tmp, 'ms-refresh.txt');
process.env.MS_CLIENT_ID = 'test-client';
process.env.MS_CLIENT_SECRET = 'test-secret';
process.env.MS_REFRESH_TOKEN = 'test-refresh';
process.env.READER_EMAIL_IN_DEV = '1';
process.env.READER_NOTIFY_TO = 'someone@example.edu';

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
}

const WORDPRESS_RSS = (extra = '') => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Shtetl-Optimized</title>
  <atom:link href="https://blog.test/?feed=rss2" rel="self" type="application/rss+xml" />
  <link>https://blog.test</link>
  <description>The Blog of Scott Aaronson</description>
  ${extra}
  <item>
    <title>Quantum &amp; complexity: an update</title>
    <link>https://blog.test/?p=2</link>
    <dc:creator><![CDATA[Scott]]></dc:creator>
    <pubDate>Mon, 30 Nov 2026 18:00:00 +0000</pubDate>
    <guid isPermaLink="false">https://blog.test/?p=2</guid>
    <description><![CDATA[<p>Some <b>bold</b> news&nbsp;&hellip; and more.</p><script>alert(1)</script>]]></description>
  </item>
  <item>
    <title>Older post</title>
    <link>javascript:alert(1)</link>
    <guid isPermaLink="false">post-1</guid>
    <pubDate>Fri, 20 Nov 2026 18:00:00 +0000</pubDate>
    <description>plain</description>
  </item>
</channel>
</rss>`;

const NEW_ITEM = `<item>
    <title>Brand new post</title>
    <link>https://blog.test/?p=3</link>
    <guid isPermaLink="false">https://blog.test/?p=3</guid>
    <pubDate>Tue, 01 Dec 2026 15:00:00 +0000</pubDate>
    <description>Fresh.</description>
  </item>`;

const ARXIV_ATOM = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <link href="http://arxiv.org/api/query" rel="self" type="application/atom+xml"/>
  <title type="html">ArXiv Query: search_query=au:Alpoge</title>
  <id>http://arxiv.org/api/abc</id>
  <updated>2026-12-01T00:00:00-05:00</updated>
  <entry>
    <id>http://arxiv.org/abs/2601.00001v1</id>
    <updated>2026-01-02T00:00:00Z</updated>
    <published>2026-01-01T00:00:00Z</published>
    <title>Hilbert's tenth problem
      over number fields</title>
    <summary>  We show   that ...  </summary>
    <author><name>Levent Alpöge</name></author>
    <author><name>Someone Else</name></author>
    <link href="http://arxiv.org/abs/2601.00001v1" rel="alternate" type="text/html"/>
    <link title="pdf" href="http://arxiv.org/pdf/2601.00001v1" rel="related" type="application/pdf"/>
  </entry>
</feed>`;

async function main() {
    const { parseFeed, discoverFeedUrl, safeUrl } = await import('./parse');
    const { safeFetch } = await import('./safeFetch');

    console.log('parse:');

    await check('RSS 2.0 with CDATA, entities and dc:creator', () => {
        const f = parseFeed(WORDPRESS_RSS(), 'https://blog.test/?feed=rss2');
        assert.strictEqual(f.title, 'Shtetl-Optimized');
        assert.strictEqual(f.siteUrl, 'https://blog.test/');
        assert.strictEqual(f.items.length, 2);
        const [a, b] = f.items;
        assert.strictEqual(a.title, 'Quantum & complexity: an update');
        assert.strictEqual(a.author, 'Scott');
        assert.strictEqual(a.published, '2026-11-30T18:00:00.000Z');
        assert.strictEqual(a.summary, 'Some bold news … and more.');
        assert.strictEqual(a.id, 'https://blog.test/?p=2');
        // javascript: links are dropped, and a non-permalink guid isn't used as a link
        assert.strictEqual(b.link, '');
        assert.strictEqual(b.id, 'post-1');
    });

    await check('Atom (arXiv API shape)', () => {
        const f = parseFeed(ARXIV_ATOM, 'https://export.arxiv.org/api/query?search_query=au:Alpoge');
        assert.strictEqual(f.items.length, 1);
        const e = f.items[0];
        assert.strictEqual(e.title, "Hilbert's tenth problem over number fields");
        assert.strictEqual(e.link, 'http://arxiv.org/abs/2601.00001v1');
        assert.strictEqual(e.author, 'Levent Alpöge, Someone Else');
        assert.strictEqual(e.summary, 'We show that ...');
        assert.strictEqual(e.published, '2026-01-01T00:00:00.000Z');
    });

    await check('RSS 1.0 (RDF)', () => {
        const f = parseFeed(
            `<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
            <channel rdf:about="https://r.test/"><title>RDF blog</title><link>https://r.test/</link></channel>
            <item rdf:about="https://r.test/1"><title>One</title><link>https://r.test/1</link><dc:date>2026-11-01</dc:date></item>
            </rdf:RDF>`,
            'https://r.test/feed'
        );
        assert.strictEqual(f.title, 'RDF blog');
        assert.strictEqual(f.items[0].link, 'https://r.test/1');
    });

    await check('rejects HTML and entity declarations', () => {
        assert.throws(() => parseFeed('<html><body>hi</body></html>', 'https://x.test/'), /not an RSS or Atom feed/);
        assert.throws(() => parseFeed('<!DOCTYPE x [<!ENTITY a "b">]><rss/>', 'https://x.test/'), /entities/);
    });

    await check('discovers the feed link on an HTML page', () => {
        const html = `<html><head><link rel="stylesheet" href="/a.css"><link rel='alternate' type='application/rss+xml' title='Feed' href='/feed/?a=1&amp;b=2'></head></html>`;
        assert.strictEqual(discoverFeedUrl(html, 'https://blog.test/'), 'https://blog.test/feed/?a=1&b=2');
        assert.strictEqual(discoverFeedUrl('<html></html>', 'https://blog.test/'), undefined);
    });

    await check('safeUrl keeps only http(s)', () => {
        assert.strictEqual(safeUrl('/x', 'https://a.test/'), 'https://a.test/x');
        assert.strictEqual(safeUrl('javascript:alert(1)'), '');
        assert.strictEqual(safeUrl('data:text/html,hi'), '');
    });

    console.log('safeFetch:');

    for (const bad of [
        'http://127.0.0.1/feed',
        'http://169.254.169.254/metadata/instance',
        'http://10.0.0.5/',
        'http://192.168.1.1/',
        'http://[::1]/',
        'http://[::ffff:127.0.0.1]/',
        'http://[::ffff:a9fe:a9fe]/',
        'http://[fd00::1]/',
        'file:///etc/passwd',
        'http://user:pw@93.184.215.14/',
    ]) {
        await check(`refuses ${bad}`, async () => {
            await assert.rejects(safeFetch(bad), /private or local|only http|credentials/);
        });
    }

    // ── Full poll cycle against a stubbed network ──────────────────────────
    console.log('poll cycle:');

    // Public IP literals skip DNS; the stub plays the remote server.
    const FEED_URL = 'https://93.184.215.14/?feed=rss2';
    let feedBody = WORDPRESS_RSS();
    const sentMail: any[] = [];
    const tokenScopes: string[] = [];
    let mailFails = false;

    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any, init: any = {}) => {
        const url = String(input instanceof URL ? input.toString() : input);
        if (url.includes('login.microsoftonline.com')) {
            tokenScopes.push(new URLSearchParams(String(init.body)).get('scope') ?? '');
            return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600, refresh_token: 'rotated' }), { status: 200 });
        }
        if (url === 'https://graph.microsoft.com/v1.0/me/sendMail') {
            if (mailFails) return new Response('nope', { status: 500 });
            sentMail.push(JSON.parse(String(init.body)));
            return new Response(null, { status: 202 });
        }
        if (url === 'https://93.184.215.14/redirect') {
            return new Response(null, { status: 301, headers: { location: 'http://127.0.0.1/admin' } });
        }
        if (url === FEED_URL) {
            return new Response(feedBody, { status: 200, headers: { 'content-type': 'application/rss+xml' } });
        }
        return new Response('not found', { status: 404 });
    }) as typeof fetch;

    await check('refuses a redirect into a private address', async () => {
        await assert.rejects(safeFetch('https://93.184.215.14/redirect'), /private or local/);
    });

    const store = await import('./store');
    const { pollAll } = await import('./poller');

    const s = store.getState();
    assert.strictEqual(s.feeds.length, 3, 'seeded with the default feeds');
    // Swap the seeds for one stubbed feed.
    s.feeds = [{ id: 'f1', url: FEED_URL, siteUrl: '', title: 'Shtetl-Optimized', notify: true, addedAt: new Date().toISOString() }];

    await check('first check is a silent baseline', async () => {
        const r = await pollAll();
        assert.strictEqual(r.newItems, 0);
        assert.strictEqual(r.emailed, 0);
        assert.strictEqual(sentMail.length, 0);
        assert.strictEqual(store.getState().items.f1.length, 2);
    });

    await check('unchanged feed sends nothing', async () => {
        const r = await pollAll();
        assert.strictEqual(r.newItems, 0);
        assert.strictEqual(sentMail.length, 0);
    });

    await check('a new post is emailed once, with the Mail.Send scope', async () => {
        feedBody = WORDPRESS_RSS(NEW_ITEM);
        const r = await pollAll();
        assert.strictEqual(r.newItems, 1);
        assert.strictEqual(r.emailed, 1);
        assert.strictEqual(sentMail.length, 1);
        const msg = sentMail[0].message;
        assert.strictEqual(msg.subject, 'New post: Brand new post (Shtetl-Optimized)');
        assert.strictEqual(msg.toRecipients[0].emailAddress.address, 'someone@example.edu');
        assert.ok(msg.body.content.includes('href="https://blog.test/?p=3"'));
        assert.ok(tokenScopes.includes('Mail.Send offline_access'));
        assert.strictEqual(store.getState().items.f1[0].title, 'Brand new post');

        const again = await pollAll();
        assert.strictEqual(again.newItems, 0);
        assert.strictEqual(sentMail.length, 1);
    });

    await check('a failed send is retried on the next check', async () => {
        feedBody = WORDPRESS_RSS(NEW_ITEM.replace(/p=3/g, 'p=4').replace('Brand new post', 'Another one'));
        mailFails = true;
        const r1 = await pollAll();
        assert.strictEqual(r1.newItems, 1);
        assert.strictEqual(r1.emailed, 0);
        assert.ok(r1.emailError);
        assert.strictEqual(store.getState().pendingAlerts.length, 1);

        mailFails = false;
        const r2 = await pollAll();
        assert.strictEqual(r2.newItems, 0);
        assert.strictEqual(r2.emailed, 1);
        assert.strictEqual(sentMail[1].message.subject, 'New post: Another one (Shtetl-Optimized)');
        assert.strictEqual(store.getState().pendingAlerts.length, 0);
    });

    await check('bell off → stored but not emailed', async () => {
        store.getState().feeds[0].notify = false;
        feedBody = WORDPRESS_RSS(NEW_ITEM.replace(/p=3/g, 'p=5').replace('Brand new post', 'Quiet one'));
        const r = await pollAll();
        assert.strictEqual(r.newItems, 1);
        assert.strictEqual(sentMail.length, 2);
        store.getState().feeds[0].notify = true;
    });

    await check('a broken feed is recorded, not fatal', async () => {
        feedBody = '<html>maintenance</html>';
        const r = await pollAll();
        assert.strictEqual(r.errors.length, 1);
        assert.match(store.getState().feeds[0].lastError ?? '', /not an RSS or Atom feed/);
    });

    await check('state survives on disk', async () => {
        await store.saveState();
        const onDisk = JSON.parse(fs.readFileSync(process.env.READER_STATE_FILE!, 'utf8'));
        assert.strictEqual(onDisk.feeds[0].id, 'f1');
        assert.strictEqual(onDisk.items.f1.length, 5);
    });

    globalThis.fetch = realFetch;
    console.log(`\n${passed} checks passed`);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
