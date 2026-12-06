# AGENTS.md — Bend 2 pocket workshop

A web page for writing, checking, proving and running Bend 2 programs, phone
first. Bend's own checker and JavaScript compiler run inside the page; there
is no server. This file records the design choices made so far, so that whoever
works on the page next keeps them, or changes them on purpose.

- Shipped as one standalone file, `bend-workshop.html` (= `dist/index.html`)
- Tracks the latest Bend: currently 2.0.40, commit 624dd9f of bendlang/bend
  (the tag `v2.0.40`: bendlang/bend's `main` stopped at 2.0.35, releases are
  tagged on their own line, so an upgrade takes the newest tag)
- Owner's priorities: proof work on a phone, staying current with Bend, no
  surprises (privacy, lost work, silent failures)

## Ground rules

These shape every feature. Break one only with a reason written down here.

1. **Bend's code is used as it is.** `bend.ts`, `comp.ts` and `safe.ts` are
   bundled unmodified. What they need from Node is shimmed (`shim/`); what the
   page needs from them is read from their exports, or from their source at
   build time (the operator table). No fork, no patch. A Bend upgrade is a
   rebuild plus the tests.
2. **One self-contained HTML file.** Everything inlined: bundle, styles,
   guide, examples. It must work from `file://`, from any host, and in the
   claude.ai viewer, whose CSP forbids outside requests, may forbid blob
   workers, and forbids `eval`. Each feature degrades rather than breaks:
   worker → page, `new Function` → `<script>`, storage → none.
3. **Phone first.** It must work at 360 px with touch only. Nothing depends on
   hover alone (hover only adds a tooltip). Buttons wrap instead of running off
   a card. The key bar has the symbols phone keyboards hide, and a game pad
   appears for windows.
4. **The checker is the judge.** Every edit the page makes on its own is
   checked before it is written or offered: Split, Lemma, Rewrite,
   Constructors/Solve, law⇄def, operators⇄calls, `#goal:` marks. A candidate that does not type is shown greyed with
   the checker's reason, never hidden without a word. Every write of the agent
   is checked right after it lands, and the verdict goes back to the agent;
   only the checker's verdict says a proof is done.
5. **Limits defer, they never remove.** A budget decides what runs by itself
   and what waits for a tap, and the waiting state is visible: a dashed
   `Constructors…` button, a "goals past these wait" verdict. No feature
   disappears because a file is large.
6. **Mirror the CLI.** The verdict (`ALL PROOFS CHECK` / `SOME PROOFS FAIL`),
   the error excerpt with its caret, and the reading of imports and quantities
   follow `main.ts` and `bend.ts`. When the CLI changes, the page follows.
7. **Nothing is lost.** Every page-made edit goes through the browser's undo
   stack, as one step (`ed_rewrite` replaces only what differs, through
   `execCommand`, whether lines change, come or go), and ends in a message
   with *Undo* in the status line. Destructive steps take a snapshot
   first. Opening an example never overwrites work.
