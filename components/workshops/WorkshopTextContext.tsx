import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  WORKSHOP_TEXT,
  spanishWhen,
  toWorkshopLanguage,
  type WorkshopLanguage,
  type WorkshopText,
} from '@/functions/src/shared/workshopText';

interface WorkshopTextValue {
  lang: WorkshopLanguage;
  t: WorkshopText;
}

const WorkshopTextContext = createContext<WorkshopTextValue>({ lang: 'en', t: WORKSHOP_TEXT.en });

interface Props {
  /** The workshop's `language` field; anything but 'es' is English. */
  language: unknown;
  children: ReactNode;
}

/** The language of the site-made text on one workshop's page (functions/src/shared/workshopText.ts). */
export function WorkshopTextProvider({ language, children }: Props) {
  const lang = toWorkshopLanguage(language);
  const value = useMemo(() => ({ lang, t: WORKSHOP_TEXT[lang] }), [lang]);
  return <WorkshopTextContext.Provider value={value}>{children}</WorkshopTextContext.Provider>;
}

/** English when there is no provider, so shared components keep their text elsewhere (e.g. /workshops cards). */
export function useWorkshopText(): WorkshopTextValue {
  return useContext(WorkshopTextContext);
}

/** The visitor's own time zone, or undefined when the browser cannot say. */
export function visitorTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Spanish pages: "mié, 11 de nov de 2026 · 5:30 p.m. hora del centro (3:30 p.m. en tu hora)". */
export function spanishWhenText(date: Date): string {
  const when = spanishWhen(date, visitorTimeZone());
  return `${when.main}${when.local}`;
}
