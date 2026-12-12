# Look and feel mode Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** EmuOS catalog entries that carry a `lookandfeel` timeline can show a disguised name and icon everywhere EmuOS draws them except the About box, chosen by the theme, by a global era, or by a per-icon pick.

**Architecture:** A pure module `lookandfeel.js` (unit-tested in Node) decides which era an entry shows for a given context. `emuos.js` builds that context from three browser keys, the catalog's `lookandfeelThemes` table and the current theme, and draws names and icons only through two helpers. The desktop right-click menu gains the switch, the era submenu and "Reset all looks"; the desktop-icon and folder-row menus gain "Look".

**Tech Stack:** ES5 JavaScript (RequireJS/AMD, jQuery, jQuery UI contextmenu, simplestorage), Node 24 `node:test`, headless Chrome over the DevTools protocol.

**Spec:** `docs/superpowers/specs/2026-12-12-lookandfeel-mode-design.md` (approved 2026-12-12). Read it first; this plan does not repeat its reasoning.

**Scope:** this is plan 1 of 3. Plan 2 hosts the first three forks (WordCraft, PhotoCraft, VectorCraft) and adds their catalog entries, real icons, eras and Look and feel icons. Plan 3 does the other 14 apps. Neither is in this plan, so after this plan no real catalog entry has a `lookandfeel` block and the live site looks unchanged.

## Global Constraints

