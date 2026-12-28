/**
 * DetoxRunnerGame — Chrome-dino-inspired canvas runner for the DYH thank-you page.
 *
 * Design goals & guarantees (see plan Rev 3):
 *  - Frame-rate independent physics (deltaTime, px/sec) — consistent on 60/120 Hz.
 *  - DPR-scaled canvas (sharp on Retina + 4K).
 *  - Single fixed jump; no double-jump, no variable height.
 *  - AABB collision with HITBOX_SCALE shrink (fair play on padded emoji glyphs).
 *  - Day progression every 100m drives visual state (greyscale → color → glow)
 *    and obstacle roster (coffee → soda → pizza → donuts → stress → burgers).
 *  - Pure canvas; zero game-engine dependencies.
 *  - Game state in refs — parent re-renders won't reset the run.
 *  - visibilitychange pauses the loop; resumes cleanly with no score drift.
 *  - aria-live region narrates milestones for screen readers.
 *
 * This component is lazy-loaded from DetoxRunnerCard so unengaged users don't
 * pay the bundle cost.
 */
import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

// ─────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────

export interface GameEndPayload {
  distanceMeters: number;
  dayReached: number;
  isPersonalBest: boolean;
  secondsPlayed: number;
}

interface DetoxRunnerGameProps {
  /** Called when player collides. Payload has `isPersonalBest` already resolved. */
  onGameEnd: (payload: GameEndPayload) => void;
  /** Called when a new day milestone is reached (for aria-live + optional analytics). */
  onDayReached?: (day: number) => void;
  /** Auto-start on mount (from parent Start button). */
  autoStart: boolean;
  /** Previous personal best (meters) — used to compute isPersonalBest. */
  personalBest: number;
}

interface Obstacle {
  id: number;
  /** World x-coordinate (game-world space, not canvas pixels). */
  x: number;
  /** World y-coordinate (ground-relative). */
  y: number;
  /** Width in world units. */
  w: number;
  /** Height in world units. */
  h: number;
  /** Emoji to render. */
  glyph: string;
  /** True if obstacle floats mid-air (must be jumped UNDER — not implemented in v1; all obstacles are ground-level). */
  flying: boolean;
}

// ─────────────────────────────────────────────────────────────────────────
// Constants (physics in px/sec, world units)
// ─────────────────────────────────────────────────────────────────────────

const WORLD_WIDTH = 720;   // logical canvas width (scales to container)
const WORLD_HEIGHT = 240;  // logical canvas height
const GROUND_Y = 200;      // y-coord of ground line (from top)
const CHAR_SIZE = 42;      // character hitbox size (visual may be smaller, bottom-anchored)
const OBSTACLE_SIZE = 32;  // obstacle emoji render size
const HITBOX_SCALE = 0.65; // shrink hitbox to this fraction of rendered size

// Procedural character — miniature person that grows and brightens Day 1 → Day 7.
const CHAR_MIN_SIZE = 28;   // Day 1 visual height in world units (inside 42px hitbox)
const CHAR_MAX_SIZE = 40;   // Day 7 visual height
const RUN_CYCLE_PX = 60;    // world units per run-cycle frame swap (~5-9 Hz gait)
const TILT_MAX_DEG = 6;     // Day 1 clockwise hunch (forward lean), 0 by Day 7

// Chibi proportions as fractions of total visual height S
const HEAD_RADIUS_FRAC = 0.18;
const TORSO_HEIGHT_FRAC = 0.32;
const TORSO_WIDTH_FRAC = 0.28;
const LEG_HEIGHT_FRAC = 0.32;
const LEG_WIDTH_FRAC = 0.10;
const ARM_LENGTH_FRAC = 0.28;
const ARM_WIDTH_FRAC = 0.08;

// Color anchors (Day 1 → Day 7 transformation arc)
const SHIRT_D1 = '#4B5563';   // dark slate — readable on cream sky
const SHIRT_D7 = '#2D8B6F';   // brand green
const SKIN_D1 = '#B8B8B8';    // ashen grey
const SKIN_D7 = '#F2D4AC';    // healthy peach
const PANTS_D1 = '#1F2937';   // near-black cool
const PANTS_D7 = '#374151';   // warmer dark slate

