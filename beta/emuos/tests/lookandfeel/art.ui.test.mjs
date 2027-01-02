import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPage } from './harness.mjs';

const emuosFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// The tests of the logo DRAFTS (the picture drawn from the 2025 PNG, emupedia-logo-v0.svg, compared with that PNG) are not part of a normal run: the page ships emupedia-logo.svg (a copy of v2) and no page loads a draft, only
// scripts/make-emuos-logo-svg.mjs and a README name them. They run with `run.mjs --drafts`, and by themselves when a draft or that script changes.
const draftTest = process.env.LOOKANDFEEL_DRAFTS ? test : test.skip;

// (the tests of the logo pictures further down need a browser, not the page: they start an empty one)
// The art of the Windows Me wallpaper and of the boot screens follows Look and feel mode: EmuOS's own without it, the Windows logo with it. The class that says so
// (lookandfeel-on on the html element) is checked here together with what the style sheets draw for it; the page script that sets it before start-up is run
// against a stand-in browser in art.test.mjs.
const wallpaper = (page) => page.eval("getComputedStyle($('.emuos-desktop')[0]).backgroundImage");
const hasClass = (page) => page.eval("$('html').hasClass('lookandfeel-on')");

// What the style sheets draw on the boot screen of a theme, with the mode on or off: the picture behind (the .emuos-boot element) and the one over it (its container).
// The real boot elements are gone once the page has started, so the rules are asked about stand-ins; the html element gets the class the page script would give it.
const bootArt = (page, theme, on, extra = '', wide = 1680) => page.eval(`(function () {
	var html = document.documentElement;
	var before = html.className;
	var boot = document.createElement('div');
	var container = document.createElement('div');

	boot.className = 'emuos-boot';
	container.className = 'emuos-boot-container';
	boot.appendChild(container);
	document.body.appendChild(boot);
	html.className = 'emuos boot theme-${theme}${on ? ' lookandfeel-on' : ''}${extra}';

	var pseudo = function (el, which) { return getComputedStyle(el, which).backgroundImage; };
	var box = container.getBoundingClientRect();
	var bar = getComputedStyle(container, '::after');
	// the bar of a remastered screen, in the pixels of the screen it was drawn after: 1680x1050, Vista's 640x480
	var inPicture = function (value) { return Math.round(parseFloat(value) * ${wide} / box.width); };
	var art = { stage: (box.width / box.height).toFixed(2), middle: [Math.round(box.left + box.width / 2 - innerWidth / 2), Math.round(box.top + box.height / 2 - innerHeight / 2)], bar: [inPicture(bar.left), inPicture(bar.top), inPicture(bar.width), inPicture(bar.height)], animation: bar.animationName, behind: getComputedStyle(boot).backgroundImage, over: getComputedStyle(container).backgroundImage, moving: pseudo(container, '::before'), logo: pseudo(boot, '::before'), words: pseudo(boot, '::after'), timing: bar.animationDuration + ' ' + bar.animationTimingFunction, line: getComputedStyle(container, '::before').content };

	html.className = before;
	document.body.removeChild(boot);

	return art;
}())`);

