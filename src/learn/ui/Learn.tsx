import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../learn.css';
import { PACKS, packById } from '../packs';
import { allCards, buildSession, counts, dayKey, isDue, review, streak } from '../engine/scheduler';
import { loadProgress, resetProgress, saveProgress } from '../engine/storage';
import { Card, CardState, Grade, Pack, PackProgress } from '../engine/types';
import { warmPython } from '../engine/python';
import { CardView } from './CardView';
import { Reader } from './Reader';

const NEW_PER_SESSION = 10;

// Point the "Add to Home Screen" manifest at /learn while you're here, so the
// installed icon opens the learning app rather than the blog's home page.
const useLearnManifest = () => {
    useEffect(() => {
        const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
        if (!link) return;
        const prev = link.getAttribute('href');
        link.setAttribute('href', '/learn-manifest.json');
        return () => {
            if (prev) link.setAttribute('href', prev);
        };
    }, []);
};

const usePack = (pack: Pack | undefined) => {
    const [progress, setProgress] = useState<PackProgress>(() => (pack ? loadProgress(pack.id) : loadProgress('')));
    useEffect(() => {
        if (pack) setProgress(loadProgress(pack.id));
    }, [pack]);
    const save = (p: PackProgress) => {
        setProgress(p);
        if (pack) saveProgress(pack.id, p);
    };
    return [progress, save] as const;
};


