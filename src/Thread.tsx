import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { dayName } from "./rules";
import { useLook } from "./look";
import { markLinks } from "./links";
import { markMentions } from "./mentions";
import { foldReactions, type Tapback } from "./reactions";

// A conversation, like Messages (David, Oct 31, 2026): oldest at the top, theirs on the left in grey and ours on the
// right in the app's color, a line for each day, calls and other events in the middle, private notes in their own color.
// It opens at the newest, at the bottom.

export type ThreadItem =
  | {
    kind: "message"; key: string; at: string; side: "us" | "them"; subject?: string; body: string;
    /** The small line under the bubble: "Email · Ann · 3:04 PM". */
    meta?: ReactNode;
    /** Didn't send: true, or why. */
    failed?: boolean | string;
    sending?: boolean;
    /** Waiting to be sent later (v1.11.0): the bubble shows dashed, like Send Later on an iPhone, with this line under it
     *  ("Sends Tue, Nov 19, 8:00 AM · Cancel"). Give it `at` = when it'll send, so it sits at the bottom. */
    later?: ReactNode;
    /** Pictures and files sent with it, shown in the bubble under the words (v1.6.0). */
    attachments?: ReactNode;
    /** Who sent it, by first name: "Amanda liked this" on a reaction (v1.8.0). */
    from?: string;
    /** Clicking the bubble opens it: an email, in <EmailWindow> as the customer saw it (v1.9.0). */
    onOpen?: () => void;
  }
  | { kind: "note"; key: string; at: string; head?: ReactNode; body: string }
  | { kind: "event"; key: string; at: string; text: ReactNode };

/** Earlier messages not loaded yet (v1.14.0): the conversation asks for them as you scroll near its top, like Messages
 *  on an iPhone, and keeps what you were reading in place when they arrive. */
export interface Older {
  /** Load the next earlier batch; the app adds them to `items`. */
  load: () => void;
  /** A batch is on its way. */
  loading?: boolean;
}

export function Thread({ items: all, empty, long = 280, className, mentions, reactions = true, older }: {
  items: ThreadItem[];
  /** What it says when there's nothing yet. */
  empty?: ReactNode;
  /** Messages and notes longer than two lines fold to two, with Show all and Show less (David, Nov 3, 2026). 0 never folds. */
  long?: number;
  className?: string;
  /** Teammates' first names: an @mention of one in a note is highlighted (v1.7.0). */
  mentions?: string[];
  /** A "👍 to …" or "Liked …" text shows as the emoji on the text it's about, as on a phone (v1.8.0). false: as texts. */
  reactions?: boolean;
  /** There are earlier messages to load as they scroll up (v1.14.0). Leave it out when everything is loaded. */
  older?: Older;
}) {
  const { items, reactions: tapbacks } = useMemo(() => (reactions ? foldReactions(all) : { items: all, reactions: new Map<string, Tapback[]>() }), [all, reactions]);
  const box = useRef<HTMLDivElement>(null);
  // Earlier messages (v1.14.0): where the reader was when they were asked for, so they stay on the same message once
  // the batch lands above it, instead of jumping to the newest
  const latestOlder = useRef(older);
  latestOlder.current = older;
  // (by its distance from the bottom: a reaction in the new batch can fold into a bubble and take a key away)
  const anchor = useRef<{ first: string; last: string; count: number; fromBottom: number } | null>(null);
  const kept = useRef(false);
  const firstKey = items[0]?.key;
  const lastKey = items[items.length - 1]?.key;
  const askOlder = () => {
    const b = box.current, o = latestOlder.current;
    if (!b || !o || o.loading || anchor.current || !firstKey || !lastKey) return;
    anchor.current = { first: firstKey, last: lastKey, count: items.length, fromBottom: b.scrollHeight - b.scrollTop };
    o.load();
  };
  useLayoutEffect(() => {
    const b = box.current, a = anchor.current;
    if (!b || !a || (firstKey === a.first && items.length === a.count)) return;
    anchor.current = null;
    if (lastKey !== a.last) return;   // a different conversation, or a new message at the bottom: not an earlier batch
    b.scrollTop = b.scrollHeight - a.fromBottom;
    kept.current = true;
  }, [firstKey, items.length]);
  // A batch that came back empty or failed: ready to ask again
  useEffect(() => { if (!older?.loading && anchor.current && anchor.current.first === firstKey) anchor.current = null; }, [older?.loading]);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const near = () => { if (latestOlder.current && b.clientHeight && b.scrollTop < 200) askOlder(); };
    b.addEventListener("scroll", near, { passive: true });
    return () => b.removeEventListener("scroll", near);
  }, [firstKey]);
  // Opens at the newest, once the layout has its height (a phone sizes it a moment later)
  useEffect(() => {
    if (kept.current) { kept.current = false; return; }
    const down = () => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; };
    down(); const f = requestAnimationFrame(down); const t = setTimeout(down, 250);
    return () => { cancelAnimationFrame(f); clearTimeout(t); };
  }, [items.length]);
  // And it stays at the newest as its size changes, unless someone has scrolled up to read: a folded conversation
  // opened (David, Nov 7, 2026; hidden, it has no height and can't scroll), the window resized, the page fitting it in
  useEffect(() => {
    const b = box.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    let stick = true;
    const onScroll = () => { if (b.clientHeight) stick = b.scrollHeight - b.clientHeight - b.scrollTop < 24; };
    const down = () => { if (stick && b.clientHeight) b.scrollTop = b.scrollHeight; };
    // Its own size, what's in it (long messages folding, Show all appearing) and pictures loading all change the height
    const ro = new ResizeObserver(down);
    ro.observe(b);
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(down);
    mo?.observe(b, { childList: true, subtree: true, characterData: true });
    b.addEventListener("scroll", onScroll, { passive: true });
    b.addEventListener("load", down, true);
    return () => { ro.disconnect(); mo?.disconnect(); b.removeEventListener("scroll", onScroll); b.removeEventListener("load", down, true); };
  }, []);
  return (
    <div className={`km-thread${className ? ` ${className}` : ""}`} ref={box} aria-label="Conversation">
      {!items.length && <p className="km-thread-empty">{empty ?? "Nothing yet."}</p>}
      {older && items.length > 0 && (older.loading
        ? <p className="km-older" role="status">Loading earlier messages…</p>
        : <button type="button" className="km-older" onClick={askOlder}>Earlier messages</button>)}
      {items.map((i, n) => (
        <Fragment key={i.key}>
          {(n === 0 || dayName(items[n - 1].at) !== dayName(i.at)) && <div className="km-day">{dayName(i.at)}</div>}
          {i.kind === "event" ? <div className="km-ev">{i.text}</div>
            : i.kind === "note" ? <div className="km-note">{i.head && <small>{i.head}</small>}<Folded text={i.body} fold={long > 0} mentions={mentions} /></div>
            : <Bubble i={i} long={long} tapbacks={tapbacks.get(i.key)} />}
        </Fragment>
      ))}
    </div>
  );
}

