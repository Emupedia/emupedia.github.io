import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The look of the menus under the themes, on one page: the page is loaded again with the state each part starts from (the window menu last, it opens an app window). Each part keeps
// its own helpers and comments below.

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

// Windows 3.1 has its own menus: white, black border, bold text. These tests are about the right-click menu under that theme. They draw nothing and look at
// no screenshot: marks and icons are judged from computed style, from where boxes sit and from the drawing of the mark on its own (a 16 x 16 canvas), and one
// page serves all of them.
const theme = { theme: 'windows-3', lookandfeel: true };
const text = "var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };";

// opens the submenu of a root item the way the pointer does and puts the highlight on the item with this label, if one is given
const open = (page, parent, item) => page.run(`
	${text}
	var $menu = $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last();
	var $parent = $menu.children('li').filter(function () { return text(this) === ${JSON.stringify(parent)}; }).first();
	$menu.menu('focus', null, $parent);
	$menu.menu('expand');
	${item ? `$menu.menu('focus', null, $parent.children('ul').children('li').filter(function () { return text(this) === ${JSON.stringify(item)}; }).first());` : ''}
`);

// where the text of an item starts, counted from the left edge of its row
const labelLeft = (page, label) => page.eval(`(function () {
	${text}
	var $li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first();

	return Math.round($li.find('.emuos-folder-menu-label')[0].getBoundingClientRect().left - $li.children('.ui-menu-item-wrapper')[0].getBoundingClientRect().left);
}())`);

// the middle of the row of the item with this label, in page pixels
const rowOf = (page, label) => page.eval(`(function () {
	${text}
	var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first();
	var r = li.children('.ui-menu-item-wrapper')[0].getBoundingClientRect();

	return { x: Math.round(r.left + 24), y: Math.round(r.top + r.height / 2), top: r.top, bottom: r.bottom };
}())`);

// puts the real pointer on a root item and then on an item of its submenu, the way a person moves it: along the row of the root item into the submenu
// first, then down or up to the item
const pointAt = async (page, parent, item) => {
	const root = await rowOf(page, parent);

	await page.movePointer(root.x, root.y);
	// hovering opens the submenu after 300 ms: wait for that, not for a fixed time
	await page.waitFor(`(function () { ${text} return $('ul.ui-menu li').filter(function () { return text(this) === ${JSON.stringify(parent)}; }).first().children('ul').is(':visible'); }())`);

	const target = await rowOf(page, item);

	await page.movePointer(target.x, root.y);
	await page.movePointer(target.x, target.y);
	// two drawn frames: the hover is applied
	await page.settle();
};

// The mark of the item with this label (the dot of a radio item, the tick of a checked one), judged without drawing the page: the box that holds it, the
// mask that CSS draws it with (its picture, size and position), and the picture drawn on a canvas of its own to see where its ink is. A drawing that is
// not scaled (size equal to its own size) and sits on whole pixels is drawn as sharp as it was made.
const markOf = (page, label) => page.eval(`(async function (which) {
	${text}
	var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === which; }).first();
	var area = li.find('.emuos-folder-menu-checkbox-area')[0];
	if (!area) { return { error: 'no mark box in ' + which }; }
	var box = area.getBoundingClientRect();
	var after = getComputedStyle(area, '::after');
	var image = after.maskImage && after.maskImage !== 'none' ? after.maskImage : (after.webkitMaskImage || 'none');
	var solid = function (el) {
		for (; el && el.nodeType === 1; el = el.parentNode) {
			var c = getComputedStyle(el).backgroundColor;
			if (c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)') { return c; }
		}
		return 'rgb(255, 255, 255)';
	};
	var out = { boxWidth: box.width, boxHeight: box.height, size: after.maskSize || after.webkitMaskSize, position: after.maskPosition || after.webkitMaskPosition, color: after.backgroundColor, behind: solid(li.closest('ul')[0]), ink: null };
	if (image === 'none' || box.width < 1) { return out; }
	var img = new Image();
	img.src = image.replace(/^url\\("?/, '').replace(/"?\\)$/, '');
	await img.decode();
	var canvas = document.createElement('canvas');
	canvas.width = img.width; canvas.height = img.height;
	var g = canvas.getContext('2d', { willReadFrequently: true });
	g.drawImage(img, 0, 0);
	var d = g.getImageData(0, 0, canvas.width, canvas.height).data;
	var ink = { count: 0, minX: 99, maxX: -1, minY: 99, maxY: -1, width: img.width, height: img.height };
	for (var y = 0; y < canvas.height; y++) {
		for (var x = 0; x < canvas.width; x++) {
			if (d[(y * canvas.width + x) * 4 + 3] > 127) { ink.count++; ink.minX = Math.min(ink.minX, x); ink.maxX = Math.max(ink.maxX, x); ink.minY = Math.min(ink.minY, y); ink.maxY = Math.max(ink.maxY, y); }
		}
	}
	out.ink = ink;
	return out;
}(${JSON.stringify(label)}))`);

