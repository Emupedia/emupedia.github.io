import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// What the source of the page has to say for cross-origin isolation and for the frames of games: read from coi-sw.js, index.html and emuos.js, which is where these are decided.

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');

// ---- isolation
{
	// Cross-origin isolation is on by default, and ?coi=0 turns it off (coi-sw.js, index.html, credentialless() in emuos.js). isolation.ui.test.mjs runs it in Chrome; these check the parts.
	const read = (file) => fs.readFileSync(path.join(emuos, file), 'utf8');
	// the worker is at the root of the site (its scope is the whole site, so that the games of the site, which EmuOS shows in frames, get the headers too)
	const workerFile = path.resolve(emuos, '../../coi-sw.js');

	test('the worker adds the two headers of isolation to the documents and workers of this site, and nothing else', () => {
		const worker = fs.readFileSync(workerFile, 'utf8');

		assert.match(worker, /headers\.set\('Cross-Origin-Embedder-Policy', 'credentialless'\)/, 'credentialless, not require-corp: the frames of other sites need less');
		assert.match(worker, /headers\.set\('Cross-Origin-Opener-Policy', 'same-origin'\)/);
		assert.match(worker, /!== self\.location\.origin/, 'the requests of other sites are left to the browser');
		assert.match(worker, /iframe\|frame\|worker\|sharedworker/, 'the frames and workers of the site carry the headers');
		assert.match(worker, /const EMUOS = '\/beta\/emuos\/'/, 'a page at the top of a tab only in EmuOS');
		assert.match(worker, /top \? url\.pathname\.startsWith\(EMUOS\)/, 'the rest of the site is not made isolated');
		assert.match(worker, /skipWaiting\(\)/);
		assert.match(worker, /clients\.claim\(\)/);
	});

	test('the page registers the worker unless it was turned off: ?coi=0, kept in this browser, removes it, and ?coi=1 turns it on again', () => {
		const html = read('index.html');
		const script = /Cross-origin isolation \(coi-sw\.js[\s\S]*?<\/script>/.exec(html);

		assert.ok(script, 'the registration script');
		assert.match(script[0], /\[\?&\]coi=\(\[01\]\)/, 'the query');
		assert.match(script[0], /localStorage\.setItem\('emuosIsolated'/, 'the choice is kept');
		// Firefox is isolated by the headers but has no credentialless frame: it would refuse every frame of another site, so by default it is not isolated (isolation.ui.test.mjs runs it)
		assert.match(script[0], /var on = 'credentialless' in global\.HTMLIFrameElement\.prototype;/, 'on by default only where a frame of another site can still be shown');
		assert.match(script[0], /if \(choice !== null\) \{\s*on = choice !== '0';/, 'a choice that was made stands: only a stored 0 turns it off');
		assert.match(script[0], /global\.top !== global/, 'not in a frame: a page that another page shows is left alone');
		assert.match(script[0], /register\('\/coi-sw\.js', \{ scope: '\/' \}\)/, 'the worker of the site root');
		assert.match(script[0], /\\\/beta\\\/emuos\\\/\$\//, 'the worker of the first version, which covered only this folder, is dropped');
		assert.match(script[0], /unregister\(\)/, 'a worker of an earlier visit is dropped when it is off');
		assert.match(script[0], /sessionStorage\.getItem\('emuosIsolatedReload'\)/, 'one reload at most, so that a browser that cannot be isolated this way does not reload for ever');
		assert.ok(html.indexOf('coi-sw.js') < html.indexOf('</head>'), 'it runs in the head, before the page boots');
	});

	test('every iframe of a game or a site is marked credentialless when the page is isolated and the frame is of another origin', () => {
		const script = read('assets/js/emuos.js');
		const helper = /function credentialless\(src\) \{[\s\S]*?\n\t\}/.exec(script);

		assert.ok(helper, 'the helper');
		assert.match(helper[0], /window\.crossOriginIsolated !== true[\s\S]*return '';/, 'nothing is added while the page is not isolated');
		assert.match(helper[0], /location\.origin \? '' : ' credentialless'/, 'a frame of the same origin is left as it is');

		// every place that writes an iframe puts the helper in the tag (a new place that does not is the one this fails for; a new one that does passes)
		const tags = [...script.matchAll(/<iframe id="[^>]*?frameborder="0"' \+ credentialless\(/g)];
		const all = [...script.matchAll(/<iframe\b/g)];

		assert.ok(all.length >= 5, `${all.length} iframe tags found, the window of a game, the chat (twice) and the two other places that make one`);
		assert.equal(tags.length, all.length, `${tags.length} of the ${all.length} iframe tags have the helper`);
	});
}

// ---- iframeallow
{
	// The windows that hold a game or a site are iframes (emuos.js). The ones that may run games get every permission a game can ask for, among them cross-origin-isolated (a game that needs threads
	// and shared memory, like Halo, can only use them when the page around it is isolated too, and then the frame has to be allowed). The YouTube embed has its own short list.
	const script = fs.readFileSync(path.join(emuos, 'assets/js/emuos.js'), 'utf8');

	test('every iframe that holds a game or a site is allowed to be cross-origin isolated', () => {
		const lists = [...script.matchAll(/allow="([^"]*clipboard-read[^"]*)"|allowAttr\s*=\s*'([^']*clipboard-read[^']*)'/g)].map((m) => m[1] || m[2]);

		assert.ok(lists.length >= 5, `${lists.length} lists of permissions found, the window of a game, the chat (twice) and the two other places that make an iframe have one`);

		for (const list of lists) {
			assert.ok(list.split(/;\s*/).includes('cross-origin-isolated'), `the list "${list}" lacks cross-origin-isolated`);
		}
	});
}