// Runs a piece of script on the page with the html element in a theme and in a mode, as the page would have it, and puts the classes back; returns what the script returns.
const themed = (page, theme, on, script, extra = '') => page.eval(`(function () {
	var html = document.documentElement;
	var before = html.className;

	html.className = 'emuos theme-${theme}${on ? ' lookandfeel-on' : ''}${extra}';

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

	await t.test('wallpaper: Windows 2000 has the EmuOS logo on blue with the mode off and the Windows 2000 Professional picture with it on, held by its top right corner, where its logo is, so that a wide screen does not cut the logo off', async () => {
		const wall = "(function () { var style = getComputedStyle($('.emuos-desktop')[0]); return [style.backgroundImage, style.backgroundPosition, style.backgroundSize, style.backgroundColor]; }())";
		const [offImage, offPosition] = await themed(page, 'windows-2000', false, wall);
		const [image, position, size, colour] = await themed(page, 'windows-2000', true, wall);

		assert.match(offImage, /wallpapers\/windows-3x\/emuos-logo\.png/);
		assert.equal(offPosition, '50% 50%');
		assert.match(image, /wallpapers\/windows-2000\/windows-2000\.png/);
		assert.deepEqual([position, size, colour], ['100% 0%', 'cover', 'rgb(58, 110, 165)']);
	});

	await t.test('wallpaper: Windows XP has a photograph of a green hill with the mode off, EmuOS\'s answer to Bliss, with no logo on it as Bliss has none, also at Christmas; and Bliss with the mode on', async () => {
		const wall = "getComputedStyle($('.emuos-desktop')[0]).backgroundImage";

		for (const extra of ['', ' emuos-xmas-logo']) {
			const off = await themed(page, 'windows-xp', false, wall, extra);

			assert.match(off, /wallpapers\/windows-xp\/emuos-scotland\.jpg/);
			assert.doesNotMatch(off, /emupedia-logo/, 'no logo' + extra);
		}

		assert.match(await themed(page, 'windows-xp', true, wall), /wallpapers\/windows-xp\/bliss\.jpg/);
		assert.doesNotMatch(await themed(page, 'windows-xp', true, wall), /scotland/);
	});

	await t.test('wallpaper: Windows Vista has EmuOS\'s aurora under the logo with the mode off, and the aurora of its first-run screens with it on, also at Christmas', async () => {
		const wall = "(function () { var style = getComputedStyle($('.emuos-desktop')[0]); return [style.backgroundImage, style.backgroundPosition, style.backgroundSize]; }())";

		assert.match((await themed(page, 'windows-vista', false, wall))[0], /emupedia-logo\.svg.*windows-vista\/aurora\.svg/);

		for (const extra of ['', ' emuos-xmas-logo']) {
			const [image, position, size] = await themed(page, 'windows-vista', true, wall, extra);

			assert.match(image, /^url\("[^"]*wallpapers\/windows-vista\/windows-vista\.jpg"\)$/, 'that picture and nothing over it' + extra);
			assert.deepEqual([position, size], ['50% 50%', 'cover']);
		}

		assert.equal(await page.eval("(async function () { var image = new Image(); image.src = 'assets/images/themes/wallpapers/windows-vista/windows-vista.jpg'; await image.decode(); return image.naturalWidth + 'x' + image.naturalHeight; }())"), '800x600');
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

	await t.test('boot screens: Windows 3.1 has an EmuOS card and the Microsoft Windows card with the mode on, Windows 7 animates the Windows flag only with the mode on', async () => {
		const off = await bootArt(page, 'windows-3', false);
		const on = await bootArt(page, 'windows-3', true);

		assert.match(off.behind, /boot\/emuos-3\/emuos-31-remastered\.png/);
		assert.match(on.behind, /boot\/windows-3\/win31-remastered\.png/);
		assert.match((await bootArt(page, 'windows-7', true)).moving, /boot\/windows-7\/boot-transparent\.png/);
		assert.match((await bootArt(page, 'windows-7', false)).moving, /logos\/emupedia\/emupedia-logo\.svg/);
	});

	// The flag of Windows 7 is a strip of 105 frames of 200x200 that slides behind a box of one frame. That box is a <table> in the page, which the plain stand-ins of
	// bootArt are not, and a table grows with what is in it instead of cutting it off: the boot markup is taken from index.html itself
	await t.test('boot screens: Windows 7 shows one frame of its strip at a time, with no box of another colour around it', async () => {
		const shown = await page.eval(`(async function () {
			var html = document.documentElement;
			var before = html.className;
			var text = await (await fetch('index.html')).text();
			var boot = document.importNode(new DOMParser().parseFromString(text, 'text/html').querySelector('.emuos-boot'), true);

			document.body.appendChild(boot);
			html.className = 'emuos boot theme-windows-7 lookandfeel-on';

			var container = boot.querySelector('.emuos-boot-container');
			var box = container.getBoundingClientRect();
			var strip = getComputedStyle(container, '::before');
			var shown = { box: [box.width, box.height], strip: [parseFloat(strip.width), parseFloat(strip.height)], timing: strip.animationTimingFunction, behind: getComputedStyle(boot).backgroundColor, screen: getComputedStyle(document.body).backgroundColor };

			html.className = before;
			document.body.removeChild(boot);

			return shown;
		}())`);

		assert.deepEqual(shown, { box: [200, 200], strip: [200, 21000], timing: 'steps(105)', behind: 'rgb(0, 0, 0)', screen: 'rgb(0, 0, 0)' });
	});

	// The bars of 2000 and XP are made of blocks, drawn by the style sheet over a picture shown at any size: each block has to cover whole dots of the screen, or some come out
	// a dot wider than others. XP's are those of its boot screen at 640x480: 6x9 with 2 between them, in bands of three blues, 8 further every 80 ms
	await t.test('boot screens: the blocks of the bars of Windows 2000 and XP are all alike at any size, and XP\'s look and move like its own', async (t) => {
		t.after(() => page.resize(1400, 900));

		// where each bar is in its 1680x1050 picture (left, right, a row through the blocks), its ground, and the moment it is held at
		const bars = {
			'windows-2000': { from: 739, to: 1096, row: 965, ground: '#ffffff', delay: 5.08 },
			'windows-xp': { from: 756, to: 918, row: 687, ground: '#000000', delay: 0.76 }
		};

		// (the third window is lower than its picture is wide: the picture is centred on half a dot. Screens that show everything larger are not tried here: the
		// emulation of them in the test browser places a box on whole pixels of the page, not on dots of the screen, which a browser on such a screen does)
		for (const [width, height] of [[1400, 900], [1023, 832], [1301, 700]]) {
			await page.resize(width, height);

			for (const [theme, bar] of Object.entries(bars)) {
				const where = `${theme} at ${width}x${height}`;

				await page.eval(`(async function () {
					var text = await (await fetch('index.html')).text();
					var boot = document.importNode(new DOMParser().parseFromString(text, 'text/html').querySelector('.emuos-boot'), true);
					var style = document.createElement('style');

					boot.id = 'boot-under-test';
					style.id = 'boot-under-test-style';
					// on top of the desktop, a plain ground in place of its picture (the harness loads no boot pictures), the bar held at one moment
					style.textContent = '#boot-under-test{position:fixed!important;z-index:2147483647!important}' +
						'#boot-under-test .emuos-boot-container{background:${bar.ground}!important}' +
						'#boot-under-test .emuos-boot-container::after{animation-play-state:paused!important;animation-delay:-${bar.delay}s!important}';
					window.classBefore = document.documentElement.className;
					document.documentElement.className = 'emuos boot theme-${theme} lookandfeel-on';
					document.head.appendChild(style);
					document.body.appendChild(boot);
				}())`);
				await page.settle();

				const shot = await page.screenshotData();
				const seen = await page.eval(`(async function (b64) {
					var picture = new Image();

					picture.src = 'data:image/png;base64,' + b64;
					await picture.decode();

					var canvas = document.createElement('canvas');

					canvas.width = picture.width;
					canvas.height = picture.height;

					var pen = canvas.getContext('2d', { willReadFrequently: true });

					pen.drawImage(picture, 0, 0);

					var container = document.querySelector('#boot-under-test .emuos-boot-container');
					var box = container.getBoundingClientRect();
					var dots = picture.width / innerWidth;
					var x = function (at) { return Math.round((box.left + at / 1680 * box.width) * dots); };
					var y = Math.round((box.top + ${bar.row} / 1050 * box.height) * dots);
					var ground = pen.getImageData(x(${bar.from}) - 4, y, 1, 1).data;
					var lit = function (data, i) { return Math.abs(data[i] - ground[i % 4]) + Math.abs(data[i + 1] - ground[1]) + Math.abs(data[i + 2] - ground[2]) > 40; };
					var left = x(${bar.from}) - 2;
					var line = pen.getImageData(left, y, x(${bar.to}) + 2 - left, 1).data;
					var runs = [];

					for (var i = 0; i < line.length / 4; i++) {
						if (Math.abs(line[i * 4] - ground[0]) + Math.abs(line[i * 4 + 1] - ground[1]) + Math.abs(line[i * 4 + 2] - ground[2]) > 40) {
							if (runs.length && runs[runs.length - 1].end === i) {
								runs[runs.length - 1].end = i + 1;
							} else {
								runs.push({ start: i, end: i + 1 });
							}
						}
					}

					// the column through the middle of the first block, from the top of it to the bottom: the rows more than half lit (the block need not start and end on a whole
					// dot, so a row more at either end may be faintly lit, the same in all three)
					var column = [];

					if (runs.length) {
						var middle = left + Math.floor((runs[0].start + runs[0].end) / 2);
						var tall = pen.getImageData(middle, y - 30, 1, 60).data;

						for (var j = 0; j < 60; j++) {
							if (tall[j * 4 + 2] > 140) {
								column.push([tall[j * 4], tall[j * 4 + 1], tall[j * 4 + 2]]);
							}
						}
					}

					var style = getComputedStyle(container, '::after');

					return { widths: runs.map(function (r) { return r.end - r.start; }), gaps: runs.slice(1).map(function (r, n) { return r.start - runs[n].end; }), column: column, timing: style.animationDuration + ' ' + style.animationTimingFunction };
				}(${JSON.stringify(shot)}))`);

				await page.eval("(function () { document.getElementById('boot-under-test').remove(); document.getElementById('boot-under-test-style').remove(); document.documentElement.className = window.classBefore; }())");

				assert.equal(new Set(seen.widths).size, 1, `${where}: the blocks are ${seen.widths.join(' ')} dots wide`);
				assert.equal(new Set(seen.gaps).size, 1, `${where}: the gaps are ${seen.gaps.join(' ')} dots wide`);

				if (theme === 'windows-2000') {
					assert.ok(seen.widths.length >= 25, `${where}: ${seen.widths.length} blocks of a bar that is five sixths full`);
					continue;
				}

				const [wide, tall] = [seen.widths[0], seen.column.length];
				// of the three blues the dark one has the least red, the light one the most
				const red = seen.column.map((colour) => colour[0]);

				assert.equal(seen.widths.length, 3, `${where}: three blocks`);
				assert.ok(wide / seen.gaps[0] >= 2 && wide / seen.gaps[0] <= 4, `${where}: blocks of ${wide} with gaps of ${seen.gaps[0]}, XP's are 6 and 2`);
				assert.ok(Math.abs(tall / wide - 1.5) <= 0.25, `${where}: a block of ${wide}x${tall}, XP's is 6x9`);
				assert.ok(red[0] < 90 && red[tall - 1] < 90, `${where}: dark blue at the top and the bottom, not ${JSON.stringify(seen.column)}`);
				assert.ok(Math.max(...red.slice(0, Math.ceil(tall / 2))) > 110, `${where}: light blue in the upper half, not ${JSON.stringify(seen.column)}`);
				assert.equal(seen.timing, '1.44s steps(18)', `${where}: 18 steps of 80 ms`);
			}
		}
	});

	await t.test('boot screens: Windows 2000 and XP show their remastered screens, EmuOS\'s with the mode off and Windows\' with it on, the moving bar in the place the picture has for it', async () => {
		for (const [theme, folder, bar] of [['windows-2000', '2000', [739, 956, 357, 18]], ['windows-xp', 'xp', [757, 681, 161, 12]]]) {
			const off = await bootArt(page, theme, false);
			const on = await bootArt(page, theme, true);

			assert.match(off.over, new RegExp('boot/emuos-' + folder + '/emuos-' + folder + '-remastered\\.png'), theme + ', mode off');
			assert.match(on.over, new RegExp('boot/windows-' + folder + '/windows-' + folder + '-remastered\\.png'), theme + ', mode on');
			assert.equal(on.stage, '1.60', theme + ': the picture keeps its shape');
			assert.deepEqual(on.middle, [0, 0], theme + ': in the middle of the screen');
			assert.notEqual(on.animation, 'none', theme + ': the bar moves');
			assert.ok(on.bar.every((value, i) => Math.abs(value - bar[i]) <= 2), theme + ': the bar is at ' + on.bar + ', the picture has its place at ' + bar);
		}
	});

	// Vista had no logo: a bar of six stripes that stepped along a frame, and a line under it
	await t.test('boot screens: Windows Vista has its bar and its line where its 640x480 screen had them, the stripes stepping as they did, EmuOS\'s line with the mode off', async () => {
		for (const [on, line] of [[false, '"© Emupedia"'], [true, '"© Microsoft Corporation"']]) {
			const art = await bootArt(page, 'windows-vista', on, '', 640);

			assert.equal(art.stage, '1.33', 'the screen keeps its shape');
			assert.deepEqual(art.middle, [0, 0], 'in the middle of the window');
			assert.match(art.over, /^url\("data:image\/svg\+xml/, 'the frame of the bar');
			assert.ok(art.bar.every((value, i) => Math.abs(value - [258, 354, 120, 9][i]) <= 1), 'the stripes run at ' + art.bar);
			assert.equal(art.timing, '1.8s steps(18)', 'a step each tenth of a second');
			assert.equal(art.line, line, 'mode ' + (on ? 'on' : 'off'));
		}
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

// The Christmas logo: with the class emuos-xmas-logo on the html element (the page script sets it before the boot screen is drawn, EmuOS keeps it, Seasons.logo has the rule, see
// art.test.mjs and seasons.test.mjs) every picture that has the logo is its twin with the Santa hat (the name ends in -xmas), and the About dialog shows emupedia-logo-xmas.svg.
// With Look and feel mode on the art is Windows', which has no Emupedia logo, and is left as it is. Every picture the style sheets name is a file.
test('the Christmas logo: with emuos-xmas-logo the boot screens, wallpapers, Start button and About dialog draw the Christmas pictures: the Emupedia logo with the hat with Look and feel mode off, the Windows logo with the hat with it on', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-me' } });
	const XMAS = ' emuos-xmas-logo';
	const urls = new Set();

	t.after(() => page.close());

	const note = (value) => { for (const match of String(value).matchAll(/url\("([^"]+)"\)/g)) { urls.add(match[1]); } return value; };

	await t.test('boot screens: the Christmas card, overlays and Me screen with the mode off, the Windows ones with the hat with it on', async () => {
		const christmas = { 'windows-3': ['behind', /boot\/emuos-3\/emuos-31-remastered-xmas\.png/], 'windows-95': ['over', /boot\/emuos-95\/emuos-95-transparent-xmas\.png/], 'windows-98': ['over', /boot\/emuos-98\/emuos-98-transparent-xmas\.png/], 'windows-me': ['behind', /boot\/emuos-me\/emuos-me-transparent-xmas\.png/] };

		const windows = { 'windows-3': ['behind', /boot\/windows-3\/win31-remastered-xmas\.png/], 'windows-95': ['over', /boot\/windows-95\/windows-95-transparent-xmas\.png/], 'windows-98': ['over', /boot\/windows-98\/windows-98-transparent-xmas\.png/], 'windows-me': ['behind', /boot\/windows-me\/windows-me-transparent-xmas\.png/] };

		for (const [theme, [layer, pattern]] of Object.entries(christmas)) {
			const off = await bootArt(page, theme, false, XMAS);
			const on = await bootArt(page, theme, true, XMAS);

			assert.match(note(off[layer]), pattern, `${theme}, mode off`);
			assert.match(note(on[windows[theme][0]]), windows[theme][1], `${theme}, mode on: the Windows art with the hat`);
			assert.doesNotMatch((await bootArt(page, theme, true))[windows[theme][0]], /xmas/, `${theme}, mode on, without the class: the plain Windows art`);
			assert.doesNotMatch((await bootArt(page, theme, false))[layer], /xmas/, `${theme}: without the class the picture is the plain one`);
		}

		assert.match(note((await bootArt(page, 'windows-7', false, XMAS)).moving), /emupedia-logo-xmas\.svg/, 'windows-7, mode off: the Christmas logo');
		assert.doesNotMatch((await bootArt(page, 'windows-7', true, XMAS)).moving, /xmas/, 'windows-7, mode on: the flag that turns has no hat');

		for (const [theme, folder] of [['windows-2000', '2000'], ['windows-xp', 'xp']]) {
			assert.match(note((await bootArt(page, theme, false, XMAS)).over), new RegExp('boot/emuos-' + folder + '/emuos-' + folder + '-remastered-xmas\\.png'), theme + ', mode off');
			assert.match(note((await bootArt(page, theme, true, XMAS)).over), new RegExp('boot/windows-' + folder + '/windows-' + folder + '-remastered-xmas\\.png'), theme + ', mode on: the Windows screen with the hat');
		}
	});

	await t.test('wallpapers: the Christmas ones of Windows 3.1, 98, Me and 2000 with the mode off, the Windows ones with the hat with it on (Windows 95 has clouds, no logo)', async () => {
		const wall = "getComputedStyle($('.emuos-desktop')[0]).backgroundImage";
		const expected = { 'windows-3': /wallpapers\/windows-3x\/emuos-logo-xmas\.png/, 'windows-98': /wallpapers\/windows-98\/emuos-98-remastered-xmas-1920x1080\.png/, 'windows-me': /wallpapers\/windows-me\/emuos-me-remastered-xmas-1920x1080\.png/, 'windows-2000': /wallpapers\/windows-3x\/emuos-logo-xmas\.png/ };

		const windows = { 'windows-3': /wallpapers\/windows-3x\/winlogo-xmas\.svg/, 'windows-98': /wallpapers\/windows-98\/windows-98-remastered-xmas-1920x1080\.png/, 'windows-me': /wallpapers\/windows-me\/windows-me-remastered-xmas-1920x1080\.png/, 'windows-2000': /wallpapers\/windows-2000\/windows-2000-xmas\.png/ };

		for (const [theme, pattern] of Object.entries(expected)) {
			assert.match(note(await themed(page, theme, false, wall, XMAS)), pattern, theme);
			assert.match(note(await themed(page, theme, true, wall, XMAS)), windows[theme], `${theme}, mode on: the Windows wallpaper with the hat`);
			assert.doesNotMatch(await themed(page, theme, true, wall), /xmas/, `${theme}, mode on, without the class`);
			assert.doesNotMatch(await themed(page, theme, false, wall), /xmas/, `${theme}, without the class`);
		}

		assert.match(await themed(page, 'windows-3', false, wall, XMAS), /windows-3x\/castle\.bmp/, 'the bricks are under the Christmas logo too');
		assert.match(await themed(page, 'windows-3', true, wall, XMAS), /windows-3x\/castle\.bmp/, 'and under the Windows flag with the hat');
		assert.doesNotMatch(await themed(page, 'windows-95', true, wall, XMAS), /xmas/, 'the clouds of Windows 95 have no logo to put a hat on');
	});

	await t.test('Windows XP, Vista and 7 at Christmas: the hat on their Start buttons, and with the mode off the Emupedia logo with the hat on the desktops of Vista and 7 (XP has a plain photograph)', async () => {
		const button = "getComputedStyle(document.querySelector('.emuos-taskbar-start-button'), '::before').backgroundImage";
		const wall = "getComputedStyle($('.emuos-desktop')[0]).backgroundImage";

		for (const [theme, windows] of [['windows-xp', /windows-xp\/start-word-xmas\.png/], ['windows-vista', /windows-vista\/orb-normal-xmas\.png/], ['windows-7', /windows-7\/orb-100-pm-xmas\.png/]]) {
			assert.match(note(await themed(page, theme, false, button, XMAS)), /icons\/emuos\/start-xmas\.png/, theme + ', mode off');
			assert.match(note(await themed(page, theme, true, button, XMAS)), windows, theme + ', mode on');
			assert.doesNotMatch(await themed(page, theme, true, button), /xmas/, theme + ', without the class');

			if (theme === 'windows-xp') {
				assert.doesNotMatch(note(await themed(page, theme, false, wall, XMAS)), /emupedia-logo/, theme + ', desktop, mode off: a photograph has no logo');
			} else {
				assert.match(note(await themed(page, theme, false, wall, XMAS)), /emupedia-logo-xmas\.svg/, theme + ', desktop, mode off');
			}
		}
	});

	await t.test('Start button: the Christmas logo on every theme that has the button with the mode off, the Windows flag with the hat with it on', async () => {
		const icon = "getComputedStyle(document.querySelector('.emuos-taskbar-start-button .ui-button-icon')).backgroundImage";

		for (const theme of ['windows-3', 'windows-95', 'windows-98', 'windows-me']) {
			assert.match(note(await themed(page, theme, false, icon, XMAS)), /icons\/emuos\/start-xmas\.png/, `${theme}, mode off`);
			assert.match(note(await themed(page, theme, true, icon, XMAS)), /icons\/windows-9x\/start-xmas\.png/, `${theme}, mode on`);
			assert.match(await themed(page, theme, true, icon), /icons\/windows-9x\/start\.png/, `${theme}, mode on, without the class`);
			assert.match(await themed(page, theme, false, icon), /icons\/emuos\/start\.png/, `${theme}, without the class`);
		}
	});

	await t.test('About dialog: emupedia-logo.svg, and emupedia-logo-xmas.svg with the class, in the logo, the banner and the head of the flat layout', async () => {
		const about = (name, pseudo) => `(function () { var box = document.createElement('div'); box.className = '${name}'; document.body.appendChild(box); var image = getComputedStyle(box${pseudo ? ", '::before'" : ''}).backgroundImage; document.body.removeChild(box); return image; }())`;

		for (const [name, pseudo] of [['emuos-about-logo', false], ['emuos-about-banner', true], ['emuos-about-flat', true]]) {
			assert.match(note(await themed(page, 'windows-98', false, about(name, pseudo), XMAS)), /logos\/emupedia\/emupedia-logo-xmas\.svg/, `${name}: the Christmas logo`);
			assert.match(note(await themed(page, 'windows-98', false, about(name, pseudo))), /logos\/emupedia\/emupedia-logo\.svg/, `${name}: the plain logo`);
			assert.doesNotMatch(await themed(page, 'windows-98', true, about(name, pseudo), XMAS), /xmas/, `${name}, mode on`);
		}
	});

	await t.test('every picture that these style sheets name is a file', async () => {
		assert.ok(urls.size >= 10, `${urls.size} pictures seen`);

		// (looked up in the folder: the test browser does not load the boot pictures, see harness.mjs)
		for (const url of urls) {
			assert.ok(fs.existsSync(path.join(emuosFolder, new URL(url).pathname.replace(/^\/beta\/emuos\//, ''))), url);
		}
	});
});

// emupedia-logo.svg is the page's icon (index.html names it as the image/svg+xml icon, which browsers prefer to the .png and .ico ones) and the logo of the README. It has to
// be a real vector drawing of the 2025 logo, made by scripts/make-emuos-logo-svg.mjs (straight edges, circular arcs and gradients, with the colours of the picture; art.test.mjs
// looks at how it is drawn). Chrome draws it next to the picture it was drawn from, over white at 256 px: measured, it differs from it by 3.3 of 255 on average (the soft shadow
// and the blur of the picture are not in the drawing, and the drawing is symmetric where the picture is off by a few px: moved seams and corners, balls of one size, one hub circle;
// before that it was 2.3), the old vector logo (a sun with a thick black outline) by much more and with a hundred dark pixels or more.
draftTest('emupedia-logo-v0.svg draws the 2025 logo, as Chrome renders it next to the picture it was drawn from', async (t) => {
	const page = await startPage({ blank: true });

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
		var draw = function (image, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 256;

			var context = canvas.getContext('2d');

			context.fillStyle = '#ffffff';
			context.fillRect(0, 0, 256, 256);
			context.drawImage(image, shift[0] / 4, shift[1] / 4, 256, 256);

			return context.getImageData(0, 0, 256, 256).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		// the drawing is moved to the middle of its canvas by the viewBox (its coordinates are those of the picture): drawn back by as much, it lies on the picture
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var svg = draw(await load(folder + 'new/emupedia-logo-v0.svg'), [Number(box[1]), Number(box[2])]);
		var png = draw(await load(folder + 'old-2025/emupeda-2025-logo-v2-optimized.png'), [0, 0]);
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

// The logo sits in the middle of its canvas (reported, with a screenshot of the file in a viewer: "center the whole logo inside the canvas"). The drawing keeps the coordinates of the
// picture it was made from, in which the spike at the top lies 14 px from the edge and the spikes at the bottom 116 px from it, so it hung at the top of the canvas. The margins round
// the ink, as Chrome draws it on a 1024 canvas (a pixel counts when it is more than 15 percent opaque), are the same on the left and the right and above and below, to 2 px.
test('emupedia-logo.svg has its ink in the middle of its canvas: the same margin on the left and the right, and above and below', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();
		var image = new Image();

		image.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));

		await image.decode();

		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 1024;

		var context = canvas.getContext('2d');

		context.drawImage(image, 0, 0, 1024, 1024);

		var data = context.getImageData(0, 0, 1024, 1024).data;
		var left = 1024;
		var right = -1;
		var top = 1024;
		var bottom = -1;

		for (var y = 0; y < 1024; y++) {
			for (var x = 0; x < 1024; x++) {
				if (data[(y * 1024 + x) * 4 + 3] > 40) {
					left = Math.min(left, x);
					right = Math.max(right, x);
					top = Math.min(top, y);
					bottom = Math.max(bottom, y);
				}
			}
		}

		return { left: left, right: 1023 - right, top: top, bottom: 1023 - bottom };
	}())`);

	assert.ok(result.left > 0 && result.top > 0, `the ink touches the edge of the canvas: ${JSON.stringify(result)}`);
	assert.ok(Math.abs(result.left - result.right) <= 2, `the margin is ${result.left} px on the left and ${result.right} px on the right`);
	assert.ok(Math.abs(result.top - result.bottom) <= 2, `the margin is ${result.top} px above and ${result.bottom} px below`);
});

// The pictures of the logo (emupedia-logo-<size>.png, the favicon and the touch icon) are emupedia-logo.svg as Chrome draws it (scripts/make-emuos-web-icons.mjs): the ink 96 percent of the
// width of the 1024 picture, in the middle, on nothing. The drawing is put over the picture at the zoom and the place that the ink of the picture gives it, and the two may not differ by 1.5 of
// 255 or more on average, over white (the picture of another logo, such as the 2025 drawing, differs by 8 or more).
test('emupedia-logo-1024.png is emupedia-logo.svg as Chrome draws it: the ink 96 percent of the width, in the middle, with the same shapes and colours', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var folder = 'assets/images/logos/emupedia/';
		var load = function (src) {
			return new Promise(function (resolve, reject) {
				var image = new Image();

				image.onload = function () { resolve(image); };
				image.onerror = function () { reject(new Error('cannot load ' + src)); };
				image.src = src;
			});
		};
		var draw = function (image, size, left, top, shown, background) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = size;

			var context = canvas.getContext('2d');

			if (background) {
				context.fillStyle = background;
				context.fillRect(0, 0, size, size);
			}

			context.drawImage(image, left, top, shown, shown);

			return context.getImageData(0, 0, size, size).data;
		};
		// the box of the pixels that are not all but clear
		var ink = function (data, size) {
			var box = { x0: size, y0: size, x1: -1, y1: -1 };

			for (var y = 0; y < size; y++) {
				for (var x = 0; x < size; x++) {
					if (data[(y * size + x) * 4 + 3] >= 8) {
						box = { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x), y1: Math.max(box.y1, y) };
					}
				}
			}

			return box;
		};
		var png = await load(folder + 'emupedia-logo-1024.png');
		var svg = await load(folder + 'emupedia-logo.svg');
		var p = ink(draw(png, 1024, 0, 0, 1024, null), 1024);
		var s = ink(draw(svg, 2048, 0, 0, 2048, null), 2048);
		// the drawing is 1024 units wide, drawn twice as big for its ink; the zoom is the width of the ink in the picture over the width of the ink in the drawing
		var zoom = (p.x1 - p.x0 + 1) / ((s.x1 - s.x0 + 1) / 2);
		var middle = { x: (p.x0 + p.x1 + 1) / 2, y: (p.y0 + p.y1 + 1) / 2 };
		var a = draw(png, 1024, 0, 0, 1024, '#ffffff');
		var b = draw(svg, 1024, middle.x - (s.x0 + s.x1 + 1) / 4 * zoom, middle.y - (s.y0 + s.y1 + 1) / 4 * zoom, 1024 * zoom, '#ffffff');
		var sum = 0;

		for (var i = 0; i < a.length; i += 4) {
			sum += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
		}

		return { inkWidth: p.x1 - p.x0 + 1, middleX: middle.x, middleY: middle.y, diff: sum / (a.length / 4) };
	}())`);

	assert.ok(result.inkWidth >= 0.95 * 1024 && result.inkWidth <= 0.97 * 1024, `the ink is ${result.inkWidth} px of 1024 wide, 96 percent is 983`);
	assert.ok(Math.abs(result.middleX - 512) <= 1.5 && Math.abs(result.middleY - 512) <= 1.5, `the middle of the ink is at ${result.middleX}, ${result.middleY}, not in the middle of the picture`);
	assert.ok(result.diff < 1.5, `the picture differs from emupedia-logo.svg by ${result.diff.toFixed(2)} of 255 on average: it is not made from this drawing (run scripts/make-emuos-web-icons.mjs)`);
});

// Under the bevel of every piece lies a base of one orange, so that nothing lets the page through between two facets. Two stripes that meet exactly on the corner line of the bevel (the
// mitre) are both anti-aliased there, and each lets some of the base through: a hairline of that orange along every corner, and round every face where the last stripes end (reported,
// with three red boxes on the notch of the top left piece: "close small gaps and seams"; 4230 pixels inside the pieces were not the stripes' colour, up to 134 of 255 away). So the
// base is drawn once as it is and once in magenta, and inside the pieces (every pixel within 3 px of it opaque, so the anti-aliased silhouette is left out) the two drawings may
// not differ by 16 of 255 or more (12 percent of the base showing: the stripes' own overlaps leak up to 6 percent in places, which no eye sees).
test('emupedia-logo.svg has no seams: the base under the bevel does not show through between two stripes or between the stripes and the face', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();
		var base = text.match(/<g fill="(#[0-9a-f]{6})">/)[1];
		var raster = async function (source) {
			var image = new Image();

			image.src = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));

			await image.decode();

			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(image, 0, 0, 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var plain = await raster(text);
		var magenta = await raster(text.replace('<g fill="' + base + '">', '<g fill="#ff00ff">'));
		var count = 0;
		var worst = 0;
		var first = [];

		for (var y = 4; y < 1020; y++) {
			for (var x = 4; x < 1020; x++) {
				var i = (y * 1024 + x) * 4;
				var d = (Math.abs(plain[i] - magenta[i]) + Math.abs(plain[i + 1] - magenta[i + 1]) + Math.abs(plain[i + 2] - magenta[i + 2])) / 3;

				if (d < 16) { continue; }

				var inside = true;

				for (var dy = -3; dy <= 3 && inside; dy++) {
					for (var dx = -3; dx <= 3; dx++) {
						if (plain[((y + dy) * 1024 + x + dx) * 4 + 3] < 255) { inside = false; break; }
					}
				}

				if (inside) {
					count++;
					worst = Math.max(worst, d);

					if (first.length < 5) { first.push(x + ',' + y); }
				}
			}
		}

		return { base: base, count: count, worst: worst, first: first };
	}())`);

	assert.equal(result.base, '#ee8300', 'the base under the bevel');
	assert.ok(result.count <= 30, `${result.count} pixels inside the pieces let the base through (up to ${result.worst.toFixed(0)} of 255 away from the stripes), the first at ${result.first.join(' ')}`);
});

// The bevel of the gear pieces has a profile across each edge in the picture (a thin dark rim, a band, a thin pale or bright line where the bevel meets the face, the face) and
// that is what the drawing has to show along its edges (reported: "there is a wrong color and missing border highlights on all elements", with a red box on a brown wedge in the
// left bevel of the top right piece and no pale line along it). The drawing's edges lie a few px off the picture's (the seams are regular, up to 4 px here), and its stripes lie where the picture has them, not
// where its own edge begins, so the profiles are compared from the later of the two outlines, row by row, the same pixels in both, edge by edge, over 60 or so rows: the mean difference of the colours at depths 1 to 17 px, and for the edge that faces the light the pale line (blue
// channel high, 6 to 14 px in; the face and the band have none).
draftTest('emupedia-logo-v0.svg has the bevel profile of the picture across the edges of the gear pieces: its colours, and the pale line along the lit edge', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		// the drawing is moved to the middle of its canvas by the viewBox (its coordinates are those of the picture): drawn back by as much, it lies on the picture
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		// name, scan along x or y, direction, first and last row, where to start scanning
		var probes = [['top right piece, left edge (lit)', 'x', 1, 322, 380, 500], ['top left piece, right edge (away from the light)', 'x', -1, 322, 380, 530], ['bottom right piece, top edge', 'y', 1, 690, 760, 604], ['bottom piece, right edge (away from the light)', 'x', -1, 760, 790, 560]];
		var alpha = function (data, x, y) { return data[(y * 1024 + x) * 4 + 3]; };
		var starts = {};
		var profiles = function (data, probe, own) { // own: read from the place given in starts, row by row (both images from the later of their two outlines: the drawing's stripes lie where the picture has them, not where its own edge begins)
			var rows = {};

			for (var v = probe[3]; v <= probe[4]; v += 2) {
				for (var pos = probe[5], step = 0; step < 60; pos += probe[2], step++) {
					var x = probe[1] === 'x' ? pos : v;
					var y = probe[1] === 'x' ? v : pos;
					var before = probe[1] === 'x' ? alpha(data, pos - probe[2], v) : alpha(data, v, pos - probe[2]);

					if (own ? pos === starts[v] : alpha(data, x, y) >= 200 && before < 120) {
						rows[v] = [];
						if (!own) { starts[v] = pos; }

						for (var j = 0; j < 18; j++) {
							var px = probe[1] === 'x' ? pos + probe[2] * j : v;
							var py = probe[1] === 'x' ? v : pos + probe[2] * j;
							var i = (py * 1024 + px) * 4;

							rows[v].push([data[i], data[i + 1], data[i + 2]]);
						}

						break;
					}
				}
			}

			return rows;
		};
		var out = [];

		probes.forEach(function (probe) {
			starts = {};

			var b = profiles(svg, probe, false);
			var svgStarts = starts;

			starts = {};

			profiles(png, probe, false);

			var later = {};

			Object.keys(svgStarts).forEach(function (v) { if (starts[v] !== undefined) { later[v] = probe[2] > 0 ? Math.max(svgStarts[v], starts[v]) : Math.min(svgStarts[v], starts[v]); } });
			starts = later;

			b = profiles(svg, probe, true);

			var a = profiles(png, probe, true);
			var sum = 0;
			var count = 0;
			var blue = [[], []];

			Object.keys(a).forEach(function (v) {
				if (!b[v]) { return; }

				for (var j = 1; j < 18; j++) {
					for (var c = 0; c < 3; c++) { sum += Math.abs(a[v][j][c] - b[v][j][c]); count++; }
				}

				for (var k = 0; k < 18; k++) { blue[0][k] = (blue[0][k] || 0) + a[v][k][2]; blue[1][k] = (blue[1][k] || 0) + b[v][k][2]; }
			});

			out.push({ name: probe[0], rows: count / 51, difference: sum / count, blue: [0, 1].map(function (w) { return Math.max.apply(null, blue[w].slice(6, 15).map(function (s) { return s * 3 / count * 17; })); }) });
		});

		return out;
	}())`);

	for (const probe of result) {
		assert.ok(probe.rows >= 12, `${probe.name}: ${probe.rows} rows in both the picture and the drawing`);
		assert.ok(probe.difference < 8, `${probe.name}: the bevel of the drawing is ${probe.difference.toFixed(1)} of 255 away from the picture's on average (the colours across the edge), over ${probe.rows} rows`);
	}

	const [lit] = result; // the pale line of the lit edge: the picture's blue channel peaks at 150, a band without the line stays under 20

	assert.ok(lit.blue[0] > 100 && lit.blue[1] > 80, `${lit.name}: the pale line along the bevel (blue ${lit.blue[0].toFixed(0)} in the picture, ${lit.blue[1].toFixed(0)} in the drawing)`);
});

// The thin lines along the foot of a bevel (reported, with seven red boxes: "some edge highlights ... don't seem to have the same intensity"). The picture has a pale line, a pixel
// or two, where the bevel meets the face, and a dark line before it. The drawing had them at 73 percent of the picture's strength in the middle, because a line of a pixel or two is
// blurred when it is measured and again when Chrome draws a stripe of 1 px between two pixels. How much a line stands out is its prominence: the pixel against the mean of the pixels
// two before and two after it, in luminance. Every row and column of both pictures is read the same way: a crossing from clear to opaque, the 20 px in from it, rows of 16 in a
// block averaged (an edge is straight or round, so the profile is the same along a block). Some blocks cannot match whatever the lines are (the drawing's outline lies a few px off
// the picture's there, the seams being regular), so the test does not ask for every line: the middle of the strengths, and how many are far under or over the picture's. (The bottom
// edge of the bar of the "e" is read too since its outline lies 0.7 px lower, where the picture has it, and no longer ends on a half transparent pixel: its pale and dark lines are
// 1.3 to 1.5 times the picture's at x = 576 and 656, where the picture's red line is weaker than at the tip, so 4 more stand out over 125 percent: 22 at most, not 18.)
draftTest('emupedia-logo-v0.svg has the thin lines along the foot of its bevels as strong as the picture\'s, the pale ones and the dark ones', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		var DEPTH = 20;
		var at = function (data, x, y) { return (y * 1024 + x) * 4; };
		// the crossings of one row or column: where an opaque run begins after clear pixels, going the way of the step, with the luminance of the DEPTH pixels from there
		var crossings = function (data, axis, v, step) {
			var found = [];
			var first = step > 0 ? 0 : 1023;

			for (var pos = first + step * 2; pos >= 2 && pos <= 1021 - DEPTH * 0; pos += step) {
				var x = axis === 'x' ? pos : v;
				var y = axis === 'x' ? v : pos;
				var px = axis === 'x' ? pos - step : v;
				var py = axis === 'x' ? v : pos - step;

				if (data[at(data, x, y) + 3] < 200 || data[at(data, px, py) + 3] >= 120) { continue; }

				var lum = [];

				for (var j = 0; j < DEPTH; j++) {
					var qx = axis === 'x' ? pos + step * j : v;
					var qy = axis === 'x' ? v : pos + step * j;

					if (qx < 0 || qx > 1023 || qy < 0 || qy > 1023) { break; }

					var i = at(data, qx, qy);

					lum.push(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
				}

				if (lum.length === DEPTH) { found.push({ pos: pos, lum: lum }); }
			}

			return found;
		};
		var blocks = {};

		['x', 'y'].forEach(function (axis) {
			[1, -1].forEach(function (step) {
				for (var v = 0; v < 1024; v++) {
					var a = crossings(png, axis, v, step);
					var b = crossings(svg, axis, v, step);

					a.forEach(function (ca, n) {
						var cb = b[n];

						if (!cb || Math.abs(ca.pos - cb.pos) > 4) { return; }

						var key = axis + (step > 0 ? '+' : '-') + ':' + Math.floor(v / 16) + ':' + n;
						var block = blocks[key] = blocks[key] || { axis: axis, step: step, v: v, pos: ca.pos, rows: 0, a: [], b: [] };

						block.rows++;

						for (var j = 0; j < DEPTH; j++) {
							block.a[j] = (block.a[j] || 0) + ca.lum[j];
							block.b[j] = (block.b[j] || 0) + cb.lum[j];
						}
					});
				}
			});
		});

		// the prominence of the strongest pale line and of the strongest dark line, at depths 3 to 17, of a profile that is the sum of the rows of a block
		var lines = function (sum, rows) {
			var p = sum.map(function (s) { return s / rows; });
			var pale = 0;
			var dark = 0;

			for (var d = 3; d <= 17; d++) {
				var round = (p[d - 2] + p[d + 2]) / 2;

				pale = Math.max(pale, p[d] - round);
				dark = Math.max(dark, round - p[d]);
			}

			return [pale, dark];
		};
		var out = [];

		Object.keys(blocks).forEach(function (key) {
			var block = blocks[key];

			if (block.rows < 10) { return; }

			var a = lines(block.a, block.rows);
			var b = lines(block.b, block.rows);

			out.push({ key: key, at: block.axis === 'x' ? [block.pos, block.v] : [block.v, block.pos], rows: block.rows, picture: a, drawing: b });
		});

		return out;
	}())`);

	const weak = [], strong = [], ratios = [];

	for (const block of result) {
		for (const [i, kind] of ['pale', 'dark'].entries()) {
			const [picture, drawing] = [block.picture[i], block.drawing[i]];

			if (picture < 12) { continue; }

			ratios.push(drawing / picture);

			if (drawing < picture * 0.75) { weak.push(`${kind} line at ${block.at.join(',')}: ${drawing.toFixed(0)} in the drawing against ${picture.toFixed(0)} in the picture`); }

			if (drawing > picture * 1.25 + 3) { strong.push(`${kind} line at ${block.at.join(',')}: ${drawing.toFixed(0)} in the drawing against ${picture.toFixed(0)} in the picture`); }
		}
	}

	const median = ratios.sort((x, y) => x - y)[Math.floor(ratios.length / 2)];
	const summary = `${ratios.length} lines, the drawing's at ${(median * 100).toFixed(0)} percent of the picture's in the middle, ${strong.length} of them over 125 percent, ${ratios.filter((r) => r < 0.5).length} under 50 percent`;

	assert.ok(result.length >= 60, `only ${result.length} blocks of edge compared`);
	assert.ok(median >= 0.82 && median <= 1.15, `${summary}: the middle should be 82 to 115 percent`);
	assert.ok(ratios.filter((r) => r < 0.5).length <= 22, `${summary}: more than 22 lines are under half the picture's strength:\n${weak.join('\n')}`);
	assert.ok(weak.length <= 56, `${summary}; ${weak.length} stand out less than 75 percent of the picture's (56 at most):\n${weak.join('\n')}`);
	assert.ok(strong.length <= 22, `${summary}; ${strong.length} stand out more than 125 percent of the picture's (22 at most):\n${strong.join('\n')}`);
});

