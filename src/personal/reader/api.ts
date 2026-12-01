export interface ReaderFeed {
    id: string;
    url: string;
    siteUrl: string;
    title: string;
    notify: boolean;
    addedAt: string;
    lastCheckedAt?: string;
    lastSuccessAt?: string;
    lastError?: string;
    itemCount: number;
}

export interface ReaderItem {
    id: string;
    feedId: string;
    title: string;
    link: string;
    author?: string;
    published?: string;
    summary: string;
    firstSeenAt: string;
}

export interface PollSummary {
    checked: number;
    newItems: number;
    emailed: number;
    errors: { feedId: string; error: string }[];
    emailError?: string;
    finishedAt: string;
}

export interface ReaderState {
    feeds: ReaderFeed[];
    items: ReaderItem[];
    email: { to: string; disabledReason: string | null; pending: number };
    pollMinutes: number;
    lastPoll: PollSummary | null;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`/api/personal/reader${path}`, {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...init,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    return body as T;
}

export const fetchReaderState = () => call<ReaderState>('/state');

export const addFeed = (url: string, title?: string) =>
    call<{ id: string; title: string; items: number }>('/feeds', {
        method: 'POST',
        body: JSON.stringify({ url, title: title || undefined }),
    });

export const updateFeed = (id: string, patch: { title?: string; notify?: boolean }) =>
    call<{ ok: true }>(`/feeds/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
    });

export const removeFeed = (id: string) =>
    call<{ ok: true }>(`/feeds/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const refreshFeeds = () => call<PollSummary>('/refresh', { method: 'POST' });

export const sendTestEmail = () => call<{ ok: true; to: string }>('/test-email', { method: 'POST' });
