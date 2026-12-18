import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import allData from '../articles/allData';
import {
    createSolarSystem,
    MoonDef,
    PlanetDef,
    SolarSystem,
} from './space/solarSystem';
import './space/space.css';

// ── Types ────────────────────────────────────────────────────────────────────

// The graph is drawn as a solar system (see ./space/solarSystem.ts): Kenneth
// is the sun, theme nodes are planets, and post nodes are moons of the
// theme(s) that RAW_LINKS connect them to. A post linked to two themes rides a
// shared lane between both planets. scripts/check-graph.ts reads NODES and
// RAW_LINKS from this file, so every post keeps `id` and `route` together.
//
// The scene is drawn in WebGL2 (./space/cinemaScene.ts). Browsers without it
// get the 2D SVG version; add ?graph=2d to the address to see that one.
//
// Space looks the same whatever the site theme is: this page is always dark.
// The sun still switches the theme for the rest of the site.

interface GraphNode {
    id: string;
    label: string;
    type: 'root' | 'theme' | 'post';
    route?: string;
    theme?: string;
    // Canonical-ordered theme keys for a post node (informational; the moon's
    // planets come from RAW_LINKS).
    themes?: string[];
    color: string;
    r: number;
    labelLines?: string[];
}

interface RawLink {
    source: string;
    target: string;
}

// ── Graph data ───────────────────────────────────────────────────────────────

const THEME_COLORS: Record<string, string> = {
    math: '#fb7185', // red
    cs: '#f59e0b', // amber
    physics: '#4ade80', // green
    culture: '#22d3ee', // blue
};

// Planets from the sun outwards. Themes that share posts sit next to each
// other so their shared lane runs between them.
const ORBIT_ORDER = ['math', 'cs', 'culture', 'physics'];
const RINGED_PLANETS = new Set(['physics']);

const NODES: GraphNode[] = [
    // Root
    { id: 'kenneth', label: 'Kenneth', type: 'root', r: 30, color: '#ffffff' },

    // Theme nodes
    {
        id: 'math',
        label: 'Math',
        type: 'theme',
        r: 20,
        color: THEME_COLORS.math,
        theme: 'math',
        labelLines: ['MATH'],
    },
    {
        id: 'cs',
        label: 'Computer Science',
        type: 'theme',
        r: 20,
        color: THEME_COLORS.cs,
        theme: 'cs',
        labelLines: ['COMPUTER', 'SCIENCE'],
    },
    {
        id: 'physics',
        label: 'Physics',
        type: 'theme',
        r: 20,
        color: THEME_COLORS.physics,
        theme: 'physics',
        labelLines: ['PHYSICS'],
    },
    {
        id: 'culture',
        label: 'Culture',
        type: 'theme',
        r: 20,
        color: THEME_COLORS.culture,
        theme: 'culture',
        labelLines: ['CULTURE'],
    },

    // Blog post leaf nodes
    {
        id: 'rust',
        label: 'Getting Rusty',
        type: 'post',
        route: '/rust',
        r: 11,
        color: THEME_COLORS.cs,
        theme: 'cs',
    },
    {
        id: 'ai_engineering',
        label: 'AI Engineering',
        type: 'post',
        route: '/ai-engineering',
        r: 11,
        color: THEME_COLORS.cs,
        theme: 'cs',
    },
    {
        id: 'lean_grad',
        label: "Lean'in'",
        type: 'post',
        route: '/lean',
        r: 11,
        color: THEME_COLORS.math,
        theme: 'math',
        themes: ['math', 'cs'],
    },
    {
        id: 'less_is_more',
        label: 'Big Proof',
        type: 'post',
        route: '/big-proof',
        r: 11,
        color: THEME_COLORS.math,
        theme: 'math',
        themes: ['math', 'cs'],
    },
    {
        id: 'about',
        label: 'About Me',
        type: 'post',
        route: '/about',
        r: 11,
        color: THEME_COLORS.culture,
        theme: 'culture',
    },
];

