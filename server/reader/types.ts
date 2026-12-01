export interface FeedSub {
    id: string;
    url: string; // the RSS/Atom URL that gets polled
    siteUrl: string; // the blog's home page, from the feed itself
    title: string;
    notify: boolean; // email when a new post shows up
    addedAt: string; // ISO
    lastCheckedAt?: string; // ISO, last attempt
    lastSuccessAt?: string; // ISO, last successful fetch + parse
    lastError?: string;
    etag?: string;
    lastModified?: string;
}

export interface FeedItem {
    id: string; // guid / Atom id, falling back to the link
    feedId: string;
    title: string;
    link: string;
    author?: string;
    published?: string; // ISO, as the feed reports it
    summary: string; // plain text, trimmed
    firstSeenAt: string; // ISO, when this server first saw it
}

export interface ReaderState {
    version: 1;
    feeds: FeedSub[];
    items: Record<string, FeedItem[]>; // feedId → newest first
    // Alerts that failed to send; retried on the next poll.
    pendingAlerts: { feedId: string; itemId: string }[];
}

/** A feed after fetching and parsing, before it is merged into state. */
export interface ParsedFeed {
    title: string;
    siteUrl: string;
    items: Omit<FeedItem, 'feedId' | 'firstSeenAt'>[];
}