const GRAVITY = 1800;        // px/sec²
const JUMP_VELOCITY = -620;  // px/sec (negative = up)
const BASE_SPEED = 280;      // px/sec starting speed
const SPEED_RAMP = 4;        // px/sec gained per second of play
const SPEED_CAP = 560;       // max px/sec

const DAY_DISTANCE_M = 100;     // every 100m = next day
const METERS_PER_PX = 0.1;      // 10px travelled = 1 meter displayed
const MIN_OBSTACLE_GAP_PX = 240; // min horizontal spacing between obstacles (world units)
const MAX_OBSTACLE_GAP_PX = 520; // max gap

// Emoji font stack — best native emoji on each OS.
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

// Obstacle glyph pool by day (cumulative — higher days inherit earlier toxins).
const OBSTACLES_BY_DAY: Record<number, string[]> = {
  1: ['☕'],
  2: ['☕', '🥤'],
  3: ['☕', '🥤', '🍕'],
  4: ['☕', '🥤', '🍕', '🍩'],
  5: ['🥤', '🍕', '🍩', '⛈️'],
  6: ['🍕', '🍩', '⛈️', '🍔'],
  7: ['🍩', '⛈️', '🍔', '🍺'],
};

function obstaclePoolForDay(day: number): string[] {
  const d = Math.max(1, Math.min(7, day));
  return OBSTACLES_BY_DAY[d] ?? OBSTACLES_BY_DAY[7];
}

// Sky gradient per day (dawn → morning → noon → dusk → sunrise).
const SKY_TOP_BY_DAY: Record<number, string> = {
  1: '#F5F3E7', // dawn, dim
  2: '#F0F1E0', // morning
  3: '#E8EFDC', // mid-morning
  4: '#E1EDD4', // noon
  5: '#E9E1D0', // afternoon
  6: '#F2DBC4', // golden hour starts
  7: '#FAD5A5', // sunrise / Day-7 glow
};
const SKY_BOTTOM_BY_DAY: Record<number, string> = {
  1: '#FFFFFF',
  2: '#FFFFFF',
  3: '#FFFFFF',
  4: '#FFFFFF',
  5: '#FFFDF5',
  6: '#FFF6E4',
  7: '#FFEBC7',
};

const DAY_LABELS: Record<number, string> = {
  1: 'DAY 1 · hydration kicks in',
  2: 'DAY 2 · your liver wakes up',
  3: 'DAY 3 · gut begins to reset',
  4: 'DAY 4 · inflammation easing',
  5: 'DAY 5 · energy rebuilding',
  6: 'DAY 6 · clarity arriving',
  7: 'DAY 7 · golden finish',
};

// ─────────────────────────────────────────────────────────────────────────
// Utility: AABB collision with hitbox shrink
// ─────────────────────────────────────────────────────────────────────────

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function shrunkBox(b: Box, scale: number): Box {
  const w = b.w * scale;
  const h = b.h * scale;
  return {
    x: b.x + (b.w - w) / 2,
    y: b.y + (b.h - h) / 2,
    w,
    h,
  };
}

