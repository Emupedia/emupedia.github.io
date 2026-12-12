# About EmuOS dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Help > About EmuOS opens a dialog that looks like the Windows About dialog of the year the desktop shows, with true EmuOS text and numbers.

**Architecture:** The rules (which year, which layout, what each layout says, the two derived numbers) are a plain UMD module `assets/js/about.js` tested in Node. `EmuOS.prototype.aboutDialog` draws the module's lines as a modal window (the way `messageBox` does) and `basic/about.css` gives the five layouts their look. The folder window's Help menu calls it.

**Tech Stack:** ES5 browser code (AMD/UMD modules), CSS, `node:test`, the headless Chrome harness in `beta/emuos/tests/lookandfeel`.

**Spec:** `docs/superpowers/specs/2026-12-12-about-dialog-design.md`

## Global Constraints

- Code in `assets/js` is ES5 (`var`, `function`), tabs for indentation, modules are UMD like `assets/js/menufit.js`.
- No Windows artwork and no downloads: logo from `assets/images/logos/emupedia/emupedia-logo.svg`, everything else CSS.
- All text values go into the page as text, never as HTML.
- Tests: `node tests/lookandfeel/run.mjs <prefix>` from `beta/emuos` (one Chrome, serial, CPU watchdog). New conversions get an entry in `tests/lookandfeel/mutations.mjs`.
- Commit nothing (the user asks for commits); files stay uncommitted like the rest of this work.
- The About of an app (help button of an app window) is not touched.

## Review Focus

- A year that is missing, not a number or outside 1900-2999 never breaks the dialog: it falls back to the current year (flat layout).
- A browser without `performance.memory` (Firefox, Safari) still shows a plausible memory figure.
- On a small screen the dialog fits the viewport and the OK button stays reachable, whatever frame (theme) and body (year) are mixed.
- Choosing About twice does not stack two dialogs.
- The build string and every other value are inserted as text (a build string with `<b>` shows the characters).

---

### Task 1: The rules module

**Files:**
- Create: `beta/emuos/assets/js/about.js`
- Create: `beta/emuos/tests/lookandfeel/about.test.mjs`
- Modify: `beta/emuos/assets/js/libraries.js` (module entry after `seasons`)

**Interfaces:**
- Produces (all pure, no DOM):
  - `About.year(ctx) -> number`: ctx `{ enabled: boolean, choice: number|'default'|undefined, themeYear: number|undefined, today: number }`. When `enabled` and `choice` is a year: that year. When `enabled` and `choice === 'default'`: `today`. Otherwise `themeYear` when it is a year, else `today`. A year is an integer from 1900 to 2999.
  - `About.era(year) -> 'win31'|'win9x'|'winxp'|'aero'|'flat'`: up to 1994 `win31`; 1995-2000 `win9x`; 2001-2006 `winxp`; 2007-2011 `aero`; 2012 and later `flat`; anything that is not a year gives `flat`.
  - `About.memoryKb(sample) -> number`: sample `{ jsHeapLimit, jsHeapUsed, deviceMemory }` (bytes, bytes, GB, any may be missing): both heap numbers give `floor((limit - used) / 1024)`; else `deviceMemory` gives `floor(deviceMemory * 1048576 / 2)`; else `524288`.
  - `About.resources(windowCount) -> number`: `max(10, 92 - 6 * windowCount)`, windowCount below 0 or not a number counts as 0.
  - `About.lines(era, info) -> object`: info `{ build, date, buildYear, memoryKb, resources, engine }`; result keys: `title` ('About EmuOS'), `era`, `product`, `version`, `built` (or null), `mode` (or null), `copyright`, `memory` (or null), `resources` (or null), `licenseLead` (or null), `licenseName`, `licenseOrg` (or null), `paragraph` (or null), `banner` (or null).