- Code style: tabs, ES5 (`var`, function expressions, no arrow functions, no template strings) in `lookandfeel.js` and `emuos.js`, following the surrounding code. Test files are `.mjs` and may use modern JavaScript.
- Browser keys (`simplestorage`): `lookandfeel` boolean, default false; `lookandfeelYear` a number (first year of the chosen period) or the text `default`, missing means Follow Theme; `lookandfeelLooks` an object `{ "<real name>": <year> }`.
- Catalog fields: `lookandfeel` is a list of `{ "from": <year>, "to": <year, optional>, "name": <optional>, "icon": <optional, no extension> }` sorted by `from`; `lookandfeelDefault` is a year; top level of `desktop.json` gets `lookandfeelThemes`: `{ "windows-3": 1992, "windows-95": 1995, "windows-98": 1998, "windows-me": 2000 }` (no row for `basic`).
- Which year an app uses, first match wins: its own pick (`lookandfeelLooks`), the chosen era (`lookandfeelYear` number), the theme year (skipped when `lookandfeelYear` is `default`), its `lookandfeelDefault`, its newest era (the last era's `from`). A year that no era contains means the real name and real icon.
- An era's missing `name` or `icon` is inherited from the previous era. An era without `to` lasts until the next era starts; the last one runs to the present.
- The real `name` is a key (desktop icon order, folder paths, single-instance lookups, iframe DOM id, saved windows) and never changes. Only drawing uses the Look and feel name.
- The About box (the window's `help`, filled from `credits`) never changes. Plan decision: the folder sidebar keeps the real name too, because it shows the credits.
- Menu labels exactly: `Look and feel mode`, `Look and feel era` containing `Follow Theme`, `Default` and periods such as `2013–2019` and `2025–present` (en dash), `Look` containing `Follow Look and feel era` first, `Reset all looks`. Plan decision: these items appear only while at least one catalog entry has a `lookandfeel` block.
- Icon values have no extension; each icon is an `.ico` and a `.png` file (the code uses `.png` in IE).
- No Microsoft or Adobe artwork in this plan. Tests use icons that already exist under `beta/emuos/assets/images/icons/desktop/` (`folder`, `folder-open`, `joystick`, `tyrian`).
- Environment: Windows, Node 24, Chrome installed in its usual place. The page is served from a local HTTP server at the repository root, URL `/beta/emuos/index.html`.
- Git: do not commit or push unless the user asks. If asked: author `Emupedia <admin@emupedia.net>`, message exactly `More work`, no co-author line. Never `git add` untracked files that are not part of the task.
- Test commands: `node --test beta/emuos/tests/lookandfeel/*.test.mjs` runs everything; add a file name to run one.

## Review Focus

Failure modes the spec implies but no task's own tests would catch; each has a test in the named task.

1. Hand-edited or stale browser values: `lookandfeel` not a boolean, `lookandfeelYear` text other than `default`, `lookandfeelLooks` not an object or pointing at an app or year that no longer exists. Expected: ignored, defaults apply, no exception (Tasks 1 and 5).
2. A theme with no `lookandfeelThemes` row (Basic, or a Windows theme added later). Expected: no theme year, so `lookandfeelDefault`, else the newest era (Task 6).
3. A disguised app opened twice, or retitled while open. Expected: the DOM id stays the real name so single-instance checks still find it, and the title and taskbar button follow the switch (Tasks 5 and 6).
4. A share link `#/<link path>` while Look and feel is on. Expected: the app still opens (Task 5).
5. "Use Folders" off with Look and feel on. Expected: the flattened desktop shows disguises, and toggling Look and feel twice leaves the saved icon order byte-identical (Task 6).
6. An entry whose `lookandfeel` is empty, not a list, or has an era without `from`. Expected: treated as not disguised (Task 1) and reported by the check (Task 3).

## File Structure

- Create `beta/emuos/assets/js/lookandfeel.js`: pure era logic and catalog validation, no DOM.
- Create `beta/emuos/tests/lookandfeel/`: `resolve.test.mjs`, `periods.test.mjs`, `validate.test.mjs`, `check-catalog.mjs`, `harness.mjs`, `fixture-desktop.json`, `fixture-app/index.html`, `smoke.ui.test.mjs`, `display.ui.test.mjs`, `switch.ui.test.mjs`, `look.ui.test.mjs`, `real.ui.test.mjs`.
- Modify `beta/emuos/assets/js/emuos.js`: helpers, display points, menus, refresh.
- Modify `beta/emuos/assets/js/libraries.js` (register the module), `beta/emuos/assets/js/main.js` (pass `lookandfeelThemes`), `beta/emuos/assets/data/desktop.json` (add `lookandfeelThemes`), `_config.yml` (exclude `docs/**` and `beta/emuos/tests/**` from the Jekyll site).

---

### Task 1: Era resolution in `lookandfeel.js`

**Files:**
- Create: `beta/emuos/assets/js/lookandfeel.js`
- Create: `beta/emuos/tests/lookandfeel/resolve.test.mjs`
- Modify: `_config.yml` (add `- docs/**` and `- beta/emuos/tests/**` to `exclude`)

**Interfaces:**
- Produces (UMD module: `define` under AMD, `module.exports` under CommonJS, `root.Look and feel` otherwise):
  - `LookAndFeel.hasEras(entry: object): boolean` true when `entry.lookandfeel` is a non-empty array.
  - `LookAndFeel.eras(entry): Array<{from:number, to:number|null, name:string|undefined, icon:string|undefined}>` inheritance applied, `to` computed (`null` = present), `[]` when not `hasEras`.
  - `LookAndFeel.eraFor(entry, year:number): era|null` the era whose period contains `year`.
  - `LookAndFeel.yearFor(entry, ctx): number|null` null when no eras.
  - `LookAndFeel.resolve(entry, ctx): {name?:string, icon?:string}` `{}` means show the real values.
  - `ctx = { enabled:boolean, looks:object, choice:undefined|'default'|number, themeYear:number|undefined }`; any malformed field is treated as absent.

- [ ] **Step 1: Write the failing tests** in `resolve.test.mjs`. Load with `createRequire(import.meta.url)('../../assets/js/lookandfeel.js')`. Fixtures: `word = { name:'WordCraft', lookandfeelDefault:2007, lookandfeel:[{from:1995,to:1996,name:'Microsoft Word 95',icon:'w/1995'},{from:1997,to:2006,name:'Microsoft Word 97',icon:'w/1997'},{from:2007,name:'Microsoft Office Word 2007'}] }`, `noDefault` (same `lookandfeel`, no `lookandfeelDefault`), helper `ctx(over)` returning `{enabled:true, looks:{}, choice:undefined, themeYear:undefined, ...over}`. Tests, each with its assertions:
  - `eras computes to and inherits missing fields`: `LookAndFeel.eras(word)` deep-equals `[{from:1995,to:1996,name:'Microsoft Word 95',icon:'w/1995'},{from:1997,to:2006,name:'Microsoft Word 97',icon:'w/1997'},{from:2007,to:null,name:'Microsoft Office Word 2007',icon:'w/1997'}]`; for `{lookandfeel:[{from:1995,name:'A'},{from:1997,name:'B'}]}` the `to` values are `1996` and `null`.
  - `eraFor returns null before the first era, in a gap and after an ended product`: with `{lookandfeel:[{from:1990,to:1999,name:'A'},{from:2005,name:'B'}]}`: `eraFor(…,1989)` null, `2002` null, `1999.name` `'A'`, `2005.name` `'B'`; with `{lookandfeel:[{from:1990,to:1999,name:'A'}]}` year `2000` is null.
  - `resolve picks by precedence`: `resolve(word, ctx({themeYear:1995}))` deep-equals `{name:'Microsoft Word 95', icon:'w/1995'}`; with `choice:2008` the 2007 era `{name:'Microsoft Office Word 2007', icon:'w/1997'}`; with `choice:'default'` and `themeYear:1995` also the 2007 era (via `lookandfeelDefault`); with `looks:{WordCraft:1997}, choice:2008` the 1997 era; `resolve(noDefault, ctx({}))` the newest era; `ctx({themeYear:1985})` gives `{}`; `ctx({enabled:false, themeYear:1995})` gives `{}`.
  - `resolve ignores malformed context and malformed entries`: `ctx({looks:'x', choice:'abc', themeYear:NaN})` on `noDefault` gives the newest era; `LookAndFeel.resolve({name:'Y', lookandfeel:'x'}, ctx({}))`, `lookandfeel:[]` and `lookandfeel:{}` all give `{}` and `LookAndFeel.hasEras` is false for each; an era without `from` is skipped by `eras`.
  - `yearFor returns the year the rules pick`: `LookAndFeel.yearFor(word, ctx({themeYear:1995}))` is `1995`; `LookAndFeel.yearFor({name:'Plain'}, ctx({}))` is `null`.

- [ ] **Step 2: Run to verify failure.** Run `node --test beta/emuos/tests/lookandfeel/resolve.test.mjs`. Expected: FAIL, cannot find `lookandfeel.js`.

- [ ] **Step 3: Implement** `lookandfeel.js` with the signatures above. Approach: `eras` walks the sorted list once, skipping entries without an integer `from`; `to` is `era.to` if an integer, else the next era's `from - 1`, else `null`; containment is `from <= y && (to === null || y <= to)`. Sanitize `ctx` at the top of `yearFor`: `looks` must be a plain object, `choice` a finite integer or the text `default`, `themeYear` a finite integer; the newest-era fallback is the last era's `from`.

- [ ] **Step 4: Edit `_config.yml`** adding the two exclude lines in the existing `exclude:` list (format: `  - docs/**`).

- [ ] **Step 5: Run to verify pass.** Run `node --test beta/emuos/tests/lookandfeel/resolve.test.mjs`. Expected: all tests PASS.

- [ ] **Step 6: Checkpoint.** `git status --short` lists only the three files above; no commit unless asked.

---

### Task 2: Periods, decade groups, `hasAny`

**Files:**
- Modify: `beta/emuos/assets/js/lookandfeel.js`
- Create: `beta/emuos/tests/lookandfeel/periods.test.mjs`

**Interfaces:**
- Consumes: `LookAndFeel.eras` from Task 1.
- Produces:
  - `LookAndFeel.hasAny(icons: Array): boolean` true when any entry, at any depth through `items`, has eras.
  - `LookAndFeel.periods(icons: Array): Array<{from:number, to:number|null}>` newest first; boundaries are every era's `from` and every explicit `to + 1`; consecutive boundaries make periods; the last period has `to: null`.
  - `LookAndFeel.periodLabel(p: {from, to}): string` `"2013–2019"`, `"2025–present"` (en dash), a one-year period is just `"1999"`.
  - `LookAndFeel.decadeGroups(entries: Array<{from:number}>): Array<{label:string, entries:Array}>` newest decade first, label like `"2010s"`, input order kept inside a group.

- [ ] **Step 1: Write the failing tests** in `periods.test.mjs`. Catalog: `icons = [ {name:'A', lookandfeel:[{from:1995},{from:1997,to:2006},{from:2016}]}, {name:'B', lookandfeel:[{from:1990,to:1999}]}, {name:'F', items:[{name:'C', lookandfeel:[{from:2007}]}]}, {name:'P'} ]`. Tests:
  - `hasAny finds nested entries and ignores empty lookandfeel`: true for `icons`; false for `[{name:'P'},{name:'E', lookandfeel:[]}]`.
  - `periods lists the gaps between every start and end, newest first`: the `from` values are `[2016,2007,2000,1997,1995,1990]` and the `to` values `[null,2015,2006,1999,1996,1994]`.
  - `periodLabel`: labels of those six periods are `["2016–present","2007–2015","2000–2006","1997–1999","1995–1996","1990–1994"]`; `periodLabel({from:1999,to:1999})` is `"1999"`.
  - `decadeGroups`: input `[{from:2013},{from:2000},{from:1999},{from:1995},{from:1992}]` gives labels `["2010s","2000s","1990s"]` with 1, 1 and 3 entries, the 1990s entries in the order 1999, 1995, 1992.

- [ ] **Step 2: Run** `node --test beta/emuos/tests/lookandfeel/periods.test.mjs`. Expected: FAIL, functions undefined.
- [ ] **Step 3: Implement** the four functions in `lookandfeel.js`; `periods` collects boundaries into a sorted unique list, then pairs neighbours.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then run both test files; expected PASS.
- [ ] **Step 5: Checkpoint.** `git status --short` shows only these files.

---

### Task 3: Catalog validation and `check-catalog.mjs`

**Files:**
- Modify: `beta/emuos/assets/js/lookandfeel.js`
- Create: `beta/emuos/tests/lookandfeel/validate.test.mjs`, `beta/emuos/tests/lookandfeel/check-catalog.mjs`

**Interfaces:**
- Consumes: `LookAndFeel.eras` (Task 1).
- Produces: `LookAndFeel.validate(catalog: {icons:Array, lookandfeelThemes?:object}, options?: {iconExists?: (path:string)=>boolean}): string[]`, empty when clean. Exact messages (`<name>` is the entry's real name):
  - `<name>: lookandfeel must be a non-empty list`
  - `<name>: era <index> has no integer from`
  - `<name>: eras are not sorted by from (<b> after <a>)`
  - `<name>: era <from> ends before it starts (to <to>)`
  - `<name>: era <prevFrom> overlaps era <from>`
  - `<name>: lookandfeelDefault <year> is not inside any era`
  - `<name>: icon file missing: <path>.ico` and `...<path>.png`
  - `<name>: copies with link <link> carry different lookandfeel data` (reported on the later copy; compares `lookandfeel` and `lookandfeelDefault`)
  - `lookandfeelThemes: <id> must be a year between 1980 and 2100`
- CLI: `node beta/emuos/tests/lookandfeel/check-catalog.mjs [catalog.json]` (default `beta/emuos/assets/data/desktop.json`) prints each problem on its own line, or `OK: no Look and feel problems`, and exits 1 when there are problems. Icon paths are relative to `beta/emuos/`.

- [ ] **Step 1: Write the failing tests** in `validate.test.mjs`, one per message, each asserting `LookAndFeel.validate(catalog)` deep-equals the one-element array: unsorted `[{from:2007,name:'x'},{from:1997,name:'y'}]` on entry `A` gives `['A: eras are not sorted by from (1997 after 2007)']`; `[{from:1995,to:1998,name:'x'},{from:1997,name:'y'}]` gives `['A: era 1995 overlaps era 1997']`; `[{from:2000,to:1999}]` gives `['A: era 2000 ends before it starts (to 1999)']`; `lookandfeelDefault:1990` with eras from 1995 gives `['A: lookandfeelDefault 1990 is not inside any era']`; `lookandfeel:[]` gives `['A: lookandfeel must be a non-empty list']`; with `iconExists: (p) => !p.endsWith('.png')` and an era icon `x/y` gives `['A: icon file missing: x/y.png']`; two entries named `WordCraft` with link `/w/` and different `lookandfeel` give `['WordCraft: copies with link /w/ carry different lookandfeel data']`; `lookandfeelThemes:{'windows-95':1995, bad:'x'}` gives `['lookandfeelThemes: bad must be a year between 1980 and 2100']`; a clean catalog gives `[]`. Add `the real catalog has no Look and feel problems` (loads `desktop.json`, uses `fs.existsSync` for icons, expects `[]`) and `check-catalog.mjs exits 1 on a bad catalog and 0 on a good one` (write temp JSON files, run with `execFileSync`, expect a non-zero status for the bad one).
- [ ] **Step 2: Run** `node --test beta/emuos/tests/lookandfeel/validate.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `LookAndFeel.validate` (walk `icons` recursively through `items`) and `check-catalog.mjs` (a thin wrapper that reads the file, calls `validate` with an `iconExists` that checks `beta/emuos/<path>.ico` and `.png`, prints, sets `process.exitCode`).
- [ ] **Step 4: Run** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: PASS. Run `node beta/emuos/tests/lookandfeel/check-catalog.mjs`. Expected: `OK: no Look and feel problems`.
- [ ] **Step 5: Checkpoint.** `git status --short` shows only these files.

---

### Task 4: Wire the module into EmuOS and build the UI test harness

**Files:**
- Modify: `beta/emuos/assets/js/libraries.js` (add `'lookandfeel': ['lookandfeel', '/beta/emuos/assets/js/lookandfeel', '//' + location + '/beta/emuos/assets/js/lookandfeel']` beside `'emuos'`)
- Modify: `beta/emuos/assets/js/emuos.js` (AMD dependency list line 5 gains `'lookandfeel'` last; factory gains `Look and feel` last; new prototype methods near `_getUseFoldersSetting`, line ~1743)
- Modify: `beta/emuos/assets/js/main.js` (the `new EmuOS({...})` call also passes `lookandfeelThemes: desktop.lookandfeelThemes`)
- Modify: `beta/emuos/assets/data/desktop.json` (add top-level `lookandfeelThemes` with the four rows from Global Constraints)
- Create: `beta/emuos/tests/lookandfeel/harness.mjs`, `fixture-desktop.json`, `fixture-app/index.html`, `smoke.ui.test.mjs`

**Interfaces:**
- Consumes: `LookAndFeel.hasAny`, `LookAndFeel.resolve` (Tasks 1 and 2).
- Produces in `emuos.js`:
  - `EmuOS.prototype._getLookAndFeelSettings(): {enabled:boolean, year:undefined|'default'|number, looks:object}` sanitizing stored values (`enabled` only for `true`; `year` a finite integer or `'default'`; `looks` a plain object with integer values).
  - `EmuOS.prototype._setLookAndFeelSetting(key:'lookandfeel'|'lookandfeelYear'|'lookandfeelLooks', value:*): void` writes with `simplestorage.set`, or `simplestorage.deleteKey` when `value` is `undefined` or an empty object.
  - `EmuOS.prototype._getThemeYear(): number|undefined` looks up `this.options.lookandfeelThemes[id]`; `id` comes from the `theme-<id>` class on `<html>`, else the stored `theme`, else `this.options.theme` without its `theme-` prefix.
  - `EmuOS.prototype._lookAndFeelContext(): ctx` for `LookAndFeel.resolve`.
  - `EmuOS.prototype._lookAndFeelAvailable(): boolean` `LookAndFeel.hasAny(this.options.icons)`, computed once.
  - `EmuOS.prototype._displayName(item): string` resolved name, else `item.name`, else `'Untitled'`.
  - `EmuOS.prototype._displayIcon(item, fallback): string` resolved icon, else `this._resolveIcon(item.icon, fallback)`.
  - `EmuOS.prototype._findEntryByName(name): object|null` first catalog entry (searching `items` recursively) with that `name` and a `link`.
- Produces in `harness.mjs` (all async): `startPage({storage?: object, catalog?: 'fixture'|'real'}): Page` (default storage `{theme:'windows-98'}`, default catalog `'fixture'`). `Page` has `eval(expr)`, `reload(storage?)` (rewrites `localStorage.simpleStorage` before loading, waits for desktop icons), `storage(): object`, `errors: string[]` (uncaught page exceptions), `desktopIcons(): {name,label,iconUrl}[]` (`name` is the jQuery `data('name')`, `label` the icon's `span` text, `iconUrl` its background-image URL), `openDesktopMenu()` (real right-click on an empty desktop spot), `rightClickIcon(name)`, `menu(): string[]` (labels of the open menu's top level), `chooseMenu(...path: string[])` (clicks each label in turn, opening submenus), `close()`. The server serves the repository root and answers `/beta/emuos/assets/data/desktop.json` with `fixture-desktop.json` when `catalog` is `'fixture'`; every response has `Cache-Control: no-store`.
- Fixture (`fixture-desktop.json`): `lookandfeelThemes` as in Global Constraints; icons: `WordCraft` (real icon `assets/images/icons/desktop/joystick`, link `/beta/emuos/tests/lookandfeel/fixture-app/index.html`, `credits: "Real credits for WordCraft"`, `lookandfeelDefault: 2007`, eras `{from:1995,to:1996,name:"Microsoft Word 95",icon:".../folder"}`, `{from:1997,to:2006,name:"Microsoft Word 97",icon:".../tyrian"}`, `{from:2007,name:"Microsoft Office Word 2007",icon:".../folder-open"}`), `AniCraft` (real icon `joystick`, same link, eras `{from:1997,to:2006,name:"Macromedia Flash",icon:".../folder"}` and `{from:2016,name:"Adobe Animate",icon:".../tyrian"}`, no default), `SingleApp` (one era `{from:2000,name:"Fixture Single"}`), `Plain App` (no `lookandfeel`), and a folder `Fixture Folder` whose `items` holds a copy of `WordCraft` with the same `link`, `lookandfeel` and `lookandfeelDefault` plus `singleinstance: true`.

- [ ] **Step 1: Write the failing smoke test** `smoke.ui.test.mjs`: `startPage({storage:{theme:'windows-98'}})`; `lookandfeel module is loaded and the page has no errors` asserts `await page.eval("typeof requirejs('lookandfeel').hasAny")` is `'function'` and `page.errors` is empty; `with Look and feel off every entry shows its real name and icon` asserts `desktopIcons()` labels include `WordCraft`, `AniCraft`, `SingleApp`, `Plain App`, `Fixture Folder` and that the `WordCraft` `iconUrl` ends with `icons/desktop/joystick.ico`.
- [ ] **Step 2: Build the harness and fixtures** (signatures above), then run `node --test beta/emuos/tests/lookandfeel/smoke.ui.test.mjs`. Expected: FAIL on the first test (module `lookandfeel` not registered).
- [ ] **Step 3: Implement the wiring and the helpers** listed under Produces. Register `lookandfeel` in `libraries.js`, extend the AMD list and factory, add the methods, pass `lookandfeelThemes` in `main.js`, add the table to `desktop.json`.
- [ ] **Step 4: Run** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: PASS. Run `node beta/emuos/tests/lookandfeel/check-catalog.mjs`. Expected: `OK: no Look and feel problems`.
- [ ] **Step 5: Checkpoint.** `git diff --stat` shows only the files listed above.

---

### Task 5: Draw disguises and launch with a separate key

**Files:**
- Modify: `beta/emuos/assets/js/emuos.js`
- Create: `beta/emuos/tests/lookandfeel/display.ui.test.mjs`

**Interfaces:**
- Consumes: `_displayName`, `_displayIcon`, `_findEntryByName` (Task 4).
- Produces: `EmuOS.prototype.iframe(options)` accepts `options.key` (default `options.title`); the key becomes the iframe's DOM `id`, the `EmuChat` comparisons use it, and the wrapper gets `data-lookandfeel-key="<key>"`; `title` is only the caption. Desktop icon elements carry `.data('entry')` (the catalog entry).

- [ ] **Step 1: Write the failing tests** in `display.ui.test.mjs` with storage `{theme:'windows-95', lookandfeel:true}` unless stated:
  - `desktop shows the 1995 look with the real name as data`: the `WordCraft` entry has `label 'Microsoft Word 95'`, `name 'WordCraft'`, `iconUrl` ending `icons/desktop/folder.ico`; `Plain App` is unchanged; `AniCraft` (no era in 1995) shows `AniCraft` and `joystick.ico`.
  - `folder rows show the disguise and the sidebar keeps the real name`: double-click `Fixture Folder`; the row label is `Microsoft Word 95` in the default large-icon view; reload with a saved window in storage (`'emuos.folders.opened': [{path:'Fixture Folder', left:120, top:80, width:788, height:587, viewMode:'details', webView:true}]`) and the details-row label is `Microsoft Word 95` too; selecting a row makes the sidebar `<strong>` read `WordCraft`.
  - `launching titles the window with the disguise, keeps the real name as id, and leaves the About text alone`: double-click the `WordCraft` desktop icon; `$('iframe#WordCraft').length` is 1; `$('.iframe[data-lookandfeel-key="WordCraft"]').window('option','title')` is `'Microsoft Word 95'`; its `window('option','help')` contains `Real credits for WordCraft`.
  - `a single-instance app is found by its real name` (Review Focus 3): open `Fixture Folder` and double-click its `WordCraft` row twice; `$('iframe#WordCraft').length` is `1`.
  - `a share link still opens the app while Look and feel is on`: set `location.hash = '#/beta/emuos/tests/lookandfeel/fixture-app'`, wait 1500 ms, `iframe#WordCraft` exists.
  - `malformed stored values are ignored` (Review Focus 1): storage `{theme:'windows-95', lookandfeel:true, lookandfeelYear:'abc', lookandfeelLooks:'x'}`: `page.errors` empty and `WordCraft` shows `Microsoft Word 95`; storage `{lookandfeel:'yes'}` shows `WordCraft`.
  - `an ended gap shows the real name`: storage `{theme:'windows-95', lookandfeel:true, lookandfeelYear:2010}`: `AniCraft` shows `AniCraft`, `WordCraft` shows `Microsoft Office Word 2007`.
- [ ] **Step 2: Run** `node --test beta/emuos/tests/lookandfeel/display.ui.test.mjs`. Expected: FAIL (labels still real).
- [ ] **Step 3: Implement the display points** (line numbers are from the current file and move as you edit; search by the quoted code):
  - Desktop icon loop, `icon_options['name']` and the `icon` variable near line 411: label `self._displayName(icon_options)`, icon `self._displayIcon(icon_options, 'images/icons/desktop/joystick')`; add `$icon.data('entry', icon_options)`; leave `data('name')` and `data('icon')` real.
  - The `dblclick` handler of those icons (near line 545): in each `self.iframe({...})` call use `title: self._displayName(entry)`, `key: $(this).data('name')`, `icon: self._displayIcon(entry)` with `entry = $(this).data('entry')`; do not change the folder, widget and `Webamp Classic` branches.
  - The share-link router near line 1363: replace the `span:contains(...)` lookup with `self.$desktop.find('a.emuos-desktop-icon').filter(function() { return $(this).data('name') === icon_options['name']; }).first()`.
  - `_launchFolderItem` (line ~2220): for the `self.iframe({...})` call use display title and icon plus `key: name`; leave the single-instance check and the widget branch on the real `name`.
  - `_renderFolderItems` (line ~2810): both the details rows and the icon rows use `_displayIcon` and `_displayName`.
  - `iframe()` (line ~4937): implement `options.key` as described under Interfaces.
- [ ] **Step 4: Run** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: all PASS.
- [ ] **Step 5: Checkpoint.** `git diff --stat`; no commit unless asked.

---

### Task 6: The switch, the era submenu, the theme hook and live refresh

**Files:**
- Modify: `beta/emuos/assets/js/emuos.js`
- Create: `beta/emuos/tests/lookandfeel/switch.ui.test.mjs`

**Interfaces:**
- Consumes: Tasks 1 to 5.
- Produces:
  - `EmuOS.prototype._refreshLookAndFeel(): void` redraws desktop icons (through `self._renderDesktopIcons`, which you create by assigning the existing local `renderDesktopIcons` to `self._renderDesktopIcons` right after its definition, line ~730), re-renders every open folder window (`self.$body.find('.emuos-folder-window')` then `self._renderFolderItems($folder)`), and retitles every open app window (`self.$body.find('.iframe[data-lookandfeel-key]')`: `window('option','title', self._displayName(entry))` and `window('option','icons.main', iconUrl)` where `entry = self._findEntryByName(key)`; skip when none).
  - `EmuOS.prototype._buildLookAndFeelMenuItems(): Array` the menu items below.
  - `EmuOS.prototype._handleLookAndFeelCommand(cmd:string, name?:string): void` handles every command starting with `lookandfeel-`; each writes through `_setLookAndFeelSetting` then calls `_refreshLookAndFeel()`. The commands are `lookandfeel-toggle`, `lookandfeel-era-follow`, `lookandfeel-era-default`, `lookandfeel-era-<year>` and `lookandfeel-reset-looks`.
- Menu items (inserted by `getDesktopMenu`, after the `Themes` entry and before the `Use Folders` separator, line ~1172, only when `self._lookAndFeelAvailable()`): `Look and feel mode` (cmd `lookandfeel-toggle`, `uiIcon: 'ui-icon-check'` when enabled); `Look and feel era` with children `Follow Theme` (`lookandfeel-era-follow`), `Default` (`lookandfeel-era-default`), then one child per `LookAndFeel.periods(self.options.icons)` titled by `LookAndFeel.periodLabel` with cmd `lookandfeel-era-<from>`; children are grouped under `LookAndFeel.decadeGroups` titles when there are more than 12 periods; the selected choice carries `ui-icon-check`; `Look and feel era` is `disabled` while Look and feel is off; `Reset all looks` (`lookandfeel-reset-looks`).
- Routing: at the top of the desktop menu's `select` handler (line ~1193) send any `ui.cmd` starting with `lookandfeel-` to `_handleLookAndFeelCommand` and return `true`; after the theme commands update the theme (just before `return true;`, line ~1324), call `self._refreshLookAndFeel()` when `ui.cmd` is one of the five theme commands.

- [ ] **Step 1: Write the failing tests** in `switch.ui.test.mjs` (fixture catalog; labels read through `desktopIcons()`):
  - `the menu offers the Look and feel items after Themes`: `openDesktopMenu()` then `menu()` contains `Look and feel mode`, `Look and feel era`, `Reset all looks`, with `Themes` before them.
  - `Look and feel mode turns the disguises on and off and saves only the choice`: storage `{theme:'windows-95'}`; `chooseMenu('Look and feel mode')` then `WordCraft` shows `Microsoft Word 95` and `storage().lookandfeel === true`; choosing it again shows `WordCraft` and `storage().lookandfeel === false`.
  - `Look and feel era lists Follow Theme, Default and the periods newest first`: with Look and feel on the submenu is `['Follow Theme','Default','2016–present','2007–2015','1997–2006','1995–1996']`; choosing `1997–2006` makes `storage().lookandfeelYear === 1997` and `WordCraft` show `Microsoft Word 97`; choosing `Default` stores `'default'` and shows `Microsoft Office Word 2007` and, for `AniCraft`, `Adobe Animate`; choosing `Follow Theme` removes `lookandfeelYear`.
  - `switching the theme changes the era` (Review Focus 2): Look and feel on, Follow Theme; `Themes > Windows 98` shows `Microsoft Word 97`; `Windows ME` (2000) still `Microsoft Word 97`; `Windows 3.1` (1992) shows `WordCraft`; `Basic` (no row) shows `Microsoft Office Word 2007` for `WordCraft` and `Adobe Animate` for `AniCraft`.
  - `an open app window is retitled and keeps its id` (Review Focus 3): theme `windows-95`, Look and feel on, double-click `WordCraft`; toggling Look and feel off makes `.iframe[data-lookandfeel-key="WordCraft"]` title `WordCraft`, toggling on `Microsoft Word 95`; `iframe#WordCraft` is still present; the taskbar text contains the current title.
  - `an open folder window follows the switch`: open `Fixture Folder`, toggle Look and feel; the row label flips without reopening.
  - `Use Folders off keeps disguises and the saved order` (Review Focus 5): storage `{theme:'windows-95', useFolders:false, lookandfeel:true}`; `WordCraft` is on the desktop with the disguise; run `$('.desktop').trigger('sortupdate')`, record `storage()['desktopIconOrder:flat']`, toggle Look and feel twice, the value is byte-identical.
- [ ] **Step 2: Run** `node --test beta/emuos/tests/lookandfeel/switch.ui.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the three methods, the menu items, the routing and the theme hook. Escape era names with `$('<div/>').text(name).html()` before putting them in menu titles. If the taskbar button does not follow `window('option','title', …)`, read `_setTitle` in `beta/emuos/assets/js/window.js` (line ~3252) to find how the button is updated and trigger the same update in `_refreshLookAndFeel`.
- [ ] **Step 4: Run** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: all PASS.
- [ ] **Step 5: Checkpoint.** `git diff --stat`; no commit unless asked.

---

### Task 7: Per-icon "Look" and "Reset all looks"

**Files:**
- Modify: `beta/emuos/assets/js/emuos.js`
- Create: `beta/emuos/tests/lookandfeel/look.ui.test.mjs`

**Interfaces:**
- Consumes: `_handleLookAndFeelCommand`, `_refreshLookAndFeel`, `LookAndFeel.eras`, `LookAndFeel.decadeGroups`.
- Produces: `EmuOS.prototype._buildLookMenuItem(entry): object|null` returns `{title:'Look', children:[...]}` or `null` (Look and feel off, or the entry has fewer than two eras). Children: `Follow Look and feel era` (`lookandfeel-look-follow`, checked when the entry has no pick), then one child per era newest first titled `<name> (<period label>)` with cmd `lookandfeel-look:<from>` (checked for the picked era); grouped by decade above 12 eras. `_handleLookAndFeelCommand` also handles `lookandfeel-look-follow` and `lookandfeel-look:<year>` using its second argument, the entry's real name, and stores into `lookandfeelLooks`.

- [ ] **Step 1: Write the failing tests** in `look.ui.test.mjs` (fixture; storage `{theme:'windows-95', lookandfeel:true}`):
  - `right-clicking a disguised icon offers Look first`: `rightClickIcon('WordCraft')`; `menu()[0]` is `Look` and the rest is the usual desktop menu; its submenu is `['Follow Look and feel era','Microsoft Office Word 2007 (2007–present)','Microsoft Word 97 (1997–2006)','Microsoft Word 95 (1995–1996)']`.
  - `a single-era app has no Look`: `rightClickIcon('SingleApp')` and a non-disguised icon show no `Look`.
  - `picking a look overrides the era and survives a theme change`: choose `Microsoft Word 97 (1997–2006)`; `WordCraft` shows `Microsoft Word 97`, `storage().lookandfeelLooks` deep-equals `{WordCraft:1997}`, `AniCraft` is unchanged; switch to `Windows 3.1`; `WordCraft` still shows `Microsoft Word 97`.
  - `Follow Look and feel era removes the pick`: afterwards `storage().lookandfeelLooks` is undefined and `WordCraft` follows the theme again.
  - `a folder row has Look and the pick applies to both copies`: open `Fixture Folder`, right-click the row, `Look` is before `Properties`; picking `Microsoft Word 95 (1995–1996)` under theme `windows-me` makes the row and the desktop icon both read `Microsoft Word 95`.
  - `Reset all looks clears every pick`: after two picks, `Reset all looks` leaves `storage().lookandfeelLooks` undefined and labels follow the theme.
  - `a stale pick is ignored` (Review Focus 1): storage `lookandfeelLooks:{Gone:1999, WordCraft:2010}`: no page errors; `WordCraft` shows `Microsoft Office Word 2007` (2010 is inside the last era).
- [ ] **Step 2: Run** `node --test beta/emuos/tests/lookandfeel/look.ui.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Change the local `getDesktopMenu` in `emuos.js` (line ~1085) to take the clicked element, and make the `mousedown.emuosDesktopMenu` handler (line ~1328) pass `e.target`; when the target is inside `a.emuos-desktop-icon` whose `.data('entry')` gives a non-null `_buildLookMenuItem`, put that item and a separator first and remember the entry's real name in `self._lookAndFeelMenuName` for the command. Add the same item to `_getFolderItemContextMenu(item)` (line ~3070) before `Properties`, and in `_bindFolderItemContextMenu`'s `select` (line ~3450) send `lookandfeel-` commands to `self._handleLookAndFeelCommand(ui.cmd, item.name)`.
- [ ] **Step 4: Run** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: all PASS.
- [ ] **Step 5: Checkpoint.** `git diff --stat`; no commit unless asked.

---

### Task 8: Real-catalog regression and final checks

**Files:**
- Create: `beta/emuos/tests/lookandfeel/real.ui.test.mjs`

- [ ] **Step 1: Write the test.** `startPage({catalog:'real', storage:{theme:'windows-me', lookandfeel:true}})`. `the real catalog is unchanged by Look and feel` asserts: `page.errors` is empty; after `openDesktopMenu()`, `menu()` has no `Look and feel mode`, `Look and feel era` or `Reset all looks`; every label from `desktopIcons()` is one of the entry names in `desktop.json`.
- [ ] **Step 2: Run the whole suite.** `node --test beta/emuos/tests/lookandfeel/*.test.mjs`. Expected: all PASS. `node beta/emuos/tests/lookandfeel/check-catalog.mjs`. Expected: `OK: no Look and feel problems`.
- [ ] **Step 3: Look at it.** With the fixture catalog and Look and feel on, open the right-click menu and the `Look and feel era` submenu in headless Chrome, capture a screenshot (`Page.captureScreenshot`) to a temporary file, `lookandfeel-menu.png`, and check by eye that the menu reads correctly under the Windows 98 theme.
- [ ] **Step 4: Report.** List the files changed (`git status --short`), the test results, and the plan decisions the user should check: Look and feel menu items hidden until a catalog entry has `lookandfeel`, the folder sidebar keeping the real name, and the Start menu needing no change because it holds no catalog apps today. Stop; commit and push only if asked.
