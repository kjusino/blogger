/**
 * GLSL (WebGL2 / GLSL ES 3.00) for the cinematic /blogs solar system.
 * See cinemaRenderer.ts for how the passes fit together.
 */

const HEAD = `#version 300 es
precision highp float;
`;

// Hash-without-sine noise (Dave Hoskins) and gradient noise (Inigo Quilez).
const NOISE = `
vec3 hash33(vec3 p3){
    p3 = fract(p3 * vec3(.1031, .1030, .0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
}
float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float gnoise(vec3 p){
    vec3 i = floor(p), f = fract(p);
    vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.);
    float a = dot(hash33(i) * 2. - 1., f);
    float b = dot(hash33(i + vec3(1, 0, 0)) * 2. - 1., f - vec3(1, 0, 0));
    float c = dot(hash33(i + vec3(0, 1, 0)) * 2. - 1., f - vec3(0, 1, 0));
    float d = dot(hash33(i + vec3(1, 1, 0)) * 2. - 1., f - vec3(1, 1, 0));
    float e = dot(hash33(i + vec3(0, 0, 1)) * 2. - 1., f - vec3(0, 0, 1));
    float g = dot(hash33(i + vec3(1, 0, 1)) * 2. - 1., f - vec3(1, 0, 1));
    float h = dot(hash33(i + vec3(0, 1, 1)) * 2. - 1., f - vec3(0, 1, 1));
    float k = dot(hash33(i + vec3(1, 1, 1)) * 2. - 1., f - vec3(1, 1, 1));
    return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
               mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z) * 1.6;
}
`;

export const FULLSCREEN_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0., 1.);
}`;

// ── Sky plates ───────────────────────────────────────────────────────────────
// Painted once into two float textures. Layer 0 is the far sky (galactic band,
// emission nebulae); layer 1 is nearer dust. rgb = light,
// a = how much the layer blocks what is behind it.
export const PLATE_FS = `${HEAD}
in vec2 vUv;
uniform float uLayer;
out vec4 o;
${NOISE}
float fbm(vec3 p){
    float a = .5, s = 0.;
    for (int i = 0; i < 6; i++) { s += a * gnoise(p); p = p * 2.03 + vec3(17.1, 3.7, 9.2); a *= .5; }
    return s;
}
float ridge(vec3 p){
    float a = .5, s = 0.;
    for (int i = 0; i < 5; i++) { float n = 1. - abs(gnoise(p)); s += a * n * n; p = p * 2.11 + vec3(5.3, 11.7, 2.9); a *= .5; }
    return s;
}
void main(){
    vec2 p = (vUv - .5) * vec2(2., 1.);
    if (uLayer < .5) {
        vec3 q = vec3(p * 1.7, 1.3);
        vec2 w = vec2(fbm(q + vec3(1.7, 9.2, 0.)), fbm(q + vec3(8.3, 2.8, 0.)));

        // Galactic band, running up to the right behind the system.
        vec2 dir = normalize(vec2(1., .34));
        vec2 nrm = vec2(-dir.y, dir.x);
        vec2 bp = p - vec2(.05, .06);
        float along = dot(bp, dir);
        float across = dot(bp, nrm) + .07 * w.x;
        float bulge = exp(-pow((along - .30) / .34, 2.));
        float width = .075 + .06 * bulge;
        float band = exp(-across * across / (2. * width * width));
        float wide = exp(-across * across / (2. * .22 * .22));
        float clumps = .55 + .9 * (fbm(vec3(p * 5.5 + w * .6, 3.)) * .5 + .5);
        vec3 bandCol = mix(vec3(.62, .72, 1.), vec3(1., .80, .56), bulge * .85 + .1);
        vec3 col = bandCol * band * clumps * (.055 + .13 * bulge);
        col += vec3(.50, .58, .85) * wide * .012;

        // Dust lanes cut through the band.
        float lanes = ridge(vec3(p * 2.6 + w * .7, 7.));
        float fine = ridge(vec3(p * 7. + w * 1.5, 2.));
        float dust = smoothstep(.50, .86, lanes * .75 + fine * .35) * wide;
        dust *= .55 + .45 * smoothstep(-.2, .5, fbm(vec3(p * 1.3, 5.)));

        // Emission and reflection nebulae: muted, mostly off the band.
        float n1 = fbm(vec3(p * 1.5 + w * .9, 11.));
        float f1 = ridge(vec3(p * 3.2 + w * 1.1, 13.));
        float m1 = smoothstep(.02, .55, n1);
        col += vec3(.07, .16, .30) * m1 * m1 * (.35 + f1) * .050;
        float n2 = fbm(vec3(p * 2.1 - w * 1.3, 23.));
        float f2 = ridge(vec3(p * 4.3 - w * 1.6, 29.));
        float m2 = smoothstep(.12, .6, n2) * smoothstep(.9, .1, abs(across - .16) * 2.4);
        col += vec3(.46, .12, .10) * m2 * m2 * (.3 + f2) * .060;
        float n3 = fbm(vec3(p * 2.7 + w.yx * 1.2, 41.));
        col += vec3(.36, .22, .10) * pow(smoothstep(.1, .65, n3), 2.) * wide * .035;

        col += vec3(.0030, .0036, .0062);

        o = vec4(col * (1. - dust * .80), dust * .92);
    } else {
        // Nearer, darker dust with faint lit wisps.
        vec3 q = vec3(p * 1.25, 51.);
        vec2 w = vec2(fbm(q + vec3(3.1, 1.2, 0.)), fbm(q + vec3(6.4, 7.7, 0.)));
        float d = fbm(vec3(p * 1.1 + w * 1.2, 57.));
        float r = ridge(vec3(p * 2.4 + w * 1.4, 61.));
        float dust = smoothstep(.10, .62, d) * (.35 + .65 * r);
        float wisp = pow(smoothstep(.15, .9, r * (.6 + d)), 2.);
        vec3 col = vec3(.085, .10, .15) * wisp * .055 + vec3(.14, .09, .07) * dust * .010;
        o = vec4(col, dust * .50);
    }
}`;

// Shared sky mapping: screen -> plate coordinates for a layer at a given depth.
const SKY_MAP = `
uniform vec2 uSkyOff;
uniform float uSkyScale;
uniform float uSkyZoom;
uniform float uAspect;
vec2 plateUv(vec2 p){ return p / vec2(2., 1.) + .5; }
float layerScale(float depth){ return uSkyScale / pow(uSkyZoom, .06 * depth); }

