# Windows Vista and Windows 7 icons

The icons of the Windows Vista and Windows 7 themes, one set for both, are Windows 7's own: the `.ico` files in `icons/win7` of [emupedia-resources](https://github.com/Emupedia/emupedia-resources).
They are Microsoft's artwork. The svg files are made by `scripts/make-aero-icons.mjs`: each holds Windows' drawings of 16, 32, 48 and 256 px as they are and a 96 px one shrunk from the
256, and shows the one that fits its size. `folder-gray` is `folder` with its colour taken out; `emupedia-tv` is Windows' folder with a monitor, with the logo of Emupedia on its screen.

The two themes use them: on the desktop and in folder windows through `iconThemes` in `assets/data/desktop.json`, under All Programs through `themes/windows-vista/start-menu.css` and
`themes/windows-7/start-menu.css`.
