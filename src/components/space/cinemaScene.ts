/**
 * The /blogs knowledge graph as a cinematic solar system (WebGL2).
 *
 * Same model and behaviour as the 2D draft in solarSystem.ts (which stays as
 * the fallback when WebGL2 is missing): Kenneth is the sun, themes are planets
 * on Kepler-like orbits, posts are moons, and a post with two themes rides a
 * shared lane between its two planets. Positions are `start + speed * time`,
 * so the layout is the same on every load.
 *
 * This file owns the model, the camera, the interactions and the HTML layer of
 * labels and hit targets (real focusable elements, positioned from the 3D
 * projection every frame). cinemaRenderer.ts draws the picture.
 */
import * as d3 from 'd3';
import {
    createCinemaRenderer,
    LINE_STRIDE,
    RenderBody,
    RenderCamera,
    Vec3,
} from './cinemaRenderer';
import type { MoonDef, PlanetDef, SolarSystem } from './solarSystem';

export interface CinemaOptions {
    stage: HTMLDivElement;
    host: HTMLDivElement; // receives the canvas and the label layer
    card: HTMLDivElement;
    planets: PlanetDef[]; // in orbit order, innermost first
    moons: MoonDef[];
    colors: Record<string, string>;
    isDark: boolean; // the site theme: only the sun's label shows it
    touch: boolean;
    onHover: (moonId: string | null) => void;
    onFocus: (planetId: string | null) => void;
    onNavigate: (route: string) => void;
    onToggleTheme: () => void;
    onLost: () => void; // the GPU context went away; fall back to 2D
}

// ── Internal types ───────────────────────────────────────────────────────────

interface Node {
    el: HTMLDivElement;
    tag: HTMLSpanElement;
    hitR: number;
    z: number;
}

interface Planet {
    def: PlanetDef;
    p: number; // 0 (inner) .. 1 (outer)
    radius: number; // orbit radius, world units
    theta0: number;
    theta: number;
    omega: number;
    x: number; // world position (y is always 0: every orbit is in one plane)
    z: number;
    sx: number; // screen position, CSS px
    sy: number;
    sr: number; // screen radius, CSS px
    moons: Moon[];
    levels: number;
    moonBase: number;
    labelHalfWidth: number;
    labelFade: number;
    dim: number;
    dimTo: number;
    hover: number;
    body: RenderBody;
    node: Node;
}

interface Lane {
    key: string;
    a: Planet;
    b: Planet;
    p: number;
    radius: number;
    omega: number;
    moons: Moon[];
    dim: number;
    dimTo: number;
}

interface Moon {
    def: MoonDef;
    planet?: Planet;
    lane?: Lane;
    level: number;
    phase0: number;
    omega: number;
    orbitR: number;
    x: number;
    z: number;
    sx: number;
    sy: number;
    sr: number;
    labelWidth: number;
    labelPush: number;
    dim: number;
    dimTo: number;
    hover: number;
    body: RenderBody;
    node: Node;
}

// ── Tuning ───────────────────────────────────────────────────────────────────

const OUTER_PERIOD = 240; // seconds for the outermost orbit
const MOON_PERIODS = [24, 36, 50]; // seconds per moon orbit level
const START_ANGLES = [205, 28, 118, 300, 160, 250]; // degrees, by planet index
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const TAN_Y = Math.tan((22 * Math.PI) / 360); // a long lens: 22 degrees tall
const DIM = 0.2;

// How each theme's planet is painted. Unknown themes take turns.
const PLANET_TYPES: Record<string, number> = { math: 1, cs: 2, physics: 3, culture: 4 };
const TYPE_CYCLE = [1, 2, 4, 3];
const AXES: Vec3[] = [
    [0.38, 0.9, 0.2],
    [0.08, 0.98, -0.16],
    [-0.3, 0.9, 0.3],
    [0.26, 0.86, 0.44],
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
const norm = (v: Vec3): Vec3 => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
};
const hexToLinear = (hex: string): Vec3 => {
    const c = d3.color(hex)?.rgb();
    if (!c) return [0.5, 0.5, 0.5];
    const lin = (v: number) => Math.pow(v / 255, 2.2);
    return [lin(c.r), lin(c.g), lin(c.b)];
};

// Critically damped spring (Unity's SmoothDamp): heavy start, soft landing.
const smoothDamp = (cur: number, target: number, vel: { v: number }, time: number, dt: number) => {
    const omega = 2 / time;
    const x = omega * dt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = cur - target;
    const temp = (vel.v + omega * change) * dt;
    vel.v = (vel.v - omega * temp) * exp;
    return target + (change + temp) * exp;
};

// ── Engine ───────────────────────────────────────────────────────────────────

