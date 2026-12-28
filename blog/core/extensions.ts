import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { EditorialParagraph, EditorialQuote, Pillars, Pillar, PillarTitle, PillarDescription } from './editorialBlocks.ts';

export function articleExtensions() {
  return [StarterKit.configure({ heading: { levels: [2, 3] }, paragraph: false, blockquote: false, codeBlock: false, link: { openOnClick: false } }), EditorialParagraph, EditorialQuote, Pillars, Pillar, PillarTitle, PillarDescription, TableKit.configure({ table: { HTMLAttributes: { class: 'program-table' }, resizable: false } }), Image.configure({ allowBase64: false })];
}
