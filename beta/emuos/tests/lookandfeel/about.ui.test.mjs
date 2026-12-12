import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// Help > About EmuOS of a folder window opens the About dialog of the year the desktop shows. What each layout says is checked in about.test.mjs; here the page
// has to open it from the menu, draw what the rules say, keep it on the screen, and close it the ways a Windows dialog closes.
const dialogOpen = "$('.emuos-about').length > 0";
const dialogClosed = "$('.emuos-about').length === 0";

// Look and feel mode on or off, and the era a visitor chose in its menu, set the way the page keeps them; the dialog reads them each time it opens, so the page need not start again
const setMode = (page, on, year) => page.run(`var storage = require('simplestorage'); storage.set('lookandfeel', ${on ? 'true' : 'false'});${year ? ` storage.set('lookandfeelYear', ${year});` : ''}`);

// Help > About of the first folder window, the way a person does it: the mouse goes down on Help, then the last item of the menu is chosen (its name follows Look and
// feel mode, so it is found by place, not by name)
const chooseAbout = (page) => page.run(`
	var $folder = $('.emuos-folder-window').first();
	var $help = $folder.find('.emuos-folder-menubar-item').filter(function () { return $(this).text().replace(/\\s+/g, '').toLowerCase() === 'help'; }).first();
	$help.trigger($.Event('mousedown', { button: 0 }));
	var $menu = $folder.find('ul.emuos-folder-menu:visible').first();
	var $item = $menu.children('li').not('.ui-menu-divider').last();
	$menu.menu('focus', null, $item);
	$item.children().first().trigger('click');
`);

// the names of the items of the Help menu of the first folder window, as a person reads them when the menu is open (the menu is closed again after)
const helpItems = (page) => page.eval(`(function () {
	var $folder = $('.emuos-folder-window').first();
	var $help = $folder.find('.emuos-folder-menubar-item').filter(function () { return $(this).text().replace(/\\s+/g, '').toLowerCase() === 'help'; }).first();
	$help.trigger($.Event('mousedown', { button: 0 }));
	var $menu = $folder.find('ul.emuos-folder-menu:visible').first();
	var names = $menu.children('li').not('.ui-menu-divider').map(function () { return $(this).text().replace(/\\s+/g, ' ').trim(); }).get();
	var edge = $menu[0].getBoundingClientRect().right;
	// the box of a label is as wide as the menu lets it be: it is the text itself that has to be inside
	var inside = $menu.find('.emuos-folder-menu-label').get().every(function (label) { var range = document.createRange(); range.selectNodeContents(label); return range.getBoundingClientRect().right <= edge + 0.5; });
	$help.trigger($.Event('mousedown', { button: 0 }));
	return { names: names, inside: inside };
}())`);

const openAbout = async (page) => {
	await chooseAbout(page);
	// the dialog opens at once: when it does not, say so within seconds
	await page.waitFor(dialogOpen, 3000);
	await page.settle();
};

const closeAbout = async (page) => {
	await page.run("$('.emuos-about-ok').trigger('click')");
	await page.waitFor(dialogClosed);
};

// what the open dialog shows
const shown = (page) => page.eval(`(function () {
	var $box = $('.emuos-about').first();
	var text = function (name) { var $p = $box.find('.emuos-about-' + name); return $p.length ? $p.text() : null; };
	var title = $box.closest('.emuos-window').find('.ui-dialog-title').first().text();

	return {
		era: ($box.attr('class').match(/emuos-about-(win31|win9x|winme|winxp|aero|flat)\\b/) || [])[1],
		title: title,
		product: text('product'), version: text('version'), built: text('built'), mode: text('mode'), copyright: text('copyright'), memory: text('memory'), resources: text('resources'),
		licenseLead: text('license-lead'), licenseName: text('license-name'), licenseOrg: text('license-org'), paragraph: text('paragraph'),
		banner: $box.find('.emuos-about-banner').length > 0, logo: $box.find('.emuos-about-logo').length > 0
	};
}())`);

