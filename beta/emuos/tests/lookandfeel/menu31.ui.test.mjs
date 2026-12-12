import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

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

test('under Windows 3.1 the right-click menu has the look of the Start menu', async (t) => {
	const page = await startPage({ storage: theme });

	t.after(() => page.close());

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
