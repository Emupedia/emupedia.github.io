// Runs the Look and feel tests the way that is kind to the machine:
//   - ONE headless Chrome for the whole run (starting a Chrome costs seconds and a lot of CPU; each page only gets a context of its own in it,
//     see LOOKANDFEEL_CHROME_PORT in harness.mjs),
//   - the test files one after the other, never side by side,
//   - Chrome and the tests at below-normal priority, so the rest of the machine (and other sessions) keep running smoothly,
//   - a watchdog: when the whole machine stays at the CPU limit for too long, the run is stopped and everything it started is cleaned up,
//   - a time limit for the whole run, and nothing left behind (browser, helper processes, profile folder).
//
//   node tests/lookandfeel/run.mjs                 the test files that what git sees as changed can affect (impact.mjs says which, and why)
//   node tests/lookandfeel/run.mjs --list          only say which those are (and why), run nothing
//   node tests/lookandfeel/run.mjs --since=HEAD~3  also what changed in the last three commits (any revision: origin/master, a tag)
//   node tests/lookandfeel/run.mjs --changed=a.js,b.css   only these files count as changed, instead of what git says (a script is still judged by the lines that differ from what the tests saw)
//   node tests/lookandfeel/run.mjs --all           every test file (slow; a run of all of them is also what builds the map the picking uses)
//   node tests/lookandfeel/run.mjs menu menufit    only the files whose name starts with one of these
//   node tests/lookandfeel/run.mjs --drafts        also the tests of the logo drafts (new/emupedia-logo-v0..v5.svg, old/): not part of a normal run, they run by themselves when a draft or
//                                                  scripts/make-emuos-logo-svg.mjs changes
//   node tests/lookandfeel/run.mjs --unit          only the files that need no browser (together with the above: the picked ones that need none)
//   options: --max-cpu=90 (percent)  --patience=15 (seconds at the limit)  --limit=600 (seconds for the run, 900 with --all)  --no-learn (do not record what the tests use)
//
// What picks the tests: a test runs when it never ran, failed last time, or uses something that changed: a file it names in its source, a file its page asked
// for, and for a script of the page the lines that the test ran (V8 coverage of its pages) must include one that changed. What each test used is recorded while it
// runs (harness.mjs) and kept in .impact/ in this folder (git-ignored). A test that is not in it is picked, so with no map every test runs, and that run builds it.
//
// Every line of the output has the time of day and the seconds since the start, every test its duration, and the end has a table with the time of
// each file and the slowest tests (reporter.mjs). The output is also kept in last-run.log, and one line per run is added to run-history.log, both
// in this folder (git-ignored), so that how long the tests take is on record: read them before saying that something got faster or slower.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { changedFiles, hunksFromBlobs, mergeRecords, readMap, repoRoot, selectTests, staticDependencies, testsFolder, writeMap } from './impact.mjs';
import { clock, dayAndClock, duration } from './reporter.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const option = (name, fallback) => {
	const hit = args.find((arg) => arg.startsWith('--' + name + '='));

	return hit ? Number(hit.split('=')[1]) : fallback;
};
const maxCpu = option('max-cpu', 90);
const patience = option('patience', 15);
const everything = args.includes('--all');
const limit = option('limit', everything ? 900 : 600);
const unitOnly = args.includes('--unit');
const listOnly = args.includes('--list');
const learn = !args.includes('--no-learn');
// the files that have tests of the logo drafts, and what a change of the drafts is (see draftTest in art.test.mjs)
const draftFiles = ['art.test.mjs', 'art.ui.test.mjs'];
const isDraft = (file) => /^beta\/emuos\/assets\/images\/logos\/emupedia\/(new|old|old-2025)\//.test(file) || file === 'beta/emuos/scripts/make-emuos-logo-svg.mjs';
let withDrafts = args.includes('--drafts');
const since = (args.find((arg) => arg.startsWith('--since=')) || '').slice('--since='.length) || null;
const given = (args.find((arg) => arg.startsWith('--changed=')) || '').slice('--changed='.length);
const wanted = args.filter((arg) => !arg.startsWith('--'));
// every file in one node process (starting a process for each file costs about a second each); --isolate gives each file a process of its own again

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const killTree = (pid) => { try { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch (error) { /* already gone */ } };
const belowNormal = (pid) => { try { os.setPriority(pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (error) { /* the process is gone */ } };

// what the run prints (also into last-run.log), with the time of day and the seconds since the start like the reporter does
const began = Date.now();
const logFile = path.join(here, 'last-run.log');
const historyFile = path.join(here, 'run-history.log');
const impactFolder = path.join(here, '.impact');
const mapFile = path.join(impactFolder, 'map.json');
const blobFolder = path.join(impactFolder, 'blobs');
const log = fs.createWriteStream(logFile);
const say = (text, toError = false) => {
	const line = `${clock()} +${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s  ${text}\n`;

	log.write(line);
	(toError ? process.stderr : process.stdout).write(line);
};

const allFiles = fs.readdirSync(here)
	.filter((name) => name.endsWith('.test.mjs'))
	.filter((name) => !unitOnly || !name.endsWith('.ui.test.mjs'))
	// the files that need no browser first: a bug that one of them catches shows before a browser has started
	.sort((a, b) => Number(a.endsWith('.ui.test.mjs')) - Number(b.endsWith('.ui.test.mjs')) || a.localeCompare(b));
let files = allFiles.filter((name) => !wanted.length || wanted.some((prefix) => name === prefix || name.startsWith(prefix + '.')));
let picked = null;

// With no names and no --all, the files are picked by what changed
if (!wanted.length && !everything) {
	const map = readMap(mapFile);
	// a name is a path from the site root, or from beta/emuos
	const named = (name) => { const clean = name.replace(/\\/g, '/').replace(/^\.\//, ''); return fs.existsSync(path.join(repoRoot, clean)) || !fs.existsSync(path.join(repoRoot, 'beta/emuos', clean)) ? clean : 'beta/emuos/' + clean; };
	const changed = given ? given.split(',').filter(Boolean).map(named) : changedFiles({ since });
	const tests = {};

	allFiles.forEach((name) => { tests[name] = staticDependencies(testsFolder + '/' + name); });

	picked = selectTests({ tests, learned: map.tests, changed, hunksFor: hunksFromBlobs({ blobs: blobFolder }) });

	// a change of a draft (or of its script) runs the tests of the drafts, which the page does not load and no other test names
	if (changed.some(isDraft)) {
		withDrafts = true;
		draftFiles.filter((name) => allFiles.includes(name)).forEach((name) => picked.selected.set(name, (picked.selected.get(name) || []).concat(changed.find(isDraft) + ' (a logo draft: its tests run)')));
		picked.skipped = picked.skipped.filter((name) => !picked.selected.has(name));
	}
	files = Array.from(picked.selected.keys());

	const never = files.filter((name) => !map.tests[name]);
	const seconds = files.reduce((sum, name) => sum + ((map.tests[name] && map.tests[name].seconds) || 0), 0);

	say(`${given ? 'given' : 'git'}: ${changed.length} file${changed.length === 1 ? '' : 's'} changed${given ? '' : since ? ' since ' + since + ' and since the last commit' : ' since the last commit'}${changed.length ? ': ' + changed.slice(0, 6).join(', ') + (changed.length > 6 ? ` and ${changed.length - 6} more` : '') : ''}`);
	say(`${files.length} of ${allFiles.length} test files can be affected${seconds ? ', about ' + duration(seconds * 1000) + ' by their last runs' : ''}${never.length ? `; ${never.length} never ran with the map${never.length === allFiles.length ? ' (there is none yet: this run builds it)' : ''}` : ''}`);

	for (const name of files) {
		const reasons = picked.selected.get(name);

		say(`  ${name.padEnd(30)} ${reasons.slice(0, 2).join('; ')}${reasons.length > 2 ? `; and ${reasons.length - 2} more` : ''}`);
	}

	if (picked.unmatched.length) {
		say(`no test reads or loads: ${picked.unmatched.slice(0, 8).join(', ')}${picked.unmatched.length > 8 ? ` and ${picked.unmatched.length - 8} more` : ''}`);
	}
}

if (!files.length && !wanted.length && !everything) {
	say('no test is affected by what changed: nothing to run');
	await new Promise((resolve) => log.end(resolve));
	process.exit(0);
}

if (!files.length) {
	console.error('no test file matches ' + (wanted.join(', ') || '(everything)'));
	process.exit(2);
}

if (listOnly) {
	await new Promise((resolve) => log.end(resolve));
	process.exit(0);
}

const needsBrowser = files.some((name) => name.endsWith('.ui.test.mjs'));
let chrome = null;
let tests = null;
let userDir = null;
let stopped = '';

const cpuTimes = () => os.cpus().reduce((sum, cpu) => ({ idle: sum.idle + cpu.times.idle, total: sum.total + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle }), { idle: 0, total: 0 });
const cleanUp = async () => {
	if (tests) { killTree(tests.pid); }
	if (chrome) { killTree(chrome.pid); }

	if (userDir) {
		// Chrome's helper processes may hold a file of the profile for a few seconds after they are killed
		for (let attempt = 0; attempt < 25; attempt++) {
			try { fs.rmSync(userDir, { recursive: true, force: true }); break; } catch (error) { await sleep(400); }
		}

		if (fs.existsSync(userDir)) {
			say('could not remove ' + userDir, true);
		}
	}
};

process.on('SIGINT', async () => { await cleanUp(); process.exit(130); });
process.on('SIGTERM', async () => { await cleanUp(); process.exit(143); });

const env = { ...process.env, LOOKANDFEEL_RUN_STARTED: String(began) };

if (withDrafts) {
	env.LOOKANDFEEL_DRAFTS = '1';
}
const started = began;
// what the pages and the reporter leave for this run to keep (see keepWhatWasLearned)
const learnFolder = learn ? path.join(impactFolder, 'run-' + began) : '';

if (learnFolder) {
	// the folder of a run that was killed before it could clean up
	if (fs.existsSync(impactFolder)) {
		fs.readdirSync(impactFolder).filter((name) => /^run-\d+$/.test(name) && Date.now() - Number(name.slice(4)) > 3600 * 1000).forEach((name) => fs.rmSync(path.join(impactFolder, name), { recursive: true, force: true }));
	}

	fs.mkdirSync(learnFolder, { recursive: true });
	env.LOOKANDFEEL_IMPACT_DIR = learnFolder;
	env.LOOKANDFEEL_IMPACT_BLOBS = blobFolder;
}

// Puts what this run saw into the map: for each file that ran, how it ended, how long it took, and (for a page test) the files its pages asked for and the lines of the
// scripts they ran. A page test that left no page record is forgotten, so that it is picked again next time instead of being trusted with nothing known about it.
const keepWhatWasLearned = () => {
	const read = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { return null; } };
	const results = read(path.join(learnFolder, 'results.json')) || { files: {}, tests: [] };
	const pages = fs.readdirSync(learnFolder).filter((name) => name.startsWith('page-')).map((name) => read(path.join(learnFolder, name))).filter(Boolean);
	const map = readMap(mapFile);

	for (const name of files) {
		const outcome = results.files[name];
		const records = pages.filter((page) => page.test === name);

		// a run that was stopped: a file that did not finish says nothing, and what the map had of it stays
		if (stopped && !outcome) {
			continue;
		}

		if (name.endsWith('.ui.test.mjs') && !records.length) {
			delete map.tests[name];
			continue;
		}

		const merged = mergeRecords(records);

		map.tests[name] = {
			result: outcome && outcome.tests > 0 && outcome.failed === 0 ? 'passed' : 'failed',
			when: dayAndClock(),
			seconds: outcome ? Number((outcome.ms / 1000).toFixed(1)) : null,
			served: merged.served,
			scripts: merged.scripts,
			timing: results.tests.filter((item) => item.file === name).map((item) => [item.name, Math.round(item.ms), item.result])
		};
	}

	// forget what is gone: tests that no longer exist, and the old versions of scripts that no test refers to any more
	Object.keys(map.tests).forEach((name) => { if (!fs.existsSync(path.join(here, name))) { delete map.tests[name]; } });

	const kept = new Set(Object.values(map.tests).flatMap((entry) => Object.values(entry.scripts || {}).map((script) => script.sha)));

	if (fs.existsSync(blobFolder)) {
		fs.readdirSync(blobFolder).forEach((name) => { if (!kept.has(name)) { fs.rmSync(path.join(blobFolder, name), { force: true }); } });
	}

	writeMap(mapFile, map);
	fs.rmSync(learnFolder, { recursive: true, force: true });

	return Object.keys(map.tests).length;
};

if (needsBrowser) {
	const port = 9300 + Math.floor(Math.random() * 600);

	userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lookandfeel-ui-'));
	chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + userDir, '--window-size=1400,900', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', 'about:blank'], { stdio: 'ignore' });
	belowNormal(chrome.pid);

	let ready = false;
	const chromeAsked = Date.now();

	for (let i = 0; i < 100 && chrome.exitCode === null && !ready; i++) {
		try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); ready = true; } catch (error) { await sleep(50); }
	}

	if (!ready) {
		say('Chrome did not answer on port ' + port, true);
		await cleanUp();
		process.exit(2);
	}

	say(`Chrome ready after ${duration(Date.now() - chromeAsked)} (port ${port})`);
	env.LOOKANDFEEL_CHROME_PORT = String(port);
}

say(`${dayAndClock()}, node ${process.version}, ${os.cpus().length} cores, machine CPU limit ${maxCpu}% for ${patience} s, time limit ${limit} s`);
say(`running ${files.length} file${files.length === 1 ? '' : 's'} one after the other${needsBrowser ? ' in one shared Chrome' : ''}: ${files.join(' ')}`);

tests = spawn(process.execPath, ['--test', '--test-reporter=' + pathToFileURL(path.join(here, 'reporter.mjs')).href, '--test-concurrency=1', '--test-timeout=60000', ...(process.argv.includes('--isolate') ? [] : ['--test-isolation=none']), ...files.map((name) => path.join(here, name))], { stdio: ['ignore', 'pipe', 'pipe'], env });
belowNormal(tests.pid);

// what the reporter prints already has its time stamps: show it as it comes and keep it in last-run.log
for (const stream of [tests.stdout, tests.stderr]) {
	stream.on('data', (chunk) => { process.stdout.write(chunk); log.write(chunk); });
}

// the watchdog: the CPU of the whole machine, once a second
let before = cpuTimes();
let busySince = 0;
let peak = 0;
let sum = 0;
let samples = 0;
const watchdog = setInterval(async () => {
	const now = cpuTimes();
	const total = now.total - before.total;
	const busy = total > 0 ? 100 * (1 - (now.idle - before.idle) / total) : 0;

	before = now;
	peak = Math.max(peak, busy);
	sum += busy;
	samples++;

	if (busy >= maxCpu) {
		busySince = busySince || Date.now();
	} else {
		busySince = 0;
	}

	if (busySince && Date.now() - busySince >= patience * 1000) {
		stopped = `the machine was at ${Math.round(busy)}% CPU for ${patience} s`;
	} else if (Date.now() - started >= limit * 1000) {
		stopped = `the run took longer than ${limit} s`;
	}

	if (stopped) {
		clearInterval(watchdog);
		say('STOPPED: ' + stopped, true);
		await cleanUp();
	}
}, 1000);

const code = await new Promise((resolve) => tests.on('exit', (exitCode) => resolve(exitCode)));

clearInterval(watchdog);
await cleanUp();

const seconds = (Date.now() - started) / 1000;
const verdict = stopped ? 'STOPPED (' + stopped + ')' : code === 0 ? 'ALL PASSED' : 'FAILED';
const average = samples ? Math.round(sum / samples) : 0;

// a run that was stopped teaches what its finished files did (the reporter writes the results whenever a file is done), so the next run only has to do the rest
if (learnFolder) {
	try { say(`what the tests use is kept for ${keepWhatWasLearned()} test files (${path.relative(process.cwd(), mapFile)})`); } catch (error) { say('could not keep what the tests use: ' + error.message, true); }
}

say(`${verdict} in ${duration(seconds * 1000)}, CPU of the machine: average ${average}%, peak ${Math.round(peak)}%`);
// one line per run, to compare runs later: when, how it ended, how long, how busy the machine was, which Chrome, which files
fs.appendFileSync(historyFile, `${dayAndClock()} | ${verdict} | ${seconds.toFixed(1)} s | CPU avg ${average}% peak ${Math.round(peak)}% | ${needsBrowser ? 'shared Chrome' : 'no browser'} | ${files.length} files: ${wanted.length ? files.join(' ') : everything ? 'all' : picked ? 'picked by git: ' + files.join(' ') : 'all'}${learn ? '' : ' (no learning)'}\n`);
await new Promise((resolve) => log.end(resolve));
process.exit(stopped ? 3 : code === null ? 1 : code);
