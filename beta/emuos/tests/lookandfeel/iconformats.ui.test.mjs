import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

const on95 = { theme: 'windows-95' };
const byName = (icons, name) => icons.find((icon) => icon.name === name);
const openFolder = async (page) => {
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Icon Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};
const folderIcons = (page, selector) => page.eval(`$(${JSON.stringify(selector)}).map(function () { return $(this).css('background-image'); }).get()`);
const ends = (css, extension) => new RegExp('\\.' + extension + '["\']?\\)$').test(css);
// the width of the picture that the address loads, 0 when it does not load
const loads = (page, url) => page.eval(`new Promise(function (resolve) { var i = new Image(); i.onload = function () { resolve(i.naturalWidth); }; i.onerror = function () { resolve(0); }; i.src = ${JSON.stringify(url)}; })`);

test('icons come from the best file the catalog lists: svg, then ico, then png', async (t) => {
	const page = await startPage({ catalog: 'icons', storage: on95 });

	t.after(() => page.close());

	await t.test('desktop icons use the svg, the png-only file and the ico as listed', async () => {
		const icons = await page.desktopIcons();

		assert.ok(byName(icons, 'VectorApp').iconUrl.endsWith('tests/lookandfeel/fixture-icons/vector.svg'), byName(icons, 'VectorApp').iconUrl);
		assert.ok(byName(icons, 'RasterApp').iconUrl.endsWith('tests/lookandfeel/fixture-icons/raster.png'), byName(icons, 'RasterApp').iconUrl);
		assert.ok(byName(icons, 'ClassicApp').iconUrl.endsWith('assets/images/icons/desktop/joystick.ico'), byName(icons, 'ClassicApp').iconUrl);
	});

	await t.test('the svg and the png-only file load as pictures', async () => {
		const icons = await page.desktopIcons();

		assert.ok((await loads(page, byName(icons, 'VectorApp').iconUrl)) > 0, 'the svg loads');
		assert.ok((await loads(page, byName(icons, 'RasterApp').iconUrl)) > 0, 'the png loads');
	});

	await t.test('a folder shows its own svg icon in the address bar, and its rows use the right files in large and details view', async () => {
		await openFolder(page);

		const address = await folderIcons(page, '.emuos-folder-window .emuos-folder-address-icon');
		const large = await folderIcons(page, '.emuos-folder-window .emuos-folder-item i.icon');

		assert.ok(address.length > 0 && address.every((css) => ends(css, 'svg')), 'address bar: ' + address.join(' | '));
		assert.equal(large.length, 3, large.join(' | '));
		assert.ok(ends(large[0], 'svg') && ends(large[1], 'png') && ends(large[2], 'ico'), large.join(' | '));

		const saved = { ...on95, 'emuos.folders.opened': [{ path: 'Icon Folder', left: 120, top: 80, width: 788, height: 587, viewMode: 'details', webView: true }] };

		await page.reload(saved);
		await page.waitFor("$('.emuos-folder-details-row i.icon').length > 0");

		const details = await folderIcons(page, '.emuos-folder-details-row i.icon');

		assert.equal(details.length, 3, details.join(' | '));
		assert.ok(ends(details[0], 'svg') && ends(details[1], 'png') && ends(details[2], 'ico'), details.join(' | '));
	});

	await t.test('an app window and its taskbar button show the svg', async () => {
		// (the folder window of the test before may still be open: only the window of this app and the taskbar are looked at)
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'VectorApp'; }).first().trigger('dblclick')");
		await page.waitFor("$('iframe#VectorApp').length === 1");

		const shown = await page.eval(`(function () {
			var found = [];
			$('iframe#VectorApp').closest('.emuos-window').add('.emuos-taskbar').find('*').each(function () {
				var css = $(this).css('background-image');
				if (/fixture-icons\\/vector/.test(css)) { found.push(css); }
			});
			return found;
		}())`);

		assert.ok(shown.length >= 2, 'the window and the taskbar both show it: ' + shown.join(' | '));
		assert.ok(shown.every((css) => ends(css, 'svg')), shown.join(' | '));
	});

	await t.test('the icon of an era is chosen the same way', async () => {
		await page.reload({ ...on95, lookandfeel: true });

		const icons = await page.desktopIcons();

		assert.equal(byName(icons, 'EraApp').label, 'Era 95');
		assert.ok(byName(icons, 'EraApp').iconUrl.endsWith('tests/lookandfeel/fixture-icons/vector.svg'), byName(icons, 'EraApp').iconUrl);

		await page.reload({ ...on95, lookandfeel: true, lookandfeelYear: 2007 });
		assert.ok(byName(await page.desktopIcons(), 'EraApp').iconUrl.endsWith('assets/images/icons/desktop/folder.ico'));
	});

	await t.test('a catalog without a list of formats keeps working: every icon is an ico', async () => {
		await page.close();

		const plain = await startPage({ catalog: 'fixture', storage: on95 });

		try {
			const icons = await plain.desktopIcons();

			assert.ok(icons.length > 0 && icons.every((icon) => icon.iconUrl.endsWith('.ico')), icons.map((icon) => icon.iconUrl).join(' | '));
			assert.deepEqual(plain.errors, []);
		} finally {
			await plain.close();
		}
	});
});
