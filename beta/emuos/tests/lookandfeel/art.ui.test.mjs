import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The art of the Windows Me wallpaper and of the boot screens follows Look and feel mode: EmuOS's own without it, the Windows logo with it. The class that says so
// (lookandfeel-on on the html element) is checked here together with what the style sheets draw for it; the page script that sets it before start-up is run
// against a stand-in browser in art.test.mjs.
const wallpaper = (page) => page.eval("getComputedStyle($('.emuos-desktop')[0]).backgroundImage");
const hasClass = (page) => page.eval("$('html').hasClass('lookandfeel-on')");

// What the style sheets draw on the boot screen of a theme, with the mode on or off: the picture behind (the .emuos-boot element) and the one over it (its container).
// The real boot elements are gone once the page has started, so the rules are asked about stand-ins; the html element gets the class the page script would give it.
const bootArt = (page, theme, on) => page.eval(`(function () {
	var html = document.documentElement;
	var before = html.className;
	var boot = document.createElement('div');
	var container = document.createElement('div');

	boot.className = 'emuos-boot';
	container.className = 'emuos-boot-container';
	boot.appendChild(container);
	document.body.appendChild(boot);
	html.className = 'emuos boot theme-${theme}${on ? ' lookandfeel-on' : ''}';

	var art = { behind: getComputedStyle(boot).backgroundImage, over: getComputedStyle(container).backgroundImage };

	html.className = before;
	document.body.removeChild(boot);

	return art;
}())`);

// Runs a piece of script on the page with the html element in a theme and in a mode, as the page would have it, and puts the classes back; returns what the script returns.
const themed = (page, theme, on, script) => page.eval(`(function () {
	var html = document.documentElement;
	var before = html.className;

	html.className = 'emuos theme-${theme}${on ? ' lookandfeel-on' : ''}';

	try {
		return ${script};
	} finally {
		html.className = before;
	}
}())`);

test('the Windows Me wallpaper and the boot screens draw EmuOS art without Look and feel mode and the Windows logo with it', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-me' } });

	t.after(() => page.close());

	await t.test('wallpaper: EmuOS\'s with the mode off, Windows\' with it on, changed at once by the menu item', async () => {
		assert.equal(await hasClass(page), false);
		assert.match(await wallpaper(page), /wallpapers\/windows-me\/emuos-me-remastered-1920x1080\.png/);

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		assert.equal(await hasClass(page), true);
		assert.match(await wallpaper(page), /wallpapers\/windows-me\/windows-me-remastered-1920x1080\.png/);

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Look and feel mode');
		assert.equal(await hasClass(page), false);
		assert.match(await wallpaper(page), /emuos-me-remastered-1920x1080\.png/);
	});

	await t.test('wallpaper: a page started with the mode on has the class and the Windows wallpaper from the start, and keeps them when the theme is switched', async () => {
		await page.reload({ theme: 'windows-me', lookandfeel: true });
		assert.equal(await hasClass(page), true, 'the class the page script set survives the start of EmuOS');
		assert.match(await wallpaper(page), /windows-me-remastered-1920x1080\.png/);

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 98');
		assert.equal(await hasClass(page), true, 'switching the theme does not drop it');
		assert.equal(await page.eval("$('html').hasClass('theme-windows-98')"), true);
		assert.match(await wallpaper(page), /wallpapers\/windows-98\/windows-98-remastered-1920x1080\.png/, 'the mode is on: the Windows 98 wallpaper');
	});

	await t.test('wallpaper: Windows 98 has the EmuOS wallpaper with the mode off and the Windows 98 wallpaper with it on', async () => {
		const wall = "getComputedStyle($('.emuos-desktop')[0]).backgroundImage";
		const off = await themed(page, 'windows-98', false, wall);
		const on = await themed(page, 'windows-98', true, wall);

		assert.match(off, /wallpapers\/windows-98\/emuos-98-remastered-1920x1080\.png/);
		assert.doesNotMatch(off, /windows-98-remastered/);
		assert.match(on, /wallpapers\/windows-98\/windows-98-remastered-1920x1080\.png/);
		assert.doesNotMatch(on, /emuos-98-remastered/);
	});

	await t.test('boot screens: the overlay and the background of each theme, EmuOS\'s with the mode off and Windows\' with it on', async () => {
		const expected = {
			'windows-95': { off: { behind: /boot\/windows-95\/background\.png/, over: /boot\/emuos-95\/emuos-95-transparent\.png/ }, on: { behind: /boot\/windows-95\/background\.png/, over: /boot\/windows-95\/windows-95-transparent\.png/ } },
			'windows-98': { off: { behind: /boot\/emuos-98\/background\.png/, over: /boot\/emuos-98\/emuos-98-transparent\.png/ }, on: { behind: /boot\/windows-98\/background\.png/, over: /boot\/windows-98\/windows-98-transparent\.png/ } },
			'windows-me': { off: { behind: /boot\/emuos-me\/emuos-me-transparent\.png/, over: /^none$/ }, on: { behind: /boot\/windows-me\/windows-me-transparent\.png/, over: /^none$/ } }
		};

		for (const [theme, modes] of Object.entries(expected)) {
			for (const mode of ['off', 'on']) {
				const art = await bootArt(page, theme, mode === 'on');

				assert.match(art.behind, modes[mode].behind, `${theme}, mode ${mode}: behind`);
				assert.match(art.over, modes[mode].over, `${theme}, mode ${mode}: over`);
			}
		}
	});

	await t.test('boot screens: Windows 3.1 has an EmuOS card and the Microsoft Windows card with the mode on, Windows 7 has no EmuOS art', async () => {
		const off = await bootArt(page, 'windows-3', false);
		const on = await bootArt(page, 'windows-3', true);

		assert.match(off.behind, /boot\/emuos-3\/emuos-31\.png/);
		assert.match(on.behind, /boot\/windows-3\/win31\.png/);
		assert.deepEqual(await bootArt(page, 'windows-7', false), await bootArt(page, 'windows-7', true), 'windows-7');
	});

	await t.test('Start button: the EmuOS logo with the mode off, the Windows flag with it on, on every theme that has the button', async () => {
		for (const theme of ['windows-3', 'windows-95', 'windows-98', 'windows-me']) {
			const off = await themed(page, theme, false, "getComputedStyle(document.querySelector('.emuos-taskbar-start-button .ui-button-icon')).backgroundImage");
			const on = await themed(page, theme, true, "getComputedStyle(document.querySelector('.emuos-taskbar-start-button .ui-button-icon')).backgroundImage");

			assert.match(off, /icons\/emuos\/start\.png/, `${theme}, mode off`);
			assert.match(on, /icons\/windows-9x\/start\.png/, `${theme}, mode on`);
		}
	});

	await t.test('Start menu banner: "EmuOS" with the number of the theme with the mode off, the Windows banner with it on', async () => {
		const banner = "(function () { var menu = document.createElement('ul'); menu.className = 'emuos-start-menu'; menu.setAttribute('data-menu-type', 'start'); document.body.appendChild(menu); var image = getComputedStyle(menu, '::before').backgroundImage; document.body.removeChild(menu); return image; }())";
		const expected = { 'windows-95': ['start-95', 'windows-95/win95start'], 'windows-98': ['start-98', 'windows-98/win98start'], 'windows-me': ['start-me', 'windows-me/winmestart'] };

		for (const [theme, [emuos, windows]] of Object.entries(expected)) {
			assert.match(await themed(page, theme, false, banner), new RegExp(`themes/emuos/${emuos}\\.png`), `${theme}, mode off`);
			assert.match(await themed(page, theme, true, banner), new RegExp(`themes/${windows}\\.png`), `${theme}, mode on: the banner of that Windows`);
		}
	});

	await t.test('Windows 3.1 wallpaper: the EmuOS logo over the bricks with the mode off, the Windows flag with it on', async () => {
		const wall = "getComputedStyle($('.emuos-desktop')[0]).backgroundImage";
		const off = await themed(page, 'windows-3', false, wall);
		const on = await themed(page, 'windows-3', true, wall);

		assert.match(off, /wallpapers\/windows-3x\/emuos-logo\.png/);
		assert.doesNotMatch(off, /winlogo\.svg/);
		assert.match(on, /wallpapers\/windows-3x\/winlogo\.svg/);
		assert.doesNotMatch(on, /emuos-logo\.png/);

		for (const image of [off, on]) {
			assert.match(image, /windows-3x\/castle\.bmp/, 'the bricks are under the logo in both modes');
		}
	});
});

