import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

const labelOf = async (page, name) => (await page.desktopIcons()).find((icon) => icon.name === name).label;
const choose = async (page, ...path) => {
	await page.openDesktopMenu();
	await page.chooseMenu(...path);
};

test('Look and feel switch, era menu, theme hook and live refresh', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-95' } });

	t.after(() => page.close());

	await t.test('the Themes menu holds the look and feel items, the desktop menu itself does not', async () => {
		await page.openDesktopMenu();

		const labels = await page.menu();

		assert.ok(labels.includes('Themes'), labels.join(' | '));

		for (const label of ['Look and feel mode', 'Look and feel era', 'Look and feel mode', 'Look and feel era', 'Reset all looks']) {
			assert.ok(!labels.includes(label), label + ' should not be in the desktop menu: ' + labels.join(' | '));
		}

		assert.deepEqual(await page.submenu('Themes'), ['Basic', 'Windows 3.1', 'Windows 95', 'Windows 98', 'Windows ME', 'Windows 2000', 'Windows XP', 'Windows Vista', 'Windows 7', '----', 'Look and feel mode', 'Look and feel era', 'Reset all looks', '----', 'Effects', 'Seasonal Effects']);
	});

	await t.test('Look and feel mode turns the disguises on and off and saves only the choice', async () => {
		assert.equal(await labelOf(page, 'WordCraft'), 'WordCraft');

		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
		assert.equal((await page.storage()).lookandfeel, true);

		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await labelOf(page, 'WordCraft'), 'WordCraft');
		assert.equal((await page.storage()).lookandfeel, false);
	});

	await t.test('Look and feel era lists Follow Theme, Default and the periods newest first', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await page.openDesktopMenu();
		assert.deepEqual(await page.submenu('Themes', 'Look and feel era'), ['Follow Theme', 'Default', '2016–present', '2007–2015', '2000–2006', '1997–1999', '1995–1996']);
		await page.chooseMenu('Themes', 'Look and feel era', '1997–1999');
		assert.equal((await page.storage()).lookandfeelYear, 1997);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');

		await choose(page, 'Themes', 'Look and feel era', 'Default');
		assert.equal((await page.storage()).lookandfeelYear, 'default');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Office Word 2007');
		assert.equal(await labelOf(page, 'AniCraft'), 'Adobe Animate');

		await choose(page, 'Themes', 'Look and feel era', 'Follow Theme');
		assert.equal((await page.storage()).lookandfeelYear, undefined);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
	});

	await t.test('switching the theme changes the era', async () => {
		await choose(page, 'Themes', 'Windows 98');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');

		await choose(page, 'Themes', 'Windows ME');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97');

		// 1992 is before the first Word look of this catalog, which then shows instead of the real name
		await choose(page, 'Themes', 'Windows 3.1');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');

		await choose(page, 'Themes', 'Basic');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Office Word 2007');
		assert.equal(await labelOf(page, 'AniCraft'), 'Adobe Animate');
	});

	await t.test('the era is Follow Theme to start with, and choosing a theme puts it back to Follow Theme', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Look and feel era'), ['Follow Theme'], 'the start');

		// an era that was chosen (here the 2007-2015 one) holds until another theme is chosen: then the era is the one of the theme
		await page.reload({ theme: 'windows-95', lookandfeel: true, lookandfeelYear: 2007 });
		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Look and feel era'), ['2007–2015']);
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Office Word 2007');

		await page.chooseMenu('Themes', 'Windows 98');
		assert.equal((await page.storage()).lookandfeelYear, undefined, 'the choice is dropped from what the browser keeps');
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 97', 'the look is the one of the theme');
		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Look and feel era'), ['Follow Theme']);

		// Default is an era like the others: it too gives way to the theme that is chosen next
		await page.chooseMenu('Themes', 'Look and feel era', 'Default');
		assert.equal((await page.storage()).lookandfeelYear, 'default');
		await choose(page, 'Themes', 'Windows ME');
		assert.equal((await page.storage()).lookandfeelYear, undefined);
		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Look and feel era'), ['Follow Theme']);
	});

	await t.test('an open app window is retitled and keeps its id', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().trigger('dblclick')");
		await page.waitFor("$('iframe#WordCraft').length === 1");
		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');

		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await page.windowTitle('WordCraft'), 'WordCraft');
		assert.ok((await page.taskbarButtons()).includes('WordCraft'));
		assert.equal(await page.eval("$('iframe#WordCraft').length"), 1);

		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await page.windowTitle('WordCraft'), 'Microsoft Word 95');
		assert.ok((await page.taskbarButtons()).includes('Microsoft Word 95'));
	});

	await t.test('redrawing the desktop does not grow the About text', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });

		const credits = () => page.eval("String($('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().data('credits')).length");
		const before = await credits();

		await choose(page, 'Themes', 'Look and feel mode');
		await choose(page, 'Themes', 'Look and feel mode');
		await choose(page, 'Themes', 'Look and feel era', 'Default');
		assert.equal(await credits(), before);
	});

	await t.test('an open folder window follows the switch', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
		await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");

		const rows = "$('.emuos-folder-window .emuos-folder-item span').map(function () { return $(this).text(); }).get()";

		assert.deepEqual(await page.eval(rows), ['Microsoft Word 95']);
		await choose(page, 'Themes', 'Look and feel mode');
		assert.deepEqual(await page.eval(rows), ['WordCraft']);
	});

	await t.test('Use Folders off keeps the disguises and the saved order', async () => {
		await page.reload({ theme: 'windows-95', useFolders: false, lookandfeel: true });

		const words = async () => (await page.desktopIcons()).filter((icon) => icon.name === 'WordCraft').map((icon) => icon.label);

		assert.deepEqual(await words(), ['Microsoft Word 95', 'Microsoft Word 95']);

		await page.run("$('.desktop').trigger('sortupdate')");

		const saved = JSON.stringify((await page.storage())['desktopIconOrder:flat']);

		assert.notEqual(saved, undefined);
		await choose(page, 'Themes', 'Look and feel mode');
		assert.deepEqual(await words(), ['WordCraft', 'WordCraft']);
		await choose(page, 'Themes', 'Look and feel mode');
		assert.deepEqual(await words(), ['Microsoft Word 95', 'Microsoft Word 95']);
		assert.equal(JSON.stringify((await page.storage())['desktopIconOrder:flat']), saved);
	});
});

