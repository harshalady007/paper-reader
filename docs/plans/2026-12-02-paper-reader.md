# Paper Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an installable, offline web app that opens EPUBs as paginated, paper-styled book pages on a phone, with adjustable text size and a built-in offline dictionary.

**Architecture:** This is a static site with no build step. ES modules are loaded directly by `index.html`. Pure logic (settings, tap zones, book styles, storage) lives in small modules that are unit-tested in Node. The UI (library, reader, settings panel) wraps epub.js and is tested end-to-end with Playwright in a phone viewport. A service worker caches everything for offline use.

**Tech Stack:** vanilla JS (ES modules), epub.js 0.3.93 plus JSZip 3.10.1 (vendored), IndexedDB, Service Worker, `node:test` with `fake-indexeddb` for unit tests, and Playwright (pre-installed) for e2e tests.

**Spec:** `docs/2026-12-02-paper-reader-design.md`

## Global Constraints
- Reading is paginated only (`flow: "paginated"`). Nothing ever scrolls.
- Page turns are instant, with no transition or animation in the reader. The only motion is the optional e-ink flash, which is off by default.
- Paper theme: background `#F4F1EA`, ink `#1A1A1A`. Night paper: background `#2B2722`, ink `#CFC6B8`. Sepia: background `#EBDDC3`, ink `#3B2F22`. Pure white `#FFFFFF` must never appear as a reading background.
- Default font is Literata (bundled, OFL). Text is justified and hyphenated by default.
- Tap zones: left 30% goes to the previous page, the centre band (30–70% horizontally, middle 60% vertically) opens the menu, and everything else goes to the next page.
- Nothing leaves the device. There are no network calls except loading the app itself.
- It must work in iOS Safari 16+ and Android Chrome 110+. Tests use a 390×844 viewport.
- All paths are relative, because the app is served from `https://<user>.github.io/paper-reader/`.

## Review Focus
1. **EPUB with no cover image.** The library shows a typographic placeholder (title and author on paper) and does not break. Test in Task 5.
2. **Non-EPUB, corrupt or DRM-locked file.** The app shows the message "This book can't be opened. It may be DRM-protected or damaged." and nothing is stored. Test in Task 5.
3. **Publisher CSS forcing white backgrounds, colours or fonts.** The paper theme still wins. Test in Task 6, using a fixture with `body{background:#fff;color:#00f}`.
4. **Reload or reinstall mid-book.** The book reopens at the same page. Test in Task 6.
5. **Adding the same file twice.** There is one library entry, not two. Test in Task 4 (db) and Task 5 (UI).

---

## File Structure
```
index.html              shell: #library and #reader views, settings sheet
manifest.webmanifest    PWA manifest (file_handlers + share_target for .epub)
sw.js                   offline cache of app shell, vendor, fonts
css/app.css             UI chrome styles (library, header/footer, settings sheet, flash)
js/app.js               boot, view switching (hash routes #/ and #/read/<id>)
js/settings.js          defaults, clamp, load/save (localStorage)
js/zones.js             tap/swipe → action mapping
js/themes.js            settings → epub.js theme rules
js/db.js                IndexedDB books/positions/locations
js/library.js           library view + add-book flow
js/reader.js            epub.js rendition, navigation, header/footer, position save
js/settings-panel.js    settings sheet UI
vendor/epub.min.js, vendor/jszip.min.js
fonts/Literata-*.woff2, fonts/SourceSerif4-*.woff2, fonts/Inter-*.woff2
icons/icon-192.png, icons/icon-512.png, icons/maskable-512.png
tests/fixtures/make_epubs.py   generates fixture EPUBs
tests/unit/*.test.mjs
tests/e2e/*.spec.mjs
package.json            scripts: test:unit, test:e2e, serve
```

---

### Task 1: Scaffold, vendor libraries, fixtures, test runners

**Files:** Create `package.json`, `index.html` (empty views), `js/app.js` (boots, shows `#library`), `vendor/*`, `fonts/*`, `tests/fixtures/make_epubs.py`, `tests/e2e/smoke.spec.mjs`, `.gitignore`.