// Black holes drifting through the far sky. xy = position on the plate,
// z = radius of the shadow (plate units), w = tilt of the accretion disc.
#define HOLES 2
uniform vec4 uHole[HOLES];
uniform vec2 uHoleDir[HOLES]; // unit direction of travel
uniform float uSwallow;       // 1 = holes eat the stars in their path
const float EINSTEIN = 2.3;   // Einstein radius, in shadow radii
`;

// ── Background ───────────────────────────────────────────────────────────────
export const SKY_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uPlateA;
uniform sampler2D uPlateB;
uniform vec2 uSun;      // sun position, in aspect-corrected screen units
uniform float uSunSize; // sun radius in the same units
${SKY_MAP}
uniform float uQuantum;
uniform sampler2D uOrbTex; // the orbitals, drawn at half size by ORBITAL_FS
out vec4 o;
void main(){
    vec2 sc = vec2((vUv.x * 2. - 1.) * uAspect, vUv.y * 2. - 1.);
    if (uQuantum > .5) {
        // The quantum level: the atom's orbitals take the place of the sky.
        o = vec4(texture(uOrbTex, vUv).rgb, 1.);
        return;
    }
    // Each black hole bends the light of the far sky around itself (a point
    // lens: what is seen at angle t comes from t - E^2 / t), hides what is
    // behind its shadow, and carries a thin, Doppler-beamed accretion disc
    // whose far side is lensed into an arc over the shadow.
    float ls = layerScale(1.);
    vec2 bent = sc;
    float open = 1.;
    vec3 fire = vec3(0.);
    for (int i = 0; i < HOLES; i++) {
        float u = uHole[i].z / ls;
        vec2 d = sc - (uHole[i].xy - uSkyOff) / ls;
        float r2 = dot(d, d);
        float e = EINSTEIN * u;
        bent -= d * (e * e) / max(r2, u * u * .6);
        float ca = cos(uHole[i].w), sa = sin(uHole[i].w);
        vec2 g = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y) / u;
        float gr = length(g);
        if (gr < 9.) {
            float hole = smoothstep(1.02, 1.32, gr);
            float doppler = 1. + .6 * (-g.x / max(gr, .001));
            float halo = exp(-pow((gr - 1.58) / .20, 2.)) * (.7 + .3 * doppler);
            float photon = exp(-pow((gr - 1.27) / .055, 2.)) * .7;
            float discX = smoothstep(5.8, 2.4, abs(g.x));
            float disc = exp(-pow((g.y + .10) / .12, 2.)) * discX * (1. + .75 * (-g.x / 5.));
            float glowG = exp(-gr * .6) * .10;
            open *= hole;
            fire = fire * hole + vec3(1., .72, .44) * (halo * .55 + photon + disc + glowG) * .46;
        }
    }
    vec4 A = texture(uPlateA, plateUv(uSkyOff + bent * ls));
    A.rgb = A.rgb * open + fire;
    vec4 B = texture(uPlateB, plateUv(uSkyOff * 1.9 + sc * layerScale(1.9)));
    float ds = length(sc - uSun) / max(uSunSize, 1e-4);

    // Deep space, with sunlight catching the nearer dust.
    vec3 col = A.rgb * (1. - B.a) + B.rgb;
    float shaft = 1. / (1. + ds * ds * .020);
    col += vec3(1., .58, .26) * shaft * (.005 + .014 * B.a);
    o = vec4(col, 1.);
}`;

