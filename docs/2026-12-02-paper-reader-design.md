# Paper Reader: design

## Intent
Make reading EPUBs on a phone feel like reading a book on a Kindle. The phone screen can't become e-ink, so the app copies what makes e-ink reading calm: paper-toned pages, crisp dark text, real pages instead of scrolling, instant page turns, and nothing on screen except the book.

## Goals
- Open the user's own EPUB files and show them as real pages, with tap-to-turn.
- Use book typography: a serif font, justified and hyphenated text, generous margins, first-line indents and book-style chapter headings.
- Use a paper look: an off-white "paper" (not pure white) with near-black "ink". A "night paper" theme uses warmer, dimmer paper with dark-grey ink, not a black screen.
- Keep the edges quiet: the book title at the top and a page number and % read at the bottom. Tapping the centre opens the settings, which close again.
- Provide a library of covers. Each book reopens exactly where it was left.
- Install to the home screen and work fully offline on Android and iPhone.
- Text size can be made larger or smaller in steps (80%–200%), keeping the current page.
- Built-in English dictionary: press and hold a word and a definition card appears at the bottom. Tap to close. It works offline and lookups never leave the phone (WordNet 3.1, bundled).

## Non-goals (v1)
Highlights, notes, search, non-English dictionaries, pronunciation audio, sync between devices, buying or downloading books from stores, PDF support, and DRM-protected EPUBs (for example Kindle or Kobo purchases), which can't be opened.

## Anti-goals (a failure even if it works)
- Scrolling text, or sliding or curling page animations.
- Bright pure-white backgrounds, coloured UI chrome, or any motion while reading.
- Visible app clutter (toolbars, buttons, banners) while reading.
- Sending books anywhere. Everything stays on the phone.

## Approaches
1. **Installable web app (PWA) (chosen).** It works on Android and iPhone with no app store, it is the fastest to deliver, and it works offline. Trade-off: less device control, so there are no volume-key page turns on iPhone.
2. **Native Android app.** This gives the tightest feel and volume-key turns, but it is Android-only and needs a hand-installed APK.
3. **Flutter cross-platform app.** It runs on both phones, but getting it onto a phone needs app stores or developer tooling.

The user picked option 1.

## Decided
- The app is an installable web app (PWA).
- It handles EPUB only.
- Reading is paginated, never scrolled.
- Dictionary: bundled offline WordNet (user picked this over online and hybrid options).
- Hosting is GitHub Pages on the user's GitHub account. Claude pushes the updates.

## Builder's calls (proposed, open to correction)
- **Rendering:** epub.js (pinned version) in paginated mode, with JSZip. A custom stylesheet is injected into book content to enforce the paper look and typography. The publisher's fonts and colours are overridden by default.
- **Page turn:** the change is instant. An optional "e-ink refresh" setting (off by default) briefly flashes the page dark and back to light on each turn.
- **Tap zones:** the left 30% goes back, the right 70% goes forward, and the centre band opens settings. Swipe left and right also turn pages. Volume keys turn pages where the browser allows it (Android).
- **Settings:** font (a bundled serif such as Literata, a second serif, and a sans), text size, line spacing, margins, justification on or off, and theme (Paper, Night paper, plus optional Sepia).
- **Storage:** book files, covers, reading positions (epub.js CFI) and settings live in IndexedDB on the device. The page asks the browser for persistent storage so books aren't evicted.
- **Adding books:** an "Add book" file picker. On Android the app also registers as a share/open target for .epub files where supported.
- **Offline:** a service worker caches the app shell and fonts.
- **Location display:** epub.js generates locations once per book, and the result is cached so page numbers and % read are stable.
- **Hosting:** a static site with no server code.

## Constraints
- It must work in Safari on iPhone and Chrome on Android, phone-sized and portrait-first. Landscape is supported but not tuned.
- There is no backend and no accounts.

## Update 2026-12-02: e-ink look and page slider (approved by user)
- **E-ink theme (new default):** neutral light-grey page `#DAD9D4`, soft ink `#262626` (contrast ≈ 12:1, close to E Ink Carta's 15:1, unlike a phone's very high contrast). Matte grain overlay over the whole screen, slightly heavier text, pictures reduced to 16 grey levels. Optional ghosting (a faint after-image of the previous page) cleared by a black-white refresh every 6 pages. Flat UI (no shadows, no dimming overlay). Paper, Night and Sepia remain.
- **Page numbers are book-wide:** "Page N of M", counted exactly by laying out each chapter at the current screen size and text settings. They are recounted in the background after a settings change.
- **Page slider:** the centre tap opens the settings sheet with a slider on top ("Page N of M · chapter"). Dragging previews the page and chapter, and releasing jumps there. "‹ Back to page X" returns to the place before the jump. A **Contents** list jumps to chapters.
