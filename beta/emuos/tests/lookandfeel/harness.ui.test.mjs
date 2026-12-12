import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage, openBrowsers } from './harness.mjs';

// When something is wrong, the tests must say so within seconds. A page started without a saved theme never finishes starting:
// that is the case these tests use, on purpose. A page that is only slow (still loading, a busy machine) is given a long time.
test('the harness gives up quickly on a page that is stuck, and patiently on one that is slow', async (t) => {
	const page = await startPage();

	t.after(() => page.close());

	await t.test('a page that stopped loading without a desktop fails within seconds and says what it looked like', async () => {
		const started = Date.now();

		await assert.rejects(page.reload({}, { idle: 1200 }), /did not start: it stopped loading.*readyState complete.*icons 0/s);
		assert.ok(Date.now() - started < 7000, 'took ' + (Date.now() - started) + ' ms');
	});

	await t.test('the same saved state fails at once the second time', async () => {
		const started = Date.now();

		await assert.rejects(page.reload({}, { idle: 1200 }), /already failed to start/);
		assert.ok(Date.now() - started < 500, 'took ' + (Date.now() - started) + ' ms');
	});

	await t.test('a different saved state is still tried, and starts', async () => {
		await page.reload({ theme: 'windows-98' });
		assert.ok((await page.desktopIcons()).length > 0);
	});

	await t.test('a page that is still busy is not given up on before the time limit, which then ends the wait', async () => {
		// a working page cannot start in 1 ms, and it is not idle: only the limit can end this wait
		await assert.rejects(page.reload({ theme: 'windows-98', limit: 1 }, { timeout: 1, idle: 60000 }), /did not start within 1 ms/);
	});

	await t.test('a page that fails its first start is closed, not left running', async () => {
		const before = openBrowsers();
		const started = Date.now();

		await assert.rejects(startPage({ storage: {}, idle: 1200 }), /did not start: it stopped loading/);
		assert.equal(openBrowsers(), before);
		assert.ok(Date.now() - started < 12000, 'took ' + (Date.now() - started) + ' ms');
	});

	await t.test('the page cannot reach the internet, its scripts from other hosts load as empty stubs, and it still reads its own files', async () => {
		// EmuOS needs scripts from ws.emupedia.net to start: a real lookup of that host can hang for the whole load time on a busy machine
		const tries = (url) => page.eval(`fetch(${JSON.stringify(url)}, { mode: 'no-cors' }).then(function () { return 'reached'; }, function () { return 'blocked'; })`);
		const script = (url) => page.eval(`new Promise(function (resolve) { var s = document.createElement('script'); s.src = ${JSON.stringify(url)}; s.onload = function () { resolve('stub'); }; s.onerror = function () { resolve('failed'); }; document.head.appendChild(s); })`);
		const started = Date.now();

		assert.equal(await tries('https://example.com/'), 'blocked');
		assert.equal(await tries('http://ws.127.0.0.1:1/server/app/network_iframe'), 'blocked');
		assert.equal(await tries('/beta/emuos/index.html'), 'reached');
		assert.equal(await script('//ws.emupedia.net/server/app/u_socket_es5'), 'stub');
		assert.equal(await script('//www.google-analytics.com/analytics'), 'stub');
		assert.ok(Date.now() - started < 4000, 'took ' + (Date.now() - started) + ' ms');
	});

	await t.test('a call that never answers fails after its own short limit', async () => {
		const started = Date.now();

		await assert.rejects(page.eval('new Promise(function () {})', { timeout: 1000 }), /no answer within 1000 ms/);
		assert.ok(Date.now() - started < 3000, 'took ' + (Date.now() - started) + ' ms');
	});
});
