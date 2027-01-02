# Windows XP icons

The icons of the Windows XP theme are Windows XP's own. The drawings of 16 and 32 px are its pixel art, taken from [Bevel95](https://github.com/madkmedia/Bevel95) (`art/assets/xp4/icons`),
with the gamepad (`joystick`) and the star on `recent-updates` from the Luna icons of [xfce-winxp-tc](https://github.com/rozniak/xfce-winxp-tc) (`icons/luna`). The drawings of 96 and 256 px
are shrunk from the 1024 px redraws of the Windows XP High Resolution Icon Pack by March Mountain Productions ([marchmountain](https://www.deviantart.com/marchmountain) on DeviantArt),
placed so that their ink sits where the pixel art of 48 px has it. The TV on `emupedia-tv` is `scripts/xp-tv.svg`: XP's monitor as drawn in the WinXP scalable icon theme of
plasma5up (`devices/monitor.svg`, CC0), with antennas added and the logo of Emupedia on its screen. The pictures are Microsoft's artwork and the pack's
redraws of it; the GPL licences of the two projects cover their code, not these. The svg files are made by `scripts/make-xp-icons.mjs`: each holds the drawings of 16, 32, 96 and 256 px
and shows the one that fits its size; `folder-gray` is `folder` with its colour taken out, `recent-updates` is `folder` with the star on it, and `emupedia-tv` is `folder` with the TV over it.

The Windows XP theme uses them: on the desktop and in folder windows through `iconThemes` in `assets/data/desktop.json`, in the Start menu through `themes/windows-xp/start-menu.css`.
