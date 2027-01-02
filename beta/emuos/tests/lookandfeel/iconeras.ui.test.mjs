import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// iconEras (the iconeras part of catalog.test.mjs): with Look and feel mode on, the folders look like the Windows 95 folders under the Windows 95 theme (and in the 1995 and 1996 eras), everywhere they are drawn:
// the desktop, and the icon in the title bar, the address bar and the side panel of a folder window. A theme switch redraws them. The real catalog is used: its iconEras is what is tested.
// Where no era has a look of its own, Windows 95, 98 and ME draw the remastered folders (iconThemes, themes.ui.test.mjs).
const ICONS = 'assets/images/icons/';
const SIMILAR = 'Similar OS';
const RECENT = 'Recent Updates';

const file = (css) => (/(assets\/images\/icons\/[^")]+)/.exec(css || '') || [])[1] || null;
const desktopIcon = (page, name) => page.eval(`(function () {
	var $icon = $('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().find('i.icon').first();

	return $icon.length ? $icon.css('background-image') : null;
}())`).then(file);
// the icon of the window that is open: its title bar, its address bar and its side panel
const windowIcons = (page) => page.eval(`(function () {
	var $folder = $('.emuos-folder-window').first();
	var $window = $folder.closest('.emuos-window');

	return {
		title: $window.find('.emuos-window-icon').first().css('background-image'),
		address: $folder.find('.emuos-folder-address-icon').first().css('background-image'),
		panel: $folder.find('.emuos-folder-sidebar-head .icon').first().css('background-image')
	};
}())`).then((css) => ({ title: file(css.title), address: file(css.address), panel: file(css.panel) }));
const open = async (page, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};
const choose = async (page, ...menu) => {
	await page.openDesktopMenu();
	await page.chooseMenu(...menu);
};

// One page for all of it (the real catalog): each part loads it again with its own saved state. What an era is for each theme is told in the iconeras part of catalog.test.mjs without a page, so here the pages ask
// it for the cases that tell the code from the table: the theme that gets the nearest era (3.1), the plain ones, the mode off, and a chosen era.
test('the desktop and the windows show the Windows 95 folders under the Windows 95 theme and the plain ones under the others, with the mode off, and in the era that was chosen; a theme switch redraws them', async (t) => {
	const page = await startPage({ catalog: 'real', storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('Windows 95, mode on: the 1995 folder, the 1995 Recent Updates, and the 1995 gray folder and TV folder, all four', async () => {
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico');
		assert.equal(await desktopIcon(page, RECENT), ICONS + 'lookandfeel/recent-updates/1995.ico');
		assert.equal(await desktopIcon(page, 'Incomplete Games'), ICONS + 'lookandfeel/folder-gray/1995.ico');
		assert.equal(await desktopIcon(page, 'Emupedia TV'), ICONS + 'lookandfeel/emupedia-tv/1995.ico');
	});

	await t.test('Windows 3.1, mode on: the Windows 95 ones too, the nearest there are', async () => {
		await page.reload({ theme: 'windows-3', lookandfeel: true });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico');
		assert.equal(await desktopIcon(page, RECENT), ICONS + 'lookandfeel/recent-updates/1995.ico');
		assert.equal(await desktopIcon(page, 'Incomplete Games'), ICONS + 'lookandfeel/folder-gray/1995.ico');
		assert.equal(await desktopIcon(page, 'Emupedia TV'), ICONS + 'lookandfeel/emupedia-tv/1995.ico');
	});

	await t.test('Windows 98: the plain ones, remastered', async () => {
		await page.reload({ theme: 'windows-98', lookandfeel: true });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg');
		assert.equal(await desktopIcon(page, RECENT), ICONS + 'classic/recent-updates.svg');
		assert.equal(await desktopIcon(page, 'Incomplete Games'), ICONS + 'classic/folder-gray.svg');
		assert.equal(await desktopIcon(page, 'Emupedia TV'), ICONS + 'desktop/emupedia-tv.ico');
	});

	await t.test('Basic: flat folders of its own, all four, and the open one in the header of a window', async () => {
		await page.reload({ theme: 'basic', lookandfeel: true });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'flat/folder.svg');
		assert.equal(await desktopIcon(page, RECENT), ICONS + 'flat/recent-updates.svg');
		assert.equal(await desktopIcon(page, 'Incomplete Games'), ICONS + 'flat/folder-gray.svg');
		assert.equal(await desktopIcon(page, 'Emupedia TV'), ICONS + 'flat/emupedia-tv.svg');

		await open(page, SIMILAR);
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'flat/folder-open.svg', address: ICONS + 'flat/folder-open.svg', panel: ICONS + 'flat/folder-open.svg' });
	});

	await t.test('Windows 95 with the mode off: the plain ones', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: false });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg');
	});

	await t.test('a 1995 era chosen under Windows 98 gives the 1995 folders, Default under Windows 95 the plain ones', async () => {
		await page.reload({ theme: 'windows-98', lookandfeel: true, lookandfeelYear: 1995 });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico');

		await page.reload({ theme: 'windows-95', lookandfeel: true, lookandfeelYear: 'default' });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg');
	});

	await t.test('a folder window under Windows 95: Similar OS (a plain folder) has the open Windows 95 folder in its header, and Recent Updates its own icon', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await open(page, SIMILAR);
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/folder-open/1995.ico', address: ICONS + 'lookandfeel/folder-open/1995.ico', panel: ICONS + 'lookandfeel/folder-open/1995.ico' });

		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await open(page, RECENT);
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/recent-updates/1995.ico', address: ICONS + 'lookandfeel/recent-updates/1995.ico', panel: ICONS + 'lookandfeel/recent-updates/1995.ico' });
	});

	await t.test('switching the theme redraws the folders: the desktop, and the header of a window that stays open', async () => {
		await page.reload({ theme: 'windows-98', lookandfeel: true });
		await open(page, SIMILAR);

		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg');
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'classic/folder-open.svg', address: ICONS + 'classic/folder-open.svg', panel: ICONS + 'classic/folder-open.svg' });

		await choose(page, 'Themes', 'Windows 95');
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico', 'the desktop');
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/folder-open/1995.ico', address: ICONS + 'lookandfeel/folder-open/1995.ico', panel: ICONS + 'lookandfeel/folder-open/1995.ico' }, 'the open window');

		await choose(page, 'Themes', 'Windows 98');
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg', 'back: the desktop');
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'classic/folder-open.svg', address: ICONS + 'classic/folder-open.svg', panel: ICONS + 'classic/folder-open.svg' }, 'back: the open window');

		await choose(page, 'Themes', 'Windows 95');
		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'classic/folder.svg', 'the mode switched off under Windows 95: the plain folder');
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'classic/folder-open.svg', address: ICONS + 'classic/folder-open.svg', panel: ICONS + 'classic/folder-open.svg' }, 'and the open window');
	});
});
