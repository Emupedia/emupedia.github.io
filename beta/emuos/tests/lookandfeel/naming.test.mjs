import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The feature is called look and feel (internal name: lookandfeel). This guards against the old internal name coming back in a file,
// a folder, a catalog key or a saved-state key. The word is matched at the start of a name, so words that merely contain the letters
// (such as "similarProperties" or "circularPart") are not flagged.
const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const repo = path.resolve(emuos, '../..');
const old = ['l', 'a', 'r', 'p'].join('');
const pattern = new RegExp('(?<![A-Za-z])' + old + '|' + old[0].toUpperCase() + old.slice(1) + '|\\b' + old.toUpperCase() + '\\b');
const textFiles = /\.(js|mjs|json|md|html|css|yml|yaml|txt|ps1|webmanifest)$/i;
const skip = new Set(['node_modules', '.git']);

const walk = (dir, visit) => {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (skip.has(entry.name)) {
			continue;
		}

		const full = path.join(dir, entry.name);

		visit(full, entry);

		if (entry.isDirectory()) {
			walk(full, visit);
		}
	}
};

test('no file or folder name in the EmuOS folder or the docs carries the old internal name', () => {
	const found = [];

	for (const root of [emuos, path.join(repo, 'docs')]) {
		walk(root, (full) => {
			if (pattern.test(path.basename(full))) {
				found.push(path.relative(repo, full));
			}
		});
	}

	assert.deepEqual(found, []);
});

test('no text file in the EmuOS folder or the docs uses the old internal name', () => {
	const found = [];

	for (const root of [emuos, path.join(repo, 'docs')]) {
		walk(root, (full, entry) => {
			if (entry.isFile() && textFiles.test(entry.name) && full !== fileURLToPath(import.meta.url) && pattern.test(fs.readFileSync(full, 'utf8'))) {
				found.push(path.relative(repo, full));
			}
		});
	}

	assert.deepEqual(found, []);
});
