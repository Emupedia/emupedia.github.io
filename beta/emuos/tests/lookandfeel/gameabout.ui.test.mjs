import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The About dialog of a window (the ? button of its title bar): the credits of the entry and, when the entry says `disclaimer` or `disclaimer_abandoned`, that legal disclaimer in a tab of its own,
// so that the dialog is not as tall as both together.
const storage = { theme: 'windows-98' };
const DISCLAIMER = 'This software does not represent';

const openItem = async (page, folder, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(folder)}; }).first().trigger('dblclick')`);

	const item = `$('.emuos-folder-window .emuos-folder-item').filter(function () { return $(this).find('span').first().text() === ${JSON.stringify(name)}; }).first()`;

	await page.waitFor(`${item}.length === 1`);
	await page.run(`${item}.trigger('dblclick')`);
};
const openIcon = (page, name) => page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
// (the first: Notepad has `runonce`, it opens by itself on a first visit, and a double click on its icon opens it once more)
const frameOf = (name) => `$('iframe').filter(function () { return this.id === ${JSON.stringify(name)}; }).first()`;

// waits for the window of this entry, and stops the game in it: only the window is looked at, and a game that runs takes the processor of the whole run
const opened = async (page, name) => {
	await page.waitFor(`${frameOf(name)}.length === 1`);
	await page.run(`${frameOf(name)}.attr('src', 'about:blank')`);
};

// the About text of the window of this entry, as the window holds it
const aboutOf = async (page, name) => {
	await opened(page, name);

	return page.eval(`String(${frameOf(name)}.closest('.iframe').window('option', 'help'))`);
};

const openAbout = async (page, name) => {
	await opened(page, name);
	await page.run(`${frameOf(name)}.closest('.emuos-window').find('.emuos-window-button-help').trigger('click')`);
	await page.waitFor("$('.emuos-window-type-help:visible').length === 1");
};

// what a person sees of the About dialog: the tabs, which one is chosen, the text that shows and how tall the dialog is
const dialog = (page) => page.eval(`(function () {
	var $content = $('.emuos-window-type-help:visible');
	var tabs = $content.find('[role="tab"]');
	var panels = $content.find('[role="tabpanel"]').filter(function () { return getComputedStyle(this).visibility !== 'hidden'; });

	return {
		tabs: tabs.map(function () { return $(this).text(); }).get(),
		chosen: tabs.filter('[aria-selected="true"]').map(function () { return $(this).text(); }).get(),
		shown: panels.length ? panels.map(function () { return $(this).text(); }).get().join('|') : $content.text(),
		height: Math.round($content.closest('.emuos-window')[0].getBoundingClientRect().height)
	};
}())`);

const chooseTab = (page, label) => page.run(`$('.emuos-window-type-help:visible [role="tab"]').filter(function () { return $(this).text() === ${JSON.stringify(label)}; }).trigger('click')`);

// The Share Link is the foot of the About dialog: the link at the left, Copy Link at the right, under the credits (of General information, when there are tabs)
const foot = (page) => page.eval(`(function () {
	var content = $('.emuos-window-type-help:visible')[0];
	var row = content.querySelector('.emuos-share-link');
	var box = function (e) { var r = e.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
	var link = box(row.querySelector('a'));
	var button = box(row.querySelector('button'));
	var pane = content.querySelector('[role="tabpanel"]') || content;
	var style = getComputedStyle(pane);
	var inside = box(pane);
	var rules = $(pane).find('hr');

	return {
		linkFirst: link.right < button.left,
		underTheText: link.top >= box(rules[rules.length - 1] || pane).top,
		atTheRight: inside.right - parseFloat(style.paddingRight) - button.right,
		atTheBottom: inside.bottom - parseFloat(style.paddingBottom) - button.bottom
	};
}())`);

// One page for the tests of the real catalog and one for the fixture catalog: a test starts from a clean page by loading it again with its saved state (a start of a new page, with its
// own browser context and server, costs about twice as much, and these were 11 of them)
test('the About dialog of a game, on the real catalog', async (t) => {
	const page = await startPage({ catalog: 'real', storage });
	const fresh = async (state = storage) => {
		await page.resize(1400, 900);
		await page.reload(state);
	};

	t.after(() => page.close());

	await t.test('the About dialog of a game has two tabs: General information and Legal disclaimer', async () => {
		await fresh();
		await openItem(page, 'DOS Games', 'Doom 1');
		await openAbout(page, 'Doom 1');

		const general = await dialog(page);

		assert.deepEqual(general.tabs, ['General information', 'Legal disclaimer']);
		assert.deepEqual(general.chosen, ['General information']);
		assert.ok(general.shown.includes('Copy Link') && general.shown.includes('github.com/id-Software') && !general.shown.includes(DISCLAIMER), general.shown.slice(0, 300));

		await chooseTab(page, 'Legal disclaimer');

		const legal = await dialog(page);

		assert.deepEqual(legal.chosen, ['Legal disclaimer']);
		assert.ok(legal.shown.startsWith(DISCLAIMER), 'the text begins at once, the tab is its heading: ' + legal.shown.slice(0, 100));
		assert.ok(!legal.shown.includes('Copy Link'), 'the credits are not shown');
		assert.equal(legal.height, general.height, 'the dialog keeps its height');

		await chooseTab(page, 'General information');
		assert.deepEqual((await dialog(page)).chosen, ['General information']);

		// the arrow keys move between the tabs (the dialog is open, and at General information)
		for (const [key, label] of [['ArrowRight', 'Legal disclaimer'], ['ArrowLeft', 'General information']]) {
			await page.run(`(function () { var tab = $('.emuos-window-type-help:visible [role="tab"][aria-selected="true"]')[0]; tab.focus(); tab.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true })); }())`);

			assert.deepEqual((await dialog(page)).chosen, [label], key);
			assert.equal(await page.eval('document.activeElement.textContent'), label, key + ': the chosen tab has the focus');
		}
	});

	// XP, Vista and 7 drew these tabs as Windows 9x does, grey and bevelled
	await t.test('the tabs of the About dialog are Luna\'s under XP and Aero\'s under Vista and 7, the selected one joined to its page', async () => {
		await fresh();
		await openItem(page, 'DOS Games', 'Doom 1');
		await openAbout(page, 'Doom 1');

		// what draws the two tabs (the selected one first) and the page under them, and whether the selected tab covers the line at the top of the page
		const look = () => page.eval(`(async function () {
			var picture = async function (value) {
				var url = (value.match(/url\\("([^"]*)"\\)/) || [])[1];

				if (!url) {
					return 'none';
				}

				var image = new Image();

				image.src = url;
				await image.decode();

				return url.replace(/^.*images\\/themes\\//, '') + ' ' + image.naturalWidth + 'x' + image.naturalHeight;
			};
			var $content = $('.emuos-window-type-help:visible');
			var tabs = $content.find('.emuos-about-tab').get();
			var panels = $content.find('.emuos-about-panels')[0];
			var out = { tabs: [], bevel: [] };

			for (var tab of tabs) {
				out.tabs.push(await picture(getComputedStyle(tab, '::before').borderImageSource));
				out.bevel.push(getComputedStyle(tab).boxShadow !== 'none');
			}

			out.page = await picture(getComputedStyle(panels).borderImageSource);
			out.body = await picture(getComputedStyle(panels).backgroundImage);

			var first = tabs[0].getBoundingClientRect();

			out.joined = document.elementFromPoint(first.left + first.width / 2, panels.getBoundingClientRect().top + 0.5) === tabs[0];

			return out;
		}())`);
		const bevelled = { tabs: ['none', 'none'], bevel: [true, true], page: 'none', body: 'none', joined: true };
		const luna = { tabs: ['windows-xp/tab-selected.png 18x18', 'windows-xp/tab-normal.png 18x18'], bevel: [false, false], page: 'windows-xp/tab-pane.png 48x48', body: 'windows-xp/tab-body.png 10x600', joined: true };
		const aero = { tabs: ['windows-aero/tab-selected.png 5x19', 'windows-aero/tab-normal.png 5x19'], bevel: [false, false], page: 'none', body: 'none', joined: true };

		await page.movePointer(5, 5);

		for (const [theme, expected] of [['windows-98', bevelled], ['windows-xp', luna], ['windows-vista', aero], ['windows-7', aero]]) {
			await page.useTheme(theme);
			assert.deepEqual(await look(), expected, theme);
		}

		// under the pointer a tab has a picture of its own, orange on top in XP and blue in Aero
		for (const [theme, folder] of [['windows-xp', 'windows-xp'], ['windows-7', 'windows-aero']]) {
			await page.useTheme(theme);

			const at = await page.eval("(function () { var r = $('.emuos-window-type-help:visible .emuos-about-tab')[1].getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }())");

			await page.movePointer(at.x, at.y);
			assert.equal((await look()).tabs[1].split(' ')[0], folder + '/tab-hover.png', theme);
			await page.movePointer(5, 5);
		}
	});

	// (the disclaimer was added to the icons on the desktop only, so no game in a folder had it)
	await t.test('an entry in a folder has its disclaimer, once, as an icon on the desktop does', async () => {
		const abandoned = /no longer works on modern computer hardware/;
		const count = (about) => about.split(DISCLAIMER).length - 1;

		await fresh();
		await openItem(page, 'DOS Games', 'Doom 1');

		const doom1 = await aboutOf(page, 'Doom 1');

		assert.equal(count(doom1), 1, 'Doom 1');
		assert.match(doom1, abandoned, 'Doom 1 asks for the disclaimer of abandoned software');

		await openItem(page, 'Windows Games', 'Doom 3');

		const doom3 = await aboutOf(page, 'Doom 3');

		assert.equal(count(doom3), 1, 'Doom 3');
		assert.doesNotMatch(doom3, abandoned, 'Doom 3 asks for the plain disclaimer');

		await openIcon(page, 'Notepad');
		assert.equal(count(await aboutOf(page, 'Notepad')), 1, 'Notepad, an icon on the desktop');
	});

	// (Windows 3.1 has rules of its own for the content of a window)
	for (const theme of ['windows-98', 'windows-3']) {
		await t.test('the About dialog of a game is inside a short screen under ' + theme + ': what does not fit scrolls', async () => {
			await fresh({ theme });
			await page.resize(1000, 400);
			await openItem(page, 'DOS Games', 'Doom 1');
			await openAbout(page, 'Doom 1');

			const room = await page.eval(`(function () {
				var content = $('.emuos-window-type-help:visible')[0];
				var frame = $(content).closest('.emuos-window')[0].getBoundingClientRect();

				return { top: Math.round(frame.top), bottom: Math.round(frame.bottom), floor: Math.round($('.taskbar')[0].getBoundingClientRect().top), scrolls: content.scrollHeight > content.clientHeight && getComputedStyle(content).overflowY === 'auto' };
			}())`);

			assert.ok(room.top >= 0 && room.bottom <= room.floor + 1, `the dialog is on the screen ${JSON.stringify(room)}`);
			assert.ok(room.scrolls, `the text that does not fit scrolls ${JSON.stringify(room)}`);
		});
	}

	// The frame of the dialog holds all of its text: its height was fixed when it opened, smaller than the text grew to, and the bottom was cut off ("the bottom of the About dialog seems always cut-off")
	for (const theme of ['windows-95', 'windows-98', 'windows-me', 'basic', 'windows-3']) {
		await t.test('the About dialog of a game is not cut off at the bottom under ' + theme, async () => {
			await fresh({ theme });
			await openItem(page, 'Windows Games', 'SkiFree');
			await openAbout(page, 'SkiFree');

			const cut = await page.eval(`(function () {
				var content = $('.emuos-window-type-help:visible')[0];

				return Math.round(content.getBoundingClientRect().bottom - $(content).closest('.emuos-window')[0].getBoundingClientRect().bottom);
			}())`);

			assert.ok(cut <= 0, `the text goes ${cut} px below the frame of the dialog`);
		});
	}

	await t.test('the Share Link is at the foot of General information: the link at the left, Copy Link at the right', async () => {
		await fresh();
		await openItem(page, 'Windows Games', 'SkiFree');
		await openAbout(page, 'SkiFree');

		const row = await foot(page);

		assert.ok(row.linkFirst && row.underTheText, JSON.stringify(row));
		assert.ok(Math.abs(row.atTheRight) <= 3 && Math.abs(row.atTheBottom) <= 3, 'in the lower right corner of the page of the tab: ' + JSON.stringify(row));
	});
});

test('the About dialog of an entry that has no disclaimer: no tabs, and the Share Link at its foot too', async (t) => {
	const page = await startPage({ storage });

	t.after(() => page.close());

	await t.test('an entry without a disclaimer has no tabs', async () => {
		await openIcon(page, 'Plain App');
		await openAbout(page, 'Plain App');

		const about = await dialog(page);

		assert.deepEqual(about.tabs, []);
		assert.ok(about.shown.includes('Real credits for Plain App'), about.shown);
	});

	await t.test('the Share Link is at the foot of an About dialog without tabs too', async () => {
		await page.reload(storage);
		await openIcon(page, 'WordCraft');
		await openAbout(page, 'WordCraft');

		const text = await page.eval("$('.emuos-window-type-help:visible').text()");

		assert.ok(text.indexOf('Real credits for WordCraft') >= 0 && text.indexOf('Real credits for WordCraft') < text.indexOf('Share Link'), text);
		assert.ok(await page.eval("$('.emuos-window-type-help:visible .emuos-share-link a')[0].getBoundingClientRect().right < $('.emuos-window-type-help:visible .emuos-share-link button')[0].getBoundingClientRect().left"), 'the link at the left of the button');
	});
});
