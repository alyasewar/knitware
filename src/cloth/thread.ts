/**
 * Draws loops of yarn with light, shadow and fuzz. Each strand is one flat ribbon and the plies on it are worked out for every pixel;
 * loose hairs are laid over it in a second pass. Both ideas come from Wu & Yuksel (2017) and Huang et al. (2025).
 */
import type { Hex, Spun } from './model.ts';
import { rgb } from './chart.ts';
import type { Strands } from './loops.ts';

const WIDE = 2048, DYES = ['plain', 'heather', 'marl', 'tweed', 'fading', 'metallic'];
const NOISE = `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;
const POINT = `uniform highp sampler2D spine; uniform vec4 frame; uniform float radius, deep; uniform mat3 turn; uniform float lift; uniform int steps; in vec2 loop; in vec4 ink;
// Soft cloth: a net says where every part of a flat piece is now. A thing swings instead: its loose end comes later than the rest.
uniform highp sampler2D net; uniform ivec2 knots; uniform vec4 span; uniform vec2 sway; uniform vec4 core;
vec3 knot(vec2 u, int from) { ivec2 a = ivec2(floor(u)); vec2 f = u - vec2(a); a.y += from; return mix(mix(texelFetch(net, a, 0).xyz, texelFetch(net, a + ivec2(1, 0), 0).xyz, f.x), mix(texelFetch(net, a + ivec2(0, 1), 0).xyz, texelFetch(net, a + ivec2(1, 1), 0).xyz, f.x), f.y); }
vec3 soft(vec3 p) {
  if (knots.x > 0) { vec2 u = (p.xy - span.xy) * span.zw * vec2(knots - 1), v = clamp(u, vec2(0.), vec2(knots - 1) - .001); vec2 past = (u - v) / (span.zw * vec2(knots - 1)); return knot(v, 0) + normalize(knot(v, knots.y)) * p.z + vec3(past, 0.); }
  float k = clamp((p.y - core.y) * core.w, 0., 1.); k = k * k; float a = sway.x * k; vec2 q = (p.xz - core.xz) * (1. + sway.y * k); return vec3(core.x + cos(a) * q.x - sin(a) * q.y, p.y, core.z + sin(a) * q.x + cos(a) * q.y);
}
vec4 get(int i) { vec4 p = texelFetch(spine, ivec2(i % ${WIDE}, i / ${WIDE}), 0); p.xyz = soft(p.xyz); return vec4(turn * p.xyz + vec3(0., 0., lift), p.w); }
vec4 place(vec3 p) { return vec4((p.xy - frame.xy) * frame.zw, -p.z * deep, 1.); }`;
/** First pass: which way every bit of yarn faces, how high it lies, and its colour. */
const YARN_V = `#version 300 es
precision highp float; ${POINT} out vec3 side, along; out vec2 skin; out vec4 dye; out float high, slim; ${NOISE}
void main() {
  int k = gl_VertexID / 2, i = int(loop.x) + k; float s = float(gl_VertexID % 2) * 2. - 1.; vec4 p = get(i), a = k == 0 && (int(loop.y) & 1) > 0 ? p : get(i - 1), b = k == steps && (int(loop.y) & 2) > 0 ? p : get(i + 1);
  along = normalize(b.xyz - a.xyz); side = normalize(vec3(along.y, -along.x, 0.)); high = p.z; skin = vec2(s, p.w); dye = ink;
  // Pinched yarn gets thinner, just where one loop slips behind the next.
  float t = (abs(fract(float(k * 2) / float(steps)) - .5) * 2. - .5) / .2; slim = (int(loop.y) & 4) > 0 ? 1. : 1. - .36 * exp(-t * t);
  // Spun yarn is thick in one place and thin in the next.
  slim *= .88 + .26 * noise(vec2(p.w * 1.7, 4.)) ; gl_Position = place(p.xyz + side * s * radius * slim);
}`;
const YARN_F = `#version 300 es
precision highp float; in vec3 side, along; in vec2 skin; in vec4 dye; in float high, slim; uniform float radius, plies, fuzz, pixel, deep; uniform int dyed; layout(location = 0) out vec4 where; layout(location = 1) out vec4 colour; ${NOISE}
vec3 tone(vec3 c, float ply, vec2 fibre, float at) {
  if (dyed == 1) { float n = noise(fibre * vec2(1.6, .5) + 40.), m = noise(fibre * vec2(2.3, .7)); return mix(c * mix(.62, 1.25, n), vec3(dot(c, vec3(.33))) * .55 + .42, smoothstep(.5, .85, m) * .85); }
  if (dyed == 2) return ply > .5 ? c : dot(c, vec3(.33)) > .55 ? c * vec3(.5, .46, .43) : mix(c, vec3(.96, .94, .89), .72);
  if (dyed == 3) { vec2 q = vec2(at * 2.6, fibre.x * .45); float h = hash(floor(q)), d = length((fract(q) - .5) * vec2(1., .9)); vec3 f = h > .75 ? vec3(.97, .94, .86) : h > .5 ? vec3(.85, .42, .22) : h > .25 ? vec3(.25, .52, .55) : vec3(.93, .72, .28); c *= .86 + .28 * noise(fibre); return mix(c, f, step(.8, hash(floor(q) + 9.)) * smoothstep(.5, .3, d)); }
  if (dyed == 4) { float n = smoothstep(.15, .85, noise(vec2(dye.a * .021, 3.)) ); return mix(pow(c, vec3(1.15)) * .8, mix(c, vec3(1., .97, .9), .42), n); }
  // A flat foil thread wound round the wool: it glints here and there and is dark in between.
  if (dyed == 5) { float q = at * 2.1 + fibre.x * .09, on = smoothstep(.17, .11, abs(fract(q) - .5)), glint = pow(hash(vec2(floor(at * 9.), floor(q))), 2.2); return mix(c * .92, mix(c, vec3(1., .9, .66), .6) * (.55 + 1.5 * glint), on); }
  return c;
}
void main() {
  float u = skin.x, turn = skin.y * 2.7 + 2.4 * noise(vec2(skin.y * .8, 7.)), best = -9., ply = 0., mid = 0., rp = 1., rho = 0.;
  if (plies > 1.5) { rp = plies < 2.5 ? .56 : plies < 3.5 ? .5 : .45; rho = 1. - rp; }
  for (float k = 0.; k < plies; k++) { float t = turn + 6.2831853 * k / plies, a = (u - rho * cos(t)) / rp; if (abs(a) < 1.) { float h = rho * sin(t) + rp * sqrt(1. - a * a); if (h > best) { best = h; ply = k; mid = t; } } }
  if (best < -8.) discard;
  // A fuzzy yarn has no clean edge.
  float ragged = noise(vec2(skin.y * 26. + u * 9., u * 3.)) * .6 + noise(vec2(skin.y * 70. - u * 22., u * 5.)) * .4; if (abs(u) > 1. - fuzz * .62 * ragged) discard;
  float a = (u - rho * cos(mid)) / rp, b = sqrt(max(0., 1. - a * a)), slope = plies > 1.5 ? 3.3 * radius * rho * (-sin(mid) * a + cos(mid) * b) : 0., ang = asin(a);
  // Fibres run round each ply the other way from the plies themselves. Far away they melt into one tone.
  float seen = clamp(1.6 - pixel * 26., 0., 1.); vec2 f = vec2(ang * 7.5 * rp + skin.y * (plies > 1.5 ? 2.2 : 5.) + ply * 17. + 1.5 * noise(vec2(skin.y * 2.3, ply * 9.)), skin.y * 8. + ply * 5.); float n = noise(f * vec2(2.6, 1.)), m = noise(f * vec2(6.5, 1.7) + 9.), lift = noise((f + vec2(.12, 0.)) * vec2(2.6, 1.)) - n, fine = noise((f + vec2(.05, 0.)) * vec2(6.5, 1.7) + 9.) - m;
  float tilt = (lift * 1.1 + fine * .9) * seen * (1. + fuzz); vec3 up = cross(side, along); if (up.z < 0.) up = -up; vec3 N = normalize(side * (mix(u, a, .5) + tilt) + up * mix(sqrt(max(0., 1. - u * u)), b, .5) - along * slope * .4);
  float groove = plies > 1.5 ? smoothstep(-.1, .75, best) * mix(.6, 1., smoothstep(0., .55, b)) : mix(.8, 1., b);
  where = vec4(N, high + best * radius * slim); 
  // Every fibre took the dye a little differently, and so did every length of yarn. This is most of what makes it wool and not plastic.
  float own = noise(vec2(skin.y * .9, 11.)) - .5, batch = hash(vec2(dye.a, 3.7)) - .5, strand = noise(vec2(ang * 15. * rp + skin.y * 3. + ply * 31., skin.y * 5.)); vec3 wool = tone(dye.rgb, ply, f, skin.y); float grey = dot(wool, vec3(.3, .59, .11));
  wool *= 1. + .11 * own + .07 * batch; wool = mix(wool, vec3(grey) * .5 + wool * .5 + .09, .34 * smoothstep(.62, .95, strand) * seen); wool *= mix(1., .86 + .16 * n + .16 * m, seen);
  colour = vec4(clamp(wool, 0., 1.), mix(groove, 1., .38 + fuzz * .35)); gl_FragDepth = .5 - where.w * deep * .5;
}`;
/** Second pass: light. Yarn in front throws a shadow, and light gets lost between the loops. */
const FULL_V = `#version 300 es
in vec2 p; out vec2 uv_; void main() { uv_ = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const LIGHT_F = `#version 300 es
precision highp float; in vec2 uv_; uniform sampler2D where, colour; uniform vec2 unit, share; uniform float fuzz, pixel, radius, round_; uniform vec4 back; out vec4 o; ${NOISE}
float high(vec2 at, float level, float me) { float h = textureLod(where, at, level).w; return h < -1.9 ? me : h; }
void main() {
  vec2 uv = uv_ * share;
  // Wool has no outline: near an edge you see a little of what is beside it, fibre by fibre.
  { vec2 q = uv / unit * 30.; float soft = clamp(1.4 - pixel * 22., 0., 1.) * (.012 + .055 * fuzz); uv += (vec2(noise(q), noise(q + 57.)) + .6 * vec2(noise(q * 2.3 + 9.), noise(q * 2.3 + 31.)) - .8) * soft * unit; uv = clamp(uv, vec2(0.), share - 1.5 / vec2(textureSize(where, 0))); }
  vec4 w = textureLod(where, uv, 0.), c = textureLod(colour, uv, 0.); bool bare = w.w < -1.9; 
  // A pinhole with yarn all round it is dark, like real cloth; a lace hole stays open.
  if (bare && back.a <= 0.) { float ring = 0.; vec3 near = vec3(0.); for (int i = 0; i < 12; i++) { vec2 at = uv + vec2(cos(float(i) * .5236), sin(float(i) * .5236)) * (i % 2 == 0 ? .17 : .25) * unit; if (all(lessThan(at, share)) && textureLod(where, at, 0.).w > -1.9) { ring += 1. / 12.; near += textureLod(colour, at, 0.).rgb / 12.; } } o = vec4(near * .5, 1.) * smoothstep(.62 - .14 * fuzz, .9 - .2 * fuzz, ring); return; }
  if (bare) { w = vec4(0., 0., 1., -radius * 2.6); c = vec4(back.rgb, 1.); }
  float spin = hash(gl_FragCoord.xy) * 6.28, lost = 0., sum = 0.;
  for (int i = 0; i < 18; i++) { float q = (float(i) + .5) / 18., d = mix(.05, .62, q * q); vec2 at = uv + vec2(cos(spin + float(i) * 2.4), sin(spin + float(i) * 2.4)) * d * unit; float h = max(textureLod(where, at, clamp(log2(d / pixel) - 2.5, 0., 5.)).w, w.w - 1.); lost += clamp((h - w.w) / (d + .06) - .12, 0., 1.4); sum += 1.; }
  float open = exp(-(round_ > 0. ? .42 : .55) * lost / sum); vec3 L = normalize(vec3(-.5, .72, .95)); float dark = 0.;
  for (int i = 1; i <= 12; i++) { float d = (float(i) - .5 + (hash(gl_FragCoord.yx + 7.) - .5)) * .055; float h = textureLod(where, uv + normalize(L.xy) * d * unit, 0.).w - (w.w + d * L.z / length(L.xy) + .015); dark = max(dark, smoothstep(0., .1, h)); }
  // Light goes into wool and comes out beside, so it wraps far round and shadows stay soft.
  float d = clamp((dot(w.xyz, L) + .5 + fuzz * .3) / (1.5 + fuzz * .3), 0., 1.) * (1. - dark * mix(.42, .3, fuzz)), sky = .55 + .45 * w.y * .5 + .2 * w.z, edge = pow(1. - clamp(w.z, 0., 1.), 2.);
  float far = smoothstep(.03, .12, pixel), g = mix((.5 * sky + .74 * d) * open * mix(c.a, 1., .5), .84, far * .42); vec3 dye = c.rgb; float solid = round_ > 0. ? 1. : 0.; g = mix(g, .2 + .84 * g, solid); vec3 lit = pow(max(dye, .012), vec3(1. + mix(.24, .4, solid) * (1. - clamp(g, 0., 1.)))) * g * 1.1;
  // A thing with a shape has big shadows too: how the whole cloth is turned to the window, and what lies over it.
  if (round_ > 0.) {
    vec2 n = vec2(0.); float over = 0., m = 0.; for (int i = 0; i < 24; i++) { float q = (float(i) + .5) / 24., d = mix(.8, round_, q); vec2 way = vec2(cos(spin + float(i) * 2.4), sin(spin + float(i) * 2.4)); float h = textureLod(where, uv + way * d * unit, 3.).w; bool none = h < -1.; float e = none ? -1.2 : clamp(h - w.w, -4., 4.); n -= way * e / d; over += none ? 0. : clamp((h - w.w - .35) / d, 0., 1.2); m += 1.; }
    vec3 N = normalize(vec3(n / m * 3., 1.)); float thrown = 0.; for (int i = 1; i <= 14; i++) { float d = (float(i) - .5 + spin / 6.28 - .5) * round_ / 14.; float h = textureLod(where, uv + normalize(L.xy) * d * unit, 2.).w; thrown = max(thrown, smoothstep(.25, 1.1, h - w.w - d * .95)); }
    lit *= mix(.86, 1.12, clamp(dot(N, normalize(vec3(-.5, .72, .9))) * 1.12, 0., 1.)) * exp(-.5 * over / m) * (1. - .14 * thrown);
  }
  // Fuzz catches light at the edges; smooth yarn shines instead.
  lit += mix(dye, vec3(1.), .12) * edge * (.03 + .3 * fuzz) * open * (1. - .5 * dark); lit += pow(clamp(dot(w.xyz, normalize(L + vec3(0., 0., 1.))), 0., 1.), 22.) * (1. - dark) * open * .07 * (1. - smoothstep(0., .2, fuzz));
  // Too much light keeps its colour and does not turn white.
  float top = max(lit.r, max(lit.g, lit.b)), held = top > .78 ? .78 + .2 * (1. - exp(-(top - .78) / .2)) : top; o = vec4(lit * held / max(top, .001), 1.);
}`;
/** Third pass: loose hairs. A hair thinner than a pixel is drawn one pixel wide and fainter. */
const HAIR_V = `#version 300 es
precision highp float; ${POINT} uniform float fuzz, pixel, faint; out vec4 tint; ${NOISE}
void main() {
  float id = float(gl_InstanceID), r1 = hash(vec2(id, 1.7)), r2 = hash(vec2(id, 5.1)), r3 = hash(vec2(id, 9.4)), r4 = hash(vec2(id, 13.2)), r5 = hash(vec2(id, 21.9)); int i = int(loop.x) + int(r1 * float(steps - 1)); vec4 p = get(i), q = get(i + 1);
  vec3 T = normalize(q.xyz - p.xyz), S = normalize(vec3(T.y, -T.x, 0.)), U = cross(S, T); if (U.z < 0.) U = -U; float a = mix(-.35, 3.5, r2); vec3 N = S * cos(a) + U * sin(a); if (r4 > .5) T = -T;
  // Most fibres lie along the yarn and only soften it. A few stand off.
  float lies = step(r5, .62), size = mix(.12, .5, fuzz) * mix(.35, 1., r3 * r3) * (r5 > .93 ? 2.2 : 1.), t = float(gl_VertexID / 2) / 7., s = float(gl_VertexID % 2) * 2. - 1., bend = (fract(r5 * 17.) - .5) * mix(9., 11., fuzz);
  vec3 base = mix(p.xyz, q.xyz, r4) + N * radius * .8, C = cross(N, T); vec3 go = mix(N * (.5 + .4 * r1) + T * .8, N * (.1 + .16 * r1) + T, lies), at = base + go * size * t + C * size * sin(t * bend) * .55 - N * size * t * t * .45 * r2, d = go + C * cos(t * bend) * bend * .55 - N * 2. * t * .45 * r2;
  float thick = mix(.0055, .0085, fuzz), wide = max(thick, pixel * .62); vec2 across = normalize(vec2(d.y, -d.x) + 1e-5); gl_Position = place(at + vec3(across * s * wide, .02));
  float g = (.78 + .3 * clamp(N.y * .5 + N.z * .5 - N.x * .3, -.6, 1.)) * mix(.8, 1.15, t) * (.88 + .26 * r3); float pale = fract(r4 * 31.); tint = vec4(mix(ink.rgb, vec3(1.), .06 + .24 * pale * pale) * g * mix(.86, 1.06, fract(r2 * 23.)), faint * min(1., thick / wide * 1.3) * (1. - t * .85));
}`;
const HAIR_F = `#version 300 es
precision mediump float; in vec4 tint; out vec4 o; void main() { o = vec4(tint.rgb * tint.a, tint.a); }`;
const SHRINK_F = `#version 300 es
precision highp float; in vec2 uv_; uniform sampler2D colour; uniform float level; uniform vec2 share; out vec4 o; void main() { o = textureLod(colour, uv_ * share, level); }`;

/** How far the loose end of a thing is behind, in radians, and how much wider it flies. */
export type Sway = readonly [behind: number, wider: number];
export interface Scene {
  strands: Strands; colours: (cell: number) => Hex; radius: number; spun: Spun;
  /** The left bottom corner and how many pixels one stitch is wide. */
  left: number; bottom: number; stitch: number; w: number; h: number;
  /** Seen between the stitches. Nothing means you look through. */
  back: Hex | null; quick?: boolean;
  /** A thing with a shape: how it is turned, how far everything is lifted to lie in front of nothing, and how deep it is, in stitches. */
  shape?: { turn: readonly number[]; lift: number; deep: number };
  /** Soft cloth: the net it hangs on, and the corners of the flat piece. */
  net?: { nx: number; ny: number; data: Float32Array; span: readonly [left: number, bottom: number, right: number, top: number] };
  /** How a thing swings: twisted and flared at its loose end. `core` is its axis, the height where it is held, and one over its height, minus when it hangs. */
  sway?: { by: Sway; core: readonly [number, number, number, number] };
}
type GL = WebGL2RenderingContext;
interface Kit { canvas: HTMLCanvasElement; g: GL; use: (k: 'yarn' | 'light' | 'hair' | 'shrink') => (n: string) => WebGLUniformLocation | null; fit: (w: number, h: number) => [number, number]; spine: WebGLTexture; loops: WebGLBuffer; box: WebGLFramebuffer; flat: WebGLFramebuffer; maps: WebGLTexture[]; net: WebGLTexture; now?: Pick<Scene, 'strands' | 'colours'> }
let kit: Kit | null | undefined;
function compile(g: GL, v: string, f: string): WebGLProgram {
  const p = g.createProgram(); g.bindAttribLocation(p, 0, 'loop'); g.bindAttribLocation(p, 1, 'ink'); g.bindAttribLocation(p, 2, 'p');
  for (const [type, source] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) { const s = g.createShader(type); if (!s) continue; g.shaderSource(s, source); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
  g.linkProgram(p); return p;
}
/** One graphics context for the whole app, because browsers only allow a few. */
function tools(): Kit | null {
  if (kit !== undefined && !kit?.g.isContextLost()) return kit; kit = null; const canvas = document.createElement('canvas'), g = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!g || !(g.getExtension('EXT_color_buffer_float') ?? g.getExtension('EXT_color_buffer_half_float'))) return null;
  const programs = { yarn: compile(g, YARN_V, YARN_F), light: compile(g, FULL_V, LIGHT_F), hair: compile(g, HAIR_V, HAIR_F), shrink: compile(g, FULL_V, SHRINK_F) }, names = new Map<string, WebGLUniformLocation | null>(), tri = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, tri); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.vertexAttribPointer(2, 2, g.FLOAT, false, 0, 0);
  const maps = [0, 1, 2, 3].map(() => g.createTexture()), box = g.createFramebuffer(), flat = g.createFramebuffer(), spine = g.createTexture(), loops = g.createBuffer(); let size = [0, 0];
  const fit = (w: number, h: number): [number, number] => {
    if (w <= (size[0] ?? 0) && h <= (size[1] ?? 0)) return [size[0] ?? w, size[1] ?? h]; size = [Math.max(w, size[0] ?? 0), Math.max(h, size[1] ?? 0)]; const [W = w, H = h] = size, [where, colour, out, depth] = maps;
    for (const [t, inside, from, type] of [[where, g.RGBA16F, g.RGBA, g.HALF_FLOAT], [colour, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], [out, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], [depth, g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT]] as const) { g.bindTexture(g.TEXTURE_2D, t ?? null); g.texImage2D(g.TEXTURE_2D, 0, inside, W, H, 0, from, type, null); const near = t === depth; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, near ? g.NEAREST : g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, near ? g.NEAREST : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }
    g.bindFramebuffer(g.FRAMEBUFFER, box); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, where ?? null, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT1, g.TEXTURE_2D, colour ?? null, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, depth ?? null, 0);
    g.bindFramebuffer(g.FRAMEBUFFER, flat); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, out ?? null, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, depth ?? null, 0); return [W, H];
  };
  kit = { canvas, g, fit, net: g.createTexture(), spine, loops, box, flat, maps, use: (k) => { g.useProgram(programs[k]); return (n) => { const key = k + n; if (!names.has(key)) names.set(key, g.getUniformLocation(programs[k], n)); return names.get(key) ?? null; }; } }; return kit;
}
/** Hands the yarn to the graphics chip. While a thing turns, it stays where it is. */
function load(k: Kit, { strands, colours }: Scene): void {
  const { g } = k, { points, loops } = strands; g.bindTexture(g.TEXTURE_2D, k.spine); g.bindBuffer(g.ARRAY_BUFFER, k.loops); if (k.now?.strands === strands && k.now.colours === colours) return;
  const tall = Math.ceil(points.length / 4 / WIDE), data = new Float32Array(WIDE * tall * 4); data.set(points); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, WIDE, tall, 0, g.RGBA, g.FLOAT, data); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  const dyes = new Map<Hex, number[]>(), each = new Float32Array(loops.length * 6); loops.forEach((l, i) => { const c = colours(l.cell), known = dyes.get(c) ?? rgb(c).map((v) => v / 255); dyes.set(c, known); each.set([l.start, l.ends, ...known, l.along], i * 6); });
  g.bufferData(g.ARRAY_BUFFER, each, g.DYNAMIC_DRAW); k.now = { strands, colours };
}
/** The net is sent for every picture; it is only a few hundred knots. */
function softly({ g, net }: Kit, s: Scene): void {
  if (!s.net) return; g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, net); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, s.net.nx, s.net.ny * 2, 0, g.RGBA, g.FLOAT, s.net.data); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
}
const MOST_PIXELS = 9e6, MOST_HAIRS = 520000;
/** Draws the scene and copies it onto the target. Says no when this browser cannot. */
export function spin(target: HTMLCanvasElement, s: Scene): boolean {
  const k = tools(), x = target.getContext('2d'); if (!k || !x) return false; const { g } = k, { strands: { loops, steps } } = s, want = s.quick ? 1 : s.stitch < 9 ? 4 : 2, { turn, lift, deep } = s.shape ?? { turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], lift: 0, deep: 0 }, sink = deep ? 0.95 / (deep + 1) : 0.25; let over = want; while (over > 1 && s.w * s.h * over * over > MOST_PIXELS) over /= 2;
  const w = s.w * over, h = s.h * over, [W, H] = k.fit(w, h), stitch = s.stitch * over, fuzz = s.spun.fuzz ?? 0, first = (n: number): void => { g.activeTexture(g.TEXTURE0 + n); }, view = [s.left + w / stitch / 2, s.bottom + h / stitch / 2, (2 * stitch) / w, (2 * stitch) / h] as const, [where, colour, out] = k.maps;
  softly(k, s); first(0); load(k, s);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 24, 0); g.vertexAttribPointer(1, 4, g.FLOAT, false, 24, 8);
  const yarnOn = (every: number): void => { for (const n of [0, 1]) { g.enableVertexAttribArray(n); g.vertexAttribDivisor(n, every); } g.disableVertexAttribArray(2); }, triOn = (): void => { g.disableVertexAttribArray(0); g.disableVertexAttribArray(1); g.enableVertexAttribArray(2); };
  const placed = (u: (n: string) => WebGLUniformLocation | null): void => { g.uniformMatrix3fv(u('turn'), false, turn); g.uniform1f(u('lift'), lift); g.uniform1f(u('deep'), sink);
    const { nx, ny, span: [L, B, R, T] } = s.net ?? { nx: 0, ny: 0, span: [0, 0, 1, 1] }; g.uniform1i(u('net'), 3); g.uniform2i(u('knots'), nx, ny); g.uniform4f(u('span'), L, B, 1 / (R - L), 1 / (T - B)); g.uniform2fv(u('sway'), s.sway?.by ?? [0, 0]); g.uniform4fv(u('core'), s.sway?.core ?? [0, 0, 0, 0]); };
  const share = [w / W, h / H] as const; g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w, h);
  { const u = k.use('yarn'); yarnOn(1); g.bindFramebuffer(g.FRAMEBUFFER, k.box); g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LESS); g.clearBufferfv(g.COLOR, 0, [0, 0, 1, -2]); g.clearBufferfv(g.COLOR, 1, [0, 0, 0, 0]); g.clearBufferfv(g.DEPTH, 0, [1]);
    placed(u); g.uniform1i(u('spine'), 0); g.uniform1i(u('steps'), steps); g.uniform4fv(u('frame'), view); g.uniform1f(u('radius'), s.radius); g.uniform1f(u('plies'), s.spun.plies); g.uniform1f(u('fuzz'), fuzz); g.uniform1f(u('pixel'), 1 / stitch); g.uniform1i(u('dyed'), DYES.indexOf(s.spun.dyed ?? 'plain')); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, (steps + 1) * 2, loops.length); }
  { const u = k.use('light'); triOn(); g.bindFramebuffer(g.FRAMEBUFFER, k.flat); g.disable(g.DEPTH_TEST); g.depthMask(false); first(1); g.bindTexture(g.TEXTURE_2D, where ?? null); g.generateMipmap(g.TEXTURE_2D); first(2); g.bindTexture(g.TEXTURE_2D, colour ?? null); g.generateMipmap(g.TEXTURE_2D);
    g.uniform1i(u('where'), 1); g.uniform1i(u('colour'), 2); g.uniform2f(u('unit'), stitch / W, stitch / H); g.uniform2fv(u('share'), share); g.uniform1f(u('fuzz'), fuzz); g.uniform1f(u('pixel'), 1 / stitch); g.uniform1f(u('radius'), s.radius); g.uniform1f(u('round_'), deep ? Math.min(7, 2 + deep * 0.6) : 0); g.uniform4fv(u('back'), s.back ? [...rgb(s.back).map((v) => v / 255), 1] : [0, 0, 0, 0]); g.drawArrays(g.TRIANGLES, 0, 3); }
  if (fuzz > 0.02) { const u = k.use('hair'), wish = 60 + fuzz * 1300, each_ = Math.max(1, Math.min(wish, Math.floor(MOST_HAIRS / loops.length))) | 0; yarnOn(each_); g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); placed(u); g.uniform1i(u('spine'), 0); g.uniform1i(u('steps'), steps); g.uniform4fv(u('frame'), view); g.uniform1f(u('radius'), s.radius); g.uniform1f(u('fuzz'), fuzz); g.uniform1f(u('pixel'), 1 / stitch); g.uniform1f(u('faint'), Math.min(1, (0.4 + fuzz * 0.16) * Math.min(3, wish / each_))); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 16, each_ * loops.length); g.disable(g.BLEND); }
  { const u = k.use('shrink'); triOn(); if (k.canvas.width < s.w || k.canvas.height < s.h) { k.canvas.width = Math.max(k.canvas.width, s.w); k.canvas.height = Math.max(k.canvas.height, s.h); } g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.DEPTH_TEST); g.viewport(0, 0, s.w, s.h); g.scissor(0, 0, s.w, s.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); first(1); g.bindTexture(g.TEXTURE_2D, out ?? null); g.generateMipmap(g.TEXTURE_2D); g.uniform1i(u('colour'), 1); g.uniform1f(u('level'), Math.log2(over)); g.uniform2fv(u('share'), share); g.drawArrays(g.TRIANGLES, 0, 3); }
  for (const n of [0, 1]) g.vertexAttribDivisor(n, 0); g.disable(g.SCISSOR_TEST); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, target.width, target.height); x.drawImage(k.canvas, 0, k.canvas.height - s.h, s.w, s.h, 0, 0, s.w, s.h); return true;
}
