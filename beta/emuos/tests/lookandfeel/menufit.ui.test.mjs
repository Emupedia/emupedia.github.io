import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// Submenus have to fit the screen: not under the taskbar, not past the edges. The arithmetic is checked in menufit.test.mjs without a page; these tests check
// that the page uses it, on screens that are smaller than a menu needs: the menus really end up inside the screen, in the Start menu and in the right-click
// menu, under the themes whose menus are the tallest and the widest.
const text = "var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };";
const row = (page, label) => page.eval(`(function () { ${text} var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first(); var r = li.children('.ui-menu-item-wrapper')[0].getBoundingClientRect(); return { x: Math.round(r.left + 24), y: Math.round(r.top + r.height / 2) }; }())`);

// every open submenu (not the first menu of a chain) with its edges, and the screen the page has
const submenus = (page) => page.eval(`(function () {
	var tb = $('.taskbar')[0].getBoundingClientRect();
	var list = $('ul.ui-menu:visible').filter(function () { return $(this).parent().closest('li.ui-menu-item').length > 0; }).map(function () {
		var r = this.getBoundingClientRect();
		return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), items: $(this).children('li').not('.ui-menu-divider').length };
	}).get();

	return { width: document.documentElement.clientWidth, height: innerHeight, taskbarTop: Math.round(tb.top), list: list };
}())`);

// is the submenu of the item with this label open
const isOpen = (label) => `(function () { ${text} return $('ul.ui-menu li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first().children('ul').is(':visible'); }())`;

// moves the real pointer along the chain of labels, one row after the other, and waits for each submenu to open (hovering opens it after 300 ms)
const follow = async (page, labels) => {
	for (const label of labels) {
		const at = await row(page, label);

		await page.movePointer(at.x, at.y);
		await page.waitFor(isOpen(label));
		// the menu is fitted to the screen as it opens: let that be drawn before looking at it
		await page.settle();
	}
};

const openStartMenu = async (page) => {
	await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
	await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
};

const assertFits = (screen, menu, name) => {
	assert.ok(menu.top >= 0, `${name} starts ${menu.top} px from the top`);
	assert.ok(menu.bottom <= screen.taskbarTop, `${name} ends at ${menu.bottom}, under the taskbar that starts at ${screen.taskbarTop}`);
	assert.ok(menu.left >= 0, `${name} starts ${menu.left} px from the left`);
	assert.ok(menu.right <= screen.width, `${name} ends at ${menu.right}, past the right edge of a screen ${screen.width} wide`);
};

// opens Start > Programs > the list, on a screen of this size, and checks the list with this many items fits
const startList = async (page, storage, size, labels, items, name) => {
	// the page lays itself out for the size it starts with, so it is reloaded on the new size
	await page.resize(size[0], size[1]);
	await page.reload(storage);
	await openStartMenu(page);
	await follow(page, labels);

	const screen = await submenus(page);
	const list = screen.list.find((menu) => menu.items === items);

	assert.ok(list, `${name} is open: ` + JSON.stringify(screen.list));
	assertFits(screen, list, name);
};

test('under Windows 3.1 a Start menu list of 24 programs and the right-click menu fit small screens', async (t) => {
	const theme = 'windows-3';
	const page = await startPage({ catalog: 'big', storage: { theme, lookandfeel: true } });

	t.after(() => page.close());

	await t.test('a list taller than the room below it moves up', async () => {
		await startList(page, { theme, lookandfeel: true }, [1000, 700], ['Programs', 'Big Programs'], 24, 'the list of 24 programs');
	});

	await t.test('a list that would run past the right edge opens on the other side', async () => {
		await startList(page, { theme, lookandfeel: true }, [440, 700], ['Programs', 'Big Programs'], 24, 'the list of 24 programs');
	});

	await t.test('the submenus of the right-click menu', async () => {
		await page.resize(1000, 420);
		await page.reload({ theme, lookandfeel: true });
		await page.rightClickAt(700, 300);
		await follow(page, ['Themes', 'Seasonal Effects']);

		const screen = await submenus(page);

		assert.ok(screen.list.length >= 2, 'the Themes list and the Seasonal Effects list are open: ' + JSON.stringify(screen.list));

		for (const [index, menu] of screen.list.entries()) {
			assertFits(screen, menu, 'submenu ' + index);
		}
	});
});

test('under Windows 98 the Adobe list of the real catalog fits small screens', async (t) => {
	const theme = 'windows-98';
	const page = await startPage({ catalog: 'real', storage: { theme, lookandfeel: true } });

	t.after(() => page.close());

	await t.test('the Adobe list is above the taskbar', async () => {
		await startList(page, { theme, lookandfeel: true }, [1000, 600], ['Programs', 'Adobe'], 11, 'the Adobe list');
	});

	await t.test('the Adobe list opens on the other side of a narrow screen', async () => {
		await startList(page, { theme, lookandfeel: true }, [440, 700], ['Programs', 'Adobe'], 11, 'the Adobe list');
	});
});
