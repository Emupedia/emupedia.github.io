import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage, sleep } from './harness.mjs';

// The first right click is for EmuOS: its context menu opens and the browser's own menu does not. A right click while an EmuOS context menu is open is for the browser: its own menu opens
// (the click is not cancelled) and the EmuOS menu closes. The click is a mousedown, a mouseup and a contextmenu event, as the browser sends them; a contextmenu event that nothing cancelled
// (dispatchEvent returns true) is one that the browser answers with its own menu.
const SPOTS = `(function () {
	var spots = [];

	for (var x = 1350; x > 400; x -= 60) {
		for (var y = 820; y > 100; y -= 60) {
			var el = document.elementFromPoint(x, y);

			if (el && $(el).closest('.desktop').length && !$(el).closest('a.emuos-desktop-icon, .emuos-window, .taskbar, .ui-dialog').length) {
				spots.push({ x: x, y: y });
			}
		}
	}

	return spots;
}())`;
const rightClick = (page, point) => page.eval(`(function (x, y) {
	var el = document.elementFromPoint(x, y);
	var result = { on: el.tagName.toLowerCase() + '.' + el.className };

	['mousedown', 'mouseup', 'contextmenu'].forEach(function (type) {
		result[type] = el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, buttons: type === 'mouseup' ? 0 : 2, view: window }));
	});

	return result;
}(${point.x}, ${point.y}))`);
const leftClick = (page, point) => page.eval(`(function (x, y) {
	var el = document.elementFromPoint(x, y);

	['mousedown', 'mouseup', 'click'].forEach(function (type) { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window })); });
}(${point.x}, ${point.y}))`);
// how many EmuOS context menus are open
const open = async (page) => {
	await sleep(150);

	return page.eval("$('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).length");
};
const centre = (page, selector) => page.eval(`(function (selector) {
	var r = $(selector).first().get(0).getBoundingClientRect();

	return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}(${JSON.stringify(selector)}))`);

test('a right click opens the EmuOS menu; another while it is open gives the browser its own menu and closes the EmuOS one', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' } });

	t.after(() => page.close());

	const spots = await page.eval(SPOTS);
	// two bare places far from each other: the menu that opens at one does not cover the other
	const [here, there] = [spots[0], spots[spots.length - 1]];

	assert.ok(spots.length > 2 && Math.hypot(here.x - there.x, here.y - there.y) > 500, 'two bare spots of the desktop');

	await t.test('the first right click: the EmuOS menu opens, the browser\'s does not', async () => {
		const click = await rightClick(page, here);

		assert.equal(click.contextmenu, false, 'the browser menu is cancelled');
		assert.equal(await open(page), 1, 'the EmuOS menu is open');
	});

	await t.test('the second right click, while it is open, somewhere else: the browser menu is allowed and the EmuOS menu is closed', async () => {
		const click = await rightClick(page, there);

		assert.equal(click.contextmenu, true, 'the browser menu is not cancelled');
		assert.equal(await open(page), 0, 'the EmuOS menu is closed');
	});

	await t.test('the third right click is for EmuOS again', async () => {
		const click = await rightClick(page, here);

		assert.equal(click.contextmenu, false);
		assert.equal(await open(page), 1);
	});

	await t.test('on an icon too: while an EmuOS menu is open the right click is the browser\'s, and the EmuOS menu closes', async () => {
		const click = await rightClick(page, await centre(page, 'a.emuos-desktop-icon'));

		assert.equal(click.contextmenu, true);
		assert.equal(await open(page), 0);
	});

	await t.test('a left click closes the menu as it did, and the next right click is for EmuOS', async () => {
		await rightClick(page, here);
		assert.equal(await open(page), 1);

		await leftClick(page, there);
		assert.equal(await open(page), 0, 'closed by the left click');

		const click = await rightClick(page, here);

		assert.equal(click.contextmenu, false);
		assert.equal(await open(page), 1);
	});

	await t.test('a right click on the open menu itself is the same: the browser menu, and the EmuOS menu closes', async () => {
		const click = await rightClick(page, await centre(page, 'ul.ui-contextmenu:visible > li.ui-menu-item'));

		assert.equal(click.contextmenu, true);
		assert.equal(await open(page), 0);
	});

	await t.test('a mousedown that is not a right one does not make the next menu the browser\'s', async () => {
		await rightClick(page, here);
		await leftClick(page, there);
		await rightClick(page, there);
		await leftClick(page, there);

		const click = await rightClick(page, here);

		assert.equal(click.contextmenu, false);
	});
});

test('the same for the menu of a folder window: the second right click is the browser\'s', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' } });

	t.after(() => page.close());
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");

	const first = await rightClick(page, await centre(page, '.emuos-folder-window .emuos-folder-item'));

	assert.equal(first.contextmenu, false, 'the first right click: the folder menu of EmuOS');
	assert.equal(await open(page), 1);

	// the empty part of the same folder, far from the menu: a place where the folder's own menu would open
	const corner = await page.eval(`(function () {
		var r = $('.emuos-folder-window .emuos-folder-items').first().get(0).getBoundingClientRect();

		return { x: Math.round(r.right - 30), y: Math.round(r.bottom - 30) };
	}())`);

	assert.equal(await page.eval(`$(document.elementFromPoint(${corner.x}, ${corner.y})).closest('.emuos-folder-items').length`), 1, 'the corner is in the folder, not in the menu');

	const second = await rightClick(page, corner);

	assert.equal(second.contextmenu, true, 'the second: the browser menu');
	assert.equal(await open(page), 0);
});