/** Words that fold to two lines when there are more (measured, so it fits the bubble's width), with Show all and back. */
function Folded({ text, fold, mentions }: { text: string; fold: boolean; mentions?: string[] }) {
  const look = useLook();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!fold || !el || open) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, fold, open]);
  if (!text) return <div className="km-pre"><span className="km-faint">(nothing in it)</span></div>;
  return (
    <>
      <div ref={box} className={`km-pre${fold && !open ? " km-fold" : ""}`}>{markLinks(text, (words) => mentions?.length ? markMentions(words, mentions) : words)}</div>
      {fold && (long || open) && <button type="button" className={`${look.link} km-more`} onClick={() => setOpen(!open)}>{open ? "Show less" : "Show all"}</button>}
    </>
  );
}

const VERB: Record<string, string> = { "👍": "liked", "❤️": "loved", "👎": "disliked", "😂": "laughed at", "‼️": "emphasized", "❓": "questioned" };
const said = (t: Tapback) => `${t.who ?? (t.side === "us" ? "You" : "They")} ${VERB[t.emoji] ?? `reacted ${t.emoji} to`} this · ${new Date(t.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;

function Bubble({ i, long, tapbacks }: { i: Extract<ThreadItem, { kind: "message" }>; long: number; tapbacks?: Tapback[] }) {
  // An email opens like one in Mail: click (or Enter on) the bubble. A button inside it (Show all) still does its own thing.
  const open = i.onOpen;
  const opens = open ? {
    role: "button", tabIndex: 0, title: "Open the email as they saw it", "aria-label": `Open the email${i.subject ? ` “${i.subject}”` : ""}`,
    onClick: (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("button, a") && !getSelection()?.toString()) open(); },
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); open(); } },
  } : {};
  return (
    <div className={`km-msg ${i.side}${i.failed ? " failed" : ""}${i.later ? " km-is-later" : ""}${tapbacks?.length ? " km-has-tap" : ""}`}>
      <div className={`km-b${open ? " km-opens" : ""}`} {...opens}>
        {tapbacks?.length ? (
          // Like a phone: the reaction on the bubble's top corner, on the side away from the person who sent it. Inside
          // the bubble, not the message, whose width is the line under it when that's wider (v1.8.3)
          <span className="km-tap" role="img" aria-label={tapbacks.map(said).join("; ")} title={tapbacks.map(said).join("\n")}>
            {tapbacks.map((t, n) => <span key={n} className={`km-tap-one ${t.side}`}>{t.emoji}</span>)}
          </span>
        ) : null}
        {i.subject && <b className="km-subject">{i.subject}</b>}
        {(i.body || !i.attachments) && <Folded text={i.body} fold={long > 0} />}
        {i.attachments && <div className="km-attach">{i.attachments}</div>}
      </div>
      {i.meta && <div className="km-meta">{i.meta}</div>}
      {i.failed && <div className="km-failed">Didn't send{typeof i.failed === "string" && i.failed ? `: ${i.failed}` : ""}</div>}
      {i.sending && <div className="km-meta">Sending…</div>}
      {i.later && <div className="km-meta km-later-line">{i.later}</div>}
    </div>
  );
}
