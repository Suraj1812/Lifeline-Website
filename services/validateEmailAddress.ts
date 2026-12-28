/**
 * Client-side email validation — syntax check, disposable-domain block,
 * and typo suggestions. Mirrored on the backend in
 * functions/src/utils/validateEmailAddress.ts (kept intentionally simple so
 * both runtimes agree on the rejection rules without cross-package deps).
 *
 * Keep the bundled disposable list small and static. The full Kickbox
 * disposable-email-domains package is ~12kb; if we ever need the full list,
 * swap the constant below for an import from that package.
 */

export interface EmailValidationResult {
  valid: boolean;
  reason?: "empty" | "syntax" | "tld" | "disposable" | "typo";
  suggestion?: string;
}

// ~30 most-abused disposable/temp providers. Not exhaustive — a determined
// signup can still use a provider we don't know about. That's what MX
// telemetry + bounce-rate monitoring are for.
const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.biz",
  "sharklasers.com",
  "grr.la",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "dispostable.com",
  "throwawaymail.com",
  "yopmail.com",
  "fakeinbox.com",
  "getairmail.com",
  "trashmail.com",
  "trashmail.net",
  "maildrop.cc",
  "mintemail.com",
  "spamgourmet.com",
  "mailnesia.com",
  "mytrashmail.com",
  "tempinbox.com",
  "harakirimail.com",
  "mohmal.com",
  "inboxkitten.com",
  "tempail.com",
  "disposablemail.com",
]);

// Common typo → canonical form. Checked against the domain after @.
const DOMAIN_TYPOS: Readonly<Record<string, string>> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yhaoo.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "outook.com": "outlook.com",
  "outlok.com": "outlook.com",
  "outllook.com": "outlook.com",
  "iclod.com": "icloud.com",
  "iclooud.com": "icloud.com",
};

// TLDs we won't accept even at the regex stage — "example@whatever.test" is
// a reserved TLD used for documentation.
const RESERVED_TLDS: ReadonlySet<string> = new Set(["test", "invalid", "localhost", "example"]);

// Minimum syntactic validity. Intentionally stricter than the `[^@]+@[^@]+\.[^@]+`
// regex currently used in the app because that accepts `a@b.c` (1-char TLD).
const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

export function validateEmail(raw: string): EmailValidationResult {
  if (!raw || typeof raw !== "string") {
    return { valid: false, reason: "empty" };
  }

  const trimmed = raw.trim().toLowerCase();

  if (!EMAIL_REGEX.test(trimmed)) {
    return { valid: false, reason: "syntax" };
  }

  const domain = trimmed.split("@")[1] ?? "";
  const tld = domain.split(".").pop() ?? "";

  if (RESERVED_TLDS.has(tld)) {
    return { valid: false, reason: "tld" };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      reason: "disposable",
      suggestion: "Please use a permanent email address, not a throwaway provider.",
    };
  }

  const canonical = DOMAIN_TYPOS[domain];
  if (canonical) {
    const localPart = trimmed.split("@")[0];
    return {
      valid: false,
      reason: "typo",
      suggestion: `${localPart}@${canonical}`,
    };
  }

  return { valid: true };
}
