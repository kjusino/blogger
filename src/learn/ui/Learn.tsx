import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../learn.css';
import { PACKS, packById } from '../packs';
import { buildSession, counts, dayKey, review, streak } from '../engine/scheduler';
import { loadProgress, resetProgress, saveProgress } from '../engine/storage';
import { Grade, Pack, PackProgress } from '../engine/types';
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
        setPos((p) => p + 1);
        window.scrollTo({ top: 0 });
    };

    const unit = pack.units.find((u) => u.id === unitId);

    return (
        <div className={`lr-page lr-session${queue.length && !done && current?.card.source?.embed ? ' is-wide' : ''}`}>
            <div className="lr-session-top">
                <Link to={`/learn/${pack.id}`} className="lr-back">
                    ← {unit ? unit.title : pack.title}
                </Link>
                {!done && (
                    <span className="lr-count">
                        {pos + 1} / {queue.length}
                    </span>
                )}
            </div>
            <div className="lr-bar is-session">
                <span style={{ width: `${queue.length ? (100 * pos) / queue.length : 100}%` }} />
            </div>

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
                    <div className="lr-where">
                        {pack.units.find((u) => u.id === current.unitId)?.title} ·{' '}
                        {pack.units
                            .find((u) => u.id === current.unitId)
                            ?.topics.find((t) => t.id === current.topicId)?.title}
                    </div>
                    <div className={`lr-split${current.card.source?.embed ? ' has-reader' : ''}`}>
                        {current.card.source?.embed && <Reader source={current.card.source} />}
                        <CardView key={`${current.card.id}-${pos}`} card={current.card} onDone={onDone} />
                    </div>
                </>
            )}
        </div>
    );
};

const NotFound = () => (
    <div className="lr-page">
        <h1>Not found</h1>
        <Link to="/learn">Back to all subjects</Link>
    </div>
);