// emupedia-logo.svg is the page's icon (index.html names it as the image/svg+xml icon, which browsers prefer to the .png and .ico ones) and the logo of the README. It has to
// be a real vector drawing of the 2025 logo, made by scripts/make-emuos-logo-svg.mjs (straight edges, circular arcs and gradients, with the colours of the picture; art.test.mjs
// looks at how it is drawn). Chrome draws it next to the picture it was drawn from, over white at 256 px: measured, it differs from it by 3.4 of 255 on average (the soft shadow
// and the blur of the picture are not in the drawing, and the drawing is symmetric where the picture is off by a few px: moved seams and corners, balls of one size, one hub circle;
// before that it was 2.3), the old vector logo (a sun with a thick black outline) by much more and with a hundred dark pixels or more.
test('emupedia-logo.svg draws the 2025 logo, as Chrome renders it next to the picture it was drawn from', async (t) => {
	const page = await startPage();

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var load = function (src) {
			return new Promise(function (resolve, reject) {
				var image = new Image();

				image.onload = function () { resolve(image); };
				image.onerror = function () { reject(new Error('cannot load ' + src)); };
				image.src = src;
			});
		};
		var draw = function (image) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 256;

			var context = canvas.getContext('2d');

			context.fillStyle = '#ffffff';
			context.fillRect(0, 0, 256, 256);
			context.drawImage(image, 0, 0, 256, 256);

			return context.getImageData(0, 0, 256, 256).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var svg = draw(await load(folder + 'emupedia-logo.svg'));
		var png = draw(await load(folder + 'emupeda-2025-logo-v2-optimized.png'));
		var sum = 0;
		var dark = 0;

		for (var i = 0; i < svg.length; i += 4) {
			sum += (Math.abs(svg[i] - png[i]) + Math.abs(svg[i + 1] - png[i + 1]) + Math.abs(svg[i + 2] - png[i + 2])) / 3;

			if (svg[i] < 90 && svg[i + 1] < 90 && svg[i + 2] < 90) {
				dark++;
			}
		}

		return { difference: sum / (svg.length / 4), dark: dark };
	}())`);

	assert.ok(result.difference < 4.5,`Chrome draws emupedia-logo.svg ${result.difference.toFixed(1)} of 255 away from the 2025 logo on average, it is another picture`);
	assert.ok(result.dark < 20, `${result.dark} dark pixels in emupedia-logo.svg, the outline of the old logo`);
});
