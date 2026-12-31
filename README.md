# kallander-messages

Messages for every CRM David builds: the conversation list, the conversation, and the reply box, working like Messages
on a Mac and iPhone. Ranger Ops and the Legacy CRM use it today. Change it here once and each app picks up the change
when it moves to the new version.

What's shared: how the screen is laid out and how it behaves. That covers Needs reply, the unread dot, Done, Mark
unread, the round Read and Done buttons, the right-click menu, the iPhone swipe, the arrow keys, ⌘ Enter to send, and
the larger email window.

What each app keeps: its own database tables, how it sends (GHL, Twilio, Resend…), its colors and font, and its own
buttons.

## The pieces

| Piece | What it is |
|---|---|
| `buildInbox(messages, states)` | Groups messages into conversations and works out Needs reply, unread and Done. |
| `<MessagesInbox>` | The whole page: search, filters, the list, and a slot for the right side. |
| `<PaneHead>`, `<MarkButtons>` | The top of a conversation: back, picture, name, Mark read / Mark as Done. |
| `<Thread items>` | The bubbles: theirs left, ours right, a line per day, calls in the middle, notes. |
| `<Composer>` | The reply box: Text / Email / Note, who it's to, subject, ⌘ Enter, saved replies (`replies`, `fill`), drafts kept in the browser (`draftKey`: the conversation's key), and pictures and files (`attach`: the app uploads; `send` gets `files`, v1.6.0). |
| `drafts` on `<MessagesInbox>` | Shows a red **Draft:** in place of a conversation's last message when its reply box has one (v1.5.0). |
| `attachments` on a Thread message | Pictures and files shown in the bubble under the words (v1.6.0). |
| `mentions` on `<Composer>` and `<Thread>` | Teammates' first names: an @mention in a private note is highlighted as it's typed, the box says who'll be told, and the saved note shows it highlighted (v1.7.0). The app does the telling. `findMentions` / `mentionedNames` find them. Color: `--km-mention`. |
| `mentions` on `<Composer>` and `<Thread>` | Teammates' first names: an @mention is highlighted as it's typed in a private note, with "Deborah will be told" under the box, and in the saved note (v1.7.0). The app does the telling. `findMentions`, `mentionedNames`, `markMentions` are exported too. |
| Reactions on `<Thread>` | A "👍 to “…”" (Android) or "Liked “…”" (iPhone) text shows as the emoji on the corner of the text it's about, like a phone, instead of its own bubble; one that matches no earlier text stays a bubble. Give each message `from` (a first name) for "Amanda liked this" on hover. `reactions={false}` turns it off (v1.8.0). |
| Group messages show, but don't answer | A message with `group: true` (one copy of a group email or text) is the newest in the list and reads "Group text: …" or "Group email: …", but it doesn't take a conversation off Needs reply (v1.10.0; David, Nov 15, 2026). |
| A reaction is "got it" | `buildInbox` doesn't put a conversation on Needs reply (or unread) for a reaction (👍, ❤️, 😂, iPhone's "Liked …", "Loved …"), a reaction taken back, or a text that's only a 👍 or a heart; words with it still count, and a ❓ or 👎 still does (v1.9.1; David, Nov 15, 2026). `isAcknowledgement(body)` is the test, also from `@kallander/messages/reactions` for an app's server, which has no React (v1.8.1). |
| `request.focus` on `<Composer>` | `false` sets who it's to and the way (Text, Email) without moving the cursor into the box: for a To: line where someone is still typing names (v1.8.2). |
| `<EmailWindow>`, `onOpen` on a Thread message | An email as the customer saw it: give an email's message `onOpen` and clicking its bubble (or Enter on it) calls it; the app finds the email's HTML and shows `<EmailWindow subject lines html text loading onClose>`. The HTML sits in a frame that runs nothing in it, its links open in a new tab, and with no copy its words show with a line saying so. On a phone it fills the screen. Render it through a portal (`createPortal(…, document.body)`) so nothing on the page clips it (v1.9.0). |
| Send later on `<Composer>` and `<Thread>` | `later` puts a clock beside Send: Tomorrow morning (8:15 AM), Tomorrow afternoon (1:15 PM), Monday morning (8:15 AM; a quarter past, v1.11.1), or a date and time of their own (at least 5 minutes ahead, within a year). `send` then gets `at` (an ISO time); the app keeps the message and sends it then. Not on a private note. Give a waiting message `later` (a line such as "Sends Tue 8:00 AM · Cancel") and its bubble shows dashed, like Send Later on an iPhone. `laterChoices`, `laterWhen`, `laterProblem`, `localInput` are exported for the app's own pickers (v1.11.0; David, Nov 18, 2026). |
| The box folds after the click | Clicking away from an empty reply box folds it back to one line only once the click has landed (a mouse's or a finger's), so the conversation moving up never pulls a button out from under the pointer (v1.11.2; David, Nov 18, 2026). |
| `scheduled` on `<MessagesInbox>` | A conversation with a message waiting to send later shows "Scheduled Thu 8:15 AM:" ahead of its last message (a draft still shows first). The app passes `scheduled(key)` returning the time, or nothing. Color: `--km-accent` (v1.12.0; David, Nov 19, 2026). |
| Taps on phones | Under 760px wide the back link is 44 tall, and the round Send and clock buttons, the reply box's small square buttons and the To chips answer taps in a larger area around them, as on an iPhone (v1.12.1; David, Nov 19, 2026). |
| Long drafts on phones | With the keyboard open, the reply box grows to about a third of what's visible above it, then scrolls inside itself, so Send and the Text / Email / Note buttons stay on screen. The Composer tells the CSS the visible height (`--km-vvh`, from the visual viewport) (v1.12.2; Deborah, Dec 10, 2026). |
| Tight top on phones | `<PaneHead tight>`: under 760px, ‹ Messages sits on the same line as the name and the gaps shrink, so more of the conversation shows. Off by default; the app can also move its own buttons (the Legacy CRM puts Open family beside the name) (v1.13.0; David, Dec 14, 2026). |
| Earlier messages | `<Thread older={{ load, loading }}>`: the app loads a conversation's newest messages only, and the Thread asks for the next earlier batch as you scroll near its top (or tap **Earlier messages**), keeping your place when they arrive, like Messages on an iPhone. Leave `older` out once everything is loaded. Off by default (v1.14.0; David, Dec 15, 2026). |
| Thanks and okays are "got it" | A text or email that's only a thank-you or an okay ("Thanks!", "Thank you so much 🙏", "Ok thanks Jo", "Sounds good", "Got it, will do"), at most 40 characters and with no question mark, counts like a 👍: it doesn't put a conversation on Needs reply or make it unread. `isThanks(body)` is the test, inside `isAcknowledgement` (v1.15.0; David, Dec 16, 2026). |
| Read without Done | `done={false}` on `<MessagesInbox>` and `<MarkButtons>`: no Mark as Done on the row, the swipe, the right-click menu or the conversation's top, for an app where tapping Read is what takes a conversation off Needs reply, like the dot on an iPhone. "Waiting on Maria" still shows when you wrote last. Off by default. A row's `dot` (defaults to `unread`) lets an app show the dot only on the person's own conversations while Read / Unread follow everyone's mark (v1.15.0; the Legacy CRM, David, Dec 16, 2026). |
| A page at a time | `more={{ load, loading }}` on `<MessagesInbox>`: the app loads conversations a page at a time, and the next page loads as the end of the list scrolls into view (or with "More conversations"). The end of the list sits inside the scrolling list and is watched against it (v1.16.1); before that it was always on screen and every page loaded at once. `onSearch(q)` hands the app the search box's words so it can find conversations it hasn't loaded yet. Both optional (v1.16.0; the Legacy CRM, David, Dec 16, 2026). |
| Many people on the To line | Past 8 people, `<Composer>` shows only who's picked and a box to find anyone else by address, name or number (`detail` and `find` on a person). Someone found takes the place of whoever the app had picked; the next is added. `onTo` tells the app who it's to, so it can show only what was said with them. An incoming message never changes who words already typed go to (v1.17.0). |
| Links | A web address (`https://…` or `www.…`) in a message or a note is a link that opens in a new tab; tapping one in an email's bubble opens the link, not the email. `findLinks` and `markLinks` are exported (v1.18.0; David, Dec 31, 2026). |
| `<MessagesLook>` | Hands the package the app's own button, segmented-control, tag and link classes. |