// ── Electron orbitals (the quantum level's "sky") ───────────────────────────
// Soft clouds, so they are drawn at half size and scaled up.
export const ORBITAL_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uPlateB;
uniform float uAspect;
#define ORBS 6
uniform float uQuantum, uTime, uTanY, uOrbMax;
uniform vec3 uCam, uRight, uUp, uFwd;
uniform int uOrbN;
uniform vec4 uOrb[ORBS];    // radius, angle of the first lobe, lobe pairs (0 = s), brightness
uniform vec3 uOrbCol[ORBS];
float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
// Probability clouds, marched through the slab around the orbital plane.
// Each orbital is a shell at its own radius: a sphere for s, and 2, 4 or 6
// lobes (p, d, f) flattened toward the plane.
vec3 orbitals(vec2 sc){
    vec3 rd = normalize(uFwd + (uRight * sc.x + uUp * sc.y) * uTanY);
    float v = length(sc);
    vec3 col = mix(vec3(.011, .014, .032), vec3(.002, .003, .009), clamp(v * .55, 0., 1.));
    float h = uOrbMax * .42;
    if (abs(rd.y) < 1e-4) return col;
    float ta = (h - uCam.y) / rd.y, tb = (-h - uCam.y) / rd.y;
    float t0 = max(min(ta, tb), 0.), t1 = max(ta, tb);
    if (t1 <= t0) return col;
    const int STEPS = 8;
    float dt = (t1 - t0) / float(STEPS);
    float jit = .3 + .4 * hash12(gl_FragCoord.xy + fract(uTime) * 61.);
    vec3 acc = vec3(0.);
    for (int s = 0; s < STEPS; s++) {
        vec3 p = uCam + rd * (t0 + (float(s) + jit) * dt);
        float rho = length(p.xz);
        float r3 = length(p);
        float phi = atan(p.z, p.x);
        // The clouds shimmer: slow drifting noise and faint standing ripples.
        float n = texture(uPlateB, p.xz * .0013 + vec2(uTime * .006, -uTime * .004)).a
                + texture(uPlateB, p.zx * .0031 - vec2(uTime * .009, uTime * .005)).a;
        float shimmer = (.45 + 1.5 * n) * (1. + .16 * sin(rho * .22 - uTime * 1.7));
        for (int i = 0; i < ORBS; i++) {
            if (i >= uOrbN) break;
            float R = uOrb[i].x;
            float w = R * .105 + 6.;
            float d;
            if (uOrb[i].z < .5) {
                float rr = (r3 - R) / w;
                d = exp(-rr * rr) / w * .16;
            } else {
                float rr = (rho - R) / w;
                float thick = R * .13 + 9.;
                float a = cos(uOrb[i].z * (phi - uOrb[i].y));
                d = exp(-rr * rr) * pow(a * a, 1.4) * exp(-pow(p.y / thick, 2.)) / thick;
            }
            acc += uOrbCol[i] * d * uOrb[i].w;
        }
        col += acc * dt * shimmer * .26;
        acc = vec3(0.);
    }
    return col;
}
out vec4 o;
void main(){
    vec2 sc = vec2((vUv.x * 2. - 1.) * uAspect, vUv.y * 2. - 1.);
    o = vec4(orbitals(sc), 1.);
}`;

// ── The galaxy (the galaxy level's backdrop) ─────────────────────────────────
// A barred spiral in the plane of the graph, seen from the same camera: warm
// bulge and bar, two blue arms with dust lanes and pink star-forming knots.
// The central black hole bends its light, and each theme is a cluster of
// young stars and glowing gas riding in the disc.
export const GALAXY_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uPlateA;
uniform sampler2D uPlateB;
uniform float uAspect, uTanY, uGalR, uSpin;
uniform vec3 uCam, uRight, uUp, uFwd;
uniform vec3 uBh; // black hole on screen: x, y, shadow radius
#define ORBS 6
uniform int uOrbN;
uniform vec4 uOrb[ORBS];    // cluster x, z, size, brightness
uniform vec3 uOrbCol[ORBS];
out vec4 o;
float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
    float a = .5, s = 0.;
    for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; }
    return s;
}
void main(){
    vec2 sc = vec2((vUv.x * 2. - 1.) * uAspect, vUv.y * 2. - 1.);
    vec3 col = vec3(.0025, .003, .006);
    // Light passing the hole is bent: what is seen here left from nearer in.
    vec2 d = sc - uBh.xy;
    float e = uBh.z * 2.3;
    vec2 bent = sc - d * (e * e) / max(dot(d, d), uBh.z * uBh.z * .6);
    vec3 rd = normalize(uFwd + (uRight * bent.x + uUp * bent.y) * uTanY);
    if (rd.y < -1e-4) {
        vec2 p = uCam.xz + rd.xz * (-uCam.y / rd.y);
        float cs = cos(uSpin), sn = sin(uSpin);
        vec2 q = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y) / uGalR; // turns with the galaxy
        float r = length(q);
        float phi = atan(q.y, q.x);
        float n1 = fbm(q * 5. + 3.1);
        float n2 = fbm(q * 13. + 9.4);
        float n3 = texture(uPlateA, q * .19 + .5).a;
        float n4 = smoothstep(.45, .75, fbm(q * 9. - 5.2));
        // Bulge and bar.
        float bulge = exp(-r * r / (.11 * .11)) * (.10 + .90 * smoothstep(.015, .15, r));
        float bar = exp(-(q.x * q.x / (.27 * .27) + q.y * q.y / (.07 * .07))) * (.2 + .8 * smoothstep(.015, .12, r));
        // Two logarithmic arms leaving the ends of the bar, ragged with
        // clumps and spurs.
        float wind = 2. * (phi - log(max(r, .04)) * 3.1) + 2.2 * (n1 - .5);
        float arm = pow(max(.5 + .5 * cos(wind), 0.), 3.4);
        float inArms = smoothstep(.16, .32, r);
        float disk = exp(-r * 3.0);
        float clump = .25 + 1.9 * smoothstep(.3, .75, n2) + .6 * n1;
        float stars = disk * (.10 + 1.7 * arm * inArms * clump);
        // Dust on the inside edge of each arm, and wisps across the bar.
        float lane = pow(max(.5 + .5 * cos(wind + 1.0), 0.), 6.) * inArms + .45 * smoothstep(.45, .9, n1) * bar;
        float dust = clamp(lane * (.4 + 1.1 * n4 + .5 * n1) + .35 * n4 * inArms * arm + .1 * n3, 0., 1.);
        // Star-forming knots along the arms.
        float knots = pow(smoothstep(.55, .85, n2), 2.) * arm * inArms * disk * 2.2;
        vec3 g = vec3(1., .78, .52) * (bulge * .62 + bar * .26)
               + vec3(.52, .68, 1.) * stars * .85
               + vec3(1., .30, .42) * knots;
        g *= 1. - .82 * dust;
        // The disc resolves into stars close up.
        vec2 cell = floor(p * 1.4);
        float h = hash12(cell);
        vec2 f = fract(p * 1.4) - .5 - (vec2(hash12(cell + 7.1), hash12(cell + 3.3)) - .5) * .7;
        float speck = step(.9, h) * exp(-dot(f, f) * 26.) * (stars * 5. + bulge * .8 + bar * .5);
        g += mix(vec3(.75, .85, 1.), vec3(1., .85, .65), hash12(cell + 1.7)) * speck * (1. - .6 * dust);
        g *= smoothstep(1.3, .85, r);
        // The themes: clusters of young stars in glowing gas.
        for (int i = 0; i < ORBS; i++) {
            if (i >= uOrbN) break;
            vec2 dc = (p - uOrb[i].xy) / uOrb[i].z;
            float dd = dot(dc, dc);
            float gas = exp(-dd * 1.1) * (.3 + 1.1 * n2);
            float core = exp(-dd * 5.);
            vec2 c2 = floor(p * .55 + float(i) * 17.);
            vec2 f2 = fract(p * .55 + float(i) * 17.) - .5 - (vec2(hash12(c2 + 2.2), hash12(c2 + 9.4)) - .5) * .7;
            float young = step(.62, hash12(c2)) * exp(-dot(f2, f2) * 30.) * exp(-dd * 1.6) * 2.2;
            g += (uOrbCol[i] * (gas * .30 + core * .12) + mix(uOrbCol[i], vec3(1.), .55) * young) * uOrb[i].w;
        }
        col += max(g, 0.);
    }
    o = vec4(col, 1.);
}`;