const RAW_LINKS: RawLink[] = [
    { source: 'kenneth', target: 'math' },
    { source: 'kenneth', target: 'cs' },
    { source: 'kenneth', target: 'physics' },
    { source: 'kenneth', target: 'culture' },
    { source: 'cs', target: 'rust' },
    { source: 'cs', target: 'ai_engineering' },
    { source: 'cs', target: 'lean_grad' },
    { source: 'math', target: 'lean_grad' },
    { source: 'cs', target: 'less_is_more' },
    { source: 'math', target: 'less_is_more' },
    { source: 'culture', target: 'about' },
];

// ── Derived solar-system data ────────────────────────────────────────────────

const themeIds = new Set(
    NODES.filter((n) => n.type === 'theme').map((n) => n.id),
);

const PLANETS: PlanetDef[] = ORBIT_ORDER.map((id) =>
    NODES.find((n) => n.id === id),
)
    .concat(
        NODES.filter(
            (n) => n.type === 'theme' && !ORBIT_ORDER.includes(n.id),
        ),
    )
    .filter((n): n is GraphNode => !!n)
    .map((n) => ({
        id: n.id,
        label: n.label,
        labelLines: n.labelLines ?? [n.label.toUpperCase()],
        ringed: RINGED_PLANETS.has(n.id),
    }));

const planetOrder = PLANETS.map((p) => p.id);

const MOONS: MoonDef[] = NODES.filter(
    (n) => n.type === 'post' && n.route,
).map((n) => {
    const linked = RAW_LINKS.filter(
        (l) => l.target === n.id && themeIds.has(l.source),
    ).map((l) => l.source);
    const themes = (linked.length ? linked : [n.theme ?? 'cs']).sort(
        (a, b) => planetOrder.indexOf(a) - planetOrder.indexOf(b),
    );
    return { id: n.id, label: n.label, route: n.route as string, themes };
});

const THEME_NAMES: Record<string, string> = Object.fromEntries(
    NODES.filter((n) => n.type === 'theme').map((n) => [n.id, n.label]),
);

// Card details (full title, date, thumbnail) come from the article data.
interface MoonInfo {
    title: string;
    date?: string;
    iso?: string;
    thumb?: string;
    themes: string[];
    route: string;
}

const loadThumb = (file?: string): string | undefined => {
    if (!file) return undefined;
    try {
        const mod = require(`../articles/pics/${file}`);
        return typeof mod === 'string' ? mod : mod?.default;
    } catch {
        return undefined;
    }
};

const formatDate = (iso?: string) => {
    if (!iso) return undefined;
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return undefined;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

const buildMoonInfo = (): Record<string, MoonInfo> => {
    const info: Record<string, MoonInfo> = {};
    MOONS.forEach((moon) => {
        const article = allData.find((a) => a.route === moon.route);
        const still = article?.pics.find((p) => !p.endsWith('.gif'));
        info[moon.id] = {
            title: article?.title ?? moon.label,
            date: formatDate(article?.createdDate),
            iso: article?.createdDate,
            thumb: loadThumb(article?.ogImage ?? still ?? article?.pics[0]),
            themes: moon.themes,
            route: moon.route,
        };
    });
    return info;
};

// ── Component ────────────────────────────────────────────────────────────────


// True when this browser can run the WebGL scene: WebGL2 with float render
// targets. The scene itself is loaded on demand (its own chunk).
const wantsCinema = () => {
    if (typeof window === 'undefined') return false;
    if (/[?&]graph=2d\b/.test(window.location.search)) return false;
    try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return false;
        const ok = !!(
            gl.getExtension('EXT_color_buffer_float') ||
            gl.getExtension('EXT_color_buffer_half_float')
        );
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return ok;
    } catch {
        return false;
    }
};

const VISUALLY_HIDDEN: CSSProperties = {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: 0,
};

