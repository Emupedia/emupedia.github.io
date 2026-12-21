import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The windows that hold a game or a site are iframes (emuos.js). The ones that may run games get every permission a game can ask for, among them cross-origin-isolated (a game that needs threads
// and shared memory, like Halo, can only use them when the page around it is isolated too, and then the frame has to be allowed). The YouTube embed has its own short list.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = fs.readFileSync(path.join(emuos, 'assets/js/emuos.js'), 'utf8');

test('every iframe that holds a game or a site is allowed to be cross-origin isolated', () => {
	const lists = [...script.matchAll(/allow="([^"]*clipboard-read[^"]*)"|allowAttr\s*=\s*'([^']*clipboard-read[^']*)'/g)].map((m) => m[1] || m[2]);

	assert.ok(lists.length >= 5, `${lists.length} lists of permissions found, the window of a game, the chat (twice) and the two other places that make an iframe have one`);

	for (const list of lists) {
		assert.ok(list.split(/;\s*/).includes('cross-origin-isolated'), `the list "${list}" lacks cross-origin-isolated`);
	}
});