**Interfaces:**
- Produces: `npm run serve` (static server on :4173 via `npx http-server -p 4173 -c-1`), `npm run test:unit` (`node --test tests/unit`), `npm run test:e2e` (`npx playwright test --trace off`), fixtures in `tests/fixtures/out/`: `basic.epub` (3 chapters, ~40 pages, has cover), `nocover.epub`, `whitecss.epub` (publisher CSS `body{background:#fff;color:#00f;font-family:Comic Sans MS}`), `corrupt.epub` (random bytes).

- [ ] Step 1: `git init`, write `package.json` with devDependencies `fake-indexeddb@6`, `http-server@14`, `@playwright/test` matching the pre-installed playwright version.
- [ ] Step 2: Download `epubjs@0.3.93/dist/epub.min.js` and `jszip@3.10.1/dist/jszip.min.js` into `vendor/`. Download Literata, Source Serif 4 and Inter woff2 files (regular, italic, bold) from the Google Fonts / fontsource npm packages into `fonts/`.
- [ ] Step 3: Write `make_epubs.py` (stdlib `zipfile`, `mimetype` stored first and uncompressed) and run it with `python3 -I tests/fixtures/make_epubs.py`.
- [ ] Step 4: Write the smoke test: load `/index.html`, expect `#library` visible and no console errors. Run `npm run test:e2e` and expect PASS.
- [ ] Step 5: Commit `chore: scaffold paper reader`.

### Task 2: Settings and tap zones

**Files:** Create `js/settings.js`, `js/zones.js`, `tests/unit/settings.test.mjs`, `tests/unit/zones.test.mjs`.

**Interfaces:**
- Produces:
  - `DEFAULTS = {font:"literata", size:110, lineHeight:1.5, margin:"medium", justify:true, theme:"paper", einkFlash:false}`. `size` is a percentage in the range 80–200 in steps of 10. `lineHeight` is in the range 1.2–2.0. `margin` is one of `"narrow"|"medium"|"wide"`. `theme` is one of `"paper"|"night"|"sepia"`. `font` is one of `"literata"|"sourceserif"|"inter"`.
  - `normalize(partial: object) -> Settings`, which merges with DEFAULTS, clamps numbers and replaces unknown enum values with the default.
  - `loadSettings(storage = localStorage) -> Settings`. Corrupt JSON returns DEFAULTS.
  - `saveSettings(s: Settings, storage = localStorage) -> void`
  - `zoneFor(x: number, y: number, w: number, h: number) -> "prev"|"next"|"menu"`
  - `swipeAction(dx: number, dy: number) -> "prev"|"next"|null`. This returns null unless `|dx| > 40` and `|dx| > |dy|`. A negative dx means "next".

- [ ] Step 1: Write the tests. `normalize({size:500}).size === 200`. `normalize({theme:"neon"}).theme === "paper"`. `loadSettings({getItem:()=>"{bad"}) ` deep-equals DEFAULTS. `zoneFor(50,400,390,844)==="prev"`, `zoneFor(195,422,390,844)==="menu"`, `zoneFor(195,50,390,844)==="next"`, `zoneFor(350,422,390,844)==="next"`. `swipeAction(-60,5)==="next"`, `swipeAction(60,5)==="prev"`, `swipeAction(20,0)===null`, `swipeAction(50,80)===null`.
- [ ] Step 2: Run `npm run test:unit` and expect FAIL (the modules are missing).
- [ ] Step 3: Implement both modules.
- [ ] Step 4: Run `npm run test:unit` and expect PASS.
- [ ] Step 5: Commit `feat: settings and tap zones`.

### Task 3: Book styles (paper look injected into EPUB content)

**Files:** Create `js/themes.js`, `tests/unit/themes.test.mjs`.

**Interfaces:**
- Consumes: the `Settings` shape from Task 2.
- Produces: `THEMES = {paper:{bg,ink}, night:{bg,ink}, sepia:{bg,ink}}` with the Global Constraints values, `MARGINS = {narrow:"4%", medium:"7%", wide:"11%"}`, and `bookRules(s: Settings) -> object` (an epub.js `themes.register` rules object).

