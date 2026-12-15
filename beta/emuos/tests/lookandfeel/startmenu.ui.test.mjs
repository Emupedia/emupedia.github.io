import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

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

test('the Start menu lists the catalog folders that ask for it, with their programs', async (t) => {
	const page = await startPage({ catalog: 'start', storage: on95 });

	t.after(() => page.close());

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
		assert.ok(list.find((entry) => entry.label === 'Gamma Programs').apps[0].icon.endsWith('assets/images/icons/desktop/folder.ico")'));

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

		await page.reload(on95);

		let item = await first();

		assert.equal(item.text, 'Windows Update', 'on at start');
		assert.ok(item.html.includes(underlined), item.html);

		await page.reload(off95);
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
