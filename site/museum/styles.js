// Three styles. Each one is a palette, a line, a light, a set of materials, a background and a way of moving. The objects are the same in all three.
// Material numbers are in kit.js. 12 and 13 are light, not matter. 14 and up are printed: cards, dice, chips.

const COMMON = `
precision highp float;
uniform sampler2D t0, t1, t2; uniform vec2 uSize, uHeart, uBeamEnd, uPupil; uniform float uPen, uTime, uGlow, uUnit, uSide, uFront, uMode, uOpen, uRay, uFlow, uCut; uniform vec3 uR0, uR1, uR2, uR3; in vec2 vAt; out vec4 outColor;
#define TAU 6.2831853
struct P { vec3 n; float z, mat, id, lam, lit; vec2 uv; float hatch, glow; bool blood, faded; };
P look(vec2 p) { ivec2 i = ivec2(clamp(p, vec2(0.0), uSize - 1.0)); vec4 a = texelFetch(t0, i, 0), b = texelFetch(t1, i, 0), c = texelFetch(t2, i, 0); float w = b.w; bool kn = w > 3.5; if (kn) w -= 4.0; bool sl = w > 1.5; if (sl) w -= 2.0; return P(a.xyz, a.w, b.x, b.y, b.z, w, c.xy, c.z, c.w, kn || abs(b.x - 10.5) < 1.0, sl); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, k = 0.5; for (int i = 0; i < 4; i++) { s += noise(p) * k; p = p * 2.03 + 17.1; k *= 0.5; } return s / 0.9375; }
vec3 rgb(int h) { return vec3((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255.0; }
bool isLight(float m) { return m > 11.5 && m < 13.5; }
bool empty(float m) { return m < 0.5 || isLight(m); } // light counts as empty space for the outline
// x: outer outline, y: edge between parts, z: edge of light. r: half width in pixels
vec3 outline(vec2 p, P c, float r1, float r2) {
  vec3 s = vec3(0.0); bool cb = empty(c.mat); if (abs(c.mat - 11.0) < 0.5) return s; // flying blood gets no outline, or small drops turn into black specks
  for (int k = 0; k < 16; k++) { float a = (float(k) + 0.5) * TAU / 16.0; P q = look(p + vec2(cos(a), sin(a)) * r1); if (abs(q.mat - 11.0) < 0.5) continue; bool qb = empty(q.mat); if (qb != cb) s.x += 1.0; if (isLight(q.mat) != isLight(c.mat)) s.z += 1.0; }
  if (!cb) for (int k = 0; k < 12; k++) { float a = (float(k) + 0.25) * TAU / 12.0; P q = look(p + vec2(cos(a), sin(a)) * r2); if (!empty(q.mat) && abs(q.mat - 11.0) > 0.5 && (abs(q.id - c.id) > 0.5 || abs(q.z - c.z) > 0.28)) s.y += 1.0; }
  return smoothstep(vec3(0.0), vec3(0.2), s / vec3(16.0, 12.0, 16.0));
}
// sharp corner inside one part
float crease(vec2 p, P c, float r) { float s = 0.0; for (int k = 0; k < 8; k++) { float a = float(k) * TAU / 8.0; P q = look(p + vec2(cos(a), sin(a)) * r); if (abs(q.id - c.id) < 0.5 && (dot(q.n, c.n) < 0.8 || q.blood != c.blood) && abs(q.z - c.z) < 0.2) s += 1.0; } return smoothstep(0.0, 0.3, s / 8.0); }
// eye: uv.x goes around, uv.y is the angle from the gaze. returns x: distance to the pupil (1 is its edge), y: iris (1 inside), z: vein
vec3 eye(P c, float pupil) { float a = c.uv.x * TAU, w = c.uv.y, hx0 = w / (pupil * uOpen), hx = hx0 + 0.05 * smoothstep(0.55, 0.95, hx0) * sin(a * 9.0) * sin(a * 4.0 + 1.0); float d = abs(sin(a * 5.0 + 2.4 * noise(vec2(a * 2.0, w * 6.0)) + w * 3.0)); return vec3(hx, step(w, 0.5), smoothstep(0.17, 0.05, d * (0.5 + w * 0.5)) * smoothstep(0.56, 0.8, w)); }
bool isGate(P c) { return c.mat > 12.5 && c.mat < 13.5; }
// the well inside the time gate: x: which ring you look at, y: place inside that ring, z: how deep (0 at the edge). rings run towards you or away from you
vec3 well(P c) { float r = max(c.uv.y, 0.02), a = c.uv.x * TAU, z = -log(r) * 1.9 + 0.1 * sin(a * 3.0 + uTime * 1.3) + 0.06 * sin(a * 5.0 - uTime * 2.1) + uTime * 1.6 * uFlow; return vec3(floor(z), fract(z), clamp(-log(r) * 0.55, 0.0, 1.0)); }
// a spade cuts the picture itself: both halves slide apart along its flight
float slit = 0.0;
vec2 here() { vec2 p = vec2(gl_FragCoord.xy); if (uCut < 0.0005) return p; vec2 d = normalize(uBeamEnd - uHeart + 0.001); d = mat2(0.985, 0.17, -0.17, 0.985) * d; vec2 e = p - uHeart; float s = dot(e, vec2(-d.y, d.x)), k = uCut * uUnit * smoothstep(0.3, 2.6, dot(e, d) / uUnit); slit = step(abs(s), k * 0.16); return p + (s > 0.0 ? 1.0 : -1.0) * d * k; }
// ---- print. 14 spade, 15 heart, 16 diamond, 17 club, 18 back of a card, 19 collectible card, 20 plain bone, 21 plain black, 22 plain red, 23 felt
float hearts(vec2 p) { p.x = abs(p.x); p.y += 0.55; if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.3536; float m = 0.5 * max(p.x + p.y, 0.0); return min(length(p - vec2(0.0, 1.0)), length(p - m)) * sign(p.x - p.y); }
float suit(vec2 p, float k) {
  if (k < 0.5) return min(hearts(vec2(p.x, -p.y + 0.06)), max(abs(p.x) - 0.05 - 0.55 * max(-p.y - 0.28, 0.0), max(p.y, -p.y - 0.62)));
  if (k < 1.5) return hearts(p); if (k < 2.5) return pow(abs(p.x) / 0.46, 0.86) + pow(abs(p.y) / 0.64, 0.86) - 1.0;
  p.x = abs(p.x); return min(min(length(p - vec2(0.0, 0.27)) - 0.255, length(p - vec2(0.27, -0.1)) - 0.255), max(p.x - 0.05 - 0.5 * max(-p.y - 0.2, 0.0), max(p.y - 0.1, -p.y - 0.6)));
}
// what is printed here: 0 bone, 1 black, 2 red, 3 the pale lines on a card back, 4 foil, 5 green
float print(P c) {
  float k = c.mat - 14.0; if (k > 5.5) return k < 6.5 ? 0.0 : k < 7.5 ? 1.0 : k < 8.5 ? 2.0 : 5.0;
  vec2 q = (c.uv - 0.5) * vec2(1.0, 1.4), b = vec2(0.5, 0.7) - abs(q); float side = min(b.x, b.y);
  if (k < 3.5) { vec2 r = q.y < 0.0 ? -q : q; float ink = abs(k - 1.5) < 1.0 ? 2.0 : 1.0; if (suit(q / 0.5, k) < 0.0) return ink; if (suit((r - vec2(-0.365, 0.53)) / 0.15, k) < 0.0 || suit((r - vec2(0.365, 0.53)) / 0.15, k) < 0.0) return ink; return 0.0; }
  if (k < 4.5) { if (side < 0.05) return 0.0; if (side < 0.075) return 2.0; if (side < 0.095) return 3.0; float o = length(q * vec2(1.0, 0.8)); if (o < 0.2) return suit(q / 0.3, 0.0) < 0.0 ? 3.0 : 2.0; if (o < 0.225) return 3.0; vec2 g = abs(fract(vec2(q.x + q.y, q.x - q.y) * 7.0) - 0.5); return min(g.x, g.y) < 0.09 ? 3.0 : 2.0; }
  if (side < 0.045) return 1.0; if (side < 0.075) return 4.0; if (q.y > -0.22) { // the picture on it: a paper dragon in front of the sun
    vec2 w = q - vec2(0.0, 0.18); if (abs(w.x) > 0.39 || w.y > 0.42) return 1.0; vec2 f = vec2(abs(w.x), w.y); float wing = max(f.y - 0.3 * f.x - 0.16, -(f.y - 0.95 * f.x + 0.13)); wing = max(wing, f.x - 0.36); float body = max(abs(w.x) - 0.05 * (1.0 - w.y * 1.6), abs(w.y - 0.02) - 0.27); if (min(wing, body) < 0.0) return min(abs(f.x - 0.2), abs(f.x)) < 0.008 ? 0.0 : 2.0; if (length(w - vec2(0.0, 0.08)) < 0.27) return 4.0; return w.y < -0.26 + 0.05 * sin(w.x * 14.0) ? 1.0 : 5.0; }
  if (q.y > -0.27) return 1.0; if (abs(q.y + 0.38) < 0.022 && abs(q.x) < 0.33) return 1.0; if (abs(q.y + 0.46) < 0.014 && abs(q.x + 0.06) < 0.27) return 1.0; if (suit((q - vec2(0.29, -0.55)) / 0.13, 2.0) < 0.0) return 2.0; return 0.0;
}
float shine(P c) { return fract(c.uv.x * 0.8 + c.uv.y * 1.1 + c.n.x * 1.6 + c.n.y * 1.1 + uTime * 0.12); } // foil: the colour runs over it when it turns
`;

