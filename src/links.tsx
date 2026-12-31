import type { ReactNode } from "react";

// Web addresses in a message or a note are links (v1.18.0; David, Dec 31, 2026: a Thumbtack text's "View the full
// conversation here" couldn't be tapped). Only http(s):// and www. addresses, opened in a new tab.

/** Where each web address is in the text, and what it opens. The sentence's own punctuation after it isn't part of it. */
export function findLinks(text: string): { start: number; end: number; href: string }[] {
  const out: { start: number; end: number; href: string }[] = [];
  for (const m of text.matchAll(/(?:https?:\/\/|(?<![\p{L}\p{N}_@./-])www\.)[^\s<>"“”]+/giu)) {
    let url = m[0];
    // An address cut short ("https://exam…") opens nothing
    if (url.includes("…")) continue;
    for (;;) {
      const last = url[url.length - 1];
      const extra = /[.,;:!?'’*]/.test(last)
        || (last === ")" && url.split(")").length > url.split("(").length)
        || (last === "]" && url.split("]").length > url.split("[").length);
      if (!extra) break;
      url = url.slice(0, -1);
    }
    const href = /^www\./i.test(url) ? `https://${url}` : url;
    try { if (!/[\p{L}\p{N}]/u.test(new URL(href).hostname) || (href !== url && !/^www\.[^./]+\../i.test(url))) continue; } catch { continue; }
    const start = m.index ?? 0;
    out.push({ start, end: start + url.length, href });
  }
  return out;
}

/** The text with each web address as a link; `rest` draws the words between them (an @mention's highlight). */
export function markLinks(text: string, rest: (words: string) => ReactNode = (w) => w): ReactNode {
  const found = findLinks(text);
  if (!found.length) return rest(text);
  const out: ReactNode[] = [];
  let at = 0;
  for (const l of found) {
    if (l.start > at) out.push(<span key={at}>{rest(text.slice(at, l.start))}</span>);
    out.push(<a key={l.start} className="km-link" href={l.href} target="_blank" rel="noopener noreferrer">{text.slice(l.start, l.end)}</a>);
    at = l.end;
  }
  if (at < text.length) out.push(<span key={at}>{rest(text.slice(at))}</span>);
  return out;
}
