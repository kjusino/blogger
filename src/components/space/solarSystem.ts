/**
 * The /blogs knowledge graph as a small solar system.
 *
 * Kenneth is the sun, each theme is a planet on its own orbit, and each post
 * is a moon of its theme. A post with two themes rides a shared lane between
 * its two planets' orbits, tethered to both.
 *
 * Positions are not simulated: every body's angle is `start + speed * time`,
 * so the layout is smooth and the same on every load. Inner orbits are faster
 * than outer ones (Kepler: period grows with radius^1.5). Hovering a moon or a
 * planet eases time to a stop, so things hold still while you read.
 *
 * The engine builds the SVG once with d3 and then updates it imperatively in
 * a requestAnimationFrame loop. React owns the page around it (header, hover
 * card, buttons) and talks to it through the callbacks and methods below.
 */
import * as d3 from 'd3';
import { createStarfield } from './starfield';

// ── Public types ─────────────────────────────────────────────────────────────

export interface PlanetDef {
    id: string;
    label: string;
    labelLines: string[];
    ringed?: boolean;
}

export interface MoonDef {
    id: string;
    label: string;
    route: string;
    themes: string[]; // one theme = moon of that planet; two = shared lane
}

export interface SolarSystemOptions {
    stage: HTMLDivElement;
    canvas: HTMLCanvasElement;
    svg: SVGSVGElement;
    card: HTMLDivElement;
    planets: PlanetDef[]; // in orbit order, innermost first
    moons: MoonDef[];
    colors: { dark: Record<string, string>; light: Record<string, string> };
    isDark: boolean;
    // Keep the scene in its night look whatever the site theme is; the sun's
    // label still shows the theme.
    alwaysNight?: boolean;
    touch: boolean;
    onHover: (moonId: string | null) => void;
    onFocus: (planetId: string | null) => void;
    onNavigate: (route: string) => void;
    onToggleTheme?: () => void; // without it the sun is only a label
}

export interface SolarSystem {
    setDark: (isDark: boolean) => void;
    focusPlanet: (planetId: string | null) => void;
    clearSelection: () => void;
    destroy: () => void;
}

// ── Internal types ───────────────────────────────────────────────────────────

interface Planet {
    def: PlanetDef;
    p: number; // position of its orbit in the system, 0 (inner) .. 1 (outer)
    radius: number; // orbit radius in px
    theta0: number;
    omega: number; // rad/s
    x: number;
    y: number;
    scale: number;
    moons: Moon[];
    levels: number; // number of distinct moon orbits
    labelHalfWidth: number;
    el: {
        group: SVGGElement;
        core: SVGGElement;
        shade: SVGGElement;
        orbit: SVGEllipseElement;
        trail: SVGPathElement[];
        moonOrbits: SVGEllipseElement[];
        labelWrap: SVGGElement;
    };
}

interface Lane {
    key: string;
    a: Planet;
    b: Planet;
    p: number;
    radius: number;
    omega: number;
    moons: Moon[];
    el: SVGEllipseElement[];
}

interface Moon {
    def: MoonDef;
    planet?: Planet; // single-theme moon
    lane?: Lane; // two-theme moon
    level: number;
    phase0: number;
    omega: number;
    orbitR: number;
    x: number; // world position
    y: number;
    labelWidth: number;
    labelPush: number;
    el: {
        group: SVGGElement;
        shade: SVGGElement;
        label: SVGTextElement;
        tethers: SVGPathElement[];
    };
}

// ── Tuning ───────────────────────────────────────────────────────────────────

