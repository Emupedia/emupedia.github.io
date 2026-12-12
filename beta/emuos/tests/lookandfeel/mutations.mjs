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
	{ name: 'marks: the 3.1 tick is squeezed into its box', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-size: 16px 16px;\n\t-webkit-mask-size: 16px 16px;\n\tmask-position: -3px -2px;', replace: 'mask-size: 12px 12px;\n\t-webkit-mask-size: 12px 12px;\n\tmask-position: -3px -2px;', tests: ['menu31'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the 3.1 tick sits on half a pixel', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-position: -3px -2px;\n\t-webkit-mask-position: -3px -2px;', replace: 'mask-position: -3.5px -2px;\n\t-webkit-mask-position: -3.5px -2px;', tests: ['menu31'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the 3.1 tick is cut off by its box', file: 'assets/styles/css/themes/windows-3/menu.css', find: 'mask-position: -3px -2px;\n\t-webkit-mask-position: -3px -2px;', replace: 'mask-position: -9px -2px;\n\t-webkit-mask-position: -9px -2px;', tests: ['menu31'], expect: ['the tick is the drawing'] },
	{ name: 'marks: the dot draws nothing', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: "circle cx='8' cy='8' r='3'", replace: "circle cx='8' cy='8' r='0'", all: true, tests: ['menu31'], expect: ['selected options of the Themes list', 'the View menu'] },
	// the window menu, the taskbar icon and the click that opens a submenu (windowmenu, taskbaricon and menuclick tests, one page for all the themes)
	{ name: 'window menu: not decorated like the other menus', file: 'assets/js/emuos.js', find: '\t\t\tbeforeOpen: function(event, ui) {\n\t\t\t\tself._decorateFolderContextMenu(ui.menu);\n\t\t\t},', replace: '', tests: ['windowmenu'], expect: ['the window menu looks like', 'windows-'] },
	{ name: 'taskbar icon: the button ignores icons.taskbar', file: 'assets/js/taskbar.js', find: "$('#' + button).window('option', 'icons.taskbar') || ", replace: '', tests: ['taskbaricon'], expect: ['a window opened under Windows 3.1'] },
	{ name: 'taskbar icon: windows are never given one', file: 'assets/js/emuos.js', find: "taskbar: icon !== '' ? this._iconUrl(icon) : null", replace: 'taskbar: null', all: true, tests: ['taskbaricon'], expect: ['a window opened under Windows 3.1'] },
	{ name: 'click: a click does not open a submenu', file: 'assets/js/emuos.js', find: ".on('click.emuosMenuOpen', ", replace: ".on('clickx.emuosMenuOpen', ", tests: ['menuclick'], expect: ['in the right-click menu', 'in the Start menu'] },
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
	{ name: 'about: the logo of EmuOS is the old one', file: 'assets/styles/css/themes/basic/about.css', find: 'emupeda-2025-logo-v2-optimized.png)) center / contain no-repeat;', replace: 'emupedia-logo-256.png)) center / contain no-repeat;', all: true, tests: ['about.ui'], expect: ['mode off'] },

	// where the marks and icons sit against the letters (menu.ui.test.mjs measures pixels, on one page that is put under each theme in turn)
	{ name: 'centring: the check mark and the dot sit two pixels high', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: 'mask-position: center -1px;', replace: 'mask-position: center -3px;', all: true, tests: ['menu.ui'], expect: ['windows-95', 'windows-me'] },
	{ name: 'centring: the icons are not lifted', file: 'assets/styles/css/themes/basic/folder-explorer.css', find: '\ttop: -2px;\n\tbottom: 2px;', replace: '\ttop: 0;\n\tbottom: 0;', tests: ['menu.ui'], expect: ['basic', 'windows-95', 'windows-me'] },

	// the seasonal rules (seasons.js, seasons.test.mjs) and what the page shows (seasonal.ui.test.mjs)
	{ name: 'seasons: Halloween starts a day late', file: 'assets/js/seasons.js', find: 'month === 10 && day >= 29', replace: 'month === 10 && day >= 30', tests: ['seasons'], expect: ['Halloween'] },
	{ name: 'seasons: Valentine\'s Day on the 15th', file: 'assets/js/seasons.js', find: 'month === 2 && day === 14', replace: 'month === 2 && day === 15', tests: ['seasons'], expect: ['Valentine'] },
	{ name: 'seasons: the countdown of Christmas runs a day too long', file: 'assets/js/seasons.js', find: 'day >= 23 && day <= 25', replace: 'day >= 23 && day <= 26', tests: ['seasons'], expect: ['snows all December'] },
	{ name: 'seasons: the page does not ask the calendar rules', file: 'assets/js/emuos.js', find: 'return Seasons.effects(this._getSeasonSetting(), today);', replace: 'return Seasons.effects(undefined, null);', tests: ['seasonal.ui'], expect: ['Automatic shows what the calendar says', 'a saved season', 'choosing a season'] },

	// what the suites show under each theme (suites.test.mjs works it out from the catalog, real.ui.test.mjs checks that the page shows it)
	{ name: 'suites: Word 95 is called something else', file: 'assets/data/desktop.json', find: '"Microsoft Word 95"', replace: '"Microsoft Word 96"', all: true, tests: ['suites', 'real'], expect: ['Office suite shows the products of the era', 'the Office suite shows the 1995', 'Look and feel mode on under Windows 95'] },
	{ name: 'marks: boxes of submenu items are hidden (descendant selector)', file: 'assets/styles/css/themes/windows-3/menu.css', find: '.emuos-folder-menu-radio) > .ui-menu-item-wrapper > .emuos-folder-menu-checkbox-area,', replace: '.emuos-folder-menu-radio) .emuos-folder-menu-checkbox-area,', tests: ['menu31'], expect: ['selected options of the Themes list', 'the View menu'] }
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
		out = spawnSync(process.execPath, [path.join(here, 'run.mjs'), ...mutation.tests], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout;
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
