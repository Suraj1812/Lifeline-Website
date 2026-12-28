/**
 * Guards against the well-known React + Google Translate white-screen crash.
 *
 * Google Translate rewrites text nodes (wrapping them in <font> tags and relocating them).
 * When React later unmounts/reorders a subtree, `removeChild`/`insertBefore` can be called
 * on a node whose parent Google has since changed — the DOM throws `NotFoundError` and the
 * whole app white-screens. This is especially likely on dynamic, conditionally-rendered UI
 * such as the multi-step booking flow.
 *
 * The fix (canonical across React+Google-Translate apps) is to make those two operations a
 * no-op *only* when the node's parent no longer matches the expected parent — the exact
 * condition that produces the crash — and otherwise delegate to the native implementation.
 *
 * Call once, before React renders.
 */
let installed = false;

export function installGoogleTranslateDomGuard(): void {
  if (installed || typeof Node === 'undefined' || !Node.prototype) return;
  installed = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      // Google Translate already moved this node — skip instead of throwing NotFoundError.
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, newNode: T, referenceNode: Node | null): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      // Reference node was relocated by Google Translate — skip instead of throwing.
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}