// ── Stars ────────────────────────────────────────────────────────────────────
export const STAR_VS = `#version 300 es
in vec3 aStar;  // plate x, plate y, depth
in vec4 aLight; // rgb colour, flux
uniform sampler2D uPlateA;
uniform float uDpr;
uniform float uStarGain;
${SKY_MAP}
out vec3 vCol;
out vec3 vShape; // xy = direction the star is drawn out along, z = how much
void main(){
    float depth = aStar.z;
    vec2 p = aStar.xy;
    vec2 sc = (p - uSkyOff * depth) / layerScale(depth);
    float ls = layerScale(1.);
    float block = textureLod(uPlateA, plateUv(uSkyOff + sc * ls), 0.).a;
    float flux = aLight.w * (1. - .9 * block);
    float rnd = fract(aLight.w * 91.7 + aStar.x * 13.3 + aStar.y * 7.1);
    float seen = 1.;
    float gain = 1.;
    vec2 pullDir = vec2(1., 0.);
    float stretch = 0.;
    for (int i = 0; i < HOLES; i++) {
        float u = uHole[i].z / ls;
        vec2 hc = (uHole[i].xy - uSkyOff) / ls;
        vec2 rel = sc - hc;
        float dist = max(length(rel), 1e-5);
        if (dist > u * 60.) continue;
        // Lensing: the star's image is pushed out past the Einstein ring and
        // brightens as it nears it.
        float e = EINSTEIN * u;
        float img = .5 * (dist + sqrt(dist * dist + 4. * e * e));
        vec2 lensed = hc + rel / dist * img;
        float mag = min(1. / max(1. - pow(e / img, 4.), .12), 5.);
        // Swallowing: stars in the corridor ahead of the hole spiral in, are
        // drawn out and flare as they cross the disc, then are gone. The lane
        // behind the hole stays empty for a while and slowly fills back in.
        vec2 dir = uHoleDir[i];
        float ahead = dot(rel, dir);
        float side = dot(rel, vec2(-dir.y, dir.x));
        float lane = u * (3.6 + 4. * rnd);
        // About half the stars in the lane are caught; the rest are only lensed.
        float caught = (1. - smoothstep(lane * .7, lane, abs(side))) * step(fract(rnd * 7.31), .5) * uSwallow;
        float q = clamp(1. - ahead / (u * (11. + 6. * rnd)), 0., 1.) * step(0., ahead);
        float fall = pow(q, 2.4);
        float ang = 2.6 * fall * sign(side + 1e-6);
        float cs = cos(ang), sn = sin(ang);
        vec2 pulled = hc + vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y) * (1. - fall);
        vec2 pos = mix(lensed, pulled, caught * smoothstep(0., .15, q));
        float wake = ahead > 0. ? 1. - smoothstep(.86, 1., q) : smoothstep(u * 10., u * (34. + 14. * rnd), -ahead);
        seen *= mix(1., wake, caught);
        gain *= mix(mag, 1. + 5. * smoothstep(.5, .9, q), caught);
        float s = caught * smoothstep(.3, .95, q) * 4.;
        if (s > stretch) {
            stretch = s;
            // Drawn out along the inward spiral, not straight at the hole.
            vec2 inward = normalize(hc - pos + 1e-5);
            pullDir = normalize(inward + .9 * sign(side + 1e-6) * vec2(-inward.y, inward.x));
        }
        // Nothing shows through the shadow itself.
        seen *= smoothstep(u * 1.0, u * 1.35, length(pos - hc));
        sc = pos;
    }
    gl_Position = vec4(sc.x / uAspect, sc.y, 0., 1.);
    // Faint stars stay small; bright ones spread a little and go HDR.
    float size = 1.25 + 1.5 * smoothstep(.3, 6., flux);
    gl_PointSize = max(2., size * uDpr * 1.6) * (1. + stretch);
    vShape = vec3(pullDir, stretch);
    vCol = aLight.rgb * min(flux * gain, 9.) * seen * uStarGain;
}`;

export const STAR_FS = `${HEAD}
in vec3 vCol;
in vec3 vShape;
out vec4 o;
void main(){
    vec2 d = vec2(gl_PointCoord.x * 2. - 1., 1. - gl_PointCoord.y * 2.);
    // A star being pulled in is a streak along its fall, not a dot.
    float k = 1. + vShape.z;
    float along = dot(d, vShape.xy);
    float across = dot(d, vec2(-vShape.y, vShape.x)) * k;
    float a = exp(-(along * along + across * across) * 5.);
    o = vec4(vCol * a, 0.);
}`;

// ── Orbit guides (screen-space ribbons) ──────────────────────────────────────
export const LINE_VS = `#version 300 es
in vec2 aP;     // device px
in vec4 aCol;   // rgb (linear), alpha
in vec4 aLine;  // across px, half width px, along px, dash period px (0 = solid)
uniform vec2 uRes;
out vec4 vCol;
out vec4 vLine;
void main(){
    vCol = aCol;
    vLine = aLine;
    vec2 n = aP / uRes * 2. - 1.;
    gl_Position = vec4(n.x, -n.y, 0., 1.);
}`;

export const LINE_FS = `${HEAD}
in vec4 vCol;
in vec4 vLine;
out vec4 o;
void main(){
    float a = clamp(vLine.y + .5 - abs(vLine.x), 0., 1.);
    if (vLine.w > 0.) {
        float f = fract(vLine.z / vLine.w);
        a *= smoothstep(0., .08, f) * smoothstep(.42, .34, f);
    }
    a *= vCol.a;
    // Additive: the guides are faint light, never ink.
    o = vec4(vCol.rgb * a, 0.);
}`;

// ── Bodies: the sun, planets and moons as ray-traced spheres ────────────────
export const BODY_VS = `#version 300 es
in vec2 aPos;
uniform vec3 uCam, uCenter, uRight, uUp, uFwd;
uniform float uRadius, uMargin, uTanY, uAspect;
out vec3 vRay;
void main(){
    vec3 rel = uCenter - uCam;
    float zc = dot(rel, uFwd);
    vec2 pv = vec2(dot(rel, uRight), dot(rel, uUp)) + aPos * uRadius * uMargin;
    vRay = uFwd * zc + uRight * pv.x + uUp * pv.y;
    gl_Position = vec4(pv.x / (zc * uTanY * uAspect), pv.y / (zc * uTanY), 0., 1.);
}`;

