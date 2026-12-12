import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// Clicking a menu item that has a submenu shows the submenu at once, without waiting for the pause that hovering waits. The click is handled by script,
// the theme only decides what is visible and where, so one page serves the three themes in turn (page.useTheme) instead of a page for each.
const text = "var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };";
const row = (page, label) => page.eval(`(function () { ${text} var li = $('ul.ui-menu:visible li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first(); var w = li.children('.ui-menu-item-wrapper')[0]; if (!w) { return { error: 'no row for ' + ${JSON.stringify(label)} + '; open menus: ' + $('ul.ui-menu:visible').map(function () { return $(this).children('li').map(function () { return text(this) || '-'; }).get().join('|'); }).get().join(' // ') }; } var r = w.getBoundingClientRect(); return { x: Math.round(r.left + 24), y: Math.round(r.top + r.height / 2) }; }())`).then((at) => { if (at.error) { throw new Error(at.error); } return at; });
// is the submenu of the item with this label open
const isOpen = (page, label) => page.eval(`(function () { ${text} return $('ul.ui-menu li').filter(function () { return text(this) === ${JSON.stringify(label)}; }).first().children('ul').is(':visible'); }())`);

// clicks the item and looks after a moment that is far shorter than the pause of hovering (300 ms)
const clickAndLook = async (page, label) => {
	const at = await row(page, label);

	await page.clickPointer(at.x, at.y);
	await page.sleep(60);

	return isOpen(page, label);
};

const openStartMenu = async (page) => {
	await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
	await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
	await page.settle();
};

test('a click on an item with a submenu opens it at once, under every theme', async (t) => {
	const page = await startPage({ catalog: 'start', storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	for (const theme of ['windows-3', 'windows-95', 'windows-me']) {
		await t.test(theme, async (t) => {
			await page.useTheme(theme);

			await t.test('in the right-click menu, also one level further down', async () => {
				await page.openDesktopMenu();
				await page.settle();
				assert.equal(await isOpen(page, 'View'), false, 'closed to begin with');
				assert.equal(await clickAndLook(page, 'View'), true, 'View');

				await page.openDesktopMenu();
				await page.settle();
				assert.equal(await clickAndLook(page, 'Themes'), true, 'Themes');
				assert.equal(await clickAndLook(page, 'Seasonal Effects'), true, 'Seasonal Effects, inside Themes');
			});

			await t.test('in the Start menu, three levels down', async () => {
				await page.closeMenu();
				await openStartMenu(page);

				assert.equal(await clickAndLook(page, 'Programs'), true, 'Programs');
				assert.equal(await clickAndLook(page, 'Gamma Programs'), true, 'Gamma Programs, inside Programs');

				// the Start button closes the menu again
				await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
				await page.waitFor("!$('ul[data-menu-type=start]').first().is(':visible')");
			});

			await t.test('a click on an item that is already open leaves it open', async () => {
				await page.openDesktopMenu();
				await page.settle();
				await clickAndLook(page, 'View');
				assert.equal(await clickAndLook(page, 'View'), true, 'View, clicked twice');

				// the second click is on View, it must not choose the first item of its submenu (Huge icons)
				await page.closeMenu();
				await page.openDesktopMenu();
				await page.settle();
				assert.equal(await page.eval("$('li[data-command=\"view-huge-icons\"]').attr('aria-checked') + ' ' + $('li[data-command=\"view-large-icons\"]').attr('aria-checked')"), 'false true', 'the icon size did not change');
			});
		});
	}
});
