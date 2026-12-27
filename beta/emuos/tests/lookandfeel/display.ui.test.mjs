import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

const on95 = { theme: 'windows-95', lookandfeel: true };
const byName = (icons, name) => icons.find((icon) => icon.name === name);
const openFixtureFolder = async (page) => {
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};

test('Look and feel display', async (t) => {
	const page = await startPage({ storage: on95 });

	t.after(() => page.close());

	await t.test('desktop shows the 1995 look with the real name as data', async () => {
		const icons = await page.desktopIcons();

		assert.equal(byName(icons, 'WordCraft').label, 'Microsoft Word 95');
		assert.ok(byName(icons, 'WordCraft').iconUrl.endsWith('icons/desktop/folder.ico'));
		assert.equal(byName(icons, 'Plain App').label, 'Plain App');
		assert.ok(byName(icons, 'Plain App').iconUrl.endsWith('icons/desktop/joystick.ico'));
		// AniCraft starts in 1997: the year 1995 is before it, and it shows its first look instead of the real name
		assert.equal(byName(icons, 'AniCraft').label, 'Macromedia Flash');
		assert.ok(byName(icons, 'AniCraft').iconUrl.endsWith('icons/desktop/folder.ico'));
	});

	await t.test('folder rows show the disguise and the sidebar keeps the real name', async () => {
		await openFixtureFolder(page);

		assert.deepEqual(await page.eval("$('.emuos-folder-window .emuos-folder-item span').map(function () { return $(this).text(); }).get()"), ['Microsoft Word 95']);

		await page.run("$('.emuos-folder-window .emuos-folder-item').first().trigger('click')");
		assert.equal(await page.eval("$('.emuos-folder-window .emuos-folder-sidebar-info strong').first().text()"), 'WordCraft');

		const saved = { ...on95, 'emuos.folders.opened': [{ path: 'Fixture Folder', left: 120, top: 80, width: 788, height: 587, viewMode: 'details', webView: true }] };

		await page.reload(saved);
		await page.waitFor("$('.emuos-folder-details-row .label').length > 0");
		assert.deepEqual(await page.eval("$('.emuos-folder-details-row .label').map(function () { return $(this).text(); }).get()"), ['Microsoft Word 95']);
	});

	await t.test('launching titles the window with the disguise, keeps the real name as id, and leaves the About text alone', async () => {
		await page.reload(on95);
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().trigger('dblclick')");
		await page.waitFor("$('iframe#WordCraft').length === 1");

		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');
		assert.ok((await page.taskbarButtons()).includes('Microsoft Word 95'));
		assert.match(await page.eval("$('.iframe[data-lookandfeel-key=\"WordCraft\"]').window('option', 'help')"), /Real credits for WordCraft/);
	});

	await t.test('the About box keeps the real name, also after the window was retitled', async () => {
		const openAbout = async () => {
			await page.run("$('.iframe[data-lookandfeel-key=\"WordCraft\"]').closest('.emuos-window').find('.emuos-window-button-help').first().trigger('click')");
			await page.waitFor("$('.emuos-window-type-help').length > 0");

			const title = await page.eval("$('.emuos-window-type-help').closest('.emuos-window').find('.ui-dialog-title').first().text()");

			await page.run("$('.emuos-window-type-help').closest('.emuos-window').find('.ui-dialog-titlebar-close').first().trigger('click')");
			await page.waitFor("$('.emuos-window-type-help').length === 0");

			return title;
		};

		// the window of the test before is still open, under the disguise
		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');
		assert.equal(await openAbout(), 'About WordCraft');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');
		assert.equal(await openAbout(), 'About WordCraft');
	});

	await t.test('a single-instance app is found by its real name', async () => {
		await page.reload(on95);
		await openFixtureFolder(page);
		await page.run("$('.emuos-folder-window .emuos-folder-item').first().trigger('dblclick')");
		await page.waitFor("$('iframe#WordCraft').length === 1");
		await page.run("$('.emuos-folder-window .emuos-folder-item').first().trigger('dblclick')");
		await page.settle();

		assert.equal(await page.eval("$('iframe#WordCraft').length"), 1);
	});

	await t.test('a share link still opens the app while Look and feel is on', async () => {
		await page.reload(on95);
		await page.run("location.hash = '#/beta/emuos/tests/lookandfeel/fixture-app'");
		await page.waitFor("$('iframe#WordCraft').length === 1");
	});

	await t.test('malformed stored values are ignored', async () => {
		const before = page.errors.length;

		await page.reload({ ...on95, lookandfeelYear: 'abc', lookandfeelLooks: 'x' });
		assert.equal(byName(await page.desktopIcons(), 'WordCraft').label, 'Microsoft Word 95');

		// the mode is on by default: only a stored false turns it off, a stored value that is not a boolean is the default (a string that is true as a condition, and the two
		// values that are false as a condition and are not false: the other junk is the same case as these, and the page script that sets the class at start is run on ten values in art.test.mjs)
		for (const junk of ['yes', 0, null]) {
			await page.reload({ theme: 'windows-95', lookandfeel: junk });
			assert.equal(byName(await page.desktopIcons(), 'WordCraft').label, 'Microsoft Word 95', JSON.stringify(junk));
		}

		await page.reload({ theme: 'windows-95', lookandfeel: false });
		assert.equal(byName(await page.desktopIcons(), 'WordCraft').label, 'WordCraft');
		assert.deepEqual(page.errors.slice(before), []);
	});

	await t.test('an era gap shows the real name', async () => {
		await page.reload({ ...on95, lookandfeelYear: 2010 });

		const icons = await page.desktopIcons();

		assert.equal(byName(icons, 'AniCraft').label, 'AniCraft');
		assert.equal(byName(icons, 'WordCraft').label, 'Microsoft Office Word 2007');
	});
});
