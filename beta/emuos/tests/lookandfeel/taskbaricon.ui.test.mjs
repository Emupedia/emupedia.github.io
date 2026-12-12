import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The button of an open window in the taskbar shows the icon of its app under every theme. Windows 3.1 draws no app icon in the title bar of a window
// (it has the plain control box), but its taskbar button still has to show the icon.
//
// What the page decides when a window is opened is one question, whether the theme draws an app icon in the title bar (Windows 3.1 does not, the others
// do), so a page that starts under Windows 3.1 and one that starts under Windows 95 cover both answers. How much room the icon has is CSS: the other themes
// are looked at on the page that is already there (page.useTheme).
const fileOf = (url) => decodeURIComponent(String(url).split('?')[0].split('/').pop());

// the icon of the taskbar button of the first open window: the picture, and the room it has
const buttonIcon = (page) => page.eval(`(function () {
	var $icon = $('.emuos-taskbar-window-button').first().children('.ui-button-icon').first();
	var match = ($icon.css('background-image') || '').match(/url\\("?([^")]+)"?\\)/);
	var box = $icon[0] ? $icon[0].getBoundingClientRect() : { width: 0, height: 0 };

	return { url: match ? match[1] : '', width: Math.round(box.width), height: Math.round(box.height) };
}())`);

const launch = async (page) => {
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().trigger('dblclick')");
	await page.waitFor("$('iframe#WordCraft').length === 1 && $('.emuos-taskbar-window-button').length === 1");
	await page.settle();
};
// the picture the desktop icon of the app shows
const desktopIconFile = async (page) => fileOf((await page.desktopIcons()).find((icon) => icon.name === 'WordCraft').iconUrl);

const assertIcon = async (page, where) => {
	const icon = await buttonIcon(page);

	assert.equal(fileOf(icon.url), await desktopIconFile(page), where + ': the picture on the button is ' + icon.url);
	assert.ok(icon.width >= 14 && icon.height >= 14, where + ': the icon has room: ' + icon.width + 'x' + icon.height);
};

test('a window opened under Windows 3.1, which has no app icon in its title bar, still has the icon on its taskbar button', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-3', lookandfeel: true } });

	t.after(() => page.close());

	await launch(page);
	await assertIcon(page, 'windows-3');

	// the title bar keeps the plain control box of Windows 3.1: the icon is for the taskbar only
	assert.equal(await page.eval("$('.iframe[data-lookandfeel-key=\"WordCraft\"]').window('option', 'icons.main')"), '', 'the title bar has no app icon');
});

test('a window opened under Windows 95 has the icon on its taskbar button, under every theme and when the theme changes', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	await launch(page);
	await assertIcon(page, 'windows-95');

	for (const theme of ['windows-98', 'windows-me', 'basic', 'windows-3']) {
		await t.test('the room the icon has under ' + theme, async () => {
			await page.useTheme(theme);
			await assertIcon(page, theme);
		});
	}

	await t.test('the icon stays when the theme is changed to Windows 3.1 and back with the Themes menu', async () => {
		await page.useTheme('windows-95');
		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 3.1');
		await page.waitFor("$('html').hasClass('theme-windows-3')");
		await page.settle();
		await assertIcon(page, 'changed to Windows 3.1');

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 95');
		await page.waitFor("$('html').hasClass('theme-windows-95')");
		await page.settle();
		await assertIcon(page, 'changed back to Windows 95');
	});
});
