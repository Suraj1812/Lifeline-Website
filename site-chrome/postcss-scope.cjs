// Scopes the compiled site-chrome stylesheet to the two chrome containers on server-rendered blog pages.
// - The `#lifeline-chrome-scope` placeholder (Tailwind `important` + chrome.css) becomes SCOPE.
// - Rules without it (Tailwind preflight/base) are prefixed with SCOPE; `html`/`:host` map to SCOPE itself and
//   `body` rules are dropped, so the article's own page styles are never touched.
// - rem becomes px (×16), so a host page that sets `html{font-size:62.5%}` can't shrink the chrome.
// - Keyframes are renamed `lsc-*`, so they can't collide with keyframes an imported design defines.
const PLACEHOLDER = '#lifeline-chrome-scope';
const SCOPE = ':is(#lifeline-site-nav,#lifeline-site-footer)';
const KEYFRAME_PREFIX = 'lsc-';

function scopeSelector(selector) {
  const trimmed = selector.trim();
  if (trimmed.includes(PLACEHOLDER)) return [trimmed.split(PLACEHOLDER).join(SCOPE)];
  if (/^body(?![\w-])/.test(trimmed)) return [];
  const root = trimmed.match(/^(?:html|:host)(?![\w-])/);
  if (root) return [SCOPE + trimmed.slice(root[0].length)];
  return [`${SCOPE} ${trimmed}`];
}

const remToPx = value => value.replace(/(^|[^\w.-])(-?\d*\.?\d+)rem\b/g, (_match, before, number) => `${before}${Number((parseFloat(number) * 16).toFixed(4))}px`);
const isKeyframes = node => node && node.type === 'atrule' && /keyframes$/i.test(node.name);

function lifelineChromeScope() {
  return {
    postcssPlugin: 'lifeline-chrome-scope',
    OnceExit(root) {
      const renamed = new Map();
      root.walkAtRules(atRule => {
        if (isKeyframes(atRule)) {
          const name = atRule.params.trim();
          const next = name.startsWith(KEYFRAME_PREFIX) ? name : KEYFRAME_PREFIX + name;
          renamed.set(name, next);
          atRule.params = next;
        } else if (atRule.name === 'media' || atRule.name === 'supports') {
          atRule.params = remToPx(atRule.params);
        }
      });
      root.walkRules(rule => {
        if (isKeyframes(rule.parent)) return;
        const selectors = [...new Set(rule.selectors.flatMap(scopeSelector))];
        if (selectors.length === 0) rule.remove();
        else rule.selectors = selectors;
      });
      root.walkDecls(decl => {
        let value = remToPx(decl.value);
        if (/^(?:-webkit-)?animation(?:-name)?$/i.test(decl.prop)) {
          value = value.split(',').map(part => part.replace(/[\w-]+/g, word => renamed.get(word) ?? word)).join(',');
        }
        decl.value = value;
      });
    },
  };
}
lifelineChromeScope.postcss = true;

module.exports = lifelineChromeScope;
module.exports.SCOPE = SCOPE;
module.exports.PLACEHOLDER = PLACEHOLDER;
module.exports.scopeSelector = scopeSelector;