- [ ] Step 1: Write the tests. The `bookRules` output for `{theme:"night"}` has `body.background` equal to `"#2B2722 !important"` and `body.color` equal to `"#CFC6B8 !important"`. The rules for `"*"` (except images) force `color: inherit !important` and `background: transparent !important`. `body` `font-family` starts with `"Literata"` and ends with `!important`. With `justify:true` the `p` rules include `text-align: justify !important` and `hyphens: auto !important`. With `justify:false` they use `text-align: start`. The `p` rule has `text-indent: 1.5em` and `margin: 0`. `h1,h2,h3` are centred and not justified. `img` has `max-width:100%` and `max-height:95vh`. No output value contains `#FFFFFF` or `#fff`.
- [ ] Step 2: Run the tests and expect FAIL.
- [ ] Step 3: Implement. `@font-face` for the bundled fonts is injected separately by the reader (Task 6) through `rendition.themes.font` / `hooks.content`. `bookRules` only references the family names.
- [ ] Step 4: Run the tests and expect PASS.
- [ ] Step 5: Commit `feat: paper book styles`.

### Task 4: Local storage of books, positions and locations

**Files:** Create `js/db.js`, `tests/unit/db.test.mjs` (`import "fake-indexeddb/auto"`).

**Interfaces:**
- Produces (all async), with DB `paper-reader` v1 and stores `books` (key `id`) and `meta` (key `id`):
  - `bookId(buf: ArrayBuffer) -> Promise<string>`, the SHA-256 hex digest via `crypto.subtle`. Identical files get the same id, which is how duplicates are prevented.
  - `putBook({id, title, author, cover: Blob|null, file: ArrayBuffer, addedAt}) -> Promise<void>`
  - `listBooks() -> Promise<Array<{id,title,author,cover,addedAt,lastOpenedAt,progress}>>`, sorted by `lastOpenedAt ?? addedAt`, newest first, with no `file` field.
  - `getBookFile(id) -> Promise<ArrayBuffer|null>`
  - `deleteBook(id) -> Promise<void>`, which also deletes the meta.
  - `savePosition(id, cfi: string, progress: number) -> Promise<void>`, which also sets `lastOpenedAt`.
  - `getMeta(id) -> Promise<{cfi?, progress?, locations?: string, lastOpenedAt?}>`
  - `saveLocations(id, json: string) -> Promise<void>`

- [ ] Step 1: Write the tests: a put/list round trip; putting the same id twice leaves `listBooks().length === 1`; `savePosition` then `getMeta` returns the cfi and progress; list order follows `lastOpenedAt`; `deleteBook` removes both book and meta; the `bookId` of identical buffers is equal and of different buffers differs.
- [ ] Step 2: Run them and expect FAIL.
- [ ] Step 3: Implement with raw IndexedDB and a small `tx(store, mode, fn)` promise helper.
- [ ] Step 4: Run them and expect PASS.
- [ ] Step 5: Commit `feat: on-device book storage`.

### Task 5: Library view and adding books

**Files:** Create `js/library.js`, `tests/e2e/library.spec.mjs`. Modify `index.html`, `css/app.css`, `js/app.js`.

**Interfaces:**
- Consumes: `db.js` (Task 4).
- Produces: `renderLibrary(root: HTMLElement) -> Promise<void>` and `addFiles(files: FileList|File[]) -> Promise<{added:number, failed:string[]}>`. Opening a book navigates to `#/read/<id>`. A long-press (600ms) on a cover shows "Remove book?", which calls `deleteBook`.
- Add flow: read the file as an ArrayBuffer, compute `bookId`, open it with `ePub(buf)`, await `book.loaded.metadata` and `book.coverUrl()` (convert to a Blob), then `putBook`. Any exception adds the file name to `failed` and shows a toast with the exact copy from Review Focus #2.
- Look: a paper background, a grid of 2 columns of covers at a 2:3 ratio with a thin `#1A1A1A22` border, title and author below in Literata, and progress shown as "12%". The empty state reads "Your library is empty. Tap + Add book to open an EPUB." The "+ Add book" button is a text button with a hidden `<input type=file accept=".epub,application/epub+zip" multiple>`.