export const BODY_FS = `${HEAD}
in vec3 vRay;
uniform vec3 uCam, uCenter, uRight, uUp;
uniform vec3 uAxis, uColA, uColB, uFade, uAmbient, uSunCol, uRingN;
uniform float uRadius, uPx, uTime, uSpin, uSeed, uDim, uHover, uOct, uMargin;
uniform int uType; // 0 sun, 1 rock, 2 gas giant, 3 ringed giant, 4 ocean world, 5 moon, 6 nucleus, 7 electron/star, 8 galactic black hole
uniform sampler2D uMono;
out vec4 o;
${NOISE}
float fbm(vec3 p){
    float a = .5, s = 0.;
    for (int i = 0; i < 6; i++) {
        float w = clamp(uOct - float(i), 0., 1.);
        if (w <= 0.) break;
        s += a * w * gnoise(p);
        p = p * 2.03 + vec3(17.1, 3.7, 9.2);
        a *= .5;
    }
    return s;
}
// Distance to the nearest cell point; the points wander when 'move' > 0.
float cells(vec3 x, float move){
    vec3 p = floor(x), f = fract(x);
    float d = 1.;
    for (int k = -1; k <= 1; k++)
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
        vec3 b = vec3(float(i), float(j), float(k));
        vec3 h = hash33(p + b);
        vec3 c = mix(h, .5 + .42 * sin(move + 6.2831 * h), step(.0001, move));
        vec3 r = b - f + c;
        d = min(d, dot(r, r));
    }
    return sqrt(d);
}
// Nearest cell point: x = distance, y = a random number for that cell.
vec2 cellId(vec3 x){
    vec3 p = floor(x), f = fract(x);
    float d = 9.;
    float id = 0.;
    for (int k = -1; k <= 1; k++)
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
        vec3 b = vec3(float(i), float(j), float(k));
        vec3 h = hash33(p + b);
        vec3 r = b - f + h;
        float dd = dot(r, r);
        if (dd < d) { d = dd; id = h.x + h.y * .37; }
    }
    return vec2(sqrt(d), fract(id * 7.));
}
vec3 bodyFrame(vec3 n){
    vec3 ax = normalize(uAxis);
    vec3 x0 = normalize(cross(vec3(.31, .12, .94), ax));
    vec3 z0 = cross(ax, x0);
    vec3 s = vec3(dot(n, x0), dot(n, ax), dot(n, z0));
    float c = cos(uSpin), sn = sin(uSpin);
    return vec3(c * s.x + sn * s.z, s.y, -sn * s.x + c * s.z);
}
vec3 spinY(vec3 s, float a){
    float c = cos(a), sn = sin(a);
    return vec3(c * s.x + sn * s.z, s.y, -sn * s.x + c * s.z);
}
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }

// Ring brightness/opacity against radius (in planet radii).
float ringDensity(float r){
    // A faint inner ring, a dense bright one, a dark gap, a lighter outer ring.
    float c = smoothstep(1.26, 1.34, r) * (1. - smoothstep(1.50, 1.56, r)) * .26;
    float b = smoothstep(1.50, 1.58, r) * (1. - smoothstep(1.90, 1.93, r)) * (.72 + .22 * smoothstep(1.55, 1.9, r));
    float a = smoothstep(1.97, 2.00, r) * (1. - smoothstep(2.26, 2.31, r)) * .58;
    float gap2 = 1. - .7 * smoothstep(.014, .004, abs(r - 2.19));
    // Fine grooves.
    float fine = 1. + .13 * sin(r * 150.) + .09 * sin(r * 331. + 1.3) + .07 * sin(r * 67. + 4.) + .05 * sin(r * 590.);
    return clamp((c + b + a * gap2) * fine, 0., 1.);
}

struct Surf { vec3 albedo; float spec; float gloss; vec3 emit; vec3 atmo; float atmoK; float atmoH; float wrap; };

Surf surface(vec3 s){
    Surf f;
    f.spec = 0.; f.gloss = 40.; f.emit = vec3(0.); f.wrap = .04;
    vec3 hue = uColA;
    vec3 sd = s + uSeed;
    if (uType == 1) {
        // Desert rock: dark basalt plains, pale dust highlands, polar frost.
        float e = fbm(sd * 1.7);
        float e2 = fbm(sd * 5.3 + 3.);
        float t = smoothstep(-.45, .5, e + .4 * e2);
        vec3 dark = hue * vec3(.16, .12, .14) + vec3(.012, .006, .006);
        vec3 mid = hue * vec3(.58, .50, .50);
        vec3 lite = mix(hue, vec3(1., .82, .72), .5) * .85;
        f.albedo = mix(dark, mid, t);
        f.albedo = mix(f.albedo, lite, smoothstep(.55, 1., t + .35 * e2));
        float canyon = 1. - abs(gnoise(sd * 2.9 + 5.));
        f.albedo *= 1. - .16 * smoothstep(.80, .99, canyon) * clamp(uOct - 3., 0., 1.);
        float cr = cells(sd * 6., 0.);
        f.albedo *= .84 + .22 * smoothstep(.05, .45, cr);
        float cap = smoothstep(.80, .90, abs(s.y) + .09 * e2);
        f.albedo = mix(f.albedo, vec3(.92, .86, .86), cap * .9);
        f.atmo = mix(hue, vec3(1., .62, .46), .5);
        f.atmoK = .34; f.atmoH = .035;
    } else if (uType == 2 || uType == 3) {
        // Gas giant: turbulent bands that drift at different speeds.
        bool ringed = uType == 3;
        float lat = s.y;
        vec3 sf = spinY(s, uTime * .012 * sin(lat * 9. + uSeed));
        float turb = fbm(vec3(sf.x * 2.2, lat * 6., sf.z * 2.2) + uSeed);
        float y = lat + .045 * turb;
        float freq = ringed ? 11. : 16.;
        float bands = sin(y * freq + 1.4 * sin(y * 6.3 + uSeed));
        float fine = fbm(vec3(sf.x * 5., y * 34., sf.z * 5.) + 3.);
        float v = clamp(.5 + .5 * bands + .34 * fine, 0., 1.);
        vec3 base = ringed ? mix(hue, vec3(luma(hue)), .22) : hue;
        vec3 c1 = base * vec3(.26, .22, .20);
        vec3 c2 = base * .74;
        vec3 c3 = mix(base, vec3(1., .94, .82), ringed ? .44 : .66);
        f.albedo = v < .5 ? mix(c1, c2, v * 2.) : mix(c2, c3, v * 2. - 2. * .5);
        if (!ringed) {
            // A long-lived storm.
            vec3 c = normalize(vec3(.62, -.34, .70));
            vec3 dv = (sf - c) * vec3(1., 2.3, 1.);
            float ds = length(dv);
            float swirl = fbm(sf * 9. + vec3(ds * 8.));
            float spot = smoothstep(.24, .09, ds + .03 * swirl);
            f.albedo = mix(f.albedo, base * vec3(.95, .42, .26) * (.8 + .5 * swirl), spot * .85);
        }
        f.albedo *= 1. - .42 * smoothstep(.55, 1., abs(lat));
        f.atmo = mix(base, vec3(1.), .35);
        f.atmoK = .42; f.atmoH = .03; f.wrap = .10;
    } else if (uType == 4) {
        // Ocean world: seas, continents, ice, drifting cloud, city lights.
        float c = fbm(sd * 1.45) + .42 * fbm(sd * 4.1 + 7.);
        float land = smoothstep(.10, .16, c);
        float shallow = smoothstep(-.16, .10, c);
        vec3 deep = mix(vec3(.004, .020, .075), hue * .16, .35);
        vec3 sea = mix(deep, hue * vec3(.30, .44, .50), shallow * shallow);
        float veg = fbm(sd * 6.5 + 2.);
        vec3 ground = mix(vec3(.045, .10, .035), vec3(.34, .26, .15), smoothstep(-.1, .5, c * 1.4 + .45 * veg));
        vec3 surf = mix(sea, ground, land);
        float ice = smoothstep(.76, .87, abs(s.y) + .10 * veg);
        surf = mix(surf, vec3(.86, .92, .96), ice);
        vec3 cs = spinY(s, uTime * .010);
        float cl = fbm(cs * 2.6 + uSeed + .9 * fbm(cs * 2.1 + 4.)) + .3 * fbm(cs * 9.);
        float cloud = smoothstep(.02, .5, cl);
        f.albedo = mix(surf, vec3(.90, .92, .94), cloud * .92);
        f.spec = (1. - land) * (1. - cloud) * (1. - ice) * 1.6;
        f.gloss = 120.;
        float towns = smoothstep(.62, .9, gnoise(sd * 46.) * .5 + .5 + .3 * veg) * smoothstep(.1, .5, gnoise(sd * 7. + 9.) + .2) * land * (1. - ice) * (1. - cloud);
        f.emit = vec3(1., .62, .28) * towns * .35 * clamp(uOct - 4., 0., 1.);
        f.atmo = mix(hue, vec3(.30, .55, 1.), .45);
        f.atmoK = 1.0; f.atmoH = .06; f.wrap = .16;
    } else {
        // Moon: cratered rock in its theme's hue. A post in two themes is
        // two-toned, one hue per hemisphere.
        float e = fbm(sd * 2.4);
        float split = smoothstep(-.12, .12, s.x + .35 * e);
        vec3 h2 = mix(uColA, uColB, split);
        vec3 rock = mix(vec3(.46, .45, .44), h2, .62);
        float cr = cells(sd * 3.6, 0.);
        float cr2 = cells(sd * 9. + 4., 0.);
        f.albedo = rock * (.62 + .55 * e) * (.72 + .36 * smoothstep(.08, .42, cr)) * (.86 + .2 * smoothstep(.1, .4, cr2));
        f.atmo = h2;
        f.atmoK = .55; f.atmoH = .10;
        f.emit = f.albedo * .045;
    }
    return f;
}

void main(){
    vec3 rd = normalize(vRay);
    vec3 oc = uCam - uCenter;
    float b = dot(oc, rd);
    float cc = dot(oc, oc);
    float d = sqrt(max(cc - b * b, 0.));
    float R = uRadius;
    float cov = clamp((R - d) / uPx + .5, 0., 1.);
    float tS = -b - sqrt(max(R * R - d * d, 0.));
    vec3 pos = oc + rd * tS;
    vec3 n = normalize(pos);
    vec3 V = -rd;
    float rr = d / R;

    if (uType == 0) {
        // ── The sun ──
        float mu = clamp(dot(n, V), 0., 1.);
        vec3 s = bodyFrame(n);
        float gr = cells(s * 15., uTime * .55);
        float gr2 = cells(s * 34. + 3., uTime * .9);
        float big = fbm(s * 2.6 + vec3(0., uTime * .012, 0.));
        float act = fbm(s * 1.3 + 9.);
        float spots = smoothstep(.30, .42, act) * smoothstep(.2, .45, fbm(s * 5. + 2.) * .5 + .5);
        float I = .56 + .48 * (1. - gr * gr * 1.9) + .14 * (1. - gr2) + .40 * big;
        I *= 1. - .55 * spots;
        float ld = 1. - .80 * (1. - pow(mu, .62));
        vec3 col = mix(vec3(1., .13, .005), vec3(1., .60, .19), pow(mu, .75));
        // The monogram, burned into the photosphere like a cooler region.
        vec2 q = vec2(dot(n, uRight), dot(n, uUp)) / .64 * .5 + .5;
        float mono = texture(uMono, q).r * step(0., min(min(q.x, q.y), min(1. - q.x, 1. - q.y)));
        vec3 disc = col * I * ld * 2.1 * (1. + .7 * pow(mu, 3.));
        disc = mix(disc, vec3(1., .13, .01) * (.34 + .16 * big) * ld, mono * .9);

        // Corona: thin streamers that fall off fast.
        vec2 vq = vec2(dot(oc + rd * (-b), uRight), dot(oc + rd * (-b), uUp));
        float ang = atan(vq.y, vq.x);
        vec3 ap = vec3(cos(ang), sin(ang), 0.);
        float st = fbm(ap * 2.6 + vec3(0., 0., rr * .55 - uTime * .03) + 5.);
        float st2 = fbm(ap * 7. + vec3(0., 0., rr * .9 - uTime * .05));
        float fall = pow(max(rr, 1.), -3.6);
        float edge = smoothstep(uMargin, uMargin * .55, rr);
        vec3 corona = vec3(1., .50, .17) * fall * (.60 + .6 * st + .18 * st2) * 1.6 * edge;
        corona += vec3(1., .62, .26) * exp(-(rr - 1.) * 14.) * 2.2;

        vec3 outc = disc * cov + max(corona, 0.) * (1. - cov);
        o = vec4(outc * (1. + .12 * uHover), cov);
        return;
    }

    if (uType == 6) {
        // ── The nucleus: a tight ball of protons and neutrons. The ones
        // under the monogram burn brighter, so the cluster spells it. ──
        float mu = clamp(dot(n, V), 0., 1.);
        vec3 s = bodyFrame(n);
        vec2 c = cellId(s * 3.4);
        float dome = 1. - smoothstep(0., .62, c.x);
        vec3 proton = vec3(1., .40, .14), neutron = vec3(.22, .46, 1.);
        vec3 col = mix(neutron, proton, step(.5, c.y)) * (.22 + 1.5 * dome * dome);
        col *= .45 + .75 * pow(mu, .8);
        col *= 1. + .12 * sin(uTime * 2.3 + c.y * 40.);
        vec2 q = vec2(dot(n, uRight), dot(n, uUp)) / .64 * .5 + .5;
        float mono = texture(uMono, q).r * step(0., min(min(q.x, q.y), min(1. - q.x, 1. - q.y)));
        col = mix(col, vec3(1., .86, .56) * (1.1 + 3.2 * dome), mono * .92);
        col += vec3(.35, .6, 1.) * pow(1. - mu, 2.5) * 1.3;
        // The strong-force glow around it.
        float pulse = .85 + .15 * sin(uTime * 1.3);
        vec3 glow = vec3(.30, .55, 1.) * exp(-max(rr - 1., 0.) * 4.2) * 1.5 * pulse;
        glow += vec3(1., .7, .4) * exp(-max(rr - 1., 0.) * 13.) * 1.2;
        glow *= smoothstep(uMargin, uMargin * .6, rr);
        o = vec4((col * cov + glow * (1. - cov)) * (1. + .2 * uHover), cov);
        return;
    }
    if (uType == 8) {
        // ── The black hole at the centre of the galaxy: a shadow, a photon
        // ring, and a thin accretion disc, brighter on the side turning
        // toward us, whose far side is bent into an arc over the shadow. The
        // monogram glows faintly inside, like embers. ──
        vec2 g = vec2(dot(oc + rd * (-b), uRight), dot(oc + rd * (-b), uUp)) / R;
        float gr = length(g);
        float doppler = 1. + .6 * (-g.x / max(gr, .001));
        float halo = exp(-pow((gr - 1.55) / .22, 2.)) * (.7 + .3 * doppler);
        float photon = exp(-pow((gr - 1.16) / .05, 2.)) * .9;
        float discX = smoothstep(6.4, 2.2, abs(g.x));
        float flick = .88 + .12 * sin(uTime * 1.7 + g.x * 3.);
        float disc = exp(-pow((g.y + .10) / .11, 2.)) * discX * (1. + .8 * (-g.x / 5.)) * flick;
        float glowG = exp(-gr * .5) * .12;
        // Only the near side of the disc crosses in front of the shadow.
        float outside = smoothstep(.92, 1.12, gr);
        vec3 fire = vec3(1., .70, .40) * ((halo * .6 + photon + glowG) * outside + disc * 1.25) * 3.6;
        fire *= smoothstep(uMargin, uMargin * .7, gr);
        vec2 q = g / .62 * .5 + .5;
        float mono = texture(uMono, q).r * step(0., min(min(q.x, q.y), min(1. - q.x, 1. - q.y)));
        vec3 ember = vec3(1., .42, .12) * mono * (.22 + .07 * sin(uTime * .9)) * (1. + uHover);
        float shadow = clamp((1.04 - gr) * R / uPx + .5, 0., 1.);
        o = vec4(ember * shadow + fire * (1. + .25 * uHover), shadow);
        return;
    }
    if (uType == 7) {
        // ── An electron: a point of light. uSpin is how "present" it is
        // (it fades out and back in when it jumps). ──
        float core = exp(-rr * rr * 2.6);
        float halo = exp(-rr * 1.7) * .35;
        float tw = .82 + .18 * sin(uTime * (7. + uSeed) + uSeed * 9.);
        vec3 hue = mix(uColA, vec3(luma(uColA)), .1);
        vec3 col = mix(hue, vec3(1.), core * .75) * (core * 5.5 + halo) * mix(tw, 1.25, uHover);
        col *= smoothstep(uMargin, uMargin * .5, rr) * uSpin * mix(.25, 1., uDim);
        o = vec4(col, 0.);
        return;
    }

    // ── Planets and moons ──
    vec3 wp = uCenter + pos;
    vec3 L = normalize(-wp);
    vec3 s = bodyFrame(n);
    Surf f = surface(s);
    float ndl = dot(n, L);
    float diff = clamp((ndl + f.wrap) / (1. + f.wrap), 0., 1.);
    float shadow = 1.;
    bool ringed = uType == 3;
    vec3 rn = normalize(uRingN);
    if (ringed) {
        // Shadow of the rings on the cloud tops.
        float den = dot(L, rn);
        if (abs(den) > 1e-4) {
            float t = -dot(pos, rn) / den;
            if (t > 0.) shadow = 1. - .82 * ringDensity(length(pos + L * t) / R);
        }
    }
    vec3 sun = uSunCol * diff * shadow;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(n, H), 0.), f.gloss) * f.spec * step(0., ndl);
    float nv = max(dot(n, V), 0.);
    float fres = pow(1. - nv, 3.2);
    float day = smoothstep(-.28, .32, ndl);
    float dusk = exp(-pow(ndl / .16, 2.));
    vec3 atmo = mix(f.atmo, vec3(1., .46, .22), dusk * .55 * f.atmoK);
    // Looking toward the sun through the limb: the air lights up.
    float back = pow(max(dot(rd, normalize(-uCenter)), 0.), 6.);
    vec3 col = f.albedo * (sun + uAmbient);
    col += uSunCol * spec;
    col += atmo * fres * day * f.atmoK * (1.2 + 2.5 * back);
    col += f.emit * (uType == 5 ? 1. : 1. - smoothstep(-.22, .02, ndl));
    col *= mix(1., .55 + .45 * pow(nv, .35), .6);

    // Air glowing beyond the limb.
    vec3 nc = normalize(oc + rd * (-b));
    float dayC = smoothstep(-.34, .30, dot(nc, normalize(-uCenter - nc * R)));
    float haloFall = exp(-max(rr - 1., 0.) / f.atmoH);
    vec3 halo = f.atmo * haloFall * dayC * f.atmoK * (.55 + 2.2 * back);
    halo *= smoothstep(uMargin, uMargin * .8, rr);

    vec4 body = vec4(col * cov, cov);
    vec3 glow = halo * (1. - cov);

    if (ringed) {
        float den = dot(rd, rn);
        vec4 ring = vec4(0.);
        float tR = -1.;
        if (abs(den) > 1e-4) {
            tR = -dot(oc, rn) / den;
            vec3 rp = oc + rd * tR;
            float rho = length(rp) / R;
            float aa = fwidth(rho) * 1.5;
            float dens = ringDensity(rho);
            // Fade bands that are thinner than a pixel into their average.
            float avg = .26 * smoothstep(1.26, 1.34, rho) + .52 * smoothstep(1.5, 1.58, rho) - .2 * smoothstep(1.93, 2., rho);
            avg *= 1. - smoothstep(2.26, 2.31, rho);
            dens = mix(dens, avg, clamp(aa * 14., 0., 1.));
            // The planet's shadow across the rings.
            vec3 Lr = normalize(-(uCenter + rp));
            float bb = dot(rp, Lr);
            float dd = sqrt(max(dot(rp, rp) - bb * bb, 0.));
            float inShadow = step(0., bb) * 0. + (bb < 0. ? smoothstep(R * 1.04, R * .94, dd) : 0.);
            float lit = 1. - .94 * inShadow;
            float fwd = pow(max(dot(rd, Lr) * -1., 0.), 3.);
            vec3 base = mix(uColA, vec3(.93, .90, .80), .72);
            vec3 rc = base * uSunCol * lit * (.20 + .5 * fwd) * (.45 + .6 * dens) + base * uAmbient;
            float ra = dens * .86 * step(0., tR);
            ring = vec4(rc * ra, ra);
        }
        bool ringFront = tR > 0. && (tR < tS || cov <= 0.);
        vec4 front = ringFront ? ring : body;
        vec4 backL = ringFront ? body : ring * (1. - cov);
        body = front + backL * (1. - front.a);
        glow *= 1. - ring.a;
    }

    vec3 rgb = body.rgb + glow;
    rgb *= 1. + .30 * uHover;
    rgb = mix(uFade * body.a, rgb, uDim);
    o = vec4(rgb, body.a);
}`;

