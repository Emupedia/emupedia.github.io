// Headless Chrome harness for the Look and feel UI tests: serves the repository root over HTTP, swaps in the fixture catalog,
// drives the page over the DevTools protocol.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { coverageToLines, cssUsageToLines, unionRanges } from './impact.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// What a test uses, for the runner to pick the tests a change can affect (impact.mjs): when the runner sets LOOKANDFEEL_IMPACT_DIR, every page records the files its server
// handed out and which lines of each script ran (V8 coverage), and leaves that as a file in that folder when it is closed. The test file is named by the first
// *.test.mjs in the stack of the startPage call. The old version of a script is kept in LOOKANDFEEL_IMPACT_BLOBS, to tell later which of its lines changed.
const impactDir = process.env.LOOKANDFEEL_IMPACT_DIR || '';
const impactBlobs = process.env.LOOKANDFEEL_IMPACT_BLOBS || '';
let impactPages = 0;
const testFileOf = (stack) => { const hit = /([\w.-]+\.test\.mjs)/.exec(String(stack).split('\n').filter((line) => !/harness\.mjs/.test(line)).join('\n')); return hit ? hit[1] : 'unknown.test.mjs'; };
const keepBlob = (sha, text) => {
	const file = path.join(impactBlobs, sha);

	if (impactBlobs && !fs.existsSync(file)) {
		fs.mkdirSync(impactBlobs, { recursive: true });
		fs.writeFileSync(file, text);
	}
};

// Chrome starts helper processes, so killing only the one we spawned leaves renderers and the GPU process behind. Kill the whole tree,
// and also when this process exits or is interrupted before a test could close its page.
const live = new Set();
const killTree = (pid) => {
	try {
		if (process.platform === 'win32') {
			spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
		} else {
			process.kill(pid, 'SIGKILL');
		}
	} catch (error) { /* already gone */ }
};

// How many browsers (or pages of the shared browser) this run started and has not closed.
export const openBrowsers = () => live.size;

// a page in a browser that the runner shares is a text id (the runner closes that browser), a browser started here is a process number
const killAll = () => live.forEach((id) => { if (typeof id === 'number') { killTree(id); } });

