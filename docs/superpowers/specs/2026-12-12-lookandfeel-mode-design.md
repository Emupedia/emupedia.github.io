# Look and feel mode: design

Status: approved by the user on 2026-12-12. Date: 2026-12-12. Project: EmuOS (`beta/emuos`), plus new sibling repos for the apps.

"Your call" marks a decision I made. The user's approval of this document on 2026-12-12 covers those calls, and any of them can still be changed. Everything else was decided by the user in conversation.

## Intent

The user wants a switch in EmuOS, "Look and feel mode". While it is on, some apps show up as real, well-known products: icon and name look like the product everywhere EmuOS draws them, except in the About box, which shows what the app really is. The user's examples are the Microsoft Office suite and the Adobe Creative Cloud suite, rebuilt from the open-source ArtCraft apps (WordCraft stands in for Word, PhotoCraft for Photoshop, FigCraft for Figma, CADCraft for AutoCAD, and so on). Look and feel mode also supports years: products changed names and icons over time (Macromedia Flash became Adobe Flash and then Adobe Animate), so the user picks a period and every app shows the name and icon it had then.

The user has not said who it is for or what success looks like beyond the look described above. My reading, not confirmed: it is a role-play feature ("Look and feel"), a playful extra for visitors who switch it on.

## Goals

