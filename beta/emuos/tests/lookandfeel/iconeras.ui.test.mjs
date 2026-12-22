import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// iconEras (iconeras.test.mjs): with Look and feel mode on, the folders look like the Windows 95 folders under the Windows 95 theme (and in the 1995 and 1996 eras), everywhere they are drawn:
// the desktop, and the icon in the title bar, the address bar and the side panel of a folder window. A theme switch redraws them. The real catalog is used: its iconEras is what is tested.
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

test('the desktop shows the Windows 95 folders under the Windows 95 theme, and the plain ones under the others, with the mode off, and in the era that was chosen', async (t) => {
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

		await page.reload({ theme: 'windows-3', lookandfeel: false });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico', 'with the mode off: the plain one');
	});

	await t.test('Windows 98 and Windows ME: the plain ones', async () => {
		for (const theme of ['windows-98', 'windows-me']) {
			await page.reload({ theme, lookandfeel: true });
			assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico', theme);
			assert.equal(await desktopIcon(page, RECENT), ICONS + 'desktop/recent-updates.ico', theme);
			assert.equal(await desktopIcon(page, 'Incomplete Games'), ICONS + 'desktop/folder-gray.ico', theme);
			assert.equal(await desktopIcon(page, 'Emupedia TV'), ICONS + 'desktop/emupedia-tv.ico', theme);
		}
	});

	await t.test('Windows 95 with the mode off: the plain ones', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: false });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico');
	});

	await t.test('a 1995 era chosen under Windows 98 gives the 1995 folders, Default under Windows 95 the plain ones', async () => {
		await page.reload({ theme: 'windows-98', lookandfeel: true, lookandfeelYear: 1995 });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico');

		await page.reload({ theme: 'windows-95', lookandfeel: true, lookandfeelYear: 'default' });
		assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico');
	});
});

test('a folder window under Windows 95: the title bar, the address bar and the side panel', async (t) => {
	const page = await startPage({ catalog: 'real', storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('Similar OS (a plain folder) has the open Windows 95 folder in its header, and Recent Updates its own icon', async () => {
		await open(page, SIMILAR);
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/folder-open/1995.ico', address: ICONS + 'lookandfeel/folder-open/1995.ico', panel: ICONS + 'lookandfeel/folder-open/1995.ico' });

		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await open(page, RECENT);
		assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/recent-updates/1995.ico', address: ICONS + 'lookandfeel/recent-updates/1995.ico', panel: ICONS + 'lookandfeel/recent-updates/1995.ico' });
	});
});

test('switching the theme redraws the folders: the desktop, and the header of a window that stays open', async (t) => {
	const page = await startPage({ catalog: 'real', storage: { theme: 'windows-98', lookandfeel: true } });

	t.after(() => page.close());
	await open(page, SIMILAR);

	assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico');
	assert.deepEqual(await windowIcons(page), { title: ICONS + 'desktop/folder-open.ico', address: ICONS + 'desktop/folder-open.ico', panel: ICONS + 'desktop/folder-open.ico' });

	await choose(page, 'Themes', 'Windows 95');
	assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'lookandfeel/folder/1995.ico', 'the desktop');
	assert.deepEqual(await windowIcons(page), { title: ICONS + 'lookandfeel/folder-open/1995.ico', address: ICONS + 'lookandfeel/folder-open/1995.ico', panel: ICONS + 'lookandfeel/folder-open/1995.ico' }, 'the open window');

	await choose(page, 'Themes', 'Windows 98');
	assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico', 'back: the desktop');
	assert.deepEqual(await windowIcons(page), { title: ICONS + 'desktop/folder-open.ico', address: ICONS + 'desktop/folder-open.ico', panel: ICONS + 'desktop/folder-open.ico' }, 'back: the open window');

	await choose(page, 'Themes', 'Windows 95');
	await choose(page, 'Themes', 'Look and feel mode');
	assert.equal(await desktopIcon(page, SIMILAR), ICONS + 'desktop/folder.ico', 'the mode switched off under Windows 95: the plain folder');
	assert.deepEqual(await windowIcons(page), { title: ICONS + 'desktop/folder-open.ico', address: ICONS + 'desktop/folder-open.ico', panel: ICONS + 'desktop/folder-open.ico' }, 'and the open window');
});