process.on('exit', killAll);
['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => { killAll(); process.exit(1); }));

// Look and feel mode is on by default in the page, and the tests were written for it off, so a saved state that has no "lookandfeel" key gets lookandfeel: false; to start with the
// page's own default, name the key with the value undefined: { lookandfeel: undefined } (JSON leaves it out).
// options: { blank?: true (an empty page of the same server and origin, for a test that only needs a browser: it fetches a file and draws it; no EmuOS, no saved state, and a start that costs a fraction),
// storage?: object (localStorage.simpleStorage), catalog?: 'fixture' | 'demo' | 'icons' | 'start' | 'big' | 'recent' | 'real', prelude?: string (a script that runs first in every document), isolation?: true (the page keeps its default, cross-origin isolated; without it a page is not, see emuosIsolated below) }
export async function startPage(options = {}) {
	// sheets: style sheet id -> its address; used: file -> the style rules ("start-end") that an element matched in any document of the page
	const impact = impactDir ? { test: testFileOf(new Error().stack), served: new Set(), scripts: new Map(), sheets: new Map(), used: new Map() } : null;
	const catalog = options.catalog || 'fixture';
	const catalogs = { fixture: path.join(here, 'fixture-desktop.json'), demo: path.join(here, 'demo-desktop.json'), icons: path.join(here, 'icons-desktop.json'), start: path.join(here, 'start-desktop.json'), big: path.join(here, 'big-desktop.json'), recent: path.join(here, 'recent-desktop.json') };
	// A catalog with a Recent updates folder (the real one has) opens that window at the start of a visitor who has not closed it with this list. A test is not about that window,
	// so it starts as a visitor who has closed it: the saved state says so, unless the test names the key (recentUpdatesClosed: undefined starts as a visitor who never closed it).
	const served = JSON.parse(fs.readFileSync(catalogs[catalog] || path.join(root, 'beta/emuos/assets/data/desktop.json'), 'utf8'));
	const recentSignature = (served.icons || []).some(Featured.collects) ? Featured.signature(Featured.list(served.icons)) : null;
	const server = http.createServer((req, res) => {
		const url = new URL(req.url, 'http://x');
		let file = path.join(root, decodeURIComponent(url.pathname));

		// the empty page (options.blank) is in the folder of EmuOS, so that a file is asked for by the same relative address as from the page
		if (url.pathname === '/beta/emuos/__blank.html') {
			res.writeHead(200, { 'Content-Type': 'text/html' });
			res.end('<!doctype html><title>blank</title>');
			return;
		}

		if (catalogs[catalog] && url.pathname === '/beta/emuos/assets/data/desktop.json') {
			file = catalogs[catalog];
		}

		if (!file.startsWith(root)) {
			res.writeHead(403);
			res.end();
			return;
		}

		if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
			file = path.join(file, 'index.html');
		}

		// also what was asked for and is not there: a file that is added later changes what the test sees
		if (impact) {
			impact.served.add(path.relative(root, file).split(path.sep).join('/'));
		}

		if (!fs.existsSync(file)) {
			res.writeHead(404);
			res.end('not found');
			return;
		}

		// the files do not change while a test runs, so the browser may keep them: a reload then does not fetch and compile 2.6 MB of scripts again
		res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=3600' });
		res.end(fs.readFileSync(file));
	});

	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

	const httpPort = server.address().port;
	// Starting Chrome costs seconds and CPU. The runner (run.mjs) starts one browser for the whole run and says so in this variable: a page then
	// gets a context of its own in that browser (its own storage and cache, thrown away at the end). Without the variable, for a single file run by
	// hand, the page starts a Chrome of its own, as before.
	const sharedPort = Number(process.env.LOOKANDFEEL_CHROME_PORT) || 0;
	const debugPort = sharedPort || 9300 + Math.floor(Math.random() * 600);
	const userDir = sharedPort ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'lookandfeel-ui-'));
	const chrome = sharedPort ? null : spawn(chromePath, ['--headless=new', '--remote-debugging-port=' + debugPort, '--user-data-dir=' + userDir, '--window-size=1400,900', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
	// what this page adds to the list of open browsers: the process number of its own Chrome, or the id of its context in the shared one
	let liveId = chrome ? chrome.pid : null;
	let shared = null;

	if (chrome) {
		live.add(liveId);
	}

	const url = `http://127.0.0.1:${httpPort}/beta/emuos/index.html`;
	const blankUrl = `http://127.0.0.1:${httpPort}/beta/emuos/__blank.html`;
	const pending = new Map();
	const errors = [];
	let id = 0;
	let ws;
	let seedId = null;
	// A start takes one to two seconds, but on a busy machine a page can crawl for much longer, and that is not a failure. So a start has
	// a generous limit, and a much shorter one for a page that is provably stuck: loaded, nothing left to fetch, quiet for "idle", no desktop.
	const loadTimeout = options.loadTimeout || 30000;
	const idleLimit = options.idle || 4000;
	const failedStarts = new Map();
	// what the latest synthetic right-click landed on, for the error of a menu that did not open
	let lastRightClick = '';
	// requests in flight and when the network last did anything, to tell a stuck page from a slow one
	const network = { inflight: 0, last: Date.now() };

	let pageSocket;
	let closed = false;

	if (sharedPort) {
		try {
			const version = await (await fetch(`http://127.0.0.1:${sharedPort}/json/version`)).json();
			const socket = new WebSocket(version.webSocketDebuggerUrl);
			const answers = new Map();
			let callId = 0;

			await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('no answer')); });
			socket.onmessage = (event) => {
				const message = JSON.parse(event.data);

				if (message.id && answers.has(message.id)) {
					answers.get(message.id)(message);
					answers.delete(message.id);
				}
			};

			const call = (method, params) => new Promise((resolve, reject) => {
				const own = ++callId;
				const timer = setTimeout(() => { answers.delete(own); reject(new Error('no answer within 5000 ms to ' + method)); }, 5000);

				answers.set(own, (message) => { clearTimeout(timer); message.error ? reject(new Error(message.error.message)) : resolve(message.result); });
				socket.send(JSON.stringify({ id: own, method, params }));
			});
			const { browserContextId } = await call('Target.createBrowserContext', {});
			const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId });

			shared = { socket, call, browserContextId };
			liveId = 'context-' + browserContextId;
			live.add(liveId);
			pageSocket = `ws://127.0.0.1:${sharedPort}/devtools/page/${targetId}`;
		} catch (error) {
			server.close();
			throw new Error('the shared Chrome of the runner (port ' + sharedPort + ') did not give a page: ' + error.message);
		}
	} else {
		let targets;

		for (let i = 0; i < 60 && chrome.exitCode === null; i++) {
			try {
				targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
				break;
			} catch (error) {
				await sleep(50);
			}
		}

		if (!targets) {
			killTree(chrome.pid);
			live.delete(chrome.pid);
			server.close();
			throw new Error('Chrome did not answer on its debugging port ' + debugPort);
		}

		pageSocket = targets.find((target) => target.type === 'page').webSocketDebuggerUrl;
	}

	ws = new WebSocket(pageSocket);
	await new Promise((resolve) => { ws.onopen = resolve; });
	ws.onmessage = (event) => {
		const message = JSON.parse(event.data);

		if (message.id && pending.has(message.id)) {
			const handler = pending.get(message.id);

			pending.delete(message.id);
			message.error ? handler.reject(new Error(message.error.message)) : handler.resolve(message.result);
		} else if (message.method === 'Runtime.exceptionThrown') {
			const details = message.params.exceptionDetails;

			errors.push((details.exception && details.exception.description) || details.text);
		} else if (message.method === 'Fetch.requestPaused') {
			const { requestId, resourceType } = message.params;

			if (resourceType === 'Script') {
				send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript' }, { name: 'Access-Control-Allow-Origin', value: '*' }] }).catch(() => {});
			} else {
				send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
			}
		} else if (impact && message.method === 'CSS.styleSheetAdded') {
			impact.sheets.set(message.params.header.styleSheetId, message.params.header.sourceURL);
		} else if (message.method === 'Network.requestWillBeSent') {
			network.inflight++;
			network.last = Date.now();
		} else if (message.method === 'Network.loadingFinished' || message.method === 'Network.loadingFailed') {
			network.inflight = Math.max(0, network.inflight - 1);
			network.last = Date.now();
		}
	};

	// A call Chrome never answers (a promise that never settles, a page that hung) must not hold the test up: it fails after its own limit.
	const send = (method, params = {}, timeout = 10000) => new Promise((resolve, reject) => {
		const callId = ++id;
		const timer = setTimeout(() => {
			pending.delete(callId);
			reject(new Error(`no answer within ${timeout} ms to ${method}`));
		}, timeout);

		pending.set(callId, {
			resolve: (value) => { clearTimeout(timer); resolve(value); },
			reject: (error) => { clearTimeout(timer); reject(error); }
		});
		ws.send(JSON.stringify({ id: callId, method, params }));
	});
	const evaluate = async (expression, { timeout } = {}) => {
		const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, timeout);

		if (result.exceptionDetails) {
			throw new Error('eval failed: ' + JSON.stringify(result.exceptionDetails).slice(0, 600));
		}

		return result.result.value;
	};
	// The saved state is put in place by a script that runs in every new document; it must not run in the frame of an app (which is a new document of the same
	// origin too), or opening an app would put the saved state back to what the page started with and undo what the test changed since.
	const seed = async (storage) => {
		if (seedId) {
			await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seedId });
			seedId = null;
		}

		// options.prelude: a script that runs before the page's own in every new document, to make the browser lack something (a test of what the page does without it)
		// the mode is off in the saved state unless the test says what it wants for it (see the options of startPage)
		let state = storage && !('lookandfeel' in storage) ? { ...storage, lookandfeel: false } : storage;

		if (recentSignature && !(storage && 'recentUpdatesClosed' in storage)) {
			state = { ...(state || {}), recentUpdatesClosed: recentSignature };
		}

		// the page is cross-origin isolated by default (a worker, and one reload while it takes over); a test has none of that unless it says isolation: true, so it is turned off in the saved choice
		// (localStorage emuosIsolated, '0') the way the mode is turned off above, and the choice a test makes itself (?coi=1) is left alone
		const isolation = options.isolation === true ? '' : "try { if (window.top === window && localStorage.getItem('emuosIsolated') === null) { localStorage.setItem('emuosIsolated', '0'); } } catch (e) {}";
		const added = await send('Page.addScriptToEvaluateOnNewDocument', { source: (options.prelude || '') + '\n' + isolation + '\n' + (state ? `try { if (window.top === window) { localStorage.setItem('simpleStorage', ${JSON.stringify(JSON.stringify(state))}); } } catch (e) {}` : '') });

		seedId = added.identifier;
	};
	// Something the page does in answer to an action shows within a second or two; eight seconds leaves room for a machine that is busy.
	const waitFor = async (expression, timeout = 8000) => {
		const end = Date.now() + timeout;

		while (Date.now() < end) {
			if (await evaluate(expression)) {
				return true;
			}

			await sleep(40);
		}

		throw new Error(`timed out after ${timeout} ms waiting for: ${expression}`);
	};
	// Waits until the page has stopped changing: loaded, and the same icons and windows on three polls in a row.
	const waitSettled = async () => {
		const end = Date.now() + 6000;
		let last = '';
		let same = 0;

		while (Date.now() < end) {
			// an isolated page reloads itself once while its worker takes over: a read of the new, still loading document fails, and that is not an answer
			const snapshot = await evaluate("document.readyState + '|' + $('a.emuos-desktop-icon').length + '|' + $('.emuos-window').length + '|' + $('.emuos-taskbar-window-button').length").catch(() => 'reloading');

			same = snapshot === last ? same + 1 : 0;
			last = snapshot;

			if (same >= 1 && snapshot.indexOf('complete|') === 0) {
				return;
			}

			await sleep(50);
		}
	};
	// Gives the page two animation frames, so synchronous changes from the last action have been drawn.
	const settle = () => evaluate('new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); })');

	// The style rules that an element matched since the last time (Chrome names only the rules that were used, never the others). A delta before a navigation keeps what the
	// document that is left behind used; stopping the tracking at the end gives the rest. impact.used has, for each style sheet file, the ranges of the used rules.
	const takeRuleUsage = async (method) => {
		let rules;

		try { rules = (await send(method, {}, 30000))[method === 'CSS.takeCoverageDelta' ? 'coverage' : 'ruleUsage']; } catch (error) { return false; }

		for (const rule of rules) {
			const file = sheetFile(impact.sheets.get(rule.styleSheetId));

			if (file && rule.used) {
				if (!impact.used.has(file)) {
					impact.used.set(file, []);
				}

				impact.used.get(file).push({ startOffset: rule.startOffset, endOffset: rule.endOffset });
			}
		}

		return true;
	};
	const sheetFile = (url) => (url && url.startsWith(`http://127.0.0.1:${httpPort}/`) && /\.css$/.test(new URL(url).pathname) ? decodeURIComponent(new URL(url).pathname).replace(/^\//, '') : '');
	// the lines of the style sheets that the page loaded, as {sha, lines} like a script's: all but those of rules that no element matched
	const cssLines = () => {
		const result = {};

		for (const file of new Set(Array.from(impact.sheets.values()).map(sheetFile).filter(Boolean))) {
			let text;

			try { text = fs.readFileSync(path.join(root, file), 'utf8'); } catch (error) { continue; }

			const lines = cssUsageToLines(text, impact.used.get(file) || []);
			const sha = crypto.createHash('sha1').update(text).digest('hex');

			if (lines.length) {
				result[file] = { sha, lines };
				keepBlob(sha, text);
			}
		}

		return result;
	};

	// the lines of the scripts that ran since the last time, kept in impact.scripts (a script that was seen in two versions is dropped: it is judged as a whole file)
	const takeCoverage = async () => {
		if (!impact) {
			return;
		}

		let taken;

		try { taken = (await send('Profiler.takePreciseCoverage', {}, 30000)).result; } catch (error) { return; }

		await takeRuleUsage('CSS.takeCoverageDelta');

		for (const script of taken) {
			if (!script.url.startsWith(`http://127.0.0.1:${httpPort}/`)) {
				continue;
			}

			const file = decodeURIComponent(new URL(script.url).pathname).replace(/^\//, '');

			// the vendored libraries are not edited: a change in one counts as a change in a whole file (they are in "served" all the same)
			if (!/\.m?js$/.test(file) || /\/libraries\//.test(file)) {
				continue;
			}

			let text;

			try { text = fs.readFileSync(path.join(root, file), 'utf8'); } catch (error) { continue; }

			const sha = crypto.createHash('sha1').update(text).digest('hex');
			const lines = coverageToLines(text, script.functions);
			const known = impact.scripts.get(file);

			if (known && known.sha !== sha) {
				impact.scripts.set(file, { sha: null, lines: [] });
			} else if (known) {
				known.lines = unionRanges(known.lines.concat(lines));
			} else {
				impact.scripts.set(file, { sha, lines });
				keepBlob(sha, text);
			}
		}
	};

	await send('Page.enable');
	await send('Runtime.enable');
	await send('Network.enable');

	if (impact) {
		await send('Profiler.enable');
		await send('Profiler.startPreciseCoverage', { callCount: false, detailed: true });
		await send('DOM.enable');
		await send('CSS.enable');
		await send('CSS.startRuleUsageTracking');
	}

	// the pictures that only decorate (the boot splash and the .ico files of the icons: 6 of the 9 MB of a start) are not loaded. No test looks at them,
	// the address of an icon is read from the page, and the pictures that tests do look at (svg and png fixtures, ui icons) are not on this list.
	await send('Network.setBlockedURLs', { urls: ['*/beta/emuos/assets/images/themes/boot/*', '*/beta/emuos/assets/images/icons/desktop/*.ico', '*/beta/emuos/assets/images/icons/lookandfeel/*.ico'] }).catch(() => {});
	// On 127.0.0.1 EmuOS loads its socket and network scripts from ws.emupedia.net, and analytics, from the internet, and cannot start without them.
	// The tests need none of what they do, and on a busy machine one such lookup can hang for the whole load time. So the page reaches only its own
	// server: a script from any other host is answered at once with an empty stub, anything else from another host fails at once.
	// (A host that starts with a letter, or any https address; 127.0.0.1 starts with a digit. The patterns have no "not".)
	await send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }].concat('abcdefghijklmnopqrstuvwxyz'.split('').map((letter) => ({ urlPattern: 'http://' + letter + '*' }))) });
	await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });

	// EmuOS switches on seasonal effects by the date (snowfall all December, countdowns, fireworks), which costs CPU and makes the page depend on
	// the day the tests run. The page therefore sees a fixed ordinary date; pass date: null to use the real clock.
	let dateId = null;
	const setDate = async (iso) => {
		if (dateId) {
			await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: dateId });
			dateId = null;
		}

		if (iso) {
			const added = await send('Page.addScriptToEvaluateOnNewDocument', { source: `(function () {
				var RealDate = Date;
				var offset = new RealDate(${JSON.stringify(iso)}).getTime() - RealDate.now();
				function FakeDate() {
					var a = arguments;

					if (!(this instanceof FakeDate)) {
						return new RealDate(RealDate.now() + offset).toString();
					}

					return a.length === 0 ? new RealDate(RealDate.now() + offset) : a.length === 1 ? new RealDate(a[0]) : new RealDate(a[0], a[1], a[2] || 1, a[3] || 0, a[4] || 0, a[5] || 0, a[6] || 0);
				}
				FakeDate.prototype = RealDate.prototype;
				FakeDate.now = function () { return RealDate.now() + offset; };
				FakeDate.parse = RealDate.parse;
				FakeDate.UTC = RealDate.UTC;
				window.Date = FakeDate;
			}());` });

			dateId = added.identifier;
		}
	};

	await setDate(options.date === undefined ? '2026-06-15T12:00:00Z' : options.date);

	const page = {
		errors,
		eval: evaluate,
		settle,
		// The date the page sees after the next reload (an ISO string; null is the real clock).
		setDate,
		// For actions: runs the code and returns nothing (a jQuery object cannot be sent back by value).
		run: (code) => evaluate('(function () { ' + code + '; }())'),
		waitFor,
		sleep,
		// Loads the page with this saved state and waits for the desktop. It fails with what the page looked like when the page is stuck
		// (loaded, nothing left to fetch, quiet for "idle" ms, no desktop) or has not started after "timeout" ms. Trying the same saved state
		// again fails at once instead of waiting again: the next test then reports the cause, not a second wait.
		async reload(storage, { timeout = loadTimeout, idle = idleLimit } = {}) {
			const signature = JSON.stringify(storage === undefined ? null : storage);
			const began = Date.now();
			let stuck = null;

			if (failedStarts.has(signature)) {
				throw new Error('the page already failed to start with this saved state: ' + failedStarts.get(signature));
			}

			await seed(storage);
			network.inflight = 0;
			network.last = Date.now();
			// what the document that is left behind ran is not in the coverage of the next one
			await takeCoverage();
			await send('Page.navigate', { url });

			while (Date.now() - began < timeout) {
				// the page is busy while it loads, so a read can fail or take a while: that is not an answer
				const state = await evaluate("({ ready: document.readyState, started: typeof $ === 'function' && document.querySelectorAll('a.emuos-desktop-icon').length > 0 })", { timeout: 3000 }).catch(() => null);

				if (state && state.started) {
					await waitSettled();

					return;
				}

				if (state && state.ready === 'complete' && network.inflight === 0 && Date.now() - network.last >= idle) {
					stuck = Date.now() - network.last;
					break;
				}

				await sleep(50);
			}

			const looked = await evaluate("'readyState ' + document.readyState + ', icons ' + (typeof $ === 'function' ? $('a.emuos-desktop-icon').length : 0) + ', html class \"' + document.documentElement.className + '\"'", { timeout: 2000 }).catch(() => 'the page could not be read');
			const lastError = errors.length ? String(errors[errors.length - 1]).split('\n')[0] : 'none';
			const message = `the page did not start${stuck === null ? ` within ${timeout} ms` : `: it stopped loading ${stuck} ms ago and shows no desktop`} (${looked}; last script error: ${lastError})`;

			failedStarts.set(signature, message);
			throw new Error(message);
		},
		storage: () => evaluate("JSON.parse(localStorage.getItem('simpleStorage') || '{}')"),
		// The caption of the open app window whose entry has this real name, and the texts of all taskbar window buttons.
		windowTitle: (key) => evaluate(`$(${JSON.stringify('.iframe[data-lookandfeel-key=' + JSON.stringify(key) + ']')}).closest('.emuos-window').find('.ui-dialog-title').first().text()`),
		taskbarButtons: () => evaluate("$('.emuos-taskbar-window-button').map(function () { return $(this).text().trim(); }).get()"),
		desktopIcons: () => evaluate(`Array.from($('a.emuos-desktop-icon')).map(function (a) {
			var $a = $(a);
			var match = ($a.children('i.icon').first().css('background-image') || '').match(/url\\("?([^")]+)"?\\)/);

			return { name: $a.data('name'), label: $a.children('span').first().text(), iconUrl: match ? match[1] : '' };
		})`),
		// A click of the real pointer (left button) at a point of the page: it moves there first, then presses and releases.
		async clickPointer(x, y) {
			await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
			await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
			await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
		},
		// The left button held down at a point (what is there looks pressed, :active), and let go at a point: let go elsewhere and nothing is clicked.
		async pressPointer(x, y) {
			await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
			await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
		},
		async releasePointer(x, y) {
			await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
		},
		// Changes the size of the page (the pointer and the menus then see a smaller screen); it stays until the next resize, also across reloads.
		async resize(width, height) {
			await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
		},
		// Moves the real pointer to a point of the page, so that :hover applies and the page sees the mouse events a person causes.
		async movePointer(x, y) {
			await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
		},
		async rightClickAt(x, y) {
			// kept so that a menu that did not open can say what the click landed on
			lastRightClick = await evaluate(`(function (x, y) {
				var el = document.elementFromPoint(x, y);
				var under = el ? el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : '') : 'nothing';
				['mousedown', 'mouseup', 'contextmenu'].forEach(function (type) {
					el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, buttons: type === 'mouseup' ? 0 : 2, view: window }));
				});
				return 'right-click at ' + x + ',' + y + ' on ' + under + ' in a ' + innerWidth + 'x' + innerHeight + ' page with ' + $('.emuos-window:visible').length + ' windows open';
			}(${x}, ${y}))`);
			// a menu opens in the same tick when there is one; do not wait the full time when there is none
			await waitFor("$('ul.ui-contextmenu:visible').length > 0", 1500).catch(() => {});
		},
		// Closes any open context menu.
		// Puts the page under another theme without starting it again: the theme is a class of the html element, and all the theme stylesheets are loaded at
		// start-up, so for what only CSS decides (computed style, where a box sits) this is the same as a page that started under that theme. It does not run
		// what the page does when the user changes the theme (the theme command): use the Themes menu for that. Fonts that a theme brings are waited for.
		// A menu that is open closes when the theme changes: open it again.
		async useTheme(theme) {
			await evaluate(`(function () {
				var html = document.documentElement;
				html.className = html.className.replace(/\\btheme-[a-z0-9-]+\\b/g, ' ').replace(/\\s+/g, ' ').trim() + ' theme-${theme}';
			}())`);
			await evaluate('document.fonts.ready.then(function () { return true; })');
			await settle();
		},
		closeMenu: () => evaluate("(function () { try { $('html').contextmenu('close'); } catch (e) {} $('ul.ui-contextmenu:visible').hide(); }())"),
		async openDesktopMenu() {
			await page.closeMenu();

			// a spot of bare desktop: not an icon, a window or the taskbar (the real catalog opens windows at start-up)
			const spot = await evaluate(`(function () {
				for (var x = 1350; x > 400; x -= 60) {
					for (var y = 820; y > 100; y -= 60) {
						var el = document.elementFromPoint(x, y);

						if (el && $(el).closest('.desktop').length && !$(el).closest('a.emuos-desktop-icon, .emuos-window, .taskbar, .ui-dialog').length) {
							return { x: x, y: y };
						}
					}
				}

				return { x: 1150, y: 560 };
			}())`);

			await page.rightClickAt(spot.x, spot.y);
		},
		// Right-clicks the centre of the first element matching a jQuery selector, closing any open menu first.
		async rightClickSelector(selector) {
			await page.closeMenu();

			const point = await evaluate(`(function (selector) {
				var r = $(selector).first().get(0).getBoundingClientRect();
				return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
			}(${JSON.stringify(selector)}))`);

			await page.rightClickAt(point.x, point.y);
		},
		async rightClickIcon(name) {
			await page.closeMenu();

			const point = await evaluate(`(function (name) {
				var a = Array.from($('a.emuos-desktop-icon')).filter(function (el) { return $(el).data('name') === name; })[0];
				var r = a.getBoundingClientRect();
				return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
			}(${JSON.stringify(name)}))`);

			await page.rightClickAt(point.x, point.y);
		},
		// Labels of the open context menu's top level.
		menu: () => evaluate(`(function () {
			var $menu = $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last();

			return $menu.children('li').map(function () {
				return $(this).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim();
			}).get().filter(function (label) { return label !== ''; });
		}())`),
		// Labels of the submenu under an item of the open menu, found by the labels along the way: submenu('Themes', 'Seasonal Effects').
		submenu: (...labels) => evaluate(`(function (labels) {
			var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
			var $level = $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last();

			labels.forEach(function (label) {
				$level = $level.children('li').filter(function () { return text(this) === label; }).first().children('ul');
			});

			return $level.children('li').map(function () { return text(this); }).get().filter(function (label) { return label !== ''; });
		}(${JSON.stringify(labels)}))`),
		// Labels of the items that are ticked or selected in the submenu at the end of that path of labels.
		checked: (...labels) => evaluate(`(function (labels) {
			var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
			var $level = $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last();

			labels.forEach(function (label) {
				$level = $level.children('li').filter(function () { return text(this) === label; }).first().children('ul');
			});

			return $level.children('li').filter(function () { return $(this).attr('aria-checked') === 'true' || $(this).find('> .ui-menu-item-wrapper .ui-icon-check').length > 0; }).map(function () { return text(this); }).get();
		}(${JSON.stringify(labels)}))`),
		// Opens submenus along the path and clicks the last label.
		async chooseMenu(...labels) {
			for (let i = 0; i < labels.length; i++) {
				const last = i === labels.length - 1;
				const done = await evaluate(`(async function (labels, index, last) {
					var text = function (li) { return $(li).clone().children('ul').remove().end().text().replace(/\\s+/g, ' ').trim(); };
					var until = function (test, timeout) {
						return new Promise(function (resolve) {
							var end = Date.now() + timeout;
							(function poll() { if (test() || Date.now() > end) { resolve(); } else { setTimeout(poll, 20); } }());
						});
					};
					var frames = function () { return new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); }); };
					var topMenu = function () { return $('ul.ui-contextmenu:visible').filter(function () { return $(this).parents('.ui-contextmenu').length === 0; }).last(); };
					var $menu = topMenu();
					var $level = $menu;
					for (var depth = 0; depth < index; depth++) {
						$level = $level.children('li').filter(function () { return text(this) === labels[depth]; }).first().children('ul');
					}
					var $li = $level.children('li').filter(function () { return text(this) === labels[index]; }).first();
					if (!$li.length) { return 'no item: ' + labels[index] + ' (that level has: ' + $level.children('li').map(function () { return text(this); }).get().join(' | ') + '; visible menus: ' + $('ul.ui-contextmenu:visible').length + ')'; }
					if (last) {
						// jQuery UI selects the focused item, not the clicked one, so focus it through the root menu first
						$menu.menu('focus', null, $li);
						$li.children('.ui-menu-item-wrapper, a, div').first().trigger('click');
						await until(function () { return topMenu().length === 0; }, 2000);
					} else {
						// only the root list is a menu widget, a nested list is not, so every step goes through the root
						$menu.menu('focus', null, $li);
						$menu.menu('expand');
						await until(function () { return $li.children('ul').is(':visible'); }, 2000);
					}
					await frames();
					return 'ok';
				}(${JSON.stringify(labels)}, ${i}, ${last}))`);

				if (done !== 'ok') {
					throw new Error('chooseMenu: ' + done + (/visible menus: 0\)$/.test(done) && lastRightClick ? '; no menu is open, last ' + lastRightClick : ''));
				}
			}
		},
		// The PNG screenshot of the page as base64.
		screenshotData: async () => (await send('Page.captureScreenshot', { format: 'png' })).data,
		// Saves a PNG screenshot of the page.
		async screenshot(file) {
			const shot = await send('Page.captureScreenshot', { format: 'png' });

			fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
		},
		async close() {
			// closing a page twice (a test closes it and so does its after hook) must not wait for a browser that has already let the page go
			if (closed) {
				return;
			}

			closed = true;

			if (impact) {
				await takeCoverage();

				const scripts = {};

				// a script of which no line is known to have run says nothing (the coverage may not have been taken): it counts as a whole file
				impact.scripts.forEach((script, file) => { if (script.sha && script.lines.length) { scripts[file] = script; } });

				// what the last document used; a sheet is left out when the tracking could not be read (it then counts as a whole file)
				if (await takeRuleUsage('CSS.stopRuleUsageTracking')) {
					Object.assign(scripts, cssLines());
				}
				fs.writeFileSync(path.join(impactDir, `page-${impact.test}-${process.pid}-${++impactPages}.json`), JSON.stringify({ test: impact.test, served: Array.from(impact.served).sort(), scripts }));
			}

			try { ws.close(); } catch (error) { /* already closed */ }

			if (shared) {
				// the page and its storage go away with its context; the browser stays for the next test
				await shared.call('Target.disposeBrowserContext', { browserContextId: shared.browserContextId }).catch(() => {});
				try { shared.socket.close(); } catch (error) { /* already closed */ }
				live.delete(liveId);
				server.close();

				return;
			}

			killTree(chrome.pid);
			live.delete(chrome.pid);
			server.close();

			for (let attempt = 0; attempt < 8; attempt++) {
				try {
					fs.rmSync(userDir, { recursive: true, force: true });
					break;
				} catch (error) { /* a helper may still hold a file for a moment */ }

				await sleep(200);
			}
		}
	};

	try {
		if (options.blank) {
			await send('Page.navigate', { url: blankUrl });
			await waitFor("document.readyState === 'complete' && location.pathname.endsWith('__blank.html')", loadTimeout);

			return page;
		}

		// the first start also starts Chrome's renderer, so it gets longer than the later loads
		await page.reload(options.storage || { theme: 'windows-98' });
	} catch (error) {
		// the caller never gets the page to close, so close it here
		await page.close();
		throw error;
	}

	return page;
}
