/**
 * WebGL2 renderer for the cinematic /blogs solar system.
 *
 * It knows nothing about posts or orbits: cinemaScene.ts hands it a camera, a
 * list of spheres and a buffer of guide lines every frame, and it draws
 *
 *   sky plates -> stars -> orbit guides -> bodies (ray-traced spheres)
 *
 * into a half-float HDR target, then bloom and a final lens (anamorphic streak,
 * ghosts, aberration) + ACES tone-map + film-grain pass to the canvas. No libraries.
 */
import {
    BODY_FS,
    BODY_VS,
    DOWN_FS,
    FINAL_FS,
    FULLSCREEN_VS,
    LINE_FS,
    LINE_VS,
    GALAXY_FS,
    ORBITAL_FS,
    PLATE_FS,
    SKY_FS,
    STAR_FS,
    STAR_VS,
    UP_FS,
} from './cinemaShaders';

export type Vec3 = [number, number, number];

export interface RenderCamera {
    pos: Vec3;
    right: Vec3;
    up: Vec3;
    fwd: Vec3;
    tanY: number; // tan(vertical fov / 2)
}

export interface RenderBody {
    type: number; // 0 sun, 1 rock, 2 gas giant, 3 ringed, 4 ocean, 5 moon, 6 nucleus, 7 electron or star, 8 galactic black hole
    center: Vec3;
    radius: number;
    colorA: Vec3; // linear rgb
    colorB: Vec3;
    axis: Vec3;
    spin: number;
    seed: number;
    dim: number; // 1 = normal, lower = faded back
    hover: number; // 0..1
    depth: number; // distance along the view direction
    pixelRadius: number; // radius in device pixels
}

export interface RenderFrame {
    time: number; // seconds, for surface motion
    clock: number; // seconds, for film grain
    fade: number; // 0..1 fade from black
    camera: RenderCamera;
    bodies: RenderBody[];
    lines: Float32Array;
    lineVertices: number;
    skyOffset: [number, number];
    skyZoom: number;
    // Two black holes in the far sky: plate x, y, shadow radius, disc tilt;
    // then their unit directions of travel.
    holes: Float32Array; // 8 floats
    holeDirs: Float32Array; // 4 floats
    swallow: number; // 1 = the holes eat stars, 0 = they only bend light
    // 0 = galaxy, 1 = solar system, 2 = atom. Each has its own backdrop: the
    // galaxy's disc, the starry sky, or the atom's electron orbitals. In the
    // galaxy, `orbitals` holds each cluster's x, z, size and brightness.
    level: number;
    galaxySpin: number;
    orbitals: Float32Array; // per orbital: radius, lobe angle, lobe pairs, brightness
    orbitalColors: Float32Array; // per orbital: linear rgb
    orbitalCount: number;
    orbitalMax: number; // radius of the outermost orbital
    flash: number; // white-out during the dive between the two levels
    sunScreen: [number, number]; // CSS px
    sunScreenRadius: number; // CSS px
}

export interface CinemaRenderer {
    readonly pixelRatio: number;
    resize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
    render(frame: RenderFrame): void;
    destroy(): void;
}

export const LINE_STRIDE = 10; // floats per guide-line vertex

// How far past its radius each kind of body draws (glow, rings, corona).
const MARGINS: Record<number, number> = { 0: 6, 3: 2.6, 4: 1.5, 6: 3.4, 7: 5, 8: 7 };

interface Target {
    fbo: WebGLFramebuffer;
    tex: WebGLTexture;
    w: number;
    h: number;
}

interface Program {
    program: WebGLProgram;
    uniforms: Record<string, WebGLUniformLocation | null>;
}

const BLOOM_LEVELS_MAX = 7;

// Small deterministic PRNG (mulberry32): the same sky on every load.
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

