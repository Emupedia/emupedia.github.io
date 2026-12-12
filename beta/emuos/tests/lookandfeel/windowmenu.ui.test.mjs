import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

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

test('the window menu looks like the right-click menu, under every theme', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-3' } });

	t.after(() => page.close());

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
