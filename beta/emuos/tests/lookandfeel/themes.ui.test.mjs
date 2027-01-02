import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The themes of the Windows that the desktop did not have: 2000, XP, Vista and 7. One page, the theme chosen from the Themes menu as a visitor does.

const THEMES = ['Basic', 'Windows 3.1', 'Windows 95', 'Windows 98', 'Windows ME', 'Windows 2000', 'Windows XP', 'Windows Vista', 'Windows 7'];

// the items at the top of the Start menu of each, by their text
const NEW = [
	{ id: 'windows-2000', title: 'Windows 2000', start: ['Windows Update', 'Programs', 'Documents', 'Settings', 'Search', 'Help', 'Run...', 'Shut Down...'] },
	{ id: 'windows-xp', title: 'Windows XP', start: ['All Programs', 'My Documents', 'My Recent Documents', 'My Pictures', 'My Music', 'My Computer', 'Control Panel', 'Printers and Faxes', 'Help and Support', 'Search', 'Run...', 'Log Off', 'Turn Off Computer'] },
	{ id: 'windows-vista', title: 'Windows Vista', start: ['All Programs', 'Documents', 'Pictures', 'Music', 'Games', 'Search', 'Recent Items', 'Computer', 'Network', 'Connect To', 'Control Panel', 'Default Programs', 'Help and Support', 'Shut down'] },
	{ id: 'windows-7', title: 'Windows 7', start: ['All Programs', 'Documents', 'Pictures', 'Music', 'Games', 'Computer', 'Control Panel', 'Devices and Printers', 'Default Programs', 'Help and Support', 'Shut down'] }
];

const text = "var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };";

const themeItems = (page) => page.eval(`(function () {
	${text}
	return $('ul.ui-contextmenu li').filter(function () { return text(this) === 'Themes'; }).first().children('ul').children('li').map(function () { return text(this); }).get();
}())`);

const startItems = (page) => page.eval(`(function () {
	${text}
	return $('ul[data-menu-type=start]').first().children('li.ui-menu-item').map(function () { return text(this); }).get();
}())`);

const openStart = async (page) => {
	await page.run("$('.emuos-taskbar-start-button').first().trigger('click')");
	await page.waitFor("$('ul[data-menu-type=start]').first().is(':visible')");
	await page.settle();
};

const closeStart = async (page) => {
	await page.run("$('.emuos-taskbar').taskbar('instance')._hideMenus()");
	await page.waitFor("!$('ul[data-menu-type=start]').first().is(':visible')");
};

// the boxes of the taskbar, the Start button and the open Start menu, and what the menu lists under All Programs (or Programs)
const look = (page) => page.eval(`(function () {
	${text}
	var box = function (el) { var r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
	var $menu = $('ul[data-menu-type=start]').first();
	var $programs = $menu.children('li').filter(function () { return $(this).attr('data-start-icon') === 'programs'; }).first();

	return {
		taskbar: box($('.emuos-taskbar')[0]),
		button: box($('.emuos-taskbar-start-button')[0]),
		menu: box($menu[0]),
		items: $menu.children('li.ui-menu-item').map(function () { return box(this); }).get(),
		folders: $programs.children('ul').children('li').map(function () { return text(this); }).get(),
		page: { w: window.innerWidth, h: window.innerHeight }
	};
}())`);

const openFolder = async (page, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.waitFor("$('.emuos-window.ui-dialog:visible').length > 0");
	await page.settle();
};

const windowLook = (page) => page.eval(`(function () {
	var $window = $('.emuos-window.ui-dialog:visible').last();
	var box = function (el) { var r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right) }; };
	var $bar = $window.children('.ui-dialog-titlebar');

	return {
		window: box($window[0]),
		bar: box($bar[0]),
		// the caption is the title bar's own, a picture behind it, or the frame of glass that it lies in
		background: getComputedStyle($bar[0]).backgroundImage + ' ' + getComputedStyle($bar[0], '::before').borderImageSource + ' ' + getComputedStyle($window[0]).backgroundImage,
		close: box($bar.find('.ui-dialog-titlebar-close')[0])
	};
}())`);

