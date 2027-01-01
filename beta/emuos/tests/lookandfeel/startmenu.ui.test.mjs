import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// One page for the Start menu tests: the page is loaded again with the state each part starts from. Each part keeps its own helpers and comments below.

const on95 = { theme: 'windows-95', lookandfeel: true };
const off95 = { theme: 'windows-95' };

// Programs submenu of the Start menu as the page holds it: folders with their programs, in the order shown. Read from the page, so the menu
// does not have to be opened.
const programs = (page) => page.eval(`(function () {
	var label = function ($li) {
		var text = $li.children('.ui-menu-item-wrapper').find('.emuos-start-menu-label').first().text() || $li.children('.emuos-start-menu-item-text').first().text();
		return text.replace(/\\s+/g, ' ').trim();
	};
	var $programs = $('ul[data-menu-type=start]').children('li').filter(function () { return $(this).attr('data-start-icon') === 'programs'; }).first();

	return $programs.children('ul').children('li').map(function () {
		var $folder = $(this);

		return {
			label: label($folder),
			icon: $folder.attr('data-start-icon') || '',
			apps: $folder.children('ul').children('li').map(function () {
				var $app = $(this);

				return { label: label($app), app: $app.attr('data-start-app') || '', icon: $app.find('.emuos-start-menu-icon').first().css('background-image') || '' };
			}).get()
		};
	}).get();
}())`);
const labels = (list) => list.map((entry) => entry.label);
const appLabels = (list, folder) => list.find((entry) => entry.label === folder).apps.map((app) => app.label);

// what Enter does on a program of the open menu, or a click on it
const pick = (page, how, appName) => page.run(`(function () {
	var $menu = $('ul[data-menu-type=start]').first();
	var $li = $menu.find('li[data-start-app]').filter(function () { return $(this).attr('data-start-app') === ${JSON.stringify(appName)}; }).first();

	if (${JSON.stringify(how)} === 'click') {
		$li.children('.ui-menu-item-wrapper').trigger('click');
	} else {
		$menu.menu('focus', null, $li).menu('select');
	}
}())`);

// Clicking a menu item that has a submenu shows the submenu at once, without waiting for the pause that hovering waits. The click is handled by script,
// the theme only decides what is visible and where, so one page serves the three themes in turn (page.useTheme) instead of a page for each.
const text = "var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };";
const row = (page, label) => page.eval(`(function () { ${text} var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first(); var w = li.children('.ui-menu-item-wrapper')[0]; if (!w) { return { error: 'no row for ' + ${JSON.stringify(label)} + '; open menus: ' + $('ul.ui-menu:visible').map(function () { return $(this).children('li').map(function () { return text(this) || '-'; }).get().join('|'); }).get().join(' // ') }; } var r = w.getBoundingClientRect(); return { x: Math.round(r.left + 24), y: Math.round(r.top + r.height / 2) }; }())`).then((at) => { if (at.error) { throw new Error(at.error); } return at; });
// is the submenu of the item with this label open
const isOpen = (page, label) => page.eval(`(function () { ${text} return $('ul.ui-menu li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first().children('ul').is(':visible'); }())`);

// clicks the item and looks after a moment that is far shorter than the pause of hovering (300 ms)
const clickAndLook = async (page, label) => {
	const at = await row(page, label);

	await page.clickPointer(at.x, at.y);
	await page.sleep(60);

	return isOpen(page, label);
};

const openStartMenu = async (page) => {
	await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
	await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
	await page.settle();
};

