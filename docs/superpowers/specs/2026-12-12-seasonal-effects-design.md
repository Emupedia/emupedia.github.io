# Seasonal effects menu: design

Status: approved by the user on 2026-12-12 (the menu design as proposed in the conversation; where it sits, under Themes, was settled in the same conversation).

## Intent

EmuOS switches seasonal effects on by the date: a background for Valentine's Day, April Fools' Day, Easter and Halloween, the FBI popup on 1 April, snow all December, a countdown to 25 December from the 23rd to the 25th, a countdown to New Year from the 26th, fireworks on the 31st, and a Christmas-only desktop icon. The user wants to turn these off, and to see any of them on a day that is not theirs.

## What the user sees

The Themes submenu of the desktop right-click menu ends with a "Seasonal Effects" submenu, after the look and feel items when those exist. It holds radio items: Automatic, Off, Valentine's Day, April Fools' Day, Easter, Halloween, Christmas, New Year.

- **Automatic** (the start) follows the calendar exactly as before.
- **Off** shows no effect, no countdown, no popup and no seasonal icon. The Adria Xmas Pack icon on the desktop goes. Its copy in the Emupedia Games folder stays.
- **A season** shows that season on any day.
  - Valentine's Day, Easter and Halloween show their background.
  - April Fools' Day shows its background and opens the FBI popup each time it is chosen. Choosing it again replaces the popup instead of stacking a second one.
  - Christmas shows the snow and the countdown to the next 25 December, and shows the Christmas icon.
  - New Year shows the countdown to the next 1 January and the fireworks, and shows the Christmas icon.

A choice takes effect at once and is kept in the browser.

## What the browser keeps

One key, `season`. Missing means Automatic. `off`, or the key of a season (`valentines`, `april1st`, `easter`, `halloween`, `christmas`, `newyear`). Anything else is ignored.

## How it is built

`emuos.js` had one block at start-up that read the date and set everything up. It is now `_applySeason()`: it first removes what the season before put on the page (the html classes, the popup window, the snow, the fireworks, the clock timer, the countdown markup) and then sets up what `_seasonEffects()` returns for the current choice. Start-up calls it once; the menu calls it on a change, and draws the desktop icons again when the catalog has an icon marked `xmas`. `_isIconInSeason()` asks `_seasonEffects()` whether a choice overrides the calendar for the Christmas icon.

## Out of scope

Changing the dates of the seasons, new seasons, and the look of the effects.

## Tests

`beta/emuos/tests/lookandfeel/seasonal.ui.test.mjs` runs headless Chrome with a fixed date per case. It checks that Automatic shows the same things as before on seven dates, that Off and each season show and clear what the design says, that the saved value is read and bad values are ignored, that the April popup is replaced and closed, that the New Year clock stops when the season changes, and that no script error is logged while switching.
