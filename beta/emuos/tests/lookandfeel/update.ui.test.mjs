import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage, sleep } from './harness.mjs';

// The update system: a visit after a deploy must end with the latest build, whole. GitHub Pages lets the browser keep every file for ten minutes (max-age=600), so a plain reload brings the
// new page with the old scripts, styles and data. These tests play a deploy: the server sends build A, then build B, with the cache headers of GitHub Pages, with and without the worker
// (coi-sw.js, which must neither block an update nor keep an old file). Each file the page loads says its build: the revision in index.html, a variable in emuos.js, a custom property
// in a style sheet, a field of the catalog.
const REVISION = { A: 'a'.repeat(40), B: 'b'.repeat(40) };
const PLACEHOLDER = "'{{ site.github.build_revision }}'";
const desktop = "typeof $ === 'function' && document.querySelectorAll('a.emuos-desktop-icon').length > 0 && !document.documentElement.classList.contains('boot') && typeof window.__build === 'string'";
const seen = `(function () {
	var data = Object.values(requirejs.s.contexts._.defined).find(function (m) { return m && typeof m === 'object' && typeof m.build === 'string' && m.icons; });

	return { page: $sys.version.slice(0, 1), script: window.__build, css: getComputedStyle(document.documentElement).getPropertyValue('--emuos-build').replace(/[ "]/g, ''), data: data && data.build };
}())`;
const everyBuild = (build) => ({ page: build.toLowerCase(), script: build, css: build, data: build });

// a server that plays the deploys: the build it sends is changed by the test
const site = (options = {}) => {
	const state = { build: 'A', workerRequests: 0, workerBuild: 'A', pageRevision: (build) => REVISION[build] };
	const serve = (pathname, body) => {
		if (pathname === '/beta/emuos/index.html') {
			return body.toString().replace(PLACEHOLDER, "'" + state.pageRevision(state.build) + "'");
		}

		if (pathname === '/beta/emuos/assets/js/emuos.js') {
			return body.toString() + '\nwindow.__build = "' + state.build + '";';
		}

		if (pathname === '/beta/emuos/assets/styles/css/themes/basic/desktop.css') {
			return body.toString() + '\nhtml { --emuos-build: "' + state.build + '"; }';
		}

		if (pathname === '/beta/emuos/assets/data/desktop.json') {
			return JSON.stringify({ ...JSON.parse(body.toString()), build: state.build });
		}

		if (pathname === '/coi-sw.js') {
			state.workerRequests++;

			// the worker of build B tells that it is the one that answers: a path that only it knows
			return state.workerBuild === 'B' ? "self.addEventListener('fetch', (e) => { if (new URL(e.request.url).pathname === '/__worker') { e.respondWith(new Response('B')); } });\n" + body.toString() : body.toString();
		}

		return undefined;
	};

	return { state, options: { serve, cacheControl: 'max-age=600', storage: { theme: 'windows-98' }, ...options } };
};

// the page reloads itself while the worker takes over, and again when an update is taken: reads fail now and then, so they are tried again
const until = async (page, expression, timeout = 25000) => {
	const end = Date.now() + timeout;
	let last;

	while (Date.now() < end) {
		try {
			last = await page.eval(expression);

			if (last) {
				return last;
			}
		} catch (error) { /* the page is loading */ }

		await sleep(150);
	}

	throw new Error('timed out waiting for: ' + expression + ' (last: ' + JSON.stringify(last) + ')');
};
const toast = "$('.toast-info:contains(\"New update available\")').length";

for (const withWorker of [false, true]) {
	test(`an update is announced when a new build is live, and taking it loads the whole new build (${withWorker ? 'with' : 'without'} the worker)`, async (t) => {
		const { state, options } = site({ isolation: withWorker });
		const page = await startPage(options);

		t.after(() => page.close());
		await until(page, desktop + (withWorker ? ' && window.crossOriginIsolated === true' : ''));
		assert.deepEqual(await page.eval(seen), everyBuild('A'), 'the first load is build A');

		await t.test('nothing is announced while the live page is the one that runs', async () => {
			assert.equal(await page.eval('$sys.api.check_for_update()'), false);
			assert.equal(await page.eval(toast), 0);
		});

		state.build = 'B';

		await t.test('a new build that is live is announced', async () => {
			assert.equal(await page.eval('$sys.api.check_for_update()'), true);
			assert.equal(await page.eval(toast), 1);
		});

		await t.test('clicking the announcement loads build B whole: the page, the script, the style and the data', async () => {
			await page.run(`$('.toast-info').first().trigger('click')`);
			await until(page, `${desktop} && window.__build === 'B'`);
			assert.deepEqual(await page.eval(seen), everyBuild('B'));
			assert.equal(await page.eval(toast), 0, 'the announcement is gone with the reload');
			assert.equal(await page.eval('$sys.api.check_for_update()'), false, 'and nothing more is announced');

			if (withWorker) {
				assert.equal(await page.eval('window.crossOriginIsolated'), true, 'still isolated: the update did not drop the worker');
			}
		});
	});
}

test('a page that cannot be read, or that has no revision, announces nothing, and neither does a build that is not made by GitHub Pages', async (t) => {
	const { state, options } = site();
	const page = await startPage(options);

	t.after(() => page.close());
	await until(page, desktop);

	await t.test('a live page without a revision (the placeholder that a local copy has)', async () => {
		state.build = 'B';
		state.pageRevision = () => '{{ site.github.build_revision }}';
		assert.equal(await page.eval('$sys.api.check_for_update()'), false);
		assert.equal(await page.eval(toast), 0);
	});

	await t.test('a page that runs without a revision never asks: a local copy has nothing to compare', async () => {
		state.pageRevision = (build) => REVISION[build];
		await page.run("$sys.version = '{{ site.github.build_revision }}'");
		assert.equal(await page.eval('$sys.api.check_for_update()'), false);
		assert.equal(await page.eval(toast), 0);
	});
});

test('the worker of the site is looked at again on every visit, so a new one takes over at the next visit, not a day later', async (t) => {
	const { state, options } = site({ isolation: true });
	const page = await startPage(options);

	t.after(() => page.close());
	await until(page, desktop + ' && window.crossOriginIsolated === true && !!navigator.serviceWorker.controller');
	assert.equal(await page.eval("fetch('/__worker').then(function (r) { return r.status; })"), 404, 'worker A does not know the path');

	const before = state.workerRequests;

	// the deploy changes the worker (the file is new bytes; the browser keeps the old one until it looks again)
	state.workerBuild = 'B';
	await page.eval('location.href = location.pathname');
	await sleep(1500);
	await until(page, desktop);
	await until(page, "fetch('/__worker').then(function (r) { return r.text(); }).then(function (text) { return text === 'B'; })");
	assert.ok(state.workerRequests > before, 'the page asked the server for the worker file');
	assert.equal(await page.eval('window.crossOriginIsolated'), true, 'still isolated with the new worker');
});