// ---------------------------------------------------------------------------------------------------------------- A
const WEIRD = COMMON + `
vec3 sky(vec2 p) {
  vec2 q = p / uSize.y; float d = 0.02 * sin(q.x * 5.0 + 1.0) + 0.012 * sin(q.x * 13.0), y = q.y + d;
  vec3 c = y > 0.8 ? rgb(0x3a2f86) : y > 0.6 ? rgb(0x5b3f9f) : y > 0.42 ? rgb(0x8d4fae) : y > 0.27 ? rgb(0xc663a8) : y > 0.15 ? rgb(0xf0879a) : rgb(0xffb48a);
  // stars, but none behind the text: next to a letter they look like a dot that belongs to it
  { vec2 h = floor(q * 26.0), f = fract(q * 26.0) - 0.5; float s = hash(h + 5.0); vec2 o = (vec2(hash(h + 1.0), hash(h + 2.0)) - 0.5) * 0.7; bool clear = uSize.x > uSize.y ? q.x * uSize.y > 0.41 * uSize.x : q.y < 0.68; if (clear && s > 0.93 && q.y > 0.5 && length(f - o) < 0.045 + 0.05 * hash(h)) c = rgb(0xfff0c8); }
  float w = uSize.x / uSize.y, size = 0.72 * min(1.0, w); // planets
  vec2 g = (q - vec2(w * 0.86, 0.62)) / size; float r = length(g); if (r < 0.105) c = dot(g, vec2(-0.6, 0.7)) + 0.02 * sin(g.x * 70.0) > -0.012 ? rgb(0xffd36b) : rgb(0xe88f57); if (r < 0.105 && abs(g.y + g.x * 0.3 + 0.012 * sin(g.x * 40.0)) < 0.013) c = rgb(0xd9704f);
  float halo = length(vec2(g.x + g.y * 0.25, (g.y - g.x * 0.25) * 4.2)); if (abs(halo - 0.17) < 0.014 && !(r < 0.105 && g.y - g.x * 0.25 > 0.0)) c = rgb(0xffeec2);
  g = (q - vec2(w - 0.1 * size, 0.3)) / size; r = length(g); if (r < 0.052) c = dot(g, vec2(-0.7, 0.6)) > -0.01 ? rgb(0x7fe0d2) : rgb(0x3aa8b8); for (int k = 0; k < 3; k++) { vec2 o = vec2(hash(vec2(k, 3)) - 0.5, hash(vec2(k, 8)) - 0.5) * 0.05; if (length(g - o) < 0.009 && r < 0.052) c = rgb(0x2f8fa3); }
  // strange hills far away
  float t = 0.1 + 0.045 * sin(q.x * 3.1 + 0.4) + 0.03 * abs(sin(q.x * 7.0)); if (q.y < t) c = rgb(0xa8437f); t = 0.05 + 0.03 * sin(q.x * 4.3 + 2.0) + 0.018 * abs(sin(q.x * 11.0 + 1.0)); if (q.y < t) c = rgb(0x6d2c6b);
  return c;
}
void main() {
  vec2 p = here(); float k = uPen, beat = floor(uTime * 7.0);
  vec2 wobble = (vec2(noise(p / (46.0 * k) + beat * 7.3), noise(p / (46.0 * k) + 40.0 + beat * 5.1)) - 0.5) * 3.2 * k; // the line trembles a little, as if drawn by hand
  vec2 q = p + wobble; P c = look(q); vec3 s = outline(q, c, 2.5 * k, 2.1 * k), col = sky(p), ink = rgb(0x21143d);
  if (c.mat > 0.5) {
    vec3 a = rgb(0xffffff), b = a, light = a; bool shiny = false;
    if (c.mat < 1.5) { a = rgb(0x2fa39a); b = rgb(0x1c6f7f); } else if (c.mat < 2.5) { a = rgb(0xb9b4dc); b = rgb(0x7c74b4); shiny = true; } else if (c.mat < 3.5) { a = rgb(0xffb638); b = rgb(0xdb7a2a); shiny = true; }
    else if (c.mat < 4.5) { a = rgb(0xfff3cf); b = rgb(0xe3bfa8); } else if (c.mat < 5.5) { a = rgb(0xf2617f); b = rgb(0xb53a72); } else if (c.mat < 6.5) { a = rgb(0xc3e84a); b = rgb(0x73b63c); }
    else if (c.mat < 7.5) { a = b = uR1; } else if (c.mat < 8.5) { a = rgb(0x9adf7a); b = rgb(0x55a86a); } else if (c.mat < 9.5) { a = rgb(0xff8f8a); b = rgb(0xc94a6e); }
    else if (c.mat > 13.5) { float w = print(c); if (w < 0.5) { a = rgb(0xfff4d8); b = rgb(0xd7bfd0); } else if (w < 1.5) { a = rgb(0x32215c); b = ink; } else if (w < 2.5) { a = rgb(0xff3b52); b = rgb(0xb81f55); } else if (w < 3.5) { a = rgb(0xffe08a); b = rgb(0xe09a72); } else if (w < 4.5) { float h = shine(c); a = h < 0.34 ? rgb(0xffe45c) : h < 0.67 ? rgb(0x7df0e0) : rgb(0xff9ad5); b = a * 0.78; } else { a = rgb(0x35c47c); b = rgb(0x1c8468); } }
    float t = step(0.12, c.lam) * step(0.5, c.lit); col = mix(b, a, t);
    if (c.mat < 1.5) { float g = abs(fract(c.uv.x * 7.0 + 0.13 * sin(c.uv.y * 3.0) + 0.2 * noise(vec2(c.uv.y * 1.3, floor(c.uv.x * 7.0)))) - 0.5), v = noise(vec2(floor(c.uv.x * 7.0) * 9.0, c.uv.y * 2.2)); col = mix(col, mix(rgb(0x145566), rgb(0x1f8388), t), smoothstep(0.075, 0.045, g) * step(0.58, v)); }
    if (c.mat > 7.5 && c.mat < 8.5) { float g = abs(fract(c.uv.y * 3.4) - 0.5); col = mix(col, b * 0.86, smoothstep(0.08, 0.05, g) * step(0.35, noise(vec2(c.uv.x * 9.0, floor(c.uv.y * 3.4) * 5.0)))); }
    if (c.mat > 5.5 && c.mat < 6.5) col = mix(col, rgb(0x4d9440), smoothstep(0.1, 0.05, abs(c.uv.x)));
    if (c.mat > 4.5 && c.mat < 5.5) col = mix(col, rgb(0x8c2c62), step(0.9, sin(c.uv.y * 60.0)) * 0.0);
    if (c.mat > 3.5 && c.mat < 4.5) { vec3 g = eye(c, 0.17); col = mix(col, rgb(0xe2516a), g.z); float a1 = c.uv.x * TAU;
      if (g.y > 0.5) { col = mix(rgb(0xff7a2e), rgb(0xffc23d), step(0.5, fract(a1 / TAU * 18.0 + c.uv.y * 2.2))); col = mix(col, rgb(0xd9441f), step(0.43, c.uv.y)); }
      if (g.x < 1.0 + 0.3 / uOpen) col = uR1; if (g.x < 1.0) col = ink; if (g.x < 0.45 && uGlow > 0.05) col = uR0; }
    if (c.glow > 0.3 && c.mat < 9.6 && uGlow > 0.5 && !(c.mat > 3.5 && c.mat < 4.5) && !(c.mat > 6.5 && c.mat < 7.5)) col = 1.0 - (1.0 - col) * (1.0 - uR1 * 0.48);
    if (shiny && pow(max(dot(c.n, normalize(vec3(-0.45, 0.6, 0.72))), 0.0), 26.0) > 0.55) col = rgb(0xffffff);
    if (c.mat > 3.5 && c.mat < 4.5 && length(c.n.xy - vec2(-0.02, 0.62)) < 0.13) col = rgb(0xffffff);
    if (c.blood) { col = c.lam * step(0.5, c.lit) > 0.12 ? rgb(0xf0243f) : rgb(0xc2183f); if (pow(max(dot(c.n, normalize(vec3(-0.45, 0.6, 0.72))), 0.0), 22.0) > 0.6) col = rgb(0xffb3b0); }
    if (isGate(c)) { vec3 w = well(c); float odd = mod(w.x, 2.0); col = mix(odd > 0.5 ? uR1 : uR2, odd > 0.5 ? uR2 : uR3, step(0.35, w.z)); col = mix(col, uR0, step(w.y, 0.12)); if (w.z > 0.8) col = ink; }
    else if (isLight(c.mat)) { float f = c.n.z / uSide; col = f > 0.86 ? uR0 : f > 0.45 ? uR1 : uR2; }
    col = mix(col, ink, max(s.y, empty(c.mat) ? 0.0 : crease(q, c, 1.5 * k) * 0.95));
  }
  col = mix(col, uR3, s.z * (1.0 - s.x)); col = mix(col, ink, s.x); if (c.faded) col = mix(col, sky(p), 0.68); if (slit > 0.5) col = uR0;
  outColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------------------------------------------------------- B
const INK = COMMON + `
float fibre(vec2 p) { return fbm(p / uPen * vec2(0.035, 0.05)) * 0.5 + noise(p / uPen * vec2(0.6, 0.12)) * 0.28 + noise(p / uPen * 0.9) * 0.22; }
// brush mark: d distance from the middle of the stroke, w half width, along position on the stroke
float brush(float d, float w, float along, float dry) { float u = d / w; float hair = noise(vec2(u * 9.0, along * 0.016)) * 0.65 + noise(vec2(u * 23.0 + 9.0, along * 0.03)) * 0.35; return smoothstep(1.0, 0.95, abs(u) + 0.16 * (noise(vec2(along * 0.05, 3.0 + step(0.0, u) * 4.0)) - 0.5)) * smoothstep(dry - 0.05, dry + 0.03, hair); }
void main() {
  float over = 0.0; // light passes in front here, so the line underneath is hidden
  vec2 p = here(); float k = uPen, beat = floor(uTime * 2.0); vec3 paper = rgb(0xf0e6d0), ink = rgb(0x17141c), hot = uR2, bloodC = rgb(0xb01b1b);
  float grain = fibre(p); vec3 col = paper * (0.93 + 0.11 * grain); col *= 1.0 - 0.13 * pow(length((p / uSize - 0.5) * vec2(1.0, 1.1)) * 1.35, 3.0);
  // a sun behind the object, painted in one stroke
  { vec2 g = (p - uHeart) / uUnit + vec2(0.15, 1.0); float r = length(g), a = atan(g.y, g.x); float u = fract((a - 1.95) / TAU), w = (0.4 - 0.24 * u + 0.05 * noise(vec2(u * 30.0, 1.0))) * smoothstep(0.0, 0.025, u) * smoothstep(0.97, 0.86, u) + 0.001; float mark = brush(r - 2.75 - 0.22 * u, w, u * 1650.0, 0.2 + 0.4 * smoothstep(0.35, 0.95, u)); col = mix(col, col * rgb(0xb4b7bd), mark * 0.8); }
  vec2 drift = (vec2(fbm(p / (30.0 * k) + beat * 3.7), fbm(p / (30.0 * k) + 60.0 + beat * 2.9)) - 0.5) * 7.0 * k, q = p + drift; P c = look(q);
  // the brush is thick on the dark side, thin in the light, and breathes in between
  float breath = noise(p / (70.0 * k) + 11.0), r1 = k * (1.3 + 4.6 * breath * breath); { P e = look(q + vec2(-6.0, 6.0) * k); if (empty(e.mat) == false && empty(c.mat)) r1 += 2.6 * k; }
  vec3 s = outline(q, c, r1, k * (0.9 + 1.9 * noise(p / (38.0 * k) + 3.0)));
  if (!empty(c.mat)) {
    vec3 paint = paper * 1.03; float yik = 0.0; bool metal = false;
    if (c.mat < 1.5) paint = rgb(0xd9c7a6); else if (c.mat < 2.5) { paint = rgb(0x8d929b); metal = true; } else if (c.mat < 3.5) { paint = rgb(0xdca75a); metal = true; } else if (c.mat < 4.5) paint = rgb(0xfbf6ea); else if (c.mat < 5.5) paint = rgb(0x56505c); else if (c.mat < 6.5) paint = rgb(0x8fa35f); else if (c.mat < 7.5) paint = uR1; else if (c.mat < 8.5) paint = rgb(0xb3a88f); else if (c.mat < 9.5) paint = rgb(0xc98b7c); else if (c.mat > 13.5) { float w = print(c); paint = w < 0.5 ? rgb(0xfbf5e6) : w < 1.5 ? ink * 1.6 : w < 2.5 ? bloodC : w < 3.5 ? rgb(0xf3dcb8) : w < 4.5 ? mix(rgb(0xe9c069), rgb(0xf7ead0), step(0.5, shine(c))) : rgb(0x6f8f62); } else paint = bloodC;
    float edge = (fbm(p / (16.0 * k)) - 0.5) * 0.5, g = c.lam + edge; float t = smoothstep(0.16, 0.12, g), hard = max(t, 1.0 - smoothstep(0.35, 0.6, c.lit + edge * 0.4));
    col = paint * (0.95 + 0.09 * grain); vec3 shadeC = col * rgb(0x8e93a6); col = mix(col, shadeC, hard); col = mix(col, col * rgb(0xb9bac6), hard * smoothstep(-0.25, -0.4, g));
    col = mix(col, col * 0.84, smoothstep(0.05, 0.0, abs(g - 0.15)) * 0.7 * step(0.5, c.lit)); // the edge where the water dried
    // dry brush: wood grain and lines on the dark side
    if (c.mat < 1.5 || (c.mat > 7.5 && c.mat < 9.5)) { float u = c.mat < 1.5 ? c.uv.x * 9.0 + 0.25 * sin(c.uv.y * 2.0) : c.uv.y * 4.2, v = c.mat < 1.5 ? c.uv.y : c.uv.x * 3.0, id = floor(u), f = abs(fract(u) - 0.5), thick = 0.28 * noise(vec2(id * 7.0, v * 2.6)) * mix(0.5, 1.25, hard); col = mix(col, ink, smoothstep(thick, thick * 0.5, f) * step(0.42, noise(vec2(id * 3.0 + 5.0, v * 1.5))) * 0.86); }
    if (c.mat > 4.5 && c.mat < 5.5) col = mix(col, ink, hard * 0.55);
    if (c.mat > 5.5 && c.mat < 6.5) col = mix(col, ink, smoothstep(0.09, 0.03, abs(c.uv.x)) * 0.8);
    if (metal) col = mix(col, paper, smoothstep(0.62, 0.7, pow(max(dot(c.n, normalize(vec3(-0.5, 0.55, 0.7))), 0.0), 14.0)) * 0.9);
    if (c.mat > 3.5 && c.mat < 4.5) { vec3 g3 = eye(c, 0.16); float a1 = c.uv.x * TAU; col = mix(col, bloodC, g3.z * 0.75);
      if (g3.y > 0.5) { float thread = noise(vec2(a1 * 13.0, c.uv.y * 3.0)); col = mix(rgb(0xf3c25a), rgb(0xc98a24), smoothstep(0.35, 0.5, thread)); col = mix(col, ink, smoothstep(0.6, 0.68, thread) * 0.9); col = mix(col, ink, smoothstep(0.42, 0.47, c.uv.y + 0.05 * thread)); } if (g3.x < 1.0 + 0.22 / uOpen) col = rgb(0xfbf0d2); if (g3.x < 1.0) col = ink; if (g3.x < 0.42 && uGlow > 0.05) col = uR0; }
    if (c.blood) { col = bloodC * (0.86 + 0.25 * grain) * (hard > 0.5 ? 0.72 : 1.0); col = mix(col, paper, smoothstep(0.75, 0.85, pow(max(dot(c.n, normalize(vec3(-0.5, 0.55, 0.7))), 0.0), 26.0)) * 0.7); }
    else if (uGlow > 0.5 && !(c.mat > 3.5 && c.mat < 4.5) && !(c.mat > 6.5 && c.mat < 7.5)) col = mix(col, col * 0.35 + mix(uR1, paper, 0.2) * 0.65, smoothstep(0.4, 0.46, c.glow + edge * 0.16) * 0.7);
    col = mix(col, ink, max(s.y, crease(q, c, 1.3 * k) * 0.8));
  }
  // beam: a brush stroke with a white core, black speed lines and splashes of ink
  if (isGate(c)) { vec3 w = well(c); float dryGate = brush(w.y - 0.5, 0.36 + 0.12 * w.z, w.x * 77.0 + c.uv.x * 420.0, 0.16 + 0.3 * grain); col = mix(col, mix(uR1, uR2, w.z), 0.92); col = mix(col, ink, dryGate * smoothstep(0.05, 0.75, w.z + 0.25 * mod(w.x, 2.0))); if (w.z > 0.82) col = ink; col = mix(col, uR0, brush(c.uv.y - 0.93, 0.05, c.uv.x * 900.0, 0.2)); }
  if (uGlow > 0.02 && uRay > 0.5) { vec2 d = uBeamEnd - uPupil; float L = length(d); d /= max(L, 1.0); vec2 e = p - uPupil; float b = dot(e, d) / uUnit, y = (e.x * d.y - e.y * d.x) / uUnit; bool on = empty(c.mat);
    if (b > -0.02) { float spread = smoothstep(0.0, 7.0, b), w = uMode < 0.5 ? 0.1 + 0.62 * spread : uMode < 1.5 ? 0.05 + 0.17 * b : 0.06 + 0.95 * smoothstep(0.3, 2.4, b) * exp(-b * 0.36); w *= smoothstep(-0.02, 0.12, b) * uGlow; float mark = brush(y, w, b * 100.0 - uTime * 900.0, 0.18 + 0.28 * spread);
      if (on || uFront > 0.5) { over = mark; col = mix(col, mix(uR2, uR1, smoothstep(0.7, 0.2, abs(y) / w)), mark); col = mix(col, uR0, brush(y + 0.02 * sin(b * 5.0), w * 0.34, b * 80.0 - uTime * 900.0, 0.1 + 0.2 * spread));
        for (int i = 0; i < 6; i++) { float yy = (i % 2 == 0 ? 1.0 : -1.0) * (0.34 + 0.5 * hash(vec2(i, 2))) * (uMode < 0.5 ? 0.45 + spread * 1.3 : uMode < 1.5 ? 0.3 + 0.36 * b : 0.35 + 1.5 * exp(-b * 0.4)), ba = 1.6 + hash(vec2(i, 5)) * 3.0, span = 1.5 + hash(vec2(i, 7)) * 3.2, tt = (b - ba) / span; if (tt > 0.0 && tt < 1.0) col = mix(col, ink, brush(y - yy, 0.035 * sin(tt * 3.14) + 0.004, b * 90.0, 0.25)); } } }
    vec2 h = floor(vec2(b, y) * 2.6), f = fract(vec2(b, y) * 2.6) - 0.5; float n = hash(h + 31.0); vec2 o = (vec2(hash(h + 1.0), hash(h + 9.0)) - 0.5) * 0.7; float bb = 0.02 + 0.09 * pow(hash(h + 4.0), 4.0); if (on && n > 0.66 && b > 1.2 && abs(y) < 0.5 + b * 0.2) col = mix(col, n > 0.84 ? ink : hot, smoothstep(bb, bb * 0.8, length((f - o) * vec2(0.6, 1.0)))); }
  col = mix(col, ink, s.x * (1.0 - over)); if (isLight(c.mat) && !isGate(c)) col = mix(col, ink, 0.85); if (c.faded) col = mix(col, paper * 0.97, 0.8); if (slit > 0.5) col = ink;
  outColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------------------------------------------------------- C
const ENGRAVING = COMMON + `
float ridge(float x, float s, float b) { float y = 0.0, a = b; for (int i = 0; i < 5; i++) { y += a * abs(fract(x * s + hash(vec2(i, s)) ) - 0.5) * 2.0; s *= 2.1; a *= 0.48; } return y; }
void main() {
  vec2 p = here(); float k = uPen; vec2 q = p / uSize.y; vec3 black = rgb(0x0d1016), bone = rgb(0xe6e0cf), ember = uR2;
  vec2 jitter = (vec2(noise(p / (24.0 * k)), noise(p / (24.0 * k) + 30.0)) - 0.5) * 2.2 * k; P c = look(p + jitter); vec3 s = outline(p + jitter, c, 3.6 * k, 2.3 * k);
  // sky: horizontal engraved lines that open up towards the ground. the mountains are close to plain black
  float heat = 0.0; vec2 e = (p - uHeart) / uUnit; { vec2 d = normalize(uBeamEnd - uHeart + 0.001); float b = max(dot(e, d), 0.0), y = abs(e.x * d.y - e.y * d.x); heat = uGlow * (uRay * exp(-y * 1.1) * smoothstep(0.0, 1.2, b) * 0.6 * smoothstep(0.2, 0.5, uSide) + 0.85 * exp(-length(e) * 0.5)); }
  float row = p.y / (7.5 * k) + 0.55 * sin(q.x * 6.0 + q.y * 9.0) + 1.5 * (fbm(q * vec2(2.4, 5.0)) - 0.5), tr = abs(fract(row) - 0.5) * 2.0, dark = smoothstep(0.15, 1.05, q.y) * 0.62 + 0.16 + 0.26 * (fbm(q * vec2(2.0, 4.5) + 4.0) - 0.5) - heat * 0.42;
  vec3 pale = mix(rgb(0x9fb2be), rgb(0xc9d2d3), smoothstep(0.7, 0.1, q.y)); pale = mix(pale, mix(uR1, uR2, 0.25) * 0.94, clamp(heat * 0.95, 0.0, 0.9)); vec3 col = mix(pale, rgb(0x2a3643), smoothstep(dark + 0.07, dark - 0.07, tr));
  { float d1 = 0.13 + ridge(q.x * 0.5, 1.7, 0.17); if (q.y < d1) { float t2 = abs(fract((p.x * 0.8 + p.y) / (9.0 * k)) - 0.5) * 2.0; col = mix(rgb(0x5d707f), pale, step(0.72 + (d1 - q.y) * 2.0, t2)); } float d2 = 0.03 + ridge(q.x * 0.5 + 3.3, 2.6, 0.13); if (q.y < d2) { float t2 = abs(fract((p.x * -0.7 + p.y) / (8.0 * k)) - 0.5) * 2.0; col = mix(rgb(0x1d2732), rgb(0x74889a), step(0.8 + (d2 - q.y) * 2.4, t2)); } }
  if (!empty(c.mat)) {
    vec3 a = bone; float shiny = 0.0;
    if (c.mat < 1.5) a = rgb(0xcfc4ae); else if (c.mat < 2.5) { a = rgb(0xb4c4d0); shiny = 1.0; } else if (c.mat < 3.5) { a = rgb(0xd39a55); shiny = 1.0; } else if (c.mat < 4.5) a = rgb(0xe9ebe6); else if (c.mat < 5.5) a = rgb(0x8c3b33); else if (c.mat < 6.5) a = rgb(0x8aa79a); else if (c.mat < 7.5) a = ember; else if (c.mat < 8.5) a = rgb(0x9b9c8f); else if (c.mat < 9.5) a = rgb(0xb0675c); else if (c.mat > 13.5) { float w = print(c); a = w < 0.5 ? rgb(0xe9e3d0) : w < 1.5 ? rgb(0x10141c) : w < 2.5 ? rgb(0xb02a22) : w < 3.5 ? rgb(0xe3c89a) : w < 4.5 ? mix(rgb(0xd39a55), rgb(0xffe3ad), step(0.5, shine(c))) : rgb(0x4f7a63); } else a = rgb(0xa81a1a);
    float v = c.lam * 0.62 * c.lit + 0.13 + (c.mat > 13.5 ? 0.14 : 0.0) + shiny * 0.5 * pow(max(dot(c.n, normalize(vec3(-0.5, 0.55, 0.7))), 0.0), 9.0) + 0.1 * (noise(p / (9.0 * k)) - 0.5);
    if (c.mat < 1.5) { float f = abs(fract(c.uv.x * 8.0 + 0.3 * sin(c.uv.y * 2.2)) - 0.5); v -= 0.3 * smoothstep(0.16, 0.05, f) * step(0.4, noise(vec2(floor(c.uv.x * 8.0) * 5.0, c.uv.y * 2.0))); }
    if (c.mat > 5.5 && c.mat < 6.5) v -= 0.4 * smoothstep(0.12, 0.05, abs(c.uv.x)); if (c.mat > 7.5 && c.mat < 8.5) v = v * 0.78 - 0.2 * smoothstep(0.22, 0.05, abs(fract(c.uv.y * 3.0) - 0.5));
    float gap = (1.0 - c.hatch); // 0 is the middle of a line
    float cut = v > 0.46 ? 1.0 : smoothstep(0.09, -0.09, gap - v * 1.75); col = mix(black, a, v < 0.07 ? 0.0 : cut); // light is carved out, shadow stays black
    float fire = uGlow * c.glow * 1.35 - 0.1 * noise(p / (8.0 * k)); if ((c.mat < 3.6 || c.mat > 4.5) && c.mat < 9.6) col = mix(col, mix(ember, uR1, step(0.75, fire)), fire > 0.52 ? 1.0 : fire < 0.1 ? 0.0 : smoothstep(0.09, -0.09, gap - fire * 1.6));
    float rim = pow(1.0 - max(c.n.z, 0.0), 3.0) * step(0.3, dot(c.n.xy, vec2(0.9, -0.1))); if (rim > 0.46 && c.mat < 7.6 && !(c.mat > 3.5 && c.mat < 4.5)) col = mix(col, rgb(0x8fb4cc), 0.9); // cold light from behind
    if (c.mat > 3.5 && c.mat < 4.5) { vec3 g3 = eye(c, 0.17); float a1 = c.uv.x * TAU; col = mix(col, rgb(0x8a2418), g3.z * step(0.3, v)); if (g3.y > 0.5) { float thread = abs(fract(a1 / TAU * 34.0 + 0.6 * noise(vec2(a1 * 4.0, c.uv.y * 9.0))) - 0.5) * 2.0; col = mix(rgb(0x7a1f0c), mix(rgb(0xff8a2b), rgb(0xffd98f), smoothstep(0.42, 0.2, c.uv.y)), smoothstep(-0.1, 0.1, thread - smoothstep(0.12, 0.5, c.uv.y) * 0.95)); } if (g3.x < 1.0 + 0.25 / uOpen) col = rgb(0xffe9b8); if (g3.x < 1.0) col = black; if (g3.x < 0.45 && uGlow > 0.05) col = uR0; }
    if (c.mat > 6.5 && c.mat < 7.5) col = mix(uR2, uR1, smoothstep(0.55, 0.8, c.n.z));
    if (c.blood) { float kv = c.lam * 0.7 * c.lit + 0.3; col = mix(rgb(0x4a0a0c), rgb(0xc41f1c), kv > 0.62 ? 1.0 : smoothstep(0.09, -0.09, gap - kv * 1.5)); if (pow(max(dot(c.n, normalize(vec3(-0.5, 0.55, 0.7))), 0.0), 24.0) > 0.6) col = rgb(0xffc9b8); }
    col = mix(col, black, max(s.y, crease(p + jitter, c, 1.6 * k)));
  }
  if (isGate(c)) { vec3 w = well(c); float th = 0.62 - 0.5 * w.z; col = mix(black, mix(uR1, uR2, w.z), smoothstep(th + 0.1, th - 0.1, abs(w.y - 0.5) * 1.6 + 0.12 * (noise(vec2(c.uv.x * 60.0, w.x)) - 0.5))); if (c.uv.y > 0.93) col = uR0; if (w.z > 0.85) col = black; }
  if (uGlow > 0.02) { if (isLight(c.mat) && !isGate(c)) { float sp = abs(fract(c.uv.x * 2.0 - c.uv.y * 0.55 + uTime * 1.5) - 0.5) * 2.0; col = c.n.z / uSide > 0.86 ? uR0 : mix(uR2, uR1, step(0.5, sp)); }
    // embers that break off the beam
    vec2 d = normalize(uBeamEnd - uHeart); vec2 bb = vec2(dot(e, d), e.x * d.y - e.y * d.x) * 2.2; bb.x -= uTime * 1.2; vec2 h = floor(bb), f = fract(bb) - 0.5; float n = hash(h + 13.0); vec2 o = (vec2(hash(h), hash(h + 3.0)) - 0.5) * 0.6; float y = abs(bb.y / 2.2); if (uRay > 0.5 && uMode < 0.5 && uGlow > 0.5 && n > 0.55 && uSide > 0.5 && empty(c.mat) && c.mat < 9.0 && dot(e, d) > 0.9 && y < 1.5) { vec2 g = abs(f - o); if (g.x * 0.45 + g.y < 0.03 + 0.05 * n * n) col = n > 0.8 ? rgb(0xffd27a) : rgb(0xf27a22); } }
  // snow
  for (int i = 0; i < 3; i++) { float b = 22.0 - float(i) * 6.0; vec2 g = q * b + vec2(uTime * (0.25 + 0.1 * float(i)), uTime * (0.7 + 0.25 * float(i))) + float(i) * 7.0, h = floor(g), f = fract(g) - 0.5; float n = hash(h + float(i) * 19.0); vec2 o = (vec2(hash(h + 2.0), hash(h + 6.0)) - 0.5) * 0.7; if (n > 0.84 && length(f - o) < 0.03 + 0.045 * hash(h) * hash(h + 8.0) + 0.012 * float(i) && c.mat < 0.5) col = mix(col, rgb(0xf3f4ee), 0.92); }
  col = mix(col, uR3, s.z * (1.0 - s.x) * 0.9); col = mix(col, black, s.x); if (c.faded) col = mix(col, mix(rgb(0x8b9ca8), rgb(0x54646f), q.y), 0.8); if (slit > 0.5) col = uR0;
  outColor = vec4(col, 1.0);
}`;

const s = Math.sin;
export const STYLES = [
  { name: 'Weird', id: 'weird', shader: WEIRD, hatch: 8, page: '#5b3f9f', light: [[0xfff6d0, 0xffc13a, 0xff6a2a, 0xa8231f], [0xfbffe0, 0xdcff5c, 0x9be83a, 0x3f8f2e], [0xf0feff, 0x8df3ff, 0x3cb8f0, 0x1f4fa0]], motion: (t) => ({ time: t, turn: 0.1 * s(t * 1.7), lean: 0.035 * s(t * 2.6), rise: 0.13 * s(t * 2.6 + 0.6), power: 1 + 0.07 * s(t * 21) }) }, // springy
  { name: 'Ink', id: 'ink', shader: INK, hatch: 8, page: '#f0e6d0', light: [[0xfff4dc, 0xf0702e, 0xd8391f, 0x7c1a0c], [0xfaf6d6, 0x9dba4c, 0x4f7f35, 0x2c4a1c], [0xf0f7fa, 0x6b9bd0, 0x274b8f, 0x14284f]], motion: (t) => { const k = Math.floor(t * 10) / 10; return { time: k, turn: 0.09 * s(k * 0.9), lean: 0.02 * s(k * 0.9 + 1), rise: 0.07 * s(k * 1.2), power: 1 + 0.12 * s(k * 31) }; } }, // ten poses a second, like anime
  { name: 'Engraving', id: 'engraving', shader: ENGRAVING, hatch: 7.5, page: '#5d707f', light: [[0xfff3d2, 0xffd27a, 0xff8a2b, 0xc4480f], [0xfbffe0, 0xe2ef94, 0xa3c64a, 0x4f7a1c], [0xf4fdff, 0xb9efff, 0x5fbce8, 0x1f6a9c]], motion: (t) => ({ time: t, turn: 0.07 * s(t * 0.45), lean: 0.008 * s(t * 0.4), rise: 0.045 * s(t * 0.55), power: 1 + 0.03 * s(t * 5) }) }, // heavy
];