// ── Post-processing ──────────────────────────────────────────────────────────
// 13-tap downsample and 9-tap tent upsample (Jimenez, "Next Generation Post
// Processing in Call of Duty: Advanced Warfare").
export const DOWN_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uClamp;
out vec4 o;
vec3 T(vec2 off){
    vec3 c = texture(uTex, vUv + off * uTexel).rgb;
    return uClamp > 0. ? min(c, vec3(uClamp)) : c;
}
void main(){
    vec3 a = T(vec2(-2, 2)), b = T(vec2(0, 2)), c = T(vec2(2, 2));
    vec3 d = T(vec2(-2, 0)), e = T(vec2(0, 0)), f = T(vec2(2, 0));
    vec3 g = T(vec2(-2, -2)), h = T(vec2(0, -2)), i = T(vec2(2, -2));
    vec3 j = T(vec2(-1, 1)), k = T(vec2(1, 1)), l = T(vec2(-1, -1)), m = T(vec2(1, -1));
    vec3 s = e * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + m) * .125;
    o = vec4(s, 1.);
}`;

export const UP_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uTex;  // the smaller, blurrier level
uniform sampler2D uBase; // this level
uniform vec2 uTexel;
uniform float uSpread;
out vec4 o;
void main(){
    vec2 t = uTexel;
    vec3 s = texture(uTex, vUv).rgb * 4.;
    s += (texture(uTex, vUv + vec2(t.x, 0.)).rgb + texture(uTex, vUv - vec2(t.x, 0.)).rgb
        + texture(uTex, vUv + vec2(0., t.y)).rgb + texture(uTex, vUv - vec2(0., t.y)).rgb) * 2.;
    s += texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb
        + texture(uTex, vUv + vec2(t.x, -t.y)).rgb + texture(uTex, vUv + vec2(-t.x, t.y)).rgb;
    o = vec4(texture(uBase, vUv).rgb + s / 16. * uSpread, 1.);
}`;

