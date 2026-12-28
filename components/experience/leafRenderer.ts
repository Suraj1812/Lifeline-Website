/**
 * Draws a few real-looking leaves on a canvas behind the page: three drawn leaf pictures (scripts/make-leaf-textures.mjs)
 * on softly curved blades, lit from the top left, with light shining through, a soft shadow and camera blur.
 * Plain WebGL, no library. The page mask and the fading are in styles/site.css (.leaves).
 */

export interface LeafPose {
  /** Centre in pixels from the top left of the screen. */
  x: number;
  y: number;
  /** Length in pixels. */
  length: number;
  /** Turns in radians: around the up-down, left-right and viewing axes. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Which of the three pictures. */
  kind: 0 | 1 | 2;
  /** How much the blade is bent along its length and folded along its rib. */
  curl: number;
  fold: number;
  /** Out of focus: 0 sharp to 4 soft. */
  blur: number;
  opacity: number;
}

const COLUMNS = 10;
const ROWS = 22;

const VERTEX = `#version 300 es
in vec2 grid;
uniform vec2 view;
uniform vec3 place;      // x, y, length in pixels
uniform mat3 turn;
uniform vec2 shape;      // curl, fold
uniform vec3 offset;     // the shadow: right, down (pixels), 1 when drawing it
uniform float kind;
out vec2 uv;
out vec3 across, along, facing;
vec3 blade(vec2 g) {
  float x = g.x * .5, y = g.y;
  float bend = shape.x * (1. + .35 * sin(y * 5. + kind));
  float angle = y * bend;
  float lift = shape.y * abs(x) * 1.5 + .05 * sin(y * 7. + x * 5. + kind * 2.) * abs(g.x);
  float s = abs(bend) < .001 ? y : sin(angle) / bend;
  float d = abs(bend) < .001 ? 0. : (1. - cos(angle)) / bend;
  return vec3(x, s, d) + lift * vec3(0., -sin(angle), cos(angle));
}
void main() {
  vec2 e = vec2(.01, 0.);
  vec3 p = blade(grid), dx = blade(grid + e) - blade(grid - e), dy = blade(grid + e.yx) - blade(grid - e.yx);
  across = turn * normalize(dx); along = turn * normalize(dy); facing = normalize(cross(across, along));
  vec3 q = turn * p * place.z;
  float depth = 1. / (1. - q.z / (view.y * 2.2));
  vec2 at = place.xy + vec2(q.x, -q.y) * depth + offset.xy;
  gl_Position = vec4(at / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  uv = vec2((grid.x * .5 + .5 + kind) / 3., .5 - grid.y);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D colors, relief;
uniform vec3 offset;
uniform float blur, opacity;
in vec2 uv;
in vec3 across, along, facing;
out vec4 result;
void main() {
  // Out of focus: a small ring of blurred samples, rounder than one blurred sample alone.
  float soft = blur + offset.z * 2.4;
  vec4 paint = texture(colors, uv, soft);
  if (soft > .4) {
    vec2 reach = exp2(soft) * .9 / vec2(textureSize(colors, 0));
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; paint += texture(colors, uv + vec2(cos(a), sin(a)) * reach, soft); }
    paint /= 9.;
  }
  if (offset.z > .5) { result = vec4(0., .03, .02, 1.) * paint.a * opacity * .11; return; }
  if (paint.a < .004) discard;
  vec3 base = pow(paint.rgb / paint.a, vec3(2.2));
  vec3 bumps = texture(relief, uv, blur).rgb;
  vec3 n = normalize(facing);
  bool isBack = n.z < 0.;
  vec2 slope = (bumps.xy - .5) * 1.5;
  vec3 bumped = normalize(n + normalize(across) * slope.x - normalize(along) * slope.y);
  if (isBack) { bumped = -normalize(n - normalize(across) * slope.x + normalize(along) * slope.y); base = mix(base, vec3(dot(base, vec3(.3, .6, .1))) * vec3(1.05, 1.12, .92), .42) * 1.5; }
  vec3 sun = normalize(vec3(-.5, .72, .62)), eye = vec3(0., 0., 1.);
  float light = max(dot(bumped, sun), 0.);
  float sky = .5 + .5 * bumped.y;
  // Sunlight that comes through the blade: yellower, and strongest where the leaf turns its back to the sun.
  float through = pow(max(dot(-bumped, sun), 0.), .8) * (.35 + bumps.b) + .12;
  vec3 half3 = normalize(sun + eye);
  float shine = pow(max(dot(bumped, half3), 0.), isBack ? 9. : 26.) * (isBack ? .05 : .2);
  float rim = pow(1. - abs(dot(bumped, eye)), 4.) * .1;
  vec3 lit = base * (light * vec3(1.62, 1.55, 1.36) + mix(vec3(.3, .33, .28), vec3(.62, .7, .74), sky))
    + base * vec3(1.5, 1.35, .4) * through + vec3(1., .99, .94) * shine + vec3(.7, .8, .8) * rim;
  lit = lit / (1. + lit * .28);
  result = vec4(pow(lit, vec3(1. / 2.2)), 1.) * paint.a * opacity;
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('no shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
  return shader;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`could not load ${url}`));
    image.src = url;
  });
}

const UNIFORMS = ['view', 'place', 'turn', 'shape', 'offset', 'kind', 'blur', 'opacity', 'colors', 'relief'] as const;

export class LeafRenderer {
  private uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private width = 1;
  private height = 1;

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly gl: WebGL2RenderingContext) {}

  /** Null when the browser cannot draw it: the page is then simply without leaves. */
  static async create(canvas: HTMLCanvasElement): Promise<LeafRenderer | null> {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    const [colors, relief] = await Promise.all([loadImage('/leaves/color.webp'), loadImage('/leaves/relief.webp')]);
    if (gl.isContextLost()) return null;
    const renderer = new LeafRenderer(canvas, gl);
    renderer.setUp(colors, relief);
    return renderer;
  }

  private setUp(colors: HTMLImageElement, relief: HTMLImageElement): void {
    const { gl } = this;
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    gl.useProgram(program);
    UNIFORMS.forEach((name) => { this.uniforms[name] = gl.getUniformLocation(program, name); });

    const points: number[] = [];
    const at = (column: number, row: number) => points.push((column / COLUMNS) * 2 - 1, row / ROWS - 0.5);
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        at(column, row); at(column + 1, row); at(column, row + 1);
        at(column, row + 1); at(column + 1, row); at(column + 1, row + 1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const grid = gl.getAttribLocation(program, 'grid');
    gl.enableVertexAttribArray(grid);
    gl.vertexAttribPointer(grid, 2, gl.FLOAT, false, 0, 0);

    [colors, relief].forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    gl.uniform1i(this.uniforms.colors, 0);
    gl.uniform1i(this.uniforms.relief, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  render(leaves: LeafPose[]): void {
    const { gl, uniforms: u } = this;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.view, this.width, this.height);
    for (const leaf of leaves) {
      const [cy, sy, cp, sp, cr, sr] = [Math.cos(leaf.yaw), Math.sin(leaf.yaw), Math.cos(leaf.pitch), Math.sin(leaf.pitch), Math.cos(leaf.roll), Math.sin(leaf.roll)];
      // roll * pitch * yaw, column by column
      gl.uniformMatrix3fv(u.turn, false, [
        cr * cy - sr * sp * sy, sr * cy + cr * sp * sy, -cp * sy,
        -sr * cp, cr * cp, sp,
        cr * sy + sr * sp * cy, sr * sy - cr * sp * cy, cp * cy,
      ]);
      gl.uniform3f(u.place, leaf.x, leaf.y, leaf.length);
      gl.uniform2f(u.shape, leaf.curl, leaf.fold);
      gl.uniform1f(u.kind, leaf.kind);
      gl.uniform1f(u.blur, leaf.blur);
      gl.uniform1f(u.opacity, leaf.opacity);
      for (const isShadow of [1, 0]) {
        gl.uniform3f(u.offset, isShadow * leaf.length * 0.05, isShadow * leaf.length * 0.09, isShadow);
        gl.drawArrays(gl.TRIANGLES, 0, COLUMNS * ROWS * 6);
      }
    }
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
