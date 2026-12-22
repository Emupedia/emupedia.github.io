import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The window that Halo: Combat Evolved opens in: 940 wide and 590 high, wherever the catalog lists it (its folders).
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

const find = (items, name, found = []) => {
	for (const item of items || []) {
		if (item.name === name && item.link) {
			found.push(item);
		}

		find(item.items, name, found);
	}

	return found;
};

test('every Halo: Combat Evolved entry of the catalog opens a window of 940 x 590', () => {
	const entries = find(real.icons, 'Halo: Combat Evolved');

	assert.ok(entries.length >= 2, `${entries.length} entries: the two folders (the Recent Updates window shows a copy of them)`);

	for (const entry of entries) {
		assert.equal(entry.width, 940);
		assert.equal(entry.height, 590);
	}
});
