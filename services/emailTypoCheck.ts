/**
 * Email typo "did-you-mean" suggestions for checkout forms.
 *
 * We only flag patterns we're highly confident about. False positives create
 * worse UX than silently letting the typo through, so the bar is high.
 *
 * Catches the typos we found in production data:
 *   yahho.com, yaho.com, yahoo.cm, gmal.com, lgmail.com, gmail.con/cojm/cmo,
 *   .com.com, hotmial.com, iclould.com
 *
 * Returns the corrected email when a fix applies, otherwise null.
 */
const TYPO_RULES: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /@yahho\.com$/i,   replacement: "@yahoo.com" },
  { pattern: /@yaho\.com$/i,    replacement: "@yahoo.com" },
  { pattern: /@yahoo\.cm$/i,    replacement: "@yahoo.com" },
  { pattern: /@yhaoo\.com$/i,   replacement: "@yahoo.com" },
  { pattern: /@gmal\.com$/i,    replacement: "@gmail.com" },
  { pattern: /@lgmail\.com$/i,  replacement: "@gmail.com" },
  { pattern: /@gmail\.con$/i,   replacement: "@gmail.com" },
  { pattern: /@gmail\.cojm$/i,  replacement: "@gmail.com" },
  { pattern: /@gmail\.cmo$/i,   replacement: "@gmail.com" },
  { pattern: /@gnail\.com$/i,   replacement: "@gmail.com" },
  { pattern: /\.com\.com$/i,    replacement: ".com" },
  { pattern: /@hotmial\.com$/i, replacement: "@hotmail.com" },
  { pattern: /@hotmai\.com$/i,  replacement: "@hotmail.com" },
  { pattern: /@iclould\.com$/i, replacement: "@icloud.com" },
  { pattern: /@icoud\.com$/i,   replacement: "@icloud.com" },
  { pattern: /@outlok\.com$/i,  replacement: "@outlook.com" },
];

/** Returns a corrected email if a known typo pattern matches, otherwise null. */
export function suggestEmailCorrection(email: string): string | null {
  if (!email || typeof email !== "string") return null;
  const trimmed = email.trim();
  for (const rule of TYPO_RULES) {
    if (rule.pattern.test(trimmed)) {
      return trimmed.replace(rule.pattern, rule.replacement);
    }
  }
  return null;
}
