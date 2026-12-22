import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// The Recent Updates window: entries say "featured": true, and a folder that says "collect": "featured" lists them (featured.js). Nothing is copied by hand in the catalog.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

const catalog = () => [
	{ name: 'Recent Updates', folder: true, collect: 'featured', updatedOn: '2026-12-22' },
	{ name: 'Alpha', link: '/alpha/', featured: true, new: true },
	{ name: 'Games', folder: true, items: [
		{ name: 'Beta', link: '/beta/', featured: true, updated: true },
		{ name: 'Gamma', link: '/gamma/' },
		{ name: 'Delta', link: '/delta/', featured: false },
		{ name: 'More', folder: true, items: [{ name: 'Epsilon', link: '/epsilon/', featured: true }] }
	] },
	{ name: 'Consoles', folder: true, items: [{ name: 'Beta', link: '/beta/', featured: true, updated: true }, { name: 'Zeta', featured: true }] }
];
const names = (items) => items.map((item) => item.name);

test('list: every entry with featured true, wherever it is, in the order of the catalog, once per link', () => {
	assert.deepEqual(names(Featured.list(catalog())), ['Alpha', 'Beta', 'Epsilon', 'Zeta']);
});

test('list: an entry that is not featured, or says false, is not listed, and an entry with no link is told apart by its name', () => {
	const icons = [{ name: 'A', link: '/a/' }, { name: 'B', link: '/b/', featured: false }, { name: 'C', featured: true }, { name: 'C', featured: true }, { name: 'D', featured: true }];

	assert.deepEqual(names(Featured.list(icons)), ['C', 'D']);
});

test('list: what a collecting folder holds is not looked at again, so the window does not feature itself', () => {
	const icons = [{ name: 'Recent Updates', folder: true, collect: 'featured', items: [{ name: 'Old', link: '/old/', featured: true }] }, { name: 'New', link: '/new/', featured: true }];

	assert.deepEqual(names(Featured.list(icons)), ['New']);
});

test('fill: a collecting folder gets a copy of each featured entry, the entries themselves are not touched, and the copies are not the entries', () => {
	const icons = catalog();
	const filled = Featured.fill(icons);
	const folder = filled.find((icon) => icon.collect === 'featured');

	assert.equal(filled, icons, 'the list that was given');
	assert.deepEqual(names(folder.items), ['Alpha', 'Beta', 'Epsilon', 'Zeta']);
	assert.deepEqual(folder.items[0], { name: 'Alpha', link: '/alpha/', featured: true, new: true }, 'every property, the badge too');
	assert.notEqual(folder.items[0], icons[1], 'a copy: a change to one does not show in the other');
	assert.equal(icons[2].items.length, 4, 'the category folder keeps its items');
});

test('fill: filling twice gives the same list (the folder does not collect its own copies)', () => {
	const icons = Featured.fill(Featured.fill(catalog()));

	assert.deepEqual(names(icons[0].items), ['Alpha', 'Beta', 'Epsilon', 'Zeta']);
});

test('fill: a folder with no featured entries is empty, a catalog with no collecting folder is left alone', () => {
	assert.deepEqual(Featured.fill([{ name: 'Recent', folder: true, collect: 'featured' }, { name: 'A', link: '/a/' }])[0].items, []);
	assert.deepEqual(Featured.fill([{ name: 'A', link: '/a/', featured: true }]), [{ name: 'A', link: '/a/', featured: true }]);
});

test('dateLabel: the day of the catalog as it reads in the window, and nothing for what is not a day', () => {
	assert.equal(Featured.dateLabel('2026-12-22'), 'December 22, 2026');
	assert.equal(Featured.dateLabel('2027-01-05'), 'January 5, 2027');
	assert.equal(Featured.dateLabel('2028-02-29'), 'February 29, 2028', 'a leap day');

	for (const bad of ['', '2026-13-01', '2026-02-30', '2027-02-29', '22/12/2026', '2026-12-22T10:00', 20261222, null, undefined]) {
		assert.equal(Featured.dateLabel(bad), '', String(bad));
	}
});