// The bevel of an edge is not always as wide along all of it: the upper edge of the notch on the right of the bottom right piece is 0 px wide where it leaves the top edge and 15 px
// wide at the notch (the face and the outline are not parallel there), and the drawing gave it the same width all along, so the lines of the two edges that meet in the notch did not
// meet ("we should fix where the lines meet marked in red boxes"). On four rows across that edge the foot of the bevel (where the colour steps up most, going in from the outline)
// lies as deep in the drawing as in the picture, to 2 px.
draftTest('emupedia-logo-v0.svg has the bevel of the upper notch edge of the bottom right piece as wide as the picture has it along the whole edge', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		// going left from the clear ground at the right of the notch, the depth (from the first opaque pixel) where the luminance rises most between two pixels, 2 to 19 px in
		var foot = function (data, y) {
			var lum = function (x) { var i = (y * 1024 + x) * 4; return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; };
			var opaque = function (x) { return data[(y * 1024 + x) * 4 + 3] >= 200; };
			var x = 830;

			while (x > 700 && !opaque(x)) { x--; }

			var best = null;

			for (var j = 2; j < 19; j++) {
				var rise = lum(x - j - 1) - lum(x - j);

				if (!best || rise > best.rise) { best = { depth: j + 0.5, rise: rise }; }
			}

			return best.depth;
		};

		return [622, 628, 634, 640].map(function (y) { return { y: y, picture: foot(png, y), drawing: foot(svg, y) }; });
	}())`);

	for (const row of result) {
		assert.ok(Math.abs(row.picture - row.drawing) <= 2, `row ${row.y}: the foot of the bevel lies ${row.drawing} px in from the outline in the drawing, ${row.picture} in the picture`);
	}
});

// Where two bevels meet in a corner and the picture has no step in colour across the line between them, the drawing has none either (reported, with a red box on the top left corner of
// the bottom right piece: "we should fix where the lines meet"). The pale band along the top edge and the one along the arc next to it are one pale L in the picture (they differ by
// 12 of 255 across the corner line at most), and the drawing had each in the mean colour of its own edge, 24 apart, so the corner line showed. Three points of the corner line (0.7, 0.85 and 1 of the way: with the stripes where the picture has them the
// outer edge of the pale band lies 0.8 px lower and crosses the pixels at 0.55), and the pixels 2.2 px to either side of each (the drawing's corner line lies a little off the picture's).
draftTest('emupedia-logo-v0.svg has no step in colour across the corner line where the pale bands of the top edge and the arc of the bottom right piece meet', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		// the corner line runs from (670.9, 617.8) towards (675.5, 625.4); its unit normal is (0.86, -0.52)
		var jump = function (data, f) {
			var p = [670.9 + 4.6 * f, 617.8 + 7.6 * f];
			var read = function (k) {
				var x = Math.round(p[0] + 0.86 * k - 0.5);
				var y = Math.round(p[1] - 0.52 * k - 0.5);
				var i = (y * 1024 + x) * 4;

				return [data[i], data[i + 1], data[i + 2]];
			};
			var a = read(-2.2);
			var b = read(2.2);

			return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
		};

		return [0.7, 0.85, 1].map(function (f) { return { at: f, picture: jump(png, f), drawing: jump(svg, f) }; });
	}())`);

	for (const point of result) {
		assert.ok(point.drawing <= 16, `${point.at} of the way along the corner line: the colour steps by ${point.drawing} of 255 across it in the drawing, ${point.picture} in the picture`);
	}
});