- A "Look and feel mode" switch. It was off by default; since 2026-12-21 it is on by default, at the owner's request: a visitor who never chose has it, and only a stored false (what the menu item saves when it is switched off) turns it off.
- A "Look and feel era" choice. Each disguised app carries a timeline of eras. An era is a period, from year X to year Y, in which the app had one name and one look (the user's wording). The chosen period selects the era of every app. "Follow Theme" is the starting choice: the theme sets the year (Basic has none, so each app shows its default look). "Default" ignores the theme and shows each app's default look.
- Switching the theme changes the disguised icons to the era that fits the theme (the user's request): Windows 3.1, 95, 98 and ME each have a year in the catalog. The user will add every Windows version up to the present as a theme later, so each new theme gets its year with no code change.
- A per-icon look: the user right-clicks an icon, chooses "Look and feel" and picks one of that app's eras. It overrides the global period for that icon until the user chooses "Follow look and feel era". It is saved in the browser.
- A default look per app, set in the catalog: an optional `lookandfeelDefault` year on the entry, the era shown when no theme year applies (the Basic theme) or the user chose "Default". Without it, the default is the app's newest era.
- In a period before an app's first era, its entry shows that first era's name and icon. (The user first chose the real name here; after seeing the ArtCraft animals next to disguised icons under Windows 95, 98 and ME, they asked for the icons to follow the theme, and this replaced that choice on 2026-12-12.) In a gap between eras and after a product ended, the entry shows its real name and icon; the catalog has neither today.
- With it on, every entry that has a `lookandfeel` block shows the fake name and icon of the chosen year on the desktop, in folders, in the Start menu and on window titles and taskbar buttons.
- The About box never changes: it shows the real app and its credits.
- Turning the mode on or off never moves anyone's saved icon order and never loses a saved window.
- The 17 ArtCraft apps (the user's 16 plus AniCraft) are hosted by Emupedia, one repository per app, and appear in the catalog. 16 of them are disguised: 3 as Microsoft Office apps, 11 as Adobe apps (PhotoCraft, LightCraft, VectorCraft, DesignCraft, FilmCraft, EffectCraft, SoundCraft, PDFCraft, AniCraft, TextureCraft, MaterialCraft), FigCraft as Figma and CADCraft as AutoCAD. CraftAnything has no obvious counterpart and keeps its real name.

## Non-goals

- Changing anything inside an app window. The app still says "WordCraft" in its own menus and title. No rebuilds from source (decided by the user).
- Drawing Microsoft or Adobe logos or icons. The icons come from Wikimedia Commons (Appendix C) or from the user.
- Disguising CraftAnything. It has no obvious real-product counterpart, so it keeps its real name unless the user names one.
- LoopCraft and StencilCraft. They are not on the user's list.
- Hiding entries in years before a product existed. The entry shows its first look instead.

## Anti-goals

- Look and feel names or icons stored in the browser. The browser keeps only the on/off choice, the chosen year and the user's per-icon looks (existing rule: the browser stores user choices, the catalog supplies content).
- A real name replaced where it acts as a key (see Constraints), which would scramble saved state.
- Your call: no fake sign-in, licence, purchase or activation screens. Look and feel changes names and icons only.
- Non-free ("fair use") files from Wikipedia. Only files that Wikimedia Commons lists as public domain, CC0 or a Creative Commons licence are used.

## Constraints

- The `name` of a catalog entry is a key. It is used for the saved desktop icon order (`desktopIconOrder:*`), saved folder windows (paths like `Emupedia Games\Adria Xmas Pack`), `_registerFolderDefinition`, the "seen" flags, and the single-instance check in `_launchFolderItem`, which looks for an iframe whose id starts with the name. The iframe window also takes its DOM id and `data-title` from the title it is given. So the display name and the key must be kept apart.
- Some code finds a desktop icon by its label text: the share-link router (`span:contains("<name>")`) and the EmuChat badge code. With Look and feel the label shows the disguise, so those lookups must use the icon's stored `name` data instead. (The router falls back to launching the entry directly, so a share link would still open the app, but not through the icon.)
- The About box is the window's help button, filled from the entry's `credits`. It is built when the window opens.
- GitHub rejects files over 100 MB. The website builds of the apps are all under 100 MB (largest: VectorCraft 62 MB). The release builds of WordCraft (121 MB), VectorCraft (177 MB) and PDFCraft (111 MB) are not.
- The ArtCraft code is MIT or Apache-2.0. Their notices and credits must stay visible, which the About box does. The ArtCraft projects ship no Microsoft or Adobe artwork and say so.
- This repository publishes its root through GitHub Pages with Jekyll. A committed `docs/` folder would be served publicly unless added to `exclude` in `_config.yml`.
- Commits in this repository: author Emupedia, message "More work", no co-author line, and only when the user asks.

## Approaches considered

**Where the fake name and icon are stored.** (A) A `lookandfeel` block on each catalog entry. (B) A separate `lookandfeel.json` keyed by link, which keeps the trademarked names and artwork in one removable place and gives every copy of an app the same disguise automatically. I recommended B. The user chose A. Cost of A: the desktop copy and the folder copy of an app each carry a block and can drift apart. Mitigation (your call): a small check that fails when two entries with the same link carry different `lookandfeel` blocks, or when a named icon file does not exist.

**How deep the disguise goes.** (1) EmuOS side only. (2) Also inside each app, by rebuilding it from source with different product strings (about 580 in WordCraft alone, and `trunk`, `wasm-bindgen` and `wasm-opt` are not installed here). I recommended 1. The user chose 1.

**Hosting.** (1) One shared repo with a folder per app. (2) One repo per app, like `emupedia-game-tyrian`. I recommended 1. The user chose 2, and then asked that each repository be a fork of the original (`storytold/<app>`). Cost: 17 forks and 17 Pages sites to set up; three forks exist already.

**Before a product existed (years).** (1) Hide the entry until its first era. (2) Show its real name and icon. (3) Show its first era's name and icon. I recommended 1. The user chose 2, then on 2026-12-12 changed to 3 because under the Windows themes several ArtCraft animals sat among the disguised icons. Cost of 3: a product shows up in themes from before its release (Lightroom under Windows 95). Benefit: every icon looks like the disguise in every theme, the folder never changes size and nothing saved is touched.

**Default look.** (1) Only a per-icon pick in the user's browser. (2) That, plus a `lookandfeelDefault` year in the catalog that sets what everyone sees until they choose. I proposed both; the user chose 2.

## Design

### Catalog data

Each app entry in `beta/emuos/assets/data/desktop.json` gets:

```json
{
  "name": "AniCraft",
  "icon": "assets/images/icons/desktop/anicraft",
  "link": "/emupedia-app-anicraft/",
  "lookandfeel": [
    { "from": 1997, "to": 2006, "name": "Macromedia Flash", "icon": "assets/images/icons/lookandfeel/animate/1997" },
    { "from": 2007, "to": 2015, "name": "Adobe Flash", "icon": "assets/images/icons/lookandfeel/animate/2007" },
    { "from": 2016, "name": "Adobe Animate", "icon": "assets/images/icons/lookandfeel/animate/2016" }
  ]
}
```

`lookandfeel` is a list of eras sorted by `from`. An era is a period: `from` is its first year and `to` its last year. `to` is optional: without it the era lasts until the next era starts, and the last era without `to` runs to the present. An app that never changed has a list of one. The years in the example are made up; the real ones come from the history I compile (Appendix B).

An entry may also carry `"lookandfeelDefault": <year>`, a year inside one of its eras. It is the maintainer's choice of default look for that app (for example `2013` makes Word show its 2013–2019 look under the Basic theme and when the user chooses "Default").

Which year an app uses, first match wins:
1. Its own pick (`lookandfeelLooks`), if the user made one.
2. The year of the period the user chose in the "Look and feel era" submenu, if they chose one.
3. The theme's year, unless the user chose "Default" (Basic has no year, so it skips this step).
4. Its `lookandfeelDefault`.
5. Its newest era.

Theme years live in the catalog (content, not browser state), as a table at the top level of `desktop.json` next to `icons`, keyed by theme id: `"lookandfeelThemes": { "windows-3": 1992, "windows-95": 1995, "windows-98": 1998, "windows-me": 2000 }`. The rule (my call; it replaces my first picks of 1993, 1996, 1999 and 2000): a theme's year is the year that Windows version was released, so each app shows what was current then. A row can use another year where that looks better. The table is the only thing that grows when themes are added: a new theme needs one row, and a theme with no row has no year, like Basic. No code names a theme. `main.js` passes only `icons` to EmuOS today, so it must also pass `lookandfeelThemes`. Under my order, a theme's year beats an app's `lookandfeelDefault`; the default matters under Basic and when the user chooses "Default".

Resolution for a year Y: take the era whose period contains Y. An era only needs the fields that changed: a missing `name` or `icon` is inherited from the previous era, and if the first era lacks a field, the real value shows for that field. If Y is before the first era, the first era shows. If another year has no era (the time after a product ended, whose last era has a `to`, and any gap between eras), the entry shows its real name and real icon.

The icon value has no extension, like the other icons (the code adds `.ico`, or `.png` in IE). Look and feel icons live in `beta/emuos/assets/images/icons/lookandfeel/<slug>/`, one pair of files (`.ico` and `.png`) per look, named by the year that look begins (for example `animate/1997.ico`). Eras that share a look share the file through inheritance. If an app has two copies (desktop and folder), both carry the same list. A listed icon file that does not exist is not detected at run time, which is why the check above looks for the file; it also verifies that the eras are sorted by `from`, that `to` is not before `from`, that eras do not overlap, and that `lookandfeelDefault` falls inside an era.

### State and switch

- Two values in `simplestorage`: `lookandfeel` (a boolean, default false; a missing key means off) `lookandfeelYear` (a number, the first year of the chosen period, or the text "default" for the Default choice; missing means "Follow Theme"), and `lookandfeelLooks` (an object from an entry's real name to a year, one per icon the user pinned; missing means none).
- Your call: a "Look and feel mode" check item in the Themes submenu of the desktop right-click menu, handled like the existing `toggle-folders` command, which saves the choice and draws the desktop icons again.
- Your call: a "Look and feel era" submenu below it, listing "Follow Theme" (the starting choice), "Default" and the periods between the years in which any app's era starts or ends, newest first, labelled like "2013–2019" and "2025–present". It is built from the catalog, so it grows as eras are added; a long list is grouped by decade. Choosing a period stores its first year in `lookandfeelYear`. The submenu is disabled while Look and feel mode is off. Changing the period redraws everything the switch redraws.
- The theme switch (the "Themes" submenu: Basic, Windows 3.1, 95, 98, ME) redraws the disguised icons after it changes the theme, and open folder and app windows follow. The first drawing at start-up already uses the stored theme. A per-icon pick keeps its look across theme switches.
- Your call: a "Look and feel" submenu in an icon's right-click menu, listing that app's eras by period and name, with "Follow look and feel era" first (checked when the icon has no pick). It shows only while Look and feel mode is on and the app has more than one era. Folder windows already have an icon menu (`_getFolderItemContextMenu`: Open, Properties and so on); desktop icons have none, so a small icon menu is added for them. A pick is stored in `lookandfeelLooks` under the entry's real name. A "Reset all looks" item in the desktop menu clears every pick. A pick redraws that icon and any open window of the app. The icon's menu holds Open, a separator and "Look and feel" and replaces the desktop menu on that icon; right-clicking selects the icon.
- Open folder windows must also be redrawn when the switch or the year changes, so their rows change without being reopened.
- Your call: open app windows are retitled too (window title and taskbar button), so nothing looks stale. Folder windows already change their title through the window's `title` option. An app window must remember its entry's real name when it is created, so it can find its entry again.

### Display

Two helpers, `_displayName(item)` and `_displayIcon(item)`, return the value from the era selected by the rules above (the icon's own pick, then the chosen period, then the default) when the mode is on, and the real value otherwise. Every place that draws a name or an icon uses them: the desktop icon loop, folder rows in every view, the details pane, the folder window title and icon, the Start menu, and the iframe window title and icon (the taskbar button follows the window). Keys never use them. The builder lists the exact places by searching for every use of `item.name` and `item.icon` in `emuos.js`.

The iframe window needs care: the title it draws is the Look and feel name, but its DOM id and the single-instance check keep using the real name.

### About box

Unchanged. It shows the entry's `credits`, which name the real app and its authors, as every catalog entry does today.

### Hosting and catalog

- One repository per app in the Emupedia organisation, named `emupedia-app-<app>` (confirmed by the user's examples), each a fork of `storytold/<app>` (CraftAnything's upstream is `storytold/craft-anything`), served by Pages at `/emupedia-app-<app>/`. On 2026-12-12 three forks exist: wordcraft, photocraft and vectorcraft, all with Pages off. The other 14 do not exist yet, or are not visible to the account I am signed in with.
- Your call, branch layout: `main` stays a plain copy of the upstream, kept current with "Sync fork", so it never conflicts. The site lives on an orphan `gh-pages` branch that holds only the website build, the licence files and a short README, and Pages serves that branch's root. Each update replaces the branch with a single new commit, so its history does not grow by tens of megabytes per build.
- Your call: I never clone the forks (VectorCraft's is 1.1 GB with history). The site branch is built in a scratch folder and pushed alone.
- Your call: Actions stay off in the forks. The upstream workflows publish releases and packages and would fail or make noise there.
- Your call: each repository holds the website build of the app. The source is a local copy, the `mirrors/<app>/app` folder of the GTA3 game repository (four files: `index.html`, icon, JavaScript loader, `.wasm`; the `-github` folder next to it is the release build and is not used). The release build also embeds fonts and language data that I think the website build leaves out; not verified.
- Your call, what "good enough" means: the app opens in an EmuOS window, makes a new file and saves it. Missing spell-check or Asian fonts is an accepted limitation, written in that repository's README. The point of the feature is the disguise, not feature completeness. If an app does not open at all, the fallback is its release build, split into parts under 100 MB the way the PhotoCraft release already is.
- A fork already carries the upstream licence files, `NOTICE` and README on `main`. The `gh-pages` branch also carries `LICENSE-MIT`, `LICENSE-APACHE` and `NOTICE`, and a short README that says it is a copy of the website build and links the upstream repository `storytold/<app>`.
- Your call: the entries go in one new top-level folder called "Apps". With Look and feel off they show their real names, with Look and feel on their fake ones. There are no desktop copies in the first version; featured desktop copies can come later, as with the games. The desktop drawing code still uses the helpers, because with "Use Folders" off every folder entry is flattened onto the desktop; the tests cover both settings.
- Each entry has `link`, `width`, `height` (large windows; the builder picks sizes by trying the app), `share` and `credits` in the existing style (a "WebAssembly app" line for ArtCraft, an "Original project" link, licence line).
- Creating a fork, enabling Pages and pushing are outward-facing steps. Each needs the user's go-ahead when its turn comes. The account I am signed in with (`constantinescumircea`) has no push access to the three existing forks; I check which account can push before the first push.

### Name mapping, latest era (your call, to be corrected)

| App | Look and feel name |
|---|---|
| WordCraft | Microsoft Word |
| GridCraft | Microsoft Excel |
| DeckCraft | Microsoft PowerPoint |
| PhotoCraft | Adobe Photoshop |
| LightCraft | Adobe Lightroom |
| VectorCraft | Adobe Illustrator |
| DesignCraft | Adobe InDesign |
| FilmCraft | Adobe Premiere Pro |
| EffectCraft | Adobe After Effects |
| SoundCraft | Adobe Audition |
| PDFCraft | Adobe Acrobat |
| AniCraft | Adobe Animate (added by the user) |
| TextureCraft | Adobe Substance 3D Painter (my reading of its README) |
| MaterialCraft | Adobe Substance 3D Designer (my reading of its README) |
| FigCraft | Figma (the user's correction) |
| CADCraft | AutoCAD (the user's correction) |

Office has no stand-in for Outlook, Access, OneNote or Publisher.

Earlier eras (for example Macromedia Flash, Adobe Flash and Adobe Animate for AniCraft) come from a name and date history that I compile from public sources for each app and the user corrects. It becomes the `lookandfeel` timelines.

### Planning for every Windows version

The user will add all versions of Windows up to the present as themes. The design already makes that cheap; this is what it means for data:

- **Theme years.** Release years to use: Windows 1.0 1985, 2.0 1987, 3.0 1990, 3.1 1992, 3.11 for Workgroups 1993, NT 3.1 1993, NT 3.5 1994, 95 1995, NT 4.0 1996, 98 1998, 2000 2000, ME 2000, XP 2001, Vista 2007, 7 2009, 8 2012, 8.1 2013, 10 2015, 11 2021. The theme ids for the new themes are chosen when those themes are built.
- **Longer timelines.** A product can have a dozen or more looks (Word alone has had about fourteen since 1983). The `lookandfeel` list has no length limit. The "Look and feel" submenu and the "Look and feel era" submenu group their entries by decade once they pass about a dozen.
- **Naming.** An era's `name` is the full product name as it was sold then, including the version or year when that was part of the name ("Microsoft Word 97", "Microsoft Office Word 2007", "Adobe Photoshop CS3"). Icon labels may wrap onto two lines.
- **Icons.** One `.ico` and one `.png` per look (the code uses `.png` in IE), in `lookandfeel/<slug>/<from-year>`; since 2026-12-12 an icon may be an `.svg` instead (no `.ico` or `.png` needed), see Icon formats below. A full history could reach about 250 looks across the 16 apps; at roughly 80 KB per pair that is about 20 MB in the repository. Only the looks in use are fetched at run time (they are CSS background images), so start-up does not get heavier.
- **History.** I compile the full name and date history for every app from its first release to today, up front. Icons are added as sources allow, and an era without an icon inherits the previous era's look, so nothing waits on artwork.
- **Years before an app existed.** With Windows 1.0 (1985) most apps have no era yet and show their first look, as decided on 2026-12-12.

### Order of work

1. The Look and feel layer in EmuOS, proven on the three forks that already exist, WordCraft, PhotoCraft and VectorCraft, hosted first (your call). Years are tested with real eras for those apps; AniCraft's Flash-to-Animate history follows in a later batch.
2. The other apps, in batches.

### Testing

Headless Chrome over CDP against a local server, as for earlier EmuOS changes. Checks: with Look and feel off the catalog looks as today; with it on, desktop, folder rows, Start menu and window title show Look and feel values; the About text is the real credits; toggling twice, with "Use Folders" on and off, leaves `desktopIconOrder:*` and `emuos.folders.opened` byte-identical; an open app window changes its title when the switch is toggled; an old stored state with no `lookandfeel` key loads as off; with Look and feel on, each year gives the era whose period contains it (including a missing field inherited from the previous era, and the real name and icon before the first era, after an ended product and in a gap); changing the period redraws open folder and app windows; an icon's own pick survives a change of the global period and is cleared by "Follow look and feel era" and "Reset all looks"; `lookandfeelDefault` decides what "Default" shows; switching the theme changes the disguised icons to the theme's era (Basic shows the default look) and a per-icon pick survives the switch.

## Left to the builder

Exact list of display points, the period list and its grouping, the validation of eras, helper names, menu item position and label, window sizes per app, credits wording, how the consistency check is run, repository descriptions.

## Needs the user

- The Look and feel icons that Wikimedia Commons does not offer (Appendix C; the user suggested Wikipedia as the source on 2026-12-12). Nothing waits on the gaps: an entry without `lookandfeel.icon` shows its real icon, and no placeholder icon is ever committed. For icons you supply, a PNG of 256 px or more is enough; I convert it to a multi-size `.ico`. If you supply both formats, I use both.
- A go-ahead before each download from Wikimedia, with the file names, source and sizes stated first.
- A go-ahead for each repository creation and push.
- Corrections to the name mapping, to the "Apps" folder idea, to the name and date history I compile, and to the year chosen for each theme.

## Appendix A: the apps we add (17)

AniCraft was added by the user on 2026-12-12, who also changed FigCraft to Figma and CADCraft to AutoCAD. Each repository is `Emupedia/emupedia-app-<app>`, a fork of `storytold/<app>`, served at `/emupedia-app-<app>/`. Look and feel icon files go in `beta/emuos/assets/images/icons/lookandfeel/<slug>/`, one `.png` and one `.ico` per look, named by the year the look begins (for example `animate/1997.ico`). The table gives each app's folder slug. Sizes are the unpacked website build.

| # | App | Shown as in Look and feel mode (latest era) | Look and feel icon folder (slug) | Website build | Notes |
|---|---|---|---|---|---|
| 1 | WordCraft | Microsoft Word | `word` | 38 MB | fork exists |
| 2 | GridCraft | Microsoft Excel | `excel` | 18 MB | |
| 3 | DeckCraft | Microsoft PowerPoint | `powerpoint` | 25 MB | |
| 4 | PhotoCraft | Adobe Photoshop | `photoshop` | 159 MB | 24 MB of wasm plus about 100 font files (each font folder has its OFL licence); fork exists |
| 5 | LightCraft | Adobe Lightroom | `lightroom` | 42 MB | |
| 6 | VectorCraft | Adobe Illustrator | `illustrator` | 63 MB | fork exists (1.1 GB with history) |
| 7 | DesignCraft | Adobe InDesign | `indesign` | 38 MB | |
| 8 | FilmCraft | Adobe Premiere Pro | `premiere-pro` | 40 MB | |
| 9 | EffectCraft | Adobe After Effects | `after-effects` | 60 MB | registers a service worker (`sw.js`); check it behaves under a repo path |
| 10 | SoundCraft | Adobe Audition | `audition` | 15 MB | |
| 11 | PDFCraft | Adobe Acrobat | `acrobat` | 37 MB | its hosting notes recommend a `Cross-Origin-Opener-Policy` header; it does not need `SharedArrayBuffer`, so it should run without |
| 12 | AniCraft | Adobe Animate | `animate` | 12 MB | no `-github` release mirror, so no hosting notes; the website build has no `SharedArrayBuffer` use |
| 13 | TextureCraft | Adobe Substance 3D Painter | `substance-painter` | 16 MB | stand-in is my reading of its README |
| 14 | MaterialCraft | Adobe Substance 3D Designer | `substance-designer` | 24 MB | stand-in is my reading of its README |
| 15 | FigCraft | Figma | `figma` | 22 MB | the user's correction (I had left it as real name only) |
| 16 | CADCraft | AutoCAD | `autocad` | 22 MB | the user's correction; upstream has only a `.ico` |
| 17 | CraftAnything | (real name only) | | 10 MB | upstream is `storytold/craft-anything` (not cloned in the ArtCraft folder) |

Total about 637 MB across 17 repositories; the largest repository is PhotoCraft (159 MB), the largest single file is VectorCraft's wasm (62 MB). All 17 are MIT or Apache-2.0 (both licence files exist in each source repository). None needs special server headers: the release hosting notes of 15 apps say they do not use `SharedArrayBuffer`, and the website builds of all 17 contain no use of it. Every website build uses relative URLs, so each works under a repository path.

## Appendix B: everything else we add

1. **17 forks and Pages sites** (3 forks exist, 14 to create). Each fork gets an orphan `gh-pages` branch with the website build, `LICENSE-MIT`, `LICENSE-APACHE`, `NOTICE`, a short README and a `.nojekyll` file (builder confirms), and Pages turned on for that branch. Each fork creation, Pages change and push needs the user's go-ahead.
2. **17 catalog entries** in `desktop.json`, in two desktop folders chosen by the user on 2026-12-12 instead of one "Apps" folder (14 so far: "Office Suite" with Word, Excel and PowerPoint, and "ArtCraft Suite" with the eleven Adobe apps, 2026-12-15: the folders carry no brand with the mode off, like the apps in them; each has one `lookandfeel` era that names it "Microsoft Office Suite" and "Adobe Suite" with the mode on, in its desktop label, folder window title, heading and address; FigCraft, CADCraft and CraftAnything are not placed yet), with credits, window size and `share`. 16 of them carry a `lookandfeel` block. The file also gets a top-level `lookandfeelThemes` table (theme to year), which `main.js` passes to EmuOS.
3. **17 real icons** in `assets/images/icons/desktop/<app>.ico` and `.png`. 16 are in place since 2026-12-12, copied unchanged from each upstream `assets/app-icon/<app>.ico` and its `hicolor/256x256` PNG (original ArtCraft artwork under MIT or Apache-2.0). These are what an entry shows when Look and feel is off. CraftAnything has no local source repository, so its icon (its site favicon) is still to do.
4. **Look and feel icons**, one per era whose look changed (at least the 16 latest-era icons in Appendix A), in `assets/images/icons/lookandfeel/`, taken from Wikimedia Commons where free (Appendix C) and otherwise supplied by the user. Status on 2026-12-12: Word (2000 to 2025), Animate (1996 to 2016) and the latest free icon of Excel, PowerPoint, Photoshop, Illustrator (the 2013 one), InDesign, Lightroom, Premiere Pro, After Effects, Audition, Acrobat and Substance 3D (one shared icon) are downloaded, with their sources in `assets/images/icons/lookandfeel/SOURCES.md`. Older eras: the Office apps are done (Word 1987, 1991, 1995, 2010; Excel 2000, 2007, 2013, 2019; PowerPoint 2000, 2013, 2019); the Adobe apps are done too, with Illustrator CS3 and the 2018 Illustrator CC icon added later and PowerPoint 2007 taken from the Office 2007 Icons set by Sking (CC BY-NC-ND 3.0, credited in the DeckCraft About text) (Photoshop CS3 to CC 2015, Illustrator CS4 to CS6, InDesign CS3 to CC, Lightroom 1 to 4 and Classic CC, Premiere Pro 1.0 to CC, After Effects CS3 to CC, Audition 3 to CC 2020, Acrobat 8 to DC); Substance has one shared icon. The "CC icon" files on Commons are mostly the rounded look of 2019, so they are dated 2020 (Illustrator 2025, Animate 2025); the square look of 2013 to 2019 exists only for Photoshop 2015, Audition 2013 and Acrobat DC.
5. **The Look and feel layer in `emuos.js`:** the `lookandfeel`, `lookandfeelYear` and `lookandfeelLooks` state keys, the menu items (the switch, the era submenu, the per-icon "Look and feel" submenu and "Reset all looks"), a small icon menu for desktop icons, the redraw after a theme switch, `_displayName` and `_displayIcon`, their use at every display point, redrawing open folder windows and retitling open app windows.
6. **The consistency check** that compares `lookandfeel` blocks across entries with the same link and confirms named icon files exist.
7. **Tests** in headless Chrome, as described under Testing.
8. **A name and date history for each of the 16 disguised apps** (era periods and names, from the first release to today), compiled by me from public sources for the user to correct. It is the source for the `lookandfeel` timelines.

## Appendix C: icon sources

The user suggested Wikipedia as a source for icons by year. I surveyed the English Wikipedia product pages on 2026-12-12, reading file metadata only. Nothing was downloaded.

| Page | Free icons found (Commons: public domain or CC0, mostly tagged "trademarked") |
|---|---|
| Microsoft Word | 1987, 1991, 1995, 2000–03, 2007, 2010–13, 2013–19, 2019–25, 2025–present, plus `.doc` and `.docx` file-type icons |
| Microsoft Excel | 2007, 2013–19, 2019–25, 2025–present, plus `.xls` and `.xlsx` file-type icons; no product icon before 2007 |
| Microsoft PowerPoint | 2000–03, 2013–19, 2019–25, 2025–present, plus file-type icons; one Mac 2008 icon is non-free |
| Adobe Photoshop | CS3, CS4, CS5, CS6, CC, CC 2015, CC 2026 |
| Adobe Premiere Pro | 1.0, 2.0, CS3, CS4, CS5, CS6, CC, CC 2026 |
| Adobe Flash and Animate | FutureSplash Animator, Macromedia Flash 6 and 8, Flash Professional CS3 to CS6, Animate CC; the Flash 2 to 5 icon is non-free |
| Adobe Acrobat | DC 2020, Reader XI and several sibling product icons |
| Adobe Illustrator, InDesign, After Effects, Audition | one icon each (CC or CC 2026), so earlier eras need a search of the Commons categories |
| Adobe Lightroom | CC 2026 and Classic CC 2026 |
| Figma | one logo (a tall SVG) |
| AutoCAD | one wide wordmark (1569 by 389), not a square icon |
| Substance 3D Painter and Designer | pages not found under the titles I tried; the right titles still need finding |

Rules:
- Only files that Commons lists as public domain, CC0 or a Creative Commons licence. Files marked non-free or "fair use" are uploaded to English Wikipedia alone, for its articles, and are skipped.
- Most free files carry the Commons restriction "trademarked": free of copyright, but the marks still belong to their owners. That is the same footing as the product names, and the user accepts it.
- A manifest, `beta/emuos/assets/images/icons/lookandfeel/SOURCES.md`, lists for every icon the file name on Commons, its address, licence and author (Creative Commons files need attribution).
- SVG files are rendered to PNG at 256, 128, 64, 48, 32 and 16 px and packed into a multi-size `.ico`, like the other icons. Small PNG sources (some are 100 by 100) are marked low quality in the manifest. The builder picks the renderer (headless Chrome is already used for tests).
- Gaps are searched on Commons by category. If an era has no icon, it shares the previous era's icon (inheritance), or the user supplies one.
- Each download is announced first with file names, source and sizes, and needs the user's go-ahead.

### Second source: Logopedia (logos.fandom.com)

The user suggested it on 2026-12-12. I surveyed one page, Microsoft Word, reading metadata only. It lists 12 Word logos as SVG files: 1983, 1987, 1991, 1993, 1995, 1999, 2003, 2007, 2010, 2013, 2019 and 2025. That is more eras than Wikipedia has (1983, 1993, 1999, 2003 and 2010 have no icon on the Wikipedia page).

The catch is the licence. None of the files states one. They are fan uploads, many of them hand-traced copies of the real logos, so I cannot tell what may be done with them. I believe Fandom puts its text under CC BY-SA, but I have not checked what applies to uploaded images.

Your call: Commons comes first. Logopedia fills only eras that Commons lacks, each such icon is marked "licence not stated" in `SOURCES.md`, and the user accepts that risk. If the user prefers Commons only, those eras inherit the previous era's icon. Used so far (2026-12-12, after the user approved the four file names): Excel 1990 and 1995 and PowerPoint 1988 and 1995, because Commons has no Excel or PowerPoint icon from before 2000 and the Windows 95 desktop showed the 2000 icons. Logopedia answers command-line requests with a 403, so the SVG files were read through the Browser pane, which loads them normally. The other apps' Logopedia pages are not yet surveyed; the Excel and PowerPoint pages also list 2010 icons that could fill the PowerPoint 2010 gap.

## Icon formats (added 2026-12-12, at the user's request)

The user saw that many icons come as SVG and asked that EmuOS use them directly instead of converting them to `.ico` and `.png`. The fallback order is svg, then ico, then png.

- A catalog icon is still a path without an extension. The page shows the best file that exists. Asking the server would cost a failed request for every icon without an svg, so the catalog lists the exceptions: the top-level `iconFormats` of `desktop.json` maps an icon path to `"svg"` or `"png"` for every icon whose best file is not an `.ico`. An icon that is not listed is an `.ico` (the `.png` in Internet Explorer, as before).
- The logic is in `assets/js/iconformats.js` (module `iconformats`); `EmuOS.prototype._iconUrl` is the one place that turns an icon path into an address, used by the desktop, folder windows (large and details views, address bar, sidebar), window icons and the taskbar.
- `beta/emuos/scripts/icon-formats.mjs` writes the list from the files in `assets/images/icons/desktop` and `assets/images/icons/lookandfeel`; `--check` only reports. A test fails when the list does not match the folders, and another when a catalog icon has no file for the address the page asks for. After adding an svg, run the script.
- Catalog validation (`LookAndFeel.validate`) accepts an era icon that has an `.svg`, or both an `.ico` and a `.png`.
- Not covered: CSS that names icon files itself (themes, badges, ribbons) and the hard-coded My Computer icon.
- Look and feel icons that came as an SVG (47 of them: the Commons and Logopedia SVG files, not the PNG ones) are kept as the original `.svg`, with no `.ico` or `.png` next to them; each SVG was checked to render byte for byte like the converted copy it replaced. Tests check that SVG icons are plain artwork (no script, event handler or outside address) and that an SVG-sourced Look and feel icon has no converted copy.

## Start menu (added 2026-12-12, at the user's request)

The user asked that the Office and Adobe suites show up in the Start menu like they would on a computer that has them installed.

- A catalog folder entry that has `startMenu` (a label) is listed under Programs, as a folder that holds the entries of the folder that have a link. `desktop.json` sets `"startMenu": "Microsoft Office"` on the Office Suite folder and `"startMenu": "Adobe"` on the ArtCraft Suite folder; with the mode off the Start menu shows the folder's own catalog name, like the desktop.
- With Look and feel mode on, the folder shows the `startMenu` label; with it off it shows the folder's own catalog name, like the desktop does. The programs show the name and the icon of the look that is current (the same helpers as the desktop, so an icon may be an svg), with the real name as the key.
- The order is the one Windows uses: by label, ignoring case, folders and StartUp together, and the programs of a folder the same way. It changes when the era or the theme changes the names.
- Choosing a program, by click or by Enter, starts it like a double click on its icon and closes the menu (`menuselect` is caught on the document, because the menu is a detached element at times).
- The Start menu exists once, built at start-up for the Windows 9x themes; `EmuOS.prototype._refreshStartMenu` writes the names, icons and order into it again when Look and feel mode, the era, a per-icon look or the theme changes. Labels from the catalog are written as text, never as markup.
- The Programs entries of Windows (Accessories and the like) are not part of this; only StartUp exists next to the suites.
