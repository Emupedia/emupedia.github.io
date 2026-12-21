import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The parts of the update system (update.ui.test.mjs plays a deploy in Chrome; these check what that cannot show).
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file) => fs.readFileSync(path.join(emuos, file), 'utf8');

test('the worker keeps no copy of any file, so it cannot serve an old one or hold an update back', () => {
	const worker = fs.readFileSync(path.resolve(emuos, '../../coi-sw.js'), 'utf8');
	// the code, without the comment at its head
	const code = worker.replace(/\/\*[\s\S]*?\*\//, '');

	assert.doesNotMatch(code, /\bcaches\b|CacheStorage|\.put\(|\.addAll\(/, 'no Cache Storage');
	assert.match(code, /respondWith\(fetch\(request\)/, 'every answer is the answer of the network request as the browser made it');
	assert.doesNotMatch(code, /fetch\(request,/, 'with no cache mode of its own (a reload must stay a reload)');
});

test('the update check reads the live page, and taking an update asks again for every file the page loaded', () => {
	const script = read('assets/js/emuos.js');
	const live = /function liveVersion\(\) \{[\s\S]*?\n\t\}/.exec(script);
	const refresh = /function refreshLoaded\(\) \{[\s\S]*?\n\t\}\n\n\tfunction updateNow/.exec(script);

	assert.ok(live, 'liveVersion');
	assert.match(live[0], /fetch\(location\.href\.split\('#'\)\[0\], \{ cache: 'no-cache'/, 'the page of the server, not the latest commit of the repository');
	assert.doesNotMatch(script, /api\.github\.com\/repos\/Emupedia\/emupedia\.github\.io\/commits/, 'a commit that is not built yet is not an update');
	assert.ok(refresh, 'refreshLoaded');
	assert.match(refresh[0], /getEntriesByType\('resource'\)/, 'what the page has loaded');
	assert.match(refresh[0], /new URL\(entries\[i\]\.name\)\.origin === location\.origin/, 'of this site');
	assert.match(refresh[0], /fetch\(url, \{ cache: 'no-cache'/, 'asked again with a conditional request');
	assert.match(refresh[0], /arrayBuffer\(\)/, 'to the end, so that the answer is kept');
	assert.match(script, /toastr\.options\.onclick = updateNow;/, 'the announcement does that, then reloads');
	assert.match(script, /setInterval\(checkForUpdate, 5 \* 60 \* 1000\)/);
});

test('the page makes room for the list of what it loaded, and asks for the worker at every visit', () => {
	const html = read('index.html');

	assert.match(html, /setResourceTimingBufferSize\(3000\)/, 'the buffer of 250 entries would lose the files that load last');
	assert.match(html, /registration\.update\(\)\.catch/, 'the worker is asked for at every visit');
});