test('the themes of Windows 2000, XP, Vista and 7', async (t) => {
	const page = await startPage({ catalog: 'start', storage: { theme: 'windows-98', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('the Themes menu has every Windows, in the order they came out', async () => {
		await page.openDesktopMenu();

		const items = await themeItems(page);

		assert.deepEqual(items.slice(0, THEMES.length), THEMES);
		await page.closeMenu();
	});

	for (const theme of NEW) {
		await t.test(`${theme.title}: chosen from the menu, it is saved and draws its own taskbar, Start menu and windows`, async () => {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', theme.title);

			assert.equal(await page.eval(`$('html').hasClass('theme-${theme.id}')`), true);
			assert.equal(await page.eval("($('html').attr('class').match(/\\btheme-[a-z0-9-]+/g) || []).length"), 1, 'one theme class');
			assert.equal((await page.storage()).theme, theme.id);

			assert.deepEqual(await startItems(page), theme.start);
			await openStart(page);

			const shown = await look(page);

			assert.ok(shown.button.w > 0 && shown.button.h > 0, 'there is a Start button');
			assert.ok(shown.taskbar.bottom === shown.page.h && shown.taskbar.h >= 28, 'the taskbar is at the bottom: ' + JSON.stringify(shown.taskbar));
			assert.ok(shown.menu.bottom <= shown.taskbar.top + 2 && shown.menu.top >= 0 && shown.menu.left >= 0, 'the Start menu opens above the taskbar, on screen: ' + JSON.stringify(shown.menu));
			assert.ok(shown.items.every((item) => item.w > 0 && item.h > 0 && item.left >= shown.menu.left - 2 && item.right <= shown.menu.right + 2 && item.top >= shown.menu.top - 2 && item.bottom <= shown.menu.bottom + 2), 'every item is inside the menu: ' + JSON.stringify({ menu: shown.menu, items: shown.items }));

			// no two items lie on one another
			for (let a = 0; a < shown.items.length; a++) {
				for (let b = a + 1; b < shown.items.length; b++) {
					const one = shown.items[a];
					const two = shown.items[b];
					const over = Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1;

					assert.equal(over, false, `${theme.start[a]} and ${theme.start[b]} overlap`);
				}
			}

			assert.ok(shown.folders.includes('Gamma Programs'), 'the catalog folders are under it: ' + shown.folders.join(', '));
			await closeStart(page);

			await openFolder(page, 'Beta Folder');

			const window = await windowLook(page);

			assert.ok(window.bar.h >= 18 && window.bar.w >= window.window.w - 20, 'a title bar: ' + JSON.stringify(window.bar));
			assert.match(window.background, /gradient|url\(/, 'with the colours of the theme');
			assert.ok(window.close.w > 0 && window.close.right <= window.window.right && window.close.left > window.window.left + window.window.w / 2, 'the close button is at the right: ' + JSON.stringify(window.close));
			await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
			await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");
		});

		await t.test(`${theme.title}: a page that starts with it has its Start menu`, async () => {
			await page.reload({ theme: theme.id, lookandfeel: true });

			assert.equal(await page.eval(`$('html').hasClass('theme-${theme.id}')`), true);
			assert.deepEqual(await startItems(page), theme.start);
		});

		await t.test(`${theme.title}: on a phone, upright and on its side, the whole Start menu is on the screen`, async () => {
			for (const [width, height] of [[375, 700], [800, 380]]) {
				await page.resize(width, height);
				await page.waitFor(`$('.emuos-taskbar').outerWidth() <= ${width}`);
				await openStart(page);

				const shown = await look(page);

				assert.ok(shown.menu.left >= 0 && shown.menu.right <= width + 1 && shown.menu.top >= 0 && shown.menu.bottom <= shown.taskbar.top + 2, `${width}x${height}: ` + JSON.stringify({ menu: shown.menu, taskbar: shown.taskbar }));
				await closeStart(page);
			}

			await page.resize(1400, 900);
			await page.waitFor("$('.emuos-taskbar').outerWidth() >= 1390 && $('.desktop').first().outerWidth() >= 1390");
			await openStart(page);
			assert.equal(await page.eval("$('ul[data-menu-type=start]')[0].style.transform"), '', 'on a big screen it has its own size again');
			await closeStart(page);
		});
	}

	await t.test('going back to Windows 98 brings back its Start menu', async () => {
		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 98');

		const items = await startItems(page);

		assert.ok(items.includes('Find') && items.includes('Log Off Guest...') && !items.includes('All Programs'), items.join(', '));
		await openStart(page);
		assert.ok((await look(page)).menu.w > 100);
		await closeStart(page);
	});

	await t.test('the classic Start menus: Windows 95 had no Windows Update, Favorites or Log Off, and Run has its dots', async () => {
		const later = ['Windows Update', 'Programs', 'Favorites', 'Documents', 'Settings', 'Find', 'Help', 'Run...', 'Log Off Guest...', 'Shut Down...'];
		const items = { 'Windows 95': ['Programs', 'Documents', 'Settings', 'Find', 'Help', 'Run...', 'Shut Down...'], 'Windows 98': later, 'Windows ME': later };

		// from the menu, there and back: 95 has a Start menu of its own, which 98 and ME must not keep
		for (const title of ['Windows 95', 'Windows 98', 'Windows 95', 'Windows ME']) {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', title);
			assert.deepEqual(await startItems(page), items[title], title);
		}

		await page.reload({ theme: 'windows-95', lookandfeel: true });
		assert.deepEqual(await startItems(page), items['Windows 95'], 'a page that starts with Windows 95');
	});

	await t.test('title bars: plain navy and grey in Windows 95, a fade from navy to blue in 98, and ME keeps the colours of 2000', async () => {
		await openFolder(page, 'Beta Folder');

		// the title bar of the window as the window in front has it (active true) or one behind
		const bar = (active) => page.eval(`(function () {
			var $bar = $('.emuos-window.ui-dialog:visible').last().children('.ui-dialog-titlebar');
			var was = $bar.hasClass('ui-state-active');

			$bar.toggleClass('ui-state-active', ${active});

			var style = getComputedStyle($bar[0]);
			var look = { image: style.backgroundImage, color: style.backgroundColor, text: style.color };

			$bar.toggleClass('ui-state-active', was);

			return look;
		}())`);

		await page.useTheme('windows-95');
		assert.deepEqual(await bar(true), { image: 'none', color: 'rgb(0, 0, 128)', text: 'rgb(255, 255, 255)' }, 'Windows 95, in front');
		assert.deepEqual(await bar(false), { image: 'none', color: 'rgb(128, 128, 128)', text: 'rgb(192, 192, 192)' }, 'Windows 95, behind');

		await page.useTheme('windows-98');

		const front = await bar(true);
		const behind = await bar(false);

		assert.match(front.image, /gradient\(.*rgb\(0, 0, 128\).*rgb\(16, 132, 208\)/, 'Windows 98, in front');
		assert.equal(front.text, 'rgb(255, 255, 255)');
		assert.match(behind.image, /gradient\(.*rgb\(128, 128, 128\).*rgb\(181, 181, 181\)/, 'Windows 98, behind');
		assert.equal(behind.text, 'rgb(192, 192, 192)');

		await page.useTheme('windows-me');
		assert.match((await bar(true)).image, /gradient\(.*rgb\(10, 36, 106\).*rgb\(166, 202, 240\)/, 'Windows ME is as it was');
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");
	});

	// the title bars of XP, Vista and 7 are taller than the others: their icon must be placed by its middle, not by its top edge, or it hangs over the window below
	await t.test('the icon of a window is level with its title, inside the title bar, under every theme, also when the window is maximized', async () => {
		await openFolder(page, 'Beta Folder');

		const read = () => page.eval(`(function () {
			var $window = $('.emuos-window.ui-dialog:visible').last();
			var middle = function (r) { return (r.top + r.bottom) / 2; };
			var bar = $window.children('.ui-dialog-titlebar')[0].getBoundingClientRect();
			var icon = $window.find('.emuos-window-icon')[0].getBoundingClientRect();
			var title = $window.find('.ui-dialog-title')[0].getBoundingClientRect();

			return { above: Math.round(icon.top - bar.top), below: Math.round(bar.bottom - icon.bottom), fromTitle: middle(icon) - middle(title) };
		}())`);
		const wrong = [];

		for (const maximized of [false, true]) {
			if (maximized) {
				await page.run("$('.emuos-window.ui-dialog:visible').last().find('.emuos-window-button-maximize-restore').trigger('click')");
				await page.waitFor("$('.emuos-window-maximized:visible').length > 0 && $('.emuos-window-maximizing').length === 0");
				await page.settle();
			}

			for (const id of ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7']) {
				await page.useTheme(id);

				const at = await read();

				if (at.above < 0 || at.below < 0 || Math.abs(at.fromTitle) > 1) {
					wrong.push(id + (maximized ? ' maximized' : '') + ': ' + JSON.stringify(at));
				}
			}
		}

		// (closed before the verdict: a window left open would fail the tests after this one too)
		await page.useTheme('windows-98');
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");

		assert.deepEqual(wrong, []);
	});

	// where the icons of a theme show: the folder on the desktop, Programs of the Start menu, and in a folder window its title bar (the open folder), the status bar's computer
	// and the pictures of the toolbar's buttons
	const icons = async () => {
		const shown = await page.eval(`(function () {
			var picture = function (el) { return el ? getComputedStyle(el).backgroundImage : ''; };
			var $folder = $('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Beta Folder'; });

			return { desktop: picture($folder.find('i.icon')[0]), programs: picture($('ul[data-menu-type=start]').first().children('li[data-start-icon=programs]').find('.emuos-start-menu-icon')[0]) };
		}())`);

		await openFolder(page, 'Beta Folder');
		Object.assign(shown, await page.eval(`(function () {
			var $window = $('.emuos-window.ui-dialog:visible').last();

			return { title: getComputedStyle($window.find('.emuos-window-icon')[0]).backgroundImage, computer: $window.find('.emuos-folder-status-right-icon').attr('src'), toolbar: $window.find('.emuos-folder-toolbar-button > .emuos-folder-toolbar-icon').map(function () { return getComputedStyle(this).backgroundImage.replace(/.*\\/|["')]+$/g, ''); }).get() };
		}())`));
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");

		return shown;
	};

	await t.test('Windows 95, 98 and ME draw the remastered icons, XP its own, Vista and 7 theirs, the other themes the plain ones', async () => {
		for (const title of ['Windows 98', 'Windows ME', 'Windows 95']) {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', title);
			await openStart(page);
			await closeStart(page);

			const shown = await icons();

			assert.match(shown.desktop, /icons\/classic\/folder\.svg/, title + ', the desktop');
			assert.match(shown.title, /icons\/classic\/folder-open\.svg/, title + ', the title bar');
			assert.match(shown.computer, /icons\/classic\/computer\.svg/, title + ', the status bar');
			assert.match(shown.programs, /icons\/classic\/programs\.svg/, title + ', the Start menu');
		}

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows XP');

		const xp = await icons();

		assert.match(xp.desktop, /icons\/xp\/folder\.svg/, 'XP, the desktop');
		assert.match(xp.title, /icons\/xp\/folder-open\.svg/, 'XP, the title bar');
		assert.match(xp.computer, /icons\/xp\/computer\.svg/, 'XP, the status bar');
		assert.deepEqual(xp.toolbar, ['back', 'forward', 'up', 'cut', 'copy', 'paste', 'undo', 'delete', 'properties', 'views'].map((name) => name + '.png'), 'XP, the toolbar');

		// XP's buttons were coloured all the time: the pointer on one does not swap in the picture of the other themes' hover
		await openFolder(page, 'Beta Folder');

		const up = await page.eval("(function () { var box = $('.emuos-window.ui-dialog:visible').last().find('.emuos-folder-btn-up')[0].getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; }())");

		await page.movePointer(up.x, up.y);
		assert.match(await page.eval("$('.emuos-folder-btn-up:hover').length + ' ' + getComputedStyle($('.emuos-folder-btn-up:visible .emuos-folder-toolbar-icon').last()[0]).backgroundImage"), /^1 .*windows-xp\/toolbar\/up\.png/, 'XP, under the pointer');
		await page.movePointer(0, 0);
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");
		// the folders under All Programs, in its fly-out
		assert.match(await page.eval("getComputedStyle($('ul[data-menu-type=start] li[data-start-icon=programs-small] .emuos-start-menu-icon')[0] || document.body).backgroundImage"), /icons\/xp\/folder-programs\.svg/, 'XP, All Programs');

		// Vista and 7 have one set between them; their toolbar stays, Windows having none of its own there
		for (const title of ['Windows Vista', 'Windows 7']) {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', title);

			const shown = await icons();

			assert.match(shown.desktop, /icons\/aero\/folder\.svg/, title + ', the desktop');
			assert.match(shown.title, /icons\/aero\/folder-open\.svg/, title + ', the title bar');
			assert.match(shown.computer, /icons\/aero\/computer\.svg/, title + ', the status bar');
			assert.deepEqual([...new Set(shown.toolbar)], ['browse-ui-icons-grayscale.png'], title + ', the toolbar');
			assert.match(await page.eval("getComputedStyle($('ul[data-menu-type=start] li[data-start-icon=programs-small] .emuos-start-menu-icon')[0] || document.body).backgroundImage"), /icons\/aero\/folder\.svg/, title + ', All Programs');
		}

		for (const title of ['Windows 2000', 'Basic']) {
			await page.openDesktopMenu();
			await page.chooseMenu('Themes', title);

			const shown = await icons();

			// (Basic draws flat folders of its own, Windows 2000 the plain ones)
			assert.match(shown.desktop, title === 'Basic' ? /icons\/flat\/folder\.svg/ : /icons\/desktop\/folder\.ico/, title + ', the desktop');
			assert.match(shown.computer, /my-computer\.ico/, title + ', the status bar');
			// (Basic has line icons of its own there, drawn by themes/basic/look.css: no picture)
			assert.deepEqual([...new Set(shown.toolbar)], [title === 'Basic' ? 'none' : 'browse-ui-icons-grayscale.png'], title + ', the toolbar');
			assert.doesNotMatch(shown.programs, /classic/, title + ', the Start menu');
		}
	});

	await t.test('the remastered icons of the Start menu are drawn as large as the ones they replace', async () => {
		// Windows 2000 still draws the icons that 98 replaced, so one page has both. The box a drawing takes inside the 32 px of a menu item (16 in a fly-out) is measured.
		const boxes = await page.eval(`(async function () {
			var items = { update: 32, programs: 32, 'programs-small': 16, favorites: 32, documents: 32, settings: 32, find: 32, help: 32, run: 32, logoff: 32, shutdown: 32, folder: 32, controlpanel: 32 };
			var drawn = async function (url, size) {
				var image = new Image(size, size);
				var canvas = document.createElement('canvas');

				image.src = url;
				await image.decode();
				canvas.width = canvas.height = size;
				canvas.getContext('2d').drawImage(image, 0, 0, size, size);

				var data = canvas.getContext('2d').getImageData(0, 0, size, size).data;
				var box = [size, size, -1, -1];

				for (var i = 3; i < data.length; i += 4) {
					if (data[i] > 40) {
						var x = ((i - 3) / 4) % size;
						var y = Math.floor((i - 3) / 4 / size);

						box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
					}
				}

				return { left: box[0], top: box[1], width: box[2] - box[0] + 1, height: box[3] - box[1] + 1 };
			};
			var html = document.documentElement;
			var before = html.className;
			var out = {};

			for (var item of Object.keys(items)) {
				var li = document.createElement('li');

				li.setAttribute('data-start-icon', item);
				li.innerHTML = '<span class="emuos-start-menu-icon"></span>';
				document.body.appendChild(li);
				out[item] = {};

				for (var theme of ['windows-2000', 'windows-98']) {
					html.className = 'emuos theme-' + theme;

					var url = getComputedStyle(li.firstChild).backgroundImage.slice(5, -2);

					out[item][theme === 'windows-98' ? 'now' : 'then'] = Object.assign({ file: url.split('/').pop() }, await drawn(url, items[item]));
				}

				li.remove();
			}

			html.className = before;

			return out;
		}())`);

		for (const [item, { then, now }] of Object.entries(boxes)) {
			assert.match(now.file, /\.svg$/, item + ' is remastered: ' + now.file);

			for (const side of ['left', 'top', 'width', 'height']) {
				assert.ok(Math.abs(now[side] - then[side]) <= 2, `${item}: ${side} ${now[side]} px, was ${then[side]} px (${JSON.stringify({ then, now })})`);
			}
		}
	});

	await t.test('a remastered icon is the pixel art where it is 16 px and the redraw where it is 48', async () => {
		const drawn = await page.eval(`(async function () {
			var url = 'assets/images/icons/classic/folder.svg';
			var svg = new DOMParser().parseFromString(await (await fetch(url)).text(), 'image/svg+xml');
			var part = function (size) { return svg.querySelector('image[data-size="' + size + '"]').getAttribute('xlink:href'); };
			var pixels = async function (src, size) {
				var image = new Image(size, size);
				var canvas = document.createElement('canvas');

				image.src = src;
				await image.decode();
				canvas.width = canvas.height = size;
				canvas.getContext('2d').drawImage(image, 0, 0, size, size);

				return canvas.getContext('2d').getImageData(0, 0, size, size).data.join();
			};

			return {
				small: await pixels(url, 16) === await pixels(part(16), 16),
				large: await pixels(url, 48) === await pixels(part(48), 48),
				twoDrawings: await pixels(part(16), 48) !== await pixels(part(48), 48)
			};
		}())`);

		assert.deepEqual(drawn, { small: true, large: true, twoDrawings: true });
	});

	// drawn the way a page draws an icon, as a picture, so the icon's own style says what shows of it
	await t.test('Emupedia TV of Windows XP has the orange logo of Emupedia on its screen', async () => {
		const orange = await page.eval(`(async function () {
			var image = new Image(256, 256);

			image.src = 'assets/images/icons/xp/emupedia-tv.svg';
			await image.decode();

			var canvas = document.createElement('canvas');
			var context = canvas.getContext('2d');

			canvas.width = canvas.height = 256;
			context.drawImage(image, 0, 0, 256, 256);

			// the middle of the screen: blue where nothing is on it
			var data = context.getImageData(112, 104, 64, 64).data;
			var count = 0;

			for (var i = 0; i < data.length; i += 4) {
				count += data[i] > 200 && data[i + 1] > 90 && data[i + 1] < 200 && data[i + 2] < 90 ? 1 : 0;
			}

			return count;
		}())`);

		assert.ok(orange > 300, 'orange pixels on the screen: ' + orange);
	});

	// The arrow that slides along the taskbar to the Start button was Windows 95's, and stayed until ME (Basic, EmuOS's own look, does without it). The text over the button was
	// "Click here to begin" up to XP; Vista and 7 say "Start". A page is loaded for each theme: any click takes the arrow away.
	await t.test('the arrow at the Start button shows under Windows 95, 98 and ME only, and Vista and 7 call the button Start', async () => {
		const ids = ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7'];
		const shown = [];

		for (const id of ids) {
			await page.reload({ theme: id, lookandfeel: true });
			shown.push([id, ...await page.eval(`(function () {
				var hint = $('.emuos-taskbar-begin-hint')[0];

				return [hint ? getComputedStyle(hint).display !== 'none' : 'no arrow was made', getComputedStyle($('.emuos-taskbar-start-button')[0], '::after').content];
			}())`)]);
		}

		const tip = '"Click here to begin"';

		assert.deepEqual(shown, [
			['basic', false, tip],
			['windows-3', false, tip],
			['windows-95', true, tip],
			['windows-98', true, tip],
			['windows-me', true, tip],
			['windows-2000', false, tip],
			['windows-xp', false, tip],
			['windows-vista', false, '"Start"'],
			['windows-7', false, '"Start"']
		], 'shown: ' + JSON.stringify(shown));
	});

	// XP keeps the states of a glyph one under another in one picture and moves the picture for the pointer: the two glyphs of EmuOS's own buttons have one drawing,
	// which was moved out of sight. Asked here: is there anything of the glyph inside its box, in the place the style puts it
	await t.test('every button of a title bar shows its glyph at rest, under the pointer and pressed, under every theme', async () => {
		const buttons = '.emuos-window.ui-dialog:visible .ui-dialog-titlebar > .ui-button:visible';

		await page.reload({ theme: 'windows-xp' });
		// a window with every button a title bar can have
		await page.run("$('<div></div>').window({ title: 'Buttons', help: 'Help', helpTitle: 'Buttons', newtab: true, newtabUrl: 'about:blank', fullscreen: true, width: 420, height: 200 })");
		await page.waitFor(`$('${buttons}').length === 6`);

		// how many pixels of the glyph of the nth button are inside its box
		const drawn = (nth) => page.eval(`(async function () {
			var icon = $($('${buttons}')[${nth}]).children('.ui-button-icon')[0];
			var style = getComputedStyle(icon);
			var image = new Image();

			image.src = style.backgroundImage.slice('url("'.length, -'")'.length);
			await image.decode();

			var canvas = document.createElement('canvas');

			canvas.width = Math.round(icon.getBoundingClientRect().width);
			canvas.height = Math.round(icon.getBoundingClientRect().height);

			var pen = canvas.getContext('2d', { willReadFrequently: true });
			var place = function (value, room, size) { return value.slice(-1) === '%' ? (room - size) * parseFloat(value) / 100 : parseFloat(value); };
			var at = style.backgroundPosition.split(' ');

			pen.drawImage(image, place(at[0], canvas.width, image.naturalWidth), place(at[1], canvas.height, image.naturalHeight));

			var data = pen.getImageData(0, 0, canvas.width, canvas.height).data;
			var solid = 0;

			for (var i = 3; i < data.length; i += 4) {
				solid += data[i] > 128 ? 1 : 0;
			}

			return solid;
		}())`);
		const wrong = {};

		for (const id of ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7']) {
			await page.useTheme(id);

			// (Windows 3.1 has no close button: its window menu closes)
			const at = await page.eval(`$('${buttons}').map(function () { var r = this.getBoundingClientRect(); return { name: (this.className.match(/emuos-window-button-([a-z-]+)|ui-dialog-titlebar-(close)/) || []).slice(1).join(''), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }).get()`);
			const missing = [];

			assert.ok(at.length >= 5, id + ': ' + at.length + ' buttons');

			for (let nth = 0; nth < at.length; nth++) {
				const states = {};

				await page.movePointer(5, 500);
				states['at rest'] = await drawn(nth);
				await page.movePointer(at[nth].x, at[nth].y);
				states['under the pointer'] = await drawn(nth);
				await page.pressPointer(at[nth].x, at[nth].y);
				states.pressed = await drawn(nth);
				// let go somewhere else: nothing is clicked
				await page.movePointer(5, 500);
				await page.releasePointer(5, 500);

				for (const [state, solid] of Object.entries(states)) {
					if (solid < 5) {
						missing.push(at[nth].name + ' ' + state);
					}
				}
			}

			if (missing.length) {
				wrong[id] = missing;
			}
		}

		await page.useTheme('windows-98');
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");

		assert.deepEqual(wrong, {});
	});

	// the tooltip is drawn inside the Start button: where a theme gives the buttons of the taskbar a stacking order of their own, the button of a window is painted over it
	await t.test('nothing covers the tooltip of the Start button, under every theme, with the button of a window beside it', async () => {
		await page.reload({ theme: 'windows-xp' });
		await openFolder(page, 'Beta Folder');
		// (for the test only: a tooltip lets the pointer through, and then it cannot be asked what lies on it)
		await page.run("$('<style>.emuos-taskbar-start-button[data-title]:after { pointer-events: auto !important; }</style>').appendTo('head')");

		const wrong = {};

		for (const id of ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7']) {
			await page.useTheme(id);

			// at the right end of the button, so that the tooltip reaches over what is beside it
			const pointer = await page.eval("(function () { var r = $('.emuos-taskbar-start-button')[0].getBoundingClientRect(); return { x: Math.round(r.right - 4), y: Math.round(r.top + r.height / 2) }; }())");

			await page.movePointer(pointer.x, pointer.y);
			await page.settle();

			const tooltip = await page.eval(`(function () {
				var button = $('.emuos-taskbar-start-button')[0];
				var own = getComputedStyle(button);
				var tip = getComputedStyle(button, '::after');
				var sum = function (names) { return names.reduce(function (total, name) { return total + parseFloat(tip[name]); }, 0); };
				var outer = tip.boxSizing === 'border-box';
				var left = button.getBoundingClientRect().left + parseFloat(own.borderLeftWidth) + parseFloat(tip.left);
				var top = button.getBoundingClientRect().top + parseFloat(own.borderTopWidth) + parseFloat(tip.top);
				var width = parseFloat(tip.width) + (outer ? 0 : sum(['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']));
				var height = parseFloat(tip.height) + (outer ? 0 : sum(['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']));
				var covered = [];

				[0.05, 0.5, 0.95].forEach(function (across) {
					[0.1, 0.5, 0.9].forEach(function (down) {
						var hit = document.elementFromPoint(left + width * across, top + height * down);

						if (!hit || !button.contains(hit)) {
							covered.push(across + ',' + down + ' under ' + (hit ? hit.className.split(' ')[0] || hit.tagName : 'nothing'));
						}
					});
				});

				var box = button.getBoundingClientRect();

				if (!button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))) {
					covered.push('the button itself');
				}

				return { shown: tip.visibility, covered: covered };
			}())`);

			if (tooltip.shown !== 'visible' || tooltip.covered.length) {
				wrong[id] = tooltip;
			}

			await page.movePointer(5, 5);
		}

		await page.useTheme('windows-98');
		await page.run("$('.emuos-window.ui-dialog:visible').last().find('.ui-dialog-titlebar-close').trigger('click')");
		await page.waitFor("$('.emuos-window.ui-dialog:visible').length === 0");

		assert.deepEqual(wrong, {});
	});

	// jQuery UI centres the picture of an icon-only button, and puts that of the other buttons on their line of text, some pixels higher
	await t.test('the pictures of the notification area are level with the clock, on buttons of one width, under every theme', async () => {
		await page.reload({ theme: 'windows-xp' });

		const read = () => page.eval(`(function () {
			var $container = $('.emuos-taskbar-system-buttons-container');
			var middle = function (r) { return (r.top + r.bottom) / 2; };
			var time = document.createRange();

			time.selectNodeContents($container.children('.emuos-taskbar-clock')[0]);

			var clock = middle(time.getBoundingClientRect());

			// (Windows 7 shows the desktop by a sliver with no picture)
			return $container.children('.ui-button:visible').not('.emuos-taskbar-clock').filter(function () { return $(this).children('.ui-button-icon:visible').length > 0; }).map(function () {
				var button = this.getBoundingClientRect();
				var icon = $(this).children('.ui-button-icon')[0].getBoundingClientRect();

				return { off: middle(icon) - clock, place: Math.round(icon.left - button.left) + ' in ' + Math.round(button.width) };
			}).get();
		}())`);
		const wrong = {};

		for (const id of ['basic', 'windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7']) {
			await page.useTheme(id);

			const buttons = await read();
			const places = [...new Set(buttons.map((button) => button.place))];

			if (buttons.length < 3 || places.length > 1 || buttons.some((button) => Math.abs(button.off) > 1)) {
				wrong[id] = { fromTheClock: buttons.map((button) => Math.round(button.off * 10) / 10), places };
			}
		}

		assert.deepEqual(wrong, {});
	});

	// XP's notification area had small pictures in colour, Vista's and 7's had white ones. The grey glyphs of jQuery UI, turned over, are a grey that is lost on blue
	// and on black. The network button is asked for both of its states: its class says which.
	await t.test('the notification area: Windows XP has its own little pictures, Vista and 7 glyphs that are white', async () => {
		const container = '.emuos-taskbar-system-buttons-container';
		const pictures = () => page.eval(`(async function () {
			var out = {};

			for (var name of ['comment', 'signal', 'alert', 'arrow-4-diag', 'minusthick']) {
				var $icon = name === 'alert' ? $('.emuos-taskbar-network-monitor .ui-button-icon') : $('${container} .ui-button-icon.ui-icon-' + name);

				if (name === 'alert') {
					$icon.removeClass('ui-icon-signal').addClass('ui-icon-alert');
				}

				var style = getComputedStyle($icon[0]);
				var address = (style.backgroundImage.match(/url\\("(.*)"\\)/) || [])[1];
				var image = new Image();

				image.src = address;
				await image.decode();

				out[name] = [address.replace(/^.*assets\\/images\\//, ''), image.naturalWidth + 'x' + image.naturalHeight, style.filter].join(' ');

				if (name === 'alert') {
					$icon.removeClass('ui-icon-alert').addClass('ui-icon-signal');
				}
			}

			return out;
		}())`);
		const own = (file) => 'themes/windows-xp/' + file + '.png 16x16 none';
		const expected = { comment: own('tray-chat'), signal: own('tray-network'), alert: own('tray-network-offline'), 'arrow-4-diag': own('tray-fullscreen'), minusthick: own('tray-desktop') };

		await page.reload({ theme: 'windows-xp' });
		assert.deepEqual(await pictures(), expected);

		// jQuery UI puts a glyph of another shade on a button under the pointer
		const chat = await page.eval(`(function () { var r = $('${container} .ui-icon-comment')[0].getBoundingClientRect(); return { x: Math.round(r.left + 8), y: Math.round(r.top + 8) }; }())`);

		await page.movePointer(chat.x, chat.y);
		await page.settle();
		assert.deepEqual(await pictures(), expected, 'with the pointer on the first of them');
		await page.movePointer(5, 5);

		for (const theme of ['windows-vista', 'windows-7']) {
			await page.useTheme(theme);

			const shot = await page.screenshotData();
			const brightest = await page.eval(`(async function (b64) {
				var image = new Image();

				image.src = 'data:image/png;base64,' + b64;
				await image.decode();

				var canvas = document.createElement('canvas');

				canvas.width = image.width;
				canvas.height = image.height;

				var pen = canvas.getContext('2d', { willReadFrequently: true });

				pen.drawImage(image, 0, 0);

				return $('${container} .ui-button-icon:visible').map(function () {
					var r = this.getBoundingClientRect();
					var data = pen.getImageData(r.left, r.top, r.width, r.height).data;
					var most = 0;

					for (var i = 0; i < data.length; i += 4) {
						most = Math.max(most, Math.min(data[i], data[i + 1], data[i + 2]));
					}

					return most;
				}).get();
			}(${JSON.stringify(shot)}))`);

			// (Windows 7 shows the desktop by a sliver with no glyph at the end of the taskbar, so it has one fewer)
			assert.ok(brightest.length >= 3 && brightest.every((value) => value >= 230), theme + ': the whitest pixel of each glyph: ' + JSON.stringify(brightest));
		}
	});
});

// Basic is EmuOS's own look (themes/basic/look.css): light and flat from the Start menu to the windows, nothing of it the bare jQuery UI one or the grey of Windows 9x.
test('the Basic theme', async (t) => {
	const page = await startPage({ catalog: 'start', storage: { theme: 'basic' } });

	t.after(() => page.close());

	// these properties of the first visible element of a jQuery selector (or of one of its ::before and ::after)
	const style = (selector, properties, pseudo = null) => page.eval(`(function () {
		var el = $(${JSON.stringify(selector)}).filter(':visible')[0];
		var computed = el ? getComputedStyle(el, ${JSON.stringify(pseudo)}) : null;

		return ${JSON.stringify(properties)}.map(function (property) { return computed ? computed[property] : 'no ' + ${JSON.stringify(selector)}; });
	}())`);
	const edges = "function (el) { var r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }";
	const white = ['rgb(255, 255, 255)', '10px', '13px'];

	await t.test('the Start menu stands over the Start button, as wide as a menu and not as the screen, each item with an icon of its own', async () => {
		await openStart(page);

		const shown = await look(page);

		assert.ok(shown.menu.w >= 240 && shown.menu.w <= 320 && shown.menu.left <= 12 && shown.menu.bottom <= shown.taskbar.top + 2 && shown.menu.top >= 0, 'the menu: ' + JSON.stringify(shown.menu));
		assert.ok(shown.items.every((item) => item.h >= 28 && item.right <= shown.menu.right), 'roomy rows inside it: ' + JSON.stringify(shown.items));

		const icons = await page.eval("$('ul[data-menu-type=start]').first().children('li[data-start-icon]').map(function () { return getComputedStyle($(this).children('.ui-menu-item-wrapper')[0], '::before').maskImage; }).get()");

		assert.ok(icons.length >= 8 && icons.every((icon) => icon.startsWith('url(')), 'every item has an icon: ' + JSON.stringify(icons.map((icon) => icon.slice(0, 20))));
		assert.equal(new Set(icons).size, icons.length, 'and no two the same');
	});

	await t.test('a submenu opens beside the Start menu, not over it', async () => {
		const row = await page.eval("(function () { var r = $('ul[data-menu-type=start] > li[data-start-icon=programs]')[0].getBoundingClientRect(); return { x: Math.round(r.left + 60), y: Math.round(r.top + r.height / 2) }; }())");

		await page.movePointer(row.x, row.y);
		await page.waitFor("$('ul[data-menu-type=start] > li[data-start-icon=programs] > ul:visible').length === 1");
		await page.settle();

		const [menu, submenu] = await page.eval(`[$('ul[data-menu-type=start]')[0], $('ul[data-menu-type=start] > li[data-start-icon=programs] > ul')[0]].map(${edges})`);

		assert.ok(submenu.left >= menu.right - 4, 'beside it: ' + JSON.stringify({ menu, submenu }));
		assert.ok(submenu.top >= 0 && submenu.bottom <= 900, 'on the screen: ' + JSON.stringify(submenu));
		// (the arrow jQuery UI puts on the item is gone once the submenu is open, so the theme draws its own)
		assert.match(await page.eval("getComputedStyle($('ul[data-menu-type=start] > li[data-start-icon=programs] > .ui-menu-item-wrapper')[0], '::after').maskImage"), /^url\(/, 'the open item keeps its arrow');
		await closeStart(page);
	});

	await t.test('the names under the desktop icons are in Segoe UI, not in the serif of the browser', async () => {
		assert.match((await style('a.emuos-desktop-icon span', ['fontFamily']))[0], /^"?Segoe UI/);
	});

	await t.test('the version in the corner of the desktop stands clear of the taskbar, which is taller here than the 28 px it was placed for', async () => {
		const [bottom, font, taskbar] = await page.eval("(function () { var corner = getComputedStyle(document.body, '::after'); return [parseFloat(corner.bottom), corner.fontFamily, $('.emuos-taskbar')[0].offsetHeight]; }())");

		assert.ok(bottom >= taskbar, bottom + ' px from the bottom of the screen, over a taskbar ' + taskbar + ' px high');
		assert.match(font, /^"?Segoe UI/);
	});

	await t.test('the Start button carries the Emupedia logo, with the Santa hat at Christmas', async () => {
		const icon = async (xmas) => {
			await page.run(`$('html').toggleClass('emuos-xmas-logo', ${xmas})`);

			return (await style('.emuos-taskbar-start-button .ui-button-icon', ['backgroundImage']))[0];
		};

		assert.match(await icon(false), /logos\/emupedia\/emupedia-logo\.svg/);
		assert.match(await icon(true), /logos\/emupedia\/emupedia-logo-xmas\.svg/);
	});

	await t.test('the buttons of the notification area are flat, of one height on one line, and the clock still opens the calendar', async () => {
		const buttons = await page.eval("$('.emuos-taskbar-system-buttons-container > .ui-button:visible').map(function () { var r = this.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top), border: getComputedStyle(this).borderTopColor }; }).get()");

		assert.ok(buttons.length >= 3, 'buttons: ' + buttons.length);
		assert.equal(new Set(buttons.map((button) => button.h + ' at ' + button.top)).size, 1, JSON.stringify(buttons));
		assert.ok(buttons.every((button) => button.border === 'rgba(0, 0, 0, 0)'), 'no boxes: ' + JSON.stringify(buttons));

		await page.run("$('.emuos-taskbar-clock').trigger('click')");
		await page.waitFor("$('.emuos-taskbar-datepicker:visible').length === 1");

		const calendar = await page.eval(`(${edges})($('.emuos-taskbar-datepicker')[0])`);

		assert.ok(calendar.left >= 0 && calendar.right <= 1400 && calendar.top >= 0 && calendar.bottom <= 900, 'on the screen: ' + JSON.stringify(calendar));
		await page.run("$('.emuos-taskbar-clock').trigger('click')");
	});

	await t.test('a folder window is flat and light, its buttons with nothing to do are dimmed, and it has round corners until it is maximized', async () => {
		await openFolder(page, 'Beta Folder');

		assert.notEqual((await style('.emuos-folder-window', ['backgroundColor']))[0], 'rgb(192, 192, 192)');
		assert.deepEqual(await style('.emuos-folder-toolbars', ['boxShadow']), ['none']);

		const [off, shadow] = await style('.emuos-folder-btn-cut.is-disabled', ['color', 'textShadow']);

		assert.notEqual(off, (await style('.emuos-folder-btn-views', ['color']))[0], 'dimmed');
		assert.equal(shadow, 'none', 'and not embossed');
		assert.deepEqual(await style('.emuos-window.ui-dialog', ['borderTopLeftRadius']), ['10px']);

		await page.run("$('.emuos-window:visible .emuos-window-button-maximize-restore').first().trigger('click')");
		await page.waitFor("$('.emuos-window.emuos-window-maximized').length === 1");
		await page.settle();
		assert.deepEqual(await style('.emuos-window.emuos-window-maximized', ['borderTopLeftRadius']), ['0px']);
		await page.run("$('.emuos-window:visible .emuos-window-button-maximize-restore').first().trigger('click')");
		// the window gives itself the focus when its animation ends, which would close a menu opened before that
		await page.waitFor("$('.emuos-window-maximized, .emuos-window-maximizing, .emuos-window-restoring').length === 0");
		await page.sleep(300);
		await page.settle();
	});

	await t.test('the menus of a folder window and the right-click menu are white and rounded, like the Start menu', async () => {
		const file = "$('.emuos-folder-window:visible .emuos-folder-menubar-item').first().trigger($.Event('mousedown', { button: 0 }))";

		// (the right-click menu first: a folder window takes the focus back a moment after a menu of its own closes, and that closes a menu opened in between)
		await page.openDesktopMenu();
		assert.deepEqual(await style('ul.ui-contextmenu', ['backgroundColor', 'borderTopLeftRadius', 'fontSize']), white);

		// jQuery UI turns the icon of the item under the pointer white, which the pale highlight would hide
		const icon = await page.eval("(function () { var $menu = $('ul.ui-contextmenu:visible').first(); var $item = $menu.children('li').filter(function () { return /Refresh/.test($(this).text()); }).first(); $menu.menu('focus', null, $item); return getComputedStyle($item.find('.ui-icon-refresh')[0]).backgroundImage; }())");

		assert.doesNotMatch(icon, /ffffff/, 'the icon of the item under the pointer can be seen');
		await page.closeMenu();

		await page.run(file);
		await page.waitFor("$('.emuos-folder-menu:visible').length > 0", 2000);
		assert.deepEqual(await style('.emuos-folder-menu', ['backgroundColor', 'borderTopLeftRadius', 'fontSize']), white);
		await page.run(file);
		await page.settle();
	});

	await t.test('the buttons of the taskbar have no line under them: the pale highlight says which one is on', async () => {
		assert.deepEqual(await style('.emuos-taskbar-window-button.ui-state-active', ['boxShadow', 'backgroundColor']), ['none', 'rgb(216, 231, 255)']);

		await openStart(page);
		assert.deepEqual(await style('.emuos-taskbar-start-button', ['boxShadow']), ['none'], 'the Start button while its menu is open');
		await closeStart(page);
	});

	await t.test('a folder window has no empty margin round its content: the toolbar and the status bar reach its edges', async () => {
		assert.deepEqual(await style('.emuos-window-content:has(.emuos-folder-window)', ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']), ['0px', '0px', '0px', '0px']);
	});

	await t.test('the toolbar of a folder window has line icons of its own, not the pictures of Windows 9x, dimmed where there is nothing to do, and the address bar the flat folder', async () => {
		const icons = await page.eval("$('.emuos-folder-window:visible .emuos-folder-toolbar-button .emuos-folder-toolbar-icon').map(function () { var s = getComputedStyle(this); return { picture: s.backgroundImage, mask: s.maskImage, colour: s.backgroundColor, off: $(this).parent().hasClass('is-disabled') }; }).get()");

		assert.ok(icons.length >= 10, 'icons: ' + icons.length);
		assert.ok(icons.every((icon) => icon.picture === 'none' && icon.mask.startsWith('url(')), JSON.stringify(icons.map((icon) => [icon.picture.slice(0, 40), icon.mask.slice(0, 12)])));
		assert.equal(new Set(icons.map((icon) => icon.mask)).size, icons.length, 'no two the same');
		assert.notEqual(icons.filter((icon) => icon.off)[0].colour, icons.filter((icon) => !icon.off)[0].colour, 'dimmed');

		assert.match((await style('.emuos-folder-address-icon', ['backgroundImage']))[0], /icons\/flat\/folder-open\.svg/, 'the address bar');
	});

	await t.test('the panel at the side of a folder window and its status bar are plain: no clouds, no rainbow line, no Verdana, no picture of a computer', async () => {
		assert.deepEqual(await style('.emuos-folder-sidebar', ['backgroundImage']), ['none']);
		assert.deepEqual(await style('.emuos-folder-sidebar-divider', ['backgroundImage']), ['none']);

		for (const part of ['title', 'prompt']) {
			assert.match((await style('.emuos-folder-sidebar-' + part, ['fontFamily']))[0], /^"?Segoe UI/, part);
		}

		assert.equal(await page.eval("$('.emuos-folder-window:visible .emuos-folder-status-right-icon').is(':visible')"), false);
		assert.match((await style('.emuos-folder-status-right', ['maskImage'], '::before'))[0], /^url\(/, 'a line icon in its place');
		// one even bar: no grey of Windows and no shaded cells in it
		assert.deepEqual(await style('.emuos-folder-status', ['backgroundColor', 'borderTopColor']), ['rgb(246, 248, 251)', 'rgb(214, 221, 230)']);
		assert.deepEqual(await style('.emuos-folder-status-left', ['backgroundColor']), ['rgba(0, 0, 0, 0)']);
	});

	await t.test('a tooltip is not the pale yellow one of Windows', async () => {
		assert.deepEqual(await style('.emuos-taskbar-start-button[data-title]', ['backgroundColor'], '::after'), ['rgb(31, 41, 55)']);
	});

	// the menu is placed first and made a little wider after (by its padding and border): it has to be kept on the screen
	await t.test('the right-click menu opened at the right edge of the screen stays on it, under Basic and under Windows 98', async () => {
		for (const theme of ['basic', 'windows-98']) {
			await page.useTheme(theme);
			await page.closeMenu();
			await page.rightClickAt(1392, 500);

			const [right, width] = await page.eval("(function () { return [Math.round($('ul.ui-contextmenu:visible')[0].getBoundingClientRect().right), innerWidth]; }())");

			assert.ok(right <= width, theme + ': the menu ends at ' + right + ' on a screen ' + width + ' wide');
			await page.closeMenu();
		}

		await page.useTheme('basic');
	});

	// Basic is not a Windows: nothing there updates one
	await t.test('the Start menu of Basic has no Windows Update, and no line left above Programs; Windows 98 still has the item, and Basic loses it again', async () => {
		const own = ['Programs', 'Favorites', 'Documents', 'Settings', 'Find', 'Help', 'Run...', 'Log Off Guest...', 'Shut Down...'];
		const line = "$('ul[data-menu-type=start]').first().children().first().hasClass('ui-menu-divider')";

		assert.deepEqual(await startItems(page), own);
		assert.equal(await page.eval(line), false);

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Windows 98');
		assert.match((await startItems(page))[0], /Update$/);

		await page.openDesktopMenu();
		await page.chooseMenu('Themes', 'Basic');
		assert.deepEqual(await startItems(page), own, 'back');
		assert.equal(await page.eval(line), false);
	});

	await t.test('its style sheet touches no other theme: every rule begins with the class of Basic', async () => {
		const outside = await page.eval(`(function () {
			var sheet = Array.from(document.styleSheets).filter(function (s) { return /themes\\/basic\\/look\\.css/.test(s.href || ''); })[0];
			var selectors = sheet ? Array.from(sheet.cssRules).map(function (rule) { return rule.selectorText || ''; }).join(',') : 'no look.css';

			return selectors.split(',').map(function (s) { return s.trim(); }).filter(function (s) { return s && !/^(html)?\\.theme-basic\\b/.test(s); });
		}())`);

		assert.deepEqual(outside, []);
	});
});