// Approximate colour of a black body at `kelvin`, as linear rgb.
const starColor = (kelvin: number): Vec3 => {
    const t = kelvin / 100;
    let r: number;
    let g: number;
    let b: number;
    if (t <= 66) {
        r = 255;
        g = 99.47 * Math.log(t) - 161.12;
        b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    } else {
        r = 329.7 * Math.pow(t - 60, -0.1332);
        g = 288.12 * Math.pow(t - 60, -0.0755);
        b = 255;
    }
    const lin = (v: number) => Math.pow(Math.max(0, Math.min(255, v)) / 255, 2.2);
    return [lin(r), lin(g), lin(b)];
};

export const createCinemaRenderer = (
    canvas: HTMLCanvasElement,
    quality: { low: boolean; monogram: string; font: string },
): CinemaRenderer | null => {
    const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
    });
    if (!gl) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
        return null;
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    const shaders: WebGLShader[] = [];
    const programs: WebGLProgram[] = [];
    const textures: WebGLTexture[] = [];
    const buffers: WebGLBuffer[] = [];
    const fbos: WebGLFramebuffer[] = [];
    const vaos: WebGLVertexArrayObject[] = [];
    let failed = false;

    const compile = (type: number, src: string) => {
        const s = gl.createShader(type) as WebGLShader;
        shaders.push(s);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
    };
    const makeProgram = (vs: string, fs: string, attribs: string[]): Program => {
        const program = gl.createProgram() as WebGLProgram;
        programs.push(program);
        const v = compile(gl.VERTEX_SHADER, vs);
        const f = compile(gl.FRAGMENT_SHADER, fs);
        gl.attachShader(program, v);
        gl.attachShader(program, f);
        attribs.forEach((name, i) => gl.bindAttribLocation(program, i, name));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            if (!gl.isContextLost()) {
                // eslint-disable-next-line no-console
                console.warn(
                    '[space] shader failed:',
                    gl.getProgramInfoLog(program),
                    gl.getShaderInfoLog(v),
                    gl.getShaderInfoLog(f),
                );
            }
            failed = true;
        }
        const uniforms: Record<string, WebGLUniformLocation | null> = {};
        const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
        for (let i = 0; i < (n || 0); i++) {
            const info = gl.getActiveUniform(program, i);
            if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
        }
        return { program, uniforms };
    };

    const makeTexture = (w: number, h: number, float: boolean, data: TexImageSource | null = null) => {
        const tex = gl.createTexture() as WebGLTexture;
        textures.push(tex);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
        else if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
    };
    const makeTarget = (w: number, h: number): Target => {
        const tex = makeTexture(w, h, true);
        const fbo = gl.createFramebuffer() as WebGLFramebuffer;
        fbos.push(fbo);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
            failed = true;
        }
        return { fbo, tex, w, h };
    };
    const freeTarget = (t: Target) => {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteTexture(t.tex);
        const fi = fbos.indexOf(t.fbo);
        if (fi >= 0) fbos.splice(fi, 1);
        const ti = textures.indexOf(t.tex);
        if (ti >= 0) textures.splice(ti, 1);
    };
    const bindTex = (unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(loc, unit);
    };
    const toTarget = (t: Target | null, w: number, h: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
        gl.viewport(0, 0, w, h);
    };

    // ── Programs ───────────────────────────────────────────────────────────

    const pPlate = makeProgram(FULLSCREEN_VS, PLATE_FS, ['aPos']);
    const pSky = makeProgram(FULLSCREEN_VS, SKY_FS, ['aPos']);
    const pOrb = makeProgram(FULLSCREEN_VS, ORBITAL_FS, ['aPos']);
    const pGalaxy = makeProgram(FULLSCREEN_VS, GALAXY_FS, ['aPos']);
    const pStar = makeProgram(STAR_VS, STAR_FS, ['aStar', 'aLight']);
    const pLine = makeProgram(LINE_VS, LINE_FS, ['aP', 'aCol', 'aLine']);
    const pBody = makeProgram(BODY_VS, BODY_FS, ['aPos']);
    const pDown = makeProgram(FULLSCREEN_VS, DOWN_FS, ['aPos']);
    const pUp = makeProgram(FULLSCREEN_VS, UP_FS, ['aPos']);
    const pFinal = makeProgram(FULLSCREEN_VS, FINAL_FS, ['aPos']);
    if (failed) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return null;
    }

    // ── Geometry ───────────────────────────────────────────────────────────

    const makeBuffer = (data: Float32Array | null, usage: number) => {
        const b = gl.createBuffer() as WebGLBuffer;
        buffers.push(b);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        if (data) gl.bufferData(gl.ARRAY_BUFFER, data, usage);
        return b;
    };
    const makeVao = () => {
        const v = gl.createVertexArray() as WebGLVertexArrayObject;
        vaos.push(v);
        gl.bindVertexArray(v);
        return v;
    };

    // A quad for every full-screen pass and every body billboard.
    const quadVao = makeVao();
    makeBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const drawQuad = () => {
        gl.bindVertexArray(quadVao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // Stars: more of them, and brighter ones, along the galactic band.
    const starCount = quality.low ? 5000 : 11000;
    const starData = new Float32Array(starCount * 7);
    {
        const rand = seeded(20260811);
        const dirX = 1 / Math.hypot(1, 0.34);
        const dirY = 0.34 / Math.hypot(1, 0.34);
        let i = 0;
        while (i < starCount) {
            const x = rand() * 2.4 - 1.2;
            const y = rand() * 1.3 - 0.65;
            const across = (x - 0.05) * -dirY + (y - 0.06) * dirX;
            const band = Math.exp(-(across * across) / (2 * 0.13 * 0.13));
            if (rand() > 0.3 + 0.7 * band) continue;
            // Many faint stars, few bright ones: N(>F) ~ F^-1.25.
            const flux = Math.min(14, 0.085 * Math.pow(Math.max(rand(), 1e-4), -0.8));
            // Most stars are warm-white; hot blue ones are rare.
            const u = rand();
            const kelvin = u < 0.12 ? 3200 + rand() * 1200 : u < 0.8 ? 4600 + rand() * 2600 : 7400 + rand() * rand() * 14000;
            const c = starColor(kelvin);
            // Keep the colour subtle, as the eye sees it.
            const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
            const sat = 0.62;
            const o = i * 7;
            starData[o] = x;
            starData[o + 1] = y;
            starData[o + 2] = rand() < 0.22 ? 1.9 : 1;
            starData[o + 3] = (lum + (c[0] - lum) * sat) / lum;
            starData[o + 4] = (lum + (c[1] - lum) * sat) / lum;
            starData[o + 5] = (lum + (c[2] - lum) * sat) / lum;
            starData[o + 6] = flux;
            i++;
        }
    }
    const starVao = makeVao();
    makeBuffer(starData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);

    const lineVao = makeVao();
    const lineBuffer = makeBuffer(null, gl.DYNAMIC_DRAW);
    let lineCapacity = 0;
    const lineBytes = LINE_STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, lineBytes, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, lineBytes, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, lineBytes, 24);
    gl.bindVertexArray(null);

    // ── Textures painted once ──────────────────────────────────────────────

    const plateW = quality.low ? 1024 : 2048;
    const plateH = plateW / 2;
    const plateA = makeTarget(plateW, plateH);
    const plateB = makeTarget(plateW / 2, plateH / 2);
    gl.disable(gl.BLEND);
    gl.useProgram(pPlate.program);
    [plateA, plateB].forEach((plate, layer) => {
        toTarget(plate, plate.w, plate.h);
        gl.uniform1f(pPlate.uniforms.uLayer, layer);
        drawQuad();
    });

    // The "KJ" monogram, drawn with the site's font.
    const monoCanvas = document.createElement('canvas');
    monoCanvas.width = 256;
    monoCanvas.height = 256;
    const ctx = monoCanvas.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 118px ${quality.font}`;
        ctx.fillText(quality.monogram, 128, 136);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const monoTex = makeTexture(256, 256, false, monoCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

    // ── Size-dependent targets ─────────────────────────────────────────────

    let cssW = 1;
    let cssH = 1;
    let ratio = 1;
    let pw = 1;
    let ph = 1;
    let scene: Target | null = null;
    let orb: Target | null = null;
    let down: Target[] = [];
    let up: Target[] = [];

    const freeTargets = () => {
        if (scene) freeTarget(scene);
        if (orb) freeTarget(orb);
        orb = null;
        down.forEach(freeTarget);
        up.forEach(freeTarget);
        scene = null;
        down = [];
        up = [];
    };

    const resize = (w: number, h: number, pixelRatio: number) => {
        cssW = Math.max(1, w);
        cssH = Math.max(1, h);
        ratio = pixelRatio;
        const nw = Math.max(2, Math.round(cssW * ratio));
        const nh = Math.max(2, Math.round(cssH * ratio));
        if (nw === pw && nh === ph && scene) return;
        pw = nw;
        ph = nh;
        canvas.width = pw;
        canvas.height = ph;
        freeTargets();
        scene = makeTarget(pw, ph);
        orb = makeTarget(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
        let lw = pw;
        let lh = ph;
        const levels = quality.low ? BLOOM_LEVELS_MAX - 1 : BLOOM_LEVELS_MAX;
        for (let i = 0; i < levels; i++) {
            lw = Math.max(2, Math.floor(lw / 2));
            lh = Math.max(2, Math.floor(lh / 2));
            down.push(makeTarget(lw, lh));
            if (lw <= 4 || lh <= 4) break;
        }
        for (let i = 0; i < down.length - 1; i++) up.push(makeTarget(down[i].w, down[i].h));
    };

    // ── Frame ──────────────────────────────────────────────────────────────

    const v3 = (loc: WebGLUniformLocation | null, v: Vec3) => gl.uniform3f(loc, v[0], v[1], v[2]);

    const setSky = (p: Program, frame: RenderFrame, aspect: number) => {
        const u = p.uniforms;
        // Wide windows see more of the plate; very wide ones are held inside it.
        const scale = Math.min(0.36, 0.78 / Math.max(aspect, 0.01));
        gl.uniform2f(u.uSkyOff, frame.skyOffset[0], frame.skyOffset[1]);
        gl.uniform1f(u.uSkyScale, scale);
        gl.uniform1f(u.uSkyZoom, frame.skyZoom);
        gl.uniform1f(u.uAspect, aspect);
        gl.uniform4fv(u['uHole[0]'], frame.holes);
        gl.uniform2fv(u['uHoleDir[0]'], frame.holeDirs);
        gl.uniform1f(u.uSwallow, frame.swallow);
    };

    const render = (frame: RenderFrame) => {
        if (!scene || !orb || gl.isContextLost()) return;
        const aspect = pw / ph;
        const cam = frame.camera;

        // 1. Sky: deep space, or at the quantum level the atom's orbitals
        gl.disable(gl.BLEND);
        const atom = frame.level === 2;
        const galaxy = frame.level === 0;
        if (atom) {
            toTarget(orb, orb.w, orb.h);
            gl.useProgram(pOrb.program);
            const uo = pOrb.uniforms;
            bindTex(0, plateB.tex, uo.uPlateB);
            gl.uniform1f(uo.uAspect, aspect);
            gl.uniform1f(uo.uTime, frame.time);
            gl.uniform1f(uo.uTanY, cam.tanY);
            gl.uniform1f(uo.uOrbMax, frame.orbitalMax);
            v3(uo.uCam, cam.pos);
            v3(uo.uRight, cam.right);
            v3(uo.uUp, cam.up);
            v3(uo.uFwd, cam.fwd);
            gl.uniform1i(uo.uOrbN, frame.orbitalCount);
            gl.uniform4fv(uo['uOrb[0]'], frame.orbitals);
            gl.uniform3fv(uo['uOrbCol[0]'], frame.orbitalColors);
            drawQuad();
        }
        toTarget(scene, pw, ph);
        if (galaxy) {
            gl.useProgram(pGalaxy.program);
            const ug = pGalaxy.uniforms;
            bindTex(0, plateA.tex, ug.uPlateA);
            bindTex(1, plateB.tex, ug.uPlateB);
            gl.uniform1f(ug.uAspect, aspect);
            gl.uniform1f(ug.uTanY, cam.tanY);
            gl.uniform1f(ug.uGalR, frame.orbitalMax * 1.42);
            gl.uniform1f(ug.uSpin, frame.galaxySpin);
            v3(ug.uCam, cam.pos);
            v3(ug.uRight, cam.right);
            v3(ug.uUp, cam.up);
            v3(ug.uFwd, cam.fwd);
            gl.uniform3f(
                ug.uBh,
                ((frame.sunScreen[0] / cssW) * 2 - 1) * aspect,
                1 - (frame.sunScreen[1] / cssH) * 2,
                (frame.sunScreenRadius / cssH) * 2 * 0.5,
            );
            gl.uniform1i(ug.uOrbN, frame.orbitalCount);
            gl.uniform4fv(ug['uOrb[0]'], frame.orbitals);
            gl.uniform3fv(ug['uOrbCol[0]'], frame.orbitalColors);
            drawQuad();
        }
        gl.useProgram(pSky.program);
        setSky(pSky, frame, aspect);
        bindTex(0, plateA.tex, pSky.uniforms.uPlateA);
        bindTex(1, plateB.tex, pSky.uniforms.uPlateB);
        bindTex(2, orb.tex, pSky.uniforms.uOrbTex);
        gl.uniform1f(pSky.uniforms.uQuantum, atom ? 1 : 0);
        gl.uniform2f(
            pSky.uniforms.uSun,
            ((frame.sunScreen[0] / cssW) * 2 - 1) * aspect,
            1 - (frame.sunScreen[1] / cssH) * 2,
        );
        gl.uniform1f(pSky.uniforms.uSunSize, (frame.sunScreenRadius / cssH) * 2);
        if (!galaxy) drawQuad();

        // 2. Stars
        gl.enable(gl.BLEND);
        if (!atom) {
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.useProgram(pStar.program);
            setSky(pStar, frame, aspect);
            bindTex(0, plateA.tex, pStar.uniforms.uPlateA);
            gl.uniform1f(pStar.uniforms.uDpr, ratio);
            // Around the galaxy the field stars are few and faint.
            gl.uniform1f(pStar.uniforms.uStarGain, galaxy ? 0.4 : 1);
            gl.bindVertexArray(starVao);
            gl.drawArrays(gl.POINTS, 0, starCount);
        }

        // 3. Orbit guides
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (frame.lineVertices > 0) {
            gl.useProgram(pLine.program);
            gl.uniform2f(pLine.uniforms.uRes, cssW, cssH);
            gl.bindVertexArray(lineVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
            const used = frame.lines.subarray(0, frame.lineVertices * LINE_STRIDE);
            if (used.length > lineCapacity) {
                lineCapacity = frame.lines.length;
                gl.bufferData(gl.ARRAY_BUFFER, frame.lines, gl.DYNAMIC_DRAW);
            } else {
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, used);
            }
            gl.drawArrays(gl.TRIANGLES, 0, frame.lineVertices);
        }

        // 4. Bodies, far to near
        gl.useProgram(pBody.program);
        const ub = pBody.uniforms;
        v3(ub.uCam, cam.pos);
        v3(ub.uRight, cam.right);
        v3(ub.uUp, cam.up);
        v3(ub.uFwd, cam.fwd);
        gl.uniform1f(ub.uTanY, cam.tanY);
        gl.uniform1f(ub.uAspect, aspect);
        gl.uniform1f(ub.uTime, frame.time);
        // Sunlight, the faint fill in the shadows, and what dimmed bodies fade to.
        gl.uniform3f(ub.uSunCol, 1.5, 1.4, 1.24);
        gl.uniform3f(ub.uAmbient, 0.02, 0.023, 0.034);
        gl.uniform3f(ub.uFade, 0.004, 0.005, 0.009);
        bindTex(0, monoTex, ub.uMono);
        frame.bodies.sort((a, b) => b.depth - a.depth);
        for (let i = 0; i < frame.bodies.length; i++) {
            const body = frame.bodies[i];
            gl.uniform1i(ub.uType, body.type);
            v3(ub.uCenter, body.center);
            gl.uniform1f(ub.uRadius, body.radius);
            const margin = MARGINS[body.type] ?? 1.45;
            gl.uniform1f(ub.uMargin, margin);
            gl.uniform1f(ub.uPx, body.radius / Math.max(body.pixelRadius, 0.5));
            gl.uniform1f(ub.uOct, Math.max(1.5, Math.min(6, Math.log2(Math.max(body.pixelRadius, 2)) - 0.6)));
            v3(ub.uColA, body.colorA);
            v3(ub.uColB, body.colorB);
            v3(ub.uAxis, body.axis);
            gl.uniform3f(ub.uRingN, body.axis[0], body.axis[1], body.axis[2]);
            gl.uniform1f(ub.uSpin, body.spin);
            gl.uniform1f(ub.uSeed, body.seed);
            gl.uniform1f(ub.uDim, body.dim);
            gl.uniform1f(ub.uHover, body.hover);
            drawQuad();
        }
        gl.disable(gl.BLEND);

        // 5. Bloom: blur down the chain, then add back up it
        gl.useProgram(pDown.program);
        let src: Target = scene;
        for (let i = 0; i < down.length; i++) {
            const dst = down[i];
            toTarget(dst, dst.w, dst.h);
            bindTex(0, src.tex, pDown.uniforms.uTex);
            gl.uniform2f(pDown.uniforms.uTexel, 1 / src.w, 1 / src.h);
            gl.uniform1f(pDown.uniforms.uClamp, i === 0 ? 24 : 0);
            drawQuad();
            src = dst;
        }
        gl.useProgram(pUp.program);
        let low: Target = down[down.length - 1];
        for (let i = up.length - 1; i >= 0; i--) {
            const dst = up[i];
            toTarget(dst, dst.w, dst.h);
            bindTex(0, low.tex, pUp.uniforms.uTex);
            bindTex(1, down[i].tex, pUp.uniforms.uBase);
            gl.uniform2f(pUp.uniforms.uTexel, 1 / low.w, 1 / low.h);
            gl.uniform1f(pUp.uniforms.uSpread, 1);
            drawQuad();
            low = dst;
        }
        const bloom = low;

        // 6. Lens (streak, ghosts, aberration), tone map, grain
        toTarget(null, pw, ph);
        gl.useProgram(pFinal.program);
        const uf = pFinal.uniforms;
        bindTex(0, scene.tex, uf.uScene);
        bindTex(1, bloom.tex, uf.uBloom);
        gl.uniform2f(uf.uRes, pw, ph);
        gl.uniform2f(uf.uSunUv, frame.sunScreen[0] / cssW, 1 - frame.sunScreen[1] / cssH);
        gl.uniform1f(uf.uAspect, aspect);
        gl.uniform1f(uf.uTime, frame.clock);
        gl.uniform1f(uf.uExposure, 1);
        gl.uniform1f(uf.uFade, frame.fade);
        gl.uniform1f(uf.uBloomK, (galaxy ? 0.2 : 0.3) / down.length);
        gl.uniform1f(uf.uStreakK, frame.level === 1 ? 1 : 0.3);
        gl.uniform1f(uf.uFlash, frame.flash);
        gl.uniform1f(uf.uGrain, 0.038);
        gl.uniform1f(uf.uFlare, 1);
        gl.uniform1f(uf.uSunR, frame.sunScreenRadius / cssH);
        drawQuad();
        gl.bindVertexArray(null);
    };

    const destroy = () => {
        freeTargets();
        textures.forEach((t) => gl.deleteTexture(t));
        fbos.forEach((f) => gl.deleteFramebuffer(f));
        buffers.forEach((b) => gl.deleteBuffer(b));
        vaos.forEach((v) => gl.deleteVertexArray(v));
        programs.forEach((p) => gl.deleteProgram(p));
        shaders.forEach((s) => gl.deleteShader(s));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    };

    return {
        get pixelRatio() {
            return ratio;
        },
        resize,
        render,
        destroy,
    };
};
