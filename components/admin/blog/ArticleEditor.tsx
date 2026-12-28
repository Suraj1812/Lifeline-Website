import React, { useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Italic, List, ListOrdered, Quote, Heading2, Heading3, Link, ImagePlus, ImageUp, Loader2, Minus, Plus, X, Table2 } from 'lucide-react';
import { articleExtensions } from '@/blog/core/extensions';
import { safeUrl } from '@/blog/core/validation';
import { BLOG_IMAGE_TYPES, uploadBlogImage } from '@/services/blogImageUpload';
import type { BlogNode } from '@/types/blog';

interface Props { document: BlogNode; postId: string; resetKey: string; editable: boolean; onChange: (document: BlogNode) => void }
export default function ArticleEditor({ document, postId, resetKey, editable, onChange }: Props) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [insert, setInsert] = useState<'link' | 'image' | null>(null), [url, setUrl] = useState(''), [alt, setAlt] = useState(''), [error, setError] = useState('');
  const [uploading, setUploading] = useState(false), file = useRef<HTMLInputElement>(null);
  const editor = useEditor({ extensions: [...articleExtensions(), Placeholder.configure({ placeholder: 'Tell your story…' })], content: document, editable, editorProps: { attributes: { role: 'textbox', 'aria-label': 'Article body', 'aria-multiline': 'true', class: 'article-prose' } }, onUpdate: ({ editor }) => onChange(editor.getJSON() as BlogNode) }, [resetKey]);
  React.useEffect(() => { editor?.setEditable(editable, false); }, [editor, editable]);
  const state = useEditorState({ editor, selector: ({ editor }) => ({ bold: editor?.isActive('bold'), italic: editor?.isActive('italic'), h2: editor?.isActive('heading', { level: 2 }), h3: editor?.isActive('heading', { level: 3 }), quote: editor?.isActive('blockquote'), link: editor?.isActive('link'), table: editor?.isActive('table') }) });
  if (!editor) return null;
  function openInsert(kind: 'link' | 'image') { setInsert(kind); setUrl(kind === 'link' ? editor!.getAttributes('link').href || '' : ''); setAlt(''); setError(''); setIsMenuOpen(false); }
  const formatting = [
    { title: 'Bold', icon: Bold, active: state?.bold, run: () => editor.chain().focus().toggleBold().run() },
    { title: 'Italic', icon: Italic, active: state?.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { title: 'Insert link', icon: Link, active: state?.link, run: () => openInsert('link') },
    { title: 'Heading 2', icon: Heading2, active: state?.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { title: 'Heading 3', icon: Heading3, active: state?.h3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    { title: 'Quote', icon: Quote, active: state?.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
  ];
  const blocks = [
    { title: 'Image', icon: ImagePlus, run: () => openInsert('image') },
    { title: 'Heading', icon: Heading2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { title: 'Quote', icon: Quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { title: 'Bullet list', icon: List, run: () => editor.chain().focus().toggleBulletList().run() },
    { title: 'Numbered list', icon: ListOrdered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { title: 'Divider', icon: Minus, run: () => editor.chain().focus().setHorizontalRule().run() },
    { title: 'Table', icon: Table2, run: () => editor.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run() },
  ];
  async function upload(chosen?: File) {
    if (!chosen) return;
    setUploading(true); setError('');
    try { setUrl((await uploadBlogImage(chosen, { postId })).url); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The image could not be uploaded. Try again.'); }
    finally { setUploading(false); if (file.current) file.current.value = ''; }
  }
  function add() {
    if (!safeUrl(url)) { setError('Enter an HTTPS URL or an internal path.'); return; }
    if (insert === 'image' && !alt.trim()) { setError('Describe the image for readers using a screen reader.'); return; }
    if (insert === 'image') editor!.chain().focus().setImage({ src: url, alt }).run();
    else if (editor!.state.selection.empty) editor!.chain().focus().insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    else editor!.chain().focus().setLink({ href: url }).run();
    setInsert(null);
  }
  return <div className="rich-editor">
    {editable && <BubbleMenu editor={editor} options={{ placement: 'top', offset: 12 }}><div className="selection-toolbar" role="toolbar" aria-label="Text formatting">{formatting.map(({ title, icon: Icon, active, run }) => <button key={title} type="button" title={title} aria-label={title} aria-pressed={Boolean(active)} onMouseDown={event => event.preventDefault()} onClick={run}><Icon size={18} /></button>)}</div></BubbleMenu>}
    {editable && <div className="block-inserter"><button type="button" className={`block-plus ${isMenuOpen ? 'open' : ''}`} aria-label="Add a block" aria-expanded={isMenuOpen} onMouseDown={event => event.preventDefault()} onClick={() => setIsMenuOpen(!isMenuOpen)}>{isMenuOpen ? <X size={19} /> : <Plus size={21} />}</button>{isMenuOpen && <div className="block-menu" role="toolbar" aria-label="Insert a block">{blocks.map(({ title, icon: Icon, run }) => <button key={title} type="button" onMouseDown={event => event.preventDefault()} onClick={() => { run(); setIsMenuOpen(false); }}><Icon size={18} /><span>{title}</span></button>)}</div>}</div>}
    {insert && editable && <div className="insert-panel"><div className="insert-panel-heading"><strong>{insert === 'image' ? 'Add an image' : 'Add a link'}</strong><button className="icon-button" aria-label="Close insert panel" onClick={() => { setInsert(null); editor.chain().focus().run(); }}><X size={18} /></button></div>{insert === 'image' && <div className="button-row"><button type="button" className="button" disabled={uploading} onClick={() => file.current?.click()}>{uploading ? <Loader2 className="spinning" size={16} /> : <ImageUp size={16} />}{uploading ? 'Uploading…' : 'Upload image'}</button><span className="field-hint">or paste an image address below</span><input ref={file} className="visually-hidden" type="file" accept={BLOG_IMAGE_TYPES} aria-label="Image file to upload" tabIndex={-1} onChange={event => void upload(event.target.files?.[0])} /></div>}<label>{insert === 'image' ? 'Image address' : 'HTTPS URL'}<input autoFocus={insert === 'link'} value={url} onChange={event => setUrl(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') add(); }} /></label>{insert === 'image' && <label>Image description <span className="field-hint">Required</span><input value={alt} onChange={event => setAlt(event.target.value)} /></label>}{error && <p role="alert">{error}</p>}<div className="button-row"><button className="button primary" type="button" onClick={add}>Insert {insert}</button>{insert === 'link' && state?.link && <button className="button" onClick={() => { editor.chain().focus().unsetLink().run(); setInsert(null); }}>Remove link</button>}</div></div>}
    <EditorContent editor={editor} />
    {editable && state?.table && <div className="table-controls"><button className="text-button" onClick={() => editor.chain().focus().addRowAfter().run()}>Add row</button><button className="text-button" onClick={() => editor.chain().focus().addColumnAfter().run()}>Add column</button><button className="text-button" onClick={() => editor.chain().focus().deleteTable().run()}>Remove table</button></div>}
    {editable && <p className="writing-tip">Select text to format it. Use + to add an image, heading, or divider.</p>}
  </div>;
}