// 'mark' when the item shows a mark that can be seen, 'none' when its box draws nothing
const markState = (mark) => (mark.error ? mark.error : mark.ink && mark.ink.count > 0 && mark.color !== mark.behind && mark.color !== 'rgba(0, 0, 0, 0)' ? 'mark' : 'none');

// how the mask sits on the box: the scale of the drawing, where it starts, and whether all of its ink is inside the box
const placement = (mark) => {
	const [width, height] = mark.size.split(' ').map(parseFloat);
	const [px, py] = mark.position.split(' ').map((part, index) => (part.endsWith('%') ? ((index ? mark.boxHeight - height : mark.boxWidth - width) * parseFloat(part)) / 100 : parseFloat(part)));
	const { ink } = mark;

	return {
		scale: [width / ink.width, height / ink.height],
		offset: [px, py],
		inside: ink.minX * (width / ink.width) + px >= 0 && (ink.maxX + 1) * (width / ink.width) + px <= mark.boxWidth && ink.minY * (height / ink.height) + py >= 0 && (ink.maxY + 1) * (height / ink.height) + py <= mark.boxHeight
	};
};

// The menu of the icon in the corner of a window (Restore, Move, Size, Minimize, Maximize, Close, Next) has to look like the other menus of the theme:
// the right-click menu of the desktop, which looks like the Start menu. What decides this is CSS and the classes the menu is given, so one page with one
// window serves every theme: the page is put under each theme in turn (page.useTheme) instead of being started again.
const pick = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopColor', 'backgroundColor', 'color', 'height'];
const props = (page, selectors) => page.eval(`(function () {
	var pick = ${JSON.stringify(pick)};
	var sel = ${JSON.stringify(selectors)};
	var out = {};

	Object.keys(sel).forEach(function (name) {
		var el = $(sel[name]).filter(':visible').first()[0];
		var cs = el ? getComputedStyle(el) : null;

		out[name] = {};
		pick.forEach(function (p) { out[name][p] = cs ? cs[p] : 'missing'; });
	});

	return out;
}())`);
const menuParts = {
	root: 'ul.ui-contextmenu',
	item: 'ul.ui-contextmenu > li.ui-menu-item:not(.ui-menu-divider):not(.ui-state-disabled) > .ui-menu-item-wrapper',
	divider: 'ul.ui-contextmenu > li.ui-menu-divider'
};

// how many items of the open menu are built like the items of the other menus (a label, and the box where a mark would be), and where the text of the
// item with this label starts, counted from the left edge of its row
const built = (page, label) => page.eval(`(function () {
	var $items = $('ul.ui-contextmenu:visible > li.ui-menu-item:not(.ui-menu-divider)');
	var $li = $items.filter(function () { return $(this).children('.ui-menu-item-wrapper').text().trim() === ${JSON.stringify(label)}; }).first();

	return {
		items: $items.length,
		built: $items.filter(function () { return $(this).find('.emuos-folder-menu-label').length === 1 && $(this).find('.emuos-folder-menu-checkbox-area').length === 1; }).length,
		textStart: Math.round($li.find('.emuos-folder-menu-label')[0].getBoundingClientRect().left - $li.children('.ui-menu-item-wrapper')[0].getBoundingClientRect().left)
	};
}())`);

