import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The Effects submenu of the Themes menu (the rules are in effects.js, checked in effects.test.mjs): EmuShell's own shaders over the pixels of the whole page, which HTML-in-Canvas
// gives. With it the page is drawn by a canvas (canvas[content=drawable] holds the desktop, the taskbar, the windows and the menus), and EmuShell's display draws the effect from
// that canvas over the screen; the HTML inside stays the page the mouse and the keyboard work on. Without it the menu is there and disabled.
const SUPPORT = "'content' in HTMLCanvasElement.prototype && typeof CanvasRenderingContext2D.prototype.drawElementImage === 'function' && typeof HTMLCanvasElement.prototype.requestPaint === 'function' && !!document.createElement('canvas').getContext('webgl2')";
const GROUPS = {
	'CRT': ['CRT', 'Flat CRT', 'zfast CRT', 'Dot mask', 'Phosphor', 'TV', 'TV (interlaced)'],
	'LCD and handhelds': ['LCD', 'Monochrome LCD', 'Bevel', 'Retro', 'Bead', 'Dot matrix'],
	'Colour': ['Grey', 'Game Boy green', 'Super Game Boy'],
	'Image': ['Neon', 'Emboss', 'Kuwahara', 'FXAA', 'FSR 1']
};

// what the effect has done to the page, and what is saved
const state = (page) => page.eval(`(function () {
	var canvas = document.querySelector('canvas[content=drawable]');
	var frame = canvas ? canvas.parentNode : null;
	var icon = document.querySelector('a.emuos-desktop-icon');
	var rect = icon ? icon.getBoundingClientRect() : null;
	var hit = rect ? document.elementFromPoint(Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)) : null;

	return {
		wrapped: !!canvas,
		pageInside: !!canvas && !!canvas.querySelector('.emuos-desktop') && !!canvas.querySelector('.emuos-taskbar-start-button'),
		desktopOutside: !!document.querySelector('.emuos-desktop') && !document.querySelector('.emuos-desktop').closest('canvas'),
		shown: !!frame && frame.classList.contains('effect'),
		effect: frame ? frame.getAttribute('data-effect') : null,
		displays: frame ? frame.querySelectorAll('canvas').length : 0,
		iconHit: !!hit && !!hit.closest('a.emuos-desktop-icon'),
		saved: JSON.parse(localStorage.getItem('simpleStorage') || '{}').effect || null
	};
}())`);
const pick = async (page, ...labels) => {
	await page.openDesktopMenu();
	await page.chooseMenu('Themes', 'Effects', ...labels);
};
const effectItemDisabled = async (page) => {
	await page.openDesktopMenu();
	await page.submenu('Themes');

	return page.eval("$('ul.ui-contextmenu:visible li').filter(function () { return $(this).children('.ui-menu-item-wrapper').first().text().trim() === 'Effects'; }).first().hasClass('ui-state-disabled')");
};