// The pale line along the foot of a bevel is on every edge of a piece that has one in the picture (reported, with a red box on the slanted edge in the zigzag at the bottom of the bottom
// right piece, picture beside it: "missing border highlight, make sure lines meet properly"). On this edge the picture has a pixel of pale line, 10 to 20 of 255 over the face, and the
// cut into stripes had made it one stripe with the pixels of the face on either side of it, so the drawing had none. Five points along the edge, the profile going in from the outline:
// the strongest pixel in the last 10 px over the mean of the 4 px that end the profile (the face), the mean over the five points in the drawing at least half of the picture's (both read
// from the later of the two outlines: the line lies where the picture has it, a pixel of it across two rows of pixels, so it is the half of the picture's strength in the worst places).
draftTest('emupedia-logo-v0.svg has the pale line along the foot of the slanted edge in the zigzag of the bottom right piece, as the picture has it', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		var at = function (data, x, y) { return (Math.round(y) * 1024 + Math.round(x)) * 4; };
		// the outline edge runs from (645, 805) to (686.7, 773.3); going in from it, towards the face, is (-0.605, -0.796)
		var outline = function (data, p) { // where the piece begins along the way in, from 4 px outside the drawn edge
			var k0 = -4;

			while (k0 < 10 && data[at(data, p[0] - 0.605 * k0, p[1] - 0.796 * k0) + 3] < 200) { k0++; }

			return k0;
		};
		var pale = function (data, f) {
			var p = [645 + 41.7 * f, 805 - 31.7 * f];
			var k0 = Math.max(outline(png, p), outline(svg, p)); // (both from the later of the two outlines: the drawing's stripes lie where the picture has them)

			var lum = [];

			for (var k = 0; k < 24; k++) {
				var i = at(data, p[0] - 0.605 * (k0 + k), p[1] - 0.796 * (k0 + k));

				lum.push(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
			}

			var face = (lum[20] + lum[21] + lum[22] + lum[23]) / 4;

			return Math.max.apply(null, lum.slice(12, 22)) - face;
		};
		var points = [0.2, 0.35, 0.5, 0.65, 0.8];

		return { picture: points.map(function (f) { return pale(png, f); }), drawing: points.map(function (f) { return pale(svg, f); }) };
	}())`);
	const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

	assert.ok(mean(result.picture) >= 8, `the picture has a pale line of ${mean(result.picture).toFixed(1)} of 255 on average along this edge`);
	assert.ok(mean(result.drawing) >= mean(result.picture) * 0.5, `the pale line along the foot of the slanted edge is ${result.drawing.map((v) => v.toFixed(0)).join(', ')} over the face in the drawing, ${result.picture.map((v) => v.toFixed(0)).join(', ')} in the picture`);
});

// Where the bevel of the upper edge of the notch of the left side piece meets the bevel of the edge below it there is no line in the picture: the orange band goes on as a soft yellow
// one (reported, with a red box on the notch: "we should fix the areas marked in red"). The two bands met along the corner line with a step of 23 of 255, each in the colour that it has
// over its whole edge, 33 apart at the notch (more than the 30 that the stripes at a corner are moved towards each other from), against 7 in the picture. Now the end of a band is read from
// the picture, 1.5 px in from the corner line. Three points of the corner line, and the pixels 2.2 px to either side of each.
draftTest('emupedia-logo-v0.svg has no step in colour across the corner line at the notch of the left side piece, where the picture has none', async (t) => {
	const page = await startPage({ blank: true });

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
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		// the corner line runs from (241.8, 647.1) towards (256.3, 643); its unit normal is (0.27, 0.96), towards the lower band
		var jump = function (data, f) {
			var p = [241.8 + 14.5 * f, 647.1 - 4.1 * f];
			var read = function (k) {
				var i = (Math.round(p[1] + 0.96 * k - 0.5) * 1024 + Math.round(p[0] + 0.27 * k - 0.5)) * 4;

				return [data[i], data[i + 1], data[i + 2]];
			};
			var a = read(-2.2);
			var b = read(2.2);

			return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
		};

		return [0.3, 0.5, 0.7].map(function (f) { return { at: f, picture: jump(png, f), drawing: jump(svg, f) }; });
	}())`);

	for (const point of result) {
		assert.ok(point.drawing <= 16, `${point.at} of the way along the corner line: the colour steps by ${point.drawing} of 255 across it in the drawing, ${point.picture} in the picture`);
	}
});

