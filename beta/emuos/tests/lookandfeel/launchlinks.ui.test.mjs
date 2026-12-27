import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// What an entry of the catalog `requires` of the browser (the WebAssembly or canvas build of a game) decides the address it opens, in a folder as for an icon on the desktop.
const storage = { theme: 'windows-98' };

const openFolder = async (page, name) => {
	await page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
};

const openItem = async (page, name) => {
	const item = `$('.emuos-folder-window .emuos-folder-item').filter(function () { return $(this).find('span').first().text() === ${JSON.stringify(name)}; }).first()`;

	await page.waitFor(`${item}.length === 1`);
	await page.run(`${item}.trigger('dblclick')`);
};

// the address of the frame of the window that was opened for this entry
const frameOf = async (page, name) => {
	const src = `$('iframe').filter(function () { return this.id === ${JSON.stringify(name)}; }).attr('src')`;

	await page.waitFor(`!!${src}`);

	return page.eval(src);
};

// One page for both (the real catalog); the second starts from the page loaded again, so that no window of the first is open (Doom 1 would be, and the test would pass for nothing).
test('what an entry requires of the browser decides the address it opens', async (t) => {
	const page = await startPage({ catalog: 'real', storage });

	t.after(() => page.close());

	// The Share Link in the About dialog of an entry is of the link the catalog gives it (Doom: the asm.js page), and links like that have been passed around: they still find the entry, which now opens
	// what it requires.
	await t.test('an address shared with the link of the catalog still opens the entry, though what it requires gave it another', async () => {
		await page.run("location.hash = '#/emupedia-game-doom1/asmjs'");
		assert.equal(await frameOf(page, 'Doom 1'), '/emupedia-game-doom1/');
	});

	await t.test('an entry in a folder gets what it requires of the browser, as an icon on the desktop does', async () => {
		await page.reload(storage);
		await openFolder(page, 'DOS Games');

		for (const [name, link] of [['Doom 1', '/emupedia-game-doom1/'], ['Doom 2: Hell on Earth', '/emupedia-game-doom2/'], ['Quake 1', '/emupedia-game-quake1/wasm.html'], ['Wolfenstein 3D', '/emupedia-game-wolfenstein-3d-canvas/']]) {
			await openItem(page, name);
			assert.equal(await frameOf(page, name), link, name);
		}

		await openFolder(page, 'Windows Games');
		await openItem(page, 'Quake 3 Arena');
		assert.equal(await frameOf(page, 'Quake 3 Arena'), '/emupedia-game-quake3/', 'Quake 3 Arena');
	});
});
