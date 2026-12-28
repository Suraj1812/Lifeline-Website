import React, { useMemo } from 'react';
import { DEFAULT_CTA_COPY, detectDesignCtas, resolveCta } from '@/blog/core/cta';
import type { BlogContent, BlogCtaType, BlogDestinations, BlogSiteCtaMode } from '@/types/blog';

interface Props { content: BlogContent; destinations: BlogDestinations | null; disabled: boolean; onChange: (content: BlogContent) => void }
const DESTINATIONS: Array<{ type: BlogCtaType; label: string }> = [
  { type: 'kyh', label: 'Book a Know Your Health session (recommended)' },
  { type: 'program', label: 'A program' },
  { type: 'quiz', label: 'The free health assessment (quiz)' },
  { type: 'workshop', label: 'The next free workshop' },
  { type: 'product', label: 'A store product' },
];
const SITE_CTA: Array<{ mode: BlogSiteCtaMode; label: string; detail: string }> = [
  { mode: 'auto', label: 'Auto (recommended)', detail: 'Add ours only when the design has no call to action of its own.' },
  { mode: 'on', label: 'Always', detail: 'Always add the Lifeline end card and mobile bar below the design.' },
  { mode: 'off', label: 'Never', detail: 'Never add them; the design’s own buttons are enough.' },
];
// Readers are sent to a real Lifeline destination picked from a list, never a typed URL.
export default function CtaPicker({ content, destinations, disabled, onChange }: Props) {
  const { cta } = content, programs = destinations?.programs ?? [], products = destinations?.products ?? [];
  const designCtas = useMemo(() => content.sourceHtml ? detectDesignCtas(content.sourceHtml).length : 0, [content.sourceHtml]);
  const setCta = (next: Partial<BlogContent['cta']>) => onChange({ ...content, cta: { ...cta, ...next } });
  function setType(type: BlogCtaType) {
    setCta({ type, targetId: type === 'program' ? programs[0]?.slug ?? '' : type === 'product' ? products[0]?.id ?? '' : '' });
  }
  const resolved = resolveCta(cta, destinations?.nextWorkshop ?? null), workshop = destinations?.nextWorkshop;
  const listed = (id: string, items: Array<{ id: string }>) => !id || items.some(item => item.id === id);
  return <>
    <label>Button leads to<select value={cta.type} disabled={disabled} onChange={event => setType(event.target.value as BlogCtaType)}>
      {DESTINATIONS.map(item => <option key={item.type} value={item.type} disabled={item.type === 'product' && !products.length && cta.type !== 'product'}>{item.label}{item.type === 'product' && !products.length ? ' (none available)' : ''}</option>)}
    </select></label>
    {cta.type === 'program' && <label>Program<select value={cta.targetId} disabled={disabled} onChange={event => setCta({ targetId: event.target.value })}>
      {!listed(cta.targetId, programs.map(program => ({ id: program.slug }))) && <option value={cta.targetId}>{cta.targetId} (not currently published)</option>}
      {!cta.targetId && <option value="">Choose a program…</option>}
      {programs.map(program => <option key={program.slug} value={program.slug}>{program.title}</option>)}
    </select></label>}
    {cta.type === 'product' && <label>Product<select value={cta.targetId} disabled={disabled} onChange={event => setCta({ targetId: event.target.value })}>
      {!listed(cta.targetId, products) && <option value={cta.targetId}>{cta.targetId} (not currently in the store)</option>}
      {!cta.targetId && <option value="">Choose a product…</option>}
      {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
    </select></label>}
    {cta.type === 'workshop' && <p className="field-note">{workshop ? `Next up: ${workshop.title}, ${new Date(workshop.startsAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. The button always points to the next upcoming workshop.` : 'No workshop is scheduled yet, so the button opens the workshops page until one is.'}</p>}
    <label>Button text <span className="field-hint">Optional. Leave empty to use the suggested wording.</span><input value={cta.label} maxLength={80} disabled={disabled} placeholder={DEFAULT_CTA_COPY[cta.type].label} onChange={event => setCta({ label: event.target.value })} /></label>
    <p className="field-hint" aria-live="polite">Readers see “{resolved.label}”, which opens {resolved.href}.</p>
    {content.sourceHtml !== undefined && <fieldset className="choice-group" disabled={disabled}><legend>Lifeline call to action</legend>
      <p className="field-hint">{designCtas ? `We found ${designCtas} ${designCtas === 1 ? 'call to action' : 'calls to action'} in your design.` : 'We found no calls to action in your design.'}</p>
      {SITE_CTA.map(option => <label className="choice" key={option.mode}><input type="radio" name="site-cta" value={option.mode} checked={content.siteCta === option.mode} onChange={() => onChange({ ...content, siteCta: option.mode })} /><span><strong>{option.label}</strong><small>{option.detail}</small></span></label>)}
    </fieldset>}
  </>;
}
