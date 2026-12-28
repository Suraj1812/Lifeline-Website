/**
 * Builds the document a `custom` section renders inside its sandboxed iframe.
 *
 * WHY AN IFRAME. The section used to insert HTML with dangerouslySetInnerHTML, and a
 * designer's HTML broke in production in three ways that no size limit could fix:
 *  - a <script> inserted that way never runs, so accordions, countdowns and carousels
 *    were dead;
 *  - a <style> inserted that way DOES apply — to the whole site. Real uploads carry
 *    `body {}`, `:root {}` and generic class names like `.header`, `.wrap`, `.panel`;
 *  - it was same-origin with /account and /cp, and firestore.rules is a wildcard, so
 *    anyone who could write a workshop could run script as the visitor.
 *
 * The iframe is `sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"`
 * and deliberately WITHOUT `allow-same-origin`. That gives the uploaded page an opaque
 * origin: its scripts run and its CSS applies, but only inside the frame. It cannot
 * reach the parent DOM, read cookies or localStorage, or touch the Firebase session.
 *
 * This module is pure — no React, no DOM — so the contract can be tested against a
 * real browser without a running app.
 */

/** Messages the frame may send. The parent validates every one; see WkCustomSection. */
export type CustomSectionMessage =
  | { __wk: string; type: 'height'; height: number }
  | { __wk: string; type: 'register' }
  | { __wk: string; type: 'scroll'; top: number };

/**
 * Opens links in a new tab by default.
 *
 * Without it, clicking an ordinary link would try to load the destination INSIDE the
 * frame — most sites refuse to be framed, so the section would turn into an error box.
 * A srcdoc document inherits the parent's base URL, so root-relative links such as
 * "/programs" still resolve to this site. Popups are gated by the browser on a real
 * user click, so the frame cannot open or redirect anything on its own.
 */
const BASE_TAG = '<base target="_blank">';

/**
 * The bridge script appended to the uploaded document. It only ever POSTS to the
 * parent — it never reads from it, which the opaque origin would forbid anyway.
 *
 *  - height:   reports the content height so the iframe can size itself with no inner
 *              scrollbar. Measures <body>, not <html>: html's scrollHeight never drops
 *              below the viewport, which is the iframe's own height, so it could grow but
 *              never shrink when an accordion closes.
 *  - register: any element marked data-lifeline-action="register" scrolls the page to
 *              the real registration form. The uploaded HTML never submits data itself.
 *  - scroll:   in-page anchors (href="#faq"). The frame has no scrollbar of its own, so
 *              the PARENT has to scroll, to the frame's offset plus the target's.
 *              EXCEPT when the target sits inside a strip that scrolls sideways — a
 *              carousel whose dots are links to its slides (href="#t2"). That strip is
 *              slid to the target inside the frame and the page does not move; sending
 *              `scroll` there left the card unchanged and jumped the page ~1,100px.
 *              Only overflow-x auto/scroll counts: overflow:hidden is also used just to
 *              clip decorations, and must not swallow an ordinary "Jump to FAQ" link.
 */
function bridgeScript(frameId: string): string {
  const id = JSON.stringify(frameId);
  return `<script>(function(){
  var ID=${id};
  function send(m){ m.__wk=ID; try{ parent.postMessage(m,'*'); }catch(e){} }
  var last=-1;
  function measure(){
    var b=document.body; if(!b) return;
    var cs=getComputedStyle(b);
    var h=Math.ceil(Math.max(b.scrollHeight,b.getBoundingClientRect().height)
      +(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0));
    if(h!==last){ last=h; send({type:'height',height:h}); }
  }
  if(window.ResizeObserver){ new ResizeObserver(measure).observe(document.body); }
  window.addEventListener('load',measure);
  if(document.fonts&&document.fonts.ready){ document.fonts.ready.then(measure); }
  setTimeout(measure,0); setTimeout(measure,400); setTimeout(measure,1500);
  function sideways(el){
    for(var n=el.parentElement; n&&n!==document.body&&n!==document.documentElement; n=n.parentElement){
      var ox=getComputedStyle(n).overflowX;
      if((ox==='auto'||ox==='scroll')&&n.scrollWidth>n.clientWidth+1) return n;
    }
    return null;
  }
  function slideTo(strip,el){
    var margin=parseFloat(getComputedStyle(el).scrollMarginLeft)||0;
    var left=strip.scrollLeft+el.getBoundingClientRect().left-strip.getBoundingClientRect().left-margin;
    var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({left:left,behavior:reduce?'auto':'smooth'});
  }
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target:null; if(!t) return;
    var reg=t.closest('[data-lifeline-action="register"]');
    if(reg){ e.preventDefault(); send({type:'register'}); return; }
    var a=t.closest('a[href^="#"]');
    if(a){
      var hash=a.getAttribute('href');
      if(hash.length<2) return;
      var el=null; try{ el=document.querySelector(hash); }catch(_){ }
      if(!el) el=document.getElementById(decodeURIComponent(hash.slice(1)));
      if(el){
        e.preventDefault();
        var strip=sideways(el);
        if(strip){ slideTo(strip,el); return; }
        send({type:'scroll',top:Math.round(el.getBoundingClientRect().top+window.scrollY)});
      }
    }
  },true);
})();<\/script>`;
}

/**
 * Wrap an uploaded HTML string (a full document or a bare fragment) into the document
 * the sandboxed iframe renders.
 */
export function buildCustomSectionDocument(html: string, frameId: string): string {
  let doc = html ?? '';

  // <base> must be in <head> to apply. After an existing <head> if there is one;
  // otherwise leading, where the parser places it into the implied <head>.
  const headOpen = /<head\b[^>]*>/i.exec(doc);
  doc = headOpen
    ? doc.slice(0, headOpen.index + headOpen[0].length) + BASE_TAG + doc.slice(headOpen.index + headOpen[0].length)
    : BASE_TAG + doc;

  // Bridge goes last, so the upload's own markup exists by the time it runs.
  const script = bridgeScript(frameId);
  const bodyClose = doc.toLowerCase().lastIndexOf('</body>');
  return bodyClose === -1
    ? doc + script
    : doc.slice(0, bodyClose) + script + doc.slice(bodyClose);
}

/**
 * The sandbox tokens, in one place so the renderer and the tests cannot drift.
 * NEVER add `allow-same-origin`: combined with `allow-scripts` it lets the frame
 * remove its own sandbox, and every guarantee above disappears.
 */
export const CUSTOM_SECTION_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';

/** Byte size as stored — what the limit is actually about. */
export function htmlByteSize(html: string): number {
  return new TextEncoder().encode(html ?? '').length;
}