// The yellow line along the bottom of the bar of the "e" is as thick on the chamfer at its tip as along the edge (reported, with a red box on the tip: "small issue marked in red box").
// The ramp of the chamfer began in the yellow of the line, at the middle of its last two stripes, so 1.2 px of pure yellow above the line, brighter than the picture's, stood where the
// line goes on over the chamfer: a stub twice as thick as the line, with a step where it ends. Rows of bright yellow (red 235 or more, green 215 or more, blue 40 or less: the pale glow above the line, 0xff 0xdf 0x44, is not the line) in the column
// of pixels at x = 362 to 370 (over the chamfer) against x = 400 (along the edge).
test('emupedia-logo.svg has the yellow line along the bottom of the bar as thick on the chamfer at its tip as along the edge', async (t) => {
	const page = await startPage({ blank: true });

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
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'emupedia-logo.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 1024;

		var context = canvas.getContext('2d');

		context.drawImage(await load(folder + 'emupedia-logo.svg'), Number(box[1]), Number(box[2]), 1024, 1024);

		var data = context.getImageData(0, 0, 1024, 1024).data;
		var rows = function (x) {
			var count = 0;

			for (var y = 582; y <= 590; y++) {
				var i = (y * 1024 + x) * 4;

				if (data[i] >= 235 && data[i + 1] >= 215 && data[i + 2] <= 40) { count++; }
			}

			return count;
		};

		return { edge: rows(400), chamfer: [362, 364, 366, 368, 370].map(rows) };
	}())`);

	assert.ok(result.edge >= 1, `${result.edge} rows of bright yellow along the edge`);
	assert.ok(result.chamfer.every((n) => n <= result.edge), `rows of bright yellow over the chamfer: ${result.chamfer.join(', ')}, along the edge ${result.edge}`);
});

// The tip of the bar of the "e" again (reported, with two red boxes, one on the tip and one on the foot of its slanted edge: "small issues marked in red"). (1) The bottom edge of the bar lay at
// y = 602.3, 0.55 px above the picture's (602.85 to 603.0 over its left half, from the coverage of the edge pixels), and the yellow and red lines, measured from the picture's edge, a
// pixel above the picture's: the red line was on row 587 where the picture has it on row 588. (2) The ramp over the chamfer ended in the colour that the band of the bottom edge was
// measured to have, 0xe6 0x61 0x00, and the band was blended afterwards to 0xe8 0x64 0x00: the corner line between them, 12 px long, showed down the face of the bar. So the red line is on the
// picture's row at x = 380, 400 and 450 (the row with the most red against green, rows 583 to 592), and across the corner line, at x = 369 and 375 on rows 592 to 598, no channel steps by more than 2.
draftTest('emupedia-logo-v0.svg has the red line along the bottom of the bar on the picture\'s row, and no line down its face where the chamfer meets the band', async (t) => {
	const page = await startPage({ blank: true });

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
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var raster = async function (src, shift) {
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1024;

			var context = canvas.getContext('2d');

			context.drawImage(await load(src), shift[0], shift[1], 1024, 1024);

			return context.getImageData(0, 0, 1024, 1024).data;
		};
		var png = await raster(folder + 'old-2025/emupeda-2025-logo-v2.png', [0, 0]);
		var svg = await raster(folder + 'new/emupedia-logo-v0.svg', [Number(box[1]), Number(box[2])]);
		var redRow = function (data, x) {
			var best = -1;
			var most = -999;

			for (var y = 583; y <= 592; y++) {
				var i = (y * 1024 + x) * 4;

				if (data[i] - data[i + 1] > most) { most = data[i] - data[i + 1]; best = y; }
			}

			return best;
		};
		var step = 0;

		for (var y = 592; y <= 598; y++) {
			for (var c = 0; c < 3; c++) { step = Math.max(step, Math.abs(svg[(y * 1024 + 369) * 4 + c] - svg[(y * 1024 + 375) * 4 + c])); }
		}

		return { rows: [380, 400, 450].map(function (x) { return [redRow(png, x), redRow(svg, x)]; }), step: step };
	}())`);

	assert.ok(result.rows.every(([picture, drawing]) => picture === drawing), `the row of the red line (picture, drawing) at x = 380, 400, 450: ${result.rows.map((r) => r.join(' / ')).join(', ')}`);
	assert.ok(result.step <= 2, `the colour steps by ${result.step} of 255 across the corner line down the face of the bar`);
});

