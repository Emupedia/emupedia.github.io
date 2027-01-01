# Remastered Windows 98 icons

The icons in this folder are from the [Win98SE icon theme](https://github.com/nestoris/Win98SE) by nestoris, which redrew the icons of Windows 98 at larger sizes. They come under the GNU General
Public License, version 2 (`LICENSE`, the theme's own). The designs are Microsoft's. The svg files are made by `scripts/make-classic-icons.mjs`: each holds drawings of the theme as they are (the
pixel art of 16 and 32 px and the larger redraws) and shows the one that fits its size; `folder-gray` is `folder` with its colour taken out. Most icons of the Start menu show the theme's 24 px drawing with 4 px clear round it, as the
icons they replaced were drawn, so they are no larger than before.

The Windows 95, 98 and ME themes use them: on the desktop and in folder windows through `iconThemes` in `assets/data/desktop.json`, in the Start menu through `themes/basic/start-menu.css`.
