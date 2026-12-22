import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startPage } from './harness.mjs';

// The Recent Updates window: a folder of the catalog that collects every entry that says "featured": true (featured.js). It opens by itself at the start of a visitor who has not closed
// it with the list it holds now, and the desktop icon opens it. The entries stay in their own folders; nothing is copied by hand.
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const fixture = JSON.parse(fs.readFileSync(new URL('./recent-desktop.json', import.meta.url), 'utf8'));
const SIGNATURE = Featured.signature(Featured.list(fixture.icons));
const storage = { theme: 'windows-98' };

const windows = (page) => page.eval("$('.emuos-folder-window').map(function () { return $(this).closest('.emuos-window').find('.ui-dialog-title').first().text(); }).get()");
const rows = (page) => page.eval("$('.emuos-folder-window').first().find('.emuos-folder-item span').map(function () { return $(this).text(); }).get()");
const badges = (page) => page.eval("$('.emuos-folder-window').first().find('.emuos-folder-item').map(function () { var $i = $(this).find('i.icon').first(); return $(this).find('span').text() + ': ' + ($i.hasClass('new') ? 'new' : ($i.hasClass('updated') ? 'updated' : 'none')); }).get()");
const desktopNames = async (page) => (await page.desktopIcons()).map((icon) => icon.name);
const closeFirst = (page) => page.run("$('.emuos-window').first().find('.ui-dialog-titlebar-close').first().trigger('click')");
const openIcon = (page, name) => page.run(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === ${JSON.stringify(name)}; }).first().trigger('dblclick')`);

test('the Recent Updates window lists the featured entries, once each, with their badges, and the entries stay in their folders', async (t) => {
	const page = await startPage({ catalog: 'recent', storage: { ...storage, recentUpdatesClosed: SIGNATURE } });

	t.after(() => page.close());

	await t.test('the desktop has the folder, and none of the featured entries as a copy of its own', async () => {
		assert.deepEqual(await desktopNames(page), ['Plain App', 'Recent Updates', 'Games', 'Consoles']);
	});

	await t.test('the window holds each featured entry once, in the order of the catalog, and not the entries that are not featured', async () => {
		await openIcon(page, 'Recent Updates');
		await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
		assert.deepEqual(await rows(page), ['Fresh Game', 'Patched Game', 'Console Only']);
	});

	await t.test('the folder says when it was last updated: in its tooltip on the desktop and beside the items in the window', async () => {
		assert.equal(await page.eval(`$('a.emuos-desktop-icon').filter(function () { return $(this).data('name') === 'Recent Updates'; }).first().attr('data-title')`), 'Last updated December 22, 2026');
		assert.equal(await page.eval("$('.emuos-folder-window').first().find('.emuos-folder-sidebar-description').text()"), 'What is new.Last updated December 22, 2026');
	});

	await t.test('each entry shows its badge there', async () => {
		assert.deepEqual(await badges(page), ['Fresh Game: new', 'Patched Game: updated', 'Console Only: none']);
	});

	await t.test('opening the icon again does not open a second window', async () => {
		await openIcon(page, 'Recent Updates');
		await page.sleep(300);
		assert.deepEqual(await windows(page), ['Recent Updates']);
	});

	await t.test('the category folders keep every item they had, featured or not', async () => {
		await closeFirst(page);
		await openIcon(page, 'Games');
		await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
		assert.deepEqual(await rows(page), ['Fresh Game', 'Patched Game', 'Old Game', 'Shelved Game']);
	});
});

test('the window opens at the start when the visitor has not seen the list, and stays closed once it was closed with that list', async (t) => {
	const page = await startPage({ catalog: 'recent', storage: { ...storage, recentUpdatesClosed: undefined } });

	t.after(() => page.close());

	await t.test('a visitor who never closed it gets it at the start', async () => {
		await page.waitFor("$('.emuos-folder-window').length === 1");
		assert.deepEqual(await windows(page), ['Recent Updates']);
		assert.deepEqual(await rows(page), ['Fresh Game', 'Patched Game', 'Console Only']);
		assert.equal((await page.storage()).recentUpdatesClosed, undefined, 'nothing is kept just because it opened');
	});

	await t.test('closing it keeps the list it was closed with, and only that', async () => {
		await closeFirst(page);
		await page.waitFor("$('.emuos-folder-window').length === 0");
		assert.equal((await page.storage()).recentUpdatesClosed, SIGNATURE);
	});

	await t.test('the next start does not open it again', async () => {
		await page.reload(await page.storage());
		await page.sleep(500);
		assert.deepEqual(await windows(page), []);
	});

	await t.test('and the icon still opens it', async () => {
		await openIcon(page, 'Recent Updates');
		await page.waitFor("$('.emuos-folder-window').length === 1");
		assert.deepEqual(await rows(page), ['Fresh Game', 'Patched Game', 'Console Only']);
	});

	await t.test('a visitor who closed it with an older list gets it again: something is featured that they have not seen', async () => {
		await page.reload({ ...storage, recentUpdatesClosed: '00000000' });
		await page.waitFor("$('.emuos-folder-window').length === 1");
		assert.deepEqual(await windows(page), ['Recent Updates']);
	});

	await t.test('a window that is open at the start is restored, not opened twice', async () => {
		await page.reload(await page.storage());
		await page.sleep(500);
		assert.deepEqual(await windows(page), ['Recent Updates']);
	});
});

test('without folders, every entry is on the desktop in its own place, and there is no Recent Updates icon and no window', async (t) => {
	const page = await startPage({ catalog: 'recent', storage: { ...storage, useFolders: false, recentUpdatesClosed: undefined } });

	t.after(() => page.close());
	await page.sleep(500);
	assert.deepEqual(await desktopNames(page), ['Plain App', 'Fresh Game', 'Patched Game', 'Old Game', 'Shelved Game', 'Fresh Game', 'Console Only']);
	assert.deepEqual(await windows(page), []);
});

test('the real catalog: the window opens at the start for a new visitor, holds the featured entries of the catalog, and none of them is also on the desktop', async (t) => {
	const real = JSON.parse(fs.readFileSync(new URL('../../assets/data/desktop.json', import.meta.url), 'utf8'));
	const page = await startPage({ catalog: 'real', storage: { ...storage, recentUpdatesClosed: undefined } });
	const featured = Featured.list(real.icons).map((entry) => entry.name);

	t.after(() => page.close());
	await page.waitFor("$('.emuos-folder-window .emuos-folder-item').length > 0");
	assert.deepEqual(await windows(page), ['Recent Updates']);
	assert.deepEqual((await rows(page)).slice().sort(), featured.slice().sort());

	const onDesktop = await desktopNames(page);

	for (const name of featured) {
		assert.ok(!onDesktop.includes(name), name + ' is not a copy on the desktop');
	}

	assert.ok(onDesktop.includes('Recent Updates'));
});
