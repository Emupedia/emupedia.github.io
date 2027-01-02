# Pictures of the Windows 2000, XP, Vista and 7 themes

The chrome of these themes is drawn with Windows' own pictures, taken from [Bevel95](https://github.com/madkmedia/Bevel95) (`art/assets`) and converted to PNG, with sprite sheets cut into single
frames. The pictures are Microsoft's artwork; Bevel95's GPL licence does not cover them. Windows and its logos are trademarks of Microsoft.

| Folder or file | What |
|---|---|
| `windows-2000/start-menu-banner.png` | the banner of the Windows 2000 Start menu |
| `windows-xp/tab-*.png`, `windows-aero/tab-*.png` | the tabs of a property sheet: Luna's tab in its three states, its page frame and page shade (`xp/tab-item`, `xp/luna-tab-pane`, `xp/luna-tab-body`), and the Aero tab of Vista and 7 (`seven/aero-tab-item`), from Bevel95 |
| `windows-xp/tray-*.png` | the pictures of the XP notification area, unchanged 16 px icons of the Luna set from [xfce-winxp-tc](https://github.com/rozniak/xfce-winxp-tc) (`icons/luna/res/16x16`: `messenger`, `net_idle`, `net_offline`, `full_screen`, `desktop`). They are Microsoft's artwork, which its licence does not cover |
| `windows-xp/` | Luna (blue): taskbar, Start button and its word, task buttons, notification area, captions, caption buttons, scroll bar, Start menu |
| `windows-vista/` | Vista Basic: taskbar, Start orb, task buttons, window frame, close button, Start menu |
| `windows-7/` | Aero: Start orb, task buttons, caption buttons and their glow, Start menu |
| `wallpapers/windows-2000/windows-2000.png` | the wallpaper of a pre-release of Windows 2000 Professional (build 1965), 1024x768, unchanged; its Christmas twin gets the hat from `scripts/make-windows-xmas-art.mjs` |
| `wallpapers/windows-vista/windows-vista.jpg` | the Vista wallpaper with Look and feel mode on: the aurora of the first-run screens of the Windows Vista pre-releases (`msoobe`, builds 5461 to 5712), 800x600, unchanged |
| `wallpapers/windows-xp/emuos-scotland.jpg` | the XP theme's wallpaper with Look and feel mode off, not from Windows: a photograph ("Scotland Bliss") by windowsaesthetics on DeviantArt, 1920x1200, with its camera data removed |
| `wallpapers/windows-xp/bliss.jpg` | the Windows XP wallpaper (Bliss), a 4K remaster from [Emupedia's wallpapers](https://github.com/Emupedia/wallpapers) (`docs/images/wallpapers/windows`), 3840x2160 |

`windows-xp/toolbar/` is Explorer's toolbar, shrunk by `scripts/make-xp-icons.mjs` from the redraws of the Windows XP High Resolution Icon Pack by March Mountain Productions, each at twice the size it is shown at; `windows-xp/menu-right-icons.png`, the small icons of the Start menu's right column, is made the same way. They are redraws of Microsoft's artwork.

Drawn for EmuOS, not from Windows: `wallpapers/windows-vista/aurora.svg`, `wallpapers/windows-7/emuos-blue.svg` and
`emuos/start-2000.png` (`scripts/make-emuos-theme-art.mjs`). The numbers and colours of the themes (sizes, places, gradients) are Bevel95's.

The boot screens of 2000 and XP (`boot/windows-2000`, `boot/windows-xp` and their EmuOS twins) are drawn again at 1680x1050 by `scripts/make-boot-remasters.mjs`, after the screens of those Windows (the
examples in the same wallpapers folder): with the logo vectors of `assets/images/logos/windows`, Franklin Gothic, and parts of the Windows Me screens. The Christmas twins of the Windows ones get
their hat from `scripts/make-windows-xmas-art.mjs`.
The same script draws the boot cards of Windows 3.1 again at 1420x1700 (`boot/windows-3/win31-remastered.png`, `boot/emuos-3/emuos-31-remastered.png`), four times the pixel cards beside them,
which are kept; the page shows the remastered ones.
Vista's boot screen has no picture: `index.html` draws its bar and line in CSS, in the places and with the steps of the 640x480 animation of it (`winvista.gif`, same wallpapers folder).

With Look and feel mode off a theme shows EmuOS art where it would show a Windows logo or wallpaper (Start button, boot screen, desktop); the rest of the chrome is the same.