test('Help > About EmuOS opens the About dialog of the year the desktop shows', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	// the folder window that has the Help menu
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");

	const build = await page.eval('$sys.api.get_version()');

	// The name of the Help menu item follows Look and feel mode and the era, also while the window stays open. This test is the first to open the Help menu on purpose:
	// a menu fixes its width the first time it opens, and the next names (the longest is the Program Manager's) must not overflow it.
	await t.test('the Help menu names the item as the Windows of the year named it, and follows the mode and the era while the window stays open', async () => {
		const expected = [[2003, 'About Windows'], [1993, 'About Program Manager...'], [1996, 'About Windows 95'], [1998, 'About Windows 98'], [2000, 'About Windows'], [2020, 'About Windows'], [1998, 'About Windows 98']];

		for (const [year, name] of expected) {
			await setMode(page, true, year);

			const menu = await helpItems(page);

			assert.deepEqual(menu.names, ['Help Topics', name], `mode on, ${year}`);
			assert.ok(menu.inside, `mode on, ${year}: the name is inside the menu`);
		}

		// mode off: EmuOS's own name, whatever the theme (and the chosen era, which is kept in storage, does not matter)
		await setMode(page, false);

		const off = await helpItems(page);

		assert.deepEqual(off.names, ['Help Topics', 'About EmuOS'], 'mode off');
		assert.ok(off.inside, 'mode off: the name is inside the menu');

		await page.useTheme('windows-98');
		assert.deepEqual((await helpItems(page)).names, ['Help Topics', 'About EmuOS'], 'mode off, theme of 1998');
		await page.useTheme('windows-95');

		// and on again
		await setMode(page, true, 1993);
		assert.deepEqual((await helpItems(page)).names, ['Help Topics', 'About Program Manager...'], 'mode on again');
	});

	// what every layout has to do, whatever it says: be centred on its owner window, keep its lines on one line, and set the licence block apart
	const checkPlace = async () => {
		const placed = await page.eval(`(function () {
			var frame = $('.emuos-about').closest('.emuos-window')[0].getBoundingClientRect();
			var owner = $('.emuos-folder-window').first().closest('.emuos-window')[0].getBoundingClientRect();

			return { dx: Math.round((frame.left + frame.width / 2) - (owner.left + owner.width / 2)), dy: Math.round((frame.top + frame.height / 2) - (owner.top + owner.height / 2)) };
		}())`);

		assert.ok(Math.abs(placed.dx) <= 2 && Math.abs(placed.dy) <= 2, `centred on its owner window, it is off by ${placed.dx}, ${placed.dy}`);

		const wrapped = await page.eval("$('.emuos-about-text > div').not('.emuos-about-paragraph, .emuos-about-license-lead').filter(function () { return $(this).height() > parseFloat($(this).css('lineHeight')) * 1.5; }).map(function () { return $(this).text(); }).get()");

		assert.deepEqual(wrapped, [], 'lines that wrap (a paragraph and the licence sentence wrap, as they do in Windows)');

		// the licence block is set apart from the lines above it, as it is in every Windows dialog (the Windows 3.1 theme resets the margin and padding of every paragraph
		// of a window, which once took this space away: the lines are not paragraphs)
		const apart = await page.eval("(function () { var $lead = $('.emuos-about-license-lead'); var cs = getComputedStyle($lead[0]); return parseFloat(cs.paddingTop) + parseFloat(cs.marginTop); }())");

		assert.ok(apart >= 10, `the licence block has ${apart}px of room above it`);
		assert.equal(await page.eval("$('.emuos-message-box').length"), 0, 'not the "Not supported" message');
	};

	// the logos the layout was given: the custom properties of the Windows logos, and the picture the logo box draws
	const logos = () => page.eval(`(function () {
		var box = $('.emuos-about')[0];
		var banner = $('.emuos-about-banner')[0];
		var hero = getComputedStyle(box, '::before');

		return {
			logo: box.style.getPropertyValue('--about-logo'), bannerLogo: box.style.getPropertyValue('--about-banner-logo'), bannerImage: box.style.getPropertyValue('--about-banner-image'), hero: box.style.getPropertyValue('--about-hero'),
			drawn: $('.emuos-about-logo').length ? getComputedStyle($('.emuos-about-logo')[0]).backgroundImage : '', bannerDrawn: banner ? getComputedStyle(banner, '::before').backgroundImage : '', head: hero.content + ' ' + hero.backgroundImage
		};
	}())`);

	// Look and feel mode on: the dialog is the About dialog of the Windows of the year, with its text and its logo, and nothing of EmuOS in it but the licence organisation
	const WINDOWS = [
		[1993, 'win31', { title: 'About Program Manager', product: 'Microsoft Windows Program Manager', version: /^Version 3\.1$/, logo: 'windows-3x.svg' }],
		[1998, 'win9x', { title: 'About Windows', product: 'Microsoft (R) Windows', version: /^Windows 98$/, logo: 'windows-3x.svg' }],
		[2000, 'winme', { title: 'About Windows', product: 'Microsoft (R) Windows', version: /^Windows Millennium Edition$/, bannerImage: 'windows-me.svg' }],
		[2003, 'winxp', { title: 'About Windows', product: 'Microsoft ® Windows', version: /^Version 5\.1 \(Build 2600\./, bannerLogo: 'windows-2002-2012.svg', banner: 'Windows XP Professional' }],
		[2009, 'aero', { title: 'About Windows', product: 'Microsoft Windows', version: /^Version 6\.1 \(Build 7600\)$/, logo: 'windows-2002-2012.svg', bannerLogo: 'windows-2002-2012.svg', banner: 'Windows 7' }],
		[2020, 'flat', { title: 'About Windows', product: 'Microsoft Windows', version: /^Version 20H2 /, logo: 'windows-2012.svg', hero: 'windows-10-wordmark.svg' }]
	];

	for (const [year, era, says] of WINDOWS) {
		await t.test(`mode on, ${year}: the ${era} layout, as Windows shows it`, async () => {
			await setMode(page, true, year);
			await openAbout(page);

			const dialog = await shown(page);
			const art = await logos();

			assert.equal(dialog.era, era);
			assert.equal(dialog.title, says.title);
			assert.equal(dialog.product, says.product);
			assert.match(dialog.version, says.version);
			assert.equal(dialog.built, null, 'no EmuOS build line');
			assert.equal(dialog.banner, ['winme', 'winxp', 'aero'].includes(era), 'a banner in the ME, XP and Vista/7 layouts only');

			for (const [name, file] of [['logo', says.logo], ['bannerLogo', says.bannerLogo], ['bannerImage', says.bannerImage], ['hero', says.hero]]) {
				if (file) {
					assert.match(art[name], new RegExp(`assets/images/logos/windows/${file.replace('.', '\\.')}`), `the ${name} is ${file}: ${art[name]}`);
				} else {
					assert.equal(art[name], '', `no ${name} of Windows`);
				}
			}

			if (era === 'flat') {
				assert.match(art.head, /windows-10-wordmark\.svg/, 'the head of the dialog is the picture of Windows 10: ' + art.head);
				assert.doesNotMatch(art.head, /emupeda-2025/);
			} else if (!['winme', 'winxp'].includes(era)) {
				assert.doesNotMatch(art.drawn, /emupeda-2025/, 'no Emupedia logo in the body');
			}

			if (says.banner) {
				assert.equal(await page.eval("$('.emuos-about-wordmark').text()"), says.banner);
			}

			// nothing of EmuOS or Emupedia in what it says, except the organisation of the licence block of the old layouts
			const text = await page.eval("$('.emuos-about').clone().find('.emuos-about-license-org').remove().end().text()");

			assert.doesNotMatch(text, /EmuOS|Emupedia|1\.0 Beta/, 'the text of the Windows dialog: ' + text);

			if (era === 'win31') {
				assert.equal(dialog.mode, '386 Enhanced Mode');
				assert.match(dialog.memory, /^Memory: [\d,]+ KB Free$/);
				assert.match(dialog.resources, /^System Resources: \d+% Free$/);
				assert.equal(dialog.licenseLead, 'This product is licensed to:');
				assert.match(dialog.paragraph, /^Your serial number label is on the inside back cover/);
			} else if (era === 'win9x' || era === 'winme') {
				assert.match(dialog.memory, /^Physical memory available to Windows: [\d,]+ KB$/);
				assert.match(dialog.resources, /^System resources: \d+% Free$/);
				assert.equal(dialog.licenseName, 'Windows User');
			} else if (era === 'winxp') {
				assert.match(dialog.memory, /^Physical memory available to Windows: [\d,]+ KB$/);
				assert.equal(dialog.resources, null);
				assert.equal(dialog.licenseLead, 'This product is licensed under the terms of the End-User License Agreement to:');
			} else {
				assert.equal(dialog.memory, null);
				assert.match(dialog.paragraph, /^The Windows (7 Professional|10 Pro) operating system and its user interface are protected by trademark/);
				assert.equal(dialog.licenseLead, 'This product is licensed under the Microsoft Software License Terms to:');
			}

			await checkPlace();
			await closeAbout(page);
		});
	}

	// Look and feel mode off: the dialog is EmuOS's own, with the Emupedia logo, in the layout of the theme's year (Windows 3.1, 95, 98, ME; Basic has no year and shows today's)
	for (const [theme, era] of [['windows-3', 'win31'], ['windows-95', 'win9x'], ['windows-98', 'win9x'], ['windows-me', 'winme'], ['basic', 'flat']]) {
		await t.test(`mode off, ${theme}: the ${era} layout, EmuOS's own`, async () => {
			await setMode(page, false);
			await page.useTheme(theme);
			await openAbout(page);

			const dialog = await shown(page);
			const art = await logos();

			assert.equal(dialog.era, era);
			assert.equal(dialog.title, 'About EmuOS');
			assert.equal(dialog.product, 'EmuOS');
			assert.ok(dialog.version.includes(String(build)) || dialog.version === 'Version 1.0 Beta', `the version line has the build ${build}: ${dialog.version}`);
			assert.match(dialog.copyright, /Emupedia or its affiliates/);
			assert.equal(dialog.logo, !['winme', 'winxp'].includes(era), 'a logo beside the text, except in the ME and XP layouts, which have it in the banner');
			assert.equal(dialog.banner, ['winme', 'winxp', 'aero'].includes(era), 'a banner in the ME, XP and Vista/7 layouts only');
			assert.deepEqual([art.logo, art.bannerLogo, art.bannerImage, art.hero], ['', '', '', ''], 'no Windows logo');

			// the Emupedia logo of 2025, in the dialog (the small one) and in the banner or the head of the flat layout
			if (dialog.logo) {
				assert.match(art.drawn, /emupeda-2025-logo-v2-optimized\.png/, 'the logo of 2025');
			}

			if (era === 'flat') {
				assert.match(art.head, /emupeda-2025-logo-v2-optimized\.png/);
				assert.match(art.head, /EmuOS/, 'the name beside it');
			} else if (era === 'winme') {
				assert.match(art.bannerDrawn, /emupeda-2025-logo-v2-optimized\.png/);
			}

			if (era === 'win31') {
				assert.match(dialog.mode, /Enhanced Mode$/);
				assert.match(dialog.memory, /^Memory: [\d,]+ KB Free$/);
				assert.match(dialog.paragraph, /non-commercial testing and evaluation/);
			} else if (era === 'win9x' || era === 'winme') {
				assert.match(dialog.memory, /^Physical memory available to EmuOS: [\d,]+ KB$/);
				assert.equal(dialog.licenseName, 'Emupedia Visitor');
			} else {
				assert.equal(dialog.memory, null);
				assert.match(dialog.paragraph, /part of the Emupedia project/);
			}

			await checkPlace();
			await closeAbout(page);
		});
	}

	// the page is under the theme it was started with again (a page whose theme class differs from its saved theme takes the next window for a change of theme and forgets the chosen era)
	await page.useTheme('windows-95');

	await t.test('the resources line shows fewer percent when more windows are open', async () => {
		await setMode(page, true, 1993);
		await openAbout(page);

		const first = await shown(page);

		assert.equal(first.era, 'win31', 'the layout that has the resources line: ' + JSON.stringify(first));

		const few = Number(/(\d+)%/.exec(first.resources)[1]);

		await closeAbout(page);
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'WordCraft'; }).first().trigger('dblclick')");
		await page.waitFor("$('iframe#WordCraft').length === 1");
		await openAbout(page);

		const second = await shown(page);

		assert.equal(second.era, 'win31', 'the second dialog: ' + JSON.stringify(second));

		const more = Number(/(\d+)%/.exec(second.resources)[1]);

		assert.ok(more < few, `with one more window ${more}% is less than ${few}%`);
		await closeAbout(page);
	});

	await t.test('OK, Escape and Enter close it', async () => {
		await setMode(page, true, 1998);

		await openAbout(page);
		await page.run("$('.emuos-about-ok').trigger('click')");
		await page.waitFor(dialogClosed);

		await openAbout(page);
		await page.run("$('.emuos-about-ok').trigger($.Event('keydown', { which: 27, keyCode: 27 }))");
		await page.waitFor(dialogClosed);

		await openAbout(page);
		await page.run("$('.emuos-about-ok').trigger($.Event('keydown', { which: 13, keyCode: 13 }))");
		await page.waitFor(dialogClosed);
	});

	await t.test('choosing About twice leaves one dialog', async () => {
		await setMode(page, true, 2020);
		await openAbout(page);
		await chooseAbout(page);
		await page.settle();
		assert.equal(await page.eval("$('.emuos-about').length"), 1);
		await closeAbout(page);
	});

	await t.test('a build text with markup is shown as text, not as markup', async () => {
		await setMode(page, false);
		await page.useTheme('windows-95');
		await page.run("$sys.version = '<b>x</b>abcdefgh'");
		await openAbout(page);

		const dialog = await shown(page);

		assert.ok(dialog.version.includes('<b>x</b'), dialog.version);
		assert.equal(await page.eval("$('.emuos-about b').length"), 0, 'no element was made from the text');
		await closeAbout(page);
	});

	await t.test('the dialog and its OK button are inside a small screen, in a frame and a body from different years', async () => {
		// a page of its own under the frame of Windows 3.1, so that nothing of the other themes is left in the windows
		const small = await startPage({ storage: { theme: 'windows-3', lookandfeel: true } });

		try {
			await small.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Fixture Folder'; }).first().trigger('dblclick')");
			await small.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
			await small.resize(600, 420);

			for (const year of [1993, 2000, 2003, 2009, 2020]) {
				await setMode(small, true, year);
				await openAbout(small);

				const room = await small.eval(`(function () {
					var ok = $('.emuos-about-ok')[0].getBoundingClientRect();
					var frame = $('.emuos-about').closest('.emuos-window')[0].getBoundingClientRect();
					var floor = Math.round($('.taskbar')[0].getBoundingClientRect().top);

					return { okInside: ok.left >= 0 && ok.top >= 0 && ok.right <= innerWidth && ok.bottom <= floor, frameInside: frame.left >= -1 && frame.top >= -1 && frame.right <= innerWidth + 1 && frame.bottom <= floor + 1, ok: [ok.left, ok.top, ok.right, ok.bottom].map(Math.round), frame: [frame.left, frame.top, frame.right, frame.bottom].map(Math.round), screen: [innerWidth, floor] };
				}())`);

				assert.ok(room.okInside, `${year}: the OK button is on the screen ${JSON.stringify(room)}`);
				assert.ok(room.frameInside, `${year}: the dialog is on the screen ${JSON.stringify(room)}`);
				await closeAbout(small);
			}
		} finally {
			await small.close();
		}
	});
});