test('Effects submenu with HTML-in-Canvas: EmuShell\'s shaders over the whole page', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' } });

	t.after(() => page.close());

	if (!(await page.eval(SUPPORT))) {
		t.skip('the browser of the tests has no HTML-in-Canvas (Chrome 155 or later has it)');

		return;
	}

	await t.test('the Themes menu has Effects just before Seasonal Effects, enabled, with Off ticked and the four groups of EmuShell', async () => {
		await page.openDesktopMenu();

		const themes = await page.submenu('Themes');

		assert.equal(themes.indexOf('Effects'), themes.indexOf('Seasonal Effects') - 1, 'right before Seasonal Effects: ' + themes.join(' | '));
		assert.equal(await effectItemDisabled(page), false, 'enabled');
		assert.deepEqual(await page.submenu('Themes', 'Effects'), ['Off', '----', ...Object.keys(GROUPS)]);
		assert.deepEqual(await page.checked('Themes', 'Effects'), ['Off']);

		for (const [group, titles] of Object.entries(GROUPS)) {
			assert.deepEqual(await page.submenu('Themes', 'Effects', group), titles, group);
		}

		assert.deepEqual(await state(page), { wrapped: false, pageInside: false, desktopOutside: true, shown: false, effect: null, displays: 0, iconHit: true, saved: null });
	});

	// moving the page in the document loads the iframes in it again, so a window of an app restarts: that is asked first
	await t.test('turning an effect on or off while an app window is open asks first, and going from one effect to another does not', async () => {
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Plain App'; }).first().trigger('dblclick')");
		await page.waitFor("$('.emuos-window iframe').length > 0", 8000);
		await page.run("window.__asked = []; window.__answer = false; window.confirm = function (message) { window.__asked.push(message); return window.__answer; }");

		await pick(page, 'CRT', 'CRT');
		assert.equal(await page.eval('window.__asked.length'), 1, 'it asked');
		assert.match(await page.eval('window.__asked[0]'), /restarts the windows/);
		assert.equal((await state(page)).wrapped, false, 'no: nothing changed');
		assert.equal((await state(page)).saved, null);

		await page.run('window.__answer = true');
		await pick(page, 'CRT', 'CRT');
		await page.waitFor("document.querySelector('canvas[content=drawable]') && document.querySelector('canvas[content=drawable]').parentNode.classList.contains('effect')", 15000);
		assert.equal(await page.eval('window.__asked.length'), 2);
		assert.equal((await state(page)).effect, 'crt', 'yes: the effect is on');
		assert.equal(await page.eval("$('.emuos-window iframe').length"), 1, 'the app window is still there');

		await pick(page, 'CRT', 'TV');
		await page.waitFor("document.querySelector('canvas[content=drawable]').parentNode.getAttribute('data-effect') === 'tv'", 8000);
		assert.equal(await page.eval('window.__asked.length'), 2, 'another effect asked nothing');

		await pick(page, 'Off');
		assert.equal(await page.eval('window.__asked.length'), 3, 'Off asks too');
		await page.waitFor("!document.querySelector('canvas[content=drawable]')", 8000);
		await page.run("$('.emuos-window').first().find('.ui-dialog-titlebar-close, .emuos-window-close').first().trigger('click')");
	});

	await t.test('CRT: the page is drawn by a canvas, EmuShell\'s display shows the effect, the page still takes the mouse, and the choice is kept', async () => {
		await pick(page, 'CRT', 'CRT');
		await page.waitFor("document.querySelector('canvas[content=drawable]') && document.querySelector('canvas[content=drawable]').parentNode.classList.contains('effect')", 15000);

		const shown = await state(page);

		assert.deepEqual(shown, { wrapped: true, pageInside: true, desktopOutside: false, shown: true, effect: 'crt', displays: 2, iconHit: true, saved: 'crt' });
		assert.deepEqual(page.errors.filter((error) => /effect|canvas|shader/i.test(error)), []);

		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Effects', 'CRT'), ['CRT']);
	});

	// the dialog of a window is made of an element that is first put in the body and then moved into the dialog: the page must not take it back out of it
	await t.test('an app opened while the effect is on has its content (the iframe) and is drawn in the canvas', async () => {
		await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Plain App'; }).first().trigger('dblclick')");
		await page.waitFor("$('.emuos-window .ui-dialog-content iframe').length === 1", 8000);

		assert.equal(await page.eval("$('.emuos-window').closest('canvas[content=drawable]').length"), 1, 'the window is in the canvas');
		assert.equal(await page.eval("$('.emuos-window').first().children('.ui-dialog-content').length"), 1, 'the window has its content');
		assert.equal(await page.eval("$('.ui-dialog-content').filter(function () { return $(this).parent().hasClass('emuos-effect-page'); }).length"), 0, 'no content was taken out of its window');
		await page.run("$('.emuos-window').first().find('.ui-dialog-titlebar-close').first().trigger('click')");
	});

	await t.test('another effect is a switch of the shader: the same canvas, no reload of the page', async () => {
		await page.run("window.__effectCanvas = document.querySelector('canvas[content=drawable]')");
		await pick(page, 'CRT', 'TV');
		await page.waitFor("document.querySelector('canvas[content=drawable]').parentNode.getAttribute('data-effect') === 'tv'", 8000);

		assert.equal(await page.eval("window.__effectCanvas === document.querySelector('canvas[content=drawable]')"), true, 'the same canvas');
		assert.equal((await state(page)).saved, 'tv');

		await pick(page, 'Image', 'Neon');
		await page.waitFor("document.querySelector('canvas[content=drawable]').parentNode.getAttribute('data-effect') === 'neon'", 8000);
		assert.equal((await state(page)).shown, true);
	});

	// every one of the 21 has to compile on the graphics card (display.js reports one that does not, and then shows nothing: the frame loses its class "effect"). The effects are taken from the
	// list the menu is built from and started as the menu command does (the menu items of three of them are used above: the menu is made from that list, one entry per effect, so a walk
	// through four levels of menu for each of the 21 added nothing but seconds)
	await t.test('every effect of the list draws: its shader compiles and the display shows a picture', async () => {
		const keys = await page.eval("require('effects').list.map(function (effect) { return effect.key; })");

		assert.equal(keys.length, Object.values(GROUPS).flat().length, 'the list has the effects of the menu');

		for (const key of keys) {
			await page.run(`require('screeneffect').start(${JSON.stringify(key)})`);
			await page.waitFor(`(function () { var frame = document.querySelector('canvas[content=drawable]').parentNode; return frame.getAttribute('data-effect') === ${JSON.stringify(key)} && frame.classList.contains('effect'); }())`, 8000).catch((error) => {
				throw new Error(key + ' shows no picture: ' + error.message);
			});
			// the frame keeps the class of the effect before until the new one has been tried: give it three frames (a shader that does not compile hides the display then)
			await page.eval('new Promise(function (resolve) { var frames = 0; (function next() { requestAnimationFrame(function () { setTimeout(function () { frames++ < 3 ? next() : resolve(true); }, 0); }); }()); })');
			assert.equal(await page.eval("document.querySelector('canvas[content=drawable]').parentNode.querySelector('canvas.display').hidden"), false, key + ': the display is shown after three frames');
			assert.equal(await page.eval("document.querySelector('canvas[content=drawable]').parentNode.classList.contains('effect')"), true, key + ': the frame still shows the effect');
		}

		assert.deepEqual(page.errors.filter((error) => /effect|shader|canvas|webgl/i.test(error)), []);
	});

	await t.test('something the page adds later (a menu, a window) is drawn too: it goes into the canvas', async () => {
		await page.openDesktopMenu();
		assert.equal(await page.eval("$('ul.ui-contextmenu:visible').first().closest('canvas[content=drawable]').length"), 1, 'the open menu is inside the canvas');
		await page.closeMenu();
	});

	await t.test('Off puts the page back out of the canvas, into the body, takes the display away and forgets the choice', async () => {
		await pick(page, 'Off');
		await page.waitFor("!document.querySelector('canvas[content=drawable]')", 8000);

		assert.deepEqual(await state(page), { wrapped: false, pageInside: false, desktopOutside: true, shown: false, effect: null, displays: 0, iconHit: true, saved: null });
		assert.equal(await page.eval("document.querySelectorAll('canvas[content]').length"), 0);
	});

	await t.test('a page started with a saved effect has it from the start, and a saved value that is no effect is ignored', async () => {
		await page.reload({ theme: 'windows-98', effect: 'crt' });
		await page.waitFor("document.querySelector('canvas[content=drawable]') && document.querySelector('canvas[content=drawable]').parentNode.classList.contains('effect')", 15000);
		assert.equal((await state(page)).effect, 'crt');
		assert.equal((await state(page)).pageInside, true);

		// (the other values are told apart in effects.test.mjs; here it is the page that ignores one: a name in the wrong case, and a value that is no string)
		for (const value of ['CRT', 3]) {
			await page.reload({ theme: 'windows-98', effect: value });
			assert.equal((await state(page)).wrapped, false, JSON.stringify(value) + ' is not an effect');
		}
	});
});

test('Effects submenu without HTML-in-Canvas: the menu is there and disabled, a saved effect is left alone, the page works as it did', async (t) => {
	// the browser lacks the method that draws HTML into a canvas
	const page = await startPage({ storage: { theme: 'windows-98', effect: 'crt' }, prelude: 'try { delete CanvasRenderingContext2D.prototype.drawElementImage; } catch (e) {}' });

	t.after(() => page.close());

	assert.equal(await page.eval(SUPPORT), false, 'the stand-in browser has no support');
	assert.equal(await effectItemDisabled(page), true, 'the Effects item is disabled');

	const kept = await state(page);

	assert.equal(kept.wrapped, false, 'nothing was wrapped');
	assert.equal(kept.desktopOutside, true);
	assert.equal(kept.iconHit, true);
	assert.equal(kept.saved, 'crt', 'the choice stays saved, for a browser that has the feature');
});