// The foot of the slanted edge of the bar's tip, where its rim meets the rim of the bottom edge (the second red box of "small issues marked in red"): the stripes of the bottom edge run on
// over the chamfer, and the band's corner lay over the rim of the chamfer in a needle 0.3 px wide and 1.5 px long, orange between two dark brown rims. The tip is drawn 200 times as large
// (the part x = 370 to 373, y = 600 to 603), and two points of the rim, at (371.3, 601.6) and (371.25, 601.9), are dark brown (green under 0x50, the needle's orange has 0x61).
draftTest('emupedia-logo-v0.svg has no needle of the band over the rim of the chamfer where it meets the rim of the bottom edge', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/new/emupedia-logo-v0.svg')).text();
		var url = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="600" height="600" viewBox="370 600 3 3"')], { type: 'image/svg+xml' }));
		var image = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the tip')); };
			i.src = url;
		});
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 600;

		var context = canvas.getContext('2d');

		context.drawImage(image, 0, 0);

		return [[371.3, 601.6], [371.25, 601.9]].map(function (p) { return Array.from(context.getImageData(Math.round((p[0] - 370) * 200), Math.round((p[1] - 600) * 200), 1, 1).data); });
	}())`);

	for (const [i, [r, g, b]] of result.entries()) { assert.ok(g < 0x50 && r < 0xb0, `the rim of the chamfer at its foot, point ${i + 1}, is rgb(${r}, ${g}, ${b}): an orange needle lies over it`); }
});

// The bands of two edges of very different depths meet along one straight line at a corner (reported, with three red boxes and a red line drawn from the corner of a piece to where its thin
// lines begin: "this doesn't seems fixed, follow the red line slope example"; and then, when the thin lines of the shallow edge began 7 px back along that line, in a tip that stood out past
// the lines of the deep one: "problem meeting lines, 1 of them exceeds the size"). The lower left corner of the top left piece, where the vertical edge (18 px deep) meets the slanted one
// (7): the gold band of the vertical edge ended in a wedge 2.3 px below the straight line from the corner of the piece (270, 420.72) to the corner of the face (288.54, 425.06): the line that the user drew over the corners, "the red line is not followed", into the band of
// the slanted one, which the picture has up to that line; the thin lines of both edges meet one to one on the ring. The corner is drawn 40 times as large (x = 270 to 290, y = 418 to 428):
// 0.45 px under the line, from x = 274 to 283, the pixels are the orange band (green under 0xa8: the sliver that the gold band lays 0.6 px across its end line stood out over the triangle at the foot of the corner, a step of 0.6 px in the line), 0.8 px over it the gold of the vertical edge (green over 0xc0).
draftTest('emupedia-logo-v0.svg has the gold band of the vertical edge end on the straight line to the face corner at the lower left of the top left piece, not below it', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/new/emupedia-logo-v0.svg')).text();
		var url = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="800" height="400" viewBox="270 418 20 10"')], { type: 'image/svg+xml' }));
		var image = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the corner')); };
			i.src = url;
		});
		var canvas = document.createElement('canvas');

		canvas.width = 800;
		canvas.height = 400;

		var context = canvas.getContext('2d');

		context.drawImage(image, 0, 0);

		return [274, 277, 280, 283].map(function (x) {
			var line = 420.72 + (x - 270) * (425.06 - 420.72) / (288.54 - 270);
			var green = function (y) { return context.getImageData(Math.round((x - 270) * 40), Math.round((y - 418) * 40), 1, 1).data[1]; };

			return { x: x, under: green(line + 0.45), over: green(line - 0.8) };
		});
	}())`);

	for (const { x, under, over } of result) {
		assert.ok(under < 0xa8, `x = ${x}: 0.45 px under the corner line the green is ${under.toString(16)}: the gold of the vertical edge reaches below the line`);
		assert.ok(over > 0xc0, `x = ${x}: 0.8 px over the corner line the green is ${over.toString(16)}: the gold of the vertical edge stops short of the line`);
	}
});

// The top of the bottom right piece (reported, with no boxes: "lines don't meet correctly"). (1) At its top right corner the top edge's bands end against the band of the notch's upper edge
// (which is 0 px wide there and 15 at the notch, a taper), and the line between them was a bow, 1.2 px off the straight line, where the picture has a straight one, from the corner to the
// foot of the notch edge: the corner line of a tapered edge was not made straight like the others. The corner is drawn 40 times as large (x = 770 to 790, y = 612 to 632): on the rows
// y = 615 to 625 the first pixel of the notch's band (green under 0xa0) lies within 0.7 px of the line through the first and the last. (2) The white line along the foot of the top edge was
// 250 of 255 in luminance, where the picture has 233, and the pale line of the arc beside it at the corner 227: the boost that makes a line of one pixel as strong as the picture's, after
// the profile was sharpened once already, put it 17 over. Its brightest pixel is now within 8 of the arc's, at x = 700, y = 619 to 632, and at 28 degrees round the hub.
draftTest('emupedia-logo-v0.svg has the band of the notch edge end straight against the top edge, and the foot line of the top edge as bright as the arc\'s', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var folder = 'assets/images/logos/emupedia/';
		var text = await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text();
		var load = function (src) {
			return new Promise(function (resolve, reject) {
				var i = new Image();

				i.onload = function () { resolve(i); };
				i.onerror = function () { reject(new Error('cannot draw ' + src)); };
				i.src = src;
			});
		};
		var zoomed = await load(URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="800" height="800" viewBox="770 612 20 20"')], { type: 'image/svg+xml' })));
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 800;

		var context = canvas.getContext('2d');

		context.drawImage(zoomed, 0, 0);

		var edge = [615, 617, 619, 621, 623, 625].map(function (y) {
			for (var px = 0; px < 800; px++) {
				var d = context.getImageData(px, Math.round((y - 612) * 40), 1, 1).data;

				if (d[3] > 200 && d[1] < 0xa0) { return 770 + px / 40; }
			}

			return null;
		});
		var box = text.match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var plain = document.createElement('canvas');

		plain.width = plain.height = 1024;

		var flat = plain.getContext('2d');

		flat.drawImage(await load(folder + 'new/emupedia-logo-v0.svg'), Number(box[1]), Number(box[2]), 1024, 1024);

		var lum = function (x, y) { var d = flat.getImageData(Math.floor(x), Math.floor(y), 1, 1).data; return 0.3 * d[0] + 0.59 * d[1] + 0.11 * d[2]; };
		var top = 0;
		var arc = 0;

		for (var y = 619; y <= 632; y++) { top = Math.max(top, lum(700, y)); }

		for (var depth = 3; depth <= 16; depth++) {
			var a = 28 * Math.PI / 180;

			arc = Math.max(arc, lum(510 + Math.cos(a) * (163.5 + depth), 567.5 + Math.sin(a) * (163.5 + depth)));
		}

		return { edge: edge, top: top, arc: arc };
	}())`);

	assert.ok(result.edge.every((x) => x !== null), `the band of the notch edge was not found on every row: ${result.edge.join(', ')}`);

	const [first, last] = [result.edge[0], result.edge[result.edge.length - 1]];
	const bow = result.edge.map((x, i) => Math.abs(x - (first + ((last - first) * i) / (result.edge.length - 1))));

	assert.ok(Math.max(...bow) <= 0.7, `the line between the top edge's bands and the notch's band is ${Math.max(...bow).toFixed(2)} px off a straight line (x on y = 615 to 625: ${result.edge.map((x) => x.toFixed(2)).join(', ')})`);
	assert.ok(Math.abs(result.top - result.arc) <= 8, `the brightest pixel of the foot line is ${result.top.toFixed(0)} on the top edge and ${result.arc.toFixed(0)} on the arc beside it`);
});

// The inner corners of the two bottom pieces, where the vertical edge (18 px deep) meets the slanted one (10 and 9: "small problems", four red boxes). (1) The corner line was made straight
// there like at the lower left of the top left piece, though both bands are one orange (0xe6 0x5c against 0xe6 0x60), so the dip that it takes away is not seen, and the thin red line of
// the vertical edge turned it with a tooth under the corner line, beside the line of the slanted edge. A corner is only made straight where the last bands of the two edges are 30 of
// 255 apart or more, so there is no triangle path (a plug) at the left one, in the box x = 485 to 512, y = 805 to 835. (2) At the inner corner of the right one the pale line of the vertical edge turned
// into the orange foot line of the slanted edge (0xfe 0xf5 0x90 against 0xf7 0x7f 0x00, 149 apart), where the picture has it go on bright round the corner. The two foot lines (the last
// stripes of the two edges) that are 100 of 255 apart or more at a corner now meet: the darker end is moved 85 percent of the way to the brighter. The corner is drawn 50 times as large
// (x = 518 to 534, y = 812 to 824): the pale line 1.5 px over the corner and the foot line of the slanted edge 3 px along it are within 70 of 255 of each other in every channel.
test('emupedia-logo.svg has no plug at the inner corner of the left bottom piece, and the pale line of the right one goes on round the corner in a bright foot line', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();
		var zoomed = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the corner')); };
			i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="800" height="600" viewBox="518 812 16 12"')], { type: 'image/svg+xml' }));
		});
		var canvas = document.createElement('canvas');

		canvas.width = 800;
		canvas.height = 600;

		var context = canvas.getContext('2d');

		context.drawImage(zoomed, 0, 0);

		var at = function (x, y) { return Array.from(context.getImageData(Math.round((x - 518) * 50), Math.round((y - 812) * 50), 1, 1).data).slice(0, 3); };
		var plugs = [];

		(text.match(/<path d="M[^"]*" fill="[^"]*"\\/>/g) || []).forEach(function (path) {
			var parts = path.match(/d="([^"]*)"/)[1].split('Z').filter(Boolean);
			var points = parts[0].slice(1).split('L').map(function (p) { return p.trim().split(' ').map(Number); });

			if (parts.length === 1 && points.length === 3 && points.every(function (p) { return p[0] > 485 && p[0] < 512 && p[1] > 805 && p[1] < 835; })) { plugs.push(parts[0]); }
		});

		return { plugs: plugs, pale: at(523.2, 818), foot: at(525.6, 821.4) };
	}())`);

	assert.deepEqual(result.plugs, [], `triangles at the corners of the two bottom pieces: ${result.plugs.join(' ')}`);
	assert.ok(Math.max(...result.pale.map((v, ch) => Math.abs(v - result.foot[ch]))) <= 70, `the pale line is rgb(${result.pale}) at the corner and the foot line of the slanted edge rgb(${result.foot}) 3 px along it`);
});

