/**
 * Deep-space backdrop for the /blogs solar system, drawn on a <canvas> that
 * sits behind the SVG.
 *
 * Three star layers move with the camera at different depths (parallax), a
 * few stars twinkle, and soft nebula washes in the planet colors are painted
 * once into an offscreen canvas. `night` (0..1) fades everything between deep
 * space (1) and the light-mode dusk sky (0), where only a few stars near the
 * top of the sky still show.
 *
 * Star positions come from a seeded random generator, so the sky is the same
 * on every load.
 */

export interface Camera {
    // Pan offset from the overview position, in screen pixels.
    panX: number;
    panY: number;
    // Zoom factor (1 = overview).
    k: number;
}

interface Star {
    nx: number; // 0..1 across the star field
    ny: number;
    size: number;
    alpha: number;
    color: string;
    twinkle: number; // 0 = steady
    phase: number;
}

interface Layer {
    depth: number; // how strongly it follows the camera
    stars: Star[];
    glow: boolean;
}

export interface Starfield {
    resize(width: number, height: number): void;
    draw(timeSeconds: number, camera: Camera, night: number, animate: boolean): void;
}

// Small deterministic PRNG (mulberry32) so the sky never changes between loads.
const seeded = (seed: number) => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const STAR_TINTS = ['#ffffff', '#ffffff', '#ffffff', '#dbe7ff', '#fff1dc', '#e6dcff'];

// Extra margin around the viewport so panning never runs out of stars.
const MARGIN = 0.25;

