export interface CountryCode {
  code: string;
  country: string;
  label: string;
  flag: string;
}

export const DEFAULT_COUNTRY_CODE = '+1';

export const COUNTRY_CODES: CountryCode[] = [
  { code: '+1', country: 'US', label: 'US (+1)', flag: '\u{1F1FA}\u{1F1F8}' },
  { code: '+1', country: 'CA', label: 'CA (+1)', flag: '\u{1F1E8}\u{1F1E6}' },
  { code: '+91', country: 'IN', label: 'IN (+91)', flag: '\u{1F1EE}\u{1F1F3}' },
  { code: '+44', country: 'UK', label: 'UK (+44)', flag: '\u{1F1EC}\u{1F1E7}' },
  { code: '+61', country: 'AU', label: 'AU (+61)', flag: '\u{1F1E6}\u{1F1FA}' },
  { code: '+64', country: 'NZ', label: 'NZ (+64)', flag: '\u{1F1F3}\u{1F1FF}' },
  { code: '+49', country: 'DE', label: 'DE (+49)', flag: '\u{1F1E9}\u{1F1EA}' },
  { code: '+33', country: 'FR', label: 'FR (+33)', flag: '\u{1F1EB}\u{1F1F7}' },
  { code: '+971', country: 'AE', label: 'AE (+971)', flag: '\u{1F1E6}\u{1F1EA}' },
  { code: '+65', country: 'SG', label: 'SG (+65)', flag: '\u{1F1F8}\u{1F1EC}' },
  { code: '+81', country: 'JP', label: 'JP (+81)', flag: '\u{1F1EF}\u{1F1F5}' },
  { code: '+86', country: 'CN', label: 'CN (+86)', flag: '\u{1F1E8}\u{1F1F3}' },
  { code: '+55', country: 'BR', label: 'BR (+55)', flag: '\u{1F1E7}\u{1F1F7}' },
  { code: '+27', country: 'ZA', label: 'ZA (+27)', flag: '\u{1F1FF}\u{1F1E6}' },
  { code: '+234', country: 'NG', label: 'NG (+234)', flag: '\u{1F1F3}\u{1F1EC}' },
  { code: '+52', country: 'MX', label: 'MX (+52)', flag: '\u{1F1F2}\u{1F1FD}' },
  { code: '+63', country: 'PH', label: 'PH (+63)', flag: '\u{1F1F5}\u{1F1ED}' },
  { code: '+82', country: 'KR', label: 'KR (+82)', flag: '\u{1F1F0}\u{1F1F7}' },
];
