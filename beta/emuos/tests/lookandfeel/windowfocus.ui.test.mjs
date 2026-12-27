import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The content of an app or a game is the iframe of its window. The keyboard goes to the frame when it has the focus, and a game that stops when it loses it (Phaser games do, on the blur of
// their window) needs it back. jQuery UI does not find an iframe tabbable, so a window that was given the focus again (when the About dialog that blocked it is closed, when it is activated)
// gave it to a button of its title bar or to nothing, and a click on the game did not make up for it: a game that stops the default action of a mouse press (Phaser does) keeps the browser
// from moving the focus into the frame. The window has to give the focus to its frame itself.
const storage = { theme: 'windows-98' };

const openApp = async (page, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.waitFor(`$('iframe#${name}').length === 1`);
	await page.waitFor(`(function () { try { return $('iframe#${name}')[0].contentDocument.readyState === 'complete'; } catch (e) { return false; } }())`);
	await standIn(page, name);
};

// the app stands in for a game: it stops the default action of a mouse press, and keeps a log of the focus of its window
const standIn = async (page, name) => {
	await page.run(`(function () {
		var w = $('iframe#${name}')[0].contentWindow;

		w.__focusLog = [];
		w.document.addEventListener('mousedown', function (event) { event.preventDefault(); }, true);
		w.addEventListener('focus', function () { w.__focusLog.push('focus'); });
		w.addEventListener('blur', function () { w.__focusLog.push('blur'); });
	}())`);
	await page.settle();
};

// does the window of the frame have the focus (the keyboard goes to it), and what its window saw of the focus, in order
const focusOf = (page, name) => page.eval(`(function () {
	var w = $('iframe#${name}')[0].contentWindow;

	return { focused: w.document.hasFocus(), log: w.__focusLog.join(' '), active: document.activeElement.tagName + (document.activeElement.id ? '#' + document.activeElement.id : '') };
}())`);

// a point on the window of this frame that no other window covers
const freePoint = (page, name) => page.eval(`(function () {
	var $window = $('iframe#${name}').closest('.emuos-window');
	var r = $window[0].getBoundingClientRect();

	for (var y = r.bottom - 8; y > r.top + 30; y -= 12) {
		for (var x = r.left + 8; x < r.right - 8; x += 12) {
			var hit = document.elementFromPoint(x, y);

			if (hit && $(hit).closest('.emuos-window')[0] === $window[0]) {
				return { x: Math.round(x), y: Math.round(y) };
			}
		}
	}

	return null;
}())`);

const centre = (page, selector) => page.eval(`(function () {
	var r = $(${JSON.stringify(selector)}).first()[0].getBoundingClientRect();

	return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}())`);

test('the window of a game has the focus again after the About dialog that blocked it is closed, and after it is activated', async (t) => {
	const page = await startPage({ storage });

	t.after(() => page.close());

	await t.test('closing the About dialog gives the focus back to the game, with no click on it', async () => {
		await openApp(page, 'WordCraft');
		assert.equal((await focusOf(page, 'WordCraft')).focused, true, 'a game that has just opened has the focus');

		const help = await centre(page, '.emuos-window:has(iframe#WordCraft) .emuos-window-button-help');

		await page.clickPointer(help.x, help.y);
		await page.waitFor("$('.emuos-window-type-help:visible').length === 1");
		assert.equal((await focusOf(page, 'WordCraft')).focused, false, 'the dialog has the focus: the game lost it, and a game like that pauses');

		const close = await centre(page, '.emuos-window-help-frame .ui-dialog-titlebar-close');

		await page.clickPointer(close.x, close.y);
		await page.waitFor("$('.emuos-window-type-help:visible').length === 0");

		const back = await focusOf(page, 'WordCraft');

		assert.equal(back.focused, true, 'the game has the focus again (the focus is now on ' + back.active + ')');
		assert.ok(/focus$/.test(back.log), 'its window saw the focus come back, last: ' + back.log);

		// and the game keeps it when it is clicked (its mouse press is not left to the browser)
		const frame = await centre(page, 'iframe#WordCraft');

		await page.clickPointer(frame.x, frame.y);
		assert.equal((await focusOf(page, 'WordCraft')).focused, true, 'still has it after a click');
	});

	// whatever took the focus from the frame (a button of the title bar, a field of another window), a click on the game has to bring it back
	await t.test('a click on the game gives it the focus, though the game stops the default of the press', async () => {
		await page.reload(storage);
		await openApp(page, 'WordCraft');
		await page.run("$('.emuos-window:has(iframe#WordCraft) .emuos-window-button-help')[0].focus()");
		assert.equal((await focusOf(page, 'WordCraft')).focused, false, 'a button of the title bar has the focus');

		const frame = await centre(page, 'iframe#WordCraft');

		await page.clickPointer(frame.x, frame.y);

		const clicked = await focusOf(page, 'WordCraft');

		assert.equal(clicked.focused, true, 'the click gave the game the focus (it is on ' + clicked.active + ')');
		assert.ok(/focus$/.test(clicked.log), 'its window saw the focus come: ' + clicked.log);
	});

	await t.test('and so it does in the next document of the frame, when the game loads another page', async () => {
		await page.run("$('iframe#WordCraft')[0].contentWindow.location.reload()");
		await page.waitFor("(function () { try { var d = $('iframe#WordCraft')[0].contentDocument; return d.readyState === 'complete' && !d.defaultView.__focusLog; } catch (e) { return false; } }())");
		await standIn(page, 'WordCraft');
		await page.run("$('.emuos-window:has(iframe#WordCraft) .emuos-window-button-help')[0].focus()");
		assert.equal((await focusOf(page, 'WordCraft')).focused, false, 'a button of the title bar has the focus');

		const frame = await centre(page, 'iframe#WordCraft');

		await page.clickPointer(frame.x, frame.y);
		assert.equal((await focusOf(page, 'WordCraft')).focused, true, 'the click gave the new document the focus');
	});

	await t.test('a window that was behind another one is given the focus when it is clicked, though the game stops the default of the click', async () => {
		await page.reload(storage);
		await openApp(page, 'WordCraft');
		await openApp(page, 'AniCraft');
		// (a window opens over the one before it: the second is moved aside, so that some of the first is left to click)
		await page.run("var $second = $('iframe#AniCraft').closest('.emuos-window'); $second.css('left', (parseInt($second.css('left'), 10) + 340) + 'px')");
		assert.equal((await focusOf(page, 'WordCraft')).focused, false, 'the game that was opened first lost the focus to the one opened after it');

		const point = await freePoint(page, 'WordCraft');

		assert.ok(point, 'some of the window of the first game is not covered by the second');
		await page.clickPointer(point.x, point.y);
		await page.settle();

		const first = await focusOf(page, 'WordCraft');

		assert.equal(first.focused, true, 'the first game has the focus after its window was clicked (the focus is on ' + first.active + ')');
		assert.equal((await focusOf(page, 'AniCraft')).focused, false, 'the second one lost it');
	});
});
