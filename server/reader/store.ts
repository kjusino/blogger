/**
 * Reader state, kept as one JSON file (env.READER_STATE_FILE).
 *
 * In production that's /home/data/reader.json, the same persisted volume as
 * the Microsoft refresh token, so subscriptions and "already seen" posts
 * survive restarts and redeploys. If the file is ever lost, the next poll
 * re-baselines every feed silently instead of emailing old posts.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env } from '../env';
import type { FeedItem, FeedSub, ReaderState } from './types';

export const MAX_ITEMS_PER_FEED = 200;

/** Subscriptions a fresh state file starts with. */
const DEFAULT_FEEDS: { title: string; url: string; siteUrl: string }[] = [
    {
        title: 'Shtetl-Optimized (Scott Aaronson)',
        url: 'https://scottaaronson.blog/?feed=rss2',
        siteUrl: 'https://scottaaronson.blog/',
    },
    {
        title: 'Lean community blog',
        url: 'https://leanprover-community.github.io/blog/rss.xml',
        siteUrl: 'https://leanprover-community.github.io/blog/',
    },
    {
        // Levent Alpöge's homepage has no blog or feed, so follow his arXiv
        // papers through the arXiv API, which answers with an Atom feed.
        title: 'Levent Alpöge (arXiv papers)',
        url: 'https://export.arxiv.org/api/query?search_query=au:Alpoge&sortBy=submittedDate&sortOrder=descending&max_results=20',
        siteUrl: 'https://arxiv.org/search/?searchtype=author&query=Alpoge',
    },
];

export function newFeedId(): string {
    return crypto.randomBytes(5).toString('hex');
}

function defaultState(): ReaderState {
    const now = new Date().toISOString();
    return {
        version: 1,
        feeds: DEFAULT_FEEDS.map(
            (f): FeedSub => ({ id: newFeedId(), ...f, notify: true, addedAt: now })
        ),
        items: {},
        pendingAlerts: [],
    };
}

let state: ReaderState | null = null;

export function getState(): ReaderState {
    if (state) return state;
    try {
        const raw = fs.readFileSync(env.READER_STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as ReaderState;
        if (parsed.version !== 1 || !Array.isArray(parsed.feeds)) throw new Error('unknown format');
        parsed.items ??= {};
        parsed.pendingAlerts ??= [];
        state = parsed;
    } catch (e) {
        const missing = (e as NodeJS.ErrnoException).code === 'ENOENT';
        if (!missing) {
            // Keep the unreadable file for inspection rather than overwriting it.
            const aside = `${env.READER_STATE_FILE}.unreadable-${Date.now()}`;
            try {
                fs.renameSync(env.READER_STATE_FILE, aside);
            } catch {
                /* ignore */
            }
            console.error(`[reader] state file unreadable, moved to ${aside}:`, e);
        }
        state = defaultState();
        saveState();
    }
    return state;
}

let writing: Promise<void> = Promise.resolve();

/** Writes the state file atomically (temp file + rename), one write at a time. */
export function saveState(): Promise<void> {
    const snapshot = JSON.stringify(state, null, 1);
    writing = writing.then(async () => {
        const file = env.READER_STATE_FILE;
        const tmp = `${file}.tmp`;
        try {
            await fs.promises.mkdir(path.dirname(file), { recursive: true });
            await fs.promises.writeFile(tmp, snapshot, { mode: 0o600 });
            await fs.promises.rename(tmp, file);
        } catch (e) {
            console.error('[reader] failed to save state', e);
        }
    });
    return writing;
}

export function findFeed(id: string): FeedSub | undefined {
    return getState().feeds.find((f) => f.id === id);
}

/** Every stored item across feeds, newest first. */
export function allItems(): FeedItem[] {
    const s = getState();
    const live = new Set(s.feeds.map((f) => f.id));
    return Object.entries(s.items)
        .filter(([feedId]) => live.has(feedId))
        .flatMap(([, items]) => items)
        .sort((a, b) => itemTime(b).localeCompare(itemTime(a)));
}

export function itemTime(i: FeedItem): string {
    return i.published ?? i.firstSeenAt;
}
