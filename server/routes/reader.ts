import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../env';
import { safeFetch } from '../reader/safeFetch';
import { parseFeed, discoverFeedUrl, safeUrl } from '../reader/parse';
import { getState, saveState, findFeed, allItems, newFeedId } from '../reader/store';
import { mergeItems, pollAll, lastPoll } from '../reader/poller';
import { emailDisabledReason, sendTestEmail } from '../reader/mail';
import type { FeedSub, ParsedFeed } from '../reader/types';

export const readerRouter = Router();

const ITEM_LIMIT = 300;

function errorMessage(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}

readerRouter.get('/state', (_req: Request, res: Response) => {
    const s = getState();
    res.json({
        feeds: s.feeds.map((f) => ({
            id: f.id,
            url: f.url,
            siteUrl: f.siteUrl,
            title: f.title,
            notify: f.notify,
            addedAt: f.addedAt,
            lastCheckedAt: f.lastCheckedAt,
            lastSuccessAt: f.lastSuccessAt,
            lastError: f.lastError,
            itemCount: (s.items[f.id] ?? []).length,
        })),
        items: allItems().slice(0, ITEM_LIMIT),
        email: {
            to: env.READER_NOTIFY_TO,
            disabledReason: emailDisabledReason() ?? null,
            pending: s.pendingAlerts.length,
        },
        pollMinutes: env.READER_POLL_MINUTES,
        lastPoll,
    });
});

const AddSchema = z.object({
    url: z.string().trim().min(1).max(2000),
    title: z.string().trim().max(200).optional(),
    notify: z.boolean().default(true),
});

/** Fetches a URL as a feed; if it's an HTML page, follows its advertised feed link. */
async function resolveFeed(input: string): Promise<{ url: string; parsed: ParsedFeed; etag?: string; lastModified?: string }> {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`;
    const first = await safeFetch(withScheme);
    try {
        return { url: first.finalUrl, parsed: parseFeed(first.body, first.finalUrl), etag: first.etag, lastModified: first.lastModified };
    } catch (feedErr) {
        const discovered = discoverFeedUrl(first.body, first.finalUrl);
        if (!discovered) {
            throw new Error(`${errorMessage(feedErr)}, and the page doesn't advertise a feed`);
        }
        const second = await safeFetch(discovered);
        return { url: second.finalUrl, parsed: parseFeed(second.body, second.finalUrl), etag: second.etag, lastModified: second.lastModified };
    }
}

readerRouter.post('/feeds', async (req: Request, res: Response) => {
    const parsedBody = AddSchema.safeParse(req.body);
    if (!parsedBody.success) {
        res.status(400).json({ error: 'invalid input' });
        return;
    }
    const { url, title, notify } = parsedBody.data;

    let resolved;
    try {
        resolved = await resolveFeed(url);
    } catch (e) {
        res.status(422).json({ error: `Couldn't read a feed from that URL: ${errorMessage(e)}` });
        return;
    }

    const s = getState();
    if (s.feeds.some((f) => f.url === resolved.url)) {
        res.status(409).json({ error: 'You already follow that feed.' });
        return;
    }

    const now = new Date().toISOString();
    const feed: FeedSub = {
        id: newFeedId(),
        url: resolved.url,
        siteUrl: resolved.parsed.siteUrl || safeUrl(resolved.url),
        title: title || resolved.parsed.title,
        notify,
        addedAt: now,
        lastCheckedAt: now,
        etag: resolved.etag,
        lastModified: resolved.lastModified,
    };
    s.feeds.push(feed);
    // Existing posts become the baseline: no email for them.
    mergeItems(feed, resolved.parsed, now);
    await saveState();
    res.status(201).json({ id: feed.id, title: feed.title, url: feed.url, items: resolved.parsed.items.length });
});

const PatchSchema = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    notify: z.boolean().optional(),
});

readerRouter.patch('/feeds/:id', async (req: Request, res: Response) => {
    const parsed = PatchSchema.safeParse(req.body);
    const feed = findFeed(String(req.params.id));
    if (!parsed.success || !feed) {
        res.status(parsed.success ? 404 : 400).json({ error: parsed.success ? 'not found' : 'invalid input' });
        return;
    }
    if (parsed.data.title !== undefined) feed.title = parsed.data.title;
    if (parsed.data.notify !== undefined) feed.notify = parsed.data.notify;
    await saveState();
    res.json({ ok: true });
});

readerRouter.delete('/feeds/:id', async (req: Request, res: Response) => {
    const s = getState();
    const id = String(req.params.id);
    if (!findFeed(id)) {
        res.status(404).json({ error: 'not found' });
        return;
    }
    s.feeds = s.feeds.filter((f) => f.id !== id);
    delete s.items[id];
    s.pendingAlerts = s.pendingAlerts.filter((a) => a.feedId !== id);
    await saveState();
    res.json({ ok: true });
});

readerRouter.post('/refresh', async (_req: Request, res: Response) => {
    try {
        res.json(await pollAll());
    } catch (e) {
        res.status(500).json({ error: errorMessage(e) });
    }
});

readerRouter.post('/test-email', async (_req: Request, res: Response) => {
    const disabled = emailDisabledReason();
    if (disabled) {
        res.status(409).json({ error: `Email alerts are off: ${disabled}` });
        return;
    }
    try {
        await sendTestEmail();
        res.json({ ok: true, to: env.READER_NOTIFY_TO });
    } catch (e) {
        res.status(502).json({ error: errorMessage(e) });
    }
});
