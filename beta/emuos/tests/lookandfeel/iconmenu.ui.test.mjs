import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// A right click on an icon of the desktop opens the menu of an entry in a folder window, not the menu of the desktop: a folder gets the items of a folder, any other icon those of a file (there is
// nothing to explore, to search in or to share). The entries of a folder window get the same two menus.
const storage = { theme: 'windows-98' };

const FILE_MENU = ['Open', '----', 'Scan for Viruses', 'Add to Zip', '----', 'Send To', '----', 'Cut', 'Copy', '----', 'Create Shortcut', 'Delete', 'Rename', '----', 'Properties'];
const FOLDER_MENU = ['Explore', 'Open', '----', 'Find...', 'Scan for Viruses', 'Add to Zip', '----', 'Sharing...', '----', 'Send To', '----', 'Cut', 'Copy', '----', 'Create Shortcut', 'Delete', 'Rename', '----', 'Properties'];

const bold = (page) => page.eval("$('ul.ui-contextmenu:visible li.emuos-folder-context-menu-default').text().trim()");
const selected = (page) => page.eval("$('a.emuos-desktop-icon.ui-selected').map(function () { return $(this).data('name'); }).get()");

test('the right-click menu of an icon on the desktop', async (t) => {
	const page = await startPage({ storage });

	t.after(() => page.close());

	await t.test('a plain icon: the menu of a file, Open in bold, the icon selected', async () => {
		await page.rightClickIcon('Plain App');

		assert.deepEqual(await page.menu(), FILE_MENU);
		assert.equal(await bold(page), 'Open');
		assert.deepEqual(await selected(page), ['Plain App']);
	});

	await t.test('a folder: the menu of a folder, and the selection moves to it', async () => {
		await page.rightClickIcon('Fixture Folder');

		assert.deepEqual(await page.menu(), FOLDER_MENU);
		assert.deepEqual(await selected(page), ['Fixture Folder']);
	});

	await t.test('the desktop itself keeps its menu, also after the menu of an icon', async () => {
		await page.rightClickIcon('Plain App');
		await page.openDesktopMenu();

		const labels = await page.menu();

		assert.ok(labels.includes('Themes') && !labels.includes('Properties'), labels.join(' | '));
	});

	await t.test('what is not done yet says so, as in a folder window', async () => {
		await page.rightClickIcon('Plain App');
		await page.chooseMenu('Properties');
		await page.waitFor("$('.emuos-message-box').length === 1");

		assert.equal(await page.eval("$('.emuos-message-box-text').text()"), 'Not supported.');
		await page.run("$('.emuos-message-box-ok').trigger('click')");
	});

	await t.test('Open starts the app', async () => {
		await page.rightClickIcon('Plain App');
		await page.chooseMenu('Open');
		await page.waitFor("$('iframe[id=\"Plain App\"]').length === 1");

		// the open window would cover the icons of the next tests
		await page.reload(storage);
	});

	for (const item of ['Open', 'Explore']) {
		await t.test(item + ' on a folder opens its window', async () => {
			await page.rightClickIcon('Fixture Folder');
			await page.chooseMenu(item);
			await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
			await page.reload(storage);
		});
	}

	await t.test('an entry in a folder window has the menu of a file too', async () => {
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
		await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
		await page.rightClickSelector('.emuos-folder-window .emuos-folder-item');

		assert.deepEqual(await page.menu(), FILE_MENU);
	});
});

test('Open on an icon that is a link to another tab follows the link, as a click on it does', async (t) => {
	const page = await startPage({ catalog: 'real', storage });

	t.after(() => page.close());
	await page.run("window.opened = []; window.open = function (url, target) { window.opened.push([url, target]); return null; };");
	await page.rightClickIcon('Emupedia on GitHub');

	// (a window of the real catalog opens by itself at the start)
	const windows = () => page.eval("$('.emuos-window').length");
	const before = await windows();

	await page.chooseMenu('Open');

	assert.deepEqual(await page.eval('window.opened'), [['https://github.com/Emupedia/emupedia.github.io/', '_blank']]);
	assert.equal(await windows(), before, 'no window of EmuOS for it');
});

// The right click lands on the picture of the icon or on its name, the parts an item is made of: Open is of the item, not of the part under the pointer (in a folder window Open did nothing)
const PARTS = { picture: 'i', name: 'span' };
const titles = (page) => page.eval("$('.emuos-folder-window').map(function () { return $(this).closest('.emuos-window').find('.ui-dialog-title').first().text(); }).get()");
const openFolderIcon = async (page, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};
const closeAll = async (page) => {
	await page.run("$('.emuos-window > .ui-dialog-content').each(function () { $(this).window('close'); })");
	await page.waitFor("$('.emuos-window:visible').length === 0");
};

test('Open in the menu works wherever on the item the right click was', async (t) => {
	const page = await startPage({ catalog: 'real', storage });

	t.after(() => page.close());

	for (const [part, selector] of Object.entries(PARTS)) {
		await t.test('a game in a folder window, on its ' + part, async () => {
			await closeAll(page);
			await openFolderIcon(page, 'Windows Games');
			await page.rightClickSelector('.emuos-folder-window .emuos-folder-item:contains("Minesweeper Classic") ' + selector);
			await page.chooseMenu('Open');
			await page.waitFor("$('iframe[id=\"Minesweeper Classic\"]').length === 1", 4000);
		});

		await t.test('a folder in a folder window, on its ' + part + ': Open goes into it, Explore opens it in another window', async () => {
			await closeAll(page);
			await openFolderIcon(page, 'Console Games');
			await page.rightClickSelector('.emuos-folder-window .emuos-folder-item:contains("Arcade") ' + selector);
			await page.chooseMenu('Open');
			await page.waitFor("$('.emuos-folder-window').closest('.emuos-window').find('.ui-dialog-title').first().text() === 'Arcade'", 4000);
			assert.deepEqual(await titles(page), ['Arcade']);

			await closeAll(page);
			await openFolderIcon(page, 'Console Games');
			await page.rightClickSelector('.emuos-folder-window .emuos-folder-item:contains("Arcade") ' + selector);
			await page.chooseMenu('Explore');
			await page.waitFor("$('.emuos-folder-window').length === 2", 4000);
			assert.deepEqual((await titles(page)).sort(), ['Arcade', 'Console Games']);
		});

		await t.test('an icon and a folder on the desktop, on the ' + part, async () => {
			await closeAll(page);
			await page.rightClickSelector('a.emuos-desktop-icon:contains("Winamp") ' + selector);
			await page.chooseMenu('Open');
			await page.waitFor("$('iframe[id=\"Winamp\"]').length === 1", 4000);

			await closeAll(page);
			await page.rightClickSelector('a.emuos-desktop-icon:contains("DOS Games") ' + selector);
			await page.chooseMenu('Open');
			await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0", 4000);
			assert.deepEqual(await titles(page), ['DOS Games']);
		});
	}
});