// One line of a card's question, for lists.
const preview = (card: Card): string => {
    const text = card.prompt.replace(/[`*]/g, '').split('\n')[0].trim();
    return text.length > 90 ? `${text.slice(0, 88)}…` : text;
};

const status = (s: CardState | undefined, now: number): { label: string; cls: string } => {
    if (!s) return { label: 'New', cls: 'is-new' };
    if (s.due <= now) return { label: 'Due', cls: 'is-due' };
    if (s.reps >= 2) return { label: 'Learned', cls: 'is-learned' };
    return { label: 'Learning', cls: 'is-learning' };
};

// Records a practice answer only if the card was new or due, so browsing
// cards you already know doesn't push their next review around.
const recordIfScheduled = (progress: PackProgress, cardId: string, g: Grade): PackProgress | null => {
    const now = Date.now();
    const s = progress.cards[cardId];
    if (s && !isDue(s, now)) return null;
    return {
        ...progress,
        cards: { ...progress.cards, [cardId]: review(s, g, now) },
        days: { ...progress.days, [dayKey(now)]: (progress.days[dayKey(now)] ?? 0) + 1 },
    };
};

// ── /learn ──────────────────────────────────────────────────────────────────

export const LearnHome = () => {
    useLearnManifest();
    const now = Date.now();
    return (
        <div className="lr-page">
            <header className="lr-header">
                <div className="lr-eyebrow">Learn in public</div>
                <h1>Study with me</h1>
                <p className="lr-lede">
                    What I'm learning, as exercises you do, not read. Every card asks you to produce an answer: a
                    number, a shape, a line of code, or an explanation. Spaced repetition brings back what you're about
                    to forget.
                </p>
            </header>
            {PACKS.map((pack) => {
                const progress = loadProgress(pack.id);
                const c = counts(pack, progress, now);
                const s = streak(progress, now);
                return (
                    <Link key={pack.id} to={`/learn/${pack.id}`} className="lr-pack">
                        <div className="lr-pack-title">{pack.title}</div>
                        <div className="lr-pack-tagline">{pack.tagline}</div>
                        <div className="lr-stats">
                            <span>
                                <b>{c.due}</b> due
                            </span>
                            <span>
                                <b>{c.learned}</b>/{c.total} learned
                            </span>
                            <span>
                                <b>{s}</b> day streak
                            </span>
                        </div>
                    </Link>
                );
            })}
        </div>
    );
};

// ── /learn/:packId ──────────────────────────────────────────────────────────

export const PackPage = () => {
    useLearnManifest();
    const { packId } = useParams();
    const pack = packById(packId);
    const [progress, save] = usePack(pack);
    const navigate = useNavigate();
    if (!pack) return <NotFound />;
    const now = Date.now();
    const all = counts(pack, progress, now);
    const today = all.due + Math.min(NEW_PER_SESSION, all.fresh);

    return (
        <div className="lr-page">
            <Link to="/learn" className="lr-back">
                ← All subjects
            </Link>
            <header className="lr-header">
                <h1>{pack.title}</h1>
                <p className="lr-lede">{pack.tagline}</p>
                <div className="lr-stats">
                    <span>
                        <b>{all.due}</b> due
                    </span>
                    <span>
                        <b>{all.learned}</b>/{all.total} learned
                    </span>
                    <span>
                        <b>{streak(progress, now)}</b> day streak
                    </span>
                </div>
                <button
                    className="lr-btn is-primary is-big"
                    disabled={today === 0}
                    onClick={() => navigate(`/learn/${pack.id}/session`)}
                >
                    {today === 0 ? 'All caught up for now' : `Study today (${today} cards)`}
                </button>
            </header>

            <ol className="lr-units">
                {pack.units.map((u, i) => {
                    const c = counts(pack, progress, now, u.id);
                    const planned = u.topics.length === 0;
                    const pct = c.total ? Math.round((100 * c.learned) / c.total) : 0;
                    return (
                        <li key={u.id} className={`lr-unit ${planned ? 'is-planned' : ''}`}>
                            <div className="lr-unit-num">{i + 1}</div>
                            <div className="lr-unit-body">
                                <div className="lr-unit-title">{u.title}</div>
                                <div className="lr-unit-summary">{u.summary}</div>
                                {!planned && (
                                    <>
                                        <div className="lr-bar" aria-label={`${pct}% learned`}>
                                            <span style={{ width: `${pct}%` }} />
                                        </div>
                                        <div className="lr-unit-meta">
                                            {c.learned}/{c.total} learned · {c.due} due · {c.fresh} new
                                        </div>
                                    </>
                                )}
                                <div className="lr-readings">
                                    {u.readings.map((r) => (
                                        <a key={r.url + r.label} href={r.url} target="_blank" rel="noreferrer">
                                            {r.label} ↗
                                        </a>
                                    ))}
                                </div>
                                {!planned && (
                                    <details className="lr-questions">
                                        <summary>See all {c.total} questions</summary>
                                        {u.topics.map((t) => (
                                            <div key={t.id} className="lr-q-topic">
                                                <div className="lr-q-topic-title">{t.title}</div>
                                                <ol className="lr-q-list">
                                                    {t.cards.map((card) => {
                                                        const st = status(progress.cards[card.id], now);
                                                        return (
                                                            <li key={card.id}>
                                                                <Link
                                                                    to={`/learn/${pack.id}/practice?topic=${t.id}&card=${card.id}`}
                                                                    className="lr-q"
                                                                >
                                                                    <span className="lr-q-text">{preview(card)}</span>
                                                                    <span className={`lr-chip ${st.cls}`}>{st.label}</span>
                                                                </Link>
                                                            </li>
                                                        );
                                                    })}
                                                </ol>
                                            </div>
                                        ))}
                                    </details>
                                )}
                                {planned ? (
                                    <div className="lr-unit-meta">Exercises coming soon. The reading is ready.</div>
                                ) : (
                                    <button
                                        className="lr-btn"
                                        disabled={c.due + c.fresh === 0}
                                        onClick={() => navigate(`/learn/${pack.id}/session?unit=${u.id}`)}
                                    >
                                        {c.due + c.fresh === 0 ? 'Nothing due' : 'Study this unit'}
                                    </button>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>

            <footer className="lr-footer">
                <div>
                    Follows{' '}
                    {pack.sources.map((s, i) => (
                        <span key={s.url}>
                            {i > 0 && ' and '}
                            <a href={s.url} target="_blank" rel="noreferrer">
                                {s.label}
                            </a>
                        </span>
                    ))}
                    . The exercises are original. Progress is saved in this browser.
                </div>
                <button
                    className="lr-btn is-quiet"
                    onClick={() => {
                        if (window.confirm('Erase all your progress in this subject on this device?')) {
                            resetProgress(pack.id);
                            save(loadProgress(pack.id));
                        }
                    }}
                >
                    Reset my progress
                </button>
            </footer>
        </div>
    );
};

// ── /learn/:packId/session ──────────────────────────────────────────────────

export const Session = () => {
    useLearnManifest();
    const { packId } = useParams();
    const [params] = useSearchParams();
    const unitId = params.get('unit') ?? undefined;
    const pack = packById(packId);
    const [progress, save] = usePack(pack);
    // The queue is fixed when the session starts; cards you miss are appended
    // again at the end so you finish the session having got them right.
    const initial = useMemo(
        () => (pack ? buildSession(pack, loadProgress(pack.id), Date.now(), NEW_PER_SESSION, unitId) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [pack?.id, unitId],
    );
    const [queue, setQueue] = useState(initial);
    const [pos, setPos] = useState(0);
    const [stats, setStats] = useState({ right: 0, again: 0 });
    // Looking back at an earlier card: its index, or null when on the current one.
    const [view, setView] = useState<number | null>(null);
    // How each answered position went, for the circles: right or missed.
    const [results, setResults] = useState<Record<number, 'right' | 'again'>>({});

    useEffect(() => {
        if (initial.some((l) => l.card.kind === 'code')) warmPython();
    }, [initial]);

    if (!pack) return <NotFound />;

    const done = pos >= queue.length;
    const current = queue[pos];

    const onDone = (g: Grade) => {
        const now = Date.now();
        const next: PackProgress = {
            ...progress,
            cards: { ...progress.cards, [current.card.id]: review(progress.cards[current.card.id], g, now) },
            days: { ...progress.days, [dayKey(now)]: (progress.days[dayKey(now)] ?? 0) + 1 },
        };
        save(next);
        if (g === 1) setQueue((q) => [...q, current]);
        setStats((s) => (g === 1 ? { ...s, again: s.again + 1 } : { ...s, right: s.right + 1 }));
        setResults((r) => ({ ...r, [pos]: g === 1 ? 'again' : 'right' }));
        setPos((p) => p + 1);
        window.scrollTo({ top: 0 });
    };

    const go = (i: number | null) => {
        setView(i === null || i >= pos ? null : Math.max(0, i));
        window.scrollTo({ top: 0 });
    };
    const looking = view !== null ? queue[view] : null;

    // Skip the card in front of you: it moves to the end of the session,
    // ungraded, and the next card slides in.
    // Tapping a circle: an answered card opens to look back at; an upcoming
    // one is brought forward to answer now.
    const pick = (i: number) => {
        if (i < pos) return go(i);
        if (i > pos) setQueue((q) => [...q.slice(0, pos), q[i], ...q.slice(pos, i), ...q.slice(i + 1)]);
        go(null);
    };

    const skip = () => {
        setQueue((q) => [...q.slice(0, pos), ...q.slice(pos + 1), q[pos]]);
        window.scrollTo({ top: 0 });
    };

    const unit = pack.units.find((u) => u.id === unitId);

    return (
        <div className={`lr-page lr-session${queue.length && !done && (looking ?? current)?.card.source?.embed ? ' is-wide' : ''}`}>
            <div className="lr-session-top">
                <Link to={`/learn/${pack.id}`} className="lr-back">
                    ← {unit ? unit.title : pack.title}
                </Link>
                {!done && (
                    <span className="lr-count">
                        {(view ?? pos) + 1} / {queue.length}
                    </span>
                )}
            </div>
            {!done && queue.length > 0 && (
                <Dots
                    label="Questions in this session"
                    current={view ?? pos}
                    onPick={pick}
                    items={queue.map((l, i) => {
                        const r = results[i];
                        return {
                            key: `${l.card.id}-${i}`,
                            cls: r === 'right' ? 'is-learned' : r === 'again' ? 'is-due' : 'is-new',
                            label: r === 'right' ? 'Right' : r === 'again' ? 'Missed, coming back' : i === pos ? 'Now' : 'Up next',
                        };
                    })}
                />
            )}

            {queue.length === 0 ? (
                <div className="lr-finished">
                    <h2>Nothing due right now</h2>
                    <p>Come back tomorrow, or pick a unit with new cards.</p>
                    <Link to={`/learn/${pack.id}`} className="lr-btn is-primary">
                        Back to {pack.title}
                    </Link>
                </div>
            ) : done ? (
                <div className="lr-finished">
                    <h2>Session done</h2>
                    <p>
                        {stats.right} right{stats.again ? `, ${stats.again} to see again soon` : ''}. Streak:{' '}
                        {streak(progress, Date.now())} day{streak(progress, Date.now()) === 1 ? '' : 's'}.
                    </p>
                    <Link to={`/learn/${pack.id}`} className="lr-btn is-primary">
                        Back to {pack.title}
                    </Link>
                </div>
            ) : (
                <>
                    <SessionNav
                        index={view ?? pos}
                        total={view !== null ? pos + 1 : pos < queue.length - 1 ? pos + 2 : pos + 1}
                        onPrev={() => go((view ?? pos) - 1)}
                        onNext={() => (view !== null ? go(view + 1) : skip())}
                        nextLabel={view !== null ? undefined : 'Skip ›'}
                        backLabel={view !== null ? 'Back to current' : undefined}
                        onBack={() => go(null)}
                    />
                    {looking ? (
                        <>
                            <div className="lr-note">Looking back at an earlier card. Answers here aren't graded.</div>
                            <Where pack={pack} unitId={looking.unitId} topicId={looking.topicId} />
                            <CardPane
                                key={`back-${looking.card.id}-${view}`}
                                card={looking.card}
                                onDone={() => go((view ?? 0) + 1)}
                            />
                        </>
                    ) : (
                        <>
                            <Where pack={pack} unitId={current.unitId} topicId={current.topicId} />
                            <CardPane key={`${current.card.id}-${pos}`} card={current.card} onDone={onDone} />
                        </>
                    )}
                </>
            )}
        </div>
    );
};


// ── Shared pieces of the card screens ──────────────────────────────────────

const Where = ({ pack, unitId, topicId }: { pack: Pack; unitId: string; topicId: string }) => {
    const unit = pack.units.find((u) => u.id === unitId);
    return (
        <div className="lr-where">
            {unit?.title} · {unit?.topics.find((t) => t.id === topicId)?.title}
        </div>
    );
};

// The card, with its textbook section beside it (wide screens) or above it.
const CardPane = ({ card, onDone }: { card: Card; onDone: (g: Grade) => void }) => (
    <div className={`lr-split${card.source?.embed ? ' has-reader' : ''}`}>
        {card.source?.embed && <Reader source={card.source} />}
        <CardView card={card} onDone={onDone} />
    </div>
);


// One numbered circle per question: where you are, how each went, and a
// way to jump to any of them. Used by daily sessions and section practice.
const Dots = ({
    items,
    current,
    onPick,
    label,
}: {
    items: { key: string; cls: string; label: string }[];
    current: number;
    onPick: (i: number) => void;
    label: string;
}) => (
    <div className="lr-dots" aria-label={label}>
        {items.map((d, i) => (
            <button
                key={d.key}
                className={`lr-dot ${d.cls}${i === current ? ' is-current' : ''}`}
                onClick={() => onPick(i)}
                aria-label={`Question ${i + 1}: ${d.label}`}
                aria-current={i === current}
            >
                {i + 1}
            </button>
        ))}
    </div>
);

const SessionNav = ({
    index,
    total,
    onPrev,
    onNext,
    backLabel,
    onBack,
    nextLabel,
}: {
    index: number;
    total: number;
    onPrev: () => void;
    onNext: () => void;
    backLabel?: string;
    onBack?: () => void;
    nextLabel?: string;
}) => (
    <div className="lr-nav">
        <button className="lr-nav-btn" onClick={onPrev} disabled={index <= 0} aria-label="Previous question">
            ‹ Previous
        </button>
        {backLabel && onBack ? (
            <button className="lr-nav-btn is-accent" onClick={onBack}>
                {backLabel}
            </button>
        ) : (
            <span />
        )}
        <button className="lr-nav-btn" onClick={onNext} disabled={index >= total - 1} aria-label={nextLabel ? 'Skip this question for now' : 'Next question'}>
            {nextLabel ?? 'Next ›'}
        </button>
    </div>
);

// ── /learn/:packId/practice?topic=…&card=… ─────────────────────────────────
// Every question in a section, in order, to move through freely. New and due
// cards still count toward your schedule; ones you already know don't move.

export const Practice = () => {
    useLearnManifest();
    const { packId } = useParams();
    const [params, setParams] = useSearchParams();
    const pack = packById(packId);
    const [progress, save] = usePack(pack);
    const topicId = params.get('topic') ?? '';
    const items = pack ? allCards(pack).filter((c) => c.topicId === topicId) : [];
    const found = items.findIndex((c) => c.card.id === params.get('card'));
    const index = found < 0 ? 0 : found;
    const item = items[index];

    useEffect(() => {
        if (items.some((l) => l.card.kind === 'code')) warmPython();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topicId]);

    if (!pack || !item) return <NotFound />;
    const now = Date.now();

    const goTo = (i: number) => {
        const next = items[Math.min(items.length - 1, Math.max(0, i))];
        setParams({ topic: topicId, card: next.card.id });
        window.scrollTo({ top: 0 });
    };

    const onDone = (g: Grade) => {
        const next = recordIfScheduled(progress, item.card.id, g);
        if (next) save(next);
        if (index < items.length - 1) goTo(index + 1);
    };

    const topic = pack.units.find((u) => u.id === item.unitId)?.topics.find((t) => t.id === topicId);

    return (
        <div className={`lr-page lr-session${item.card.source?.embed ? ' is-wide' : ''}`}>
            <div className="lr-session-top">
                <Link to={`/learn/${pack.id}`} className="lr-back">
                    ← {pack.title}
                </Link>
                <span className="lr-count">
                    {index + 1} / {items.length}
                </span>
            </div>
            <Dots
                label={`Questions in ${topic?.title}`}
                current={index}
                onPick={goTo}
                items={items.map((l) => {
                    const st = status(progress.cards[l.card.id], now);
                    return { key: l.card.id, cls: st.cls, label: st.label };
                })}
            />
            <SessionNav
                index={index}
                total={items.length}
                onPrev={() => goTo(index - 1)}
                onNext={() => goTo(index + 1)}
            />
            <Where pack={pack} unitId={item.unitId} topicId={topicId} />
            <CardPane key={item.card.id} card={item.card} onDone={onDone} />
        </div>
    );
};

const NotFound = () => (
    <div className="lr-page">
        <h1>Not found</h1>
        <Link to="/learn">Back to all subjects</Link>
    </div>
);
