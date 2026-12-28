// Colour audit of an imported HTML design: off-brand warm hues (tan, sand, beige, khaki, terracotta) and
// colour/background pairs under 4.5:1. Plain string processing with no DOM, so node tests can run it.
// It advises only; nothing here blocks publishing.
export interface Rgba { r: number; g: number; b: number; a: number }
export interface OffBrandColour { colour: string; where: string; suggestion: string }
export interface LowContrastPair { foreground: string; background: string; ratio: number; where: string; suggestion: string }
export interface DesignColourReport { offBrand: OffBrandColour[]; lowContrast: LowContrastPair[] }

const SUGGEST = { text: '#1F6B55 (text and buttons)', page: '#F7FAF8 (page)', tint: '#E8F5F0 (tints)', line: '#D5E6DE (lines)', accent: '#E8B44D (accents only)' };
// The brand gold and cream sit inside the "tan" hue range, so the palette itself is exempt.
const BRAND = ['#2D8B6F', '#1F6B55', '#174F40', '#E8F5F0', '#E8B44D', '#FFF8E7', '#1A2F35', '#5F7A7D', '#4E6266', '#F7FAF8', '#D5E6DE', '#FFFFFF'];
const LINE_PROPS = /^(border|outline|box-shadow|text-decoration|column-rule|stroke)/;
const COLOUR_PROPS = /^(color|fill|caret-color|background|border|outline|box-shadow|text-decoration|column-rule|stroke)/;
const COLOUR_TOKEN = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|\b(?:white|black)\b/gi;

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)].map(value => Math.round(value * 255)) as [number, number, number];
}
function rgbToHsl({ r, g, b }: Rgba): [number, number, number] {
  const [red, green, blue] = [r, g, b].map(value => value / 255), max = Math.max(red, green, blue), min = Math.min(red, green, blue);
  const l = (max + min) / 2, d = max - min, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = !d ? 0 : max === red ? ((green - blue) / d) % 6 : max === green ? (blue - red) / d + 2 : (red - green) / d + 4;
  h *= 60; if (h < 0) h += 360;
  return [h, s * 100, l * 100];
}
export function parseColour(value: string): Rgba | null {
  const text = value.trim().toLowerCase();
  if (text === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (text === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  const hex = text.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map(digit => digit + digit).join('') : hex;
    const channel = (index: number) => parseInt(full.slice(index, index + 2), 16);
    return { r: channel(0), g: channel(2), b: channel(4), a: full.length === 8 ? Math.round((channel(6) / 255) * 100) / 100 : 1 };
  }
  const call = text.match(/^(rgba?|hsla?)\(([^)]*)\)$/);
  if (!call) return null;
  const parts = call[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const a = parts[3] === undefined ? 1 : parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
  const [r, g, b] = call[1].startsWith('rgb')
    ? parts.slice(0, 3).map(part => Math.round(part.endsWith('%') ? parseFloat(part) * 2.55 : parseFloat(part)))
    : hslToRgb(parseFloat(parts[0]), parseFloat(parts[1]) / 100, parseFloat(parts[2]) / 100);
  return [r, g, b, a].some(Number.isNaN) ? null : { r, g, b, a };
}
const toHex = ({ r, g, b }: Rgba) => `#${[r, g, b].map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
function luminance({ r, g, b }: Rgba): number {
  const [red, green, blue] = [r, g, b].map(value => { value /= 255; return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
export function contrastRatio(one: Rgba, two: Rgba): number {
  const [light, dark] = [luminance(one), luminance(two)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
function isOffBrand(colour: Rgba): boolean {
  if (BRAND.some(hex => { const brand = parseColour(hex)!; return Math.abs(brand.r - colour.r) <= 4 && Math.abs(brand.g - colour.g) <= 4 && Math.abs(brand.b - colour.b) <= 4; })) return false;
  const [h, s, l] = rgbToHsl(colour);
  const sand = h >= 15 && h <= 50 && s > 15 && l > 55, terracotta = h >= 10 && h <= 25 && s > 40 && l >= 35 && l <= 60;
  return sand || terracotta;
}
function suggestion(property: string, colour: Rgba): string {
  const lightness = rgbToHsl(colour)[2];
  if (property.startsWith('--')) {
    if (/line|border|rule|divider|stroke/.test(property)) return SUGGEST.line;
    if (/gold|accent|highlight/.test(property)) return SUGGEST.accent;
  } else if (LINE_PROPS.test(property)) return SUGGEST.line;
  else if (!property.startsWith('background')) return SUGGEST.text;
  return lightness >= 95 ? SUGGEST.page : lightness >= 70 ? SUGGEST.tint : SUGGEST.text;
}
interface Rule { where: string; declarations: Array<[string, string]> }
const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
function declarations(text: string): Array<[string, string]> {
  return text.split(';').flatMap(part => {
    const colon = part.indexOf(':');
    if (colon < 0) return [];
    const property = part.slice(0, colon).trim().toLowerCase(), value = part.slice(colon + 1).replace(/!important/i, '').trim();
    return property && value ? [[property, value] as [string, string]] : [];
  });
}
// Rules from <style> blocks (innermost selector blocks, so @media contents are included) and style="" attributes.
function rules(html: string): Rule[] {
  const found: Rule[] = [];
  for (const [, css] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const [, selector, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)) found.push({ where: selector.trim().replace(/\s+/g, ' '), declarations: declarations(body) });
  }
  for (const [, tag, , double, single] of html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*?\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi)) found.push({ where: `inline style on <${tag.toLowerCase()}>`, declarations: declarations(decode(double ?? single ?? '')) });
  return found;
}
export function designColourReport(html: string): DesignColourReport {
  const all = rules(html), variables = new Map<string, string>();
  for (const rule of all) for (const [property, value] of rule.declarations) if (property.startsWith('--')) variables.set(property, value);
  const resolve = (value: string) => {
    let text = value;
    for (let depth = 0; depth < 5 && text.includes('var('); depth++) text = text.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, (_, name: string, fallback?: string) => variables.get(name) ?? fallback ?? '');
    return text;
  };
  const colours = (value: string) => (resolve(value).match(COLOUR_TOKEN) ?? []).flatMap(token => { const colour = parseColour(token); return colour ? [colour] : []; });
  const offBrand = new Map<string, OffBrandColour>(), lowContrast = new Map<string, LowContrastPair>();
  for (const rule of all) {
    for (const [property, value] of rule.declarations) {
      if (!property.startsWith('--') && !COLOUR_PROPS.test(property)) continue;
      for (const colour of colours(value)) {
        const hex = toHex(colour);
        if (colour.a > 0 && !offBrand.has(hex) && isOffBrand(colour)) offBrand.set(hex, { colour: hex, where: property.startsWith('--') ? property : rule.where, suggestion: suggestion(property, colour) });
      }
    }
    // A pair only counts when both colours are declared in the same rule, are opaque, and the background is a plain colour.
    const last = (names: string[]) => [...rule.declarations].reverse().find(([property]) => names.includes(property))?.[1];
    const text = last(['color']), backdrop = last(['background-color', 'background']);
    if (!text || !backdrop || /gradient\(|url\(/i.test(resolve(backdrop))) continue;
    const [foreground] = colours(text), backgrounds = colours(backdrop);
    if (!foreground || backgrounds.length !== 1 || foreground.a < 1 || backgrounds[0].a < 1) continue;
    const ratio = contrastRatio(foreground, backgrounds[0]);
    if (ratio >= 4.5) continue;
    const pair = { foreground: toHex(foreground), background: toHex(backgrounds[0]), ratio, where: rule.where, suggestion: rgbToHsl(backgrounds[0])[2] > 50 ? 'use #1F6B55 text' : 'use white text on #1F6B55' };
    lowContrast.set(`${pair.foreground}|${pair.background}|${pair.where}`, pair);
  }
  return { offBrand: [...offBrand.values()], lowContrast: [...lowContrast.values()] };
}
