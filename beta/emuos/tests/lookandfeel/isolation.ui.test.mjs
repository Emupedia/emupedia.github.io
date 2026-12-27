import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startPage, sleep } from './harness.mjs';

// Cross-origin isolation (coi-sw.js): on by default, so a plain visit ends with the page loaded once more under the worker and isolated; ?coi=0 turns it off and keeps it off, ?coi=1 on again.
// What it means for the frames: a frame of another site shows only when it is marked credentialless (emuos.js does that), a page of this site shows because the worker, which covers the whole site,
// adds the headers to what a frame loads. A page at the top of a tab is made isolated only in EmuOS. The harness turns it off for every other test (the option isolation: true keeps the page's default).
const desktop = "typeof $ === 'function' && document.querySelectorAll('a.emuos-desktop-icon').length > 0 && !document.documentElement.classList.contains('boot')";

// the page reloads itself while the worker takes over: reads fail now and then, so they are tried again
const until = async (page, expression, timeout = 25000) => {
	const end = Date.now() + timeout;

	while (Date.now() < end) {
		try {
			if (await page.eval(expression)) {
				return;
			}
		} catch (error) { /* the page is loading */ }

		await sleep(150);
	}

	throw new Error('timed out waiting for: ' + expression);
};

// Goes to another address and waits until the new document is there, not for a time: the old one is marked, and the mark is missing from the new one.
const go = async (page, statement) => {
	await page.eval('window.__old = true');
	await page.eval(statement);
	await until(page, '!window.__old');
};

// How long a page that is expected NOT to change is watched, after it has started: a worker that took over late would reload it within that time.
const quiet = 700;

test('cross-origin isolation is on by default, and ?coi=0 and ?coi=1 turn it off and on', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' }, isolation: true });

	t.after(() => page.close());

	await t.test('a plain visit: the worker takes over, the page loads once more, and it is isolated', async () => {
		await until(page, `window.crossOriginIsolated === true && !!navigator.serviceWorker.controller && ${desktop}`);
		assert.equal(await page.eval('typeof SharedArrayBuffer'), 'function');
		assert.equal(await page.eval("sessionStorage.getItem('emuosIsolatedReload')"), '1', 'one reload');
		assert.equal(await page.eval("localStorage.getItem('emuosIsolated')"), null, 'nothing is kept unless a choice was made');
	});

	await t.test('the next visit is isolated at once: the first document of it is, with no second load', async () => {
		await go(page, 'location.href = location.pathname');
		assert.equal(await page.eval('window.crossOriginIsolated'), true, 'the worker answers the very first request of the visit');
		await until(page, desktop);
	});

	await t.test('?coi=0: the worker is dropped, the page is not isolated, and the choice is kept for the next visit', async () => {
		await page.eval("location.href = location.pathname + '?coi=0'");
		await until(page, `window.crossOriginIsolated === false && !navigator.serviceWorker.controller && localStorage.getItem('emuosIsolated') === '0' && ${desktop}`);
		assert.equal(await page.eval('navigator.serviceWorker.getRegistrations().then(function (list) { return list.length; })'), 0, 'no worker is left');

		await go(page, 'location.href = location.pathname');
		await until(page, desktop);
		await sleep(quiet);
		assert.equal(await page.eval('window.crossOriginIsolated'), false, 'still off');
	});

	await t.test('?coi=1: on again', async () => {
		await page.eval("location.href = location.pathname + '?coi=1'");
		await until(page, `window.crossOriginIsolated === true && !!navigator.serviceWorker.controller && localStorage.getItem('emuosIsolated') === '1' && ${desktop}`);
	});
});

// Firefox is isolated by the two headers but has no credentialless frame, so an isolated page there refuses every frame of another site (measured in Firefox 156: NS_ERROR_DOM_COEP_FAILED for a
// YouTube video and for a game hosted elsewhere). Chrome with the attribute taken off the frame element stands in for it: that is what the page asks.
test('a browser that cannot mark a frame credentialless is not isolated unless it asks: its frames of other sites would all be refused', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' }, isolation: true, prelude: 'delete HTMLIFrameElement.prototype.credentialless;' });
	const registrations = 'navigator.serviceWorker.getRegistrations().then(function (list) { return list.length; })';

	t.after(() => page.close());
	await until(page, desktop);
	await sleep(quiet);
	assert.equal(await page.eval('window.crossOriginIsolated'), false, 'not isolated by default');
	assert.equal(await page.eval(registrations), 0, 'no worker');

	// a visit from before this left the worker: it is dropped
	await page.eval("navigator.serviceWorker.register('/coi-sw.js', { scope: '/' }).then(function () { return navigator.serviceWorker.ready.then(function () { return true; }); })");
	await go(page, 'location.href = location.pathname');
	await until(page, `window.crossOriginIsolated === false && ${desktop}`);
	await until(page, `${registrations}.then(function (count) { return count === 0; })`);

	// and asked for, it is isolated all the same
	await page.eval("location.href = location.pathname + '?coi=1'");
	await until(page, `window.crossOriginIsolated === true && !!navigator.serviceWorker.controller && ${desktop}`);
});

