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

			assert.match(shown.desktop, /icons\/desktop\/folder\.ico/, title + ', the desktop');
			assert.match(shown.computer, /my-computer\.ico/, title + ', the status bar');
			assert.deepEqual([...new Set(shown.toolbar)], ['browse-ui-icons-grayscale.png'], title + ', the toolbar');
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

	// The arrow that slides along the taskbar to the Start button was Windows 95's, and stayed until ME (Basic is EmuOS's own look and keeps it). The text over the button was
	// "Click here to begin" up to XP; Vista and 7 say "Start". A page is loaded for each theme: any click takes the arrow away.
	await t.test('the arrow at the Start button shows under Basic, Windows 95, 98 and ME only, and Vista and 7 call the button Start', async () => {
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
			['basic', true, tip],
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
});
