import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// The Back, Forward and Up buttons of a folder window. A folder inside a folder (Console Games has Arcade, Nintendo (NES), ...) opens in the same window, like in Explorer: Up goes to the
// folder it is in, Back and Forward walk through the places the window has been, and the arrow beside Back and Forward lists them. None of them says "Not supported" (the buttons that are not
// done yet do).
const storage = { theme: 'windows-98' };

const state = (page) => page.eval(`(function () {
	var $f = $('.emuos-folder-window').first();
	var disabled = function (name) { return $f.find('.emuos-folder-btn-' + name).first().hasClass('is-disabled'); };

	return {
		windows: $('.emuos-folder-window').length,
		title: $f.closest('.emuos-window').find('.ui-dialog-title').first().text(),
		address: $f.find('.emuos-folder-address-input').first().val(),
		rows: $f.find('.emuos-folder-item span').map(function () { return $(this).text(); }).get(),
		up: !disabled('up'),
		back: !disabled('back'),
		forward: !disabled('forward'),
		notSupported: $('.ui-dialog-content, .emuos-window-content').filter(function () { return $(this).text().indexOf('Not supported') !== -1 && !$(this).find('.emuos-folder-window').length; }).length
	};
}())`);

// the real pointer, in the middle of the button
const press = async (page, selector) => {
	const point = await page.eval(`(function () {
		var r = $('.emuos-folder-window').first().find(${JSON.stringify(selector)}).first().get(0).getBoundingClientRect();
		return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
	}())`);

	await page.clickPointer(point.x, point.y);
	await page.sleep(350);
};

const openItem = async (page, name) => {
	await page.run(`$('.emuos-folder-window').first().find('.emuos-folder-item').filter(function () { return $(this).find('span').first().text() === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.sleep(500);
};

const openConsoleGames = async (page) => {
	await page.run("$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Console Games'; }).first().trigger('dblclick')");
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};

test('Up, Back and Forward walk through the folders of Console Games, and none says "Not supported"', async (t) => {
	const page = await startPage({ catalog: 'real', storage });

	t.after(() => page.close());

	await t.test('a window that has not been anywhere has the three buttons disabled, and pressing them does nothing', async () => {
		await openConsoleGames(page);

		const first = await state(page);

		assert.equal(first.title, 'Console Games');
		assert.deepEqual([first.up, first.back, first.forward], [false, false, false]);

		for (const button of ['.emuos-folder-btn-up', '.emuos-folder-btn-back', '.emuos-folder-btn-forward']) {
			await press(page, button);
		}

		assert.deepEqual(await state(page), first);
	});

	await t.test('opening Arcade stays in the window; Back and Up can be used, Forward cannot', async () => {
		await openItem(page, 'Arcade');

		const now = await state(page);

		assert.equal(now.windows, 1, 'the same window');
		assert.equal(now.title, 'Arcade');
		assert.equal(now.address, 'C:\\Desktop\\Console Games\\Arcade\\');
		assert.deepEqual(now.rows, ['Pac-Man', 'Street Fighter Alpha', 'Street Fighter Multiplayer']);
		assert.deepEqual([now.up, now.back, now.forward], [true, true, false]);
	});

	await t.test('Up goes to Console Games: no message, Up is then disabled, Back is enabled, Forward is not', async () => {
		await press(page, '.emuos-folder-btn-up');

		const now = await state(page);

		assert.equal(now.notSupported, 0, 'Up says "Not supported"');
		assert.equal(now.title, 'Console Games');
		assert.equal(now.address, 'C:\\Desktop\\Console Games\\');
		assert.deepEqual(now.rows, ['Arcade', 'Nintendo (NES)', 'PlayStation 1', 'Xbox']);
		assert.deepEqual([now.up, now.back, now.forward], [false, true, false]);
	});

	await t.test('Back returns to Arcade, and Forward is then enabled', async () => {
		await press(page, '.emuos-folder-btn-back');

		const now = await state(page);

		assert.equal(now.notSupported, 0);
		assert.equal(now.title, 'Arcade');
		assert.deepEqual([now.up, now.forward], [true, true]);
	});

	await t.test('Forward goes on to Console Games, and Forward is disabled again', async () => {
		await press(page, '.emuos-folder-btn-forward');

		const now = await state(page);

		assert.equal(now.notSupported, 0);
		assert.equal(now.title, 'Console Games');
		assert.equal(now.forward, false);
	});

	await t.test('going to another folder after Back drops what Forward would have gone to', async () => {
		await press(page, '.emuos-folder-btn-back');
		await openItem(page, 'Arcade');
		await press(page, '.emuos-folder-btn-up');
		await openItem(page, 'Xbox');

		const now = await state(page);

		assert.equal(now.title, 'Xbox');
		assert.equal(now.forward, false);
		assert.equal(now.notSupported, 0);
	});
});

test('the arrows beside Back and Forward list the places the window has been, and picking one goes there', async (t) => {
	const page = await startPage({ catalog: 'real', storage });

	t.after(() => page.close());

	await openConsoleGames(page);
	await openItem(page, 'Nintendo (NES)');
	await press(page, '.emuos-folder-btn-up');
	await openItem(page, 'Xbox');

	const listed = () => page.eval("$('.emuos-folder-history-item').map(function () { return $(this).text(); }).get()");

	await t.test('Back lists the earlier places, the nearest first', async () => {
		await press(page, '.emuos-folder-btn-back-dropdown');
		assert.deepEqual(await listed(), ['C:\\Desktop\\Console Games\\', 'C:\\Desktop\\Console Games\\Nintendo (NES)\\', 'C:\\Desktop\\Console Games\\']);
	});

	await t.test('picking the second one goes to Nintendo (NES), and Forward then lists the places after it', async () => {
		await page.run("$('.emuos-folder-history-item').eq(1).trigger('click')");
		await page.sleep(350);

		const now = await state(page);

		assert.equal(now.title, 'Nintendo (NES)');
		assert.deepEqual([now.back, now.forward], [true, true]);

		await press(page, '.emuos-folder-btn-forward-dropdown');
		assert.deepEqual(await listed(), ['C:\\Desktop\\Console Games\\', 'C:\\Desktop\\Console Games\\Xbox\\']);
		assert.equal((await state(page)).notSupported, 0);
	});
});
