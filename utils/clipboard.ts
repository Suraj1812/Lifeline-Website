/**
 * Copy text that is still being fetched. Safari only allows a clipboard write that starts inside
 * the click, so the pending text goes to ClipboardItem straight away; other browsers fall back to
 * writeText once the text arrives. Resolves false when the browser refused (show the text instead).
 */
export async function copyPendingText(pending: Promise<string>): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const blob = pending.then((text) => new Blob([text], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    }
    await navigator.clipboard.writeText(await pending);
    return true;
  } catch {
    try {
      await navigator.clipboard.writeText(await pending);
      return true;
    } catch {
      return false;
    }
  }
}