## Dropping it into a new CRM

1. Install it (one line in a terminal, in the CRM's folder):

   ```bash
   npm install github:davidkallander/kallander-messages#v1.0.0
   ```

2. Database: copy `sql/messages-starter.sql` into the CRM's numbered SQL files and change the lines marked `CHANGE`.

3. In the app's entry file (`src/main.tsx`), load the styles before the app's own and pass its controls:

   ```tsx
   import { MessagesLook } from "@kallander/messages";
   import "@kallander/messages/messages.css";
   import "./styles.css";
   // …
   <MessagesLook value={{ button: "btn small", segment: "seg", tag: "pill", link: "link" }}><App /></MessagesLook>
   ```

4. Your colors: in the app's `styles.css`, set the `--km-…` variables to the app's own colors. The top of
   `src/messages.css` lists every variable with a note on what it colors. Ranger Ops maps them to its green, Legacy to
   navy and gold.

5. Write one small file that loads the CRM's messages, turns each one into the package's shape (`conversation`,
   `direction`, `channel`, `body`, `sent_at`…), and calls `buildInbox`. Then render `<MessagesInbox>` with a pane that
   holds `<PaneHead>`, `<Thread>` and `<Composer>`. Copy from a working example:
   - Ranger Ops: `src/lib/inbox.ts`, `src/components/MessagesPage.tsx`, `src/components/Conversation.tsx`
   - Legacy CRM: `src/lib/inbox.ts`, `src/components/InboxPage.tsx`, `src/components/FamilyThread.tsx`

6. Give the page a height in the app's CSS (it fills the box it's given): `.km-inbox.your-class { height: … }`.

## Changing it

1. Make the change here and run `npm test` and `npm run typecheck`.
2. Try it in both apps before releasing. Each app links to this folder while it's being worked on:
   `npm install ../kallander-messages` (Legacy: `../../kallander-messages`). Put it back to the GitHub version before
   committing the app.
3. Raise the version in `package.json` (1.0.1 for a fix, 1.1.0 for something new), commit, push, and tag it:
   `git tag v1.1.0 && git push origin v1.1.0`.
4. In each app, move to the new version when you're ready: `npm install github:davidkallander/kallander-messages#v1.1.0`,
   check it in the preview, and release the app as usual.

An app only changes when it's moved to a new version, so a change made for one app can't break the other by surprise.

## Rules every app follows

- Opening a conversation doesn't mark it read in Ranger Ops (Mark read is a choice). The Legacy CRM still marks it read
  when opened. The package supports both ways; each app decides.
- A message that didn't send isn't an answer: the conversation stays on Needs reply.
- Done marks it read. Mark unread takes Done off. Mark read clears Mark unread.
- Never put real customers' or families' details in this repository's tests. Use made-up people.
