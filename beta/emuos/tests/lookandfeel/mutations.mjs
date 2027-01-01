// Proves that the tests still catch what they were written for: puts a bug back into the code on purpose, runs the tests that are meant to catch it, and
// requires that they FAIL (with the failing test named below), then puts the code back. A test that was turned into a cheaper one is checked this way, so that
// speeding the suite up does not lose what it proves.
//
//   node tests/lookandfeel/mutations.mjs              all of them (slow: one test run each)
//   node tests/lookandfeel/mutations.mjs fit          only those whose name contains "fit"
//
// Every mutation: file (from beta/emuos), find (text that occurs exactly once, or at least once with all: true), replace, tests (prefixes for run.mjs),
// expect (part of the name of a test that has to fail). The file is restored whatever happens, also when this is stopped.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clock, duration } from './reporter.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');

export const mutations = [
	// where a submenu has to move (menufit.js is tested by menufit.test.mjs, the page by menufit.ui.test.mjs)
	{ name: 'fit: no move up under the taskbar', file: 'assets/js/menufit.js', find: 'dy = Math.max(-Math.ceil(bottom - limit.bottom), -Math.floor(top));', replace: 'dy = 0;', tests: ['menufit'], expect: ['moves up', 'taskbar'] },
	{ name: 'fit: never opens on the other side', file: 'assets/js/menufit.js', find: 'dx = flipped >= 0 ?', replace: 'dx = false ?', tests: ['menufit'], expect: ['opens on the left of its row', 'opens on the other side'] },
	{ name: 'fit: the taskbar is ignored', file: 'assets/js/menufit.js', find: 'taskbar.top > innerHeight / 2 &&', replace: 'taskbar.top > innerHeight * 2 &&', tests: ['menufit'], expect: ['taskbar'] },
	{ name: 'fit: the page does not use the module', file: 'assets/js/emuos.js', find: '\t\tself._enableMenuFitting();\n', replace: '', tests: ['menufit.ui'], expect: ['moves up', 'above the taskbar'] },

	// the marks of the Windows 3.1 menus (menu31.ui.test.mjs judges them from computed style and the drawing of the mask, no screenshot)
	{ name: 'marks: the 3.1 tick is squeezed into its box', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-size: 16px 16px;\n\t-webkit-mask-size: 16px 16px;\n\tmask-position: -3px -2px;', replace: 'mask-size: 12px 12px;\n\t-webkit-mask-size: 12px 12px;\n\tmask-position: -3px -2px;', tests: ['menus'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the 3.1 tick sits on half a pixel', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-position: -3px -2px;\n\t-webkit-mask-position: -3px -2px;', replace: 'mask-position: -3.5px -2px;\n\t-webkit-mask-position: -3.5px -2px;', tests: ['menus'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the 3.1 tick is cut off by its box', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-position: -3px -2px;\n\t-webkit-mask-position: -3px -2px;', replace: 'mask-position: -9px -2px;\n\t-webkit-mask-position: -9px -2px;', tests: ['menus'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the dot draws nothing', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: "circle cx='8' cy='8' r='3'", replace: "circle cx='8' cy='8' r='0'", all: true, tests: ['menus'], expect: ['selected options of the Themes list', 'the View menu'] },
	// the window menu, the taskbar icon and the click that opens a submenu (windowmenu, taskbaricon and menuclick tests, one page for all the themes)
	{ name: 'window menu: not decorated like the other menus', file: 'assets/js/emuos.js', find: '\t\t\tbeforeOpen: function(event, ui) {\n\t\t\t\tself._decorateFolderContextMenu(ui.menu);\n\t\t\t},', replace: '', tests: ['menus'], expect: ['the window menu looks like', 'windows-'] },
	{ name: 'taskbar icon: the button ignores icons.taskbar', file: 'assets/js/taskbar.js', find: "$('#' + button).window('option', 'icons.taskbar') || ", replace: '', tests: ['taskbaricon'], expect: ['a window opened under Windows 3.1'] },
	{ name: 'taskbar icon: windows are never given one', file: 'assets/js/emuos.js', find: "taskbar: icon !== '' ? this._iconUrl(icon) : null", replace: 'taskbar: null', all: true, tests: ['taskbaricon'], expect: ['a window opened under Windows 3.1'] },
	{ name: 'click: a click does not open a submenu', file: 'assets/js/emuos.js', find: ".on('click.emuosMenuOpen', ", replace: ".on('clickx.emuosMenuOpen', ", tests: ['startmenu.ui'], expect: ['in the right-click menu', 'in the Start menu'] },
	// the About EmuOS dialog (about.js, about.test.mjs; the page: about.ui.test.mjs)
	{ name: 'about: Help > About EmuOS shows the not supported message again', file: 'assets/js/emuos.js', find: "self.aboutDialog({ parent: $folder.closest('.emuos-window') });", replace: "self._folderMenuNotSupported(title, windowIcon, $folder.closest('.emuos-window'));", tests: ['about.ui'], expect: ['layout'] },
	{ name: 'about: the 98 layout ends a year late', file: 'assets/js/about.js', find: 'if (value <= 1999) {', replace: 'if (value <= 2000) {', tests: ['about'], expect: ['era: the boundaries'] },
	{ name: 'about: Windows ME loses its banner', file: 'assets/js/about.js', find: "if (layout === 'winme') {\n\t\t\t\tout.banner = PRODUCT;", replace: "if (layout === 'winme') {\n\t\t\t\tout.banner = null;", tests: ['about'], expect: ['Windows ME says what 98 says'] },
	{ name: 'about: a chosen era is ignored', file: 'assets/js/about.js', find: 'if (isYear(ctx.choice)) {', replace: 'if (false) {', tests: ['about'], expect: ['year: a chosen era wins'] },
	{ name: 'about: the lines are put in as markup', file: 'assets/js/emuos.js', find: '$line.text(value);', replace: '$line.html(value);', tests: ['about.ui'], expect: ['a build text with markup'] },
	{ name: 'about: the 3.1 text column is squeezed beside the OK button', file: 'assets/styles/css/themes/basic/about.css', find: '.emuos-about-win31 .emuos-about-main {\n\tgap: 14px;\n}', replace: '.emuos-about-win31 .emuos-about-main {\n\tgap: 14px;\n\tpadding-right: 240px;\n}', tests: ['about.ui'], expect: ['win31 layout'] },
	{ name: 'about: Windows mode shows the 95 name for 98', file: 'assets/js/about.js', find: "version: 'Windows 98'", replace: "version: 'Windows 95'", tests: ['about'], expect: ['what each year says first'] },
	{ name: 'about: Windows 10 has the Windows 11 logo', file: 'assets/js/about.js', find: "art: { logo: 'windows-2012', hero: 'windows-10-wordmark' }", replace: "art: { logo: 'windows-2012', hero: 'windows-11-wordmark' }", tests: ['about'], expect: ['8, 8.1, 10 and 11'] },
	{ name: 'about: the page ignores the mode (always EmuOS)', file: 'assets/js/emuos.js', find: 'var asWindows = settings.enabled === true;', replace: 'var asWindows = false;', tests: ['about.ui'], expect: ['mode on'] },
	{ name: 'about: the page always shows Windows (ignores mode off)', file: 'assets/js/emuos.js', find: 'var asWindows = settings.enabled === true;', replace: 'var asWindows = true;', tests: ['about.ui'], expect: ['mode off'] },
	{ name: 'about: the Windows logos are not handed to the style sheet', file: 'assets/js/emuos.js', find: "$box[0].style.setProperty('--about-'", replace: "$box[0].style.setProperty('--about-x-'", tests: ['about.ui'], expect: ['mode on'] },
	{ name: 'about: the lines are paragraphs again (the 3.1 theme resets their spacing)', file: 'assets/js/emuos.js', find: "var $line = $('<div></div>').addClass('emuos-about-'", replace: "var $line = $('<p></p>').addClass('emuos-about-'", tests: ['about.ui'], expect: ['win31 layout'] },
	{ name: 'about: the Help item is named About EmuOS in Windows mode too', file: 'assets/js/emuos.js', find: 'return About.menuLabel(settings.enabled === true, this._aboutYear(settings));', replace: "return '&About EmuOS';", tests: ['about.ui'], expect: ['the Help menu names the item'] },
	{ name: 'about: the Help item keeps the name it was built with', file: 'assets/js/emuos.js', find: "if ($label.data('emuosLabel') !== label) {", replace: 'if (false) {', tests: ['about.ui'], expect: ['the Help menu names the item'] },
	{ name: 'about: the Help menu keeps the width of the shorter name', file: 'assets/js/emuos.js', find: "if (self._refreshFolderMenuStates($menu)) {\n\t\t\t\t$menu.css('width', '');\n\t\t\t}", replace: 'self._refreshFolderMenuStates($menu);', tests: ['about.ui'], expect: ['the Help menu names the item'] },
	{ name: 'about: the logo of EmuOS is the 2025 one', file: 'assets/styles/css/themes/basic/about.css', find: 'emupedia-logo.svg)) center / contain no-repeat;', replace: 'old-2025/emupeda-2025-logo-v2-optimized.png)) center / contain no-repeat;', all: true, tests: ['about.ui'], expect: ['mode off'] },

	// the Christmas logo (seasons.js has the rule; the page script, EmuOS and logo.css put it on the page)
	{ name: 'logo: the Christmas logo starts a day late', file: 'assets/js/seasons.js', find: '? 19 : 20)', replace: '? 19 : 21)', tests: ['seasons'], expect: ['the logo, Automatic'] },
	{ name: 'logo: a leap year starts on the 20th', file: 'assets/js/seasons.js', find: '? 19 : 20)', replace: '? 20 : 20)', tests: ['seasons'], expect: ['the logo, Automatic'] },
	{ name: 'logo: every season chosen from the menu shows the Christmas logo', file: 'assets/js/seasons.js', find: "return chosen === 'christmas' ? 'xmas' : 'standard';", replace: "return 'xmas';", tests: ['seasons'], expect: ['the logo, chosen from the menu'] },
	{ name: 'logo: the boot class leaves out the Christmas logo', file: 'index.html', find: "(xmasLogo() ? ' emuos-xmas-logo' : '')", replace: "''", tests: ['art'], expect: ['boot class: from 20 December'] },
	{ name: 'logo: the page icons stay the standard ones', file: 'index.html', find: "'favicon' + (xmas ? '-xmas' : '') + '.ico'", replace: "'favicon.ico'", tests: ['art'], expect: ['page icons'] },
	{ name: 'logo: the boot screen of Windows 98 has the plain picture at Christmas', file: 'index.html', find: 'emuos-98-transparent-xmas.png', replace: 'emuos-98-transparent.png', tests: ['art'], expect: ['boot screens: the Christmas card'] },
	{ name: 'logo: EmuOS does not put the Christmas class on the page', file: 'assets/js/emuos.js', find: "this.$html.toggleClass('emuos-xmas-logo', xmas);", replace: '', tests: ['seasonal'], expect: ['choosing a season takes effect at once', 'Off and Automatic from the menu'] },
	{ name: 'logo: the Christmas wallpaper of Windows Me is the plain one', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'emuos-me-remastered-xmas-1920x1080.png', replace: 'emuos-me-remastered-1920x1080.png', tests: ['art'], expect: ['wallpapers: the Christmas ones'] },
	{ name: 'logo: the About dialog has the plain logo at Christmas', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: '.emuos-xmas-logo:not(.lookandfeel-on) .emuos-about-logo,', replace: '.emuos-xmas-logo:not(.lookandfeel-on) .emuos-about-nothing,', tests: ['art'], expect: ['About dialog: emupedia-logo.svg'] },

	// Look and feel mode is on by default (a stored false turns it off): the page script and EmuOS read the saved state the same way
	{ name: 'lookandfeel default: the page script has the old default, a stored true turns the mode on', file: 'index.html', find: "return !(stored !== null && typeof stored === 'object' && stored.lookandfeel === false);", replace: "return stored !== null && typeof stored === 'object' && stored.lookandfeel === true;", tests: ['art'], expect: ['boot class: the mode is on by default'] },
	{ name: 'lookandfeel default: EmuOS has the old default, a stored true turns the mode on', file: 'assets/js/emuos.js', find: "settings.enabled = simplestorage.get('lookandfeel') !== false;", replace: "settings.enabled = simplestorage.get('lookandfeel') === true;", tests: ['switch'], expect: ['on at the first start'] },

	// the Santa hat on the Windows logo (the art of Look and feel mode, which is on by default): scripts/make-windows-xmas-art.mjs makes the twins, the style sheets and the About dialog pick them
	{ name: 'windows hat: the boot overlay of Windows 98 has no hat at Christmas', file: 'index.html', find: 'windows-98-transparent-xmas.png', replace: 'windows-98-transparent.png', tests: ['art'], expect: ['boot screens: the Christmas card'] },
	{ name: 'windows hat: the wallpaper of Windows Me has no hat at Christmas', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'windows-me-remastered-xmas-1920x1080.png', replace: 'windows-me-remastered-1920x1080.png', tests: ['art'], expect: ['wallpapers: the Christmas ones'] },
	{ name: 'windows hat: the Start button flag has no hat at Christmas', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'windows-9x/start-xmas.png', replace: 'windows-9x/start.png', all: true, tests: ['art'], expect: ['Start button: the Christmas logo'] },
	{ name: 'windows hat: the wallpaper of Windows 3.1 is shown at the size of the card, so the flag shrinks', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'background-size: 60.8% 75.35%, auto;', replace: 'background-size: 40% 40%, auto;', tests: ['art'], expect: ['SVG twins with the hat'] },
	{ name: 'windows hat: the twin of a logo is shown in the box of the plain logo in the About dialog, so the logo shrinks', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'width: calc(var(--x-k) * var(--x-tw));', replace: 'width: var(--logo-w);', tests: ['about.ui'], expect: ['as big as the plain ones'] },
	{ name: 'windows hat: the main part of the 3.1 and 9x About dialog clips the hat over the logo', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'margin-top: -14px;\n\tpadding-top: 14px;', replace: '', tests: ['about.ui'], expect: ['as big as the plain ones'] },
	{ name: 'windows hat: the About dialog asks for the plain Windows logo at Christmas', file: 'assets/js/about.js', find: "(xmas && XMAS_ART.indexOf(key) !== -1 ? '-xmas' : '')", replace: "''", tests: ['about'], expect: ['at Christmas (the class emuos-xmas-logo)'] },

	{ name: 'windows hat: the Christmas logo of the EmuOS 3.1 wallpaper is shown at the size of the plain picture, so the gear is smaller', file: 'assets/styles/css/themes/seasonal/xmas/logo.css', find: 'background-size: auto 42.6%, auto;', replace: 'background-size: auto 40%, auto;', tests: ['art.test'], expect: ['gear as big and in the same place'] },
	{ name: 'windows hat: the boot card of Windows 3.1 with the hat is shown smaller than the plain card', file: 'index.html', find: 'background-size: auto 105.67%;', replace: 'background-size: auto 98.6%;', tests: ['art'], expect: ['boot card of Windows 3.1 with the hat'] },
	{ name: 'windows hat: the boot card of Windows 3.1 with the hat is centred, so the hat is cut off at the top of the screen', file: 'index.html', find: 'background-position: center top;', replace: 'background-position: center;', tests: ['art'], expect: ['boot card of Windows 3.1 with the hat'] },
	// the art of the boot screens, the theme chooser and the Windows Me wallpaper follows the mode (art.test.mjs runs the page script; art.ui.test.mjs asks the style sheets)
	{ name: 'art: the page script never sees the mode', file: 'index.html', find: "return !(stored !== null && typeof stored === 'object' && stored.lookandfeel === false);", replace: 'return false;', tests: ['art'], expect: ['boot class: the mode is on by default'] },
	{ name: 'art: an empty stored value turns the mode off', file: 'index.html', find: "return !(stored !== null && typeof stored === 'object' && stored.lookandfeel === false);", replace: "return !(stored !== null && typeof stored === 'object' && !stored.lookandfeel);", tests: ['art'], expect: ['boot class: only a stored false'] },
	{ name: 'art: the Windows Me wallpaper never turns Windows', file: 'assets/styles/css/themes/windows-me/desktop.css', find: '.theme-windows-me.lookandfeel-on .emuos-desktop {', replace: '.theme-windows-me.lookandfeel-off .emuos-desktop {', tests: ['art.ui'], expect: ['wallpaper: EmuOS'] },
	{ name: 'art: changing the mode leaves the class as it was', file: 'assets/js/emuos.js', find: "var self = this;\n\n\t\tself._syncLookAndFeelClass();", replace: 'var self = this;', tests: ['art.ui'], expect: ['wallpaper: EmuOS'] },
	{ name: 'art: the 98 boot screen keeps the EmuOS background in Windows mode', file: 'index.html', find: '.emuos.boot.theme-windows-98.lookandfeel-on .emuos-boot {', replace: '.emuos.boot.theme-windows-98.lookandfeel-off .emuos-boot {', tests: ['art.ui'], expect: ['boot screens: the overlay'] },
	{ name: 'art: the 95 boot screen has the Windows overlay without the mode', file: 'index.html', find: 'background-image: url(assets/images/themes/boot/emuos-95/emuos-95-transparent.png);', replace: 'background-image: url(assets/images/themes/boot/windows-95/windows-95-transparent.png);', tests: ['art.ui'], expect: ['boot screens: the overlay'] },
	{ name: 'art: the default theme is Windows 98', file: 'index.html', find: "var defaultTheme = 'windows-me';", replace: "var defaultTheme = 'windows-98';", tests: ['art'], expect: ['default theme: a visitor with no saved theme'] },
	{ name: 'art: an empty saved theme counts as a theme', file: 'index.html', find: "typeof stored.theme === 'string' && stored.theme !== '' ? stored.theme : null", replace: "typeof stored.theme === 'string' ? stored.theme : null", tests: ['art'], expect: ['default theme: a visitor with no saved theme'] },
	{ name: 'art: the default theme is not saved', file: 'index.html', find: 'global.$sys.setTheme(defaultTheme);', replace: 'boot(defaultTheme, true);', tests: ['art'], expect: ['default theme: it is saved like a choice'] },
	{ name: 'art: a refused sound stops the first start', file: 'index.html', find: 'played.catch(function() {});', replace: 'played.then(function() {});', tests: ['art'], expect: ['default theme: it is the first start'] },
	{ name: 'art: the 95 Start button keeps the EmuOS logo in Windows mode', file: 'assets/styles/css/themes/windows-95/taskbar.css', find: '.theme-windows-95.lookandfeel-on .emuos-taskbar', replace: '.theme-windows-95.lookandfeel-off .emuos-taskbar', tests: ['art.ui'], expect: ['Start button'] },
	{ name: 'art: the 3.1 Start button has the Windows flag without the mode', file: 'assets/styles/css/themes/windows-3/taskbar.css', find: 'icons/emuos/start.png', replace: 'icons/windows-9x/start.png', tests: ['art.ui'], expect: ['Start button'] },
	{ name: 'art: the 98 Start menu says EmuOS 95', file: 'assets/styles/css/themes/basic/start-menu.css', find: '--start-menu-banner: url(../../../../images/themes/emuos/start-98.png);', replace: '--start-menu-banner: url(../../../../images/themes/emuos/start-95.png);', tests: ['art.ui'], expect: ['Start menu banner'] },
	{ name: 'art: the Me Start menu keeps its EmuOS banner in Windows mode', file: 'assets/styles/css/themes/basic/start-menu.css', find: '.theme-windows-me.lookandfeel-on [data-menu-type=start].emuos-start-menu {', replace: '.theme-windows-me.lookandfeel-off [data-menu-type=start].emuos-start-menu {', tests: ['art.ui'], expect: ['Start menu banner'] },
	{ name: 'art: the 3.1 wallpaper keeps the EmuOS logo in Windows mode', file: 'assets/styles/css/themes/windows-3/desktop.css', find: '.theme-windows-3.lookandfeel-on .emuos-desktop {', replace: '.theme-windows-3.lookandfeel-off .emuos-desktop {', tests: ['art.ui'], expect: ['Windows 3.1 wallpaper'] },
	{ name: 'art: the 3.1 boot keeps the EmuOS card in Windows mode', file: 'index.html', find: '.emuos.boot.theme-windows-3.lookandfeel-on .emuos-boot {', replace: '.emuos.boot.theme-windows-3.lookandfeel-off .emuos-boot {', tests: ['art.ui'], expect: ['boot screens: Windows 3.1 has an EmuOS card'] },
	{ name: 'art: the first start says Starting Windows', file: 'index.html', find: "'Starting ' + (lookAndFeelOn() ? 'Windows' : 'EmuOS') + '...", replace: "'Starting Windows...", tests: ['art'], expect: ['POST screen'] },
	{ name: 'start menu: the update item is always Windows Update', file: 'assets/js/emuos.js', find: "return this._getLookAndFeelSettings().enabled === true ? 'Windows Update' : 'EmuOS Update';", replace: "return 'Windows Update';", tests: ['startmenu.ui'], expect: ['the first item is Windows Update'] },
	{ name: 'start menu: the update item keeps its name when the mode changes', file: 'assets/js/emuos.js', find: ".first().find('.emuos-start-menu-item-text').first().html(self._formatStartMenuLabel(self._startMenuUpdateName(), 'U'));", replace: '.first();', tests: ['startmenu.ui'], expect: ['the first item is Windows Update'] },
	{ name: 'start menu: the mnemonic of EmuOS Update is the u of EmuOS', file: 'assets/js/emuos.js', find: "if (at === 0 || name.charAt(at - 1) === ' ') {", replace: 'if (false) {', tests: ['startmenu.ui'], expect: ['the first item is Windows Update'] },
	{ name: 'art: the 98 wallpaper keeps the EmuOS art in Windows mode', file: 'assets/styles/css/themes/windows-98/desktop.css', find: '.theme-windows-98.lookandfeel-on .emuos-desktop {', replace: '.theme-windows-98.lookandfeel-off .emuos-desktop {', tests: ['art.ui'], expect: ['wallpaper: Windows 98 has the EmuOS wallpaper'] },
	{ name: 'art: the 98 wallpaper is the Windows one without the mode', file: 'assets/styles/css/themes/windows-98/desktop.css', find: 'wallpapers/windows-98/emuos-98-remastered-1920x1080.png', replace: 'wallpapers/windows-98/windows-98-remastered-1920x1080.png', tests: ['art.ui'], expect: ['wallpaper: Windows 98 has the EmuOS wallpaper'] },
	{ name: 'art: the 95 Start menu says Windows98 in Windows mode', file: 'assets/styles/css/themes/basic/start-menu.css', find: 'images/themes/windows-95/win95start.png', replace: 'images/themes/windows-98/win98start.png', tests: ['art.ui'], expect: ['Start menu banner'] },
	{ name: 'art: the Me Start menu says Windows98 in Windows mode', file: 'assets/styles/css/themes/basic/start-menu.css', find: 'images/themes/windows-me/winmestart.png', replace: 'images/themes/windows-98/win98start.png', tests: ['art.ui'], expect: ['Start menu banner'] },

	// where the marks and icons sit against the letters (menu.ui.test.mjs measures pixels, on one page that is put under each theme in turn)
	{ name: 'centring: the check mark and the dot sit two pixels high', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: 'mask-position: center -1px;', replace: 'mask-position: center -3px;', all: true, tests: ['menus'], expect: ['windows-95', 'windows-me'] },
	{ name: 'centring: the icons are not lifted', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: '\ttop: -2px;\n\tbottom: 2px;', replace: '\ttop: 0;\n\tbottom: 0;', tests: ['menus'], expect: ['basic', 'windows-95', 'windows-me'] },

	// the seasonal rules (seasons.js, seasons.test.mjs) and what the page shows (seasonal.ui.test.mjs)
	{ name: 'seasons: Halloween starts a day late', file: 'assets/js/seasons.js', find: 'month === 10 && day >= 29', replace: 'month === 10 && day >= 30', tests: ['seasons'], expect: ['Halloween'] },
	{ name: 'seasons: Valentine\'s Day on the 15th', file: 'assets/js/seasons.js', find: 'month === 2 && day === 14', replace: 'month === 2 && day === 15', tests: ['seasons'], expect: ['Valentine'] },
	{ name: 'seasons: the countdown of Christmas runs a day too long', file: 'assets/js/seasons.js', find: 'day >= 23 && day <= 25', replace: 'day >= 23 && day <= 26', tests: ['seasons'], expect: ['snows all December'] },
	{ name: 'seasons: the page does not ask the calendar rules', file: 'assets/js/emuos.js', find: 'return Seasons.effects(this._getSeasonSetting(), this._seasonToday());', replace: 'return Seasons.effects(undefined, null);', tests: ['seasonal.ui'], expect: ['Automatic shows what the calendar says', 'a saved season', 'choosing a season'] },

	// what the suites show under each theme (catalog.test.mjs works it out from the catalog, real.ui.test.mjs checks that the page shows it)
	{ name: 'suites: Word 95 is called something else', file: 'assets/data/desktop.json', find: '"Microsoft Word 95"', replace: '"Microsoft Word 96"', all: true, tests: ['catalog', 'real'], expect: ['Office suite shows the products of the era', 'the Office suite shows the 1995', 'Look and feel mode on under Windows 95'] },
	{ name: 'marks: boxes of submenu items are hidden (descendant selector)', file: 'assets/styles/css/themes/windows-3/menu.css', find: '.emuos-folder-menu-radio) > .ui-menu-item-wrapper > .emuos-folder-menu-checkbox-area,', replace: '.emuos-folder-menu-radio) .emuos-folder-menu-checkbox-area,', tests: ['menus'], expect: ['selected options of the Themes list', 'the View menu'] },

	// the Up, Back and Forward buttons of a folder window (foldernav.ui.test.mjs)
	{ name: 'folder buttons: Up is taken for a button that is not done yet and says so', file: 'assets/js/emuos.js', find: ':not(.emuos-folder-btn-forward):not(.emuos-folder-btn-up):not(.is-disabled)', replace: ':not(.emuos-folder-btn-forward):not(.is-disabled)', tests: ['foldernav'], expect: ['Up goes to Console Games', 'a window that has not been anywhere'] },
	{ name: 'folder buttons: the list of Forward is turned round like the one of Back', file: 'assets/js/emuos.js', find: "if (direction === 'back') {\n\t\t\t\tstack.reverse();", replace: "if (direction) {\n\t\t\t\tstack.reverse();", tests: ['foldernav'], expect: ['Forward then lists the places after it', 'Back lists the earlier places'] },

	// the About dialog of a game (gameabout.ui.test.mjs), the isolation of the page (isolation.ui.test.mjs) and the effects (effects.ui.test.mjs)
	{ name: 'game about: the second tab has another name', file: 'assets/js/emuos.js', find: "tab('General information', true) + tab('Legal disclaimer', false)", replace: "tab('General information', true) + tab('Legal notice', false)", tests: ['gameabout'], expect: ['the About dialog of a game has two tabs'] },
	{ name: 'isolation: the worker leaves out the opener policy', file: '../../coi-sw.js', find: "headers.set('Cross-Origin-Opener-Policy', 'same-origin');", replace: '', tests: ['isolation.ui'], expect: ['a plain visit: the worker takes over'] },
	{ name: 'effects: the shader of an effect does not compile', file: 'assets/js/emushell/effect-shaders.js', find: 'EFFECTS.neon = `${G_HELP}\nvec4 effect(vec2 position) {\n  vec2 d = vec2(0.5) / uLogical;', replace: 'EFFECTS.neon = `${G_HELP}\nvec4 effect(vec2 position) {\n  vec2 d = vec2(0.5) / uLogicalX;', tests: ['effects.ui'], expect: ['every effect of the list draws', 'another effect is a switch of the shader'] },

	// the focus of the frame of a game (windowfocus.ui.test.mjs)
	{ name: 'window focus: closing the About dialog leaves the focus on its button', file: 'assets/js/window.js', find: "if (this.$elem.hasClass(this.classes.windowTop)) {\n\t\t\t\tthis._focusEmbeddedContent();\n\t\t\t}", replace: '', tests: ['windowfocus'], expect: ['closing the About dialog gives the focus back to the game'] },
	{ name: 'window focus: an activated window does not give its frame the focus after the press', file: 'assets/js/window.js', find: "if (this.options.embeddedContent) {\n\t\t\t\tsetTimeout(function() {", replace: "if (false) {\n\t\t\t\tsetTimeout(function() {", tests: ['windowfocus'], expect: ['a window that was behind another one is given the focus'] },
	{ name: 'window focus: a click on the game is left to the browser', file: 'assets/js/window.js', find: 'contentWindow.addEventListener(type, give, {capture: true, passive: true});', replace: 'void 0;', tests: ['windowfocus'], expect: ['a click on the game gives it the focus', 'and so it does in the next document'] }
];

