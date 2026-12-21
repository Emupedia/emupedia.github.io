# About EmuOS dialog: design

Status: approved by the user on 2026-12-12 ("go ahead", after the short design below was shown). Date: 2026-12-12. Project: EmuOS (`beta/emuos`).

"Your call" marks a decision I made; the approval covers those calls and any of them can still be changed.

## Intent

Help > About EmuOS, in the menu bar of every folder window, only shows a "Not supported." message box. The user wants a real About dialog, built the way Windows shows its own About dialog, across the eras and years of the Look and feel mode ("see how Windows shows it across the look and feels eras and years"; "we have everything we need"). The user has not said why now; my reading: the dialog is part of the Windows role-play, and the data for it (version, build, date, credits, the year logic) already exists.

## Goals

- One About dialog, opened from Help > About EmuOS, that looks like the Windows About dialog of the year the desktop is showing.
- The frame of the dialog is the window frame of the current theme, like every EmuOS window. The body follows the year (your call, from "across the eras and years"): the era the user chose in Look and feel mode, else the year of the theme, else the current year. With Look and feel mode off the year of the theme still decides (Windows 3.1 -> 1992, 95 -> 1995, 98 -> 1998, ME -> 2000); the Basic theme has no year and shows the current one.
- Five body layouts (from the research, see below; my reading where a source was blocked):
  1. 1992-1994, Windows 3.1: icon on the left, text on the right, OK button; the mode line and the "Memory" and "System Resources" lines.
  2. 1995-2000, Windows 95/98/ME: icon on the left; name and version, copyright, "This product is licensed to:" with name and organisation, "Physical memory available to ..." and "System resources" lines; OK on the right.
  3. 2001-2006, Windows XP: a blue banner across the top with the logo, white body below with version, copyright, license line and the physical memory line.
  4. 2007-2011, Windows Vista and 7: a light glass banner with a large logo on top, white body, version with build, copyright, a paragraph about the product, the license line; no memory lines.
  5. 2012 and later, Windows 8, 10, 11: flat white, a large logo at the top, a thin rule, the icon beside the version and copyright text, the product paragraph and the license line; OK at the bottom right (the Windows 10 dialog the user showed).
- The text is EmuOS's own and true: "EmuOS", version "1.0 Beta", the build (the git revision the page was built from) and its date, "Copyright (c) 2016-<build year> Emupedia or its affiliates. All rights reserved." (the project's first commit is 2016-03-01, LICENSE says 2016-2025), and the licence summary from the LICENSE file ("non-commercial testing and evaluation"). The "licensed to" lines read "Emupedia Visitor" and "emupedia.net" (your call: a visitor has no registered name).
- The numbers on the old layouts are real: free memory in KB from the browser's JavaScript heap (`performance.memory`, where the browser has it, else `navigator.deviceMemory`, else a plausible fixed value) and "System Resources" as the percentage that the open windows leave free (more windows, fewer percent, as in Windows 3.x).
- The mode line of the 3.1 layout names the real engine, "Blink Enhanced Mode" (your call: the joke of "386 Enhanced Mode").
- OK, Escape and Enter close it; it is modal to the folder window that opened it, like the message box. No sound (Windows has none for About).
- The rules live in a plain module (`assets/js/about.js`: year to layout, and the lines of each layout) that Node tests, as the user asked for tests that run from code; the page only draws what the module says.

## Non-goals

- No Windows artwork (flags, banners, wordmarks): the logo is Emupedia's own (`assets/images/logos/emupedia`), drawn in the style and colours of each era. Nothing is downloaded.
- No change to the About of an app (the help button of an app window): that one shows the app and its credits and stays.
- No new menu entries beyond Help > About EmuOS of the folder window; no Start menu "Help" item; no Easter eggs; no translation.
- No new theme frames for XP, Vista, 7, 8, 10 or 11: only the body of the dialog has those looks.

## Anti-goals