// The inner corner of the bottom right piece and the notch of the top right piece, where one of the edges has a taper ("there are still issue where the lines are meeting, they were never
// solved, there also seams and gaps"; then, with a red line drawn over the corner of the bottom right piece from its outer corner to the corner of its face: "actual line where it all other
// lines should meet"; judged by the drawing alone). The thin lines of the ring kept the bisector while the body was cut along the straight line, and a triangle (a plug) filled the part that no
// stripe reached: a jagged light orange wedge and a dark tooth at the inner corner of the bottom right piece (x = 520.8 to 523, y = 820.7 to 825.1: the vertical edge's band, 0xfb 0x90,
// over the slanted edge's body, 0xf2 0x75), and at the notch of the top right piece a pale spike, a gap where the base of the bevel (0xee 0x83) showed through at (781.5, 620.5) and a dark
// wedge at (778, 624.5) in the top edge's band. Now every stripe of both edges, the thin lines too, ends on that one straight line, and there is no plug at all: no triangle path in the box of
// either corner, on five rows the vertical edge's band gives way to the slanted edge's body within 0.3 px of the line from (515, 831.6) to (524, 819.51), the two points in the top edge's
// pale bands are those bands, and between the two dark stripes at the outer corner of the bottom right piece there is nothing light (0.1 px coordinates rounded their ends 0.07 px apart,
// and the stripe under them showed there in a speck 0.03 px across).
draftTest('emupedia-logo-v0.svg has no wedge at the inner corner of the bottom right piece and no gap at the notch of the top right piece, where an edge has a taper', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/new/emupedia-logo-v0.svg')).text();
		var sample = async function (box, points) {
			var zoomed = await new Promise(function (resolve, reject) {
				var i = new Image();

				i.onload = function () { resolve(i); };
				i.onerror = function () { reject(new Error('cannot draw the corner')); };
				i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="800" height="800" viewBox="' + box.join(' ') + '"')], { type: 'image/svg+xml' }));
			});
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 800;

			var context = canvas.getContext('2d');

			context.drawImage(zoomed, 0, 0);

			return points.map(function (p) { return context.getImageData(Math.round((p[0] - box[0]) * 40), Math.round((p[1] - box[1]) * 40), 1, 1).data[1]; });
		};
		var triangles = [];

		(text.match(/<path d="M[^"]*" fill="[^"]*"\\/>/g) || []).forEach(function (path) {
			var parts = path.match(/d="([^"]*)"/)[1].split('Z').filter(Boolean);
			var points = parts[0].slice(1).split('L').map(function (p) { return p.trim().split(' ').map(Number); });

			if (parts.length === 1 && points.length === 3 && points.every(function (p) { return (p[0] > 513 && p[0] < 525 && p[1] > 815 && p[1] < 830) || (p[0] > 770 && p[0] < 790 && p[1] > 612 && p[1] < 632); })) { triangles.push(parts[0]); }
		});

		// the outer corner of the bottom right piece, 500 times as large: between the dark stripe of the vertical edge and the dark one of the slanted edge there is nothing but those two
		// (the yellow stripe under the vertical one, 0xa5 of green, showed in a speck 0.03 px across where the two ends, rounded to 0.1 px, were 0.07 px apart)
		var corner = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the corner')); };
			i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="600" height="600" viewBox="515 831 1.2 1.2"')], { type: 'image/svg+xml' }));
		});
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 600;

		var context = canvas.getContext('2d');

		context.drawImage(corner, 0, 0);

		var data = context.getImageData(0, 0, 600, 600).data;
		var speck = [];
		var lit = 0;

		for (var py = 0; py < 600; py++) {
			for (var px = 0; px < 465; px++) {
				var at = (py * 600 + px) * 4;

				if (data[at + 3] === 255 && data[at + 1] >= 0x80 && ++lit && speck.length < 5) { speck.push((515 + px / 500).toFixed(3) + ',' + (831 + py / 500).toFixed(3) + ':' + data[at + 1].toString(16)); }
			}
		}

		// the corner line of the inner corner of the bottom right piece, drawn 40 times as large: on five rows the vertical edge's orange band (0x91 of green and more) gives way to the body of the
		// slanted edge (0x75) where the straight line from the outer corner (515, 831.6) to the corner of the face (524, 819.51) crosses the row
		var rows = [822, 823, 824, 825, 825.8];
		var seen = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the corner')); };
			i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="800" height="800" viewBox="513 808 20 20"')], { type: 'image/svg+xml' }));
		});
		var plane = document.createElement('canvas');

		plane.width = plane.height = 800;

		var flat = plane.getContext('2d');

		flat.drawImage(seen, 0, 0);

		var crossings = rows.map(function (y) {
			var hip = 515 + (831.6 - y) * 9 / 12.09;

			for (var x = hip - 1; x < hip + 1; x += 0.025) {
				if (flat.getImageData(Math.round((x - 513) * 40), Math.round((y - 808) * 40), 1, 1).data[1] < 0x80) { return { y: y, x: x, hip: hip }; }
			}

			return { y: y, x: null, hip: hip };
		});

		return { triangles: triangles, speck: speck, lit: lit, crossings: crossings, bands: await sample([766, 612, 20, 20], [[781.5, 617.8], [778, 621.6], [776, 623.6]]) };
	}())`);

	assert.deepEqual(result.triangles, [], `triangles at the two corners: ${result.triangles.join(' ')}`);
	assert.ok(result.lit <= 3, `${result.lit} light pixels (3 are the corner of a stripe, anti-aliased) in the dark outline stripes at the outer corner of the bottom right piece (x = 515 to 516, y = 831 to 832, drawn 500 times as large): ${result.speck.join(' ')}`);
	result.crossings.forEach(({ y, x, hip }) => assert.ok(x !== null && Math.abs(x - hip) <= 0.3, `row y = ${y}: the vertical edge's band gives way to the slanted edge's body at x = ${x === null ? 'nowhere' : x.toFixed(2)}, the straight line from the outer corner to the corner of the face crosses at ${hip.toFixed(2)}`));
	result.bands.forEach((green, i) => assert.ok(green > 0xb0, `point ${i} in the top edge's bands at the notch has ${green.toString(16)} of green: the base or the band of the notch shows there`));
});

// Seams (reported with red boxes: "seams present" at the ring corner of the left bottom piece, "fix seam" at the lower tip of a piece). (1) The stripes of one edge lie on one corner line, but every
// coordinate is rounded to 0.01 px, so the end lines of two of them were 0.005 px apart, and the thin bright line at the foot of the vertical edge (0xfc 0x8d of green 0x8d, against the band's
// 0x5f) showed past the band on top of it along the corner line for 0.6 px, a hairline: in the box x = 494.35 to 494.85, y = 818.2 to 818.95, drawn 1000 times as large, no pixel has 0x80 of
// green or more. (2) At the tips of the two lower pieces the two dark stripes of the outline, and the two body stripes against them, are two colours a few levels apart (0xb3 0x45 against
// 0xb5 0x46; 0xeb 0x69 against 0xe8 0x65): a line up the middle of the tip. Where two flat colours lie against each other at a corner, a few levels apart, they are one colour: the flat
// colours of the stripes that have a corner within 1 px of a tip are one dark and one light colour. (3) The outermost stripes of the two edges at the tip of the right piece ended on two lines a
// wedge apart, and the orange of the body ran down between them in a spike 0.1 px wide and 1 px long: below y = 906.3, in the box x = 608 to 609.2 drawn 400 times as large, no pixel is orange.
// (4) At the corner of the right side piece against its ball ("that marked in red box should not exist") the dark band of the arc lay over the band of the straight edge in a thin wedge, 0.3 px
// thick and 3 px long, because the end sides of the stripes of the two edges were chords of a corner line that is a curve (an arc against a straight edge), two chords 0.27 px apart: the corner
// lines of arcs are polylines now too, like those of tapered edges, and five points in the wedge have the green of the band (0x65), not of the dark line (0x5f).
draftTest('emupedia-logo-v0.svg has no hairline in the ring corner of the left bottom piece, one colour either side of the tip of each lower piece, and no spike of the body in the tip of the right one', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/new/emupedia-logo-v0.svg')).text();
		var draw = async function (box, width, height) {
			var image = await new Promise(function (resolve, reject) {
				var i = new Image();

				i.onload = function () { resolve(i); };
				i.onerror = function () { reject(new Error('cannot draw the corner')); };
				i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="' + width + '" height="' + height + '" viewBox="' + box.join(' ') + '"')], { type: 'image/svg+xml' }));
			});
			var canvas = document.createElement('canvas');

			canvas.width = width;
			canvas.height = height;

			var context = canvas.getContext('2d');

			context.drawImage(image, 0, 0);

			return context.getImageData(0, 0, width, height).data;
		};
		var hairline = await draw([494.35, 818.2, 0.5, 0.75], 500, 750);
		var leak = 0;

		for (var i = 0; i < hairline.length; i += 4) { if (hairline[i + 3] === 255 && hairline[i + 1] >= 0x80) { leak++; } }

		var tip = await draw([608, 905.5, 1.2, 2.5], 480, 1000);
		var spike = 0;

		for (var py = 0; py < 1000; py++) {
			if (905.5 + py / 400 < 906.3) { continue; }

			for (var px = 0; px < 480; px++) { var at = (py * 480 + px) * 4; if (tip[at + 3] === 255 && tip[at + 1] >= 0x66) { spike++; } }
		}

		var tips = [[411.1, 908], [608.9, 908]].map(function (corner) {
			var fills = [];

			(text.match(/<path d="[^"]*" fill="#[0-9a-f]{6}"\\/>/g) || []).forEach(function (path) {
				var points = path.match(/d="([^"]*)"/)[1].split('Z')[0].match(/-?[0-9.]+ -?[0-9.]+/g).map(function (p) { return p.split(' ').map(Number); });

				if (points.some(function (p) { return Math.hypot(p[0] - corner[0], p[1] - corner[1]) < 1; })) { fills.push(path.match(/fill="#([0-9a-f]{6})"/)[1]); }
			});

			return fills.map(function (f) { return [0, 2, 4].map(function (c) { return parseInt(f.slice(c, c + 2), 16); }); });
		});

		// the corner of the right side piece against its ball, 200 times as large: the points where the dark band of the arc lay over the body of the straight edge in a wedge 0.3 px thick
		var corner = await draw([790, 695.5, 6, 6], 1200, 1200);
		var wedge = [[792.4, 696.62], [793, 696.8], [793.4, 696.88], [793.8, 696.95], [792, 696.7]].map(function (p) { return corner[(Math.round((p[1] - 695.5) * 200) * 1200 + Math.round((p[0] - 790) * 200)) * 4 + 1]; });

		return { leak: leak, spike: spike, tips: tips, wedge: wedge };
	}())`);

	assert.equal(result.leak, 0, `${result.leak} pixels of the bright line show in the band at the ring corner of the left bottom piece`);
	assert.equal(result.spike, 0, `${result.spike} pixels of the body show in the tip of the right bottom piece, below its rim stripes`);
	result.wedge.forEach((green, i) => assert.ok(green >= 0x63, `point ${i} in the band of the straight edge at the corner of the right side piece, over its ball, has ${green.toString(16)} of green: the dark band of the arc lies over it (0x5f; the band has 0x65)`));

	for (const fills of result.tips) {
		for (const group of [fills.filter(([r]) => r < 0xc0), fills.filter(([r]) => r >= 0xe0)]) {
			assert.ok(group.length >= 1, 'no flat stripe at a tip');
			assert.ok(group.every((c) => c.every((v, ch) => Math.abs(v - group[0][ch]) <= 1)), `two colours a few levels apart lie against each other at a tip: ${group.map((c) => c.join(' ')).join(' | ')}`);
		}
	}
});

// "The red line is not followed" (reported with a thin red line drawn over each of five corners, from the outer corner of the piece to the corner of the face where the thin lines begin; the
// corners of a straight edge against an arc were left out of the rule that makes every stripe of both edges end on that line, and at the lower left of the top left piece the line began at the
// end of the rim, not at the corner). At the corner of the top left piece where its arc round the top ball meets the vertical edge at the seam (505, 296.02 to 499.06, 309.81), drawn 100 times
// as large: on the rows y = 300, 302 and 304 the bright yellow of the arc's band (0xd3 of green) gives way to the orange of the vertical edge's stripes within 0.1 px of that line.
test('emupedia-logo.svg ends the stripes of the straight edge on the line from the outer corner to the face corner, at the corner of an arc, as drawn over it', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();
		var image = await new Promise(function (resolve, reject) {
			var i = new Image();

			i.onload = function () { resolve(i); };
			i.onerror = function () { reject(new Error('cannot draw the corner')); };
			i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="1400" height="1400" viewBox="494 292 14 14"')], { type: 'image/svg+xml' }));
		});
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 1400;

		var context = canvas.getContext('2d');

		context.drawImage(image, 0, 0);

		return [300, 302, 304].map(function (y) {
			var hip = 505 - (y - 296.02) * (505 - 499.06) / (309.81 - 296.02);

			for (var x = hip - 0.6; x < hip + 0.6; x += 0.01) {
				if (context.getImageData(Math.round((x - 494) * 100), Math.round((y - 292) * 100), 1, 1).data[1] < 0xb0) { return { y: y, x: x, hip: hip }; }
			}

			return { y: y, x: null, hip: hip };
		});
	}())`);

	for (const { y, x, hip } of result) { assert.ok(x !== null && Math.abs(x - hip) <= 0.1, `row y = ${y}: the arc's band gives way to the vertical edge's stripes at x = ${x === null ? 'nowhere' : x.toFixed(2)}, the straight line from the outer corner to the face corner crosses at ${hip.toFixed(2)}`); }
});