const only = process.argv.slice(2);
const chosen = mutations.filter((mutation) => !only.length || only.some((word) => mutation.name.includes(word)));
let failures = 0;

for (const mutation of chosen) {
	const file = path.join(emuos, mutation.file);
	const original = fs.readFileSync(file);
	const text = original.toString('utf8');
	const began = Date.now();
	const restore = () => fs.writeFileSync(file, original);

	process.once('SIGINT', () => { restore(); process.exit(130); });

	if (mutation.all ? text.split(mutation.find).length < 2 : text.split(mutation.find).length !== 2) {
		console.log(`${clock()}  ?  ${mutation.name}: the text to change occurs ${text.split(mutation.find).length - 1} times in ${mutation.file}, it has to occur once`);
		failures++;
		continue;
	}

	let out = '';

	try {
		fs.writeFileSync(file, mutation.all ? text.split(mutation.find).join(mutation.replace) : text.replace(mutation.find, () => mutation.replace));
		// --no-learn: the tests run against the broken code, and what they use there is not what the map of run.mjs should keep
		out = spawnSync(process.execPath, [path.join(here, 'run.mjs'), ...mutation.tests, '--no-learn'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout;
	} finally {
		restore();
	}

	const failed = out.split('\n').filter((line) => line.includes('✖')).map((line) => line.replace(/^.*?s {2}/, '').trim());
	const caught = failed.some((line) => mutation.expect.some((part) => line.includes(part)));

	if (caught) {
		console.log(`${clock()}  caught  ${mutation.name} (${duration(Date.now() - began)}): ${failed.filter((line) => mutation.expect.some((part) => line.includes(part))).slice(0, 2).join(' / ').slice(0, 150)}`);
	} else {
		failures++;
		console.log(`${clock()}  NOT CAUGHT  ${mutation.name} (${duration(Date.now() - began)}): ${failed.length ? 'failed, but not in ' + mutation.expect.join(' / ') + ': ' + failed.slice(0, 3).join(' / ') : 'every test passed'}`);
	}
}

console.log(`${clock()}  ${chosen.length - failures} of ${chosen.length} mutations caught`);
process.exit(failures ? 1 : 0);
