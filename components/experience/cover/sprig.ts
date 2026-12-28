import { LEAF_FRAGMENT, LEAF_VERTEX, STEM_FRAGMENT, STEM_VERTEX } from './sprigShaders';

/**
 * The plant of the loading screen: a young sprig in real 3D that grows as the page loads. Plain WebGL 2, no library;
 * the leaf pictures are the ones that drift behind the pages (public/leaves). Sunlight comes from behind on the left:
 * it lights the blades, shines through them, and every leaf throws its shadow on the ones below.
 * Units: the full-grown stem is 1 high. It can run in a worker, so nothing here may touch the document.
 */

type Vec = readonly [number, number, number];
export type SprigCanvas = HTMLCanvasElement | OffscreenCanvas;

interface LeafPlan {
  /** Where on the stem (0 foot, 1 top), its full length, and which of the three leaf pictures. */
  node: number;
  length: number;
  kind: 0 | 1 | 2;
  /** Direction around the stem and above the horizon when open, how far the tip hangs, a slight twist. */
  around: number;
  above: number;
  droop: number;
  twist: number;
}

const GOLDEN = 2.39996;
const leaf = (index: number, node: number, length: number, above: number, droop: number, kind: 0 | 1, twist: number): LeafPlan => (
  { node, length, kind, around: index * GOLDEN + 0.5, above, droop, twist }
);
const LEAVES: LeafPlan[] = [
  leaf(0, 0.13, 0.4, 0.5, 0.95, 0, 0.25),
  leaf(1, 0.2, 0.47, 0.55, 1, 1, -0.3),
  leaf(2, 0.27, 0.52, 0.55, 1, 0, 0.2),
  leaf(3, 0.34, 0.54, 0.6, 0.95, 0, -0.25),
  leaf(4, 0.41, 0.54, 0.62, 0.95, 1, 0.3),
  leaf(5, 0.48, 0.5, 0.66, 0.9, 0, -0.15),
  leaf(6, 0.55, 0.47, 0.72, 0.85, 1, 0.22),
  leaf(7, 0.62, 0.43, 0.78, 0.8, 0, -0.2),
  leaf(8, 0.69, 0.38, 0.84, 0.7, 0, 0.15),
  leaf(9, 0.76, 0.33, 0.92, 0.6, 1, -0.12),
  leaf(10, 0.83, 0.27, 1, 0.5, 0, 0.12),
  leaf(11, 0.9, 0.21, 1.1, 0.4, 1, -0.1),
  leaf(12, 0.96, 0.16, 1.2, 0.3, 0, 0.1),
  leaf(13, 0.99, 0.12, 1.35, 0.15, 0, 0),
];

/** Leaves that come along with the wind when the page opens. Shares of the screen's width and height, then the depth. */
const GUST = Array.from({ length: 18 }, (_, index) => {
  const part = (step: number) => (index * step) % 1;
  return { late: part(0.618) * 0.34, high: part(0.377), near: part(0.733) * 2.2 - 0.7, length: 0.26 + part(0.531) * 0.22, turn: index * 1.7, kind: (index % 2) as 0 | 1 };
});
const GUST_SECONDS = 0.72;

const COLUMNS = 12;
const ROWS = 30;
const SIDES = 12;
const RINGS = 72;
const SHADOW_SIZE = 1024;
const SUN = unit([-0.52, 0.76, -0.2]);
const CAMERA_TILT = 0.46;
const CAMERA_AWAY = 3.6;