export const createCinemaSystem = (opts: CinemaOptions): SolarSystem | null => {
    const { stage, host, card } = opts;
    const low =
        opts.touch ||
        window.innerWidth < 700 ||
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

    // A fresh canvas per engine, so tearing one down never poisons the next.
    const canvas = document.createElement('canvas');
    canvas.className = 'sg-gl';
    canvas.setAttribute('aria-hidden', 'true');
    const renderer = createCinemaRenderer(canvas, { low, monogram: 'KJ', font: FONT });
    if (!renderer) return null;

    const overlay = document.createElement('div');
    overlay.className = 'sg-overlay';
    overlay.setAttribute('role', 'group');
    overlay.setAttribute('aria-label', 'Knowledge graph of every post, drawn as a solar system');
    host.appendChild(canvas);
    host.appendChild(overlay);

    // The scene is deep space in both site themes. The sun still toggles the
    // theme for the rest of the site; its label shows which one is on.
    let isDark = opts.isDark;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reducedQuery.matches;

    const hex = (theme: string) => opts.colors[theme] ?? '#888888';
    const linDark: Record<string, Vec3> = {};
    opts.planets.forEach((p) => {
        linDark[p.id] = hexToLinear(hex(p.id));
    });

    // ── DOM nodes: hit target + label for every body ────────────────────────

    const makeNode = (cls: string, role: string, label: string): Node => {
        const el = document.createElement('div');
        el.className = `sg-node ${cls}`;
        el.tabIndex = 0;
        el.setAttribute('role', role);
        const tag = document.createElement('span');
        tag.className = 'sg-tag';
        tag.textContent = label;
        el.appendChild(tag);
        overlay.appendChild(el);
        return { el, tag, hitR: -1, z: -1 };
    };
    const makeBody = (type: number, a: Vec3, b: Vec3, axis: Vec3, seed: number): RenderBody => ({
        type,
        center: [0, 0, 0],
        radius: 1,
        colorA: a,
        colorB: b,
        axis: norm(axis),
        spin: 0,
        seed,
        dim: 1,
        hover: 0,
        depth: 0,
        pixelRadius: 1,
    });

    // ── Model ──────────────────────────────────────────────────────────────

    const sunNode = makeNode('sg-sun-node', 'button', 'Kenneth');
    const sunBody = makeBody(0, [1, 1, 1], [1, 1, 1], [0.2, 0.96, 0.18], 0);
    const sun = { sx: 0, sy: 0, sr: 0, hover: 0, hovered: false };

    const planets: Planet[] = opts.planets.map((def, i) => {
        const type = PLANET_TYPES[def.id] ?? TYPE_CYCLE[i % TYPE_CYCLE.length];
        const node = makeNode('sg-planet-node sg-dim', 'button', '');
        node.el.setAttribute('aria-label', `${def.label}: fly to this planet`);
        node.el.setAttribute('data-planet', def.id);
        node.tag.textContent = '';
        def.labelLines.forEach((line) => {
            const s = document.createElement('span');
            s.textContent = line;
            node.tag.appendChild(s);
        });
        return {
            def,
            p: 0,
            radius: 0,
            theta0: ((START_ANGLES[i % START_ANGLES.length] ?? 0) * Math.PI) / 180,
            theta: 0,
            omega: 0,
            x: 0,
            z: 0,
            sx: 0,
            sy: 0,
            sr: 0,
            moons: [],
            levels: 0,
            moonBase: 0,
            labelHalfWidth: 30,
            labelFade: 1,
            dim: 1,
            dimTo: 1,
            hover: 0,
            body: makeBody(
                def.ringed && type !== 3 ? 3 : type,
                linDark[def.id],
                linDark[def.id],
                AXES[i % AXES.length],
                3.7 + i * 12.9,
            ),
            node,
        };
    });
    const planetById = new Map(planets.map((p) => [p.def.id, p]));

    const lanes = new Map<string, Lane>();
    const laneList: Lane[] = [];
    const moons: Moon[] = [];
    // Moon nodes are created after the model, in planet order, for a sensible tab order.
    const pendingMoons: Array<{ def: MoonDef; owners: Planet[] }> = [];
    opts.moons.forEach((def) => {
        const owners = def.themes.map((t) => planetById.get(t)).filter((p): p is Planet => !!p);
        if (owners.length) pendingMoons.push({ def, owners });
    });
    pendingMoons.forEach(({ def, owners }, i) => {
        const node = makeNode('sg-moon-node sg-dim', 'link', def.label);
        node.el.setAttribute('aria-label', `Read: ${def.label}`);
        node.el.setAttribute('data-moon', def.id);
        const a = linDark[owners[0].def.id];
        const b = linDark[(owners[1] ?? owners[0]).def.id];
        const moon: Moon = {
            def,
            level: 0,
            phase0: 0,
            omega: 0,
            orbitR: 0,
            x: 0,
            z: 0,
            sx: 0,
            sy: 0,
            sr: 0,
            labelWidth: 60,
            labelPush: 0,
            dim: 1,
            dimTo: 1,
            hover: 0,
            body: makeBody(5, a, b, [0.3 - i * 0.13, 0.9, 0.2 + i * 0.07], 1.9 + i * 7.3),
            node,
        };
        if (owners.length === 1) {
            moon.planet = owners[0];
            owners[0].moons.push(moon);
        } else {
            // Shared lane between the first two planets, inner one first.
            const [pa, pb] = [owners[0], owners[1]].sort((x, y) => planets.indexOf(x) - planets.indexOf(y));
            const key = `${pa.def.id}|${pb.def.id}`;
            let lane = lanes.get(key);
            if (!lane) {
                lane = { key, a: pa, b: pb, p: 0, radius: 0, omega: 0, moons: [], dim: 1, dimTo: 1 };
                lanes.set(key, lane);
                laneList.push(lane);
            }
            moon.lane = lane;
            lane.moons.push(moon);
        }
        moons.push(moon);
    });

    // Orbit order: each planet, with a shared lane slotted in after it when the
    // next planet shares posts with it. Weights give busy planets more room.
    type Ring = { planet?: Planet; lane?: Lane; weight: number };
    const rings: Ring[] = [];
    planets.forEach((planet, i) => {
        planet.levels = Math.min(planet.moons.length, MOON_PERIODS.length);
        rings.push({ planet, weight: planet.levels ? 1 + 0.25 * (planet.levels - 1) : 0.75 });
        const next = planets[i + 1];
        const lane = next && lanes.get(`${planet.def.id}|${next.def.id}`);
        if (lane) rings.push({ lane, weight: 0.7 });
    });
    let acc = 0;
    const centers = rings.map((r) => {
        const c = acc + r.weight / 2;
        acc += r.weight;
        return c;
    });
    const span = Math.max(1e-6, centers[centers.length - 1] - centers[0]);
    // Kepler: period grows with radius^1.5, using a device-independent orbit size.
    const keplerOmega = (p: number) => (2 * Math.PI) / (OUTER_PERIOD * Math.pow(0.32 + 0.68 * p, 1.5));
    rings.forEach((ring, i) => {
        const p = (centers[i] - centers[0]) / span;
        if (ring.planet) {
            ring.planet.p = p;
            ring.planet.omega = keplerOmega(p);
        }
        if (ring.lane) {
            ring.lane.p = p;
            ring.lane.omega = keplerOmega(p);
        }
    });
    // A lane between planets that are not neighbours sits halfway between them.
    laneList.forEach((lane) => {
        if (!rings.some((r) => r.lane === lane)) {
            lane.p = (lane.a.p + lane.b.p) / 2;
            lane.omega = keplerOmega(lane.p);
        }
    });
    planets.forEach((planet) => {
        planet.moons.forEach((moon, i) => {
            moon.level = i % Math.max(1, planet.levels);
            const onLevel = planet.moons.filter((m) => m.level === moon.level);
            const slot = onLevel.indexOf(moon);
            moon.phase0 = moon.level * 2.4 + (slot * 2 * Math.PI) / onLevel.length + 0.6;
            moon.omega = (2 * Math.PI) / MOON_PERIODS[moon.level];
        });
    });
    laneList.forEach((lane) => {
        lane.moons.forEach((moon, i) => {
            moon.phase0 = 2.0 + (i * 2 * Math.PI) / lane.moons.length;
            moon.omega = lane.omega;
        });
    });

    // ── Camera ─────────────────────────────────────────────────────────────
    //
    // d3-zoom keeps a 2D transform, exactly as in the 2D draft: its centre is
    // the point of the orbital plane the camera looks at, and its scale is how
    // many pixels one world unit covers there. The 3D camera is built from it.

    let W = 0;
    let H = 0;
    let tiltS = 0.55; // sin(elevation) of the camera above the orbital plane
    let z0 = 0; // look-at offset that centres the whole system at overview
    // On a tall (phone) stage the camera is rolled a quarter turn, so the
    // orbits stand upright and use the height.
    let rolled = false;
    const cam: RenderCamera & { focal: number } = {
        pos: [0, 0, 1],
        right: [1, 0, 0],
        up: [0, 1, 0],
        fwd: [0, 0, -1],
        tanY: TAN_Y,
        focal: 1,
    };

    const setCamera = (cx: number, cy: number, k: number, az: number, elevation: number) => {
        const tx = rolled ? cy : cx;
        const tz = rolled ? z0 - cx / tiltS : cy / tiltS + z0;
        const dist = H / 2 / (TAN_Y * k);
        const ce = Math.cos(elevation);
        const dx = Math.sin(az) * ce;
        const dy = Math.sin(elevation);
        const dz = Math.cos(az) * ce;
        cam.pos = [tx + dist * dx, dist * dy, tz + dist * dz];
        cam.fwd = [-dx, -dy, -dz];
        cam.right = norm([dz, 0, -dx]);
        const r = cam.right;
        const f = cam.fwd;
        cam.up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
        if (rolled) {
            const u = cam.up;
            cam.up = [-r[0], -r[1], -r[2]];
            cam.right = u;
        }
        cam.focal = H / 2 / TAN_Y;
    };

    // World point (on or off the plane) -> screen. Returns px-per-unit there.
    const proj = { x: 0, y: 0, s: 0, depth: 0 };
    const project = (x: number, y: number, z: number) => {
        const rx = x - cam.pos[0];
        const ry = y - cam.pos[1];
        const rz = z - cam.pos[2];
        const depth = rx * cam.fwd[0] + ry * cam.fwd[1] + rz * cam.fwd[2];
        const s = cam.focal / Math.max(depth, 1e-3);
        proj.x = W / 2 + (rx * cam.right[0] + ry * cam.right[1] + rz * cam.right[2]) * s;
        proj.y = H / 2 - (rx * cam.up[0] + ry * cam.up[1] + rz * cam.up[2]) * s;
        proj.s = s;
        proj.depth = depth;
        return proj;
    };

    // ── Layout (depends on the viewport) ───────────────────────────────────

    let sunR = 40;
    let planetR = 20;
    let moonR = 7;
    let moonStep = 15;
    let labelBase = 11;
    let compact = false;
    let pixelRatio = 1;
    let labelK = -1;
    let labelScale = 1;

    const baseRatio = () => {
        let r = Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2);
        // Never shade more than about five million pixels.
        const px = W * H * r * r;
        if (px > 5.2e6) r *= Math.sqrt(5.2e6 / px);
        return Math.max(0.75, r);
    };
    let qualityScale = 1; // lowered when frames run long

    const layout = () => {
        const rect = stage.getBoundingClientRect();
        W = Math.max(280, rect.width);
        H = Math.max(320, rect.height);
        compact = W < 640;
        const u = clamp(Math.min(W, H * 1.6) / 1250, 0.64, 1);
        rolled = H > W * 1.08;
        tiltS = clamp(rolled ? W / H : H / W, 0.5, 0.92);
        sunR = 40 * u;
        planetR = 21 * u;
        moonR = Math.max(5.5, 8 * u);
        moonStep = 16 * u;
        labelBase = compact ? 10 : 11;
        overlay.style.setProperty('--sg-font', `${labelBase}px`);

        const maxLevels = Math.max(1, ...planets.map((p) => p.levels));
        planets.forEach((planet) => {
            const clear = (planetR + moonR + 9 * u) / tiltS;
            // Moons of a ringed planet orbit outside its rings.
            planet.moonBase = planet.body.type === 3 ? Math.max(clear, planetR * 2.5 + moonR) : clear;
            planet.moons.forEach((m) => (m.orbitR = planet.moonBase + m.level * moonStep));
            planet.body.radius = planetR;
        });
        const moonExtent = (planetR + moonR + 9 * u) / tiltS + (maxLevels - 1) * moonStep + moonR;
        const ext = moonExtent + (compact ? 4 : 18);
        const padX = compact ? 8 : 30;
        const padTop = 22;
        const padBottom = 30;

        // Largest outer orbit that still fits through this lens. Perspective
        // makes the near side of the system bigger, so this is solved by trial.
        const fits = (R: number) => {
            const e = R + ext;
            z0 = 0;
            for (let i = 0; i < 5; i++) {
                setCamera(0, 0, 1, 0, Math.asin(tiltS));
                const far = project(0, 0, -e);
                const farX = far.x;
                const farY = far.y;
                const near = project(0, 0, e);
                if (rolled) z0 -= ((farX + near.x) / 2 - W / 2) / tiltS;
                else z0 += ((farY + near.y) / 2 - (padTop + H - padBottom) / 2) / tiltS;
            }
            setCamera(0, 0, 1, 0, Math.asin(tiltS));
            for (let i = 0; i < 48; i++) {
                const a = (i / 48) * 2 * Math.PI;
                const q = project(e * Math.cos(a), 0, e * Math.sin(a));
                if (q.x < padX || q.x > W - padX || q.y < padTop || q.y > H - padBottom) return false;
            }
            return true;
        };
        let lo = 60;
        let hi = 2400;
        for (let i = 0; i < 20; i++) {
            const mid = (lo + hi) / 2;
            if (fits(mid)) lo = mid;
            else hi = mid;
        }
        const R = Math.max(110, lo);
        fits(R); // leaves z0 set for this R
        const inner = Math.min(R * 0.55, Math.max(sunR * 3.1, R * 0.3));

        planets.forEach((planet) => {
            planet.radius = inner + planet.p * (R - inner);
        });
        laneList.forEach((lane) => {
            lane.radius = inner + lane.p * (R - inner);
        });
        sunBody.radius = sunR;

        // Label sizes at the base font size.
        moons.forEach((moon) => {
            moon.body.radius = moonR;
            moon.labelWidth = moon.node.tag.offsetWidth || moon.def.label.length * labelBase * 0.55;
        });
        planets.forEach((planet) => {
            planet.labelHalfWidth =
                (planet.node.tag.offsetWidth ||
                    Math.max(...planet.def.labelLines.map((l) => l.length)) * labelBase * 0.75) / 2;
        });

        pixelRatio = Math.max(0.6, baseRatio() * qualityScale);
        renderer.resize(W, H, pixelRatio);
        zoom.translateExtent([
            [-W * 1.25, -H * 1.25],
            [W * 1.25, H * 1.25],
        ]);
        labelK = -1;
    };

    // ── d3-zoom: drag, wheel and pinch ─────────────────────────────────────

    let transform = d3.zoomIdentity;
    let camTarget: { x: number; y: number; k: number } | null = null;
    const camVel = { x: { v: 0 }, y: { v: 0 }, k: { v: 0 } };
    let focused: Planet | null = null;
    const overlaySel = d3.select<HTMLDivElement, unknown>(overlay);

    const zoom = d3
        .zoom<HTMLDivElement, unknown>()
        .scaleExtent([0.4, 9])
        .on('zoom', (event: d3.D3ZoomEvent<HTMLDivElement, unknown>) => {
            transform = event.transform;
            // Any drag/scroll/pinch by the visitor takes the camera back.
            if (event.sourceEvent) {
                camTarget = null;
                if (focused) setFocus(null, false);
            }
        });
    overlaySel.call(zoom).on('dblclick.zoom', null);

    const overview = () => ({ x: 0, y: 0, k: 1 });
    const focusZoom = (planet: Planet) => {
        // Frame the planet with its moons' orbits (or its rings).
        const alone = planetR * (planet.body.type === 3 ? 2.35 : 1.25) + 16;
        const withMoons = (planet.moonBase + Math.max(0, planet.levels - 1) * moonStep + moonR) * tiltS + 44;
        const extent = planet.levels ? withMoons : alone;
        return clamp((Math.min(W, H) * 0.47) / extent, 1.8, 6);
    };
    const cameraNow = () => ({
        x: (W / 2 - transform.x) / transform.k,
        y: (H / 2 - transform.y) / transform.k,
        k: transform.k,
    });
    const applyCamera = (c: { x: number; y: number; k: number }) => {
        overlaySel.call(zoom.transform, d3.zoomIdentity.translate(W / 2 - c.x * c.k, H / 2 - c.y * c.k).scale(c.k));
    };
    // Where a planet is in the 2D camera's coordinates.
    const planetCam = (planet: Planet) =>
        rolled
            ? { x: -(planet.z - z0) * tiltS, y: planet.x }
            : { x: planet.x, y: (planet.z - z0) * tiltS };

    const setFocus = (planet: Planet | null, moveCamera = true) => {
        focused = planet;
        planets.forEach((p) => p.node.el.classList.toggle('is-focus', p === planet));
        if (moveCamera) {
            camTarget = planet ? { ...planetCam(planet), k: focusZoom(planet) } : overview();
        }
        opts.onFocus(planet ? planet.def.id : null);
    };

    // ── Hover, selection, dimming ──────────────────────────────────────────

    let hoveredMoon: Moon | null = null;
    let hoveredPlanet: Planet | null = null;
    let cardSize = { w: 260, h: 90 };

    const refreshHighlight = () => {
        const relMoons = new Set<Moon>();
        const relPlanets = new Set<Planet>();
        const relLanes = new Set<Lane>();
        if (hoveredMoon) {
            const m = hoveredMoon;
            relMoons.add(m);
            if (m.planet) relPlanets.add(m.planet);
            if (m.lane) {
                relPlanets.add(m.lane.a);
                relPlanets.add(m.lane.b);
                relLanes.add(m.lane);
            }
        } else if (hoveredPlanet) {
            const p = hoveredPlanet;
            relPlanets.add(p);
            p.moons.forEach((m) => relMoons.add(m));
            moons.forEach((m) => {
                if (m.lane && (m.lane.a === p || m.lane.b === p)) {
                    relMoons.add(m);
                    relLanes.add(m.lane);
                }
            });
        }
        const active = relMoons.size + relPlanets.size > 0;
        overlay.classList.toggle('is-dimmed', active);
        moons.forEach((m) => {
            const on = !active || relMoons.has(m);
            m.dimTo = on ? 1 : DIM;
            m.node.el.classList.toggle('is-related', active && on);
            m.node.el.classList.toggle('is-hover', m === hoveredMoon);
        });
        planets.forEach((p) => {
            const on = !active || relPlanets.has(p);
            p.dimTo = on ? 1 : DIM;
            p.node.el.classList.toggle('is-related', active && on);
            p.node.el.classList.toggle('is-hover', p === hoveredPlanet);
        });
        laneList.forEach((l) => {
            l.dimTo = !active || relLanes.has(l) ? 1 : DIM;
        });
    };

    const setHoverMoon = (moon: Moon | null) => {
        if (moon === hoveredMoon) return;
        hoveredMoon = moon;
        refreshHighlight();
        opts.onHover(moon ? moon.def.id : null);
        if (moon) {
            // Measure after React has rendered the new card content.
            requestAnimationFrame(() => {
                cardSize = { w: card.offsetWidth || 260, h: card.offsetHeight || 90 };
            });
        }
    };
    const setHoverPlanet = (planet: Planet | null) => {
        if (planet === hoveredPlanet) return;
        hoveredPlanet = planet;
        refreshHighlight();
    };

    const isActivate = (event: KeyboardEvent) => event.key === 'Enter' || event.key === ' ';
    const disposers: Array<() => void> = [];
    const on = <K extends keyof HTMLElementEventMap>(
        el: HTMLElement | Window | Document,
        type: K | string,
        fn: (event: any) => void,
    ) => {
        el.addEventListener(type, fn as EventListener);
        disposers.push(() => el.removeEventListener(type, fn as EventListener));
    };

    moons.forEach((moon) => {
        const el = moon.node.el;
        on(el, 'mouseenter', () => !opts.touch && setHoverMoon(moon));
        on(el, 'mouseleave', () => !opts.touch && setHoverMoon(null));
        on(el, 'focus', () => setHoverMoon(moon));
        on(el, 'blur', () => setHoverMoon(null));
        on(el, 'keydown', (event: KeyboardEvent) => {
            if (isActivate(event)) {
                event.preventDefault();
                opts.onNavigate(moon.def.route);
            }
        });
        // On touch screens the first tap previews, the second reads. A tap
        // can focus the moon (and so preview it) before its click arrives, so
        // what counts is whether it was already previewed when the tap began.
        let previewedAtTap = false;
        on(el, 'pointerdown', () => (previewedAtTap = hoveredMoon === moon));
        on(el, 'click', (event: MouseEvent) => {
            event.stopPropagation();
            if (opts.touch && !previewedAtTap) {
                previewedAtTap = true;
                setHoverMoon(moon);
            } else opts.onNavigate(moon.def.route);
        });
    });
    planets.forEach((planet) => {
        const el = planet.node.el;
        on(el, 'mouseenter', () => !opts.touch && setHoverPlanet(planet));
        on(el, 'mouseleave', () => !opts.touch && setHoverPlanet(null));
        on(el, 'keydown', (event: KeyboardEvent) => {
            if (isActivate(event)) {
                event.preventDefault();
                setFocus(focused === planet ? null : planet);
            }
        });
        on(el, 'click', (event: MouseEvent) => {
            event.stopPropagation();
            setHoverMoon(null);
            setFocus(focused === planet ? null : planet);
        });
    });
    on(sunNode.el, 'mouseenter', () => (sun.hovered = true));
    on(sunNode.el, 'mouseleave', () => (sun.hovered = false));
    on(sunNode.el, 'click', (event: MouseEvent) => {
        event.stopPropagation();
        opts.onToggleTheme();
    });
    on(sunNode.el, 'keydown', (event: KeyboardEvent) => {
        if (isActivate(event)) {
            event.preventDefault();
            opts.onToggleTheme();
        }
    });
    // A click on empty space clears a preview and flies back out.
    on(overlay, 'click', () => {
        setHoverMoon(null);
        if (focused) setFocus(null);
    });
    // Touch: tapping the preview card opens the post.
    on(card, 'click', () => {
        if (opts.touch && hoveredMoon) opts.onNavigate(hoveredMoon.def.route);
    });
    on(window, 'keydown', (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            setHoverMoon(null);
            if (focused) setFocus(null);
        }
    });
    const onReducedChange = () => {
        reduced = reducedQuery.matches;
    };
    reducedQuery.addEventListener?.('change', onReducedChange);

    // ── Theme ──────────────────────────────────────────────────────────────

    const applyTheme = () => {
        sunNode.tag.textContent = `Kenneth ${isDark ? '☀️' : '🌙'}`;
        const action = `Switch to ${isDark ? 'light' : 'dark'} mode`;
        sunNode.el.title = action;
        sunNode.el.setAttribute('aria-label', `Kenneth: ${action.toLowerCase()}`);
    };
    applyTheme();
    planets.forEach((p) => {
        p.node.tag.style.color = d3.color(hex(p.def.id))?.brighter(0.7).formatHex() ?? '';
    });

    // ── Guide lines: orbits, trails, lanes, tethers ────────────────────────

    let lines = new Float32Array(LINE_STRIDE * 6 * 2600);
    let lineVerts = 0;
    const px: number[] = [];
    const py: number[] = [];
    const pa: number[] = [];
    const pl: number[] = [];

    const vert = (x: number, y: number, c: Vec3, a: number, across: number, hw: number, along: number, dash: number) => {
        const o = lineVerts * LINE_STRIDE;
        lines[o] = x;
        lines[o + 1] = y;
        lines[o + 2] = c[0];
        lines[o + 3] = c[1];
        lines[o + 4] = c[2];
        lines[o + 5] = a;
        lines[o + 6] = across;
        lines[o + 7] = hw;
        lines[o + 8] = along;
        lines[o + 9] = dash;
        lineVerts++;
    };
    // Draw the polyline in px/py (alpha pa, dash distance pl) as a ribbon.
    const ribbon = (n: number, c: Vec3, hw: number, dash: number, dashOffset: number) => {
        if ((lineVerts + n * 6) * LINE_STRIDE > lines.length) {
            const bigger = new Float32Array(lines.length * 2);
            bigger.set(lines);
            lines = bigger;
        }
        const e = hw + 1;
        let nx0 = 0;
        let ny0 = 0;
        for (let i = 0; i < n; i++) {
            const i0 = Math.max(0, i - 1);
            const i1 = Math.min(n - 1, i + 1);
            let tx = px[i1] - px[i0];
            let ty = py[i1] - py[i0];
            const tl = Math.hypot(tx, ty) || 1;
            tx /= tl;
            ty /= tl;
            const nx = -ty;
            const ny = tx;
            if (i > 0) {
                const a0 = pa[i - 1];
                const a1 = pa[i];
                if (a0 > 0.002 || a1 > 0.002) {
                    const x0 = px[i - 1];
                    const y0 = py[i - 1];
                    const x1 = px[i];
                    const y1 = py[i];
                    const l0 = pl[i - 1] + dashOffset;
                    const l1 = pl[i] + dashOffset;
                    vert(x0 + nx0 * e, y0 + ny0 * e, c, a0, e, hw, l0, dash);
                    vert(x0 - nx0 * e, y0 - ny0 * e, c, a0, -e, hw, l0, dash);
                    vert(x1 + nx * e, y1 + ny * e, c, a1, e, hw, l1, dash);
                    vert(x1 + nx * e, y1 + ny * e, c, a1, e, hw, l1, dash);
                    vert(x0 - nx0 * e, y0 - ny0 * e, c, a0, -e, hw, l0, dash);
                    vert(x1 - nx * e, y1 - ny * e, c, a1, -e, hw, l1, dash);
                }
            }
            nx0 = nx;
            ny0 = ny;
        }
    };
    // A circle in the orbital plane. `head` is the angle of the body riding it:
    // the line is brightest just behind the body and thins out around the orbit.
    const circle = (
        cx: number,
        cz: number,
        r: number,
        segs: number,
        c: Vec3,
        alpha: number,
        head: number | null,
        trail: number,
        hw: number,
        dash: number,
        dashOffset: number,
    ) => {
        const start = head ?? 0;
        for (let i = 0; i <= segs; i++) {
            const behind = (i / segs) * 2 * Math.PI;
            const a = start - behind;
            const q = project(cx + r * Math.cos(a), 0, cz + r * Math.sin(a));
            px[i] = q.x;
            py[i] = q.y;
            pl[i] = behind * r * transform.k;
            const glow = head === null ? 0 : trail * Math.exp(-behind / 0.55) + 0.5 * trail * Math.exp(-(2 * Math.PI - behind) / 0.05);
            pa[i] = alpha * (1 + glow);
        }
        ribbon(segs + 1, c, hw, dash, dashOffset);
    };

    const buildLines = () => {
        lineVerts = 0;
        const mixc = (id: string): Vec3 => linDark[id];
        const base = 0.085;
        const hw = 0.55;
        planets.forEach((planet) => {
            const c = mixc(planet.def.id);
            circle(0, 0, planet.radius, 160, c, base * planet.dim, planet.theta, 3.2, hw, 0, 0);
            for (let l = 0; l < planet.levels; l++) {
                circle(planet.x, planet.z, planet.moonBase + l * moonStep, 56, c, base * 0.7 * planet.dim, null, 0, 0.5, 0, 0);
            }
        });
        laneList.forEach((lane) => {
            // A two-colour dashed ring: each planet's colour on alternate dashes.
            const period = 18;
            circle(0, 0, lane.radius, 160, mixc(lane.a.def.id), base * 2.0 * lane.dim, null, 0, hw, period, 0);
            circle(0, 0, lane.radius, 160, mixc(lane.b.def.id), base * 2.0 * lane.dim, null, 0, hw, period, period / 2);
            lane.moons.forEach((moon) => {
                [lane.a, lane.b].forEach((planet) => {
                    // Tether: bowed outward, away from the sun. Strong when the
                    // planet is near, a whisper when it is far.
                    const dx = planet.x - moon.x;
                    const dz = planet.z - moon.z;
                    const dist = Math.hypot(dx, dz);
                    const mx = (planet.x + moon.x) / 2;
                    const mz = (planet.z + moon.z) / 2;
                    const out = Math.hypot(mx, mz) || 1;
                    const bow = dist * 0.16;
                    const qx = mx + (mx / out) * bow;
                    const qz = mz + (mz / out) * bow;
                    const near = clamp(1 - (dist - 40) / (lane.radius * 1.4), 0, 1);
                    const lit = hoveredMoon === moon ? 0.85 : 0.16 + 0.42 * near * near;
                    const n = 28;
                    let along = 0;
                    for (let i = 0; i <= n; i++) {
                        const t = i / n;
                        const w0 = (1 - t) * (1 - t);
                        const w1 = 2 * t * (1 - t);
                        const w2 = t * t;
                        const q = project(w0 * moon.x + w1 * qx + w2 * planet.x, 0, w0 * moon.z + w1 * qz + w2 * planet.z);
                        if (i > 0) along += Math.hypot(q.x - px[i - 1], q.y - py[i - 1]);
                        px[i] = q.x;
                        py[i] = q.y;
                        pl[i] = along;
                        // Fade out at both ends so it never touches the bodies.
                        pa[i] = lit * moon.dim * smooth(0, 0.12, t) * smooth(1, 0.9, t) * 1.3;
                    }
                    ribbon(n + 1, mixc(planet.def.id), 0.5, 7, 0);
                });
            });
        });
    };

    // ── Frame loop ─────────────────────────────────────────────────────────

    let simTime = 0;
    let timeScale = 1;
    let clock = 0; // wall time spent on screen
    let last = performance.now();
    let raf = 0;
    let frameDt = 1 / 60;
    let destroyed = false;
    let visible = true;
    let intro = reduced ? 1 : 0;
    const bodies: RenderBody[] = [sunBody, ...planets.map((p) => p.body), ...moons.map((m) => m.body)];

    const place = () => {
        planets.forEach((planet) => {
            planet.theta = planet.theta0 + planet.omega * simTime;
            planet.x = planet.radius * Math.cos(planet.theta);
            planet.z = planet.radius * Math.sin(planet.theta);
            planet.moons.forEach((moon) => {
                const phi = moon.phase0 + moon.omega * simTime;
                moon.x = planet.x + moon.orbitR * Math.cos(phi);
                moon.z = planet.z + moon.orbitR * Math.sin(phi);
            });
        });
        laneList.forEach((lane) => {
            lane.moons.forEach((moon) => {
                const phi = moon.phase0 + moon.omega * simTime;
                moon.x = lane.radius * Math.cos(phi);
                moon.z = lane.radius * Math.sin(phi);
            });
        });
    };

    // Two black holes circle slowly through the far sky, in opposite senses,
    // on wide ellipses around the system. The paths are sized from the part
    // of the sky plate this window shows (see setSky in cinemaRenderer.ts), so
    // the holes stay in view on a phone as well as on a wide screen.
    const HOLE_PATHS = [
        { fx: 0.8, fy: 0.66, period: 400, phase: 0.62, size: 0.0105, tilt: -0.12 },
        { fx: 0.56, fy: 0.84, period: -620, phase: 3.9, size: 0.0056, tilt: 0.3 },
    ];
    const holes = new Float32Array(8);
    const holeDirs = new Float32Array(4);
    const placeHoles = (t: number) => {
        const aspect = W / H;
        const shown = Math.min(0.36, 0.78 / aspect); // half the plate height on screen
        HOLE_PATHS.forEach((h, i) => {
            const rx = h.fx * shown * aspect;
            const ry = h.fy * shown;
            const w = (2 * Math.PI) / h.period;
            const a = h.phase + w * t;
            holes[i * 4] = rx * Math.cos(a);
            holes[i * 4 + 1] = ry * Math.sin(a);
            holes[i * 4 + 2] = h.size;
            holes[i * 4 + 3] = h.tilt;
            const vx = -rx * Math.sin(a) * w;
            const vy = ry * Math.cos(a) * w;
            const l = Math.hypot(vx, vy) || 1;
            holeDirs[i * 2] = vx / l;
            holeDirs[i * 2 + 1] = vy / l;
        });
    };

    const stepCamera = (dt: number) => {
        if (!camTarget) return;
        if (focused) Object.assign(camTarget, planetCam(focused));
        const cur = cameraNow();
        const time = reduced ? 0.12 : 0.62;
        const next = {
            x: smoothDamp(cur.x, camTarget.x, camVel.x, time, dt),
            y: smoothDamp(cur.y, camTarget.y, camVel.y, time, dt),
            k: Math.exp(smoothDamp(Math.log(cur.k), Math.log(camTarget.k), camVel.k, time, dt)),
        };
        const done =
            !focused &&
            Math.abs(next.x - camTarget.x) < 0.3 &&
            Math.abs(next.y - camTarget.y) < 0.3 &&
            Math.abs(next.k - camTarget.k) < 0.002;
        applyCamera(done ? camTarget : next);
        if (done) {
            camTarget = null;
            camVel.x.v = camVel.y.v = camVel.k.v = 0;
        }
    };

    const setNode = (node: Node, x: number, y: number, hitR: number, depthRank: number) => {
        node.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        if (Math.abs(hitR - node.hitR) > 0.4) {
            node.hitR = hitR;
            node.el.style.setProperty('--r', `${hitR.toFixed(1)}px`);
        }
        if (depthRank !== node.z) {
            node.z = depthRank;
            node.el.style.zIndex = String(depthRank);
        }
    };

    // Project every body, then move its label and hit target to match.
    const updateBodies = (dt: number) => {
        const ease = 1 - Math.exp(-dt * 9);
        const k = transform.k;
        if (labelK !== k) {
            labelK = k;
            labelScale = clamp(Math.pow(k, 0.3), 0.85, 1.6);
            overlay.style.setProperty('--sg-font', `${(labelBase * labelScale).toFixed(2)}px`);
        }
        const ls = labelScale;

        let q = project(0, 0, 0);
        sun.sx = q.x;
        sun.sy = q.y;
        sun.sr = sunR * q.s;
        sun.hover += ((sun.hovered ? 1 : 0) - sun.hover) * ease;
        sunBody.depth = q.depth;
        sunBody.pixelRadius = sun.sr * pixelRatio;
        sunBody.spin = clock * 0.012;
        sunBody.hover = sun.hover;
        setNode(sunNode, sun.sx, sun.sy, Math.max(18, sun.sr), 1);
        sunNode.tag.style.transform = `translate(-50%, ${(sun.sr * 1.12 + 9).toFixed(1)}px)`;

        planets.forEach((planet, i) => {
            q = project(planet.x, 0, planet.z);
            planet.sx = q.x;
            planet.sy = q.y;
            planet.dim += (planet.dimTo - planet.dim) * ease;
            const lift = planet === hoveredPlanet || planet === focused ? 1 : 0;
            planet.hover += (lift - planet.hover) * ease;
            const b = planet.body;
            b.radius = planetR * (1 + 0.1 * planet.hover);
            planet.sr = b.radius * q.s;
            b.center[0] = planet.x;
            b.center[2] = planet.z;
            b.depth = q.depth;
            b.pixelRadius = planet.sr * pixelRatio;
            b.spin = 1.7 * i + simTime * (0.05 + 0.018 * i) + clock * 0.012;
            b.dim = planet.dim;
            b.hover = planet.hover * 0.5;
            setNode(planet.node, q.x, q.y, Math.max(16, planet.sr * 1.15), 2);
            planet.node.tag.style.transform = `translate(-50%, ${(planet.sr * (b.type === 3 ? 1.25 : 1) + 6).toFixed(1)}px)`;
        });

        moons.forEach((moon, i) => {
            q = project(moon.x, 0, moon.z);
            moon.sx = q.x;
            moon.sy = q.y;
            moon.dim += (moon.dimTo - moon.dim) * ease;
            moon.hover += ((moon === hoveredMoon ? 1 : 0) - moon.hover) * ease;
            const b = moon.body;
            b.radius = moonR * (1 + 0.45 * moon.hover);
            moon.sr = b.radius * q.s;
            b.center[0] = moon.x;
            b.center[2] = moon.z;
            b.depth = q.depth;
            b.pixelRadius = moon.sr * pixelRatio;
            b.spin = i * 2.1 + simTime * 0.04 + clock * 0.01;
            b.dim = moon.dim;
            b.hover = moon.hover;
            setNode(moon.node, q.x, q.y, Math.max(compact ? 16 : 14, moon.sr * 1.5), 3);

            // The label sits just outside the moon, on the side facing away
            // from its planet (or the sun), and slides below the planet's own
            // name where it would cover it.
            const planet = moon.planet;
            const ox = planet ? planet.sx : sun.sx;
            const oy = planet ? planet.sy : sun.sy;
            const away = Math.atan2(moon.sy - oy, moon.sx - ox);
            const w = moon.labelWidth * ls;
            const lx = Math.cos(away) * (moon.sr + 6 + w / 2);
            const ly = Math.sin(away) * (moon.sr + 5 + labelBase * 0.62 * ls);
            let target = 0;
            if (planet) {
                const top = planet.sr + 5;
                const boxH = labelBase * 1.3 * planet.def.labelLines.length * ls;
                const cx = moon.sx - planet.sx + lx;
                const cy = moon.sy - planet.sy + ly;
                const halfH = labelBase * 0.65 * ls;
                const overlapX = Math.abs(cx) < planet.labelHalfWidth * ls + w / 2 + 4;
                const overlapY = cy + halfH > top - 2 && cy - halfH < top + boxH + 2;
                if (overlapX && overlapY) target = top + boxH + 3 + halfH - cy;
            }
            moon.labelPush += (target - moon.labelPush) * (1 - Math.exp(-frameDt * 8));
            if (Math.abs(moon.labelPush - target) < 0.05) moon.labelPush = target;
            moon.node.tag.style.transform = `translate(-50%, -50%) translate(${lx.toFixed(1)}px, ${(ly + moon.labelPush).toFixed(1)}px)`;
        });

        // A planet's name steps back while a moon passes in front of it.
        planets.forEach((planet) => {
            const top = planet.sy + planet.sr + 4;
            const bottom = top + labelBase * 1.3 * planet.def.labelLines.length * ls + 4;
            const half = planet.labelHalfWidth * ls + 2;
            let covered = false;
            for (let i = 0; i < moons.length; i++) {
                const m = moons[i];
                if (
                    Math.abs(m.sx - planet.sx) < half + m.sr &&
                    m.sy > top - m.sr &&
                    m.sy < bottom + m.sr
                ) {
                    covered = true;
                    break;
                }
            }
            const to = covered ? 0.75 : 1;
            if (planet.labelFade !== to) {
                planet.labelFade += (to - planet.labelFade) * ease;
                if (Math.abs(planet.labelFade - to) < 0.01) planet.labelFade = to;
                planet.node.tag.style.opacity = planet.labelFade === 1 ? '' : planet.labelFade.toFixed(2);
            }
        });
    };

    const positionCard = () => {
        if (!hoveredMoon || compact) return;
        const gap = 22 + hoveredMoon.sr;
        let x = hoveredMoon.sx + gap;
        if (x + cardSize.w > W - 12) x = hoveredMoon.sx - gap - cardSize.w;
        const y = clamp(hoveredMoon.sy - cardSize.h / 2, 12, H - cardSize.h - 12);
        card.style.transform = `translate(${Math.round(Math.max(12, x))}px, ${Math.round(y)}px)`;
    };

    // Lower the resolution a step when frames keep running long.
    let slowFrames = 0;
    let sampled = 0;
    let fpsFrames = 0;
    let fpsTime = 0;
    const watchSpeed = (rawDt: number) => {
        fpsFrames++;
        fpsTime += rawDt;
        if (fpsTime >= 1) {
            host.dataset.fps = (fpsFrames / fpsTime).toFixed(0);
            host.dataset.ratio = pixelRatio.toFixed(2);
            fpsFrames = 0;
            fpsTime = 0;
        }
        if (rawDt > 0.25 || clock < 1.2) return; // tab was away, or still warming up
        sampled++;
        if (rawDt > 1 / 42) slowFrames++;
        if (sampled >= 90) {
            if (slowFrames > 45 && pixelRatio > 0.8) {
                qualityScale *= 0.8;
                pixelRatio = Math.max(0.6, baseRatio() * qualityScale);
                renderer.resize(W, H, pixelRatio);
            }
            sampled = 0;
            slowFrames = 0;
        }
    };

    const frame = (now: number) => {
        raf = 0;
        if (destroyed) return;
        const rawDt = (now - last) / 1000;
        const dt = Math.min(0.05, Math.max(0, rawDt));
        last = now;
        frameDt = dt;
        if (!reduced) clock += dt;
        const holding = !!hoveredMoon || !!hoveredPlanet;
        const target = reduced || holding ? 0 : 1;
        timeScale += (target - timeScale) * (1 - Math.exp(-dt * (reduced ? 60 : 5)));
        if (timeScale < 0.001 && target === 0) timeScale = 0;
        simTime += dt * timeScale;
        intro = Math.min(1, intro + dt / 2.6);

        place();
        stepCamera(dt);

        // Slow, heavy drift, and a push-in as the page opens. Zooming in also
        // swings the camera down toward the orbital plane.
        const c = cameraNow();
        const open = 1 - Math.pow(1 - intro, 3);
        const k = c.k * (0.9 + 0.1 * open);
        const drift = reduced ? 0 : 1;
        const az = drift * (0.05 * Math.sin(clock * 0.07) + 0.02 * Math.sin(clock * 0.031 + 1));
        const el =
            Math.asin(tiltS * (1 - 0.18 * smooth(1, 2.8, c.k))) + drift * 0.012 * Math.sin(clock * 0.05 + 2);
        setCamera(c.x, c.y, k, az, el);

        updateBodies(dt);
        placeHoles(clock);
        buildLines();
        positionCard();

        renderer.render({
            time: clock,
            clock,
            fade: smooth(0, 0.55, intro),
            camera: cam,
            bodies,
            lines,
            lineVertices: lineVerts,
            skyOffset: [
                (c.x * 0.055 * 0.72) / H + az * 0.6,
                (-c.y * 0.055 * 0.72) / H + (el - Math.asin(tiltS)) * 0.6,
            ],
            skyZoom: k,
            holes,
            holeDirs,
            // With reduced motion the holes stand still and eat nothing.
            swallow: reduced ? 0 : 1,
            sunScreen: [sun.sx, sun.sy],
            sunScreenRadius: sun.sr,
        });
        watchSpeed(rawDt);
        schedule();
    };

    // Render only while the stage is on screen in a visible tab.
    const schedule = () => {
        if (!raf && !destroyed && visible && !document.hidden) {
            raf = requestAnimationFrame(frame);
        }
    };
    const wake = () => {
        last = performance.now();
        schedule();
    };
    on(document, 'visibilitychange', wake);
    const io =
        typeof IntersectionObserver !== 'undefined'
            ? new IntersectionObserver((entries) => {
                  visible = entries[entries.length - 1].isIntersecting;
                  wake();
              })
            : null;
    io?.observe(stage);

    const onLost = (event: Event) => {
        event.preventDefault();
        if (!destroyed) opts.onLost();
    };
    canvas.addEventListener('webglcontextlost', onLost);

    // ── Start ──────────────────────────────────────────────────────────────

    layout();
    transform = d3.zoomIdentity.translate(W / 2, H / 2);
    overlaySel.call(zoom.transform, transform);

    let lastSize = { w: W, h: H };
    const ro = new ResizeObserver(() => {
        const rect = stage.getBoundingClientRect();
        if (Math.abs(rect.width - lastSize.w) < 1 && Math.abs(rect.height - lastSize.h) < 1) return;
        const c = cameraNow();
        layout();
        lastSize = { w: W, h: H };
        applyCamera(focused ? { ...c, k: focusZoom(focused) } : c);
    });
    ro.observe(stage);
    schedule();

    return {
        setDark(dark: boolean) {
            if (dark === isDark) return;
            isDark = dark;
            applyTheme();
        },
        focusPlanet(id: string | null) {
            setFocus(id ? planetById.get(id) ?? null : null);
        },
        clearSelection() {
            setHoverMoon(null);
        },
        destroy() {
            destroyed = true;
            cancelAnimationFrame(raf);
            ro.disconnect();
            io?.disconnect();
            disposers.forEach((d) => d());
            reducedQuery.removeEventListener?.('change', onReducedChange);
            canvas.removeEventListener('webglcontextlost', onLost);
            overlaySel.on('.zoom', null);
            renderer.destroy();
            canvas.remove();
            overlay.remove();
        },
    };
};