test('the harness keeps a page out of isolation unless the test asks for it', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' } });

	t.after(() => page.close());
	await sleep(quiet);
	assert.equal(await page.eval('window.crossOriginIsolated'), false);
	assert.equal(await page.eval('!!navigator.serviceWorker.controller'), false);
	assert.equal(await page.eval("localStorage.getItem('emuosIsolated')"), '0');
});

// One isolated page for what is about the worker of the site and the frames it makes possible: the frames first (they go with the next load), then the old worker, and the page
// outside the folder of EmuOS last (it leaves EmuOS).
test('the worker of the site: frames of this site and of other sites, the worker of the first version, and the pages outside EmuOS', async (t) => {
	// 127.0.0.2 is another origin than 127.0.0.1, which the harness's server has; the page it serves says that it has loaded
	const other = http.createServer((request, response) => {
		response.writeHead(200, { 'Content-Type': 'text/html' });
		response.end('<script>parent.postMessage("loaded", "*")</script>a page of another site');
	});

	await new Promise((resolve) => other.listen(0, '127.0.0.2', resolve));
	t.after(() => other.close());

	const page = await startPage({ storage: { theme: 'windows-98' }, isolation: true });
	const isolated = `window.crossOriginIsolated === true && !!navigator.serviceWorker.controller && ${desktop}`;

	t.after(() => page.close());
	await until(page, isolated);

	// adds a frame and tells whether it showed: a page of another site says so by a message, a page of this site is read
	const frame = (src, credentialless) => page.eval(`new Promise(function (resolve) {
		var f = document.createElement('iframe');
		var done = false;
		var finish = function (value) { if (!done) { done = true; window.removeEventListener('message', heard); resolve(value); } };
		var heard = function (e) { if (e.data === 'loaded' && e.source === f.contentWindow) { finish(true); } };

		window.addEventListener('message', heard);
		f.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:60px;z-index:99999';
		${credentialless ? "f.setAttribute('credentialless', '');" : ''}
		f.onload = function () {
			try { finish(!!f.contentDocument && !!f.contentDocument.body && f.contentDocument.URL.indexOf('chrome-error') === -1); } catch (e) { setTimeout(function () { finish(false); }, 1500); }
		};
		f.src = ${JSON.stringify(src)};
		document.body.appendChild(f);
		setTimeout(function () { finish(false); }, 6000);
	})`);
	const origin = await page.eval('location.origin');
	const site = `http://127.0.0.2:${other.address().port}/`;

	await t.test('in an isolated page a frame of another site does not show without the attribute, and shows with it', async () => {
		assert.equal(await frame(site, false), false, 'without credentialless the other site would have to send the headers');
		assert.equal(await frame(site, true), true, 'credentialless');
	});

	await t.test('a page of this site shows, inside the folder of EmuOS or outside it (the games of the site): the worker, which covers the site, adds the headers to what a frame loads', async () => {
		assert.equal(await frame(origin + '/beta/emuos/manifest.webmanifest', false), true, 'inside');
		assert.equal(await frame(origin + '/404.html', false), true, 'outside');
	});

	await t.test('the worker of the first version, which covered only the folder of EmuOS, is dropped on the next visit and the one of the site stays', async () => {
		// the first version registered its worker with the scope of the folder, and that is what a visitor of the live site has: the same file, registered narrower, stands in for it
		await page.eval("navigator.serviceWorker.register('/coi-sw.js', { scope: '/beta/emuos/' }).then(function (r) { return navigator.serviceWorker.ready.then(function () { return true; }); })");
		await until(page, "navigator.serviceWorker.getRegistrations().then(function (list) { return list.length === 2; })");

		await go(page, 'location.href = location.pathname');
		await until(page, `navigator.serviceWorker.getRegistrations().then(function (list) { return list.length === 1 && list[0].scope === location.origin + '/'; })`);
		await until(page, `window.crossOriginIsolated === true && ${desktop}`);
	});

	await t.test('the worker covers the site, but only EmuOS is made isolated at the top of a tab: another page of the site is left as it is', async () => {
		assert.equal(await page.eval('navigator.serviceWorker.getRegistrations().then(function (list) { return list.map(function (r) { return r.scope.replace(location.origin, ""); }).join(); })'), '/', 'one worker, with the scope of the site');

		await page.eval("location.href = '/404.html'");
		await until(page, "location.pathname === '/404.html' && document.readyState === 'complete'");
		assert.equal(await page.eval('window.crossOriginIsolated'), false, 'a page outside the folder of EmuOS has no headers from the worker');
	});
});