- [ ] **Step 1: Write the failing test** `about.test.mjs`, requiring `../../assets/js/about.js` the way `menufit.test.mjs` does. Tests (names are the test names): `year: a chosen era wins when the mode is on`, `year: Follow theme and Default`, `year: with the mode off the theme year still decides`, `year: no theme year and no choice is today`, `year: nonsense is ignored` (strings, NaN, 1850, 3200, 1995.5, null); `era: the boundaries` (1992 and 1994 win31, 1995 and 2000 win9x, 2001 and 2006 winxp, 2007 and 2011 aero, 2012, 2026 and 2999 flat, 1990 win31, NaN/undefined/'x' flat); `memoryKb: heap, device memory, fixed` with the numbers above; `resources: fewer percent per window, never below 10`; `lines`, per era, with `info = { build: 'abc1234', date: '12/11/2026, 3:04:05 PM', buildYear: 2026, memoryKb: 2031616, resources: 83, engine: 'Blink' }`:
  - `win31`: product 'EmuOS', version 'Version 1.0 Beta', built null, mode 'Blink Enhanced Mode', copyright 'Copyright © 2016-2026 Emupedia or its affiliates.', memory 'Memory: 2,031,616 KB Free', resources 'System Resources: 83% Free', no license lines, no paragraph, no banner.
  - `win9x`: product 'EmuOS', version 'Version 1.0 Beta (Build abc1234)', built 'Built 12/11/2026, 3:04:05 PM', mode null, copyright as win31, memory 'Physical memory available to EmuOS: 2,031,616 KB', resources 'System resources: 83% free', licenseLead 'This product is licensed to:', licenseName 'Emupedia Visitor', licenseOrg 'emupedia.net'.
  - `winxp`: as win9x but copyright 'Copyright © 2016-2026 Emupedia or its affiliates', licenseLead 'This product is licensed for non-commercial testing and evaluation to:', no resources line, banner 'EmuOS'.
  - `aero`: product 'EmuOS', version 'Version 1.0 Beta (Build abc1234)', copyright 'Copyright © 2026 Emupedia or its affiliates. All rights reserved.', no memory and no resources, licenseLead as winxp, licenseName 'Emupedia Visitor', licenseOrg null, paragraph 'The EmuOS desktop and its user interface are part of the Emupedia project. The source code is provided for non-commercial testing and evaluation.', banner 'EmuOS'.
  - `flat`: as aero but copyright '© Emupedia or its affiliates. All rights reserved.' and banner null.
  - Also: `lines` with a missing build shows 'Build 0'; a build of `<b>x</b>` is returned as given (the page escapes); an engine missing gives 'Browser Enhanced Mode'; numbers over 999 get commas, smaller ones do not; every era has title 'About EmuOS'.
- [ ] **Step 2: Run it, expect FAIL** (`Cannot find module`): `node tests/lookandfeel/run.mjs --unit about`.
- [ ] **Step 3: Implement the module** exactly to the interfaces above (UMD wrapper like `menufit.js`, export `{ year, era, memoryKb, resources, lines }`) and add the `about` entry to `libraries.js` (same three-line shape as `menufit`).
- [ ] **Step 4: Run it, expect PASS** (all tests, the whole `--unit` group still green: `node tests/lookandfeel/run.mjs --unit`).

### Task 2: The dialog, its layouts and the wiring

**Files:**
- Modify: `beta/emuos/assets/js/emuos.js` (define dependency `about`, factory parameter `About`, new `EmuOS.prototype.aboutDialog`, Help > About action)
- Create: `beta/emuos/assets/styles/css/themes/basic/about.css`
- Modify: `beta/emuos/index.html` (a `<link>` for `about.css` after the `message-box.css` one)
- Create: `beta/emuos/tests/lookandfeel/about.ui.test.mjs`
- Modify: `beta/emuos/tests/lookandfeel/mutations.mjs`

**Interfaces:**
- Consumes: Task 1 module.
- Produces: `EmuOS.prototype.aboutDialog(options)` with options `{ parent: folder window element, windowIcon, year }` (year overrides the worked-out one; used by tests); returns the window instance. The dialog is `div.emuos-about.emuos-about-<era>` inside a modal window titled 'About EmuOS'; parts: `.emuos-about-banner`, `.emuos-about-logo`, `.emuos-about-text` with one `<p class="emuos-about-<key>">` per non-null line (`product`, `version`, `built`, `mode`, `copyright`, `memory`, `resources`, `license-lead`, `license-name`, `license-org`, `paragraph`), `.emuos-about-buttons > button.emuos-about-ok`.

