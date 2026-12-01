/**
 * Checks every subscribed feed on a timer and emails new posts.
 *
 * - The first successful fetch of a feed is a silent baseline: its existing
 *   posts are recorded as seen and nothing is emailed.
 * - Later fetches email only posts whose id hasn't been seen before, as one
 *   digest per check. At most MAX_ALERTS_PER_FEED per feed per check, so a
 *   feed that changes its ids can't flood the inbox.
 * - Alerts that fail to send stay queued in state and go out next check.
 */
import { env } from '../env';
import { safeFetch } from './safeFetch';
import { parseFeed } from './parse';
import { getState, saveState, findFeed, itemTime, MAX_ITEMS_PER_FEED } from './store';
import { emailDisabledReason, sendNewPostsEmail, AlertEntry } from './mail';
import type { FeedItem, FeedSub, ParsedFeed } from './types';

const MAX_ALERTS_PER_FEED = 10;
const MAX_PENDING_ALERTS = 100;

export interface CheckResult {
    feedId: string;
    newItems: FeedItem[]; // after the baseline only
    baseline: boolean;
    error?: string;
}

/**
 * Merges freshly parsed items into a feed's stored items.
 * Returns the ones not seen before (empty on a baseline).
 */
export function mergeItems(feed: FeedSub, parsed: ParsedFeed, now: string): { fresh: FeedItem[]; baseline: boolean } {
    const s = getState();
    const existing = s.items[feed.id] ?? [];
    const seen = new Set(existing.map((i) => i.id));
    const baseline = !feed.lastSuccessAt;

    const fresh: FeedItem[] = [];
    for (const p of parsed.items) {
        if (!p.id || seen.has(p.id)) continue;
        seen.add(p.id);
        fresh.push({ ...p, feedId: feed.id, firstSeenAt: now });
    }

    s.items[feed.id] = [...fresh, ...existing]
        .sort((a, b) => itemTime(b).localeCompare(itemTime(a)))
        .slice(0, MAX_ITEMS_PER_FEED);
    if (!feed.siteUrl && parsed.siteUrl) feed.siteUrl = parsed.siteUrl;
    feed.lastSuccessAt = now;
    feed.lastError = undefined;

    return { fresh: baseline ? [] : fresh, baseline };
}

/** Fetches one feed and merges its items into state (does not save or email). */
export async function checkFeed(feed: FeedSub): Promise<CheckResult> {
    const now = new Date().toISOString();
    try {
        const res = await safeFetch(feed.url, { etag: feed.etag, lastModified: feed.lastModified });
        // The feed may have been removed while we were waiting on the network.
        const live = findFeed(feed.id);
        if (!live) return { feedId: feed.id, newItems: [], baseline: false };
        live.lastCheckedAt = now;

        if (res.status === 304) {
            live.lastSuccessAt ??= now;
            live.lastError = undefined;
            return { feedId: feed.id, newItems: [], baseline: false };
        }
        const parsed = parseFeed(res.body, res.finalUrl);
        live.etag = res.etag;
        live.lastModified = res.lastModified;
        const { fresh, baseline } = mergeItems(live, parsed, now);
        return { feedId: feed.id, newItems: fresh, baseline };
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const live = findFeed(feed.id);
        if (live) {
            live.lastCheckedAt = now;
            live.lastError = message.slice(0, 300);
        }
        return { feedId: feed.id, newItems: [], baseline: false, error: message };
    }
}

/** Sends queued alerts. Leaves them queued if sending fails. */
async function flushAlerts(): Promise<{ sent: number; error?: string }> {
    const s = getState();
    if (s.pendingAlerts.length === 0) return { sent: 0 };
    const disabled = emailDisabledReason();
    if (disabled) {
        // Nothing will send them; don't let them pile up.
        s.pendingAlerts = [];
        return { sent: 0, error: `email off: ${disabled}` };
    }

    const entries: AlertEntry[] = [];
    for (const a of s.pendingAlerts) {
        const feed = findFeed(a.feedId);
        const item = s.items[a.feedId]?.find((i) => i.id === a.itemId);
        if (feed && item && feed.notify) entries.push({ feedTitle: feed.title, item });
    }
    try {
        await sendNewPostsEmail(entries);
        s.pendingAlerts = [];
        return { sent: entries.length };
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        console.error('[reader] alert email failed, will retry next check:', message);
        return { sent: 0, error: message };
    }
}

export interface PollSummary {
    checked: number;
    newItems: number;
    emailed: number;
    errors: { feedId: string; error: string }[];
    emailError?: string;
    finishedAt: string;
}

let running: Promise<PollSummary> | null = null;
export let lastPoll: PollSummary | null = null;

/** Checks all feeds (one at a time; there are only a handful) and sends alerts. */
export function pollAll(): Promise<PollSummary> {
    if (running) return running;
    running = (async () => {
        const s = getState();
        const feeds = [...s.feeds];
        let newCount = 0;
        const errors: PollSummary['errors'] = [];

        for (const feed of feeds) {
            const r = await checkFeed(feed);
            if (r.error) errors.push({ feedId: r.feedId, error: r.error });
            newCount += r.newItems.length;
            const live = findFeed(r.feedId);
            if (live?.notify && r.newItems.length > 0) {
                const toAlert = r.newItems.slice(0, MAX_ALERTS_PER_FEED);
                if (r.newItems.length > toAlert.length) {
                    console.warn(`[reader] ${live.title}: ${r.newItems.length} new items at once, alerting on ${toAlert.length}`);
                }
                s.pendingAlerts.push(...toAlert.map((i) => ({ feedId: live.id, itemId: i.id })));
            }
        }
        s.pendingAlerts = s.pendingAlerts.slice(-MAX_PENDING_ALERTS);
        await saveState();

        const mail = await flushAlerts();
        await saveState();

        const summary: PollSummary = {
            checked: feeds.length,
            newItems: newCount,
            emailed: mail.sent,
            errors,
            emailError: mail.error,
            finishedAt: new Date().toISOString(),
        };
        lastPoll = summary;
        if (newCount > 0 || errors.length > 0) {
            console.log(`[reader] checked ${feeds.length} feeds: ${newCount} new, ${mail.sent} emailed, ${errors.length} errors`);
        }
        return summary;
    })().finally(() => {
        running = null;
    });
    return running;
}

let started = false;

export function startReaderPoller(): void {
    if (started) return;
    started = true;
    const every = env.READER_POLL_MINUTES * 60_000;
    const run = () => pollAll().catch((e) => console.error('[reader] poll crashed', e));
    // First check shortly after boot, then on the interval.
    setTimeout(run, 60_000).unref();
    setInterval(run, every).unref();
    console.log(`[reader] checking feeds every ${env.READER_POLL_MINUTES} min; alerts ${emailDisabledReason() ? `off (${emailDisabledReason()})` : `to ${env.READER_NOTIFY_TO}`}`);
}
