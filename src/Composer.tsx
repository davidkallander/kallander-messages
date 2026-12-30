import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { markMentions, mentionedNames } from "./mentions";
import { useLook } from "./look";
import { finds, MANY } from "./people";
import { loadDraft, saveDraft } from "./drafts";
import { laterChoices, laterProblem, laterWhen, localInput } from "./later";

// The reply box (David, Oct 31, 2026): how (Text, Email, a private Note…), who (when there's more than one person to
// write to), the subject for an email, and the words. ⌘ Enter sends. An email can open in a larger window, like Mail's.

export interface ChannelOption {
  key: string;
  label: string;
  /** Needs a subject (email). */
  subject?: boolean;
  /** Why it can't send right now ("Texting starts in December"): shown under the box, and Send stays off. */
  off?: string;
  /** What the empty box says. Defaults to the label and who it's to: "Text Ann". */
  placeholder?: string;
  /** Lines tall. */
  rows?: number;
  /** Doesn't go to anyone (a private note): no To. */
  private?: boolean;
}

export interface Person {
  id: string;
  name: string;
  /** Why this way can't reach them ("no mobile number"): shown, and they can't be picked. */
  why?: string;
  /** Their full name, for the tip. */
  title?: string;
  /** Which one they are, under their name when finding them ("921 N Alder St · Tenant · (425) 555-0106") (v1.17.0). */
  detail?: string;
  /** What finds them besides the name and detail: every address, a number (v1.17.0). */
  find?: string;
}

/** A saved reply (David, Nov 6, 2026): words kept by the app, put into the box at the cursor from the reply box's
 *  Saved replies menu, like GHL's snippets. */
export interface SavedReply {
  id: string;
  name: string;
  body: string;
}

export type SendResult = null | undefined | string | { problem: string; sent: boolean };

/** A picture or file put on a message from the reply box (v1.6.0): uploaded by the app, sent as the app decides. */
export interface Attachment { name: string; url: string; size: number; type?: string }

export interface ComposerProps {
  channels: ChannelOption[];
  /** The way it starts on. If it changes before anyone picks, the box follows (texting connected after it loaded). */
  channel?: string;
  /** Who each way can write to. Leave it out when there's only ever one person (the conversation's). */
  people?: (channel: string) => Person[];
  /** Who's picked to begin with, for a way. */
  defaultTo?: (channel: string) => string[];
  /** Who it's to now, and whether someone picked them (false: the app's own choice), so the app can show only what was
   *  said with them (v1.17.0). */
  onTo?: (to: string[], byHand: boolean) => void;
  /** Start a message from elsewhere (a Text button on the card): bump n to start another. */
  request?: { channel: string; to?: string[]; n: number; /** false: pick the way and who without taking the cursor (v1.8.2) */ focus?: boolean } | null;
  /** The subject it starts with (Re: their last one). */
  subject?: string;
  /** Sends it. Returns nothing when it went, else what went wrong (and whether some of it went). With `at` (send later),
   *  the app keeps it and sends it then: an ISO time. */
  send: (p: { channel: string; to: string[]; subject: string; body: string; files: Attachment[]; at?: string }) => Promise<SendResult>;
  /** Send later (v1.11.0): a clock beside Send with Tomorrow morning, Tomorrow afternoon, Monday morning and a date and
   *  time of their own; `send` gets `at`. Not on a private note. Leave out for none. */
  later?: boolean;
  onSent?: (channel: string) => void;
  /** Email can open in a larger window. */
  bigWindow?: boolean;
  /** The app's own sheet for the larger window; a plain one otherwise. */
  renderWindow?: (p: { title: string; onClose: () => void; children: ReactNode }) => ReactNode;
  /** One line until it's clicked into, like Messages on a Mac, so the conversation gets the room (David, Nov 3, 2026).
   *  Who it's to, Text / Email / Note and the subject show once it's open; it folds back when left empty. On by default. */
  compact?: boolean;
  /** Saved replies to put in the box (a menu beside Text / Email / Note). Leave out to show none. */
  replies?: SavedReply[];
  /** Fills a reply in for who it's to (their first name…) before it goes in the box. */
  fill?: (body: string, p: { channel: string; to: string[] }) => string;
  /** Keeps what's written as a draft for this conversation (the same key as its row in the inbox), so it's still there
   *  after leaving the page or reloading. Leave out to keep no drafts. */
  draftKey?: string;
  /** Pictures and files (a 📎 beside the box): the app uploads each and says what's allowed. Leave out for none. */
  /** Teammates' first names a private note can @mention (v1.7.0): highlighted as typed, with "Deborah will be told"
   *  under the box. The app does the telling. Leave out for none. */
  mentions?: string[];
  attach?: {
    upload: (file: File) => Promise<Attachment>;
    /** The file picker's types ("image/*,.pdf"). */
    accept?: string;
    /** What a way does with them, under the box ("Photos go as pictures"); a way with no note can't take files. */
    note?: (channel: string) => string | undefined;
  };
}

