import { useCallback, useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
    fetchReaderState,
    addFeed,
    updateFeed,
    removeFeed,
    refreshFeeds,
    sendTestEmail,
    ReaderState,
    ReaderItem,
} from './api';
import '../personal.css';
import './reader.css';

const LAST_VISIT_KEY = 'reader:lastVisit';

// localStorage can throw (private mode, blocked storage); "new" badges are a nicety.
function readLastVisit(): string | null {
    try {
        return localStorage.getItem(LAST_VISIT_KEY);
    } catch {
        return null;
    }
}

function writeLastVisit(iso: string): void {
    try {
        localStorage.setItem(LAST_VISIT_KEY, iso);
    } catch {
        /* ignore */
    }
}

function formatDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(sameYear ? {} : { year: 'numeric' }),
    });
}

function timeAgo(iso?: string): string {
    if (!iso) return 'never';
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 48) return `${hours} h ago`;
    return `${Math.round(hours / 24)} days ago`;
}

export default function Reader() {
    const [state, setState] = useState<ReaderState | null>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState<'' | 'refresh' | 'add' | 'email'>('');
    const [selected, setSelected] = useState<string>('all');
    const [newUrl, setNewUrl] = useState('');
    const [newTitle, setNewTitle] = useState('');

    // Items first seen after the previous visit get a "new" badge.
    const previousVisit = useRef<string | null>(readLastVisit());
    useEffect(() => {
        writeLastVisit(new Date().toISOString());
    }, []);

    const load = useCallback(async () => {
        try {
            setState(await fetchReaderState());
            setError('');
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const feedTitles = useMemo(() => {
        const m = new Map<string, string>();
        state?.feeds.forEach((f) => m.set(f.id, f.title));
        return m;
    }, [state]);

    const isNew = (item: ReaderItem) =>
        previousVisit.current !== null && item.firstSeenAt > previousVisit.current;

    const newCounts = useMemo(() => {
        const m = new Map<string, number>();
        state?.items.forEach((i) => {
            if (isNew(i)) m.set(i.feedId, (m.get(i.feedId) ?? 0) + 1);
        });
        return m;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state]);

    const visibleItems = (state?.items ?? []).filter((i) => selected === 'all' || i.feedId === selected);

    async function onRefresh() {
        setBusy('refresh');
        setNotice('');
        try {
            const r = await refreshFeeds();
            const parts = [`${r.newItems} new post${r.newItems === 1 ? '' : 's'}`];
            if (r.emailed > 0) parts.push(`${r.emailed} emailed`);
            if (r.errors.length > 0) parts.push(`${r.errors.length} feed${r.errors.length === 1 ? '' : 's'} failed`);
            if (r.emailError) parts.push(`email: ${r.emailError}`);
            setNotice(parts.join(' · '));
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy('');
        }
    }

    async function onAdd(e: FormEvent) {
        e.preventDefault();
        if (!newUrl.trim()) return;
        setBusy('add');
        setNotice('');
        setError('');
        try {
            const r = await addFeed(newUrl.trim(), newTitle.trim());
            setNotice(`Following ${r.title} (${r.items} posts so far; you'll be emailed about new ones).`);
            setNewUrl('');
            setNewTitle('');
            await load();
            setSelected(r.id);
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        } finally {
            setBusy('');
        }
    }

    async function onToggleNotify(id: string, notify: boolean) {
        try {
            await updateFeed(id, { notify });
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    }

    async function onRename(id: string, current: string) {
        const title = window.prompt('Feed name', current)?.trim();
        if (!title || title === current) return;
        try {
            await updateFeed(id, { title });
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    }

    async function onRemove(id: string, title: string) {
        if (!window.confirm(`Stop following ${title}?`)) return;
        try {
            await removeFeed(id);
            if (selected === id) setSelected('all');
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    }

    async function onTestEmail() {
        setBusy('email');
        setNotice('');
        try {
            const r = await sendTestEmail();
            setNotice(`Test email sent to ${r.to}.`);
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy('');
        }
    }

    if (!state && !error) {
        return <p className="personal-loading">Loading feeds…</p>;
    }

    return (
        <div className="personal-page reader-page">
            <Link to="/personal" className="personal-back">&larr; Back</Link>
            <div className="personal-page-header">
                <h2>Reader</h2>
                <div className="reader-actions">
                    <button className="personal-btn" onClick={onTestEmail} disabled={busy !== '' || !!state?.email.disabledReason}>
                        {busy === 'email' ? 'Sending…' : 'Test email'}
                    </button>
                    <button className="personal-btn personal-btn-primary" onClick={onRefresh} disabled={busy !== ''}>
                        {busy === 'refresh' ? 'Checking…' : 'Check now'}
                    </button>
                </div>
            </div>

            {state && (
                <p className="personal-muted reader-status">
                    Checks every {state.pollMinutes} min
                    {state.lastPoll ? `, last ${timeAgo(state.lastPoll.finishedAt)}` : ''}.{' '}
                    {state.email.disabledReason
                        ? `Email alerts are off (${state.email.disabledReason}).`
                        : `New posts are emailed to ${state.email.to}.`}
                    {state.email.pending > 0 && ` ${state.email.pending} alert(s) waiting to send.`}
                </p>
            )}
            {error && <p className="personal-error">{error}</p>}
            {notice && <p className="reader-notice">{notice}</p>}

            <div className="reader-layout">
                <aside className="reader-sidebar">
                    <button
                        className={`reader-feed-btn ${selected === 'all' ? 'active' : ''}`}
                        onClick={() => setSelected('all')}
                    >
                        <span>All posts</span>
                        <span className="reader-count">{state?.items.length ?? 0}</span>
                    </button>
                    <ul className="reader-feeds">
                        {state?.feeds.map((f) => (
                            <li key={f.id} className={selected === f.id ? 'active' : ''}>
                                <button className="reader-feed-btn" onClick={() => setSelected(f.id)} title={f.url}>
                                    <span className="reader-feed-title">{f.title}</span>
                                    {f.lastError && (
                                        <span
                                            className="reader-feed-error"
                                            title={`Last check failed: ${f.lastError}`}
                                            aria-label={`Last check failed: ${f.lastError}`}
                                        >
                                            ⚠
                                        </span>
                                    )}
                                    {(newCounts.get(f.id) ?? 0) > 0 && (
                                        <span className="reader-count reader-count-new">{newCounts.get(f.id)}</span>
                                    )}
                                </button>
                                <div className="reader-feed-tools">
                                    <button
                                        onClick={() => onToggleNotify(f.id, !f.notify)}
                                        title={f.notify ? 'Email alerts on (click to turn off)' : 'Email alerts off (click to turn on)'}
                                        aria-label={f.notify ? `Turn off email alerts for ${f.title}` : `Turn on email alerts for ${f.title}`}
                                        className={f.notify ? 'on' : ''}
                                    >
                                        {f.notify ? '🔔' : '🔕'}
                                    </button>
                                    <button onClick={() => onRename(f.id, f.title)} title="Rename" aria-label={`Rename ${f.title}`}>
                                        ✎
                                    </button>
                                    <button onClick={() => onRemove(f.id, f.title)} title="Unfollow" aria-label={`Unfollow ${f.title}`}>
                                        ✕
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>

                    <form className="reader-add" onSubmit={onAdd}>
                        <label htmlFor="reader-url">Follow a blog</label>
                        <input
                            id="reader-url"
                            className="personal-input"
                            placeholder="Blog or feed URL"
                            value={newUrl}
                            onChange={(e) => setNewUrl(e.target.value)}
                            inputMode="url"
                            autoCapitalize="off"
                            autoCorrect="off"
                        />
                        <input
                            className="personal-input"
                            placeholder="Name (optional)"
                            value={newTitle}
                            onChange={(e) => setNewTitle(e.target.value)}
                        />
                        <button className="personal-btn" type="submit" disabled={busy !== '' || !newUrl.trim()}>
                            {busy === 'add' ? 'Adding…' : 'Follow'}
                        </button>
                        <p className="personal-muted reader-hint">
                            A blog's home page works too if it advertises its feed.
                        </p>
                    </form>
                </aside>

                <section className="reader-items" aria-live="polite">
                    {visibleItems.length === 0 && (
                        <p className="personal-muted">
                            No posts yet. Feeds are read on the first check after they're added.
                        </p>
                    )}
                    {visibleItems.map((item) => (
                        <article key={`${item.feedId}:${item.id}`} className="reader-item">
                            <div className="reader-item-meta">
                                {isNew(item) && <span className="reader-new">new</span>}
                                <span>{feedTitles.get(item.feedId)}</span>
                                {item.author && <span>· {item.author}</span>}
                                {item.published && <span>· {formatDate(item.published)}</span>}
                            </div>
                            <h3 className="reader-item-title">
                                {item.link ? (
                                    <a href={item.link} target="_blank" rel="noopener noreferrer">
                                        {item.title}
                                    </a>
                                ) : (
                                    item.title
                                )}
                            </h3>
                            {item.summary && <p className="reader-item-summary">{item.summary}</p>}
                        </article>
                    ))}
                </section>
            </div>
        </div>
    );
}