- A dialog that shows invented system facts as if real, or the Windows trademark as if it were EmuOS: every number comes from the page, the name is EmuOS.
- A dialog that looks wrong inside its frame: under the Windows 3.1 frame the 3.1 body must fit exactly; for a body from another era in a frame from this one the result may be odd (that is the mix the user's own mode makes) but must not overflow or hide the OK button.

## Approaches considered

1. Body by year, frame by theme, own artwork, rules in a tested module (chosen).
2. Body by theme only: five layouts at most, simpler, but ignores the Look and feel year the user pointed at.
3. Real Windows bitmaps for banners and logos: closest to the originals but copyrighted, needs downloads the user must approve, and would not follow the year logic any better. Rejected.

## Parts and where they live

- `assets/js/about.js` (UMD, registered in `libraries.js`, dependency of `emuos.js`): `era(year)` returns the layout key (`win31`, `win9x`, `winxp`, `aero`, `flat`); `lines(era, info)` returns what the dialog says (title, product, version line, copyright, licence lines, memory and resource lines, extra paragraph); `year(ctx)` picks the year (chosen era, theme year, fallback). Tested in `tests/lookandfeel/about.test.mjs`.
- `EmuOS.prototype.aboutDialog` in `emuos.js`: builds the markup from `lines`, opens it as a modal window like `messageBox` does (no sound), measures memory and resources, wires OK/Escape/Enter.
- `assets/styles/css/themes/basic/about.css`: the five body layouts (their own colours and fonts, not the theme's), each under `.emuos-about-<era>`.
- Wiring: Help > About EmuOS of the folder window calls `aboutDialog` (replacing `_folderMenuNotSupported`).
- Tests: node tests for the module; a small browser test (`about.ui.test.mjs`) that opens the dialog under each year/layout, checks the text and that it fits and closes.

## Left to the builder

The exact sizes, fonts and colours of each layout (matching the originals as far as memory and the screenshot allow), the artwork of the icon and banners (drawn with CSS and the Emupedia logo), and the layout of the dialog inside a frame of another era.

## Research notes

The research (GUIdebook, Microsoft documents, KB articles) confirmed the dialog titles and the memory and resources lines of Windows 3.1 to ME, and the Windows 7/10/11 wording; most text sites refused automated fetches, so the XP, Vista and 8 layouts rest on my own recollection and the user's Windows 10 screenshot. If a layout looks wrong to the user it is a one-line change of the module or a CSS block.

## As built (2026-12-12, after comparing with the GUIdebook screenshots)

The user pointed at https://guidebookgallery.org/screenshots/aboutgui/ for comparison and at the Emupedia logo of 2025. The screenshots of Windows 3.1, 95, 98, ME, 2000 and XP changed the design in these ways (the page has nothing for Vista and later):

- Six layouts instead of five: Windows ME (2000) is its own layout, with a banner and a beige body; Windows 95 and 98 (1995-1999) share one.
- Windows 3.1 is a white box (not grey), with the licensed-to block, a paragraph between two black rules, and the memory lines in two columns. Windows 95 and 98 have the OK button at the bottom right, and the memory and resources lines in two columns ("System resources:  80% Free"). ME and XP have no icon in the body: the text is indented under a banner.
- The text of every layout is listed in `about.js` `lines()` with the order of the lines per layout.
- The logo is `assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png` everywhere (the dialog, the banners, the head of the flat layout).

## Revision 2 (2026-12-12): the dialog follows Look and feel mode

The user asked: "when Look and feel mode is enabled we should show the Windows logo and Windows-like data in this About Dialog, and fallback to EmuOS / Emupedia look and feel when the mode is disabled". This replaces the non-goal "no Windows artwork" and the rule that the text is always EmuOS's:

- Mode on: the dialog is the About dialog of the Windows of the year, with its name, version and build, copyright, licence wording and labels, and its logo. Mode off: EmuOS's own text and the Emupedia logo, in the layout of the theme's year.
- The logos are eight public-domain SVGs from Wikimedia Commons (user approved the list; see `assets/images/logos/windows/SOURCES.md`). The words Windows XP, Vista and 7 on their banners are text, because no logo file with them was approved.
- Your calls: the licence block reads "Windows User" (and "Emupedia" where the old dialogs listed an organisation); the memory and resources figures stay real; the build revisions of Windows 10 and 11 are typical values; the EmuOS build line is not shown in Windows mode.

## Revision 3 (2026-12-12): the name of the Help menu item follows Look and feel mode

The user asked: "About EmuOS should also change based on Look and feel", about the Help menu item (Help Topics, About EmuOS) that opens the dialog.

- Mode on: the item is named as the Windows of the year named it: "About Program Manager..." (1992-94), "About Windows 95" (1995-97), "About Windows 98" (1998-99), "About Windows" from 2000 on. Mode off: "About EmuOS", whatever the theme or year. The rule is `About.menuLabel(windows, year)` in about.js (the "&" marks the mnemonic).
- The item has a `labelFn` in the Help menu definition (emuos.js). `_refreshFolderMenuStates` (called each time a menu opens) writes the name again when it changed and says so, and `openMenu` then lets the menu measure its width again: a menu fixes its width at its first opening, and "About Program Manager..." is much longer than "About EmuOS".
- The year is the one the dialog uses (`_aboutYear`), so the item and the dialog always agree.
- Your call: the 3.1 name has the three dots Program Manager's menu had; Help Topics is left as it is.

## Revision 4 (2026-12-14): the boot and wallpaper art follows the mode too

The user asked for the EmuOS-logo boot images and wallpapers (found, unused since 2020) to be part of Look and feel: EmuOS art with the mode off, the Windows logo with it on, the same rule as the About dialog.

- Wired: the 95, 98 and Me boot screens, the three pictures of the theme chooser, and the Windows Me wallpaper. The chooser tiles are CSS backgrounds (no `<img>` that waits for a script), so only the pictures of the mode in use are downloaded. Not wired, because no EmuOS version exists: the Windows 3.x boot screen and wallpaper, the Windows 98 wallpaper (it carries the Windows 98 logo in both modes), the Windows 7 boot animation. The 95 wallpaper has no logo.
- How: the html element has the class `lookandfeel-on` with the mode on. The page script of index.html sets it before anything else runs (it reads the saved state itself), `EmuOS._syncLookAndFeelClass` keeps it right when the mode is toggled. The style sheets draw EmuOS art by default and the Windows art under that class.
- Your call: the default mode was off, so visitors on those three themes saw the EmuOS art unless the mode was on. Since 2026-12-21 the mode is on by default, so they see the Windows art unless they switch it off.

## Revision 5 (2026-12-14): no theme chooser, Windows Me by default

The user asked to skip the "Choose theme" screen and pick Windows Me for the visitor. A visitor with no saved theme now goes through the first start of Windows Me (POST screens, then the desktop) and the theme is saved as if it had been chosen. The chooser, its pictures' wiring and the `startup` state are gone; the theme can still be changed in the Themes menu.

- Your calls: the POST screens stay for that first start (they were the first start before, after the click on a tile), and a browser that keeps nothing boots Windows Me on every visit. The sound is tried but a refusal is ignored.

## Revision 6 (2026-12-14): the Start button, the Start menu banner and the Windows 3.1 art follow the mode

Same rule: mode off = EmuOS art (the 2025 logo, the user's choice), mode on = Windows art. Start button icon on the 3.1, 95, 98 and Me themes; the Start menu banner on the 95, 98 and Me themes ("EmuOS 95", "EmuOS 98", "EmuOS Me"); the Windows 3.1 wallpaper logo and boot card. The images were made with photocraft-cli. Left as they were, in both modes: the Windows 98 wallpaper, the Windows 7 boot animation, the Start menu item "Windows Update", and the Windows98 banner with the mode on (it says Windows98 on the 95 and Me themes too).

Revision 6, later the same day: the Windows 3.1 boot card is pixelated like the original (8 colours, aliased text, flat shadows, cut corners) and set in Bodoni MT Regular with a bigger first letter; this look is for that card only, the other EmuOS pictures stay smooth.
