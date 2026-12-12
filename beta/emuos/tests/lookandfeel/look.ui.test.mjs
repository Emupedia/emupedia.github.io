import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

const on95 = { theme: 'windows-95', lookandfeel: true };
const labelOf = async (page, name) => (await page.desktopIcons()).find((icon) => icon.name === name).label;
const selectedIcons = (page) => page.eval("$('a.emuos-desktop-icon.ui-selected').map(function () { return $(this).data('name'); }).get()");
const openFixtureFolder = async (page) => {
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};

test('Look and feel per-icon Look', async (t) => {
	const page = await startPage({ storage: on95 });

	t.after(() => page.close());

	await t.test('right-clicking a disguised icon selects it and offers Open, a separator and Look and feel', async () => {
		await page.rightClickIcon('WordCraft');

		assert.deepEqual(await page.menu(), ['Open', '----', 'Look and feel']);
		assert.deepEqual(await selectedIcons(page), ['WordCraft']);
		assert.deepEqual(await page.submenu('Look and feel'), ['Follow look and feel era', 'Microsoft Office Word 2007 (2007–present)', 'Microsoft Word 97 (1997–2006)', 'Microsoft Word 95 (1995–1996)']);
	});

	await t.test('right-clicking another disguised icon moves the selection', async () => {
		await page.rightClickIcon('AniCraft');

		assert.deepEqual(await page.menu(), ['Open', '----', 'Look and feel']);
		assert.deepEqual(await selectedIcons(page), ['AniCraft']);
	});

	await t.test('Open in the icon menu starts the app like a double click', async () => {
		await page.rightClickIcon('WordCraft');
		await page.chooseMenu('Open');
		await page.waitFor("$('iframe#WordCraft').length === 1");
		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');

		// the open window would cover icons the next tests right-click
		await page.reload(on95);
	});

	await t.test('a single-era app and a plain app have no Look and feel and keep the desktop menu', async () => {
		for (const name of ['SingleApp', 'Plain App']) {
			await page.rightClickIcon(name);

			const labels = await page.menu();

			assert.ok(!labels.includes('Look and feel'), name);
			assert.ok(labels.includes('Themes'), name + ': ' + labels.join(' | '));
		}
	});

	await t.test('picking a look overrides the era and survives a theme change', async () => {
		await page.rightClickIcon('WordCraft');
		await page.chooseMenu('Look and feel', 'Microsoft Word 97 (1997–2006)');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');
		assert.deepEqual((await page.storage()).lookandfeelLooks, { WordCraft: 1997 });
		assert.equal(await labelOf(page, 'AniCraft'), 'Macromedia Flash');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 3.1');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');
	});

	await t.test('Follow look and feel era removes the pick', async () => {
		await page.reload({ ...on95, lookandfeelLooks: { WordCraft: 1997 } });
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');

		await page.rightClickIcon('WordCraft');
		await page.chooseMenu('Look and feel', 'Follow look and feel era');
		assert.equal((await page.storage()).lookandfeelLooks, undefined);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
	});

	await t.test('a folder row has Look and feel before Properties and the pick applies to both copies', async () => {
		await page.reload({ theme: 'windows-me', lookandfeel: true });
		await openFixtureFolder(page);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');

		await page.rightClickSelector('.emuos-folder-window .emuos-folder-item');

		const labels = await page.menu();

		assert.ok(labels.indexOf('Look and feel') !== -1 && labels.indexOf('Look and feel') < labels.indexOf('Properties'), labels.join(' | '));
		await page.chooseMenu('Look and feel', 'Microsoft Word 95 (1995–1996)');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
		assert.deepEqual(await page.eval("$('.emuos-folder-window .emuos-folder-item span').map(function () { return $(this).text(); }).get()"), ['Microsoft Word 95']);
	});

	await t.test('Reset all looks clears every pick', async () => {
		await page.reload({ ...on95, lookandfeelLooks: { WordCraft: 1997, AniCraft: 1997 } });
		assert.equal(await labelOf(page, 'AniCraft'), 'Macromedia Flash');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Reset all looks');
		assert.equal((await page.storage()).lookandfeelLooks, undefined);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
		assert.equal(await labelOf(page, 'AniCraft'), 'Macromedia Flash');
	});

	await t.test('a pick that falls in no era is ignored', async () => {
		await page.reload({ theme: 'windows-98', lookandfeel: true, lookandfeelLooks: { AniCraft: 2010, WordCraft: 1980 } });
		assert.equal(await labelOf(page, 'AniCraft'), 'Macromedia Flash');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');
	});

	await t.test('a stale pick is ignored', async () => {
		const before = page.errors.length;

		await page.reload({ ...on95, lookandfeelLooks: { Gone: 1999, WordCraft: 2010 } });
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Office Word 2007');
		assert.deepEqual(page.errors.slice(before), []);
	});
});
