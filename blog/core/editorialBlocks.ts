import { Node } from '@tiptap/core';
import Paragraph from '@tiptap/extension-paragraph';
import Blockquote from '@tiptap/extension-blockquote';

// Only known editorial styles are carried through the document, never imported CSS.
export const EditorialParagraph = Paragraph.extend({
  addAttributes() {
    return { ...this.parent?.(), editorialStyle: { default: null, parseHTML: element => element.classList.contains('lede') ? 'lede' : null, renderHTML: attributes => attributes.editorialStyle === 'lede' ? { class: 'lede' } : {} } };
  },
});
export const EditorialQuote = Blockquote.extend({
  addAttributes() {
    return { ...this.parent?.(), editorialStyle: { default: null, parseHTML: element => element.classList.contains('pullquote') ? 'pullquote' : null, renderHTML: attributes => attributes.editorialStyle === 'pullquote' ? { class: 'pullquote' } : {} } };
  },
});
export const Pillars = Node.create({
  name: 'pillars', group: 'block', content: 'pillar{1,12}', isolating: true,
  parseHTML: () => [{ tag: 'div.pillars' }],
  renderHTML: () => ['div', { class: 'pillars' }, 0],
});
export const Pillar = Node.create({
  name: 'pillar', content: 'pillarTitle pillarDescription', defining: true,
  parseHTML: () => [{ tag: 'div.pill' }],
  renderHTML: () => ['div', { class: 'pill' }, 0],
});
export const PillarTitle = Node.create({
  name: 'pillarTitle', content: 'inline*', defining: true,
  parseHTML: () => [{ tag: 'strong.pillar-title' }],
  renderHTML: () => ['strong', { class: 'pillar-title' }, 0],
});
export const PillarDescription = Node.create({
  name: 'pillarDescription', content: 'inline*', defining: true,
  parseHTML: () => [{ tag: 'span.pillar-description' }],
  renderHTML: () => ['span', { class: 'pillar-description' }, 0],
});
