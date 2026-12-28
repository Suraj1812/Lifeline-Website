/** The shaders of the loading screen's plant (sprig.ts). Leaves and stem are drawn twice: into the sun's shadow map, then to the screen. */

const LIGHT = `
uniform highp sampler2DShadow shadows;
uniform mat4 sunView;
uniform vec3 sun, eye;
/** How much sun reaches a point: soft edges from a few samples around it. */
float sunlight(vec3 at, vec3 n) {
  vec3 p = (sunView * vec4(at + n * .006, 1.)).xyz * .5 + .5;
  float sum = 0.;
  for (int i = 0; i < 9; i++) sum += texture(shadows, vec3(p.xy + vec2(i % 3 - 1, i / 3 - 1) * .0024, p.z - .0025));
  return sum / 9.;
}
vec3 film(vec3 c) { c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;

export const LEAF_VERTEX = `#version 300 es
in vec2 grid;             // across -1..1, along 0..1 from the stem to the tip
uniform mat4 view;
uniform vec3 place;
uniform mat3 turn;        // across, along, facing
uniform vec4 shape;       // length, droop, fold, kind
out vec2 uv;
out vec3 at, across, along;
out float down;
vec3 blade(vec2 g) {
  float x = g.x * .25, y = g.y - .015, bent = max(y - .1, 0.);
  float bend = abs(shape.y) < .01 ? .01 : shape.y;
  float a = bend * bent;
  vec3 rib = vec3(0., min(y, .1) + sin(a) / bend, -(1. - cos(a)) / bend);
  float wave = (.018 * sin(y * 15. + shape.w * 2.4 + g.x) + .012 * sin(y * 31. + g.x * 3.)) * abs(g.x) * smoothstep(.12, .4, y);
  float rise = abs(x) * sin(shape.z) + wave;
  return rib + vec3(x * cos(shape.z), sin(a) * rise, cos(a) * rise);
}
void main() {
  vec2 e = vec2(.012, 0.);
  across = turn * normalize(blade(grid + e) - blade(grid - e));
  along = turn * normalize(blade(grid + e.yx) - blade(grid - e.yx));
  at = place + turn * blade(grid) * shape.x;
  down = grid.y;
  uv = vec2((grid.x * .5 + .5 + shape.w) / 3., 1. - grid.y);
  gl_Position = view * vec4(at, 1.);
}`;

export const LEAF_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D colors, relief;
uniform bool isShadow;
in vec2 uv;
in vec3 at, across, along;
in float down;
out vec4 result;
${LIGHT}
void main() {
  vec4 paint = texture(colors, uv);
  // The leaf's own stalk is thin: a lower limit keeps it whole down to the stem.
  float limit = mix(.12, .5, smoothstep(.06, .2, down));
  float edge = clamp((paint.a - limit) / max(fwidth(paint.a), .02) + .5, 0., 1.);
  if (edge < .02) discard;
  if (isShadow) { if (paint.a < limit) discard; result = vec4(1.); return; }

  vec3 base = pow(paint.rgb / max(paint.a, .01), vec3(2.2)) * vec3(.86, 1., .86);
  vec3 bumps = texture(relief, uv).rgb;
  vec3 n = normalize(cross(across, along)), toEye = normalize(eye - at);
  bool isUnder = dot(n, toEye) < 0.;
  vec2 slope = (bumps.xy - .5) * 1.25;
  vec3 bumped = normalize(n + normalize(across) * slope.x - normalize(along) * slope.y);
  if (isUnder) { bumped = -normalize(n - normalize(across) * slope.x + normalize(along) * slope.y); base = mix(base, vec3(dot(base, vec3(.3, .6, .1))) * vec3(1., 1.12, .82), .4) * 1.12; }
  vec3 side = isUnder ? -n : n;

  float lit = sunlight(at, side) ;
  float front = max(dot(bumped, sun), 0.);
  // Sun through the blade: yellow-green, the veins stay darker.
  float through = max(dot(-bumped, sun), 0.) * (.45 + .9 * bumps.b);
  float sky = .5 + .5 * bumped.y;
  float near = mix(.42, 1., smoothstep(.04, .42, down));    // less light close to the stem
  vec3 h = normalize(sun + toEye);
  float glance = pow(1. - max(dot(bumped, toEye), 0.), 5.);
  float shine = pow(max(dot(bumped, h), 0.), 34.) * .34 * front;
  vec3 color = base * vec3(2.9, 2.6, 2.1) * front * lit
    + base * vec3(2.3, 2.2, .5) * through * mix(.12, 1., lit)
    + base * mix(vec3(.12, .17, .15), vec3(.5, .68, .68), sky) * near
    + vec3(1., .97, .88) * shine * lit
    + vec3(.34, .5, .46) * (glance * .4 + .03 * sky) * near * (isUnder ? .4 : 1.);
  result = vec4(film(color), edge);
}`;

export const STEM_VERTEX = `#version 300 es
in vec2 grid;             // around 0..1, along 0..1
uniform mat4 view;
uniform vec4 stem;        // grown share, thickness, spin
uniform vec2 sway;
out vec3 at, n;
out vec2 along;
vec3 path(float t) {
  vec3 p = vec3(.075 * sin(t * 2.9) + .02 * sin(t * 7.), t, .05 * sin(t * 3.7 + .8) - .036) ;
  p.xz = mat2(cos(stem.z), -sin(stem.z), sin(stem.z), cos(stem.z)) * p.xz;
  return p + vec3(sway.x, 0., sway.y) * t * t;
}
void main() {
  float t = grid.y * stem.x, a = grid.x * 6.2832;
  vec3 c = path(t), d = normalize(path(t + .01) - path(t - .01));
  vec3 u = normalize(cross(d, vec3(0., 0., 1.))), v = cross(u, d);
  n = u * cos(a) + v * sin(a);
  float tip = smoothstep(0., .05, stem.x - t + .004);
  at = c + n * mix(.0135, .0042, t) * stem.y * (.35 + .65 * tip);
  along = vec2(grid.x, t);
  gl_Position = view * vec4(at, 1.);
}`;

export const STEM_FRAGMENT = `#version 300 es
precision highp float;
uniform bool isShadow;
in vec3 at, n;
in vec2 along;
out vec4 result;
${LIGHT}
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.99, 78.23))) * 43758.5); }
void main() {
  if (isShadow) { result = vec4(1.); return; }
  vec3 m = normalize(n), toEye = normalize(eye - at);
  float streak = mix(grain(vec2(along.x * 26., along.y * 9.)), grain(vec2(along.x * 60., along.y * 40.)), .5);
  vec3 bark = mix(vec3(.13, .085, .045), vec3(.16, .23, .06), smoothstep(.1, .62, along.y)) * (.72 + .5 * streak);
  float lit = sunlight(at, m), front = max(dot(m, sun), 0.);
  vec3 color = bark * vec3(3.6, 3.3, 2.7) * front * lit + bark * mix(vec3(.22, .28, .24), vec3(.6, .8, .76), .5 + .5 * m.y)
    + vec3(1., .97, .9) * pow(max(dot(m, normalize(sun + toEye)), 0.), 22.) * .12 * lit;
  // The foot of the stem melts into the dark.
  float foot = smoothstep(.0, .13, along.y);
  result = vec4(film(color) * foot, foot);
}`;