test('the menus: the marks and icons of the right-click menu, the right-click menu under Windows 3.1, and the window menu', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('the radio dot, the check mark and the icons sit where the eye expects them against the text of their menu item', async (t) => {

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

	await t.test('under Windows 3.1 the right-click menu has the look of the Start menu', async (t) => {
		await page.reload(theme);

		await t.test('same font, size, weight, spacing, borders and colours', async () => {
			const props = (selectors) => page.eval(`(function () {
				var pick = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopColor', 'backgroundColor', 'color', 'height'];
				var sel = ${JSON.stringify(selectors)};
				var out = {};

				Object.keys(sel).forEach(function (name) {
					var el = $(sel[name]).filter(':visible').first()[0];
					var cs = el ? getComputedStyle(el) : null;

					out[name] = {};
					pick.forEach(function (p) { out[name][p] = cs ? cs[p] : 'missing'; });
				});

				return out;
			}())`);

			await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
			await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
			await page.settle();

			const start = await props({ root: 'ul[data-menu-type=start]', item: 'ul[data-menu-type=start] > li.ui-menu-item:not(.ui-menu-divider) > .ui-menu-item-wrapper', divider: 'ul[data-menu-type=start] > li.ui-menu-divider' });

			// the Start menu is closed by its button, then the right-click menu is opened on the same page
			await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
			await page.waitFor("!$('ul[data-menu-type=start]').first().is(':visible')");
			await page.openDesktopMenu();
			await page.settle();

			const menu = await props({ root: 'ul.ui-contextmenu', item: 'ul.ui-contextmenu > li.ui-menu-item:not(.ui-menu-divider) > .ui-menu-item-wrapper', divider: 'ul.ui-contextmenu > li.ui-menu-divider' });
			const differences = [];

			for (const part of ['root', 'item', 'divider']) {
				for (const key of Object.keys(start[part])) {
					// the height of a whole menu depends on how many items it holds
					if (part === 'root' && key === 'height') {
						continue;
					}

					// the right-click menu has a column for icons on the left of every item, the Start menu has no icons
					if (part === 'item' && key === 'paddingLeft') {
						continue;
					}

					if (start[part][key] !== menu[part][key]) {
						differences.push(`${part} ${key}: Start menu ${start[part][key]}, right-click menu ${menu[part][key]}`);
					}
				}
			}

			assert.deepEqual(differences, []);
		});

		await t.test('the same holds in a submenu', async () => {
			await page.openDesktopMenu();
			await open(page, 'Themes', 'Windows 95');
			await page.settle();

			const size = await page.eval("(function () { var cs = getComputedStyle($('ul.ui-menu:visible li:contains(\"Windows 95\")').first().children('.ui-menu-item-wrapper')[0]); return cs.fontSize + ' ' + cs.fontWeight + ' ' + cs.fontFamily; }())");

			assert.equal(size, '13px 700 Arial, Helvetica, sans-serif');
		});

		await t.test('the selected options of the Themes list show a dot and a tick, the others nothing, and the names line up', async () => {
			await page.openDesktopMenu();
			await pointAt(page, 'Themes', 'Reset all looks');
			await page.settle();

			assert.equal(markState(await markOf(page, 'Windows 3.1')), 'mark', 'the dot of the current theme');
			assert.equal(markState(await markOf(page, 'Look and feel mode')), 'mark', 'the tick of Look and feel mode');
			assert.equal(markState(await markOf(page, 'Windows 95')), 'none', 'no dot at a theme that is not current');
			assert.equal(await labelLeft(page, 'Windows 95'), await labelLeft(page, 'Windows 3.1'), 'the names line up with and without a dot');
			assert.equal(await labelLeft(page, 'Look and feel era'), await labelLeft(page, 'Windows 3.1'), 'the names of items with and without a mark line up');
		});

		await t.test('the View menu shows the current icon size and the ticked options', async () => {
			await page.openDesktopMenu();
			await pointAt(page, 'View', 'Reset icon positions');
			await page.settle();

			assert.equal(markState(await markOf(page, 'Large icons')), 'mark', 'the dot of the icon size');
			assert.equal(markState(await markOf(page, 'Huge icons')), 'none');
			assert.equal(markState(await markOf(page, 'Show desktop icons')), 'mark', 'the tick of Show desktop icons');
			assert.equal(markState(await markOf(page, 'Auto arrange icons')), 'none');
		});

		await t.test('the text of an item stays where it is when the pointer is on the item', async () => {
			for (const [parent, away, labels] of [
				['Themes', 'Reset all looks', ['Basic', 'Windows 3.1', 'Windows 95', 'Look and feel mode', 'Look and feel era', 'Seasonal Effects']],
				['View', 'Reset icon positions', ['Huge icons', 'Large icons', 'Small icons', 'Auto arrange icons', 'Show desktop icons']]
			]) {
				await page.openDesktopMenu();

				const resting = {};
				const hovered = {};

				await pointAt(page, parent, away);

				for (const label of labels) {
					resting[label] = await labelLeft(page, label);
				}

				for (const label of labels) {
					await pointAt(page, parent, label);
					assert.equal(await page.eval(`(function () {
						${text}
						return $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first().children('.ui-menu-item-wrapper').hasClass('ui-state-active');
					}())`), true, label + ' is the highlighted item');
					hovered[label] = await labelLeft(page, label);
				}

				assert.deepEqual(hovered, resting, parent + ': the text moves when the pointer is on an item');
			}
		});

		await t.test('an icon in the right-click menu is clear of the text next to it', async () => {
			await page.openDesktopMenu();
			await page.settle();

			for (const label of ['Refresh', 'Set Custom Wallpaper']) {
				const gap = await page.eval(`(function () {
					${text}
					var $li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first();
					var icon = $li.find('.ui-icon').not('.ui-icon-check')[0].getBoundingClientRect();
					var name = $li.find('.emuos-folder-menu-label')[0].getBoundingClientRect();

					return Math.round(name.left - icon.right);
				}())`);

				assert.ok(gap >= 4, label + ': the text starts ' + gap + ' px after the icon, it should be at least 4');
			}
		});

		await t.test('the names of all the items of a menu start at the same place when some of them have an icon', async () => {
			await page.openDesktopMenu();
			await page.settle();

			const starts = {};

			for (const label of ['View', 'Refresh', 'Set Custom Wallpaper', 'Themes', 'Use Folders']) {
				starts[label] = await labelLeft(page, label);
			}

			assert.equal(new Set(Object.values(starts)).size, 1, 'the names start at different places: ' + JSON.stringify(starts));

			// the icon column does not push the ticks of the other menus about
			await open(page, 'Themes', 'Reset all looks');
			await page.settle();
			assert.equal(await labelLeft(page, 'Windows 95'), await labelLeft(page, 'Look and feel era'), 'a menu with no icon keeps the names where they were');
		});

		await t.test('the tick is the drawing of the other themes at its own size, whole pixels from the edge: sharp, not squeezed and blurred', async () => {
			await page.openDesktopMenu();
			await page.settle();

			const own = await markOf(page, 'Use Folders');

			assert.equal(markState(own), 'mark', 'Use Folders is ticked');

			const sharp = placement(own);

			assert.deepEqual(sharp.scale, [1, 1], 'the tick is drawn at the size it was made, not scaled: mask size ' + own.size + ' for a drawing of ' + own.ink.width + 'x' + own.ink.height);
			assert.ok(sharp.offset.every(Number.isInteger), 'the tick starts on a whole pixel: ' + own.position);
			assert.ok(sharp.inside, 'the whole tick is inside its box of ' + own.boxWidth + 'x' + own.boxHeight + ', nothing is cut off: ' + JSON.stringify({ ink: own.ink, offset: sharp.offset }));

			// and it is the same drawing as the one of Windows ME (the same page, with the theme of the other one)
			await page.useTheme('windows-me');
			// an open menu closes when the theme changes
			await page.openDesktopMenu();
			await page.settle();

			const other = await markOf(page, 'Use Folders');
			const otherPlacement = placement(other);

			assert.equal(other.ink.count, own.ink.count, 'the same picture as the tick of Windows ME');
			assert.deepEqual([other.ink.minX, other.ink.maxX, other.ink.minY, other.ink.maxY], [own.ink.minX, own.ink.maxX, own.ink.minY, own.ink.maxY]);
			assert.deepEqual(otherPlacement.scale, [1, 1]);
		});
	});

	await t.test('the window menu looks like the right-click menu, under every theme', async (t) => {
		await page.reload({ theme: 'windows-3' });

		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().trigger('dblclick')");
		await page.waitFor("$('iframe#WordCraft').length === 1");
		// an app that is still loading takes the focus when it is done, and that closes a menu that is open at that moment
		await page.waitFor("(function () { try { return $('iframe#WordCraft')[0].contentDocument.readyState === 'complete'; } catch (e) { return false; } }())");

		for (const theme of ['windows-3', 'windows-95', 'windows-98', 'windows-me', 'basic']) {
			await t.test(theme, async () => {
				await page.useTheme(theme);
				await page.closeMenu();
				await page.run("$('.emuos-window').contextmenu('close')");
				await page.run("$('.emuos-window-icon:visible').first().trigger('click')");
				await page.waitFor("$('ul.ui-contextmenu:visible').length === 1");
				await page.settle();

				const labels = await page.eval("$('ul.ui-contextmenu:visible > li').map(function () { return $(this).hasClass('ui-menu-divider') ? '-' : $(this).text().trim(); }).get().join('|')");

				assert.equal(labels, 'Restore|Move|Size|Minimize|Maximize|-|Close|-|Next');

				const windowMenu = await props(page, menuParts);
				const windowItems = await built(page, 'Move');
				const restoreColor = await page.eval("getComputedStyle($('ul.ui-contextmenu:visible > li').first().children()[0]).color");

				await page.run("$('.emuos-window').contextmenu('close')");
				await page.waitFor("$('ul.ui-contextmenu:visible').length === 0");
				await page.openDesktopMenu();
				await page.settle();

				const rightClickMenu = await props(page, menuParts);
				const rightClickItems = await built(page, 'View');
				const differences = [];

				for (const part of Object.keys(menuParts)) {
					for (const key of pick) {
						// the height of a whole menu depends on how many items it holds, and the right-click menu has a column for icons on the left of its items
						if ((part === 'root' && key === 'height') || (part === 'item' && key === 'paddingLeft')) {
							continue;
						}

						if (windowMenu[part][key] !== rightClickMenu[part][key]) {
							differences.push(`${part} ${key}: window menu ${windowMenu[part][key]}, right-click menu ${rightClickMenu[part][key]}`);
						}
					}
				}

				assert.deepEqual(differences, []);
				assert.equal(windowItems.items, 7, 'the seven items of the window menu');
				assert.equal(windowItems.built, 7, 'every item has a label and the box for a mark, like the items of the other menus');

				// the text starts where it does in the right-click menu, except in Windows 3.1, whose right-click menu keeps a column for icons that this menu has no use for
				if (theme !== 'windows-3') {
					assert.equal(windowItems.textStart, rightClickItems.textStart, 'the text of the window menu starts ' + windowItems.textStart + ' px from the edge, in the right-click menu ' + rightClickItems.textStart);
				}

				// Restore is not possible for a window that is not maximized or minimized: it is greyed, as disabled items are
				assert.notEqual(restoreColor, windowMenu.item.color, 'Restore looks like the enabled items');
			});
		}
	});
});

// Every item of an open menu and of its submenus, highlighted in turn: the highlight is a colour. It has to show, and it must not move or resize anything (not
// the row, and not its name, which a change of padding moves and a change of weight changes: the default item of a menu stays bold). Returns what is wrong with which item (nothing, when all is well).
const highlightFaults = (page, selector) => page.eval(`(function (selector) {
	var $root = $(selector).filter(':visible').first();
	var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
	var layout = function ($list) {
		return $list.children('li:not(.ui-menu-divider)').map(function () {
			var row = this.getBoundingClientRect();
			var name = $(this).children().not('ul').find('.emuos-folder-menu-label')[0];
			var label = name ? name.getBoundingClientRect() : { left: 0, width: 0 };

			return [row.left, row.top, row.width, row.height, label.left, label.width].map(Math.round).join(' ') + (name ? ' ' + getComputedStyle(name).fontWeight : '');
		}).get().join(', ');
	};
	var paint = function (li) {
		return [li, $(li).children().not('ul')[0]].map(function (el) {
			var style = getComputedStyle(el);

			return [style.backgroundColor, style.backgroundImage, style.boxShadow, style.color].join(' ');
		}).join(' | ');
	};
	var faults = [];
	var check = function ($list) {
		$root.menu('blur');
		$list.find('.ui-state-active').removeClass('ui-state-active');

		var resting = layout($list);

		$list.children('li:not(.ui-menu-divider)').each(function () {
			var plain = paint(this);

			$root.menu('focus', null, $(this));

			if (layout($list) !== resting) {
				faults.push(text(this) + ' moves');
			}

			if (!$(this).hasClass('ui-state-disabled') && paint(this) === plain) {
				faults.push(text(this) + ' is not marked');
			}

			$root.menu('blur');
		});

		// (the pointer cannot open the submenu of a disabled item)
		$list.children('li:has(> ul):not(.ui-state-disabled)').each(function () {
			$root.menu('focus', null, $(this));
			$root.menu('expand');
			check($(this).children('ul'));
		});
	};

	if (!$root.length) {
		return ['no menu: ' + selector];
	}

	check($root);

	return faults;
}(${JSON.stringify(selector)}))`);

test('highlighting an item of a menu marks it, and moves and resizes nothing, under every theme', async (t) => {
	const page = await startPage({ catalog: 'start', storage: { theme: 'basic' } });

	t.after(() => page.close());

	// a folder window, for its menus and for an icon in it
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Beta Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window:visible a.emuos-folder-item').length > 0");
	await page.settle();

	const themes = ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7'];
	const over = async (open) => {
		const moved = {};

		for (const id of themes) {
			await page.useTheme(id);

			const items = await open();

			if (items.length) {
				moved[id] = items;
			}
		}

		return moved;
	};

	await t.test('the right-click menu of the desktop and its submenus', async () => {
		assert.deepEqual(await over(async () => {
			await page.openDesktopMenu();

			return highlightFaults(page, 'ul.ui-contextmenu');
		}), {});
	});

	// jQuery UI turns the icon of a highlighted item white, which only a dark highlight can carry
	await t.test('the icon of a highlighted item of the desktop menu stands out from the highlight', async () => {
		assert.deepEqual(await over(async () => {
			await page.openDesktopMenu();
			// (every item with an icon highlighted at once, so that one picture of the screen shows them all)
			await page.run("$('ul.ui-contextmenu:visible .ui-menu-item-wrapper').has('.ui-icon').addClass('ui-state-active')");
			await page.settle();

			const shot = await page.screenshotData();

			return page.eval(`(async function (b64) {
				var picture = new Image();

				picture.src = 'data:image/png;base64,' + b64;
				await picture.decode();

				var canvas = document.createElement('canvas');

				canvas.width = picture.width;
				canvas.height = picture.height;

				var pen = canvas.getContext('2d', { willReadFrequently: true });

				pen.drawImage(picture, 0, 0);

				var icons = $('ul.ui-contextmenu:visible .ui-menu-item-wrapper .ui-icon:not(.ui-menu-icon):visible').get();
				var faint = icons.length >= 2 ? [] : ['only ' + icons.length + ' icons'];

				icons.forEach(function (icon) {
					var box = icon.getBoundingClientRect();
					var data = pen.getImageData(box.left, box.top, box.width, box.height).data;
					var darkest = 255;
					var lightest = 0;

					for (var i = 0; i < data.length; i += 4) {
						var light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

						darkest = Math.min(darkest, light);
						lightest = Math.max(lightest, light);
					}

					if (lightest - darkest < 80) {
						faint.push($(icon).closest('.ui-menu-item-wrapper').text().trim() + ' (' + Math.round(lightest - darkest) + ')');
					}
				});

				return faint;
			}(${JSON.stringify(shot)}))`);
		}), {});
		await page.closeMenu();
	});

	await t.test('the right-click menu of an icon', async () => {
		assert.deepEqual(await over(async () => {
			await page.rightClickSelector('.emuos-folder-window:visible a.emuos-folder-item');

			return highlightFaults(page, 'ul.ui-contextmenu');
		}), {});
		await page.closeMenu();
	});

	await t.test('the menus of a folder window', async () => {
		const press = (index) => page.run(`$('.emuos-folder-window:visible .emuos-folder-menubar-item').eq(${index}).trigger($.Event('mousedown', { button: 0 }))`);
		const count = await page.eval("$('.emuos-folder-window:visible .emuos-folder-menubar-item').length");

		assert.ok(count >= 4, 'menus: ' + count);

		assert.deepEqual(await over(async () => {
			const moved = [];

			for (let i = 0; i < count; i++) {
				await press(i);
				await page.waitFor("$('.emuos-folder-menu:visible').length > 0", 2000);
				moved.push(...await highlightFaults(page, '.emuos-folder-menu'));
				await press(i);
				await page.waitFor("$('.emuos-folder-menu:visible').length === 0", 2000);
			}

			return moved;
		}), {});
	});
});