const Blogs = () => {
    const stageRef = useRef<HTMLDivElement>(null);
    const hostRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<SolarSystem | null>(null);

    const navigate = useNavigate();

    const [hovered, setHovered] = useState<string | null>(null);
    const [shown, setShown] = useState<string | null>(null);
    const [focused, setFocused] = useState<string | null>(null);
    const [loadedThumb, setLoadedThumb] = useState<string | null>(null);
    const [cinema, setCinema] = useState(wantsCinema);

    const moonInfo = useMemo(buildMoonInfo, []);

    // Measure where the stage starts (the nav bar's height) so the scene ends
    // exactly at the bottom of the visible screen.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        const measure = () => {
            const top = stage.getBoundingClientRect().top + window.scrollY;
            stage.style.setProperty('--sg-top', `${Math.round(top)}px`);
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);
    const touch = useMemo(
        () =>
            typeof window !== 'undefined' &&
            window.matchMedia('(hover: none)').matches,
        [],
    );

    // Latest values for the engine's callbacks without rebuilding it.
    const callbacks = useRef({ navigate });
    callbacks.current = { navigate };

    useEffect(() => {
        const stage = stageRef.current;
        const card = cardRef.current;
        if (!stage || !card) return;

        const shared = {
            stage,
            card,
            planets: PLANETS,
            moons: MOONS,
            touch,
            onHover: (id: string | null) => {
                setHovered(id);
                if (id) setShown(id);
            },
            onFocus: setFocused,
            onNavigate: (route: string) => callbacks.current.navigate(route),
        };

        let engine: SolarSystem | null = null;
        let cancelled = false;
        if (cinema) {
            const host = hostRef.current;
            if (!host) return;
            import('./space/cinemaScene')
                .then(({ createCinemaSystem }) => {
                    if (cancelled) return;
                    engine = createCinemaSystem({
                        ...shared,
                        colors: THEME_COLORS,
                        host,
                        onLost: () => setCinema(false),
                    });
                    if (engine) engineRef.current = engine;
                    else setCinema(false);
                })
                .catch(() => {
                    if (!cancelled) setCinema(false);
                });
        } else {
            const canvas = canvasRef.current;
            const svg = svgRef.current;
            if (!canvas || !svg) return;
            engine = createSolarSystem({
                ...shared,
                colors: { dark: THEME_COLORS, light: THEME_COLORS },
                isDark: true,
                alwaysNight: true,
                canvas,
                svg,
            });
            engineRef.current = engine;
        }
        return () => {
            cancelled = true;
            engine?.destroy();
            engineRef.current = null;
            setHovered(null);
            setFocused(null);
        };
    }, [touch, cinema]);

    const info = shown ? moonInfo[shown] : undefined;
    const colors = THEME_COLORS;
    const focusedName = focused ? THEME_NAMES[focused] : undefined;

    // The focused planet's moons, newest first, for the list at the bottom.
    const planetPosts = focused
        ? MOONS.filter((m) => m.themes.includes(focused))
              .map((m) => ({ id: m.id, ...moonInfo[m.id] }))
              .sort((a, b) => (b.iso ?? '').localeCompare(a.iso ?? ''))
        : [];

    return (
        <div
            className="sg-page"
            style={{
                background: 'var(--bg)',
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                alignSelf: 'stretch',
            }}
        >
            {/* Title and hint, for screen readers and search engines only. */}
            <div style={VISUALLY_HIDDEN}>
                <h1>All Writing</h1>
                <p>
                    {touch
                        ? 'Tap a planet to fly there · Tap a moon to preview, again to read · Three levels: tap the sun to dive into an atom, tap the nucleus to travel out to the galaxy, tap the galaxy’s black hole to zoom back in to the solar system · Tapping a black hole in the sky also leads to the galaxy'
                        : 'Drag to explore · Scroll to zoom · Click a planet to fly to it · Hover a moon to preview, click to read · Three levels: click the sun to dive into an atom, click the nucleus to travel out to the galaxy, click the galaxy’s black hole to zoom back in to the solar system · Clicking a black hole in the sky also leads to the galaxy'}
                </p>
            </div>

            {/* Solar system */}
            <div
                ref={stageRef}
                className={`sg-stage is-dark${cinema ? ' is-cinema' : ''}${
                    focused ? ' has-list' : ''
                }`}
            >
                {cinema ? (
                    <div ref={hostRef} className="sg-gl-host" />
                ) : (
                    <>
                        <div
                            className="sg-sky sg-sky-night"
                            aria-hidden="true"
                        />
                        <canvas ref={canvasRef} aria-hidden="true" />
                        <svg
                            ref={svgRef}
                            role="group"
                            aria-label="Knowledge graph of every post, drawn as a solar system"
                        />
                    </>
                )}

                <button
                    type="button"
                    className="sg-reset"
                    onClick={() => {
                        engineRef.current?.clearSelection();
                        engineRef.current?.focusPlanet(null);
                    }}
                    aria-label="Reset view"
                    title="Reset view"
                >
                    <svg
                        viewBox="0 0 24 24"
                        width="18"
                        height="18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M3 12a9 9 0 1 0 3-6.7" />
                        <polyline points="3 3 3 8 8 8" />
                    </svg>
                </button>

                <div
                    ref={cardRef}
                    className={`sg-card ${hovered ? 'is-visible' : ''}`}
                    role="status"
                    aria-live="polite"
                >
                    {info ? (
                        <>
                            <div
                                className="sg-card-thumb"
                                style={{
                                    background: `linear-gradient(135deg, ${
                                        colors[info.themes[0]] ?? '#555'
                                    }55, ${
                                        colors[
                                            info.themes[info.themes.length - 1]
                                        ] ?? '#555'
                                    }22)`,
                                }}
                            >
                                {info.thumb ? (
                                    <img
                                        key={info.thumb}
                                        src={info.thumb}
                                        alt=""
                                        className={
                                            loadedThumb === info.thumb
                                                ? 'is-loaded'
                                                : ''
                                        }
                                        onLoad={() =>
                                            setLoadedThumb(info.thumb ?? null)
                                        }
                                    />
                                ) : null}
                            </div>
                            <div className="sg-card-body">
                                <div className="sg-card-themes">
                                    {info.themes.map((t) => (
                                        <span
                                            key={t}
                                            className="sg-card-theme"
                                            style={{ color: colors[t] }}
                                        >
                                            {THEME_NAMES[t] ?? t}
                                        </span>
                                    ))}
                                </div>
                                <p className="sg-card-title">{info.title}</p>
                                <div className="sg-card-meta">
                                    {info.date ? `${info.date} · ` : ''}
                                    <span className="sg-card-cta">
                                        {touch ? 'Tap to read →' : 'Click to read →'}
                                    </span>
                                </div>
                            </div>
                        </>
                    ) : null}
                </div>

                {/* Posts on the focused planet, newest first. */}
                <div
                    className={`sg-list ${focused ? 'is-visible' : ''}`}
                    aria-hidden={!focused}
                >
                    {focused ? (
                        <>
                            <div
                                className="sg-list-heading"
                                style={{ color: colors[focused] }}
                            >
                                {focusedName}
                                <span className="sg-list-count">
                                    {planetPosts.length}{' '}
                                    {planetPosts.length === 1 ? 'post' : 'posts'}
                                </span>
                            </div>
                            {planetPosts.length === 0 ? (
                                <p className="sg-list-empty">
                                    Nothing in orbit yet.
                                </p>
                            ) : (
                                <ol className="sg-list-items">
                                    {planetPosts.map((p) => (
                                        <li key={p.id}>
                                            <a
                                                href={p.route}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    navigate(p.route);
                                                }}
                                            >
                                                <span
                                                    className="sg-list-thumb"
                                                    style={{
                                                        background: `${colors[focused]}33`,
                                                    }}
                                                >
                                                    {p.thumb ? (
                                                        <img
                                                            src={p.thumb}
                                                            alt=""
                                                            loading="lazy"
                                                        />
                                                    ) : null}
                                                </span>
                                                <span className="sg-list-text">
                                                    <span className="sg-list-title">
                                                        {p.title}
                                                    </span>
                                                    {p.date ? (
                                                        <span className="sg-list-date">
                                                            {p.date}
                                                        </span>
                                                    ) : null}
                                                </span>
                                            </a>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </>
                    ) : null}
                </div>

                {/* The same posts as plain links, for screen readers. */}
                <nav className="sg-sr-only" aria-label="All posts">
                    <ul>
                        {MOONS.map((m) => (
                            <li key={m.id}>
                                <a href={m.route}>{moonInfo[m.id]?.title}</a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        </div>
    );
};

export default Blogs;