/** The To line's box for a customer with many people (v1.17.0): type an address, a name or a number, and pick. */
function FindPerson({ people, to, onPick }: { people: Person[]; to: string[]; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [shut, setShut] = useState(false);
  const id = useId();
  const hits = q.trim() ? people.filter((x) => !to.includes(x.id) && finds(q, [x.title ?? "", x.name, x.detail ?? "", x.find ?? ""].join(" "))).sort((a, b) => Number(!!a.why) - Number(!!b.why)) : [];
  const shown = hits.slice(0, 8), open = !!q.trim() && !shut;
  const pick = (x: Person | undefined) => { if (!x || x.why) return; onPick(x.id); setQ(""); setAt(0); };
  return (
    <span className="km-find" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShut(true); }}>
      <input type="search" value={q} placeholder={`Find one of ${people.length}: address, name or number`} aria-label="Find who it's to" autoComplete="off"
        role="combobox" aria-expanded={open} aria-controls={id} aria-activedescendant={open && shown[at] ? `${id}-${at}` : undefined}
        onFocus={() => setShut(false)} onChange={(e) => { setQ(e.target.value); setAt(0); setShut(false); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); if (open) pick(shown[at]); }
          else if (!open) return;
          else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setShut(true); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, shown.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
        }} />
      {open && <span className="km-find-list" id={id} role="listbox" aria-label="People">
        {shown.map((x, i) => (
          <button key={x.id} id={`${id}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={i === at} disabled={!!x.why} className={i === at ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(x)}>
            <b>{x.title || x.name}</b><small>{[x.detail, x.why].filter(Boolean).join(" · ")}</small></button>))}
        {!shown.length && <span className="km-find-none">Nobody here matches that.</span>}
        {hits.length > shown.length && <span className="km-find-none">{hits.length - shown.length} more. Keep typing to narrow it.</span>}
      </span>}
    </span>
  );
}

export function Composer(p: ComposerProps) {
  const look = useLook();
  const touched = useRef(false);
  const first = p.channels.find((c) => c.key === p.channel) ?? p.channels[0];
  // A draft left in this conversation picks up where it was (its way, who, subject and words)
  const kept = (() => { const d = loadDraft(p.draftKey); return d && p.channels.some((c) => c.key === d.channel) ? d : null; })();
  if (kept) touched.current = true;
  // Whether someone picked who it's to: the first one found takes over from the app's choice, the next is added (v1.17.0)
  const chosen = useRef(!!kept);
  const [channel, setChannel] = useState(kept?.channel ?? first.key);
  const [to, setTo] = useState<string[]>(() => kept?.to ?? p.defaultTo?.(first.key) ?? []);
  const [subject, setSubject] = useState(kept?.subject ?? p.subject ?? "");
  const [body, setBodyState] = useState(kept?.body ?? "");
  const [files, setFilesState] = useState<Attachment[]>(kept?.files ?? []);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  // Every change to the words, way, who or subject is kept as the draft
  const now = useRef({ channel: kept?.channel ?? first.key, to: kept?.to ?? [] as string[], subject: kept?.subject ?? p.subject ?? "", body: kept?.body ?? "", files: kept?.files ?? [] as Attachment[] });
  const keep = (patch: Partial<typeof now.current>) => {
    now.current = { ...now.current, ...patch };
    if (p.draftKey) saveDraft(p.draftKey, now.current.body.trim() || now.current.files.length ? now.current : null);
  };
  const setBody = (v: string) => { setBodyState(v); keep({ body: v }); };
  const setFiles = (v: Attachment[]) => { setFilesState(v); keep({ files: v }); };
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [big, setBig] = useState(false);
  const [open, setOpen] = useState(false);
  // Folding back to one line waits for a click elsewhere to finish (v1.11.2; David, Nov 18, 2026). The box getting
  // smaller moves the conversation above it, so folding on the press moved a button out from under the pointer before
  // the release and the click did nothing.
  const root = useRef<HTMLDivElement>(null);
  const pressing = useRef(false);
  const lastUp = useRef(0);
  const foldLater = useRef(false);
  const fold = () => {
    const el = root.current;
    if (el && el.contains(document.activeElement)) return;
    if (now.current.body.trim() || now.current.files.length) return;
    setOpen(false);
  };
  // On a phone the keyboard covers the bottom of the page but doesn't change vh, so a "40vh" box ran past the part
  // you can see and couldn't be scrolled (Deborah, Dec 10, 2026). Tell the CSS how tall the visible part is.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const set = () => document.documentElement.style.setProperty("--km-vvh", `${vv.height}px`);
    set();
    vv.addEventListener("resize", set);
    return () => { vv.removeEventListener("resize", set); document.documentElement.style.removeProperty("--km-vvh"); };
  }, []);
  // A press that never becomes a click (a drag) still folds it, a moment later
  const fallback = () => setTimeout(() => { if (foldLater.current) { foldLater.current = false; fold(); } }, 400);
  useEffect(() => {
    const down = () => { pressing.current = true; };
    const up = () => { pressing.current = false; lastUp.current = Date.now(); if (foldLater.current) fallback(); };
    // The click has landed on what was under the pointer: now it can fold
    const click = () => { if (!foldLater.current) return; foldLater.current = false; setTimeout(fold, 60); };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("pointerdown", down, true); document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true); document.removeEventListener("click", click, true);
    };
  }, []);
  const text = useRef<HTMLTextAreaElement>(null);
  const area = useRef<HTMLTextAreaElement | null>(null);
  const [menu, setMenu] = useState(false);
  const menuBox = useRef<HTMLSpanElement>(null);
  const [laterMenu, setLaterMenu] = useState(false);
  const [laterAt, setLaterAt] = useState("");
  const laterBox = useRef<HTMLSpanElement>(null);
  // The menu closes on a click anywhere else (the box keeps the typing focus, so leaving it isn't a blur)
  useEffect(() => {
    if (!menu) return;
    const away = (e: MouseEvent) => { if (!menuBox.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [menu]);
  useEffect(() => {
    if (!laterMenu) return;
    const away = (e: MouseEvent) => { if (!laterBox.current?.contains(e.target as Node)) setLaterMenu(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [laterMenu]);
  const ch = p.channels.find((c) => c.key === channel) ?? first;
  const pick = (k: string, who?: string[]) => { const t = who?.length ? who : p.defaultTo?.(k) ?? []; setChannel(k); setTo(t); setProblem(""); now.current = { ...now.current, channel: k, to: t }; if (now.current.body.trim() || now.current.files.length) keep({}); };
  // Another conversation in the same box: its own draft, or an empty box
  const shownKey = useRef(p.draftKey);
  useEffect(() => {
    if (shownKey.current === p.draftKey) return;
    shownKey.current = p.draftKey;
    const d = loadDraft(p.draftKey);
    const k = d && p.channels.some((c) => c.key === d.channel) ? d : null;
    touched.current = !!k; chosen.current = !!k;
    const c = k?.channel ?? (p.channels.find((x) => x.key === p.channel) ?? p.channels[0]).key;
    const t = k?.to ?? p.defaultTo?.(c) ?? [];
    now.current = { channel: c, to: t, subject: k?.subject ?? p.subject ?? "", body: k?.body ?? "", files: k?.files ?? [] };
    setChannel(c); setTo(t); setSubject(now.current.subject); setBodyState(now.current.body); setFilesState(now.current.files); setProblem("");
  }, [p.draftKey]);

  // Until someone picks, the box follows the app's choice of way (and who, as the conversation changes)
  useEffect(() => { if (!touched.current && p.channel && p.channel !== channel) pick(p.channel); }, [p.channel]);
  const dflt = (p.defaultTo?.(channel) ?? []).join(" ");
  // Not under words already typed: a text coming in from someone else mustn't change who they go to (v1.17.0)
  useEffect(() => { if (!touched.current && !(now.current.body.trim() && now.current.to.length)) { setTo(dflt ? dflt.split(" ") : []); now.current.to = dflt ? dflt.split(" ") : []; } }, [dflt]);
  useEffect(() => { if (!touched.current && p.subject !== undefined) { setSubject(p.subject); now.current.subject = p.subject; } }, [p.subject]);
  useEffect(() => {
    if (!p.request) return;
    touched.current = true;
    if (p.request.to?.length) chosen.current = true;
    pick(p.request.channel, p.request.to);
    if (p.request.focus !== false) text.current?.focus();
  }, [p.request?.n]);

  useEffect(() => { p.onTo?.(to, chosen.current); }, [to.join(" "), chosen.current]);
  const people = ch.private ? [] : p.people?.(channel) ?? [];
  const picked = to.filter((id) => people.some((x) => x.id === id && !x.why));
  const lots = people.length > MANY;
  const choose = (id: string) => {
    const t = chosen.current ? [...to.filter((y) => y !== id), id] : [id];
    chosen.current = true; touched.current = true;
    setTo(t); keep({ to: t });
  };
  const names = picked.map((id) => people.find((x) => x.id === id)!.name);
  const canMention = !!ch.private && !!p.mentions?.length;
  const told = canMention ? mentionedNames(body, p.mentions!) : [];
  const mirror = useRef<HTMLSpanElement>(null);
  const place = ch.placeholder ?? `${ch.label}${names.length ? ` ${names.join(" and ")}` : people.length ? " …" : ""}`;
  const canAttach = !!p.attach && !!p.attach.note?.(channel);
  const sending = canAttach ? files : [];
  const disabled = busy || uploading || (!body.trim() && !sending.length) || !!ch.off || (!!ch.subject && !subject.trim()) || (people.length > 0 && !picked.length);
  const addFiles = async (list: FileList | null) => {
    if (!list?.length || !p.attach) return;
    setUploading(true); setProblem("");
    const added: Attachment[] = [];
    try { for (const f of Array.from(list)) added.push(await p.attach.upload(f)); }
    catch (e) { setProblem((e as Error).message || "That file didn't upload."); }
    if (added.length) setFiles([...now.current.files, ...added]);
    setUploading(false);
    if (picker.current) picker.current.value = "";
    setOpen(true);
  };

  const send = async (at?: Date) => {
    if (disabled) return false;
    setBusy(true); setProblem("");
    let ok = false;
    try {
      const out = await p.send({ channel, to: picked, subject: ch.subject ? subject.trim() : "", body: body.trim(), files: sending, ...(at ? { at: at.toISOString() } : {}) });
      const why = typeof out === "string" ? out : out?.problem ?? "";
      const sent = !out || (typeof out === "object" && out.sent);
      if (why) setProblem(why);
      if (sent) { setBodyState(""); setFilesState([]); if (ch.subject) setSubject(p.subject ?? ""); now.current = { ...now.current, body: "", subject: p.subject ?? "", files: [] }; saveDraft(p.draftKey, null); p.onSent?.(channel); }
      ok = sent && !why;
    } catch (e) { setProblem((e as Error).message || "That didn't send. Try again."); }
    setBusy(false);
    return ok;
  };
  const go = (at?: Date) => void send(at).then((ok) => ok && setBig(false));
  const canLater = !!p.later && !ch.private;
  const [laterWhy, setLaterWhy] = useState("");
  const goLater = (at: Date) => {
    const why = laterProblem(at);
    if (why) { setLaterWhy(why); return; }
    setLaterMenu(false); setLaterWhy("");
    go(at);
  };
  // A saved reply goes in where the cursor is (in place of anything selected), and the cursor ends up after it
  const putReply = (r: SavedReply) => {
    setMenu(false);
    const words = p.fill ? p.fill(r.body, { channel, to: picked }) : r.body;
    const el = area.current;
    const out = insertAt(body, el ? el.selectionStart : body.length, el ? el.selectionEnd : body.length, words);
    setBody(out.text);
    requestAnimationFrame(() => { const t = area.current; if (t) { t.focus(); t.setSelectionRange(out.caret, out.caret); } });
  };
  const replies = !ch.private && p.replies?.length ? p.replies : [];
  // One line until it's clicked into (and while nothing's written)
  const small = (p.compact ?? true) && !open && !big && !body.trim() && !files.length;

  const top = (
    <div className={`km-compose-row${people.length ? " has-to" : ""}`}>
      {people.length > 0 && (
        <span className={`km-to${people.length > MANY ? " many" : ""}`}><span className="km-faint">To</span>
          {(lots ? people.filter((x) => to.includes(x.id)) : people).map((x) => {
            const on = to.includes(x.id) && !x.why;
            return <button key={x.id} type="button" className={`km-chip${on ? " on" : ""}`} disabled={!!x.why} title={x.why ? `${x.title ?? x.name}: ${x.why}` : x.title}
              aria-pressed={on} onClick={() => { touched.current = true; chosen.current = true; const t = on ? to.filter((y) => y !== x.id) : [...to, x.id]; setTo(t); keep({ to: t }); }}>{x.name}{x.why && <small> · {x.why}</small>}</button>;
          })}
          {lots && <FindPerson people={people} to={to} onPick={choose} />}
        </span>
      )}
      {!big && p.channels.length > 1 && (
        <span className={`${look.segment} km-how`} role="group" aria-label="Send as">
          {p.channels.map((c) => <button key={c.key} type="button" className={channel === c.key ? "on" : ""} aria-pressed={channel === c.key} onClick={() => { touched.current = true; pick(c.key);
            // Among many people, whoever was found stays who it's to; one this way can't reach says so, and Send waits (v1.17.0)
            if (lots && chosen.current) { setTo(to); keep({ to }); } }}>{c.label}</button>)}
        </span>
      )}
      {replies.length > 0 && (
        <span className="km-replies" ref={menuBox} onKeyDown={(e) => { if (e.key === "Escape" && menu) { e.stopPropagation(); setMenu(false); } }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenu(false); }}>
          <button type="button" className="km-expand km-replies-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} aria-label="Saved replies" title="Saved replies">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 4h14v16l-7-4-7 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
          </button>
          {menu && (
            <span className="km-replies-menu" role="menu" aria-label="Saved replies">
              <b className="km-replies-head">Saved replies</b>
              {replies.map((r) => (
                <button key={r.id} type="button" role="menuitem" onClick={() => putReply(r)} title={r.body}>
                  <span>{r.name}</span><small>{(p.fill ? p.fill(r.body, { channel, to: picked }) : r.body).replace(/\s+/g, " ").slice(0, 90)}</small>
                </button>
              ))}
            </span>
          )}
        </span>
      )}
      {canAttach && (
        <>
          <button type="button" className="km-expand km-attach-btn" disabled={uploading} onClick={() => picker.current?.click()} aria-label="Add a picture or file" title="Add a picture or file">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <input ref={picker} type="file" multiple hidden accept={p.attach!.accept} onChange={(e) => void addFiles(e.target.files)} />
        </>
      )}
      {p.bigWindow && ch.subject && !big && <button type="button" className="km-expand" onClick={() => setBig(true)} aria-label="Write in a larger window" title="Write in a larger window">⤢</button>}
    </div>
  );
  const fields = (
    <>
      {ch.subject && !small && <input className="km-subj" aria-label="Subject" placeholder="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); keep({ subject: e.target.value }); }} />}
      {files.length > 0 && (
        <div className="km-files">
          {files.map((f, i) => (
            <span key={f.url} className={`km-file${canAttach ? "" : " off"}`} title={canAttach ? f.name : `${f.name}: ${ch.label} can't take files`}>
              {/\.(jpe?g|png|gif|webp|heic)$/i.test(f.name) ? <img src={f.url} alt="" /> : <span aria-hidden="true">📎</span>}
              <span className="km-file-name">{f.name}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
        </div>
      )}
      <div className={`km-write${(ch.rows ?? 2) > 2 && !small ? " tall" : ""}${big ? " big" : ""}`}>
        {(() => {
          const area_ = <textarea ref={(el) => { area.current = el; if (!big) text.current = el; }} rows={big ? 16 : small ? 1 : ch.rows ?? 2} value={body} placeholder={place} aria-label={place} onChange={(e) => setBody(e.target.value)}
            onScroll={(e) => { if (mirror.current) mirror.current.scrollTop = e.currentTarget.scrollTop; }}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go(); } }} />;
          // A note's @mentions, highlighted under the words as they're typed: a copy of the text behind the box, in
          // the same place and size, with only the marks showing through
          if (!canMention) return area_;
          return <span className="km-area">
            <span ref={mirror} className="km-mirror" aria-hidden="true">{markMentions(body, p.mentions!)}{"\n"}</span>
            {area_}
          </span>;
        })()}
        {canLater && (
          <span className="km-later" ref={laterBox} onKeyDown={(e) => { if (e.key === "Escape" && laterMenu) { e.stopPropagation(); setLaterMenu(false); } }}>
            <button type="button" className="km-later-btn" disabled={disabled} aria-haspopup="menu" aria-expanded={laterMenu} aria-label="Send later" title="Send later"
              onClick={() => { setLaterWhy(""); if (!laterAt) setLaterAt(localInput(laterChoices()[0].at)); setLaterMenu(!laterMenu); }}>
              <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {laterMenu && (
              <span className="km-replies-menu km-later-menu" role="menu" aria-label="Send later">
                <b className="km-replies-head">Send later</b>
                {laterChoices().map((c) => (
                  <button key={c.label} type="button" role="menuitem" onClick={() => goLater(c.at)}>
                    <span>{c.label}</span><small>{laterWhen(c.at)}</small>
                  </button>
                ))}
                <span className="km-later-pick">
                  <input type="datetime-local" aria-label="Date and time to send" value={laterAt} min={localInput(new Date())} onChange={(e) => { setLaterAt(e.target.value); setLaterWhy(""); }} />
                  <button type="button" className="km-later-go" onClick={() => goLater(new Date(laterAt))}>Schedule</button>
                </span>
                {laterWhy && <small className="km-later-why" role="alert">{laterWhy}</small>}
              </span>
            )}
          </span>
        )}
        <button type="button" className="km-send" disabled={disabled} onClick={() => go()} aria-label={ch.private ? `Add ${ch.label.toLowerCase()}` : "Send"} title={`${ch.private ? `Add ${ch.label.toLowerCase()}` : "Send"} (⌘ Enter)`}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {canMention && told.length > 0 && !small && <p className="km-compose-note km-told">🔔 {told.join(" and ")} will be told</p>}
      {(ch.off || problem || uploading || (files.length > 0 && !small)) && <p className={`km-compose-note${problem ? " km-err" : ""}`} role={problem ? "alert" : undefined}>
        {problem || ch.off || (uploading ? "Uploading…" : canAttach ? p.attach!.note!(channel) : `${ch.label} can't take files: they stay here for a text or email.`)}</p>}
    </>
  );
  const title = `${ch.label}${names.length ? ` ${names.join(" and ")}` : ""}`;

  return (
    <div ref={root} className={`km-compose${small ? " small" : ""}`} onFocus={() => { foldLater.current = false; setOpen(true); }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null) || body.trim()) return;
        // A mouse moves focus on the press, a finger after it lifts (just before the click): either way, wait for the click
        if (pressing.current) foldLater.current = true;
        else if (Date.now() - lastUp.current < 500) { foldLater.current = true; fallback(); }
        else setOpen(false);
      }}
      // Its buttons (To, Text / Email / Note) keep the typing where it is: Safari doesn't focus a clicked button, which
      // would otherwise look like leaving the box and fold it before the click lands
      onMouseDown={(e) => { if (open && !(e.target as HTMLElement).closest("textarea, input")) e.preventDefault(); }}>
      {big ? (
        <>
          <p className="km-compose-note">Writing in the larger window. <button type="button" className={look.link} onClick={() => setBig(false)}>Bring it back here</button></p>
          {p.renderWindow
            ? p.renderWindow({ title, onClose: () => setBig(false), children: <div className="km-window-body">{top}{fields}</div> })
            : <PlainWindow title={title} onClose={() => setBig(false)}><div className="km-window-body">{top}{fields}</div></PlainWindow>}
        </>
      ) : <>{!small && top}{fields}</>}
    </div>
  );
}

/** The box's words with `piece` put in from `a` to `b` (a selection is replaced), and where the cursor goes after it.
 *  A piece going into the middle of words gets a space on either side where it needs one. */
export function insertAt(text: string, a: number, b: number, piece: string) {
  const start = Math.max(0, Math.min(a, text.length)), end = Math.max(start, Math.min(b, text.length));
  const before = text.slice(0, start), after = text.slice(end);
  const lead = before && !/\s$/.test(before) ? " " : "";
  const trail = after && !/^\s/.test(after) ? " " : "";
  const put = lead + piece + trail;
  return { text: before + put + after, caret: (before + lead + piece).length };
}

/** The larger window when the app has no sheet of its own. */
function PlainWindow({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const look = useLook();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="km-window-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="km-window" role="dialog" aria-modal="true" aria-label={title}>
        <div className="km-window-head"><b>{title}</b><button type="button" className={look.button} onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}
