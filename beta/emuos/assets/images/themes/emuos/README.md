# EmuOS art for Look and feel

With Look and feel mode off the themes draw EmuOS art; with it on they draw the Windows art (the html element has the class `lookandfeel-on`, the style sheets pick the picture).
All of it is made from the 2025 Emupedia logo (`assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png`) with `photocraft-cli`, the command-line tool of PhotoCraft.
The pictures are smooth, except the Windows 3.1 boot card: that one is pixelated like the 8-colour original (no anti-aliasing, flat hard shadows, few colours, indexed
colour with one transparent colour). `tests/lookandfeel/art.test.mjs` counts the colours of the card and looks for half-transparent pixels.

| File | What | Made by |
|---|---|---|
| `icons/emuos/start.png` | Start button icon, 32x32, shown at 16px | `node scripts/make-emuos-theme-art.mjs` |
| `emuos/start-95.png`, `start-98.png`, `start-me.png` | Start menu banner, 21x105, white text (Franklin Gothic) turned a quarter left | the same script |
| `windows-95/win95start.png`, `windows-me/winmestart.png` | the Start menu banners of Windows 95 and Windows Me, shown with the mode on, made to match `windows-98/win98start.png` that the project had (same size, same rows, "Windows" in Franklin Gothic Heavy, the number in Book) | the same script |
| `wallpapers/windows-3x/emuos-logo.png` | Windows 3.1 wallpaper logo, 400x400 | the same script |
| `wallpapers/windows-98/emuos-98-remastered-1920x1080.png` | Windows 98 wallpaper: the logo blown up and blurred like the four panes of the original, a faint "EmuOS" and the logotype "Emupedia EmuOS 98" in the lower right | `node scripts/make-emuos-98-wallpaper.mjs` |
| `boot/emuos-3/emuos-31.png` | Windows 3.1 boot card, 355x425, 11 colours, corners cut like the original | `node scripts/make-emuos-31-card.mjs` (Bodoni MT Regular, flat shadows in #3f87a3, E-mu-pedia and E-mu-OS with a bigger first letter, both words 190 px wide) |

The 2025 logo also replaced the old one (a sun with a black outline) in the pictures that already existed (the checks are in `art.test.mjs`, "show the 2025 logo", "sits where the old one sat" and "turned like the old one": the three spikes of a logo tell how far it is turned). The place of a logo is the middle of its gear, the centre of mass of its orange and yellow pixels (`massCentre` in `scripts/icon-tools.mjs`): the old logo was tilted, so the middle of its box is not where its gear was.

| File | What | Made by |
|---|---|---|
| `boot/emuos-95/emuos-95-transparent.png`, `emuos-98/emuos-98-transparent.png`, `emuos-me/emuos-me-transparent.png` | the boot overlays, 1680x1050; everything but the logo is the same as before, to the pixel, and the new logo is placed and turned like the old one: its gear where the old gear sat (95 and 98 at (889, 489), Me at (963, 347)) and the whole logo turned 23 degrees clockwise about it (the old one was tilted, the 2025 logo is upright). 95 and 98 are the same size as before; on Me the logo is 31 percent (was 33): turned, it fits the frame there, upright it would not | `node scripts/make-emuos-boot-art.mjs`, from the layers of `boot/boot.psd` |
| `wallpapers/windows-me/emuos-me-remastered-1920x1080.png` | the Windows Me wallpaper, the logo in the green frame, its gear where the old gear was, (1502, 857), turned 15 degrees clockwise like the old logo | `node scripts/make-emuos-me-wallpaper.mjs` |
| `icons/desktop/emupedia.png` and `.ico`, `emupedia-tv.png` and `.ico` | the title bar icon of the About dialog, and the TV on the desktop | `node scripts/make-emuos-icons.mjs` |

The Me overlay has its edges cleaned: its frame and panes were cut out of white and had kept a band along their edges, next to the clear area, of opaque pixels that are a mix of the colour and white (1007 of them near-white, 232 243 230), a thin white outline on a dark background. That band was the anti-aliasing of the picture, drawn against white, and it is two pixels deep (the edge of a turned picture is smeared over two). `layer.matting.defringe` takes the white away but leaves a hard stair-stepped edge, so `make-emuos-boot-art.mjs` calls `soften()` of `scripts/png-tools.mjs` on the finished file instead. Every opaque pixel of the band (depth 1 and 2 from the clear area) is fitted against the colour just inside it (the nearest pixels of depth 3 or more) and the line to white: when it sits on that line it becomes that colour, with the share of it that is not white as alpha, so the picture is the same on white and smooth on any other background. On the frame that is real partial transparency; the two panes, whose edges are straight and axis-aligned, are listed as `crisp` boxes and their band pixels are snapped instead (opaque in the pane colour from half coverage up, clear below it), which keeps the edges one straight column or row and the corners whole (first try: soft pane edges looked dim, the corner of the orange one looked shaved, and the blue one lost its bottom rim). Pixels that are not lighter than the colour inside (dark text, the outline of the logo) are left alone, and so are the colour profile and text chunks of the file. The 95 and 98 overlays come out byte for byte the same. `art.test.mjs` has four checks: "no white fringe" (no near-white pixel touches the clear area), "soft edges" (the edges of the frame are partly transparent), "no halo" (over black, nothing within two pixels of the edge is brighter than the colours inside) and "crisp straight edges" (the panes). The 95 lettering and the 98 glow are white on purpose and are not looked at.

The pictures of the web page head and the site have the 2025 logo too (the checks: `art.test.mjs`, "emupedia-logo-<size>.png", "favicon.ico and apple-touch-icon.png", "every favicon", and `art.ui.test.mjs`, which has Chrome draw the SVG next to the picture). They live in other folders, but they are made together:

| File | What | Made by |
|---|---|---|
| `assets/images/logos/emupedia/emupedia-logo-<size>.png`, 16 24 32 48 58 64 72 96 114 128 144 152 168 180 192 256 512 1024 | the touch icons, the share pictures (`og:image` and `twitter:image` are the 256), the icons of `manifest.webmanifest`; the logo's ink 96 percent as wide as the picture, on nothing; the 1024 is made first and the others from it | `node scripts/make-emuos-web-icons.mjs` |
| `favicon.ico` here and in the site above `beta/emuos` | 256 128 64 48 32 24 16, the same pictures as the PNGs, packed in the .ico | the same script |
| `apple-touch-icon.png` in the site above `beta/emuos` | the 256 picture | the same script |
| `assets/images/logos/emupedia/emupedia-logo.svg` | the vector logo: the page head names it as the `image/svg+xml` icon (browsers that read SVG icons prefer it to the PNG and .ico ones) and the README shows it. The 2025 logo only exists as a picture, so VectorCraft traces that: 344 shapes, 24 colours, gradients, 110 KB, viewBox 0 0 1024 1024 (the ink 91 percent of the width), on nothing; it differs from the picture by 1.3 of 255 on average. (An SVG that only wraps a picture is not a vector drawing; one was made first and taken out again.) | `node scripts/make-emuos-logo-svg.mjs` (vectorcraft-cli; the settings and what they cost are in the header of the script) |

The pictures are RGBA PNG files, three to six times as big as the paletted ones they replace (the 256 is 57 KB, was 10 KB; the 1024 is 530 KB, was 67 KB; `favicon.ico` is 99 KB, was 130 KB).
`scripts/icon-tools.mjs` has what the scripts that make icons share (photocraft-cli, the .ico packer, where the logo's ink lies).

Still the old logo, and not shown by anything: the full-size `boot/emuos-95/emuos-95.png`, `emuos-98/emuos-98.png`, `emuos-me/emuos-me.png`, `wallpapers/windows-me/emuos-me-remastered-3840x2880.png`
and `boot/boot.psd` itself. Also the old logo and not named by any page: `favicon-xmas.ico` (here and in the site above) and the `emupedia-logo-xmas*.png` Christmas pictures, `emupedia-logo.png` (1200 px) and `emupedia-logo.ai`.

Words, not pictures: the first line of the BIOS screen a first-time visitor sees says "Starting EmuOS..." (mode on: "Starting Windows...", `index.html`), and the first
Start menu item says "EmuOS Update" (mode on: "Windows Update", `EmuOS._startMenuUpdateName`).

Not made, so this stays Windows art in both modes: the Windows 7 boot animation (no theme menu entry reaches it).