- [ ] Step 1: Write the e2e tests. Uploading `basic.epub` shows 1 card with the fixture title. Uploading `basic.epub` again still shows 1 card. Uploading `nocover.epub` shows a `.cover-placeholder` containing the title. Uploading `corrupt.epub` shows the toast text and the card count is unchanged. Long-press then confirm removes the card. The empty state text is visible on a fresh profile.
- [ ] Step 2: Run them and expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run them and expect PASS.
- [ ] Step 5: Commit `feat: library and add book`.

### Task 6: Reader with real pages

**Files:** Create `js/reader.js`, `tests/e2e/reader.spec.mjs`. Modify `index.html`, `css/app.css`, `js/app.js`.

**Interfaces:**
- Consumes: `db.js`, `themes.bookRules`, `zones.zoneFor`/`swipeAction`, `settings.loadSettings`.
- Produces: `openReader(root: HTMLElement, id: string) -> Promise<Reader>`, where `Reader = {next():Promise, prev():Promise, applySettings(s:Settings):void, close():void, onMenu(cb):void}`.
- Rendition: `book.renderTo(el, {flow:"paginated", spread:"none", width:"100%", height:"100%", allowScriptedContent:false})`. Register `bookRules(s)` as theme "user" and select it. Inject `@font-face` into each content document via `rendition.hooks.content`.
- Input: listen to `click`, `touchstart` and `touchend` on the rendition's content documents (`rendition.on("click")` / `"touchstart"`/`"touchend"`), map them through `zoneFor`/`swipeAction`, and also handle the `ArrowLeft`/`ArrowRight`/`PageUp`/`PageDown` keys. There is no CSS transition on any reader element.
- Header: the book title (one line, ellipsis, 12px, ink at 55% opacity). Footer: `"<page> · <percent>%"`, where page is the location index + 1. Until locations are ready it shows only the chapter title. Locations come from `book.locations.generate(1024)` on first open, stored with `saveLocations`, and loaded with `book.locations.load` afterwards.
- Position: on `relocated`, call `savePosition(id, loc.start.cfi, percent)`, debounced by 500ms and also flushed on `visibilitychange` to hidden. On open, `rendition.display(meta.cfi)` is called if a position was saved.
- The back gesture or "Library" in the menu calls `close()` and goes to `#/`.

- [ ] Step 1: Write the e2e tests (390×844, `basic.epub` added through the UI). Opening the book shows the title in the header. A click at (350,422) changes the footer page from 1 to 2. A click at (40,422) goes back to 1. The iframe body's computed `overflow-y` is not `scroll` and `document.scrollingElement.scrollHeight` of the page is ≤ viewport. The iframe body's computed background is `rgb(244, 241, 234)`. With `whitecss.epub`, the iframe body's computed background is `rgb(244, 241, 234)`, the `p` colour is `rgb(26, 26, 26)` and the font family starts with "Literata". Turning to page 5, reloading and reopening shows page 5. A click at (195,422) shows `#menu`.
- [ ] Step 2: Run them and expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run them and expect PASS.
- [ ] Step 5: Commit `feat: paginated reader`.

### Task 7: Settings sheet, themes and e-ink flash

**Files:** Create `js/settings-panel.js`, `tests/e2e/settings.spec.mjs`. Modify `index.html`, `css/app.css`, `js/reader.js`.

**Interfaces:**
- Consumes: `settings.*`, `Reader.applySettings`, `Reader.onMenu`.
- Produces: `openSettings(root, current: Settings, onChange: (s)=>void) -> {close()}`. The sheet slides in with no animation, opening from the bottom over a 40% veil. It has "Aa−/Aa+" (size ±10), a line-spacing segmented control (1.3/1.5/1.8), a margins segmented control, three font buttons rendered in their own font, three theme swatches, a "Justify" toggle, an "E-ink refresh" toggle and a "Library" link. Every change calls `normalize`, then `saveSettings`, then `onChange`, and the reader re-applies it while keeping the current CFI.
- E-ink flash: when it is on, each page turn shows a full-screen `#flash` div at ink colour for 80ms, then paper colour for 60ms, then hides it. This uses `setTimeout` and display toggles, not CSS transitions.
- The app UI chrome (library, header and footer) follows the theme too, through `document.documentElement.dataset.theme` and CSS variables `--paper` and `--ink`.