test('fill: the folder says when it was last updated, in its tooltip (title) and under its description, once', () => {
	const folder = () => ({ name: 'Recent Updates', title: 'Folder', folder: true, collect: 'featured', updatedOn: '2026-12-22', description: 'What is new.' });
	const icons = Featured.fill(Featured.fill([folder()]));

	assert.equal(icons[0].title, 'Last updated December 22, 2026');
	assert.equal(icons[0].description, 'What is new.<br /><br />Last updated December 22, 2026');
	assert.equal(Featured.fill([{ ...folder(), description: undefined }])[0].description, 'Last updated December 22, 2026', 'a folder with no text of its own');
	assert.deepEqual(Featured.fill([{ ...folder(), updatedOn: 'soon' }])[0].title, 'Folder', 'no date, no change');
});

test('signature: the same list gives the same text whatever its order, and a different list gives a different one', () => {
	const a = Featured.list(catalog());
	const reversed = a.slice().reverse();

	assert.match(Featured.signature(a), /^[0-9a-f]{8}$/);
	assert.equal(Featured.signature(a), Featured.signature(reversed));
	assert.notEqual(Featured.signature(a), Featured.signature(a.slice(1)));
	assert.notEqual(Featured.signature(a), Featured.signature([...a, { name: 'Eta', link: '/eta/' }]));
	assert.equal(Featured.signature([]), Featured.signature([]));
});

test('validate: what is wrong in a catalog is said, one line each', () => {
	assert.deepEqual(Featured.validate({ icons: catalog() }), []);
	assert.deepEqual(Featured.validate({ icons: [{ name: 'A', featured: 'yes' }] }), ['A: featured must be true or false']);
	assert.deepEqual(Featured.validate({ icons: [{ name: 'R', folder: true, collect: 'new' }] }), ['R: collect must be "featured"']);

	const R = { name: 'R', folder: true, collect: 'featured', updatedOn: '2026-12-22' };

	assert.deepEqual(Featured.validate({ icons: [{ ...R, items: [{ name: 'X' }] }] }), ['R: a folder that collects holds no items of its own']);
	assert.deepEqual(Featured.validate({ icons: [{ ...R, featured: true }] }), ['R: a folder that collects cannot be featured']);
	assert.deepEqual(Featured.validate({ icons: [R, { ...R, name: 'S' }] }), ['S: only one folder can collect the featured entries (R does already)']);
});

test('validate: the folder that collects says the day its list was last changed, a real day', () => {
	const message = 'R: updatedOn must be the day the list was last changed, like 2026-12-22';
	const R = { name: 'R', folder: true, collect: 'featured' };

	assert.deepEqual(Featured.validate({ icons: [R] }), [message], 'missing');
	assert.deepEqual(Featured.validate({ icons: [{ ...R, updatedOn: '2026-02-30' }] }), [message], 'not a day');
	assert.deepEqual(Featured.validate({ icons: [{ ...R, updatedOn: '2026-12-22' }] }), []);
});

test('check-catalog.mjs says what is wrong with featured too', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'featured-check-'));
	const bad = path.join(dir, 'bad.json');
	const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-catalog.mjs');

	fs.writeFileSync(bad, JSON.stringify({ format: { version: '1.0' }, icons: [{ name: 'A', link: '/a/', featured: 'yes' }] }));

	try {
		assert.throws(() => execFileSync('node', [script, bad], { stdio: 'pipe' }), (error) => error.status === 1 && String(error.stdout).includes('A: featured must be true or false'));
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('the real catalog: a Recent Updates folder collects the featured entries, none of them is also a copy on the desktop, and there are no problems', () => {
	assert.deepEqual(Featured.validate(real), []);

	const folders = real.icons.filter((icon) => icon.collect === 'featured');

	assert.equal(folders.length, 1);
	assert.equal(folders[0].name, 'Recent Updates');

	// its own icon, told apart from the plain folders (foldericons.test.mjs checks the files)
	assert.equal(folders[0].icon, 'assets/images/icons/desktop/recent-updates');

	// the day of the last update, which the window and the tooltip show
	assert.notEqual(Featured.dateLabel(folders[0].updatedOn), '', 'updatedOn is a day: ' + folders[0].updatedOn);

	const listed = Featured.list(real.icons);

	assert.ok(listed.length >= 11, listed.length + ' featured entries');

	// every featured entry is in a category folder: a copy at the top of the desktop is what this replaces
	const onTheDesktop = real.icons.filter((icon) => !icon.items && icon.featured === true);

	assert.deepEqual(names(onTheDesktop), [], 'featured entries at the top of the desktop');

	for (const entry of listed) {
		assert.ok(entry.link, entry.name + ' has a link');
	}
});