// Look and feel mode is on by default: a visitor who never chose has it, with the menu item ticked and nothing saved about it, and switching it off is what gets saved (false).
// The page script in index.html and EmuOS read the saved state the same way (art.test.mjs runs the script; the other tests here start with the mode off, see harness.mjs).
test('Look and feel mode is on for a visitor who never chose, and switching it off is remembered', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-95', lookandfeel: undefined } });

	t.after(() => page.close());

	await t.test('on at the first start: the disguises, the class of the Windows art, the item ticked, and no choice saved', async () => {
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
		assert.equal(await page.eval("$('html').hasClass('lookandfeel-on')"), true);
		assert.equal((await page.storage()).lookandfeel, undefined, 'nothing is saved about it');

		await page.openDesktopMenu();
		assert.ok((await page.checked('Themes')).includes('Look and feel mode'), 'the item is ticked');
	});

	await t.test('switching it off saves false, takes the disguises and the class away, and the item is not ticked', async () => {
		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal(await labelOf(page, 'WordCraft'), 'WordCraft');
		assert.equal(await page.eval("$('html').hasClass('lookandfeel-on')"), false);
		assert.equal((await page.storage()).lookandfeel, false);

		await page.openDesktopMenu();
		assert.ok(!(await page.checked('Themes')).includes('Look and feel mode'), 'the item is not ticked');
	});

	await t.test('a visitor who switched it off has it off at the next start, one who switched it on again has it on', async () => {
		await page.reload(await page.storage());
		assert.equal(await labelOf(page, 'WordCraft'), 'WordCraft');
		assert.equal(await page.eval("$('html').hasClass('lookandfeel-on')"), false);

		await choose(page, 'Themes', 'Look and feel mode');
		assert.equal((await page.storage()).lookandfeel, true);
		await page.reload(await page.storage());
		assert.equal(await labelOf(page, 'WordCraft'), 'Microsoft Word 95');
		assert.equal(await page.eval("$('html').hasClass('lookandfeel-on')"), true);
	});
});