// "More issues" (reported with red boxes on the corners under the top ball and at the bottom of the hub, where the rim of the vertical edge ends on the hip: a small dark tooth, beside the
// end of the rim, standing over the band of the arc). Two things made it: the sliver that a stripe has across its end line, 0.6 px wide, was drawn with the rim after all the other stripes,
// so that it lay over the band of the next edge instead of under it (the colour of the rim, 0x3f to 0x41 of green, in a band of 0xc5 to 0xd3), and the thin dark line along the outline (a
// stroke 1 px wide at one fifth) went on past the end of the rim over the band, a wedge a fifth darker (0xba against 0xd3). Drawn 100 times as large, a point 0.35 px from the hip on the
// side of the arc's band, 1.8 px from the outer corner along it, is the band's colour: green above 0xc0 at the corner at (505, 296.02), above 0xb8 at the other three.
test('emupedia-logo.svg has no tooth and no darker wedge beside the end of a rim that ends on the hip', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();

		// (the four corners where a rim ends on the hip, and the point 1.8 px along the hip from the outer corner and 0.35 px off it, on the side of the arc's band)
		return Promise.all([[503.97, 297.54, '505, 296.02'], [516.54, 297.01, '515, 296.02'], [503.52, 732, '505, 730.92'], [516.34, 732.17, '515, 730.92']].map(async function (c) {
			var image = await new Promise(function (resolve, reject) {
				var i = new Image();

				i.onload = function () { resolve(i); };
				i.onerror = function () { reject(new Error('cannot draw the corner')); };
				i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="1400" height="1400" viewBox="' + (c[0] - 7) + ' ' + (c[1] - 7) + ' 14 14"')], { type: 'image/svg+xml' }));
			});
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1400;

			var context = canvas.getContext('2d');

			context.drawImage(image, 0, 0);

			return { corner: c[2], green: context.getImageData(700, 700, 1, 1).data[1], at: c[0] + ', ' + c[1] };
		}));
	}())`);

	result.forEach((r, i) => assert.ok(r.green > (i === 0 ? 0xc0 : 0xb8), `the point ${r.at} beside the end of the rim at the corner (${r.corner}) has ${r.green.toString(16)} of green: the dark tooth or the darker wedge is there, not the band`));
});

// The upper left corner of the bar of the "e" (reported with three red boxes: "more issues"). (1) At the outer corner the top band's overlap, drawn 0.6 px back into the rim, lay over the rim
// of the slanted edge in a wedge of the band's colour (0xb4 of green, tinted, against the rim's 0x90): the rims of the bar were drawn with the rest of their edge, and not after all the stripes
// as those of the other pieces are. (2) The stripes of the top edge began 0.1 px off the line from the corner to the face corner at their overlap (drawn back along the edge), and the visible
// part of the end side of the pale band was up to 0.09 px off it: a slit along its end where the slivers of the slanted edge's stripes showed, a yellow dot at its top (0xb2 of green against
// the band's 0xe9). Drawn 100 times as large: the point (414.45, 511.65) is in the rim, 0.06 px left of where the rims meet, and (415.6, 517.2) is 0.05 px right of the line, in the pale band.
test('emupedia-logo.svg has no wedge of the top band over the rim and no slit beside the pale band at the upper left corner of the bar', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var text = await (await fetch('assets/images/logos/emupedia/emupedia-logo.svg')).text();

		return Promise.all([[414.45, 511.65], [415.6, 517.2]].map(async function (c) {
			var image = await new Promise(function (resolve, reject) {
				var i = new Image();

				i.onload = function () { resolve(i); };
				i.onerror = function () { reject(new Error('cannot draw the corner')); };
				i.src = URL.createObjectURL(new Blob([text.replace(/ width="1024" height="1024" viewBox="[^"]*"/, ' width="1400" height="1400" viewBox="' + (c[0] - 7) + ' ' + (c[1] - 7) + ' 14 14"')], { type: 'image/svg+xml' }));
			});
			var canvas = document.createElement('canvas');

			canvas.width = canvas.height = 1400;

			var context = canvas.getContext('2d');

			context.drawImage(image, 0, 0);

			return context.getImageData(700, 700, 1, 1).data[1];
		}));
	}())`);

	assert.ok(result[0] < 0xa6, `the point (414.45, 511.65) in the rim has ${result[0].toString(16)} of green: the top band lies over the rim there (the rim has 0x90, the band 0xb4 tinted)`);
	assert.ok(result[1] > 0xe0, `the point (415.6, 517.2) in the pale band has ${result[1].toString(16)} of green: a slit between the band and the line shows the stripes under it (0xb2)`);
});

// Three small places where lines meet (reported, with red boxes: "small issue marked in red box", "small issue with lines connecting marked in red box"). (1) The dark red line of the slanted
// edge of the top right piece ended at its corner with the vertical edge in a tooth 2.7 px long, because the 0.6 px that a stripe is drawn back over the one before it crossed the
// place where the corner lines bend, and the end of that overlap ran along the shallow line between the two bends: the pixel at (736, 423) was dark red, 0x52 of green, against the
// band's 0x6c in the picture (now that the corner line is straight, from the corner of the piece to the corner of its face, it runs at y = 421.9 there, and the red line begins along it in a point; the probes are three pixels over it in the band, at (738, 420), (741, 419) and (744, 418)). (2) The upper edge of the notch of the bottom right piece and the edge below it, two bands 31 apart where the stripes at a corner are moved towards each
// other from 30 apart, met along a level line with a step of 18 of 255 against 5 in the picture, at x = 770 and 774, 4.4 px over and under the corner line.
draftTest('emupedia-logo-v0.svg has no tooth at the corner of the dark red line of the top right piece, and no step in the band across the corner line at the notch of the bottom right piece', async (t) => {
	const page = await startPage({ blank: true });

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
		var folder = 'assets/images/logos/emupedia/';
		var box = (await (await fetch(folder + 'new/emupedia-logo-v0.svg')).text()).match(/viewBox="(-?[0-9.]+) (-?[0-9.]+) /);
		var canvas = document.createElement('canvas');

		canvas.width = canvas.height = 1024;

		var context = canvas.getContext('2d');

		context.drawImage(await load(folder + 'new/emupedia-logo-v0.svg'), Number(box[1]), Number(box[2]), 1024, 1024);

		var data = context.getImageData(0, 0, 1024, 1024).data;
		var at = function (x, y) { var i = (y * 1024 + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
		var step = function (x) {
			var a = at(x, 644);
			var b = at(x, 649);

			return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
		};

		return { tooth: Math.min(...[[738, 420], [741, 419], [744, 418]].map((p) => at(p[0], p[1])[1])), steps: [770, 774].map(step) };
	}())`);

	assert.ok(result.tooth >= 0x60, `the least green of the pixels at (738, 420), (741, 419) and (744, 418), over the corner line, is ${result.tooth.toString(16)}: the dark red line pokes out of its corner in a tooth (the band has 6c)`);
	assert.ok(result.steps.every((s) => s <= 12), `the band steps by ${result.steps.join(' and ')} of 255 across the corner line at the notch, at x = 770 and 774 (the picture has 5)`);
});

// The 360 degree GIFs of the logo (scripts/make-emuos-logo-gif.mjs; gif.test.mjs reads every frame back with a reader of its own): Chrome has to read them too, with their 200
// frames, their size and the clear background, which is what a page that shows them gets.
test('emupedia-logo-360-transparent.gif and emupedia-logo-xmas-360-transparent.gif: Chrome reads 200 frames of 512 px with a clear background, and the logo has a hat only in the second', async (t) => {
	const page = await startPage({ blank: true });

	t.after(() => page.close());

	const result = await page.eval(`(async function () {
		var out = {};

		for (var name of ['emupedia-logo-360-transparent.gif', 'emupedia-logo-xmas-360-transparent.gif']) {
			var data = await (await fetch('assets/images/logos/emupedia/' + name)).arrayBuffer();
			var decoder = new ImageDecoder({ data: data, type: 'image/gif' });

			await decoder.tracks.ready;

			var frames = decoder.tracks.selectedTrack.frameCount;
			var shown = {};

			for (var n of [0, 100]) {
				var image = (await decoder.decode({ frameIndex: n })).image;
				var canvas = document.createElement('canvas');

				canvas.width = canvas.height = 512;

				var context = canvas.getContext('2d');

				context.drawImage(image, 0, 0);

				var pixels = context.getImageData(0, 0, 512, 512).data;
				var red = 0;
				var corner = pixels[3] + pixels[(511 * 4) + 3] + pixels[(511 * 512 * 4) + 3] + pixels[(511 * 512 * 4) + (511 * 4) + 3];

				for (var i = 0; i < pixels.length; i += 4) {
					if (pixels[i + 3] > 200 && pixels[i] > 150 && pixels[i + 1] < 70 && pixels[i + 2] < 70) {
						red++;
					}
				}

				shown[n] = { width: image.displayWidth, height: image.displayHeight, red: red, corner: corner };
			}

			out[name] = { frames: frames, shown: shown };
		}

		return out;
	}())`);

	for (const [name, { frames, shown }] of Object.entries(result)) {
		assert.equal(frames, 200, name);

		for (const [n, frame] of Object.entries(shown)) {
			assert.deepEqual([frame.width, frame.height], [512, 512], `${name}, frame ${n}`);
			assert.equal(frame.corner, 0, `${name}, frame ${n}: the corners are clear`);
			assert.equal(frame.red > 1800, name.includes('xmas'), `${name}, frame ${n}: ${frame.red} red pixels, the hat`);
		}
	}
});