- [ ] **Step 1: Write the failing page test** `about.ui.test.mjs` (one page, theme windows-95, fixture catalog; open a folder window as `display.ui.test.mjs` does, open Help > About EmuOS by clicking the menubar item `Help` then the item `About EmuOS`; to change the era set `simplestorage` between openings: `simplestorage.set('lookandfeel', true); simplestorage.set('lookandfeelYear', <year>)`). Tests: `Help > About EmuOS opens the dialog of the year, not the Not supported message` for years 1993 (win31), 1998 (win9x), 2003 (winxp), 2009 (aero), 2020 (flat) checking the class `emuos-about-<era>`, the product line text, the version line contains the build shown by the page (`$sys.api.get_version()`), and for win31/win9x/winxp the memory text matches `/KB/`; `the dialog fits the screen, the OK button is on it and inside a small screen` (resize 600x400 before opening, the OK button rect inside the viewport, for win31 and flat bodies under the windows-3 frame too: use `page.useTheme('windows-3')`); `OK, Escape and Enter close it`; `choosing About twice leaves one dialog`; `a build string with markup is shown as text` (set `$sys.version` to `<b>x</b>abcdefg` before opening, assert no `<b>` element in the dialog and the text contains the characters); `the About of an app still shows the app` is already covered by `display.ui.test.mjs` (run it).
- [ ] **Step 2: Run it, expect FAIL**: `node tests/lookandfeel/run.mjs about.ui` (the dialog does not exist).
- [ ] **Step 3: Implement `aboutDialog`** in `emuos.js`: gather `info` (build `$sys.api.get_version()`, date `$sys.api.get_date()`, buildYear from the date or the current year, engine from the user agent: Blink for Chrome/Edge/Opera, Gecko for Firefox, WebKit otherwise; memoryKb from `About.memoryKb` with `performance.memory` and `navigator.deviceMemory`; resources from `About.resources(open `.emuos-window` count)`); year from `About.year({ enabled, choice, themeYear, today })` using `_getLookAndFeelSettings` and `_getThemeYear`, overridden by `options.year`; build the markup with `$('<p>').text(...)`; open the window like `messageBox` (modal, owner blocked, no sound, no minimize/maximize/resize/help, `_fitMessageBoxWindow`-style sizing to its content but at most the viewport), close on OK, Escape, Enter; if a dialog is already open, focus it instead of opening another. Replace the Help > About action in `_buildFolderMenuDefinitions` with a call to it.
- [ ] **Step 4: Write `about.css`**: layouts per era under `.emuos-about-win31` (grey system background, icon top left, text right, OK top right), `-win9x` (grey, icon left, text, rule above memory lines, OK right), `-winxp` (blue gradient banner with the wordmark, white body), `-aero` (light glass banner with large logo, white body), `-flat` (white, large logo at top, thin rule, icon beside text, OK bottom right, Segoe-style font); the logo is `emupedia-logo.svg` as a CSS background; sizes fixed in `px`, `max-width: 100%`, the buttons never wrap out of view.
- [ ] **Step 5: Run the page test, expect PASS**; look at each layout in the embedded browser pane and adjust the CSS until each resembles its Windows original (screenshots only for looking).
- [ ] **Step 6: Mutations**: add to `mutations.mjs` (a) `about: the Help menu does not open the dialog` (replace the new call in `emuos.js` with `_folderMenuNotSupported`), (b) `about: the era boundary of XP moves` (change `2001` in `about.js`), expecting the named tests to fail; run `node tests/lookandfeel/mutations.mjs about`.
- [ ] **Step 7: Run the whole suite once** (`node tests/lookandfeel/run.mjs`), record the time, update memory.