// Final grade: lens (aberration, flare, vignette), ACES tone map, film grain.
export const FINAL_FS = `${HEAD}
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform vec2 uSunUv;
uniform float uAspect, uTime, uExposure, uFade, uBloomK, uStreakK, uGrain, uFlare, uSunR, uFlash;
out vec4 o;
float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
vec3 fit(vec3 v){
    vec3 a = v * (v + .0245786) - .000090537;
    vec3 b = v * (.983729 * v + .4329510) + .238081;
    return a / b;
}
vec3 aces(vec3 c){
    const mat3 inM = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
    const mat3 outM = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
    return clamp(outM * fit(inM * c), 0., 1.);
}
float ring(vec2 p, vec2 c, float r, float w){
    return exp(-pow((length(p - c) - r) / w, 2.));
}
void main(){
    vec2 c = vUv - .5;
    vec2 ca = vec2(c.x * uAspect, c.y);
    float r2 = dot(ca, ca);
    // Slight lateral chromatic aberration, growing toward the corners.
    vec2 shift = c * r2 * .0030;
    vec3 col = vec3(texture(uScene, vUv + shift).r, texture(uScene, vUv).g, texture(uScene, vUv - shift).b);
    vec3 bloom = vec3(texture(uBloom, vUv + shift * 2.).r, texture(uBloom, vUv).g, texture(uBloom, vUv - shift * 2.).b);
    col = mix(col, bloom, uBloomK);

    // Anamorphic streak: a thin horizontal flare through the sun.
    vec2 sd = (vUv - uSunUv) * vec2(uAspect, 1.);
    float line = exp(-pow(sd.y / (uSunR * .06 + 1.1 / uRes.y), 2.)) / (1. + pow(sd.x / (uSunR * 5.5), 2.));
    float soft = exp(-pow(sd.y / (uSunR * .55), 2.)) / (1. + pow(sd.x / (uSunR * 3.), 2.));
    col += vec3(.50, .72, 1.) * (line * .30 + soft * .07) * uStreakK;

    // Lens ghosts: only visible once the sun is off-centre.
    vec2 sp = (uSunUv - .5) * vec2(uAspect, 1.);
    float off = length(sp);
    float vis = smoothstep(.04, .30, off) * smoothstep(1.5, .7, off) * uFlare;
    if (vis > 0.) {
        vec3 g = vec3(0.);
        g += vec3(.30, .50, 1.) * exp(-pow(length(ca + sp * .42) / .050, 2.)) * .030;
        g += vec3(1., .62, .30) * ring(ca, -sp * .85, .085, .005) * .007;
        g += vec3(.40, .75, .70) * exp(-pow(length(ca + sp * 1.35) / .11, 2.)) * .008;
        g += vec3(1., .80, .55) * exp(-pow(length(ca - sp * .35) / .022, 2.)) * .030;
        g += vec3(.60, .70, 1.) * ring(ca, -sp * 1.9, .21, .008) * .006;
        col += g * vis;
    }

    // The white-out at the bottom of the dive between the two scales.
    col += vec3(1., .93, .82) * uFlash;
    col *= uExposure;
    // Vignette.
    float v = smoothstep(.25, 1.25, r2 * 1.5);
    col *= 1. - v * .62;

    col = aces(col / .6);
    col = pow(col, vec3(1. / 2.2));

    // Film grain at 24 frames a second, strongest in the mid-tones.
    float t = floor(uTime * 24.);
    vec2 gp = gl_FragCoord.xy + vec2(t * 37.1, t * 91.7);
    float n = hash12(gp) + hash12(gp + 19.19) - 1.;
    float l = dot(col, vec3(.299, .587, .114));
    col += n * uGrain * (.35 + .65 * (1. - abs(l * 2. - 1.)));
    // Dither against banding in the dark gradients.
    col += (hash12(gl_FragCoord.xy + 7.7) - .5) / 255.;

    o = vec4(col * uFade, 1.);
}`;