export const createStarfield = (
    canvas: HTMLCanvasElement,
    nebulaColors: string[],
): Starfield => {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let layers: Layer[] = [];
    let nebula: HTMLCanvasElement | null = null;
    let glowSprite: HTMLCanvasElement | null = null;

    const makeGlowSprite = () => {
        const s = document.createElement('canvas');
        s.width = s.height = 32;
        const c = s.getContext('2d');
        if (!c) return null;
        const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.2, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 32, 32);
        return s;
    };

    const makeLayers = () => {
        const rand = seeded(20260214);
        const area = width * height;
        const make = (
            count: number,
            depth: number,
            size: [number, number],
            alpha: [number, number],
            twinkleShare: number,
            glow: boolean,
        ): Layer => {
            const stars: Star[] = [];
            for (let i = 0; i < count; i++) {
                stars.push({
                    nx: rand(),
                    ny: rand(),
                    size: size[0] + rand() * (size[1] - size[0]),
                    alpha: alpha[0] + rand() * (alpha[1] - alpha[0]),
                    color: STAR_TINTS[Math.floor(rand() * STAR_TINTS.length)],
                    twinkle: rand() < twinkleShare ? 0.35 + rand() * 0.5 : 0,
                    phase: rand() * Math.PI * 2,
                });
            }
            return { depth, stars, glow };
        };
        layers = [
            make(Math.round(area / 1900), 0.03, [0.35, 0.9], [0.18, 0.55], 0.08, false),
            make(Math.round(area / 9000), 0.08, [0.8, 1.35], [0.45, 0.8], 0.4, false),
            make(Math.max(10, Math.round(area / 42000)), 0.16, [1.2, 1.9], [0.7, 1], 0.6, true),
        ];
    };

    // Nebula washes: painted once per resize at low resolution (they are soft
    // anyway), then drawn every frame with a little parallax.
    const makeNebula = () => {
        const scale = 0.5;
        const w = Math.ceil(width * (1 + MARGIN) * scale);
        const h = Math.ceil(height * (1 + MARGIN) * scale);
        const n = document.createElement('canvas');
        n.width = w;
        n.height = h;
        const c = n.getContext('2d');
        if (!c) return null;
        const blobs: [number, number, number, string, number][] = [
            // x, y (fractions), radius (fraction of the larger side), color, alpha
            [0.18, 0.22, 0.42, nebulaColors[0], 0.11],
            [0.84, 0.78, 0.46, nebulaColors[3] ?? nebulaColors[0], 0.1],
            [0.12, 0.86, 0.34, nebulaColors[1] ?? nebulaColors[0], 0.07],
            [0.88, 0.16, 0.3, nebulaColors[2] ?? nebulaColors[0], 0.06],
            [0.55, 0.45, 0.55, '#6d5bd0', 0.07],
        ];
        const big = Math.max(w, h);
        for (const [x, y, r, color, a] of blobs) {
            const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * big);
            g.addColorStop(0, hexToRgba(color, a));
            g.addColorStop(0.55, hexToRgba(color, a * 0.35));
            g.addColorStop(1, hexToRgba(color, 0));
            c.fillStyle = g;
            c.fillRect(0, 0, w, h);
        }
        return n;
    };

    // One rare, faint shooting star. Deterministic schedule from time.
    const SHOOT_EVERY = 34; // seconds
    const SHOOT_LENGTH = 1.1;

    const drawShootingStar = (t: number, night: number) => {
        if (!ctx) return;
        const cycle = Math.floor(t / SHOOT_EVERY);
        const local = t - cycle * SHOOT_EVERY;
        if (cycle === 0 || local > SHOOT_LENGTH) return;
        const r = seeded(cycle * 7919);
        const x0 = width * (0.15 + r() * 0.7);
        const y0 = height * (0.05 + r() * 0.35);
        // Heads down and to one side, 20-45 degrees below the horizon.
        const tilt = ((20 + r() * 25) * Math.PI) / 180;
        const ux = Math.cos(tilt) * (r() < 0.5 ? 1 : -1);
        const uy = Math.sin(tilt);
        const len = Math.min(width, height) * 0.28;
        const p = local / SHOOT_LENGTH;
        const head = p * len;
        const tail = Math.max(0, head - len * 0.35);
        const fade = Math.sin(Math.PI * p) * 0.55 * night;
        const g = ctx.createLinearGradient(
            x0 + ux * tail,
            y0 + uy * tail,
            x0 + ux * head,
            y0 + uy * head,
        );
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, `rgba(255,255,255,${fade})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0 + ux * tail, y0 + uy * tail);
        ctx.lineTo(x0 + ux * head, y0 + uy * head);
        ctx.stroke();
    };

    return {
        resize(w: number, h: number) {
            width = Math.max(1, w);
            height = Math.max(1, h);
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            if (!glowSprite) glowSprite = makeGlowSprite();
            makeLayers();
            nebula = makeNebula();
        },

        draw(t: number, cam: Camera, night: number, animate: boolean) {
            if (!ctx) return;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            const cx = width / 2;
            const cy = height / 2;
            const fieldW = width * (1 + MARGIN * 2);
            const fieldH = height * (1 + MARGIN * 2);
            const mx = width * MARGIN;
            const my = height * MARGIN;

            // Nebula: strongest at night, a soft color haze at dusk.
            if (nebula) {
                const nk = 1 + (cam.k - 1) * 0.04;
                const nw = width * (1 + MARGIN) * nk;
                const nh = height * (1 + MARGIN) * nk;
                ctx.globalAlpha = 0.35 + 0.65 * night;
                ctx.drawImage(
                    nebula,
                    cx - nw / 2 + cam.panX * 0.015,
                    cy - nh / 2 + cam.panY * 0.015,
                    nw,
                    nh,
                );
            }

            for (const layer of layers) {
                const zoom = 1 + (cam.k - 1) * layer.depth * 0.6;
                const offX = cam.panX * layer.depth;
                const offY = cam.panY * layer.depth;
                for (const s of layer.stars) {
                    let x = (((s.nx * fieldW + offX) % fieldW) + fieldW) % fieldW - mx;
                    let y = (((s.ny * fieldH + offY) % fieldH) + fieldH) % fieldH - my;
                    x = cx + (x - cx) * zoom;
                    y = cy + (y - cy) * zoom;
                    if (x < -4 || y < -4 || x > width + 4 || y > height + 4) continue;

                    let a = s.alpha;
                    if (animate && s.twinkle) {
                        a *= 1 - s.twinkle * 0.5 * (1 + Math.sin(t * (0.6 + s.twinkle) + s.phase));
                    }
                    // At dusk only the brighter stars high in the sky remain.
                    const dusk = Math.pow(Math.max(0, 1 - y / (height * 0.75)), 1.6) * 0.75;
                    a *= night + (1 - night) * dusk * (layer.glow ? 1 : 0.35);
                    if (a < 0.02) continue;

                    ctx.globalAlpha = a;
                    if (layer.glow && glowSprite) {
                        const g = s.size * 6;
                        ctx.drawImage(glowSprite, x - g / 2, y - g / 2, g, g);
                    }
                    ctx.fillStyle = s.color;
                    const d = s.size * Math.min(zoom, 1.6);
                    ctx.fillRect(x - d / 2, y - d / 2, d, d);
                }
            }
            ctx.globalAlpha = 1;

            if (animate && night > 0.5) drawShootingStar(t, night);
        },
    };
};

const hexToRgba = (hex: string, alpha: number) => {
    const h = hex.replace('#', '');
    const full =
        h.length === 3
            ? h
                  .split('')
                  .map((c) => c + c)
                  .join('')
            : h;
    const n = parseInt(full, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};