test('the Start menu: what it lists, and a click on an item with a submenu opens it at once', async (t) => {
	const page = await startPage({ catalog: 'start', storage: on95 });

	t.after(() => page.close());

	await t.test('the Start menu lists the catalog folders that ask for it, with their programs', async (t) => {

		await t.test('folders come first in the order Windows sorts them, labelled as the catalog says, a plain folder is not listed', async () => {
			const list = await programs(page);

			assert.deepEqual(labels(list), ['Gamma Programs', 'StartUp', 'Zeta & <b>Programs</b>']);
			assert.deepEqual(await page.eval("$('ul[data-menu-type=start] b').length"), 0, 'a label is text, not markup');
			assert.ok(list.filter((entry) => entry.label !== 'StartUp').every((entry) => entry.icon === 'programs-small'), 'folders have the small programs icon');
			assert.ok(!labels(list).includes('Plain Folder'));
		});

		await t.test('the programs of a folder show the name and the icon of the look, in alphabetical order', async () => {
			const list = await programs(page);
			const gamma = list.find((entry) => entry.label === 'Gamma Programs');

			assert.deepEqual(appLabels(list, 'Gamma Programs'), ['BetaTwo', 'Middle Three', 'Zulu One 95']);
			assert.deepEqual(gamma.apps.map((app) => app.app), ['BetaTwo', 'BetaThree', 'BetaOne'], 'the real name stays the key');
			assert.ok(gamma.apps[2].icon.endsWith('tests/lookandfeel/fixture-icons/vector.svg")'), gamma.apps[2].icon);
			assert.ok(gamma.apps[1].icon.endsWith('assets/images/icons/desktop/tyrian.ico")'), gamma.apps[1].icon);
			assert.ok(gamma.apps[0].icon.endsWith('assets/images/icons/desktop/joystick.ico")'), gamma.apps[0].icon);
		});

		await t.test('with Look and feel mode off the folders and the programs show the names of the catalog', async () => {
			await page.reload(off95);

			const list = await programs(page);

			assert.deepEqual(labels(list), ['Alpha Folder', 'Beta Folder', 'StartUp']);
			assert.deepEqual(appLabels(list, 'Beta Folder'), ['BetaOne', 'BetaThree', 'BetaTwo']);
			assert.ok(list[1].apps.every((app) => app.icon.endsWith('joystick.ico")')), list[1].apps.map((app) => app.icon).join(' | '));
		});

		await t.test('the menu follows Look and feel mode, the era and the theme while the page is open', async () => {
			await page.reload(off95);
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', 'Look and feel mode');

			let list = await programs(page);

			assert.deepEqual(labels(list), ['Gamma Programs', 'StartUp', 'Zeta & <b>Programs</b>'], 'switched on');
			assert.deepEqual(appLabels(list, 'Gamma Programs'), ['BetaTwo', 'Middle Three', 'Zulu One 95']);

			await page.openDesktopMenu();
			await page.chooseMenu('Themes', 'Windows ME');
			list = await programs(page);
			assert.deepEqual(appLabels(list, 'Gamma Programs'), ['Alpha One 2000', 'BetaTwo', 'Middle Three'], 'the 2000 look sorts first');
			assert.ok(list.find((entry) => entry.label === 'Gamma Programs').apps[0].icon.endsWith('assets/images/icons/classic/folder.svg")'), 'remastered under Windows ME');

			await page.openDesktopMenu();
			await page.chooseMenu('Themes', 'Look and feel mode');
			list = await programs(page);
			assert.deepEqual(labels(list), ['Alpha Folder', 'Beta Folder', 'StartUp'], 'switched off again');
			assert.deepEqual(appLabels(list, 'Beta Folder'), ['BetaOne', 'BetaThree', 'BetaTwo']);
		});

		await t.test('the first item is Windows Update with Look and feel mode on and EmuOS Update without it, the U of Update underlined, and it follows the mode', async () => {
			const first = () => page.eval(`(function () {
				var $label = $('ul[data-menu-type=start]').first().children('li[data-start-icon=update]').find('.emuos-start-menu-item-text').first();

				return { text: $label.text(), html: $label.html() };
			}())`);
			const underlined = '<span class="emuos-start-menu-mnemonic">U</span>pdate';

			await page.reload({ theme: 'windows-98', lookandfeel: true });

			let item = await first();

			assert.equal(item.text, 'Windows Update', 'on at start');
			assert.ok(item.html.includes(underlined), item.html);

			await page.reload({ theme: 'windows-98' });
			item = await first();
			assert.equal(item.text, 'EmuOS Update', 'off at start');
			assert.ok(item.html.includes(underlined), 'the U of Update, not the u of EmuOS: ' + item.html);

			// the Start menu has been opened once, which rebuilds the labels of its items; the name must still follow the mode
			await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
			await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
			item = await first();
			assert.equal(item.text, 'EmuOS Update', 'off, the menu open');
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', 'Look and feel mode');
			item = await first();
			assert.equal(item.text, 'Windows Update', 'switched on while the page is open');
			assert.ok(item.html.includes(underlined), item.html);

			await page.openDesktopMenu();
			await page.chooseMenu('Themes', 'Look and feel mode');
			item = await first();
			assert.equal(item.text, 'EmuOS Update', 'switched off again');
			assert.ok(item.html.includes(underlined), item.html);
		});

		await t.test('a program starts when it is chosen, by Enter or by a click, and the menu closes', async () => {
			for (const how of ['enter', 'click']) {
				await page.reload(on95);
				await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
				await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
				await pick(page, how, 'BetaOne');
				await page.waitFor("$('iframe#BetaOne').length === 1");
				assert.equal(await page.windowTitle('BetaOne'), 'Zulu One 95', how);
				assert.equal(await page.eval("$('ul[data-menu-type=start]').first().is(':visible')"), false, 'the menu closed after ' + how);
			}
		});

		await t.test('under the Windows 3.1 theme the page starts without an error and the menu shows the look of 1992', async () => {
			const before = page.errors.length;

			await page.reload({ theme: 'windows-3', lookandfeel: true });
			assert.deepEqual(appLabels(await programs(page), 'Gamma Programs'), ['BetaTwo', 'Middle Three', 'Zulu One 95'], 'before the first era an app shows its first look');
			assert.deepEqual(page.errors.slice(before), []);
		});
	});

	await t.test('a click on an item with a submenu opens it at once, under every theme', async (t) => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });

		for (const theme of ['windows-3', 'windows-95', 'windows-me']) {
			await t.test(theme, async (t) => {
				await page.useTheme(theme);

				await t.test('in the right-click menu, also one level further down', async () => {
					await page.openDesktopMenu();
					await page.settle();
					assert.equal(await isOpen(page, 'View'), false, 'closed to begin with');
					assert.equal(await clickAndLook(page, 'View'), true, 'View');

					await page.openDesktopMenu();
					await page.settle();
					assert.equal(await clickAndLook(page, 'Themes'), true, 'Themes');
					assert.equal(await clickAndLook(page, 'Seasonal Effects'), true, 'Seasonal Effects, inside Themes');
				});

				await t.test('in the Start menu, three levels down', async () => {
					await page.closeMenu();
					await openStartMenu(page);

					assert.equal(await clickAndLook(page, 'Programs'), true, 'Programs');
					assert.equal(await clickAndLook(page, 'Gamma Programs'), true, 'Gamma Programs, inside Programs');

					// the Start button closes the menu again
					await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
					await page.waitFor("!$('ul[data-menu-type=start]').first().is(':visible')");
				});

				await t.test('a click on an item that is already open leaves it open', async () => {
					await page.openDesktopMenu();
					await page.settle();
					await clickAndLook(page, 'View');
					assert.equal(await clickAndLook(page, 'View'), true, 'View, clicked twice');

					// the second click is on View, it must not choose the first item of its submenu (Huge icons)
					await page.closeMenu();
					await page.openDesktopMenu();
					await page.settle();
					assert.equal(await page.eval("$('li[data-command=\"view-huge-icons\"]').attr('aria-checked') + ' ' + $('li[data-command=\"view-large-icons\"]').attr('aria-checked')"), 'false true', 'the icon size did not change');
				});
			});
		}
	});
});
