import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Future Cop: L.A.P.D. (the browser port at /emupedia-game-future-cop-lapd/): a new and featured game in Windows Games and in Console Games (it came out on the PlayStation), like Halo.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
const NAME = 'Future Cop: L.A.P.D.';

const where = (items, name, path = [], found = []) => {
	for (const item of items || []) {
		if (item.name === name && item.link) {
			found.push({ folder: path.join('/') || '(desktop)', item });
		}

		where(item.items, name, [...path, item.name], found);
	}

	return found;
};

test('Future Cop: L.A.P.D. is in Windows Games and Console Games, new and featured, once on the desktop', () => {
	const entries = where(real.icons, NAME);

	assert.deepEqual(entries.map((entry) => entry.folder).sort(), ['Console Games/PlayStation 1', 'Windows Games']);

	for (const { item } of entries) {
		assert.equal(item.link, '/emupedia-game-future-cop-lapd/');
		assert.equal(item.icon, 'assets/images/icons/desktop/future-cop-lapd');
		assert.equal(item.new, true, 'new');
		assert.equal(item.featured, true, 'featured');
		assert.equal(item.newtab, true, 'it can be opened in a tab of its own');
		assert.equal(item.share, true);
		assert.ok(item.width >= 640 && item.height >= 480, 'a window for a 4:3 game: ' + item.width + ' x ' + item.height);
	}

	assert.deepEqual(Featured.list(real.icons).filter((entry) => entry.name === NAME).length, 1, 'the Recent Updates window lists it once');
	assert.deepEqual(entries[0].item, entries[1].item, 'the two copies are the same');
});

test('the icon is an .ico and a .png, and the credits name the port, the native port it is built on and the game\'s owner', () => {
	const { item } = where(real.icons, NAME)[0];

	for (const extension of ['.ico', '.png']) {
		assert.ok(fs.existsSync(path.join(emuos, item.icon + extension)), item.icon + extension);
	}

	assert.match(item.credits, /github\.com\/Emupedia\/emupedia-game-future-cop-lapd/, 'the Emupedia port');
	assert.match(item.credits, /github\.com\/RadiatorTwo\/future_rust_cop/, 'the native port');
	assert.match(item.credits, /Electronic Arts/, 'the game');
	assert.match(item.title, /Chrome or Edge 137/, 'what it needs, shown on hover');
});

test('the Recent Updates folder says it was updated on the day Future Cop was added', () => {
	const folder = real.icons.find((icon) => icon.collect === 'featured');

	assert.ok(folder.updatedOn >= '2026-12-27', folder.updatedOn);
});