- [ ] Step 1: Write the e2e tests. Selecting Night makes the iframe body background `rgb(43, 39, 34)` and the app `html` background match, and the setting persists after reload. Aa+ increases the iframe `p` computed font-size, and after turning to page 5 then pressing Aa+, the visible chapter is unchanged and the footer page is not 1 (the reader does not jump back to the start). With E-ink refresh on, `#flash` becomes visible on a page turn and is hidden 300ms later. With it off, `#flash` never becomes visible.
- [ ] Step 2: Run them and expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run them and expect PASS.
- [ ] Step 5: Commit `feat: reading settings and e-ink flash`.

### Task 7b: Offline dictionary (press and hold a word)

**Files:** Create `tools/build_dict.py`, `dict/<a..z,_>.json` (generated, committed), `js/dict.js`, `tests/unit/dict.test.mjs`, `tests/e2e/dict.spec.mjs`. Modify `js/reader.js`, `index.html`, `css/app.css`, `sw.js` (precache dict shards).

**Interfaces:**
- `build_dict.py` reads the WordNet 3.1 database files (npm `wordnet-db`) and writes one shard per first letter (`_` for anything else). Each shard maps `lemma` (lowercase, spaces kept) to `[[pos, gloss], ...]`, where pos is one of `n|v|adj|adv`, the gloss has its examples stripped, there are at most 6 senses, and senses are in WordNet order. It also writes `dict/exc.json`, which merges the irregular forms from the WordNet `.exc` files (`{"ran":["run"],...}`).
- `js/dict.js`:
  - `candidates(word: string) -> string[]`, a morphy-style list: the lowercased word, irregular forms from exc, then detachment rules (`-s,-ses→s,-xes→x,-zes→z,-ches→ch,-shes→sh,-ies→y,-ed,-ed→e,-ing,-ing→e,-er,-est,-er→e,-est→e`), with duplicates removed and order kept. Leading and trailing punctuation and curly apostrophes are stripped, and `'s` is dropped.
  - `lookup(word: string, fetchShard = defaultFetch) -> Promise<{word, senses:[[pos,gloss]]} | null>`, which returns the first candidate that has an entry. Shards are cached in memory.
- Reader: a long-press of 500ms with no movement over 10px on a word in the iframe gets the word under the finger via `caretRangeFromPoint`/`caretPositionFromPoint` and expands it to word boundaries. It then shows `#dict-card` at the bottom: the word in bold, then up to 3 senses as "*noun* — gloss", and "More" expands to all of them. If nothing is found it shows "No definition found for “xyz”." Tapping anywhere closes the card. A long-press never turns the page or opens the menu. Native text selection and the iOS callout are suppressed in the book (`-webkit-user-select:none; -webkit-touch-callout:none` injected into content).

- [ ] Step 1: Build the dictionary: `npm i -D wordnet-db@3.1.14`, `python3 -I tools/build_dict.py node_modules/wordnet-db/dict dict/`. Check that the total gzipped size is ≤ 20 MB and that `dict/r.json` contains "run".
- [ ] Step 2: Write the unit tests: `candidates("Running")` includes "run"; `candidates("ran")` includes "run" (via exc); `candidates("cities")` includes "city"; `candidates("“Hello,”")[0]==="hello"`; `lookup("running")` returns word "run" with a `v` sense; `lookup("qwzx")` returns null. The tests load shards from disk through an injected fetchShard.
- [ ] Step 3: Write the e2e test. Long-pressing (touch, 600ms) on a known word in `basic.epub` shows `#dict-card` containing that word and a sense. The footer page is unchanged. A tap closes the card. Long-pressing a nonsense word shows the "No definition found" text.
- [ ] Step 4: Run the tests and expect FAIL. Implement. Run them and expect PASS.
- [ ] Step 5: Commit `feat: offline dictionary`.

### Task 8: Installable and offline

**Files:** Create `manifest.webmanifest`, `sw.js`, `icons/*`, `tests/e2e/pwa.spec.mjs`. Modify `index.html`, `js/app.js`.

