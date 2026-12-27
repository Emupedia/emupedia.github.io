import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Console Games is sorted by the system a game first came out on: a sub-folder for each of Arcade, Nintendo (NES), PlayStation 1 and Xbox. A multiplayer version stays with its game.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
const consoles = real.icons.find((icon) => icon.name === 'Console Games');

const GROUPS = {
	'Arcade': ['Pac-Man', 'Street Fighter Alpha', 'Street Fighter Multiplayer'],
	'Nintendo (NES)': ['Mario', 'Mario Multiplayer', 'Zelda'],
	'PlayStation 1': ['Future Cop: L.A.P.D.'],
	'Xbox': ['Halo: Combat Evolved']
};

test('Console Games holds four sub-folders and nothing loose: Arcade, Nintendo (NES), PlayStation 1, Xbox', () => {
	assert.ok(consoles, 'the folder exists');
	assert.deepEqual(consoles.items.map((item) => item.name), Object.keys(GROUPS));

	for (const folder of consoles.items) {
		assert.equal(folder.folder, true, folder.name + ' is a folder');
		assert.equal(folder.title, 'Folder', folder.name);
		assert.equal(folder.icon, 'assets/images/icons/desktop/folder', folder.name + ': the plain folder icon, which Look and feel mode draws for each era');
		assert.ok(folder.width >= 400 && folder.height >= 300, folder.name + ' window size');
		assert.ok(typeof folder.description === 'string' && folder.description.length > 20, folder.name + ' says what it holds');
		assert.ok(Array.isArray(folder.items) && folder.items.length > 0, folder.name + ' is not empty');
	}
});

test('each game sits in the folder of the system it first came out on', () => {
	for (const folder of consoles.items) {
		assert.deepEqual(folder.items.map((item) => item.name), GROUPS[folder.name], folder.name);
		assert.ok(folder.items.every((item) => !item.folder && typeof item.link === 'string' && item.link !== ''), folder.name + ': only games, each with a link');
	}
});

test('no game of Console Games is lost or doubled', () => {
	const names = consoles.items.flatMap((folder) => folder.items.map((item) => item.name));

	assert.equal(names.length, 8);
	assert.equal(new Set(names).size, 8, names.join(', '));
});

test('the featured games stay featured, each listed once by the Recent Updates window', () => {
	const featured = Featured.list(real.icons).map((entry) => entry.name);

	for (const name of ['Mario Multiplayer', 'Street Fighter Multiplayer', 'Halo: Combat Evolved', 'Future Cop: L.A.P.D.']) {
		assert.equal(featured.filter((found) => found === name).length, 1, name);
	}
});

test('Console Games describes how it is sorted', () => {
	for (const name of Object.keys(GROUPS)) {
		assert.ok(consoles.description.includes(name), 'the description of Console Games names ' + name);
	}
});
