/**
 * Shared "Where did you hear about us?" option list.
 *
 * Single source of truth for the self-reported attribution question. Used by the workshop
 * registration form and the post-enrollment attribution card on the success pages. Keep the
 * `value` strings stable — they are persisted on leads/enrollments and read by reporting.
 */
export const HEAR_ABOUT_US_OPTIONS = [
  { value: '', label: 'Select...' },
  { value: 'email', label: 'Email' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'friend', label: 'Friend / Referral' },
  { value: 'website', label: 'Website' },
  { value: 'google', label: 'Google search' },
  { value: 'ai_assistant', label: 'ChatGPT or another AI' },
  { value: 'blog', label: 'Lifeline blog' },
  { value: 'care_partner', label: 'A Lifeline Care Partner' },
  { value: 'other', label: 'Other' },
] as const;

/** The set of accepted non-empty answer values, for validation on the server boundary. */
export const HEAR_ABOUT_US_VALUES = HEAR_ABOUT_US_OPTIONS
  .map((o) => o.value)
  .filter((v): v is Exclude<typeof v, ''> => v !== '');

/** The English label for a stored answer value. Any other text (old or typed answers) comes back unchanged. */
export function hearAboutUsLabel(value: string): string {
  const match = HEAR_ABOUT_US_OPTIONS.find((o) => o.value !== '' && o.value === value);
  return match ? match.label : value;
}