**Interfaces:**
- Manifest: `name:"Paper Reader"`, `short_name:"Paper"`, `start_url:"./"`, `scope:"./"`, `display:"standalone"`, `background_color:"#F4F1EA"`, `theme_color:"#F4F1EA"`, icons at 192/512 plus maskable (a simple open-book glyph in `#1A1A1A` on paper, generated by `tools/make_icons.py` with PIL, committed). `file_handlers: [{action:"./", accept:{"application/epub+zip":[".epub"]}}]` and a `share_target` (POST, multipart, `files:[{name:"book", accept:[".epub","application/epub+zip"]}]`) to `./share`.
- `sw.js`: precache every app file under the cache name `paper-reader-v1` (cache-first). It intercepts POST `./share`, stashes the file in a cache entry `/__shared__` and redirects to `./#/shared`. `app.js` picks it up from there and calls `addFiles`. `launchQueue` (file_handlers) also calls `addFiles`.
- iOS meta tags: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=default`, `apple-touch-icon`, and `viewport-fit=cover` with safe-area padding on the header and footer.
- On first book add, call `navigator.storage.persist()`.

- [ ] Step 1: Write the e2e tests: the manifest is linked and parses; the service worker is registered and controlling after reload; after `context.setOffline(true)` and a reload, the library still renders and a previously added book opens to its saved page.
- [ ] Step 2: Run them and expect FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run them, then the full `npm run test:unit && npm run test:e2e`, and expect all PASS.
- [ ] Step 5: Commit `feat: installable offline PWA`.

### Task 9: Publish to GitHub Pages (needs the user's GitHub connected and an empty `paper-reader` repo)

- [ ] Step 1: `add_repo` with the user's `<username>/paper-reader` (push access), add the remote and push `main`.
- [ ] Step 2: Add `.github/workflows/pages.yml` (official `actions/upload-pages-artifact@v3` plus `actions/deploy-pages@v4`, uploading the repo root minus `tests/`, `docs/` and `node_modules/`), or enable Pages from the branch via `gh api`. Push.
- [ ] Step 3: Verify that `https://<username>.github.io/paper-reader/` returns 200 and that the manifest loads.
- [ ] Step 4: Give the user the link and the install steps for Android ("Install app" in the Chrome menu) and iPhone (Share → Add to Home Screen).

---

## Addendum: e-ink look and page slider

### Task 10: E-ink theme
**Files:** `js/settings.js` (theme `eink` default, `ghosting:false`), `js/themes.js` (`THEMES.eink={bg:'#DAD9D4',ink:'#262626'}`, `scopeCss(css, scope)`, eink rules: `-webkit-text-stroke:0.25px` on body, `img{filter:url(#pr-16)}`), `js/reader.js` (inject 16-level SVG filter into content), `css/app.css` (eink tokens, `#grain` overlay, flat sheets), `js/settings-panel.js` (E-ink swatch, Ghosting toggle), `js/ghost.js` (`showGhost(fragment, css)`), `js/app.js` (flash every page if einkFlash, plus every 6th turn when ghosting).
Tests: unit eink colours, contrast 10–16:1, default theme `eink`, `scopeCss`; e2e iframe bg `rgb(218, 217, 212)`, `#grain` visible in eink and hidden in paper, ghosting on shows `#ghost` after a turn and the 6th turn flashes and clears it, ghosting off never shows `#ghost`.

### Task 11: Book-wide pages, slider, back, contents
**Files:** `js/pages.js` (pure: `globalPage(counts, sec, page)`, `locate(counts, n) -> {sec, page}`, `total(counts)`), `js/pagemap.js` (`measure(book, settingsKey, el) -> counts[]` via hidden rendition), `js/reader.js` (footer "Page N of M" + "%", `goToPage(n)`, `goToHref(href)`, `pageInfo()`, `onPages(cb)`), `js/nav-panel.js` (slider, back, contents), `index.html`, `css/app.css`.
Tests: unit pages.js round trips; e2e footer `Page 1 of N`, tap gives `Page 2`, slider to page 7 gives footer `Page 7`, Back returns to page 2, Contents → Chapter 2 gives `Page counts[0]+1`, reopening keeps the book-wide page, A+ increases M.