function intersects(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Emoji sprite cache.
//
// Safari (all recent versions tested, incl. Safari 17+ incognito) silently
// drops `ctx.fillText(emoji)` on the main game canvas — apparently because
// the canvas has been painted to with gradients, rects, and strokes before
// the first text call, and Safari's Color Emoji renderer refuses to paint
// in that context state. textBaseline, Math.round on the font size, and
// priming fillText calls all failed to fix it.
//
// Workaround: render each emoji glyph ONCE to a fresh offscreen canvas
// (clean state, no prior drawing) and then drawImage the cached bitmap onto
// the main canvas each frame. drawImage is a pure pixel copy with no font
// resolution — works consistently across all browsers.
//
// Keyed by "{glyph}|{pxSize}" so different canvas scales (resize, DPR swap)
// each get their own sprite. Memory is bounded: ~8 glyphs × ~2 sizes × 128²
// px × 4 bytes ≈ 1 MB worst case.
// ─────────────────────────────────────────────────────────────────────────

const EMOJI_SPRITE_PAD = 4; // px of padding around the glyph on each side
const emojiSpriteCache = new Map<string, HTMLCanvasElement>();

function getEmojiSprite(glyph: string, pxSize: number): HTMLCanvasElement | null {
  const key = `${glyph}|${pxSize}`;
  const cached = emojiSpriteCache.get(key);
  if (cached) return cached;

  const sprite = document.createElement('canvas');
  sprite.width = pxSize + EMOJI_SPRITE_PAD * 2;
  sprite.height = pxSize + EMOJI_SPRITE_PAD * 2;
  const sctx = sprite.getContext('2d');
  if (!sctx) return null;
  sctx.font = `${pxSize}px ${EMOJI_FONT}`;
  sctx.textBaseline = 'top';
  sctx.textAlign = 'start';
  sctx.fillText(glyph, EMOJI_SPRITE_PAD, EMOJI_SPRITE_PAD);
  emojiSpriteCache.set(key, sprite);
  return sprite;
}

// ─────────────────────────────────────────────────────────────────────────
// Character drawing helpers — procedural "miniature person" whose size,
// color, posture, glow, and facial expression interpolate from Day 1 to
// Day 7 as a visual metaphor for the detox transformation arc.
// ─────────────────────────────────────────────────────────────────────────

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(c1: string, c2: string, t: number): string {
  const parse = (s: string): [number, number, number] => [
    parseInt(s.slice(1, 3), 16),
    parseInt(s.slice(3, 5), 16),
    parseInt(s.slice(5, 7), 16),
  ];
  const [r1, g1, b1] = parse(c1);
  const [r2, g2, b2] = parse(c2);
  const toHex = (n: number): string =>
    Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return `#${toHex(lerp(r1, r2, t))}${toHex(lerp(g1, g2, t))}${toHex(lerp(b1, b2, t))}`;
}

// Draws a rect rotated around the top-center of its local frame (joint pivot).
function drawRotatedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleRad: number,
): void {
  ctx.save();
  ctx.translate(x + w / 2, y);
  ctx.rotate(angleRad);
  ctx.fillRect(-w / 2, 0, w, h);
  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  feetX: number,
  feetY: number,
  groundPxY: number,
  day: number,
  runFrame: 0 | 1,
  isJumping: boolean,
  uniScale: number,
): void {
  const progress = Math.max(0, Math.min(1, (day - 1) / 6));
  // Colors transition slightly ahead of size — full color by mid-Day 6
  const colorProgress = Math.min(1, progress * 1.2);
  const size = lerp(CHAR_MIN_SIZE, CHAR_MAX_SIZE, progress) * uniScale;
  const shirt = lerpHex(SHIRT_D1, SHIRT_D7, colorProgress);
  const skin = lerpHex(SKIN_D1, SKIN_D7, colorProgress);
  const pants = lerpHex(PANTS_D1, PANTS_D7, colorProgress);
  const tiltRad = (lerp(TILT_MAX_DEG, 0, progress) * Math.PI) / 180;
  const glowFactor = Math.max(0, Math.min(1, (day - 4) / 3));
  const hasSmile = day >= 6;

  // Ground shadow (stays on the ground line even while airborne)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(feetX, groundPxY, size * 0.32, size * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm amber glow halo (Day 5+)
  if (glowFactor > 0) {
    const haloR = size * 1.4;
    const haloCy = feetY - size * 0.5;
    const halo = ctx.createRadialGradient(feetX, haloCy, 0, feetX, haloCy, haloR);
    halo.addColorStop(0, `rgba(255, 215, 130, ${0.55 * glowFactor})`);
    halo.addColorStop(1, 'rgba(255, 215, 130, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(feetX - haloR, haloCy - haloR, haloR * 2, haloR * 2);
  }

  // Body: rotate the whole figure around feet for posture tilt
  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.rotate(tiltRad);

  const legH = size * LEG_HEIGHT_FRAC;
  const torsoH = size * TORSO_HEIGHT_FRAC;
  const torsoW = size * TORSO_WIDTH_FRAC;
  const headR = size * HEAD_RADIUS_FRAC;
  const legW = size * LEG_WIDTH_FRAC;
  const armW = size * ARM_WIDTH_FRAC;
  const armL = size * ARM_LENGTH_FRAC;

  const legOffsetX = torsoW * 0.18;
  const legTopY = -legH;
  const shoulderY = -legH - torsoH + torsoH * 0.1;

  // Legs + arms — run cycle or jump pose
  ctx.fillStyle = pants;
  if (isJumping) {
    // Both legs forward-tucked (+25°), both arms swept back (-30°) — leap pose
    drawRotatedRect(ctx, -legOffsetX - legW / 2, legTopY, legW, legH, (Math.PI * 25) / 180);
    drawRotatedRect(ctx,  legOffsetX - legW / 2, legTopY, legW, legH, (Math.PI * 25) / 180);
    ctx.fillStyle = shirt;
    drawRotatedRect(ctx, -torsoW / 2 - armW, shoulderY, armW, armL, (-Math.PI * 30) / 180);
    drawRotatedRect(ctx,  torsoW / 2,        shoulderY, armW, armL, (-Math.PI * 30) / 180);
  } else if (runFrame === 0) {
    // Back-side leg back, front-side leg forward; arms counter-swing
    drawRotatedRect(ctx, -legOffsetX - legW / 2, legTopY, legW, legH, (-Math.PI * 18) / 180);
    drawRotatedRect(ctx,  legOffsetX - legW / 2, legTopY, legW, legH, ( Math.PI * 18) / 180);
    ctx.fillStyle = shirt;
    drawRotatedRect(ctx, -torsoW / 2 - armW, shoulderY, armW, armL, ( Math.PI * 22) / 180);
    drawRotatedRect(ctx,  torsoW / 2,        shoulderY, armW, armL, (-Math.PI * 22) / 180);
  } else {
    drawRotatedRect(ctx, -legOffsetX - legW / 2, legTopY, legW, legH, ( Math.PI * 18) / 180);
    drawRotatedRect(ctx,  legOffsetX - legW / 2, legTopY, legW, legH, (-Math.PI * 18) / 180);
    ctx.fillStyle = shirt;
    drawRotatedRect(ctx, -torsoW / 2 - armW, shoulderY, armW, armL, (-Math.PI * 22) / 180);
    drawRotatedRect(ctx,  torsoW / 2,        shoulderY, armW, armL, ( Math.PI * 22) / 180);
  }

  // Torso (on top of legs/arms at shoulder junction)
  ctx.fillStyle = shirt;
  ctx.fillRect(-torsoW / 2, -legH - torsoH, torsoW, torsoH);

  // Head
  const headCy = -legH - torsoH - headR;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, headCy, headR, 0, Math.PI * 2);
  ctx.fill();

  // Smile (Day 6+)
  if (hasSmile) {
    ctx.strokeStyle = '#1A2F35';
    ctx.lineWidth = Math.max(1, 1.3 * uniScale);
    ctx.beginPath();
    ctx.arc(0, headCy + headR * 0.2, headR * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────

export const DetoxRunnerGame: React.FC<DetoxRunnerGameProps> = ({
  onGameEnd,
  onDayReached,
  autoStart,
  personalBest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  // Announcement for screen readers — debounced to milestones only.
  const [announcement, setAnnouncement] = useState<string>('');

  // Mutable refs — state that must persist across re-renders + not trigger them.
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const gameOverRef = useRef<boolean>(false);
  const lastDayAnnouncedRef = useRef<number>(0);

  // Game world state — one object, mutated in place inside RAF for GC friendliness.
  const stateRef = useRef({
    distancePx: 0,
    speed: BASE_SPEED,
    day: 1,
    charY: GROUND_Y - CHAR_SIZE,
    charVy: 0,
    charJumping: false,
    obstacles: [] as Obstacle[],
    nextObstacleX: 600, // world-x at which next obstacle spawns
    obstacleIdCounter: 0,
    dayBannerShownUntil: 0, // ms timestamp; banner fades after this
    dayBannerText: '',
  });

  // DPR-safe resize handler. Keeps logical world dimensions stable.
  const resizeCanvas = (): void => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = container.clientWidth;
    const cssHeight = Math.round((cssWidth * WORLD_HEIGHT) / WORLD_WIDTH);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
  };

  // Handle a jump request (tap / space / arrow-up). Idempotent per air-time.
  const tryJump = (): void => {
    const s = stateRef.current;
    if (gameOverRef.current) return;
    if (s.charJumping) return;
    s.charJumping = true;
    s.charVy = JUMP_VELOCITY;
  };

  // Spawn a new obstacle in world space beyond the right edge.
  const spawnObstacle = (): void => {
    const s = stateRef.current;
    const pool = obstaclePoolForDay(s.day);
    const glyph = pool[Math.floor(Math.random() * pool.length)];
    s.obstacleIdCounter += 1;
    s.obstacles.push({
      id: s.obstacleIdCounter,
      x: s.nextObstacleX,
      y: GROUND_Y - OBSTACLE_SIZE,
      w: OBSTACLE_SIZE,
      h: OBSTACLE_SIZE,
      glyph,
      flying: false,
    });
    const gap = MIN_OBSTACLE_GAP_PX + Math.random() * (MAX_OBSTACLE_GAP_PX - MIN_OBSTACLE_GAP_PX);
    s.nextObstacleX += gap;
  };

  // Draw one frame. Accepts the DPR-aware ctx. Everything in world units; scale once here.
  const draw = (ctx: CanvasRenderingContext2D): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = stateRef.current;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;
    const scaleX = cssW / WORLD_WIDTH;
    const scaleY = cssH / WORLD_HEIGHT;

    // Background (sky gradient per day)
    const skyTop = SKY_TOP_BY_DAY[Math.min(s.day, 7)] ?? SKY_TOP_BY_DAY[1];
    const skyBottom = SKY_BOTTOM_BY_DAY[Math.min(s.day, 7)] ?? SKY_BOTTOM_BY_DAY[1];
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, skyTop);
    grad.addColorStop(1, skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground line
    ctx.strokeStyle = '#1A2F35';
    ctx.lineWidth = 1 * dpr;
    ctx.setLineDash([6 * dpr, 8 * dpr]);
    ctx.beginPath();
    const groundPx = GROUND_Y * scaleY * dpr;
    ctx.moveTo(0, groundPx);
    ctx.lineTo(canvas.width, groundPx);
    ctx.stroke();
    ctx.setLineDash([]);

    // Obstacles — drawn from cached offscreen emoji sprites (see comment on
    // getEmojiSprite above: Safari silently drops fillText(emoji) on the main
    // canvas once it's been painted to with gradients/rects). drawImage is
    // pure pixel copy, so this works on all browsers.
    const obstacleFontSize = Math.round(OBSTACLE_SIZE * Math.min(scaleX, scaleY) * dpr);
    for (const o of s.obstacles) {
      const px = (o.x - s.distancePx) * scaleX * dpr;
      // Cull off-screen obstacles (save a drawImage call)
      if (px < -OBSTACLE_SIZE * scaleX * dpr) continue;
      if (px > canvas.width) continue;
      const py = o.y * scaleY * dpr;
      const sprite = getEmojiSprite(o.glyph, obstacleFontSize);
      if (sprite) {
        // Shift by -EMOJI_SPRITE_PAD so the glyph's top-left lands at (px, py)
        ctx.drawImage(sprite, px - EMOJI_SPRITE_PAD, py - EMOJI_SPRITE_PAD);
      }
    }

    // Character — procedural miniature person. Grows + brightens Day 1 → Day 7,
    // with run cycle derived from distance travelled (frame-rate independent).
    const charX = WORLD_WIDTH * 0.18;
    const charPxX = charX * scaleX * dpr;
    const charPxY = s.charY * scaleY * dpr;
    const charCenterX = charPxX + (CHAR_SIZE / 2) * scaleX * dpr;
    const feetY = charPxY + CHAR_SIZE * scaleY * dpr;
    const uniScale = Math.min(scaleX, scaleY) * dpr;
    const runFrame = (Math.floor(s.distancePx / RUN_CYCLE_PX) % 2) as 0 | 1;
    drawCharacter(
      ctx,
      charCenterX,
      feetY,
      groundPx,
      s.day,
      runFrame,
      s.charJumping,
      uniScale,
    );

    // Day banner (fades)
    const now = performance.now();
    if (now < s.dayBannerShownUntil) {
      const ageMs = 1200 - (s.dayBannerShownUntil - now);
      const alpha = Math.max(0, Math.min(1, ageMs < 300 ? ageMs / 300 : 1 - (ageMs - 300) / 900));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#1A2F35';
      ctx.font = `600 ${18 * Math.min(scaleX, scaleY) * dpr}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(s.dayBannerText, canvas.width / 2, 40 * dpr);
      ctx.restore();
      ctx.textAlign = 'start';
    }

    // Score HUD
    const m = Math.floor(s.distancePx * METERS_PER_PX);
    ctx.fillStyle = 'rgba(26, 47, 53, 0.6)';
    ctx.font = `500 ${13 * Math.min(scaleX, scaleY) * dpr}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'right';
    const scoreText = personalBest > 0
      ? `${m}m  ·  best ${personalBest}m`
      : `${m}m`;
    ctx.fillText(scoreText, canvas.width - 10 * dpr, 12 * dpr);
    ctx.textAlign = 'start';
  };

  // End the game. Computes personal best, notifies parent.
  const endGame = (): void => {
    if (gameOverRef.current) return;
    gameOverRef.current = true;
    const s = stateRef.current;
    const meters = Math.floor(s.distancePx * METERS_PER_PX);
    const day = Math.max(1, Math.min(7, s.day));
    const isPersonalBest = meters > personalBest;
    const secondsPlayed = (performance.now() - startedAtRef.current) / 1000;
    setAnnouncement(
      `Game over. You reached Day ${day}, ${meters} meters.${isPersonalBest ? ' New personal best!' : ''}`
    );
    onGameEnd({
      distanceMeters: meters,
      dayReached: day,
      isPersonalBest,
      secondsPlayed,
    });
  };

  // RAF-driven tick. All mutation in refs.
  const tick = (now: number): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (gameOverRef.current) {
      rafIdRef.current = null;
      return;
    }

    if (pausedRef.current) {
      // When paused, just idle — re-arm next frame with a fresh delta.
      lastFrameTimeRef.current = now;
      rafIdRef.current = requestAnimationFrame(tick);
      return;
    }

    if (!lastFrameTimeRef.current) lastFrameTimeRef.current = now;
    // Clamp delta to 100ms to survive tab-switch hiccups without physics explosion.
    const dtMs = Math.min(100, now - lastFrameTimeRef.current);
    const dt = dtMs / 1000;
    lastFrameTimeRef.current = now;

    const s = stateRef.current;

    // Speed ramp (per second)
    s.speed = Math.min(SPEED_CAP, s.speed + SPEED_RAMP * dt);

    // Distance advance
    s.distancePx += s.speed * dt;

    // Day progression
    const meters = s.distancePx * METERS_PER_PX;
    const computedDay = Math.max(1, Math.floor(meters / DAY_DISTANCE_M) + 1);
    if (computedDay !== s.day && computedDay <= 7) {
      s.day = computedDay;
      s.dayBannerText = DAY_LABELS[s.day] ?? `DAY ${s.day}`;
      s.dayBannerShownUntil = performance.now() + 1200;
      if (s.day !== lastDayAnnouncedRef.current) {
        lastDayAnnouncedRef.current = s.day;
        setAnnouncement(`Day ${s.day} reached`);
        onDayReached?.(s.day);
      }
    } else if (computedDay > 7 && s.day !== 7) {
      s.day = 7;
    }

    // Character physics
    if (s.charJumping) {
      s.charVy += GRAVITY * dt;
      s.charY += s.charVy * dt;
      const floor = GROUND_Y - CHAR_SIZE;
      if (s.charY >= floor) {
        s.charY = floor;
        s.charVy = 0;
        s.charJumping = false;
      }
    }

    // Spawn obstacles as the world scrolls. Spawn when nextObstacleX < distancePx + WORLD_WIDTH + 100.
    while (s.nextObstacleX - s.distancePx < WORLD_WIDTH + 80) {
      spawnObstacle();
    }

    // Cull offscreen obstacles on the left
    s.obstacles = s.obstacles.filter(o => o.x - s.distancePx > -OBSTACLE_SIZE * 2);

    // Collision — character world box
    const charBoxWorld: Box = {
      x: (WORLD_WIDTH * 0.18),
      y: s.charY,
      w: CHAR_SIZE,
      h: CHAR_SIZE,
    };
    const charHit = shrunkBox(charBoxWorld, HITBOX_SCALE);
    for (const o of s.obstacles) {
      const oWorld: Box = { x: o.x - s.distancePx, y: o.y, w: o.w, h: o.h };
      const oHit = shrunkBox(oWorld, HITBOX_SCALE);
      if (intersects(charHit, oHit)) {
        endGame();
        return;
      }
    }

    draw(ctx);
    rafIdRef.current = requestAnimationFrame(tick);
  };

  // ─── Lifecycle ─────────────────────────────────────────────────────
  useEffect(() => {
    // Size + observe for resizes.
    resizeCanvas();
    const ro = new ResizeObserver(() => resizeCanvas());
    if (containerRef.current) ro.observe(containerRef.current);

    // Tap / click on canvas = jump.
    const canvas = canvasRef.current;
    const onTap = (e: Event) => {
      e.preventDefault();
      tryJump();
    };
    canvas?.addEventListener('pointerdown', onTap, { passive: false });

    // Keyboard — Space / ArrowUp = jump. preventDefault so page doesn't scroll.
    const onKey = (e: KeyboardEvent) => {
      if (gameOverRef.current) return;
      if (e.key === ' ' || e.code === 'Space' || e.key === 'ArrowUp') {
        e.preventDefault();
        tryJump();
      }
    };
    window.addEventListener('keydown', onKey);

    // Tab hide/show → pause/resume.
    const onVis = () => {
      pausedRef.current = document.hidden;
      if (!document.hidden) {
        // Reset frame delta so we don't get a giant leap.
        lastFrameTimeRef.current = 0;
      }
    };
    document.addEventListener('visibilitychange', onVis);

    if (autoStart && !prefersReducedMotion) {
      startedAtRef.current = performance.now();
      lastFrameTimeRef.current = 0;
      rafIdRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      canvas?.removeEventListener('pointerdown', onTap);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, prefersReducedMotion]);

  if (prefersReducedMotion) {
    // Poster-only path. Parent's Card can offer an explicit Play-anyway button
    // which will remount this component with `autoStart=true` via a key change.
    return (
      <div
        ref={containerRef}
        className="flex min-h-[180px] w-full items-center justify-center rounded-xl bg-gradient-to-br from-brand-primaryLight to-white p-6 text-center dark:from-dark-primaryLight dark:to-dark-card"
      >
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Your system is set to reduced motion, so the game is paused. Use the button above to play anyway.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <canvas
        ref={canvasRef}
        role="application"
        aria-label="Detox Runner game. Tap or press space to jump. Survive to Day 7."
        className="block w-full rounded-xl shadow-sm"
        style={{ touchAction: 'none' }}
      />
      {/* Visually hidden screen-reader narration */}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
};

export default DetoxRunnerGame;