8. **No telemetry.** The page makes no request by itself: its fonts are
   inside it. Only where a host refuses inline fonts (claude.ai's viewer)
   does it ask Google Fonts for them, and Settings turns that off. Anything
   else is user-triggered: a hub import, the assistant, a git clone, pull
   or push (to the host, or through the user's own CORS proxy), the user's
   own programs.
9. **English by default, French too.** Every interface string lives in
   `src/i18n.js`. Compiler messages, the guide and example code stay in English.

## Files

```
build.sh, package.json, BEND_COMMIT, AGENTS.md, README.md, .gitignore
third_party/  UniiChat/ (its license, and what memory.js adapts from it),
              fonts/ (JetBrains Mono, Source Serif 4: latin woff2, OFL)
.github/      workflows/pages.yml (build, test, publish), dependabot.yml
scripts/      gen_assets.mjs, gen_examples.mjs, build_html.mjs
core/         entry.ts, shim/        (the bundle around Bend)
              git/                  (the git bundle: isomorphic-git)
src/          the page
ex/           example programs written for the page
static/       the app's icons (the site as a PWA)
tests/node/   unit tests (npm test)
tests/e2e/    Playwright scripts, run_all.py, serve.py, fixtures/
gen/, dist/   what the build writes          (ignored by git)
tests/e2e/shots/, tests/e2e/fixtures/fakehub/  what the tests write (ignored)
```

| Path | What it is |
|---|---|
| `core/entry.ts` | The bundle's API over Bend: `run` (check, goals, emit JS for a run), `emit` (one compiler output), `bendtt` (elaboration to BendTT), `boot`, `base_text`, `INFIX`, `VERSION` |
| `core/shim/` | `node:fs` in memory, `node:path` (POSIX), `os`, `url`, `child_process` and `crypto` stubs, `process`/`Buffer` globals |
| `scripts/gen_assets.mjs` | Writes `gen/assets.ts` (`base.bend`, the effects' `.js`, the operator table read from `bend.ts`, version and commit) and `gen/c_effects.json` (the effects' `.c`/`.h`, for the C output only) |
| `scripts/gen_examples.mjs` | Writes `gen/examples.json`: guide snippets, demos and `ex/` files, titles, notes and groups in every language |
| `build.sh` | esbuild → `dist/bend-core.js` (IIFE global `BendCore`), and `dist/bend-git.js` (global `BendGit`: isomorphic-git, its web HTTP client, and the `buffer` package as the global `Buffer` it expects) |
| `scripts/build_html.mjs` | Inlines the fonts (`third_party/fonts`, as data URLs, named *Workshop Mono* and *Workshop Serif*, being subsets), renders `GUIDE.md`, compresses `gen/c_effects.json` and `dist/bend-git.js` (deflate-raw, base64), splices `opcall.js`, `moves.js`, `memory.js`, `agent.js` and `git.js` into `app.js`, fills `src/index.template.html` → `dist/index.html`; then the site as a PWA, `dist/site/` (the page with its manifest link and mark, `manifest.webmanifest`, `sw.js`, the icons) |
| `src/app.js` | The whole interface, one IIFE, sectioned by `// Name` headers |
| `src/opcall.js` | Operators ⇄ calls: the infix table's climbing, the namespace walk, printing with the fewest parentheses; spliced at `/*__OPCALL__*/` |
| `src/moves.js` | Rename and move: the name scan, the plans (pure, tested in Node), the check before writing, their sheets; spliced at `/*__MOVES__*/` |
| `src/memory.js` | The agent's memory, adapted from UniiChat: the chat, its tree of one-line summaries, the view and its merges, zoom, search, IndexedDB; spliced at `/*__MEMORY__*/` |
| `src/git.js` | Git: the page's file system for it (`gitfs_new`), the working tree ⇄ the project, commit, log, branches, checkout, clone, pull, push, the .git of a zip, the Git sheet and settings; spliced at `/*__GIT__*/` |
| `src/agent.js` | The agent mode: tools, locks, the two loops, the trace, past sessions, its pane; spliced at `/*__AGENT__*/` |
| `src/i18n.js` | `window.BEND_LANGS = { en, fr, pt }`; values are strings or functions |
| `src/index.template.html` | The page's markup, with one About per language (`about-en`, `about-fr`, `about-pt`) |
| `src/style.css` | Tokens for light and dark, mobile layout first, `min-width: 900px` for two columns |
| `src/sw.js` | The site's service worker: the page, manifest and icons cached under the page's hash, everything else to the network; a new version waits for the page's word |
| `static/` | The app's icons (SVG, PNG 192/512, maskable 512, Apple 180) |
| `src/runner-prelude.js` | The host a compiled program expects (process, `require("fs")`, `BEND_SYS`), plus the Window display loop |
| `src/runner-tail.js` | Appended after a compiled program that opens a Window: replaces `io_exit` and the `Window.*` effects |
| `ex/` | Programs written for the page: FizzBuzz, a JS foreign effect, the bounty |
| `tests/node/` | `examples`, `guide`, `opcall`, `moves`, `memory`, `git`, `i18n` (in `npm test`); `core` (a quick look at the bundle); `run` (the harness the others share) |
| `tests/e2e/` | One Playwright script per feature, named for it; `serve.py` serves `dist/` with an optional CSP and gives `shot()` and `fixture()`; `git_server.py` serves bare repositories through `git http-backend` (with or without CORS, a login for pushes) and a CORS proxy; `run_all.py` runs them |

`../bend` must be a clone of bendlang/bend at the commit in `BEND_COMMIT`
(the full hash): `core/entry.ts`, the scripts and the tests read it there.

## Build and publish

```sh
git clone https://github.com/bendlang/bend ../bend
git -C ../bend checkout "$(cat BEND_COMMIT)"
npm ci                                               # esbuild
npm run build                                        # → dist/index.html
npm test                                             # examples, guide snippets, conversions, languages
npm run e2e                                          # the Playwright scripts (python3, playwright)
```

The build is reproducible: the same Bend commit gives the same file (the
commit is abbreviated to 7 characters whatever the clone's depth).

**Versions.** About opens on a card: the workshop's version (the commit it
was built from, with `+` when the tree had uncommitted changes, and that
commit's date, not the build's, so the build stays reproducible), Bend's
version and commit, each linked to its commit on GitHub, then *Source on
GitHub*, *Report an issue* (a new issue, its body holding the versions, no
more), *Copy the versions*, and *Download this page (.html)*: on a web host
the file as served (one request to the page's own address, on the tap);
from `file://` or in the viewer, the page as it was before the app ran (read
by the app's first statement, its script being the page's last, without the
Google Fonts link the head may have added), which opens alone too. `build_html.mjs` reads the commit with git
(`dev` outside a checkout) and the repository from `GITHUB_REPOSITORY`, else
the `origin` remote, else `np/bend-workshop`. The header has no room for a
GitHub icon at 360 px, hence the card.

- **GitHub Pages.** `.github/workflows/pages.yml` runs on every push to `main`
  (and by hand): it checks out the workshop in `workshop/` and Bend, at the
  commit in `BEND_COMMIT`, in `bend/` beside it, then `npm ci`, `npm run build`
  and `npm test`. It uploads `dist/site/` as the site and deploys it.
- **The site is a PWA** (`dist/site/`, written by `build_html.mjs` beside
  `dist/index.html`): the same page with a manifest link, theme colours,
  icons and a `bend-pwa` mark naming its cache (a hash of the page), then
  `manifest.webmanifest`, `sw.js` (`src/sw.js`) and the icons (`static/`:
  the header's logo in white on cobalt, SVG and PNG at 192, 512, maskable
  512, and 180 for iOS, rendered once and kept in the repository). The page
  registers the worker only with the mark, over HTTPS or on localhost, in
  a top-level window (`pwa_init`): the standalone file, `file://`, the
  viewer, a frame and a copy downloaded from the site register nothing and
  ask for nothing, as ground rule 8 wants. The worker keeps the page, the
  manifest and the icons in its cache and serves them from there (offline,
  the page opens, checks and runs); every other request, the AI providers,
  the hub, git remotes, a proxy, goes to the network untouched. A new page
  installs beside the old and waits: a message ("A new version…",
  *Reload*; also in About) lets the user's tap make it take over, never
  while the agent works; the old cache goes. Installed (standalone), the
  page asks for persistent storage (`navigator.storage.persist`): Safari
  clears a site's storage after about a week without a visit, never an
  installed app's. About says whether offline is ready, whether the
  storage is kept, and how to install (*Install as an app* where the
  browser offers it, Share → Add to Home Screen on iOS). Never tried on a
  real phone: downloads from an installed app on iOS (the exports) may
  open a preview rather than save. Pull requests are built and tested, not published. Run by hand, it
  takes a `bend_ref` (a commit, tag or branch) to try a newer Bend without
  pinning it. Pages must be set once to the source "GitHub Actions" in the
  repository's settings. Dependabot keeps the actions and esbuild current.
- **On Pages** the page is served over HTTPS under `/<repo>/`, with no CSP:
  workers, `eval`, downloads of any extension, and direct requests to AI
  providers and the hub (as their CORS allows) all work. Claude through the
  `sample` capability exists only in claude.ai's viewer. Storage
  (localStorage, IndexedDB) belongs to the origin `https://<user>.github.io`,
  which every Pages site of that user shares; the keys all start with
  `bend-play:` and the database is `bend-workshop`.
- **claude.ai's viewer.** Update the existing artifact (keep its URL) with
  favicon 🔀, title "Bend 2 pocket workshop", and capabilities
  `{downloads: true, sample: {}}`. `downloads` exports zips from the viewer;
  `sample` gives the assistant the viewer's Claude.
- Hand out the standalone file too: it is `dist/index.html`.

## Runtime

**Checker.** The bundle runs in a worker made from the page's own copy of its
source, as a blob URL. Without workers it runs on the page, serialized. Stop is
`terminate`. A stack overflow in the worker gets one retry on the page, whose
stack is larger (the emitter recurses deep on big programs).

The in-memory FS has three roots: `/work/` for the workspace (cleared per run),
`/bend/bend2/` for Base and the effects, `/home/.bend/lib/` for hub files (kept
across runs; the page sends them once per worker).

**Running.** A compiled program becomes the source of its own worker, wrapped
in `runner-prelude.js`. Output is batched; Stop is `terminate`. Without workers
it runs through `new Function`, then a `<script>` tag. `IO.args()` gets the
program name, then the active argument set's arguments.

**Documents.** A project holds documents beside its code: plain text
(`is_doc`: .md, .txt, .json, .csv, .yaml, .toml, .org, .rst, .tex, .html…,
not under `test/data/` or `.workshop/`), made by the files' **+** sheet or
uploaded there (*Upload files…*, `files_upload`: the name made safe, a
binary refused saying so), edited in the editor (shown plain, never
checked or run), kept with the project, in the zip and the `.json`, and in
git (`git_own`: tracked, written, read back on checkout, pull and clone; a
clone's README comes in as a document). The Agent tab attaches documents
to a request (*Attached documents*, ticked per project, `state.attach`;
*Upload documents…* adds and attaches at once): they go whole into the
brief, in an `<attached>` section after the files (120,000 characters in
all, the rest left to `read_file`), and the settings and the trace list
them. A document is locked to the agent unless the user unlocks it (the
same chips as the locks, `state.doc_write`), and the brief's rights say
which; one the agent creates is its to update. The hand-over to UniiChat
carries the attached ones.

**Debug.trace.** Bend's foreign code is IO only, so a pure trace is plain
Bend: `debug.bend` (the files' **+** sheet, *Add debug.bend*, which also
imports it as `Debug` into the open file) defines `trace(-A: Type, msg,
x) -> A` and `trace_at(a, -A: Kind(a), msg, x) -> A`, both `x`: they check,
prove and compile anywhere (the CLI, C) as the identity, `msg` built and
dropped. In the workshop's runs (`js_traced`, applied by `run_source`, so
the agent's runs too), the compiled identity, any `$…trace` or
`$…trace_at` of `(_msg_0, _x_0)` returning `_x_0`, prints `trace: msg` to
stderr (`__bend_trace`) and stops at a `debugger` statement, which the
browser's developer tools break on when open. The run's source is named
`bend-program.js` (`//# sourceURL`), worker or page. Bend is strict: the
message and the value are built at the call, innermost first. The
Compiled tab shows the CLI's output, untouched.

**Arguments and files.** A project keeps named argument sets
(`state.argsets`, `state.argset` the active one; Settings: a dropdown, the
set's name and line, New set, Delete the set) and data files
(`state.data`, `{name, b64}`, shown and read as `test/data/<name>`;
Settings: Add files…, New text file, `+ args`, download, delete with Undo).
The prelude gives the program an in-memory file system (`__files`, base64
from `__host.files`): `File.open` reads the data files (ENOENT, EEXIST,
ENOSPC past 16 MB) and may write any path; the files a run wrote come back
(`__host.files_out`) as download links under the output, a text one
foldable to read, each with *Keep in test/data*. Both ride with the
project: `.workshop/project.json` (`{format, id, name, args: {active,
sets}}`) and `test/data/*` in the zip, `args`/`data` in the `.json`, and
in git, where both are tracked and committed (`git_tracked`;
`git_tree_extra` reads them back on checkout, pull and clone).

**Windows.** The official JS IO loop never yields, so a worker running it
cannot hear the page. A program that opens a `Window` therefore gets
`runner-tail.js`: an async copy of `io_run` that yields between frames, and its
own `Window.open/frame/set_title/close`. It follows `io_run` as of 2.0.40:
an effect is a plain function in `$0eff`, called as
`$0eff[op.$](...args, kont)`; one that waits parks itself with `io_park_on`
and answers `undefined`, and a due wait calls its `more()` and resumes `k`
with what it answers; 64 ready effects in a row make way for the other
computations; `Exit` and `Halt` end the loop, a code past 255 as an
error; the scheduler is marked done when it ends. `io_push` and `io_park_on` work on the runtime's `io_active`, which
the tail, being in the program's scope, sets for the copy. Like `io_run`,
the copy fires a due timer even while computations keep the loop busy (it
looks at its waits, kept in deadline order, at each yield). Frames are quadtrees rasterized as
`window_pix` does (2^k square, tl/tr/bl/br, `0xRRGGBB`), posted with a pool of
transferred buffers, at 60 Hz. Key codes follow the native table (lower-case
character, arrows from 63232, modifiers past 65536); a held key repeats as
up-then-down, like X11. A printable character also comes as a `Text`
event after its `Key`, as the native window sends typed text. Pointers
follow 2.0.40's events (W3C's Pointer Events): `Press{id, tool, x, y,
time, button, down}` and `Move{id, tool, x, y, time}` for the mouse
(`Tool.Mouse`), a finger (`Tool.Finger{force, width, height}`) or a pen
(`Tool.Pen{force, tangential, tilt_x, tilt_y, twist}`), positions in the
image's pixels as F32 (past its edge while a button holds it), W3C's
buttons; `Leave` (a pointer with no button down gone off the canvas),
`Lost` (`pointercancel`), `Scroll{x, y, dx, dy}` (the wheel, toward the
top and left, a notch about 1), `Focus{on}` (losing it first lets go of
the keys held). The page sends what the browser says; the prelude gives
the ids and filters as window.c does (`__display.event`): the mouse is id
0, a finger or a pen takes the least free id of 1..15, freed when a finger
lifts or on Leave and Lost; a Key or Press up of nothing down, an event of
an id not live and a Focus that changes nothing are dropped. `Look`
(`Window.grab`) and `Window.fullscreen` answer as the JS lane does (Fail:
a native binary is needed). On the page, without workers, the same loop runs
cooperatively and Stop is a flag read each frame.

> **Coupling.** `runner-prelude.js` and `runner-tail.js` mirror internals of
> the JS runtime in `comp.ts`: `io_run`, `io_park_on`, `io_push`,
> `io_active`, the `$0eff` table keyed by def name (a function per effect
> since 2.0.37), `io_exit`'s arguments (`main` alone since 2.0.40, a pure
> main's value printed by Bend code the compiler adds), `BEND_SYS.select`,
> how `Bool` is represented, the `Event` and `Tool` constructors, how the
> loop orders its waits and when it looks at them, and what the effects
> ask of Node: `fs.openSync`, `writeSync` (with a position since 2.0.40),
> `readvSync` and `fstatSync(...).isFile()` (`File.read` since 2.0.40),
> `require("tty").isatty` (stdout held unless a terminal: the prelude says
> it is one), and `Atomics.wait` on a `SharedArrayBuffer` for a timer with
> nothing else to watch (a page not cross-origin isolated has none: the
> prelude stands in, sleeping through the host). Check them first on every Bend upgrade:
> `window_demos` fails when no window opens, and `timers_busy` runs Bend's
> own `tests/io/within_busy.bend` through both loops and fails unless the
> timer fires and the pipeline ends.

## Checking (entry.ts)

- **Errors first.** In the Output pane an error comes before the goals, so
  it is not lost under them.
- **Copies.** An error `x (consumed more than once)` on a def's parameter
  offers *Copy x*: the body opens with `match x:` / `case +x:` (the body
  shifted under it), or, when it already opens with such a copying match,
  `x` joins it (`match a x:` / `case +a +x:`) rather than a new layer, in
  the order of the def's parameters.
- **`?TODO` is a goal too.** It does not stop the checker, so each one is
  first renamed apart with a name as long (`?Tq00`…, no column moves), and
  its goal comes back named `TODO`: a card like any hole's, one per `?TODO`.
- **Every goal.** The checker stops at the first `?name`. `run` swaps the hole
  for `?TODO` and checks again until done. Columns are mapped back to the
  user's text (`col_back`), and so is the excerpt with its caret. Past 48 goals
  or 4 s, the goals found so far are returned, marked partial.
- **What a goal carries.** Context as printed, plus each variable's quantity
  read from `err.ctx` (the printer omits it), plus the normal form when it
  differs.
- **Verdict.** It mirrors `cli_verdict`/`book_promises`: PASS, or FAIL with the
  defs that rely on `@unsafe` or foreign code.
- **`bendtt`.** It runs `safe_emit` (pure TS) to show what `--verdict` would
  hand the kernel, and which defs it cannot express. The kernel itself is Lean
  and out of a page's reach: claims, the bounty included, need the CLI.

## Compiler outputs

The "Compiled" tab shows what `bend f.bend -o f.<ext>` would write for the
open file (or, from a `.js` or hub file, the last `.bend` file opened). Four
targets, all pure TypeScript, so all within the page's reach:

| Target | From | Note |
|---|---|---|
| JS | `js_book` | needs a `main`; "With the runtime" shows the whole file, else the part between `// Program` and `// Cli` |
| JS module | `js_lib(book, true)` | an ES module exporting each callable def; works for a library, no `main` needed |
| C | `compile_book` | needs a `main`; one file, runtime and program interleaved, so always shown whole |
| BendTT | `safe_emit` | what `--verdict` hands the kernel, headed by the defs out of its scope and those relying on unsafe or foreign code |

- **Lazy.** Nothing is built unless the tab is shown. Only the target picked
  is built. While the tab is shown, typing marks the output stale (dimmed)
  and rebuilds it 1.2 s after typing stops. A tab hidden builds nothing. Each
  output is cached by target, entry and the files' hash (6 kept), so going
  back to a target is instant; JS built by a Run is reused.
- **The C sources.** `compile_book` reads the effects' `.c` sources, which
  nothing else needs. They are kept out of the bundle, carried in the page
  compressed (about 24 KB), and unpacked (`DecompressionStream`) and sent to
  the checker only the first time C is asked for, once per worker. The C
  backend itself (about 94 KB of the bundle) cannot be split off without a
  second copy of Bend's core, so it ships, unused until asked.
- **Errors.** A hole (`?name` or `?TODO`) or a missing `main` gets a plain
  message; any other error, the checker's.
- **Actions.** Copy, and Download with the target's extension. The viewer's
  `downloads` allowlist refuses `.js`, `.c` and `.bendtt`, so there Download
  reports it and Copy remains.
- **Out of reach.** A native binary needs clang; the WASM page of PR #866
  needs emcc.

## Editor

- **Strings over lines.** Bend reads a string to its closing quote,
  newlines included: so do the highlighter (`TOK`), Enter's bracket scan
  (`open_brackets`) and the rename and move scan (`mv_tokens`); a quote
  left open stops at the end of its line, so typing one colours nothing
  past it.
- **Layers.** A transparent `<textarea>` sits over a highlighted `<pre>` and a
  marks layer that underlines the exact error span. Line height is an integer
  in pixels, so the layers never drift. iOS gets a 3 px padding correction.
- **Typing.** Enter auto-indents (`newline_indent`): two more after `:`;
  after an open bracket `(` `[` `{` (a definition's parameters, a
  constructor's fields, a list), its line's indentation and two more, and
  between a bracket and its closer the closer goes on a line of its own at
  the opening line's indentation; inside a bracket with something after
  it on its line, under that first thing; after a line that closed
  brackets opened above, the indentation of the line they opened on.
  Brackets in comments and strings do not count; the scan starts at the
  declaration around the caret. One `insertText`, so one Undo. Tab and Shift-Tab shift by 2.
  Smart quotes and dashes from phone keyboards are turned back into ASCII. The
  key bar inserts through `execCommand`, so undo keeps working.
- **Format** (the file's sheet: a tap on its open tab; Shift+Alt+F).
  Bend's own formatter, `tools/bend-fmt-lsp/src/formatter.ts`, bundled
  unmodified (`Core.format`): indentation by two and token spacing, line
  breaks, blank lines and comments kept, nothing wrapped; it hands the
  source back when it cannot format it safely (its tokens or depths would
  change). The page checks both texts and writes only when the verdict is
  the same, as one undo step with Undo in the message; an already
  formatted file says so. `.bend` files only.
- **Caret per file.** Each file keeps where the caret was and how far the
  editor was scrolled the last time it was open (with the project, so a
  reload gives them back; a hub tab's for the visit only). A click on a tab
  ends by collapsing the selection of an editor that had the focus, so the
  caret is put back again on the next frame.
- **Comments.** `#` at the end of the files bar (and Ctrl+/) comments the
  lines the selection touches out, `# ` at their least indentation, or back
  in when they all are comments; through `execCommand`, so undo works.
- **Find.** ⌕ (and Ctrl+F in the editor) opens a bar over the editor: the
  text, any case, marked in the open file on the marks layer (the current
  one brighter), with its count; Enter and Shift+Enter go on and back,
  Escape closes. The other files holding it are chips under the bar. The
  typing stays in the bar, so a phone keyboard never types into the code.
- **Status line.** The page's messages (*Undo* included) are a line under
  the editor, not a bubble over it: bright while new, dimmed after a few
  seconds, gone later; a message's button stays 30 s. Over an open sheet,
  where the line is hidden, a message floats for a few seconds.
- **Resizes.** A window resize brings the caret back into view only while
  the editor has the focus (a keyboard opening): a phone's find-in-page
  bar resizes the window too, and closing it must leave the page where
  the find took it.
- **Live check.** The live check runs 380 ms after typing stops. A
  `PROOF.bend` in the workspace is checked too, which drives the "laws" badge.
- **Declarations come from the text, not the checker** (`decl_scan`), so
  signatures still work while a file does not check. A declaration runs until
  the next line at column 0, except a `)` closing a multi-line header.

## Goal cards (the proof interface)

One card per hole, under the editor. Each card shows the context (name, then
type), the goal after `⊢`, and a toolbar.

- **Layout.** Types are laid out to the card's width by `pp`. An equality puts
  `{  a` / `== b` / `: T}` on aligned lines; an application breaks one argument
  per line; `->` and `&` break too. Nothing is cut inside a name. Past 8 lines
  a goal folds to 5 with "+N lines"; a tap unfolds it, and hover shows it whole
  in a floating block. The Output pane uses the same layout.
- **Repaints.** Checks and probes repaint the list; it keeps its scroll and
  the field being typed in (its text and caret), and brings the card near
  the caret into view only when the caret moves to another one.
- **Kept cards.** When a hole is replaced, its card stays ("hole replaced, goal
  kept") until the checker gets past the declaration it was in. *Pin* keeps a
  card beyond that. The card for the declaration under the caret is marked and
  scrolled into view.
- **Constructors / Solve.** A goal lists the terms its type is built from:
  constructors with a fresh hole per field, `{==}` for an equality, a pair,
  `0n`/`1n+?`, `[]`/`?h <> ?t`. A type imported as `S` prints as `S.Shape`
  and is built as `S.Circle{..}`: the constructors are looked up through the
  file's import (a project file or a hub module) and written with the alias
  (`ctors_for`, which Split uses too). Every candidate is tried in the checker in
  place of the hole. When exactly one fits and leaves no hole, the button reads
  *Solve* and fills the hole directly. When the file fails already, a
  candidate leaving the same error fits only if that error lies past the
  hole's declaration: one before it, or in it (a parameter consumed twice),
  may stop the checker before the hole, and then anything would look as
  good. Trying runs by itself after a check when
  the file checks in under 400 ms, at most 24 tries per pass, nearest card
  first. Otherwise the button is dashed (`Constructors…`) and tries on a tap.
- **Split.** Tick variables, then *Match*: one `match a b:` over the product of
  their constructors (`Nat`/`List`/`String` sugar, a pair as `Tuple{a, b}`),
  with a named hole per case. With one variable to split, it splits at once.
  Pattern variables take the constructor's field names, renamed only against
  the context, since each case is a scope of its own. A type the file reaches
  only through another module prints as `shapes.Shape`; its constructors need
  an import, which Split (and Constructors) add (`import ./shapes.bend as
  Shapes`). It needs the hole alone on its line and at most 64 cases. When it
  does not apply the button is dimmed, and a tap says why.
- **Lemma.** Tick variables, name the lemma, *Extract*. The variables the goal
  names, and those named by the types of ticked ones, are locked in. Parameters
  keep their quantity (`-x`, `+n`). The lemma goes above the enclosing
  declaration, and above its law and comments, since safe code may only name
  what is above it. Its header is laid out like the demos'; if that misreads,
  it falls back to one line. The hole becomes the call. The result is checked
  before anything is written. The lemma's hole keeps the original hole's name,
  so the card follows it. A template parameter `~f` of the enclosing def,
  which goals print as `def~f`, becomes the lemma's own first parameter,
  typed as the def's header types it, and the call passes `~f`.
- **Rewrite** (any goal, equality or not). Type an equality `e` (a
  hypothesis, a lemma's call; the context's equalities are chips), *Find*:
  its type `{a == b : T}` comes from the checker (a copy where the hole is
  `__eq = e` then the hole), then each place of the goal where `b` stands
  gives `%e : P` (`P` the goal with `_` there), grouped as *right side
  found*, and each place of `a` gives `%Equal.sym(T, a, b, e) : P`, grouped
  as *left side found, with Equal.sym*. Terms are matched eta-contracted
  (`a => b => Nat.add(a, b)` is `Nat.add`), since the goal and the equality
  may print a function either way and the checker compares up to eta. Each
  is checked first and shown with the goal it leaves, greyed with the
  checker's reason when it fails; one that leaves an equality's sides equal
  is marked `{==}` and, tapped, written with `{==}` in place of the hole. A
  hole alone on its line takes the rewrite as a statement above it; a hole
  inside an expression (an argument, a pair) takes it inline,
  `(%e : P; ?hole)`, as Bend reads a rewrite anywhere a term goes. This
  replaces the `#goal:` → hand-written `%` → `_` loop.
- **AI.** See *Assistant* below.
- **Small check** (a law's sheet, *Try on small values*; the agent's
  `small_check`): is a law false before one sets out to prove it? Each
  combination of small values of its `for` binders (`small_values`: Nat
  0n..3n, U32 0, 1, 2, 2^32-1, Bool, Char, String, F32, lists of up to three,
  pairs, and a data type's constructors with their fields filled two levels
  deep, its type arguments put in; at most 32 cases, the longest lists cut
  first) is put in the claim (`claim_at`, whole words) and written as a
  def whose body is `{==}`; the checker judges, since closed terms
  normalize. Only the law's file up to the law is read, so holes and errors
  below it do not matter. Without hypotheses, every case goes in one check
  and the first failing def names the counterexample; a claim `H1 -> … ->
  {a == b : T}` checks each case's hypotheses first and counts it only when
  they hold (the others are reported apart). A function or a type as a
  binder, a claim that is not made of equalities, `exs`/`where`: refused,
  saying why. Holding is not a proof, and the sheet says so.
- **Law ⇄ def** (from a signature's sheet). It splits a typed def into
  `law` + an untyped `def`, with the claim laid out, or merges them back. It is
  refused with `exs`/`where` or `~` parameters.
- **`#goal:` marks.** A comment line `#goal:` is filled with the goal at that
  point. Each mark is probed in turn: it becomes a hole and the rest of its
  block goes. Marks refresh on Check and Run only, never while typing. A key on
  the key bar inserts one.

## Signatures and navigation

- **Signature bar.** The bar under the editor follows the caret. It shows the
  enclosing call with the current argument in bold, then the name under the
  caret. A type application `List<…>` gets its parameter marked; the short form
  skips the leading quantity binders. A type's parameter list closes at its
  own `>`, not at one of `<&>`, `->` or `=>` in a kind or an argument
  (`angle_close`, `angle_args`), so `Either<a, b, -A, -B> is Kind(a <&> b)`
  and `Sigma<Nat, x => Bool>` read right. A type's sheet has *Go to the
  definition*, *Rename* and *Move to…*, not law⇄def.
- **Lookup order.** Names resolve in this order: the file's own declarations,
  then an import alias (workspace file or hub module, relative imports inside
  a package included), then Base. A parameter of the enclosing def takes its
  type from the law when the def is untyped. A parameter called (a
  function, a motive, a continuation: `f(x, w)`, `P(a)`, `k(s)`, which
  proof code does all the time) comes before any declaration of its name,
  and shows its arrow type with the argument at hand in bold
  (`arrow_parts`); a type's parameters count too, called in its
  constructors, and a law's `for` names. A type's header may run over
  several lines, its parameters read from the whole block. Measured on
  Bend's demos and evals (a caret inside every call): before, a call of a
  parameter showed nothing, which is why whole proof functions seemed to
  have no signatures; after, only names bound by a lambda miss.
- **Operators.** An operator resolves through the infix table of `bend.ts`
  (`Core.INFIX`). `+ - * / %`, bit operations, shifts and comparisons call
  `T.verb` for the `T` of the annotation `(… : T)` around them; `&& || ++ <>`
  call fixed defs. With no annotation, a stand-in explains that Bend will
  refuse the operator and lists the types that define the verb.
- **Sheets and tooltips.** Tapping a row opens a sheet: the declaration, its
  doc comment, then "Go to the definition" / "See in Base", law⇄def,
  operators⇄calls, *Rename* and *Move to…* (a project file's own
  declarations), and the assistant. With a mouse, hovering shows the same
  as a tooltip.
- **Operators ⇄ calls.** `(x + y * 3n : Nat)` and `Nat.add(x, Nat.mul(y, 3n))`
  are one term, so either is offered from the other.
  - *Semantics.* The parser builds the second from the first
    (`parse_term_ops`, then `parse_term_ns`). In parentheses, `: T` only names
    the namespace (`T.verb`, for the head of `T`); it is not a type
    ascription, which is `{e : T}`. So `(a < b : Nat)` is `Nat.is_lt(a, b)`,
    a Bool. The walk handing `T` down goes through the `T.verb` operators and
    `&& || ++`, not into calls, `<>`, `&` or `|`. Any type that defines the
    verb works (`(s + x : Set)` is `Set.add(s, x)`). Literals stay as they are:
    `3` is a U32 in both forms, `3n` a Nat.
  - *Reading operators* follows `parse_term_ops`: spaces are not needed
    (`(a+1n*2n:Nat)`), the longest operator of the table is taken, except
    `+`/`-` before a name or `>`, a `>` or `<` glued to what is before it
    (type arguments), and `%` not followed by a space (`op_here`). The
    annotation is the group's last top-level colon, spaced or not
    (`op_annot`). Every operator of a group is read, through plain
    parentheses, up to its annotation.
  - *From operators* (caret on one): the scope is the nearest enclosing
    `( … : T)` (plain parentheses inside it belong to the same walk), else the
    comma-separated slot or statement. Precedence and associativity come
    from the table, read from `bend.ts` at build time. Inner groups with
    their own annotation stay as they are. A `T.verb` operator with no
    annotation is refused, as Bend refuses it.
  - *From calls* (caret in a call, or on its name before the bracket): the
    two-argument calls of operator defs, widened out to the outermost such
    call, become operators. Fixed defs come first (`Bool.and` is `&&`, not
    `(.&. : Bool)`). The walk is written as one group when it meets one
    namespace, as a group per namespace joined by `&&` and the like when it
    meets several, and without annotation when it meets none. Only the
    parentheses precedence needs are written. A result without a group of its
    own is parenthesized unless it fills an argument or a whole statement.
  - *Checked first:* the change is written only if the verdict stays the same.
- **Rename and move** (`moves.js`). Both work on the names as the checker
  reads them (`mv_tokens`: comments, strings, characters, numbers, holes and
  import lines left out), across the project's files.
  - *Rename.* The bare name in its own file, `Alias.name` in the files that
    import it (a law filled elsewhere as `def L.name` included). A type takes
    its namespace (`Shape.add` becomes `Form.add`), since operators find
    their defs there. Refused for a name already declared in the file. The
    sheet shows, as one types, which files change and how often.
  - *Move.* The declaration leaves with its doc comment; a def takes the law
    of its name, a type its constructors. In the moved text, names of its old
    file go through an import of it, names reached through the old file's
    imports through the target's (an import added when missing, its alias
    the old one or the file's stem), names of the target become bare. What
    stays in the old file, and the files importing it, reach the moved names
    through an import of the target. Imports the move leaves unused go. It
    lands after what it uses in the target and before what uses it, since
    safe code names only what is above it; when both cannot hold, it is
    refused and says which declaration is in the way. A move that would make
    the imports go round is refused with the circle (`a.bend → b.bend →
    a.bend`). The target can be a new file.
  - *Checked first.* Every entry file of the project (one no other file
    imports) is checked before and after; nothing is written if one checks
    worse, and the sheet shows what the checker said. A snapshot first, then
    the open file goes through the editor's undo stack, the other files are
    written directly, and the message's *Undo* restores the snapshot.

## Storage (localStorage, per browser)

| Key | Content |
|---|---|
| `bend-play:v2` | Order of projects, current one, settings (live check, size, language, fonts, AI profiles) |
| `bend-play:p:<id>` | One project: name, files, open file, argument sets, data files |
| `bend-play:s:<id>` | Its snapshots |
| `bend-play:hub` | Hub files by path under `~/.bend/lib` |
| `bend-play:v1` | The pre-projects workspace, migrated once and left as a fallback |

- **Scratch projects.** An example or a guide snippet opens as a scratch
  project, kept only if edited.
- **Snapshots.** Taken when the open file checks or leaves only goals, and
  before deletes and restores. Edits within 3 minutes share a slot, except the
  session's first, which is kept intact. A snapshot asked to be kept (before
  a delete, a restore, the agent) whose files are those of the last one
  makes that one kept, rather than none. Each project keeps 30; when the
  storage is full, the oldest automatic snapshots are pruned.
- **The project's id** goes with every export (`.workshop/project.json` in a
  zip, `id` in the `.json`). Imported back, a single zip or `.json` whose
  id is a project of this browser is a new version of it, not a project:
  that project opens, a snapshot is taken ("before an import"), the files
  take their place, another snapshot ("imported"), and the message offers
  Undo; its memory replaces the project's only when it holds more. An id
  unknown here makes a new project that keeps it.
- **History** (Projects, *History*): each snapshot can be *Restored*,
  *Exported* (a zip of its own, with the project's id and its date in the
  name), or *Diffed*: a sheet compares any two versions, snapshots or the
  code as it stands, file by file, as hunks with three lines around (a
  longest common subsequence; past 4 million cells, the block between the
  common head and tail).
- **Export.** A zip of the plain files in one folder, so that
  `bend main.bend` runs once unzipped. The writer only stores (no compression);
  the reader inflates through `DecompressionStream`. *Export as .json* gives
  the same project in one file. The agent's memory goes along unless
  unticked (the box shows only when there is one): in the zip as
  `.workshop/agent-memory.json`, a hidden folder bend never reads, in the
  `.json` as `memory` (format `bend-workshop/memory/1`). Following the viewer's `downloads` contract,
  a refused format is reported, not silently swapped for another: the user
  picks the other button. Allowed there: `json`, `md`, `txt`, and `zip` unless
  the platform has turned its second list off.
- **Import.** `.bend`, `.js`, `.zip` or `.json`. A zip of `~/.bend/lib` (it has
  `0x<hash>/` or `names/` entries) goes to the hub cache instead, each package
  checked against its manifest (sha256). A memory found in a zip or a
  `.json` becomes the new project's.
- **While the agent works** no other project can open (an example, a guide
  snippet, an import, a switch): the agent writes to the open one.

## Git

- **A repository per project**, kept in this browser (Projects, *Git…*;
  isomorphic-git, MIT). Its working tree is the project's files, the
  `.bend` and `.js` ones, the data files (`test/data/`) and
  `.workshop/project.json` (the argument sets); other files of a clone (a README) stay in the
  tree untouched and are committed as they are. The tree and `.git` live
  in a file system of the page's own (`gitfs_new`: files and folders in
  memory, as isomorphic-git asks for `fs.promises`), saved whole in
  IndexedDB (store `git`, by project id). The library is carried in the
  page compressed (about 110 KB) and unpacked on first use, as the C
  sources are.
- **Local.** *Create a repository* (branch `main`), the changes since the
  last commit (new, changed, gone; each opens its diff against the last
  commit, *Review all* every one, before committing), each with a box: an
  unticked one stays out of the commit (its index entry reset to the last
  commit's) and changed in the project, and stays unticked until ticked
  again (*All*, *None*, *Tracked only*: the files the last commit has, not
  the new ones; *Review selected* shows the ticked ones' diffs, *Review
  all* every one; a merge commits everything); *Commit*
  with a message over as many lines as it takes (a summary line, then the
  details; Ctrl+Enter commits; the draft kept while the sheet repaints),
  the history showing its first line and the rest folded (the author
  from Settings, else "Bend workshop"); the history of the whole
  repository, as VS Code's graph lists it: the commits of HEAD, of every
  branch and of every `origin/…` branch, merged, newest first (100 at
  most), so a checkout of an old commit still shows the newer ones; marks
  where the workspace is (the current branch filled, or *HEAD (detached)*),
  each branch, and `origin/…` (where the remote was at the last fetch,
  pull or push); each commit with *Diff* (against its parent, in the
  history's diff view) and *Check out* (*Check out main* at a branch's
  tip, which keeps HEAD on the branch);
  branches (*Create and switch*, a tap to switch). A checkout writes the
  files over the project's after a snapshot ("before a git checkout or
  pull"), with Undo (which gives the files back, not HEAD).
- **The zip.** An export carries `.git` as well (binary entries), so the
  unzipped folder is a repository the git CLI reads; an imported zip with
  a `.git` brings the repository back, for a new project or a new version.
  A project deleted takes its repository along, Undo brings both back.
- **Remotes.** One remote, `origin`, its URL in the sheet; *Clone* (into a
  new project; one branch, the last 50 commits), *Fetch* (the current
  branch fetched by its name, the workspace left alone: an empty remote,
  or one whose HEAD names a branch it has not, as a bare repository made
  on `master` and pushed `main`, has no HEAD to follow), *Pull* (the
  changes committed first; up to date, a fast-forward, or a merge), *Push*
  (the current branch; refused while origin is ahead: pull first). A first
  pull from a repository made on the host (a README) into a project made
  here joins the two unrelated histories (`allowUnrelatedHistories`). A
  fetch that finds nothing says "origin has no branch yet" only when
  origin's own list of branches lacks it; otherwise the error says what
  failed and what origin lists, and an HTTP error carries the host's first
  line of explanation (`git_http_error`).
  A merge whose files conflict writes the `<<<<<<< ======= >>>>>>>` marks
  in them and leaves a merge under way (`.git/WORKSHOP_MERGE`, the commit
  merged in): the sheet lists the files in conflict, each with *Keep mine*,
  *Keep theirs* (every conflict of the file, one Undo step when open) and
  *Open*, and *Abort the merge*; *Commit*, refused while marks are left,
  ends it with both parents, its message ready. A page
  may only reach a host that allows it (CORS): Gitea, Gogs, Azure DevOps.
  GitHub, GitLab and Bitbucket allow no page, so their remotes go through
  a CORS proxy the user sets in Settings, *Git* (their own:
  `@isomorphic-git/cors-proxy`, a Cloudflare worker); the page offers none,
  since everything sent, credentials included, crosses it. Credentials are
  kept per host (user name, token or password) in localStorage like the AI
  keys, sent only to that host (through the proxy, if set); GitHub takes a
  personal access token with any user name. Errors show in the sheet
  (`HTTP 401`, a refused fast-forward, a CORS refusal).

## Hub

- **Paths.** Imports read `0x<hash>/path.bend` or `name@version/path.bend`.
  The checker fetches from hub.bend-lang.com and verifies hashes, as the CLI
  does. Fetched files come back to the page (`lib_new`) and are kept for every
  project: a package is named by its hash and never changes, so a project needs
  the network once.
- **Read-only tabs.** Imported modules, and the modules they import, open as
  read-only tabs (⧉ `Alias · file.bend`). Signatures, hover and "Go to the
  definition" reach into them. A read-only file is never checked or run itself.
- **In the claude.ai viewer** the page cannot reach the hub. The way in is the
  zip of `~/.bend/lib`, made after one run with the CLI. The error message says
  so.

## Assistant

- **Your instructions.** Settings has a text of the user's own, for every
  profile: it follows the page's rules in the agent's brief (and in a
  one-shot request, and the UniiChat message), and wins where they
  disagree. The page's rules show read-only beside it. It is part of the
  cached head, which changes only when the text does.
- **Profiles.** Named, each with a provider (`claude` via the viewer's
  `sample` capability, `anthropic`, `openai`, `custom` OpenAI-shaped URL such
  as Ollama or LM Studio), a URL, a model and an optional key. Keys stay in
  localStorage and requests go straight from the browser. The single setting
  of before became the first profile.
- **Reasoning** (a profile's setting). With Anthropic: *Reasoning*
  (the model's default, or adaptive with its summaries shown:
  `thinking: {type: "adaptive", display: "summarized"}`; models before 4.6
  get `{type: "enabled", budget_tokens}` instead) and *Effort*
  (`output_config.effort`, low to max). With OpenAI, the effort alone, as
  `reasoning_effort`. Thinking counts against a reply's tokens, so the
  reply's default room becomes 16,000 with it on. Thinking blocks go back
  to the model unchanged within a turn's exchange, as the API requires; a
  fresh conversation (from the memory) starts without them. The journal
  shows a reply's reasoning summary folded above its text; the
  conversation shows thinking blocks as folds ("not shown" when the model
  hid them: the newest models think by default, summaries omitted). The
  default model of a new Anthropic profile is `claude-opus-5-5`, and the
  memory's summaries default to `claude-haiku-5-5`.
- **Models.** The model is picked from the provider's own list (`/v1/models`,
  else `/api/tags`), or typed freely. For Claude, the list is the three
  `modelTier` values.
- **Requests.** Each request is self-contained: the guide (cut to fit), the
  workspace files, the target (a goal with its context, an error, or a
  declaration) and the request text, about 60k characters at most. The answer
  streams in. For a goal, *Insert the code* puts the first code block in place
  of the hole, re-indented. The inserted code is judged by the next live check,
  not checked beforehand (see below).
- **In the viewer** only the Claude profile works; the others need the
  standalone file, and a local server must allow CORS.

## Agent

- **What it is.** The assistant working through tools in the Agent tab. It
  can be started from that tab, from a goal card ("Agent: fill this hole"),
  or from an error ("Agent: fix it"). The tab shows only when a profile can
  call tools: Claude where `sample.limits()` reports `tools`, Anthropic,
  OpenAI, or an OpenAI-shaped server with a tool-calling model.
  An OpenAI-shaped reply's `content` may be a string or a list of chunks
  (Mistral's reasoning models: `text` and `thinking`, itself a list):
  `oa_content` reads both, the thinking shown like `reasoning_content`.
- **Tools.** `list_files`, `read_file` (project files, `Base` as if it were a
  file, and `hub:` modules),
  `list_symbols` (what a project file, a hub module or Base declares: name,
  kind, line, and for a constructor its type; Base past 300 symbols answers
  with its namespaces and asks for a prefix), `signature` (a name's type alone,
  as the signature bar writes it, with the law of a def proven by one),
  `lookup` (the whole declaration as the signature bar resolves it), `grep`
  (lines of the project's files, a file or folder, Base, a hub module, or
  all of them, holding a text or a regular expression, as `file:line:`,
  with context lines; 200 lines at most: the agent had been searching code
  with the memory's `search`), `zoom`
  and `search` (its memory, below), `guide` (a
  section by title; titles are found outside code fences, since Bend comments
  start with `#` too), `list_holes` (every `?name` in the project: file, line,
  enclosing def, whether the agent may fill it and why not, and its goal and
  context when the checker reached it, or why it did not), `edit_file` (an
  exact, unique replacement), `create_file`, `delete_file` (a snapshot
  kept first; refused for a locked file, the file checks start from and the
  last file; the check after says which files imported it),
  `fill_hole`, `small_check` (a law on small values: held, or its first
  counterexample, as the law's sheet does), `check` (with `check_ms`, the checking time, which every
  write's verdict carries too: what to watch when asked to make a file
  check faster), `run` (a main, 10 s, output capped; arguments as a list,
  or a set by name, else the active set; the data files readable; the
  files it wrote in `files`: text up to 3000 characters, else its start,
  a binary one as a hexdump of its first 512 bytes), `list_args` (the
  sets, the active one, the data files and their sizes), and `eval` (an
  expression of a given type, through a copy of the file whose `main` is the
  expression; the file itself does not change). Results are plain JSON, cut
  at 6000 characters. Tool errors go back to the agent as errors; they do not
  end the session.
- **Locks.** Each file can be locked in the tab (kept with the project): the
  agent reads it and cannot write it. A document is locked until unlocked
  (see *Documents*). Base and hub modules are always
  read-only. What the agent may change (locks, holes) is written in a
  `<rights>` section late in the prompt, after the files, so that changing
  it leaves the cached head as it was.
- **Hole sessions.** Started on chosen holes, the session gets no `edit_file`
  or `create_file`: `fill_hole` is its only way to write, the page places the
  code at the hole's indentation itself, and only the session's holes are
  accepted. By default the code may leave sub-holes, which join the session.
  The option "each fill must close its goal" refuses code that holds a `?hole`.
- **Memory** (`memory.js`, adapted from UniiChat's `Memory.ts` and
  `prompt.txt`, Apache-2.0, `third_party/UniiChat/`). Each project has one
  chat with the agent, kept forever, across sessions: the user's words
  (a session's task, a resumption's note), the agent's replies, each tool
  call with what it returned, and the page's notes (a session's start with
  its settings, its end with the final check, an undo, files taken back
  from UniiChat). Every message is kept whole (cut at 30,000 characters).
  Over them grows a binary tree of lines of at most 512 bytes, each named
  by what it covers (`id+n`). Every call gets the *view*: lines covering
  the whole chat, oldest first, recent ones one message each, older ones
  more. A new message appends its line (itself when short, else its
  beginning and "(zoom for all)"). Past the profile's `memory` budget, the
  most due sibling pairs merge, `(T + 1) / 2^l - i` as in UniiChat (age
  from a pair's last message, in halves), down to half: between two batches
  the view only grows at its end, so a cached prompt stays valid. A merge
  whose halves fit on one line is their join, free; else the compactor
  writes it, a cheap model given the messages the line covers (up to
  `ctx` bytes), UniiChat's instructions, and a ruler, asked again while
  too long, the shortest kept, the join cut to fit when the answers stay
  too long. A compactor that does not answer at all (its server down)
  writes nothing: the merges wait (`compactor_down`; the journal's memory
  entry says so) and the view stays over its budget until it is back; only
  past twice the budget are halves cut to fit, each marked a cut
  (`m.cut`), not counted a summary. The Memory view finds the cut lines
  (`mem_suspects`: marked, or, from before the mark, a head and a tail
  around " … " filling the line to the byte), says the messages under them
  are whole, and *Rewrite n lines* asks the compactor for each
  (`mem_rewrite`), level by level from the lowest (a line reads its halves
  too, so they are rewritten first), each level in parallel batches as
  the merges are (3 with Claude in the viewer, 6 with an API); a line with
  no answer keeps its cut, and the rewrite stops after its batch. The
  compactor is Claude's quick tier in the viewer; with an API, the
  profile's *model for the memory's summaries* (Haiku for Anthropic, else
  the chat's model; picked from the server's list of models, or typed).
  With an OpenAI-shaped server it gets 2000 tokens (room for a model that
  thinks first), on a custom server thinking turned off
  (`chat_template_kwargs: {enable_thinking: false}`, which servers that do
  not know it ignore), and an answer given wholly in `reasoning_content`
  (Qwen) is read from it: its last paragraph. The same holds for every use
  of the memory's model (the memory's lines, the context's summary, a
  reasoning's points). Unlike UniiChat, a message's own line is not
  summarized until a merge takes it in: no call is made while the view
  fits. `zoom(id, n)` opens a line into its two halves, `zoom(id, 1)` gives a
  message whole, and `search(text)` finds messages. The chat lives in
  IndexedDB (database `bend-workshop`, store `chats`, by project id);
  without it, for the page's life. A memory knows the revision it was
  read at and how many of its messages were stored then: a save reads and
  writes in one transaction, and when the stored one moved on (another tab,
  a tab restored after a crash) or this one was made while the database
  was out of reach ("loose"), what was said here goes after what is stored
  (`mem_sync`, `mem_merge`), never over it; only a replacement (an import,
  Forget, its Undo: `mem_replace`) overwrites. Two opens at once share one
  read, so the agent and the saves hold the same object (two reads used to
  leave the agent writing to a copy that was never saved). A database
  that could not be opened is tried again at the next request, a failed
  save again after 5 s (12 times); an upgrade of the database blocked by a
  tab of an older page waits for it (that tab closes its connection on
  `versionchange`) rather than giving up; saves are per project and flushed
  when the page goes. The memory
  belongs to the browser's origin: another address (a downloaded file, a
  new artifact of the viewer, a private window) starts with none, as it
  starts with no projects. The Agent tab's *Memory* view shows the
  view line by line, each opening down to its messages, and *Forget* clears
  it, with Undo. Its search looks in the lines as they stand (what the
  agent sees), or, with *Search the whole tree*, in every summary and
  every message, to find what a summary left out; each hit is marked, and
  one not in the view says which line it lies under. While a batch of summaries is written, the tab shows a bar
  of how far the view has shrunk toward half its budget.
- **Loops.** With Claude in the viewer, a call allows a handful of tool rounds
  and 256 KiB of text. A session is therefore a chain of calls, each from a
  fresh prompt: the rules, two sections of the guide (Syntax Reference,
  Laws and Proofs), the memory's view (`<chat>`), the state, the project as it
  stands (files inline up to the profile's limit), a resumption's note, and
  the task, last. The rules and the reference never change and the view
  grows at its end, so the head stays cached. Before each call the view is
  brought back under its budget. The agent is asked to leave a `NEXT:` plan
  before `STATUS: continue`; it stays in the memory. The chain goes on while
  the agent ends with `STATUS: continue` and made at least one call. When
  the prompt would pass what `sample.limits()` reports (`maxPromptBytes`,
  256 KiB today) less 20 KB, the files are left out (`read_file` remains).
  With an API, the page runs the loop itself (Anthropic
  `tool_use`/`tool_result` with two cache points: the system, marked, and
  the turn's exchange through the request's top-level `cache_control`,
  which the API moves to the last block as it grows, so each request of a
  turn reads what the one before wrote (0.05x to 0.1x the input price) and
  writes only what it adds (1.25x); a turn of one request pays that
  premium for nothing, a pause past 5 minutes rewrites once; OpenAI `tool_calls`/`tool`):
  the rules and the full guide are the system, the view and the rest the
  first message.
- **The context** (with an API: the turn's own exchange, the brief then
  the replies and the tools' answers) has its own limit, apart from the
  memory's (*Agent limits*, `context`, bytes of JSON, 400 KB by default):
  the memory is the long term, the context the work at hand, and a
  conversation is no longer thrown away because the memory's budget is
  small. Past its limit it is compacted (`ctx_compact`), in steps: the old
  tools' answers (all but the last 8 messages) cut to their start, since
  each is whole in the memory; if that leaves more than 70% of the limit,
  the oldest steps, up to the first reply from which the rest fits in 60%
  (the last round kept whatever its size), summarised by the memory's
  model (`CTX_SYSTEM`, 40 lines at most, an earlier summary folded in)
  into a `<so_far>` section of the first message; only if no summary comes
  does the conversation start again from the memory. Each step is a
  journal entry (⧉: what was cut or summarised, the sizes before and
  after, the summary one tap away) and a `context` trace event. A session
  taken up again, by hand or by the page itself (*Relaunch by itself*),
  keeps its conversation when the profile and the model are the same: the
  calls a stop left unanswered get "not run", and a message says why it
  stopped, with the `<state>`, `<rights>` and `<resumed>` sections as they
  stand now (the rules and tools are rebuilt from the new settings); the
  journal says "Context kept". A new profile or model, or a reload,
  starts from the memory, and says so.
- **A word while it works.** During a session the tab has a box under the
  task (Ctrl+Enter sends): the text goes to the journal and the memory at
  once, and into the conversation before the next request (`agent_tell`,
  `convo_inbox`: added to the last user message, after the tools'
  answers), never cutting a request or a tool short; with Claude in the
  viewer, into the next call's brief (`<user_said>`, every word of the
  session, which a restart from the memory keeps too). The box keeps its
  draft and caret across repaints.
- **Limits.** Each AI profile has its own (AI settings, *Agent limits*;
  empty is the default, `AGENT_LIMITS` in `agent.js`): the steps before a
  new session pauses (`steps`, 20; the session's form starts from it, a
  number typed there wins for that session), the project quoted
  (`files`), one tool result (`result`), the memory's view (`memory`, bytes:
  48,000 with Claude, 96,000 with an API) and what a summary reads (`ctx`);
  with an API, one reply's `tokens`, and the summaries' model. They are read
  when a leg starts and hold until it ends, whatever profile Settings makes
  active meanwhile. The trace records them, and each merge batch and summary.
- **Hand-over to UniiChat.** UniiChat (uniichat.com, or one's own server)
  works with the bend CLI on the user's computer: all of Bend, the
  `--verdict` kernel and the hub. The Agent tab offers, even with no
  profile set up, a message to paste there: the task, the project's files in
  fenced blocks marked `path=`, how to install and run bend, the memory's
  view, and how to answer (every changed file in such a block, in the
  interface's language). *Copy, and open UniiChat* copies it and opens the
  site (user-triggered). Its answer, pasted back, gives the files to take
  back (new ones marked); taking them back takes a snapshot first, ends in a
  message with Undo, and leaves a note in the memory.
- **Control.** Tool calls run one at a time, even when a round asks for
  several. Before the first, a snapshot is taken ("before the agent") and the
  editor turns read-only; the page's own edits (key bar, Split, Lemma, file
  and project sheets) are refused while it works. The step budget pauses
  rather than stops: *Continue* grants as many steps again, *Stop* ends the
  session. The session ends with a check, its verdict shown. *Undo the
  session* restores the snapshot, after a question (`confirm_ask`: a sheet,
  since a sandboxed frame may not call `confirm()`; Escape or a tap outside
  is no) and a snapshot of the files as they stand. Agent writes go straight to the text, not
  through the browser's undo stack, so no keyboard opens on a phone; the
  snapshot stands for undo.
- **Kept awake** (experimental, off by default, a session's setting). A
  phone freezes a page it no longer shows, unless it plays sound. With
  *Keep running when the page is hidden*, the tap that starts (or
  continues) the session also starts a looping sound nobody hears: a WAV
  made on the spot, a 20 Hz tone (below what a phone's speaker plays) at
  about -56 dBFS, since Chrome counts as silent, and freezes, a tab below
  -72 dBFS; 6 seconds long, since Chrome shows no media notification for
  a sound under 5 (a first version, ±1 noise of 1 second, was both too
  faint and too short: no notification, the page froze). The media
  session names it ("Bend agent at work", state playing), and its Stop
  and Pause stop the agent;
  while the page is shown, a screen wake lock keeps the screen on. The
  agent's head shows "kept awake"; all of it stops when the session ends.
  If the browser refuses to play, a message says the page may freeze.
  Whether it holds on a given phone and browser was never tested on a
  real device.
- **The tab's views.** *Session* comes first: the task and settings of a
  new session; during one, its settings to read (task, what it may change,
  file, profile, budget, relaunch, kept awake, notes); after one, the form
  to take it up again, and the past sessions. Starting goes to *Journal*;
  an ended session's journal opens on a banner (*Continue…*, which leads
  to the Session view, *Undo the session*, *New session*). Then
  *Conversation* and *Memory*.
- **A server that fails** (an API profile: Anthropic, OpenAI, an
  OpenAI-shaped server; `agent_post`). A request that fails as a server
  does (no network, HTTP 5xx, 404, 408, 425, 429, a 400 whose body says
  the server stopped or failed: the model, terminated, aborted, crash,
  overloaded, restarting, loading, a timeout, out of memory…, as a local
  server's `{"error":"terminated"}` when its generation died:
  `agent_down`; a 400 about the request itself, as a context too long,
  ends the session at once) is not an error yet: the page waits a minute
  first, every time (a server whose generation was just "terminated" still
  lists the model for a few seconds, and an immediate retry fails again),
  then asks the server for its models (`ai_models`), every minute
  (`REVIVE_MS`; `?revive_ms=` in tests),
  gives up after 10 failed lists; once it lists, asks again for as long as
  30 lists until the session's model is there (`model_listed`, `:latest`
  aside); then sends the very same request again, so the conversation goes
  on as if nothing happened: no error enters the messages or the memory.
  The journal has one note that follows the wait (tries, then "the server
  is back after n s"); the trace has `server_down`, `server_back`,
  `server_gone`, `model_gone`. Stop cancels the wait. At most ten waits a
  request; given up, the session ends with the error as before. Claude in
  the viewer has no model list, so it is not waited for.
- **Taking a session up again** (by hand). A session that ended (an error, a stop,
  the agent done or blocked, the API out of breath) can be continued from
  the Session view: the same settings as a new session (what it
  may change, holes, the close option, locks, the file checked from, the
  profile, the budget), all of them changeable, and instead of the task a
  note on what to do now. *Continue the session* starts a new leg: the
  journal, the trace and the snapshot of the start carry on (Undo still goes
  back to before the whole session; a snapshot is also taken at each leg),
  and steps keep counting. Each leg starts from a fresh brief, with Claude
  as with an API: the rules as they stand now, the task, a `<resumed>`
  section saying why the last leg ended and listing the user's notes, then
  the project and the journal. A conversation that broke or grew too long
  is not sent again, and the profile may change provider. The trace records
  a `resume` event with the settings, the note and the files. A past session
  of the open project (its record keeps the snapshot and the settings) can
  be taken up again too, after a reload: *Continue this session* makes it
  the tab's session.
- **Ends.** The agent must end with a last line `STATUS: done`,
  `STATUS: continue` or `STATUS: blocked`; the last such line counts. A
  message without one, or cut off (`max_tokens`, `length`), is *unclear*.
  With *Relaunch by itself* (on by default, in the session's settings) the
  page takes the session up again, the reason in `<resumed>`, when a turn
  ends unclear or with `continue` (unless a hole session has no hole
  left), or says `done` while a hole of a hole session is still open or the
  check fails; `blocked` always ends it. Three relaunches in a row without
  a tool call between them end it too. Each relaunch is a journal note,
  a memory note and an `auto_resume` event.
- **Journal.** Newest first, so coming back to the tab shows the latest
  without scrolling. Each entry has its time of day (to the second) and the
  agent's text, each tool call with its target, ✓/✗ and the verdict after
  it, the diff of each write, the output of each run or eval, or a batch of
  memory summaries. A reply's reasoning shows above its text as
  *Reasoning · summary*: *Reasoning* opens the block whole, *summary* its
  points, at most 6, written by the memory's model the first time they are
  asked for (`THINK_SYSTEM`) and kept with the entry (so in the past
  session too). Each trace event names the entry it belongs to (`j`),
  so an entry unfolds (*▸ n events*) into its own part of the conversation:
  a reply into its call (the prompt) and its answer, a tool into its exact
  input and result, a summary batch into each summary written. Unfolded
  entries, and the folds opened inside them (by title and rank in their
  entry), stay open across repaints, and the entry at the top of the view
  stays in place while new ones come above it.
- **Trace and export.** Every session also keeps a full trace, for
  debugging: the session's settings (profile without its key, mode, holes,
  locks, budget, tools offered, Bend version, files at the start), each Claude
  call with its exact prompt and reply, each API request (system and tools
  once, then the messages new in each round) with its raw response, each tool
  call with its input and the exact text returned, errors, pauses, stop, undo,
  and the end (verdict, files). It exports any time, during or after the
  session, as `.json` (format `bend-workshop/agent-session/1`, a list of events)
  or `.md` (the same, readable, fences sized past any backticks inside). Keys
  are never recorded: request headers are not traced.
- **Following a session.** Under the task, "Journal" shows the summary above
  and "Conversation" the trace itself, live, newest first: each event with
  its time of day and its offset from the start, a *↩ journal* link to its
  entry (opened there), the
  long parts (prompts, system, files, raw responses, long results) folded and
  built only when opened. Events are appended as they come, so open folds stay
  open. What a session carries is shown for what it is, not as JSON:
  - *Files* (at the start, at a resumption, at the end, in a brief): one fold
    per file with its line count, the code highlighted as in the editor and
    its lines numbered; against the files at the start, each is marked new
    or changed, and a changed one opens on its diff, the whole file a fold
    further.
  - *Tools*: one fold per tool, its signature as the summary (`name(a, b?)`),
    then its description and a table of its parameters; at a resumption, the
    tools that came and went (`+edit_file`, `−create_file`).
  - *Briefs* (a Claude prompt, a system prompt, the first message): split
    into their sections, the task, the resumption and "so far" shown, the
    rules, the project state, the files and the reference folded.
  - *Messages*: cards by role (page, model, tool), with their text, each tool
    call as its fields (code fields as code) and each tool answer with its
    verdict as a badge. In a request, what the page sends back (the model's
    last reply, the tools' answers) folds, since it was shown already; the
    raw JSON stays one fold away. A count heads both: model calls, characters sent and received,
  duration, and tokens in and out when the API reports `usage` (Anthropic,
  with its cache reads; OpenAI). Claude in the viewer reports no tokens.
- **Past sessions.** Each session, finished or stopped, is kept with its trace
  and journal in IndexedDB (database `bend-workshop`, store `sessions`), the
  last 20. A continued session overwrites its own record. The Agent tab lists them; one can be read again (journal or
  conversation), exported, or deleted. Without IndexedDB, nothing is kept and
  nothing breaks.

## Internationalization

- **Languages.** English (the default), French, and Portuguese (Brazilian,
  `pt-BR` formats). The browser's language picks French or Portuguese on a
  first visit; Settings has a button per language, and the choice is
  remembered.
- **Lookup.** `t(key, ...args)` reads `LANGS[lang]`, falling back to English.
  Static markup carries `data-i18n`, `data-i18n-html`, `data-i18n-aria` and
  `data-i18n-ph`. About is one template per language. Examples carry their
  titles, notes and groups in every language.
- **The assistant and the agent** are asked to answer in the interface's
  language (`LANG_NAMES`). Compiler messages, the guide and example code stay
  in English.
- **Switching.** `lang_set` redraws what is on screen without reloading (the
  Agent tab included); what a run already printed stays as it was.
- **Snapshots.** Their labels are stored as keys, so history reads in any
  language.
- **Adding a language.** A block in `src/i18n.js` with every key of `en`, a
  button in `settings_sheet`, a `LANG_NAMES` entry, an `about-xx` template, a
  third argument to each `L(...)` in `scripts/gen_examples.mjs`, a guess in
  `lang_guess`. `tests/node/i18n.mjs` fails on a missing key, a text where
  English has a function or the reverse, and a function that throws or
  answers an empty text.

## Testing

- **Node** (`npm test`). `examples.mjs` runs every example, each file as the
  entry, in a `vm` context: it must check, and run if it has a main. It knows
  the exceptions by design (a `LAWS.bend` alone, a `.js` effect, a window with
  no display under Node, the bounty's `?TODO`) and fails on anything else.
  `guide.mjs` runs the guide's snippets. `opcall.mjs` checks the conversions
  and their round trips. `memory.mjs` checks the memory: names, lines, the
  view under its budget and merging to half, growing only at its end
  between merges, covering the chat in order, each node asked once, zoom,
  search, a compactor too long or failing. `git.mjs` runs isomorphic-git
  over the page's file system: status, commits, log, a branch, checkout,
  the files of a commit, a dump restored. `moves.mjs` renames and moves in a small project
  and checks the result with Bend's checker, and the refusals (cycle, name
  taken, bad name). `i18n.mjs` checks the languages against English.
- **Playwright** (`npm run e2e`, from the repo root, after a build). Each
  script in `tests/e2e/` drives the page for one feature and prints what it
  sees; screenshots go to `tests/e2e/shots/`. `run_all.py` runs them one by
  one with a deadline, and calls a script failed when it raises or reports a
  page error. It skips the slow ones (`heavy_demos`, minutes) unless given
  `--slow`; names given run alone.
- **The scripts.** Basics: `errors_goals_persist`, `themes_csp`,
  `iframe_sandbox`, `no_storage`, `settings_files_base`,
  `typing_guide_effect_hub`, `projects_zip`, `export_viewer`, `network_audit`,
  `fonts_off` (no request, the fonts inline; off; a CSP refusing them),
  `pwa` (the site's worker installed, Chrome finding it installable, the
  manifest and icons, offline reload, check and run, a new version waiting
  for Reload, the old cache gone; the standalone file asking for nothing),
  `languages`, `portuguese`. Windows: `window_demos`,
  `window_mobile`, `window_iframe_csp`, `window_no_worker`,
  `window_page_mode_mobile`, `timers_busy` (Bend's `within_busy` through both
  loops), `window_text` (typed text as `Text` events, worker and page),
  `window_pointer` (mouse, two fingers, a pen, a cancel, the wheel, the
  focus, as 2.0.40's events, worker and page). Proof tools: `goals_signatures`, `kept_goals_tooltip`, `long_goals`,
  `split`, `split_narrow`, `split_disabled`, `split_imported` (an import
  added), `constructors`, `solve_lazy`, `lemma`, `lemma_mobile`, `lemma_pong`,
  `lemma_template` (`~f`, Ctrl+Z), `rewrite` (grouped, inline in an
  expression, eta-expanded functions, a goal that is not an equality),
  `solve_error` (no Solve past an error before the hole), `goals_scroll`
  (scroll and typing kept across repaints), `copy_match` (Ctrl+Z, the
  parameters' order), `find_comment`, `find_browser` (the editor stays where a find took it
  when its bar closes), `sig_types` (type parameters marked, kinds with
  `<&>`, a type's sheet), `autoindent` (Enter after brackets, desktop and
  touch), `strings_multiline` (a string over lines: one span, nothing in it a
  keyword or a comment, an open quote its line only, rename and Enter
  ignoring it), `format` (the sheet's button and the shortcut, comments kept, one
  Undo), `debug_trace` (debug.bend added with its import, the traces in
  order, the debugger statement in the run's source, worker and page),
  `small_check` (a law held, a false one and its counterexample, a
  hypothesis, a list, a type of the file, a function binder refused; the
  agent's tool), `sig_params` (a parameter called, its arrow type, the
  argument bold; a type's parameters over a two-line header), `project_versions` (the id in the
  zip, a version imported, Undo, a snapshot exported, diffs, an unknown
  id kept), `todo_goals` (`?TODO` cards, no snippet during the agent), `lawdef_pong`, `operators`, `opcalls`,
  `sigs_marks_lawdef_ai`, `refactors` (caret per file across a reload, an
  imported type's constructors, rename, move, a cycle refused). Outputs: `verdict_bendtt`, `compiler_outputs`,
  `heavy_demos`. Git: `git` (a repository, commits, a diff, checkout and
  Undo, the newer commits kept and marked after a checkout of an old one,
  origin's mark after a push, a branch; `.git` in the zip, read by the git CLI, and back; clone,
  a push refused then logged in, pull, from `git_server.py`; a host
  refusing pages, through a proxy), `git_merge` (a push refused while
  origin is ahead, a pull merging with a conflict, Keep mine, the merge
  commit with two parents pushed, a fast-forward, an abort; an empty
  remote: push, fetch, pull; a repository made on the host with a README
  pulled into a project with its own history, then pushed; a missing
  repository's 404 said), `git_pick` (a change left out of a commit,
  a message over several lines, read whole by real git, at 360 px; All,
  None, Tracked only beside a new file, Review selected),
  `program_files` (argument sets and data
  files in Settings at 360 px, a run reading `test/data`, writing a text
  and a binary file: links, download, Keep; the agent's `list_args` and
  `run` with a set and with arguments, text and hexdump; the commit, the
  zip read by real git, `project.json`, the import). Hub: `hub` (a fake package with real hashes, from
  `fixtures/make_fakehub.py`). About: `about_versions` (the versions card, its links, the copy).
  Assistant and agent: `ai_profiles`,
  `agent_claude` (a scripted Claude: hole mode, close option, sub-holes, locks,
  run, eval, lookup, guide, pause, stop, undo), `agent_apis` (simulated
  Anthropic and OpenAI servers), `agent_no_worker`, `agent_holes_export`
  (`list_holes`, exports, no key), `agent_tools` (`list_symbols`,
  `signature`; the steps' default from Agent limits, a typed one kept),
  `agent_delete` (`delete_file`, its refusals, the snapshot
  kept before), `agent_trace` (the live conversation, tokens, past sessions
  across a reload), `agent_resume` (a session ended by an API error,
  continued with other settings and a note, then taken up again from the
  past sessions after a reload), `agent_memory` (the view in each Claude
  call, zoom, the memory across sessions and a reload, merges through the
  quick tier past a small budget, the prompt cap, the Memory view and its
  search, shallow and deep, forget and Undo), `memory_cuts` (cut lines of
  an older page found, rewritten through the quick tier, stored),
  `agent_memory_tabs` (a session in
  each of two tabs on one project, both kept, after a reload too; a session
  whose memory read failed, merged after what was stored), `agent_memory_api` (Haiku summaries with a simulated
  Anthropic server: a long turn's context compacted into `<so_far>`, the
  next session's memory merged),
  `agent_reasoning` (adaptive thinking and effort in the request, the
  thinking block sent back unchanged; in the journal *Reasoning* whole,
  *summary* in 6 points asked once of the memory's model),
  `agent_keep` (the sound's length and level, the media session during a
  session, off by default, stopped at the end; the Session tab first, its
  settings readable during the session),
  `agent_revive` (a server failing mid-session: the list failing, then
  without the model, then with it, the same request sent again; 10 failed
  lists, 30 without the model, Stop during the wait; a 400
  `{"error":"terminated"}` waited out, a 400 about the request not),
  `agent_attach` (a document uploaded, a binary refused, edited, attached
  whole to the prompt, locked to the agent then unlocked and written,
  uploaded from the agent's form; in the zip, in git, imported back),
  `agent_context` (a JS stand-in server: the context past its own limit
  summarised into `<so_far>` and said in the journal, a word sent while a
  request is held reaching the next one, grep, a relaunch keeping the
  conversation),
  `agent_journal` (a reply without STATUS relaunched, the journal newest
  first with times, an entry unfolded into its events, the conversation's
  link back, the user's instructions in the prompt),
  `unii_handoff` (the message, UniiChat opened, files taken back, Undo),
  `export_memory_page` (the memory in the zip and the .json, unticked,
  imported back; the page downloaded as served, and from `file://`, each
  opening alone).
- **Simulating the environment.** `serve.py` takes a CSP to imitate the viewer.
  `?probe_ms=1` forces the deferred Constructors state. `frame_page()` puts a
  sandboxed iframe in front of the page: an opaque origin with no storage.
- **What was never tested.** A real phone (visualViewport, the iOS keyboard),
  the real hub (its CORS), real AI providers (the agent included), and the
  real `sample` and `downloads` capabilities, which were only mocked.

## Upgrading Bend

1. Fetch `../bend`, check out the new commit, `npm run build && npm test`. On
   GitHub, the workflow run by hand with `bend_ref` does the same.
2. Read the CHANGELOG for what touches the page:
   - effect registration (`io_eff`, `CID`)
   - the JS IO loop
   - the verdict and `cli_report`
   - the `err_show` format (Context, Location, caret, note)
   - import paths and namespaces
   - Base renames
   - new Node modules imported by `bend.ts`, `comp.ts` or `safe.ts` (each needs
     a shim)
3. `npm run e2e`; the Window scripts (`window_*`, `timers_busy`) matter most. In 2.0.32 → 2.0.35, the one change the page had to follow was the
   JS loop's (timers fire while busy). In 2.0.35 → 2.0.37 the JS loop was
   rewritten (effects as plain functions that park themselves, no
   `io_wake`, `io_active`), and windows got a `Text` event: the async copy
   and the tail followed. A `Nat` now crosses to JS as a plain number; the
   page passes none. In 2.0.37 → 2.0.39 the loop yields after 64 ready
   effects and marks its scheduler done; waits default to an `at` of
   Infinity. The copy followed. In 2.0.39 → 2.0.40 `io_exit` lost its
   `show` (the tail's pure-value branch went), File effects park on the loop
   and read with `readvSync`, a timer with no file to watch waits in
   `Atomics.wait`, stdout is held unless `tty.isatty(1)`, the pointer events
   became `Press`/`Move` with ids and tools (`window_pointer`), and three
   demos grew a `SPEC.bend` (the examples now take every `.bend` file of a
   demo's folder, the listed ones first).
4. Update the examples if Base or the syntax moved, then write the new full
   hash in `BEND_COMMIT` and push: the workflow publishes.

## Known limits and open items

- **The JS lane runs on one core.** `!` and parallel calls run in sequence, and
  the ray tracer takes about 3 s a frame. There is no audio, file, socket or
  stdin.
- **No kernel.** The page cannot run the Lean kernel, so `--verdict` and bounty
  claims need the CLI.
- **WASM/WebGPU** (PR #866 and its playground) needs emcc and COOP/COEP, so it
  is not embeddable. An option on the table is a local bridge (a small bun
  server) that builds and serves WASM; it is not built.
- **One-shot assistant answers are not pre-checked.** *Insert the code* (a
  single answer, outside agent mode) writes and then the live check judges.
  Agent writes are checked as they land, but a session may still end with the
  project failing: the final verdict says so, and the session can be undone.
- **The memory's lines start as their message's beginning.** A long tool
  result shows as its first ~500 bytes until a merge summarizes it; the
  agent zooms for the rest. Summaries cost a call each once the view is
  past its budget (about one per message in a long chat), on the user's
  account in the viewer.
- **The agent was only tested against scripted models.** Real models were
  not tried: how well a given one uses the tools is unknown, and small local
  models are likely to struggle with tool calls.
- **A lemma can land under a comment.** Inserted below a section comment that
  a blank line separates from its declaration, the lemma sits between the two.
- **`U32` is offered for splitting** because Base defines it as
  `U32{data: Word(32n)}`. That is correct, and rarely useful.
- **The way back cuts annotations to their head.** `(v + w : Vec<n>)` →
  `Vec.add(v, w)` → `(v + w : Vec)`: the same term, since only the head
  names the namespace, but not the same text.
- **Rename and move read names, not scopes.** A local variable that bears a
  declaration's name is renamed with it (harmless: binding and uses change
  together), and a move rewrites it as `Alias.name` (the checker then
  refuses the move, and says why). An annotation `(x + y : Shape)` in a file
  that keeps `Shape.add` while `Shape` moves away no longer finds the def:
  the check refuses that move too.
- **Signatures do not cover locals.** Variables bound by `let`, patterns or
  a lambda (`fx => fx(b)`) show no type; a `?hole` gives the context.