function unit([x, y, z]: Vec): Vec { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** The same path as in STEM_VERTEX. */
function stemAt(t: number, spin: number, sway: readonly [number, number]): Vec {
  const x = 0.075 * Math.sin(t * 2.9) + 0.02 * Math.sin(t * 7);
  const z = 0.05 * Math.sin(t * 3.7 + 0.8) - 0.036;
  const [c, s] = [Math.cos(spin), Math.sin(spin)];
  return [c * x + s * z + sway[0] * t * t, t, -s * x + c * z + sway[1] * t * t];
}

/** Axes of a leaf that points `around` the stem and `above` the horizon: across, along, facing. */
function axes(around: number, above: number, twist: number): number[] {
  const along: Vec = [Math.cos(above) * Math.cos(around), Math.sin(above), -Math.cos(above) * Math.sin(around)];
  const facing: Vec = [-Math.sin(above) * Math.cos(around), Math.cos(above), Math.sin(above) * Math.sin(around)];
  const across = cross(along, facing);
  const [c, s] = [Math.cos(twist), Math.sin(twist)];
  const turned = across.map((value, i) => c * value + s * facing[i]);
  const up = facing.map((value, i) => c * value - s * across[i]);
  return [...turned, ...along, ...up];
}

export interface SprigMoment {
  /** Seconds since the plant appeared. */
  time: number;
  /** 0 to 1: how much of it has grown. */
  grown: number;
  /** Seconds since the wind took the leaves; 0 while it grows. */
  wind: number;
}

interface Frame { width: number; height: number; unit: number; footX: number; footY: number }

export class Sprig {
  private readonly leafProgram: WebGLProgram;
  private readonly stemProgram: WebGLProgram;
  private readonly leafGrid: WebGLVertexArrayObject;
  private readonly stemGrid: WebGLVertexArrayObject;
  private readonly shadowTarget: WebGLFramebuffer;
  private readonly places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private readonly sunView: Float32Array;
  private frame: Frame = { width: 1, height: 1, unit: 1, footX: 0, footY: 0 };

  /** Null when the browser cannot draw it: the loading screen is then the logo and the line. */
  static create(canvas: SprigCanvas, colors: ImageBitmap, relief: ImageBitmap): Sprig | null {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'default' }) as WebGL2RenderingContext | null;
    return gl ? new Sprig(canvas, gl, colors, relief) : null;
  }

  private constructor(private readonly canvas: SprigCanvas, private readonly gl: WebGL2RenderingContext, colors: ImageBitmap, relief: ImageBitmap) {
    this.leafProgram = this.link(LEAF_VERTEX, LEAF_FRAGMENT);
    this.stemProgram = this.link(STEM_VERTEX, STEM_FRAGMENT);
    this.leafGrid = this.grid(this.leafProgram, COLUMNS, ROWS, (x, y) => [x * 2 - 1, y]);
    this.stemGrid = this.grid(this.stemProgram, SIDES, RINGS, (x, y) => [x, y]);
    this.picture(0, colors);
    this.picture(1, relief);
    this.shadowTarget = this.shadowMap(2);
    this.sunView = this.fromSun();
  }

  /** `foot` is where the stem stands on the screen and `height` how tall it grows, in pixels. */
  resize(width: number, height: number, ratio: number, foot: readonly [number, number], grown: number): void {
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
    this.frame = { width, height, unit: grown, footX: foot[0], footY: foot[1] };
  }

  /** Gives the picture's memory back while nothing is shown. */
  rest(): void { this.canvas.width = 1; this.canvas.height = 1; }

  draw({ time, grown, wind }: SprigMoment): void {
    const { gl } = this;
    const spin = -0.5 + time * 0.2;
    const sway: [number, number] = [0.018 * Math.sin(time * 0.9) + wind * wind * 0.5, 0.012 * Math.sin(time * 0.7 + 1)];
    const phase = grown * 1.32;
    const stem = [Math.min(1, phase), mix(0.55, 1, clamp(phase)) * clamp(1 - wind * 3.2), spin, 0];

    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (wind === 0) this.plant(this.sunView, true, time, phase, spin, sway, wind, stem);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const view = this.camera();
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    this.plant(view, false, time, phase, spin, sway, wind, stem);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }

  private plant(view: Float32Array, isShadow: boolean, time: number, phase: number, spin: number, sway: [number, number], wind: number, stem: number[]): void {
    const { gl } = this;
    if (stem[1] > 0) {
      this.use(this.stemProgram, view);
      gl.uniform4fv(this.at('stem'), stem);
      gl.uniform2fv(this.at('sway'), sway);
      gl.uniform1i(this.at('isShadow'), isShadow ? 1 : 0);
      gl.bindVertexArray(this.stemGrid);
      gl.drawArrays(gl.TRIANGLES, 0, SIDES * RINGS * 6);
    }
    this.use(this.leafProgram, view);
    gl.uniform1i(this.at('isShadow'), isShadow ? 1 : 0);
    gl.bindVertexArray(this.leafGrid);
    LEAVES.forEach((plan, index) => {
      // A bud is a small closed leaf that stands up along the stem; it lengthens, opens and leans out.
      const age = (phase - plan.node * 0.94) / 0.36;
      if (age <= 0) return;
      const open = ease(age);
      const size = plan.length * mix(0.06, 1, ease(age * 0.92));
      const gone = Math.max(0, wind - (1 - plan.node) * 0.16 - (index % 3) * 0.03);
      const flutter = Math.sin(time * 1.7 + index * 1.9) * 0.035;
      const lift = gone * gone;
      const around = plan.around + spin + gone * (index % 2 ? 2.2 : -1.8);
      const above = mix(1.45, plan.above, open) + flutter + gone * (1.4 + (index % 4) * 0.5);
      const foot = stemAt(Math.min(plan.node, phase), spin, sway);
      const place = [
        foot[0] + lift * (2.6 + (index * 1.7) % 3.4),
        foot[1] + lift * (1.7 - (index * 0.9) % 2.9) + gone * 0.3,
        foot[2] + lift * ((index * 1.3) % 3.4 - 0.8),
      ];
      this.blade(place, axes(around, above, plan.twist + flutter * 0.8 + gone * (index % 2 ? 3 : -2.6)), size,
        mix(-0.5, plan.droop, open) + flutter, mix(1.42, 0.24, open), plan.kind);
    });
    if (wind > 0) this.gust(wind);
  }

  /** The gust that carries the plant off: leaves cross the whole screen from left to right. */
  private gust(wind: number): void {
    const { width, height, unit: size, footY } = this.frame;
    const [half, tall, low] = [width / size / 2, height / size, (footY - height) / size];
    GUST.forEach(({ late, high, near, length, turn, kind }) => {
      const way = (wind - late) / GUST_SECONDS;
      if (way <= 0 || way >= 1.25) return;
      const place = [-half - 0.7 + way * (2 * half + 1.6), low + tall * (high * 1.1 + 0.12 * Math.sin(way * 4 + turn)), near];
      this.blade(place, axes(turn + way * 2.4, 0.9 - way * 1.5 + Math.sin(turn), turn + way * 3.2), length, 0.8 * Math.sin(way * 5 + turn), 0.3, kind);
    });
  }

  private blade(place: number[], turn: number[], length: number, droop: number, fold: number, kind: number): void {
    const { gl } = this;
    gl.uniform3fv(this.at('place'), place);
    gl.uniformMatrix3fv(this.at('turn'), false, turn);
    gl.uniform4f(this.at('shape'), length, droop, fold, kind);
    gl.drawArrays(gl.TRIANGLES, 0, COLUMNS * ROWS * 6);
  }

  private camera(): Float32Array {
    const { width, height, unit: size, footX, footY } = this.frame;
    const [c, s] = [Math.cos(CAMERA_TILT), Math.sin(CAMERA_TILT)];
    const [x, y] = [(2 * footX) / width - 1, 1 - (2 * footY) / height];
    const [sx, sy] = [(2 * size) / width, (2 * size) / height];
    // Looking down a little: up' = c·y - s·z, near = s·y + c·z, and w grows with the distance.
    const w = [0, -s / CAMERA_AWAY, -c / CAMERA_AWAY];
    return new Float32Array([
      sx, 0, 0, 0,
      x * w[1], sy * c + y * w[1], -0.2 * s, w[1],
      x * w[2], -sy * s + y * w[2], -0.2 * c, w[2],
      x, y, 0, 1,
    ]);
  }

  private fromSun(): Float32Array {
    const right = unit(cross([0, 1, 0], SUN));
    const up = cross(SUN, right);
    const reach = 0.86;
    const row = (axis: Vec, sign = 1) => axis.map((value) => (sign * value) / reach);
    const [r, u, f] = [row(right), row(up), row(SUN, -1)];
    const middle = [0, 0.52, 0];
    const shift = (axis: number[]) => -(axis[0] * middle[0] + axis[1] * middle[1] + axis[2] * middle[2]);
    return new Float32Array([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, shift(r), shift(u), shift(f), 1]);
  }

  private use(program: WebGLProgram, view: Float32Array): void {
    const { gl } = this;
    this.current = program;
    gl.useProgram(program);
    gl.uniformMatrix4fv(this.at('view'), false, view);
    gl.uniformMatrix4fv(this.at('sunView'), false, this.sunView);
    gl.uniform3fv(this.at('sun'), SUN);
    gl.uniform3f(this.at('eye'), 0, Math.sin(CAMERA_TILT) * CAMERA_AWAY + 0.5, Math.cos(CAMERA_TILT) * CAMERA_AWAY);
    gl.uniform1i(this.at('colors'), 0);
    gl.uniform1i(this.at('relief'), 1);
    // The shadow map cannot be read while it is being drawn: an unused unit stands in for it.
    gl.uniform1i(this.at('shadows'), view === this.sunView ? 3 : 2);
  }

  private current: WebGLProgram | null = null;

  private at(name: string): WebGLUniformLocation | null {
    const program = this.current as WebGLProgram;
    const known = this.places.get(program) ?? new Map<string, WebGLUniformLocation | null>();
    this.places.set(program, known);
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name) ?? null;
  }

  private link(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('no shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    return program;
  }

  private grid(program: WebGLProgram, columns: number, rows: number, point: (x: number, y: number) => [number, number]): WebGLVertexArrayObject {
    const { gl } = this;
    const points: number[] = [];
    const add = (column: number, row: number) => points.push(...point(column / columns, row / rows));
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        add(column, row); add(column + 1, row); add(column, row + 1);
        add(column, row + 1); add(column + 1, row); add(column + 1, row + 1);
      }
    }
    const grid = gl.createVertexArray();
    gl.bindVertexArray(grid);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, 'grid');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    return grid;
  }

  private picture(unitNumber: number, image: ImageBitmap): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unitNumber);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  private shadowMap(unitNumber: number): WebGLFramebuffer {
    const { gl } = this;
    const make = (textureUnit: number, size: number) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + textureUnit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    };
    make(unitNumber + 1, 1);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, make(unitNumber, SHADOW_SIZE), 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return target;
  }
}
