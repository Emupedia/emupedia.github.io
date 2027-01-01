# Windows XP icons

The icons of the Windows XP theme are Windows XP's own, taken from [Bevel95](https://github.com/madkmedia/Bevel95) (`art/assets/xp4/icons`); the gamepad (`joystick`) and the star on
`recent-updates` are from the Luna icons of [xfce-winxp-tc](https://github.com/rozniak/xfce-winxp-tc) (`icons/luna`); the TV on `emupedia-tv` is the one of
`desktop/emupedia-tv.ico`. The pictures are Microsoft's artwork; the GPL licences of the two projects cover
their code, not these. The svg files are made by `scripts/make-xp-icons.mjs`: each holds the drawings of 16, 32 and 48 px as they are and shows the one that fits its size; `folder-gray` is `folder`
with its colour taken out, `recent-updates` is `folder` with the star on it, and `emupedia-tv` is `folder` with the TV over it.

The Windows XP theme uses them: on the desktop and in folder windows through `iconThemes` in `assets/data/desktop.json`, in the Start menu through `themes/windows-xp/start-menu.css`.