const OUTER_PERIOD = 240; // seconds for the outermost orbit
const MOON_PERIODS = [24, 36, 50]; // seconds per moon orbit level
const START_ANGLES = [205, 28, 118, 300, 160, 250]; // degrees, by planet index
const TRAIL_SEGMENTS = 10;
const TRAIL_SPAN = (30 * Math.PI) / 180;
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const SUN = {
    dark: { core: ['#fffdf3', '#ffeeb0', '#ffc65a', '#ff9a3c'], corona: '#ffc35c', ray: '#ffd88a', text: '#3b2205' },
    light: { core: ['#fff8de', '#ffd685', '#ffa24f', '#f06a3a'], corona: '#ff9a52', ray: '#ffc27a', text: '#3b1d08' },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const deg = (r: number) => (r * 180) / Math.PI;

// ── Engine ───────────────────────────────────────────────────────────────────

export const createSolarSystem = (opts: SolarSystemOptions): SolarSystem => {
    const { stage, canvas, svg: svgEl, card } = opts;
    let isDark = opts.alwaysNight ? true : opts.isDark;
    let siteDark = opts.isDark;
    let night = isDark ? 1 : 0;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reducedQuery.matches;

    const color = (theme: string, dark = isDark) =>
        (dark ? opts.colors.dark : opts.colors.light)[theme] ?? '#888888';

    // Elements whose colors depend on the theme register here.
    const themed: Array<(animate: boolean) => void> = [];
    const themedAttr = (
        el: Element,
        attr: string,
        value: (dark: boolean) => string,
    ) => {
        const sel = d3.select(el);
        const apply = (animate: boolean) => {
            if (animate) sel.transition().duration(700).attr(attr, value(isDark));
            else sel.attr(attr, value(isDark));
        };
        apply(false);
        themed.push(apply);
    };

    const starfield = createStarfield(
        canvas,
        opts.planets.map((p) => opts.colors.dark[p.id] ?? '#6d5bd0'),
    );

    // ── Model ──────────────────────────────────────────────────────────────

    const planets: Planet[] = opts.planets.map((def, i) => ({
        def,
        p: 0,
        radius: 0,
        theta0: ((START_ANGLES[i % START_ANGLES.length] ?? 0) * Math.PI) / 180,
        omega: 0,
        x: 0,
        y: 0,
        scale: 1,
        moons: [],
        levels: 0,
        labelHalfWidth: 30,
        el: {} as Planet['el'],
    }));
    const planetById = new Map(planets.map((p) => [p.def.id, p]));

    const lanes = new Map<string, Lane>();
    const moons: Moon[] = [];
    for (const def of opts.moons) {
        const owners = def.themes
            .map((t) => planetById.get(t))
            .filter((p): p is Planet => !!p);
        if (!owners.length) continue;
        const moon: Moon = {
            def,
            level: 0,
            phase0: 0,
            omega: 0,
            orbitR: 0,
            x: 0,
            y: 0,
            labelWidth: 60,
            labelPush: 0,
            el: {} as Moon['el'],
        };
        if (owners.length === 1) {
            moon.planet = owners[0];
            owners[0].moons.push(moon);
        } else {
            // Shared lane between the first two planets, inner one first.
            const [a, b] = [owners[0], owners[1]].sort(
                (x, y) => planets.indexOf(x) - planets.indexOf(y),
            );
            const key = `${a.def.id}|${b.def.id}`;
            let lane = lanes.get(key);
            if (!lane) {
                lane = { key, a, b, p: 0, radius: 0, omega: 0, moons: [], el: [] };
                lanes.set(key, lane);
            }
            moon.lane = lane;
            lane.moons.push(moon);
        }
        moons.push(moon);
    }

    // Orbit order: each planet, with a shared lane slotted in after it when the
    // next planet shares posts with it. Weights give busy planets more room.
    type Ring = { planet?: Planet; lane?: Lane; weight: number };
    const rings: Ring[] = [];
    planets.forEach((planet, i) => {
        planet.levels = Math.min(planet.moons.length, MOON_PERIODS.length);
        rings.push({
            planet,
            weight: planet.levels ? 1 + 0.25 * (planet.levels - 1) : 0.75,
        });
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
    rings.forEach((ring, i) => {
        const p = (centers[i] - centers[0]) / span;
        // Kepler: period ∝ r^1.5, using a device-independent orbit size.
        const omega = (2 * Math.PI) / (OUTER_PERIOD * Math.pow(0.32 + 0.68 * p, 1.5));
        if (ring.planet) {
            ring.planet.p = p;
            ring.planet.omega = omega;
        }
        if (ring.lane) {
            ring.lane.p = p;
            ring.lane.omega = omega;
        }
    });
    // A lane between planets that are not neighbours sits halfway between them.
    lanes.forEach((lane) => {
        if (!rings.some((r) => r.lane === lane)) {
            lane.p = (lane.a.p + lane.b.p) / 2;
            lane.omega =
                (2 * Math.PI) / (OUTER_PERIOD * Math.pow(0.32 + 0.68 * lane.p, 1.5));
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
    lanes.forEach((lane) => {
        lane.moons.forEach((moon, i) => {
            moon.phase0 = 2.0 + (i * 2 * Math.PI) / lane.moons.length;
            moon.omega = lane.omega;
        });
    });

    // ── SVG scaffold ───────────────────────────────────────────────────────

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const defs = svg.append('defs');

    const radial = (id: string, stops: [number, (dark: boolean) => string, number][], cx = '50%', cy = '50%') => {
        const g = defs.append('radialGradient').attr('id', id).attr('cx', cx).attr('cy', cy).attr('r', '50%');
        stops.forEach(([offset, c, opacity]) => {
            const s = g.append('stop').attr('offset', offset).attr('stop-opacity', opacity);
            themedAttr(s.node() as Element, 'stop-color', c);
        });
    };

    radial('sg-sun-core', [
        [0, (d) => (d ? SUN.dark : SUN.light).core[0], 1],
        [0.45, (d) => (d ? SUN.dark : SUN.light).core[1], 1],
        [0.82, (d) => (d ? SUN.dark : SUN.light).core[2], 1],
        [1, (d) => (d ? SUN.dark : SUN.light).core[3], 1],
    ], '44%', '42%');
    radial('sg-corona', [
        [0.3, (d) => (d ? SUN.dark : SUN.light).corona, 0.55],
        [0.5, (d) => (d ? SUN.dark : SUN.light).corona, 0.2],
        [0.75, (d) => (d ? SUN.dark : SUN.light).corona, 0.06],
        [1, (d) => (d ? SUN.dark : SUN.light).corona, 0],
    ]);
    const rayGrad = defs.append('linearGradient').attr('id', 'sg-ray');
    [[0, 0.5], [1, 0]].forEach(([o, op]) => {
        const s = rayGrad.append('stop').attr('offset', o).attr('stop-opacity', op);
        themedAttr(s.node() as Element, 'stop-color', (d) => (d ? SUN.dark : SUN.light).ray);
    });

    const usedThemes = new Set<string>(planets.map((p) => p.def.id));
    usedThemes.forEach((t) => {
        radial(`sg-body-${t}`, [
            [0, (d) => d3.color(color(t, d))?.brighter(0.7).formatHex() ?? '#fff', 1],
            [0.65, (d) => color(t, d), 1],
            [1, (d) => d3.color(color(t, d))?.darker(0.7).formatHex() ?? '#000', 1],
        ], '40%', '40%');
        radial(`sg-glow-${t}`, [
            [0.3, (d) => color(t, d), 0.42],
            [0.6, (d) => color(t, d), 0.12],
            [1, (d) => color(t, d), 0],
        ]);
    });

    // Night side of every body: transparent on the sun side, dark away from it.
    const shadeGrad = defs.append('linearGradient').attr('id', 'sg-shade');
    shadeGrad.append('stop').attr('offset', 0.38).attr('stop-color', '#05060f').attr('stop-opacity', 0);
    const shadeMid = shadeGrad.append('stop').attr('offset', 0.62).attr('stop-color', '#05060f');
    const shadeEnd = shadeGrad.append('stop').attr('offset', 1).attr('stop-color', '#05060f');
    themedAttr(shadeMid.node() as Element, 'stop-opacity', (d) => (d ? '0.45' : '0.22'));
    themedAttr(shadeEnd.node() as Element, 'stop-opacity', (d) => (d ? '0.82' : '0.45'));
    radial('sg-highlight', [
        [0, () => '#ffffff', 0.6],
        [1, () => '#ffffff', 0],
    ]);

    const world = svg.append('g').attr('class', 'sg-world');
    const layerOrbits = world.append('g').attr('class', 'sg-orbits');
    const layerTrails = world.append('g');
    const layerTethers = world.append('g');
    const layerSun = world.append('g').attr('class', 'sg-sun');
    const layerPlanets = world.append('g');
    const layerLaneMoons = world.append('g');

    // Sun: rays, two pulsing coronas, core, monogram, name.
    const sunRays = layerSun.append('g').attr('class', 'sg-sun-rays');
    const coronaOuter = layerSun.append('circle').attr('class', 'sg-corona sg-corona-outer').attr('fill', 'url(#sg-corona)');
    const coronaInner = layerSun.append('circle').attr('class', 'sg-corona sg-corona-inner').attr('fill', 'url(#sg-corona)');
    const sunBody = layerSun
        .append('g')
        .attr('class', 'sg-sun-body')
        .attr('tabindex', 0)
        .attr('role', 'button');
    const sunCore = sunBody.append('circle').attr('class', 'sg-sun-core').attr('fill', 'url(#sg-sun-core)');
    const sunText = sunBody
        .append('text')
        .attr('class', 'sg-monogram')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('font-family', FONT)
        .text('KJ');
    themedAttr(sunText.node() as Element, 'fill', (d) => (d ? SUN.dark : SUN.light).text);
    const sunTitle = sunBody.append('title');
    const sunLabelWrap = layerSun.append('g').attr('class', 'sg-label-wrap');
    const sunLabel = sunLabelWrap
        .append('text')
        .attr('class', 'sg-label sg-sun-label')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.9em')
        .attr('font-family', FONT);

    // Planets
    planets.forEach((planet) => {
        const id = planet.def.id;
        const orbit = layerOrbits
            .append('ellipse')
            .attr('class', 'sg-orbit sg-dim')
            .attr('fill', 'none')
            .attr('data-planet', id);
        themedAttr(orbit.node() as Element, 'stroke', (d) => color(id, d));

        const trail: SVGPathElement[] = [];
        const trailGroup = layerTrails.append('g').attr('class', 'sg-trail sg-dim').attr('data-planet', id);
        for (let j = 0; j < TRAIL_SEGMENTS; j++) {
            const path = trailGroup
                .append('path')
                .attr('fill', 'none')
                .attr('stroke-linecap', 'round')
                .attr('stroke-opacity', 0.5 * Math.pow(1 - j / TRAIL_SEGMENTS, 1.6));
            themedAttr(path.node() as Element, 'stroke', (d) => color(id, d));
            trail.push(path.node() as SVGPathElement);
        }

        const group = layerPlanets.append('g').attr('class', 'sg-planet');
        const moonOrbits: SVGEllipseElement[] = [];
        for (let l = 0; l < planet.levels; l++) {
            const e = group
                .append('ellipse')
                .attr('class', 'sg-moon-orbit sg-dim')
                .attr('data-planet', id)
                .attr('fill', 'none');
            themedAttr(e.node() as Element, 'stroke', (d) => color(id, d));
            moonOrbits.push(e.node() as SVGEllipseElement);
        }

        const core = group
            .append('g')
            .attr('class', 'sg-planet-core sg-dim')
            .attr('data-planet', id)
            .attr('tabindex', 0)
            .attr('role', 'button')
            .attr('aria-label', `${planet.def.label}: fly to this planet`);
        core.append('circle').attr('class', 'sg-glow').attr('fill', `url(#sg-glow-${id})`);
        if (planet.def.ringed) {
            const ringBack = core.append('ellipse').attr('class', 'sg-ring sg-ring-back').attr('fill', 'none');
            themedAttr(ringBack.node() as Element, 'stroke', (d) => color(id, d));
        }
        const body = core.append('g').attr('class', 'sg-body');
        body.append('circle').attr('class', 'sg-body-disc').attr('fill', `url(#sg-body-${id})`);
        const shade = body.append('g');
        shade.append('circle').attr('class', 'sg-body-shade').attr('fill', 'url(#sg-shade)');
        shade.append('circle').attr('class', 'sg-body-hl').attr('fill', 'url(#sg-highlight)');
        const rim = body.append('circle').attr('class', 'sg-rim').attr('fill', 'none');
        themedAttr(rim.node() as Element, 'stroke', (d) => d3.color(color(id, d))?.brighter(0.6).formatHex() ?? '#fff');
        if (planet.def.ringed) {
            const ringFront = core.append('path').attr('class', 'sg-ring sg-ring-front').attr('fill', 'none');
            themedAttr(ringFront.node() as Element, 'stroke', (d) => color(id, d));
        }
        const labelWrap = core.append('g').attr('class', 'sg-label-wrap');
        const label = labelWrap
            .append('text')
            .attr('class', 'sg-label sg-planet-label')
            .attr('text-anchor', 'middle')
            .attr('font-family', FONT);
        themedAttr(label.node() as Element, 'fill', (d) =>
            d ? color(id, d) : d3.color(color(id, d))?.darker(0.9).formatHex() ?? '#222',
        );
        planet.def.labelLines.forEach((line, i) => {
            label.append('tspan').attr('x', 0).attr('dy', i === 0 ? '0.95em' : '1.25em').text(line);
        });

        planet.el = {
            group: group.node() as SVGGElement,
            core: core.node() as SVGGElement,
            shade: shade.node() as SVGGElement,
            orbit: orbit.node() as SVGEllipseElement,
            trail,
            moonOrbits,
            labelWrap: labelWrap.node() as SVGGElement,
        };
    });

    // Shared lanes: a two-colour dashed ring.
    lanes.forEach((lane) => {
        [lane.a, lane.b].forEach((planet, i) => {
            const e = layerOrbits
                .append('ellipse')
                .attr('class', 'sg-lane sg-dim')
                .attr('data-lane', lane.key)
                .attr('fill', 'none')
                .attr('stroke-dasharray', '5 11')
                .attr('stroke-dashoffset', i * 8);
            themedAttr(e.node() as Element, 'stroke', (d) => color(planet.def.id, d));
            lane.el.push(e.node() as SVGEllipseElement);
        });
    });

    // Moons
    const wedgeArc = d3.arc<{ startAngle: number; endAngle: number }>().innerRadius(0);
    moons.forEach((moon) => {
        const parent = moon.planet ? d3.select(moon.planet.el.group) : layerLaneMoons;
        const group = parent
            .append('g')
            .attr('class', 'sg-moon sg-dim')
            .attr('data-moon', moon.def.id)
            .attr('tabindex', 0)
            .attr('role', 'link')
            .attr('aria-label', `Read: ${moon.def.label}`);
        group.append('circle').attr('class', 'sg-hit').attr('fill', 'transparent');
        const body = group.append('g').attr('class', 'sg-body');
        const themes = moon.def.themes.filter((t) => planetById.has(t));
        if (themes.length === 1) {
            body.append('circle').attr('class', 'sg-moon-disc').attr('fill', `url(#sg-body-${themes[0]})`);
        } else {
            const slice = (2 * Math.PI) / themes.length;
            themes.forEach((t, i) => {
                const w = body
                    .append('path')
                    .attr('class', 'sg-moon-wedge')
                    .datum({ startAngle: i * slice - Math.PI / 2, endAngle: (i + 1) * slice - Math.PI / 2 });
                themedAttr(w.node() as Element, 'fill', (d) => color(t, d));
            });
        }
        const shade = body.append('g');
        shade.append('circle').attr('class', 'sg-body-shade').attr('fill', 'url(#sg-shade)');
        shade.append('circle').attr('class', 'sg-body-hl').attr('fill', 'url(#sg-highlight)');
        body.append('circle').attr('class', 'sg-moon-rim').attr('fill', 'none');
        const label = group
            .append('text')
            .attr('class', 'sg-label sg-moon-label')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .attr('font-family', FONT)
            .text(moon.def.label);

        const tethers: SVGPathElement[] = [];
        if (moon.lane) {
            [moon.lane.a, moon.lane.b].forEach((planet) => {
                const t = layerTethers
                    .append('path')
                    .attr('class', 'sg-tether sg-dim')
                    .attr('data-moon', moon.def.id)
                    .attr('data-planet', planet.def.id)
                    .attr('fill', 'none');
                themedAttr(t.node() as Element, 'stroke', (d) => color(planet.def.id, d));
                tethers.push(t.node() as SVGPathElement);
            });
        }
        moon.el = {
            group: group.node() as SVGGElement,
            shade: shade.node() as SVGGElement,
            label: label.node() as SVGTextElement,
            tethers,
        };
    });

    // ── Layout (depends on the viewport) ───────────────────────────────────

    let W = 0;
    let H = 0;
    let tilt = 0.55; // vertical squash of every orbit (the viewing angle)
    let depthAmt = 0; // how much nearer bodies grow
    let sunR = 30;
    let planetR = 16;
    let moonR = 6;
    let moonBase = 40;
    let moonStep = 15;
    let labelBase = 11;
    let compact = false;

    const ellipseArc = (r: number, a0: number, a1: number) => {
        const x0 = r * Math.cos(a0);
        const y0 = r * tilt * Math.sin(a0);
        const x1 = r * Math.cos(a1);
        const y1 = r * tilt * Math.sin(a1);
        return `M${x0.toFixed(1)},${y0.toFixed(1)}A${r.toFixed(1)},${(r * tilt).toFixed(1)} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
    };

    const layout = () => {
        const rect = stage.getBoundingClientRect();
        W = Math.max(280, rect.width);
        H = Math.max(320, rect.height);
        compact = W < 640;
        const u = clamp(Math.min(W, H * 1.6) / 1250, 0.64, 1);
        tilt = clamp(H / W, 0.5, 1.2);
        const tm = Math.min(tilt, 1);
        depthAmt = tilt < 1 ? (1 - tilt) * 0.16 : 0;
        sunR = 33 * u;
        planetR = 16.5 * u;
        moonR = Math.max(5, 7.4 * u);
        moonBase = (planetR + moonR + 9 * u) / tm;
        moonStep = 15 * u;
        labelBase = compact ? 10 : 11;

        const maxLevels = Math.max(1, ...planets.map((p) => p.levels));
        const moonExtent = moonBase + (maxLevels - 1) * moonStep + moonR;
        const marginX = moonExtent + (compact ? 6 : 34);
        const marginY = moonExtent * tm + 30;
        const R = Math.max(120, Math.min(W / 2 - marginX, (H / 2 - marginY) / tilt));
        const inner = Math.min(R * 0.55, Math.max(sunR * 3.3, R * 0.3));

        planets.forEach((planet) => {
            planet.radius = inner + planet.p * (R - inner);
            const el = planet.el;
            d3.select(el.orbit).attr('rx', planet.radius).attr('ry', planet.radius * tilt);
            el.moonOrbits.forEach((e, l) => {
                const r = moonBase + l * moonStep;
                d3.select(e).attr('rx', r).attr('ry', r * tm);
            });
            el.trail.forEach((p, j) =>
                p.setAttribute('stroke-width', String(Math.max(0.6, 2.6 * u * (1 - j / TRAIL_SEGMENTS)))),
            );
            const core = d3.select(el.core);
            core.select('.sg-glow').attr('r', planetR * 2.7);
            core.selectAll('.sg-body-disc, .sg-body-shade, .sg-rim').attr('r', planetR);
            core.select('.sg-body-hl').attr('r', planetR * 0.55).attr('cx', -planetR * 0.42);
            const rx = planetR * 2.05;
            const ry = planetR * 0.55;
            core.selectAll('.sg-ring')
                .attr('transform', 'rotate(-18)')
                .attr('stroke-width', Math.max(1.2, 2.4 * u));
            core.select('.sg-ring-back').attr('rx', rx).attr('ry', ry);
            core.select('.sg-ring-front').attr('d', `M${-rx},0A${rx},${ry} 0 0 0 ${rx},0`);
            planet.moons.forEach((m) => (m.orbitR = moonBase + m.level * moonStep));
        });
        lanes.forEach((lane) => {
            lane.radius = inner + lane.p * (R - inner);
            lane.el.forEach((e) => d3.select(e).attr('rx', lane.radius).attr('ry', lane.radius * tilt));
        });

        moons.forEach((moon) => {
            const g = d3.select(moon.el.group);
            g.select('.sg-hit').attr('r', Math.max(14, moonR * 2.4));
            g.selectAll('.sg-moon-disc, .sg-body-shade, .sg-moon-rim').attr('r', moonR);
            g.select('.sg-body-hl').attr('r', moonR * 0.6).attr('cx', -moonR * 0.4);
            g.selectAll<SVGPathElement, { startAngle: number; endAngle: number }>('.sg-moon-wedge').attr(
                'd',
                (d) => wedgeArc.outerRadius(moonR)(d) ?? '',
            );
            moon.el.label.style.fontSize = `${labelBase}px`;
            moon.labelWidth = measure(moon.el.label, moon.def.label.length * labelBase * 0.55);
        });

        planets.forEach((planet) => {
            const label = planet.el.labelWrap.querySelector('text');
            if (label) {
                label.style.fontSize = `${labelBase}px`;
                planet.labelHalfWidth =
                    measure(label, Math.max(...planet.def.labelLines.map((l) => l.length)) * labelBase * 0.75) / 2;
            }
        });

        sunCore.attr('r', sunR);
        coronaInner.attr('r', sunR * 2.4);
        coronaOuter.attr('r', sunR * 4.4);
        sunText.attr('font-size', sunR * 0.56);
        sunLabel.style('font-size', `${labelBase + 1}px`);
        drawRays();

        starfield.resize(W, H);
        labelScaleK = -1; // force a label rescale
    };

    const measure = (el: SVGTextElement, fallback: number) => {
        try {
            const w = el.getBBox().width;
            return w > 0 ? w : fallback;
        } catch {
            return fallback;
        }
    };

    const drawRays = () => {
        const n = 16;
        const rays = d3.range(n).map((i) => {
            const a = (i / n) * 2 * Math.PI;
            const long = i % 2 === 0;
            const r0 = sunR * 0.85;
            const r1 = sunR * (long ? 2.5 : 1.9);
            const w = sunR * (long ? 0.13 : 0.09);
            return { a, r0, r1, w };
        });
        sunRays
            .selectAll('path')
            .data(rays)
            .join('path')
            .attr('fill', 'url(#sg-ray)')
            .attr('transform', (d) => `rotate(${deg(d.a)})`)
            .attr('d', (d) => `M${d.r0},${-d.w}L${d.r1},0L${d.r0},${d.w}Z`);
    };

    // ── Camera (d3-zoom) ───────────────────────────────────────────────────

    let transform = d3.zoomIdentity;
    let camTarget: { x: number; y: number; k: number } | null = null;
    let focused: Planet | null = null;

    const zoom = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.4, 5])
        .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
            transform = event.transform;
            world.attr('transform', transform.toString());
            // Any drag/scroll/pinch by the visitor takes the camera back.
            if (event.sourceEvent) {
                camTarget = null;
                if (focused) setFocus(null, false);
            }
        });
    svg.call(zoom).on('dblclick.zoom', null);

    const overview = () => ({ x: 0, y: 0, k: 1 });
    const focusZoom = (planet: Planet) => {
        const extent = moonBase + Math.max(0, planet.levels - 1) * moonStep + moonR + 40;
        return clamp((Math.min(W, H) * 0.42) / extent, 1.5, 3.2);
    };

    // Camera position as "world point at the centre of the stage" + zoom.
    const cameraNow = () => ({
        x: (W / 2 - transform.x) / transform.k,
        y: (H / 2 - transform.y) / transform.k,
        k: transform.k,
    });
    const applyCamera = (c: { x: number; y: number; k: number }) => {
        const t = d3.zoomIdentity.translate(W / 2 - c.x * c.k, H / 2 - c.y * c.k).scale(c.k);
        svg.call(zoom.transform, t);
    };

    const setFocus = (planet: Planet | null, moveCamera = true) => {
        focused = planet;
        stage.classList.toggle('is-focused', !!planet);
        planets.forEach((p) => p.el.core.classList.toggle('is-focus', p === planet));
        if (moveCamera) camTarget = planet ? { x: planet.x, y: planet.y, k: focusZoom(planet) } : overview();
        opts.onFocus(planet ? planet.def.id : null);
    };

    // ── Hover, selection, dimming ──────────────────────────────────────────

    let hoveredMoon: Moon | null = null;
    let hoveredPlanet: Planet | null = null;
    let cardSize = { w: 260, h: 90 };

    const setRelated = (moonIds: Set<string>, planetIds: Set<string>, laneKeys: Set<string>) => {
        const active = moonIds.size + planetIds.size > 0;
        stage.classList.toggle('is-dimmed', active);
        stage.querySelectorAll<SVGElement>('.sg-dim').forEach((el) => {
            const m = el.getAttribute('data-moon');
            const p = el.getAttribute('data-planet');
            const l = el.getAttribute('data-lane');
            let related = false;
            if (el.classList.contains('sg-tether')) related = !!m && moonIds.has(m);
            else if (m) related = moonIds.has(m);
            else if (p) related = planetIds.has(p);
            else if (l) related = laneKeys.has(l);
            el.classList.toggle('is-related', related);
        });
    };

    const refreshHighlight = () => {
        moons.forEach((m) => m.el.group.classList.toggle('is-hover', m === hoveredMoon));
        planets.forEach((p) => p.el.core.classList.toggle('is-hover', p === hoveredPlanet));
        if (hoveredMoon) {
            const m = hoveredMoon;
            const ps = m.planet ? [m.planet] : m.lane ? [m.lane.a, m.lane.b] : [];
            setRelated(
                new Set([m.def.id]),
                new Set(ps.map((p) => p.def.id)),
                new Set(m.lane ? [m.lane.key] : []),
            );
        } else if (hoveredPlanet) {
            const p = hoveredPlanet;
            const laneMoons = moons.filter((m) => m.lane && (m.lane.a === p || m.lane.b === p));
            setRelated(
                new Set([...p.moons, ...laneMoons].map((m) => m.def.id)),
                new Set([p.def.id]),
                new Set(laneMoons.map((m) => m.lane!.key)),
            );
        } else {
            setRelated(new Set(), new Set(), new Set());
        }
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

    moons.forEach((moon) => {
        const g = d3.select(moon.el.group);
        g.on('mouseenter', () => !opts.touch && setHoverMoon(moon))
            .on('mouseleave', () => !opts.touch && setHoverMoon(null))
            .on('focus', () => setHoverMoon(moon))
            .on('blur', () => setHoverMoon(null))
            .on('keydown', (event: KeyboardEvent) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    opts.onNavigate(moon.def.route);
                }
            })
            .on('click', (event: MouseEvent) => {
                event.stopPropagation();
                // On touch screens the first tap previews, the second reads.
                if (opts.touch && hoveredMoon !== moon) setHoverMoon(moon);
                else opts.onNavigate(moon.def.route);
            });
    });

    planets.forEach((planet) => {
        d3.select(planet.el.core)
            .on('mouseenter', () => !opts.touch && setHoverPlanet(planet))
            .on('mouseleave', () => !opts.touch && setHoverPlanet(null))
            .on('keydown', (event: KeyboardEvent) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setFocus(focused === planet ? null : planet);
                }
            })
            .on('click', (event: MouseEvent) => {
                event.stopPropagation();
                setHoverMoon(null);
                setFocus(focused === planet ? null : planet);
            });
    });

    sunBody
        .on('click', (event: MouseEvent) => {
            event.stopPropagation();
            opts.onToggleTheme?.();
        })
        .on('keydown', (event: KeyboardEvent) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                opts.onToggleTheme?.();
            }
        });

    // A click on empty space clears a preview and flies back out.
    svg.on('click', () => {
        setHoverMoon(null);
        if (focused) setFocus(null);
    });

    // Touch: tapping the preview card opens the post.
    const onCardClick = () => {
        if (opts.touch && hoveredMoon) opts.onNavigate(hoveredMoon.def.route);
    };
    card.addEventListener('click', onCardClick);

    const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            setHoverMoon(null);
            if (focused) setFocus(null);
        }
    };
    window.addEventListener('keydown', onKey);

    const onReducedChange = () => {
        reduced = reducedQuery.matches;
    };
    reducedQuery.addEventListener?.('change', onReducedChange);

    // ── Theme ──────────────────────────────────────────────────────────────

    const applyThemeText = () => {
        if (!opts.onToggleTheme) {
            sunLabel.text('Kenneth');
            sunBody.attr('aria-label', 'Kenneth');
            return;
        }
        sunLabel.text(`Kenneth ${siteDark ? '☀️' : '🌙'}`);
        const action = `Switch to ${siteDark ? 'light' : 'dark'} mode`;
        sunTitle.text(action);
        sunBody.attr('aria-label', `Kenneth: ${action.toLowerCase()}`);
    };
    applyThemeText();

    // ── Frame loop ─────────────────────────────────────────────────────────

    let simTime = 0;
    let timeScale = 1;
    let last = performance.now();
    let raf = 0;
    let labelScaleK = -1;
    let frameDt = 1 / 60;

    const place = () => {
        const tm = Math.min(tilt, 1);
        planets.forEach((planet) => {
            const theta = planet.theta0 + planet.omega * simTime;
            planet.x = planet.radius * Math.cos(theta);
            planet.y = planet.radius * tilt * Math.sin(theta);
            planet.scale = 1 + depthAmt * Math.sin(theta);
            const el = planet.el;
            el.group.setAttribute(
                'transform',
                `translate(${planet.x.toFixed(2)},${planet.y.toFixed(2)})`,
            );
            el.core.setAttribute('transform', `scale(${planet.scale.toFixed(4)})`);
            el.shade.setAttribute('transform', `rotate(${deg(Math.atan2(planet.y, planet.x)).toFixed(1)})`);
            const segment = TRAIL_SPAN / TRAIL_SEGMENTS;
            el.trail.forEach((p, j) => {
                const a1 = theta - j * segment - 0.06;
                p.setAttribute('d', ellipseArc(planet.radius, a1 - segment, a1));
            });

            planet.moons.forEach((moon) => {
                const phi = moon.phase0 + moon.omega * simTime;
                const mx = moon.orbitR * Math.cos(phi);
                const my = moon.orbitR * tm * Math.sin(phi);
                moon.x = planet.x + mx;
                moon.y = planet.y + my;
                placeMoon(moon, mx, my, Math.atan2(my, mx), planet);
            });
        });

        lanes.forEach((lane) => {
            lane.moons.forEach((moon) => {
                const phi = moon.phase0 + moon.omega * simTime;
                moon.x = lane.radius * Math.cos(phi);
                moon.y = lane.radius * tilt * Math.sin(phi);
                placeMoon(moon, moon.x, moon.y, Math.atan2(moon.y, moon.x), null);
                [lane.a, lane.b].forEach((planet, i) => {
                    const path = moon.el.tethers[i];
                    const dx = planet.x - moon.x;
                    const dy = planet.y - moon.y;
                    const dist = Math.hypot(dx, dy);
                    // Bow the tether outward, away from the sun.
                    const mxp = (planet.x + moon.x) / 2;
                    const myp = (planet.y + moon.y) / 2;
                    const out = Math.hypot(mxp, myp) || 1;
                    const bow = dist * 0.16;
                    const cx = mxp + (mxp / out) * bow;
                    const cy = myp + (myp / out) * bow;
                    path.setAttribute(
                        'd',
                        `M${moon.x.toFixed(1)},${moon.y.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${planet.x.toFixed(1)},${planet.y.toFixed(1)}`,
                    );
                    // Strong when the planet is near, a whisper when it is far.
                    const near = clamp(1 - (dist - 40) / (lane.radius * 1.4), 0, 1);
                    path.setAttribute('stroke-opacity', (0.14 + 0.4 * near * near).toFixed(3));
                });
            });
        });
    };

    // Moon label sits just outside the moon, on the side facing away from its
    // planet (or the sun), and fades where it would cover the planet's name.
    const placeMoon = (moon: Moon, rx: number, ry: number, awayAngle: number, planet: Planet | null) => {
        moon.el.group.setAttribute(
            'transform',
            planet ? `translate(${rx.toFixed(2)},${ry.toFixed(2)})` : `translate(${moon.x.toFixed(2)},${moon.y.toFixed(2)})`,
        );
        moon.el.shade.setAttribute('transform', `rotate(${deg(Math.atan2(moon.y, moon.x)).toFixed(1)})`);

        const s = labelScale;
        const c = Math.cos(awayAngle);
        const sn = Math.sin(awayAngle);
        const lx = c * (moonR + 5 + (moon.labelWidth / 2) * s);
        const ly = sn * (moonR + 4 + labelBase * 0.6 * s);

        // Where the label would cover the planet's own name, slide it down
        // below that name. The target is computed from the unpushed spot and
        // eased, so the label glides instead of jumping.
        let target = 0;
        if (planet) {
            const top = planetR * planet.scale + 4;
            const boxH = labelBase * 1.3 * planet.def.labelLines.length * s;
            const cx = rx + lx;
            const cy = ry + ly;
            const halfH = labelBase * 0.65 * s;
            const overlapX = Math.abs(cx) < planet.labelHalfWidth * s + (moon.labelWidth / 2) * s + 4;
            const overlapY = cy + halfH > top - 2 && cy - halfH < top + boxH + 2;
            if (overlapX && overlapY) target = top + boxH + 3 + halfH - cy;
        }
        moon.labelPush += (target - moon.labelPush) * (1 - Math.exp(-frameDt * 8));
        if (Math.abs(moon.labelPush - target) < 0.05) moon.labelPush = target;
        moon.el.label.setAttribute(
            'transform',
            `translate(${lx.toFixed(1)},${(ly + moon.labelPush).toFixed(1)}) scale(${s.toFixed(3)})`,
        );
    };

    let labelScale = 1;
    const updateLabelScale = () => {
        if (labelScaleK === transform.k) return;
        labelScaleK = transform.k;
        labelScale = 1 / Math.pow(transform.k, 0.7);
        planets.forEach((planet) => {
            planet.el.labelWrap.setAttribute(
                'transform',
                `translate(0,${(planetR + 4).toFixed(1)}) scale(${labelScale.toFixed(3)})`,
            );
        });
        sunLabelWrap.attr('transform', `translate(0,${(sunR + 8).toFixed(1)}) scale(${labelScale.toFixed(3)})`);
    };

    const stepCamera = (dt: number) => {
        if (!camTarget) return;
        if (focused) {
            camTarget.x = focused.x;
            camTarget.y = focused.y;
        }
        const cur = cameraNow();
        const a = 1 - Math.exp(-dt * 3.2);
        const next = {
            x: cur.x + (camTarget.x - cur.x) * a,
            y: cur.y + (camTarget.y - cur.y) * a,
            k: Math.exp(Math.log(cur.k) + (Math.log(camTarget.k) - Math.log(cur.k)) * a),
        };
        const done =
            !focused &&
            Math.abs(next.x - camTarget.x) < 0.3 &&
            Math.abs(next.y - camTarget.y) < 0.3 &&
            Math.abs(next.k - camTarget.k) < 0.002;
        applyCamera(done ? camTarget : next);
        if (done) camTarget = null;
    };

    const positionCard = () => {
        if (!hoveredMoon || compact) return;
        const sx = transform.x + transform.k * hoveredMoon.x;
        const sy = transform.y + transform.k * hoveredMoon.y;
        const gap = 22;
        let x = sx + gap;
        if (x + cardSize.w > W - 12) x = sx - gap - cardSize.w;
        const y = clamp(sy - cardSize.h / 2, 12, H - cardSize.h - 12);
        card.style.transform = `translate(${Math.round(Math.max(12, x))}px, ${Math.round(y)}px)`;
    };

    const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        frameDt = dt;
        const holding = !!hoveredMoon || !!hoveredPlanet;
        const target = reduced || holding ? 0 : 1;
        timeScale += (target - timeScale) * (1 - Math.exp(-dt * (reduced ? 60 : 5)));
        if (timeScale < 0.001 && target === 0) timeScale = 0;
        simTime += dt * timeScale;

        night += ((isDark ? 1 : 0) - night) * (1 - Math.exp(-dt * 3));

        stepCamera(dt);
        updateLabelScale();
        place();
        positionCard();
        starfield.draw(now / 1000, { panX: transform.x - W / 2, panY: transform.y - H / 2, k: transform.k }, night, !reduced);
        raf = requestAnimationFrame(frame);
    };

    // ── Start ──────────────────────────────────────────────────────────────

    layout();
    transform = d3.zoomIdentity.translate(W / 2, H / 2);
    svg.call(zoom.transform, transform);
    place();

    let lastSize = { w: W, h: H };
    const ro = new ResizeObserver(() => {
        const rect = stage.getBoundingClientRect();
        if (Math.abs(rect.width - lastSize.w) < 1 && Math.abs(rect.height - lastSize.h) < 1) return;
        const cam = cameraNow();
        layout();
        lastSize = { w: W, h: H };
        applyCamera(focused ? { ...cam, k: focusZoom(focused) } : cam);
    });
    ro.observe(stage);

    raf = requestAnimationFrame(frame);

    return {
        setDark(dark: boolean) {
            siteDark = dark;
            applyThemeText();
            if (opts.alwaysNight || dark === isDark) return;
            isDark = dark;
            themed.forEach((apply) => apply(!reduced));
        },
        focusPlanet(id: string | null) {
            setFocus(id ? planetById.get(id) ?? null : null);
        },
        clearSelection() {
            setHoverMoon(null);
        },
        destroy() {
            cancelAnimationFrame(raf);
            ro.disconnect();
            window.removeEventListener('keydown', onKey);
            reducedQuery.removeEventListener?.('change', onReducedChange);
            card.removeEventListener('click', onCardClick);
            svg.on('.zoom', null).on('click', null);
            svg.selectAll('*').interrupt().remove();
        },
    };
};
