import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startPage } from './harness.mjs';

const real = JSON.parse(fs.readFileSync(new URL('../../assets/data/desktop.json', import.meta.url), 'utf8'));

const folderRows = async (page, folderName) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(folderName)}; }).first().trigger('dblclick')`);
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");

	return page.eval("$('.emuos-folder-window .emuos-folder-item span').map(function () { return $(this).text(); }).get()");
};

test('the real catalog with Look and feel mode', async (t) => {
	const page = await startPage({ catalog: 'real', storage: { theme: 'windows-me', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('no Look and feel error, and the Look and feel items are in the Themes menu', async () => {
		assert.deepEqual(page.errors.filter((error) => /lookandfeel/i.test(error)), []);

		await page.openDesktopMenu();

		const labels = await page.menu();

		assert.ok(labels.includes('Themes'), 'the menu opened: ' + labels.join(' | '));
		assert.deepEqual(await page.submenu('Themes'), ['Basic', 'Windows 3.1', 'Windows 95', 'Windows 98', 'Windows ME', 'Windows 2000', 'Windows XP', 'Windows Vista', 'Windows 7', '----', 'Look and feel mode', 'Look and feel era', 'Reset all looks', '----', 'Effects', 'Seasonal Effects']);
	});

	await t.test('theme switches leave the About text of every icon alone', async () => {
		const credits = () => page.eval("Array.from($('a.emuos-desktop-icon')).map(function (a) { return String($(a).data('credits') || '').length; })");
		const before = await credits();

		for (const theme of ['Windows 98', 'Windows 95', 'Basic']) {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', theme);
		}

		assert.deepEqual(await credits(), before);
	});

	await t.test('every desktop label is an entry name of the catalog, or the name that Look and feel mode gives an entry (the suite folders)', async () => {
		const names = new Set(real.icons.flatMap((icon) => [icon.name, ...(icon.lookandfeel || []).map((era) => era.name)]));
		const labels = (await page.desktopIcons()).map((icon) => icon.label);

		assert.ok(labels.length > 10, 'the desktop has icons: ' + labels.length);

		for (const label of labels) {
			assert.ok(names.has(label), label + ' is a catalog name');
		}
	});

	// What each theme shows is worked out from the catalog and checked in catalog.test.mjs for every theme and both suites; here the page only has to show it
	await t.test('Look and feel mode on under Windows 95: the Office suite shows the 1995 products, each with a disguise icon and none with an ArtCraft animal', async () => {
		await page.reload({ theme: 'windows-95', lookandfeel: true });

		const rows = await folderRows(page, 'Office Suite');
		const icons = await page.eval("$('.emuos-folder-window .emuos-folder-item i.icon').map(function () { return $(this).css('background-image'); }).get()");

		assert.deepEqual(rows, ['Microsoft Word 95', 'Microsoft Excel 95', 'Microsoft PowerPoint 95']);
		assert.equal(icons.length, rows.length, 'icons: ' + icons.join(' | '));
		assert.deepEqual(icons.filter((icon) => !/icons\/lookandfeel\//.test(icon)), [], 'an icon that is not a disguise');
	});

	await t.test('the Start menu lists both suites under Programs, with the products of the era of the theme', async () => {
		const startMenu = () => page.eval(`(function () {
			var label = function ($li) { return ($li.children('.ui-menu-item-wrapper').find('.emuos-start-menu-label').first().text() || $li.children('.emuos-start-menu-item-text').first().text()).replace(/\\s+/g, ' ').trim(); };
			var $programs = $('ul[data-menu-type=start]').children('li').filter(function () { return $(this).attr('data-start-icon') === 'programs'; }).first().children('ul').first();
			var out = {};

			$programs.children('li').each(function () { out[label($(this))] = $(this).children('ul').children('li').map(function () { return label($(this)); }).get(); });

			return out;
		}())`);

		assert.deepEqual(await startMenu(), {
			Adobe: ['Adobe Acrobat', 'Adobe After Effects', 'Adobe Audition', 'Adobe Illustrator', 'Adobe InDesign', 'Adobe Photoshop', 'Adobe Photoshop Lightroom', 'Adobe Premiere', 'Adobe Substance 3D Designer', 'Adobe Substance 3D Painter', 'FutureSplash Animator'],
			'Microsoft Office': ['Microsoft Excel 95', 'Microsoft PowerPoint 95', 'Microsoft Word 95'],
			StartUp: []
		});

		await page.reload({ theme: 'windows-me' });
		assert.deepEqual(await startMenu(), {
			'ArtCraft Suite': ['AniCraft', 'DesignCraft', 'EffectCraft', 'FilmCraft', 'LightCraft', 'MaterialCraft', 'PDFCraft', 'PhotoCraft', 'SoundCraft', 'TextureCraft', 'VectorCraft'],
			'Office Suite': ['DeckCraft', 'GridCraft', 'WordCraft'],
			StartUp: []
		});
	});

	// The suite folders carry no brand with the mode off, "Office Suite" and "ArtCraft Suite", and the Microsoft Office Suite and Adobe Suite names with it on: on the desktop, in the
	// title bar of the folder window, in its heading at the left and in its address, and a window that is open follows the menu item at once.
	await t.test('the suite folders: Office Suite and ArtCraft Suite with the mode off, Microsoft Office Suite and Adobe Suite with it on, in every place the name shows', async () => {
		const labels = (folderName) => page.eval(`(function () {
			var $folder = $('.emuos-folder-window').first();
			var $window = $folder.closest('.emuos-window');

			return {
				desktop: $('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(folderName)}; }).first().find('span').text(),
				title: $window.find('.ui-dialog-title').first().text(),
				heading: $folder.find('.emuos-folder-sidebar-title').first().text(),
				address: $folder.find('.emuos-folder-address-input').first().val()
			};
		}())`);
		const shown = (office, adobe) => ({
			office: { desktop: office, title: office, heading: office, address: 'C:\\Desktop\\' + office + '\\' },
			adobe: { desktop: adobe, title: adobe, heading: adobe, address: 'C:\\Desktop\\' + adobe + '\\' }
		});
		const off = shown('Office Suite', 'ArtCraft Suite');
		const on = shown('Microsoft Office Suite', 'Adobe Suite');

		await page.reload({ theme: 'windows-me' });
		await folderRows(page, 'Office Suite');
		assert.deepEqual(await labels('Office Suite'), off.office, 'mode off');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		assert.deepEqual(await labels('Office Suite'), on.office, 'the open window follows the menu item: mode on');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		assert.deepEqual(await labels('Office Suite'), off.office, 'and back: mode off');

		await page.reload({ theme: 'windows-me', lookandfeel: true });
		await folderRows(page, 'ArtCraft Suite');
		assert.deepEqual(await labels('ArtCraft Suite'), on.adobe, 'a page started with the mode on');

		await page.reload({ theme: 'windows-me' });
		await folderRows(page, 'ArtCraft Suite');
		assert.deepEqual(await labels('ArtCraft Suite'), off.adobe, 'a page started with the mode off');
	});

	await t.test('Look and feel mode off: both suites show the real names', async () => {
		await page.reload({ theme: 'windows-me' });
		assert.deepEqual(await folderRows(page, 'Office Suite'), ['WordCraft', 'GridCraft', 'DeckCraft']);

		await page.reload({ theme: 'windows-me' });
		assert.deepEqual(await folderRows(page, 'ArtCraft Suite'), ['PhotoCraft', 'VectorCraft', 'DesignCraft', 'LightCraft', 'FilmCraft', 'EffectCraft', 'SoundCraft', 'AniCraft', 'PDFCraft', 'TextureCraft', 'MaterialCraft']);
	});
});
