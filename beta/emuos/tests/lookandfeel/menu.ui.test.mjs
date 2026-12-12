import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The radio dot, the check mark and the icons of a menu item are drawn by CSS; where they sit against the letters can only be judged on pixels.
// In the page: finds the rows of ink of the mark (or icon) box, of the whole label and of its first letter in a screenshot, as the middle row of each.
// The first letter of every label measured here is a capital with no tail, so it gives the height of the capitals without the tails of g, p or y:
// that is what the eye compares a mark with.
const measure = (page, b64, label) => page.eval(`(async function (b64, which) {
	var img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
	var canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
	var g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
	var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
	var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === which; }).first();
	// the rows that hold ink: pixels that differ much from the pixel in the corner of the box
	var rows = function (r, width) {
		var w = width || Math.ceil(r.width); var h = Math.ceil(r.height) + 6;
		var left = Math.floor(r.left); var top = Math.floor(r.top) - 3;
		var data = g.getImageData(left, top, w, h).data;
		var bg = [data[0], data[1], data[2]];
		var first = null; var last = null;
		for (var y = 0; y < h; y++) {
			for (var x = 0; x < w; x++) {
				var i = (y * w + x) * 4;
				if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 150) { if (first === null) { first = y; } last = y; break; }
			}
		}
		return first === null ? null : top + (first + last) / 2;
	};
	var labelRect = li.find('.emuos-folder-menu-label')[0].getBoundingClientRect();
	var icon = li.find('.ui-icon').filter(function () { return $(this).css('display') !== 'none' && !$(this).hasClass('ui-icon-check'); })[0];
	var area = li.find('.emuos-folder-menu-checkbox-area')[0];

	return {
		mark: icon ? rows(icon.getBoundingClientRect()) : rows(area.getBoundingClientRect()),
		text: rows(labelRect),
		capital: rows(labelRect, 7)
	};
}(${JSON.stringify(b64)}, ${JSON.stringify(label)}))`);

const openThemes = (page) => page.eval(`(function () {
	var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
	var $menu = $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last();
	$menu.menu('focus', null, $menu.children('li').filter(function () { return text(this) === 'Themes'; }).first());
	$menu.menu('expand');

	return true;
}())`);

test('the radio dot, the check mark and the icons sit where the eye expects them against the text of their menu item', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98', lookandfeel: true } });

	t.after(() => page.close());

	// Windows 98 has the same look as 95 and ME, and Windows 3.1 has its own smaller marks, so three themes cover the rules
	for (const [theme, radioLabel] of [['basic', 'Basic'], ['windows-95', 'Windows 95'], ['windows-me', 'Windows ME']]) {
		await t.test(theme, async () => {
			// the same page under the next theme, not a page started again (an open menu closes when the theme changes, so the menu is opened after)
			await page.useTheme(theme);
			await page.openDesktopMenu();
			await openThemes(page);
			await page.settle();

			const shot = await page.screenshotData();

			// the Look and feel mode tick is the same mark as the one of Use Folders, not jQuery UI's own icon
			assert.equal(await page.eval("$('li[data-command=\"lookandfeel-toggle\"]').attr('aria-checked') + '|' + $('li[data-command=\"lookandfeel-toggle\"] .ui-icon-check').length"), 'true|0');

			// the radio dot (the current theme) is centred on the text
			const dot = await measure(page, shot, radioLabel);

			assert.ok(dot.mark !== null && dot.text !== null, 'the dot and the text of "' + radioLabel + '" were found on the screenshot');
			assert.ok(Math.abs(dot.mark - dot.text) <= 1, `the dot of "${radioLabel}" is ${dot.mark - dot.text} px from the middle of its text (${dot.mark} against ${dot.text})`);

			// a check mark sits on the baseline: a little lower than the middle of the capitals, never higher
			for (const label of ['Look and feel mode', 'Use Folders']) {
				const { mark, capital } = await measure(page, shot, label);

				assert.ok(mark !== null && capital !== null, 'the check mark and the first letter of "' + label + '" were found on the screenshot');
				assert.ok(mark - capital > 0 && mark - capital <= 1, `the check mark of "${label}" is ${mark - capital} px from the middle of the capitals, it should be 0.5 to 1 px lower (${mark} against ${capital})`);
			}

			// an icon is centred on the capitals
			for (const label of ['Refresh', 'Set Custom Wallpaper']) {
				const { mark, capital } = await measure(page, shot, label);

				assert.ok(mark !== null && capital !== null, 'the icon and the first letter of "' + label + '" were found on the screenshot');
				assert.ok(Math.abs(mark - capital) <= 1, `the icon of "${label}" is ${mark - capital} px from the middle of the capitals (${mark} against ${capital})`);
			}
		});
	}
});
